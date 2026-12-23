"use strict";
/* index.html in headless Chrome, driven the way a person would, with two tabs on one log. Skipped without Chrome.
   A small local server hands out the files; probe.html (below) opens the page in frames and posts back what it saw. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const CHROME = [process.env.CHROME, "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
  .find((p) => p && fs.existsSync(p));

// Chrome's helper processes can keep writing for a moment after it exits. A leftover temporary folder is not a failure.
const removeProfile = async (dir) => {
  for (let i = 0; i < 20; i++) {
    try {
      return fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      await new Promise((r) => setTimeout(r, 250));
    }
  }
};

async function probe() {
  const out = { errors: [] }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const open = (src, before) => new Promise((done) => {
    const f = document.createElement("iframe");
    f.width = 1200; f.height = 800;
    f.onload = () => {
      const d = f.contentDocument, w = f.contentWindow;
      const tab = {
        w, d, $: (s) => d.querySelector(s),
        set(k, v) {
          const e = d.querySelector(`[data-k="${k}"]`);
          e.value = v;
          if (e.tagName !== "SELECT") e.dispatchEvent(new w.Event("input", { bubbles: true }));
          const again = d.querySelector(`[data-k="${k}"]`);
          if (again && k !== "editedUrl") again.dispatchEvent(new w.Event("change", { bubbles: true }));
        },
        act: (a) => d.querySelector(`[data-act="${a}"]`).click(),
        tab: (t) => d.querySelector(`[data-tab="${t}"]`).click(),
        fill(url, useCase = "Email — HubSpot") {
          tab.set("manager", "Me"); tab.set("useCase", useCase); tab.set("url", url);
          for (const [k, v] of [["cSegment", "business"], ["cPillar", "brand"], ["cGeo", "emea"], ["cOffer", "demo"], ["cStage", "bofu"]]) tab.set(k, v);
        },
        save(url) { tab.fill(url); tab.act("save"); },
        preview: () => d.querySelector("#pv .urlbox").textContent,
        rows: () => { tab.tab("log"); return [...d.querySelectorAll("td.urlcell button")].map((b) => b.title.split("?")[0]); },
      };
      done(tab);
    };
    f.src = src;
    document.body.append(f);
    f.contentWindow.addEventListener("error", (e) => out.errors.push(e.message));
    if (before) window.claude = before;
  });
  const log = () => JSON.parse(localStorage.getItem("utm-builder-log"));
  const urls = () => log().entries.map((e) => e.url.split("?")[0]);
  try {
    localStorage.clear();
    const a = await open("/index.html"), b = await open("/index.html");
    // two tabs
    a.save("https://a.com/1"); b.save("https://b.com/1");
    out.bothSaved = urls();
    await wait(150);
    out.aSees = a.rows(); out.count = a.$('[data-tab="log"]').textContent;
    a.$("[data-del]").click();                                     // deletes b.com/1, the newest
    b.tab("build"); b.save("https://b.com/2");                     // b must not bring it back
    out.afterDelete = urls();
    await wait(150);
    a.tab("build"); b.set("url", "https://half-typed.com/");
    a.act("new-campaign"); a.set("__newcampaign", "summer"); a.act("commit-campaign");
    await wait(150);
    out.bNames = [...b.$('[data-k="cName"]').options].map((o) => o.value); out.bTyping = b.$('[data-k="url"]').value;
    // preview and the typed source
    a.act("clear"); a.fill("https://x.com/a?q=a%20b&flag#sec", "Event — conference"); a.set("utm_source", " Inbound 2025_boston ");
    out.preview = a.preview(); out.sourceField = a.$('[data-k="utm_source"]').value;
    a.act("save"); out.typed = log().entries[0];
    // a skipped creative part
    a.fill("https://x.com/", "Google Ads — display"); a.set("cName", "spring-sale"); a.set("kPeople", "noppl"); a.set("kVersion", "v1");
    out.content = a.preview();
    a.act("clear");
    // edited by hand
    a.fill("https://x.com/"); a.act("edit-url"); a.set("editedUrl", ""); a.act("done-edit");
    const before = log().entries.length; a.act("save"); out.blankSaved = log().entries.length - before;
    out.blankWhy = a.$("#pv").textContent;
    a.act("edit-url"); a.set("editedUrl", "https://y.com/?utm_source=other&utm_medium=social&utm_campaign=c"); a.act("done-edit"); a.act("save");
    out.edited = log().entries[0].f;
    // csv
    a.fill("https://x.com/"); a.set("manager", "=1+1"); a.act("save"); a.tab("log");
    let blob; a.w.URL.createObjectURL = (x) => { blob = x; return "blob:x"; }; a.w.HTMLAnchorElement.prototype.click = () => {};
    a.act("csv"); out.csvStart = [...new Uint8Array(await blob.arrayBuffer())].slice(0, 3); out.csvRow = (await blob.text()).split("\r\n")[1];
    // storage refuses one write of b; a goes on; then storage works again
    b.act("clear");
    const proto = b.w.Storage.prototype, real = proto.setItem;
    proto.setItem = () => { throw new Error("full"); };
    b.save("https://b.com/unsaved"); out.fullToast = b.$("#toast").textContent;
    a.tab("build"); a.save("https://a.com/meanwhile"); await wait(150);
    out.bWhileFull = b.rows(); proto.setItem = real;
    const doomed = log().entries.find((e) => e.url.startsWith("https://a.com/1"));
    a.tab("log"); a.$(`[data-del="${doomed.id}"]`).click();
    b.tab("build"); b.save("https://b.com/later"); out.afterFull = urls();
    // guide
    a.tab("guide"); out.guide = a.$(".guide").textContent;
    // published copies: a shared log that works, one that refuses to load, one that is read-only
    const kept = urls();
    const c = await open("/index.html?claude=shared"); await wait(100);
    c.save("https://shared.com/1"); await wait(50);
    out.published = c.w.published; out.sharedLeftLocalAlone = String(urls()) === String(kept);
    const d = await open("/index.html?claude=reject"); await wait(100);
    out.rejectRows = d.rows().length; d.tab("build"); d.save("https://after-reject.com/1");
    out.rejectKept = kept.every((u) => urls().includes(u)) && urls().includes("https://after-reject.com/1");
    const e = await open("/index.html?claude=readonly"); await wait(100);
    const had = urls(); e.save("https://readonly.com/1"); await wait(100);
    out.readonlyKept = had.every((u) => urls().includes(u)) && urls()[0] === "https://readonly.com/1";
    out.copySelfContained = !/<script[^>]+src=/.test(out.published);
    // the published document has to run with no lib.js beside it
    await fetch("/copy", { method: "POST", body: out.published });
    const p = await open("/copy.html?claude=shared"); await wait(100); out.copyRows = p.rows(); p.tab("build"); p.fill("https://x.com/"); out.copyPreview = p.preview();
    delete out.published;
  } catch (e) { out.errors.push(String(e.stack || e)); }
  await fetch("/done", { method: "POST", body: JSON.stringify(out) });
}

/* stands in for the artifact runtime */
function fakeClaude(kind) {
  window.published = null;
  window.claude = { use: (what) => what !== "artifact" ? Promise.resolve(null)
    : kind === "reject" ? Promise.reject(new Error("no")) : Promise.resolve({
      publish: (doc) => kind === "readonly" ? Promise.reject({ code: "not_writer" }) : (window.published = doc, Promise.resolve()) }) };
}

function run() {
  return new Promise((resolve, reject) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "utm-page-"));
    let copy = "", chrome, timer;
    const finish = (fn, v) => {
      clearTimeout(timer); server.close(); server.closeAllConnections();
      chrome.once("exit", async () => { await removeProfile(dir); fn(v); });
      chrome.kill("SIGKILL");
    };
    const server = http.createServer((req, res) => {
      const u = new URL(req.url, "http://x"), html = (s) => { res.setHeader("content-type", "text/html; charset=utf-8"); res.end(s); };
      if (req.method === "POST") {
        const parts = [];
        req.on("data", (d) => parts.push(d)).on("end", () => {
          const body = Buffer.concat(parts).toString(); res.end();
          if (u.pathname === "/copy") copy = body; else finish(resolve, JSON.parse(body));
        });
      } else if (u.pathname === "/probe.html") html(`<!doctype html><body><script>(${probe})()</script>`);
      else if (u.pathname === "/index.html" || u.pathname === "/copy.html") {
        const page = u.pathname === "/copy.html" ? copy : fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
        const kind = u.searchParams.get("claude");
        html(kind ? page.replace("<body>", `<body><script>(${fakeClaude})("${kind}")</script>`) : page);
      } else if (u.pathname === "/lib.js" && fs.existsSync(path.join(ROOT, "lib.js"))) res.end(fs.readFileSync(path.join(ROOT, "lib.js")));
      else { res.statusCode = 404; res.end(); }
    });
    server.listen(0, "127.0.0.1", () => {
      chrome = spawn(CHROME, ["--headless=new", "--no-first-run", "--disable-gpu", "--no-sandbox", `--user-data-dir=${dir}`,
        "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", `http://127.0.0.1:${server.address().port}/probe.html`], { stdio: "ignore" });
      timer = setTimeout(() => finish(reject, new Error("the page did not answer")), 45000);
    });
  });
}

test("the page in a browser", { skip: CHROME ? false : "Chrome is not installed" }, async (t) => {
  const o = await run();
  await t.test("runs without errors", () => assert.deepEqual(o.errors, []));
  await t.test("two tabs can save", () => assert.deepEqual(o.bothSaved, ["https://b.com/1", "https://a.com/1"]));
  await t.test("each tab sees the other's rows", () => {
    assert.deepEqual(o.aSees, ["https://b.com/1", "https://a.com/1"]);
    assert.match(o.count, /\(2\)/);
  });
  await t.test("a deleted row does not come back", () => assert.deepEqual(o.afterDelete, ["https://b.com/2", "https://a.com/1"]));
  await t.test("a tab whose storage was full loses nothing and overwrites nothing", () => {
    assert.match(o.fullToast, /blocked or full/);
    assert.ok(o.bWhileFull.includes("https://b.com/unsaved") && o.bWhileFull.includes("https://a.com/meanwhile"));
    assert.deepEqual(o.afterFull.slice(0, 3), ["https://b.com/later", "https://b.com/unsaved", "https://a.com/meanwhile"]);
    assert.ok(!o.afterFull.includes("https://a.com/1"));
  });
  await t.test("a new program name reaches the other tab without disturbing it", () => {
    assert.ok(o.bNames.includes("summer"));
    assert.equal(o.bTyping, "https://half-typed.com/");
  });
  await t.test("the preview is the link that is saved, fragment included", () => {
    assert.equal(o.preview, o.typed.url);
    assert.ok(o.preview.startsWith("https://x.com/a?q=a%20b&flag&utm_source=inbound-2025-boston&") && o.preview.endsWith("#sec"), o.preview);
  });
  await t.test("the source field shows the tidied value", () => assert.equal(o.sourceField, "inbound-2025-boston"));
  await t.test("skipped creative parts hold their place", () => assert.match(o.content, /utm_content=cpgn_spring-sale_na_na_na_na_na_na_noppl_na_na_na_v1$/));
  await t.test("an empty edited link is not saved", () => {
    assert.equal(o.blankSaved, 0);
    assert.match(o.blankWhy, /edited link is empty/);
  });
  await t.test("an edited link is logged with its own values", () => assert.equal(o.edited.utm_source, "other"));
  await t.test("the csv opens cleanly in a spreadsheet", () => {
    assert.deepEqual(o.csvStart, [239, 187, 191]);
    assert.ok(o.csvRow.includes(`"'=1+1"`), o.csvRow);
  });
  await t.test("the guide shows the fixed positions", () => {
    assert.ok(o.guide.includes("content_buyers-guide_whitepaper_lgf_na_static_dark_illus_noppl_txt_pain_1200x627_v1"));
    assert.ok(o.guide.includes("the hook is part 11 on every platform"));
  });
  await t.test("a published copy carries lib.js and its rows", () => {
    assert.ok(o.copySelfContained);
    assert.deepEqual(o.copyRows, ["https://shared.com/1"]);
    assert.match(o.copyPreview, /utm_source=hubspot/);
    assert.ok(o.sharedLeftLocalAlone);
  });
  await t.test("a shared log that cannot load or be written never overwrites this browser's log", () => {
    assert.ok(o.rejectRows > 0);
    assert.ok(o.rejectKept);
    assert.ok(o.readonlyKept);
  });
});

/* Real mouse and key events, sent over the DevTools protocol. el.click() would hide a button that is redrawn between the
   press and the release. */
async function drive(steps) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "utm-keys-")), pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const chrome = spawn(CHROME, ["--headless=new", "--no-first-run", "--disable-gpu", "--no-sandbox", `--user-data-dir=${dir}`, "--window-size=1300,1700",
    "--remote-debugging-port=0", "--host-resolver-rules=MAP * ~NOTFOUND", "file://" + encodeURI(path.join(ROOT, "index.html"))], { stdio: "ignore" });
  let ws;
  try {
    let target;
    for (let i = 0; i < 150 && !target; i++) {
      await pause(200);
      try {
        const port = fs.readFileSync(path.join(dir, "DevToolsActivePort"), "utf8").split("\n")[0];
        target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === "page" && x.url.endsWith("index.html"));
      } catch { /* not up yet */ }
    }
    assert.ok(target, "Chrome did not start");
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
    const waiting = {}; let id = 0;
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (waiting[d.id]) waiting[d.id](d); };
    const send = (method, params = {}) => new Promise((r) => { waiting[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const ev = async (expression) => {
      const { result } = await send("Runtime.evaluate", { expression, returnByValue: true });
      assert.ok(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
      return result.result.value;
    };
    for (let i = 0; i < 50 && !(await ev("!!document.querySelector('[data-act=save]')")); i++) await pause(100);
    const click = async (sel) => {
      const p = await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); e.scrollIntoView({ block: "center" });
        const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, ...p, button: "left", clickCount: 1 });
    };
    const type = async (key, text) => { await click(`[data-k="${key}"]`); await send("Input.insertText", { text }); };
    const press = async (key, code) => { for (const t of ["keyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type: t, key, code: key, windowsVirtualKeyCode: code }); };
    const pick = (o) => ev(`for (const [k, v] of Object.entries(${JSON.stringify(o)})) {
      const e = document.querySelector('[data-k="' + k + '"]'); e.value = v;
      for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); }`);
    const start = async (useCase) => {
      await ev("localStorage.clear()"); await click('[data-act="clear"]');
      await pick({ useCase, url: "https://x.com/", cSegment: "business", cPillar: "brand", cGeo: "emea", cOffer: "demo", cStage: "bofu" });
    };
    await steps({ ev, click, type, press, pick, start, saved: () => ev(`(JSON.parse(localStorage.getItem("utm-builder-log")) || { entries: [] }).entries`) });
  } finally {
    if (ws) ws.close();
    const gone = new Promise((r) => chrome.once("exit", r));
    if (chrome.exitCode === null) { chrome.kill("SIGKILL"); await gone; }
    await removeProfile(dir);
  }
}

test("mouse and keyboard", { skip: CHROME ? false : "Chrome is not installed" }, (t) => drive(async (p) => {
  await t.test("the first click on Save works after typing the source", async () => {
    await p.start("Event — conference"); await p.pick({ manager: "Me" });
    await p.type("utm_source", "Inbound 2025"); await p.click('[data-act="save"]');
    assert.deepEqual((await p.saved()).map((e) => e.f.utm_source), ["inbound-2025"]);
  });
  await t.test("and after typing the manager", async () => {
    await p.start("Email — HubSpot"); await p.pick({ manager: "" });
    await p.type("manager", "Me"); await p.click('[data-act="save"]');
    assert.equal((await p.saved()).length, 1);
  });
  await t.test("and after typing the term", async () => {
    await p.start("LinkedIn Ads"); await p.pick({ manager: "Me" });
    await p.type("utm_term", "founders"); await p.click('[data-act="save"]');
    assert.deepEqual((await p.saved()).map((e) => e.f.utm_term), ["founders"]);
  });
  await t.test("and after typing the version", async () => {
    await p.start("LinkedIn Ads"); await p.pick({ manager: "Me" });
    await p.type("kVersion", "v2"); await p.click('[data-act="save"]');
    assert.equal((await p.saved()).length, 1);
  });
  await t.test("the other buttons take the first click too", async () => {
    await p.start("Event — conference");
    await p.type("utm_source", "Some Show"); await p.click('[data-act="new-campaign"]');
    assert.ok(await p.ev("!!document.querySelector('[data-k=__newcampaign]')"));
    await p.click('[data-act="cancel-campaign"]'); await p.type("manager", "x"); await p.click('[data-act="edit-url"]');
    assert.ok(await p.ev("!!document.querySelector('[data-k=editedUrl]')"));
    await p.type("editedUrl", "z"); await p.click('[data-act="done-edit"]');
    assert.ok(await p.ev("!document.querySelector('[data-k=editedUrl]')"));
    await p.type("manager", "y"); await p.click('[data-act="clear"]');
    assert.equal(await p.ev("document.querySelector('[data-k=url]').value"), "");
  });
  await t.test("Tab out of the source goes to the next field", async () => {
    await p.start("Event — conference");
    await p.type("utm_source", "Some Show"); await p.press("Tab", 9);
    assert.equal(await p.ev("document.querySelector('[data-k=utm_source]').value"), "some-show");
    assert.equal(await p.ev("document.activeElement.getAttribute('data-k')"), "cSegment");
  });
}));
