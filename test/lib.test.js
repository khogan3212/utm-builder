"use strict";
/* The rules in lib.js on their own: no page, no storage. */
const test = require("node:test");
const assert = require("node:assert/strict");
const U = require("../lib.js");

const draft = (over) => Object.assign({
  fmt: "campaigns", cProgType: "cpgn", useCase: "Email — HubSpot", manager: "Me", url: "https://x.com/",
  cSegment: "business", cPillar: "brand", cGeo: "emea", cOffer: "demo", cStage: "bofu",
  utm_source: "hubspot", utm_medium: "email", utm_campaign: "business_brand_emea_demo_bofu", utm_content: "", utm_term: "",
}, over);
const TAGS = "utm_source=hubspot&utm_medium=email&utm_campaign=business_brand_emea_demo_bofu";
const link = (url) => U.buildURL(draft({ url })).url;

/* ---- destination links ---- */

test("everything on the link that is not a utm tag stays exactly as it was", () => {
  assert.equal(link("https://x.com/a?q=a%20b&flag#sec"), `https://x.com/a?q=a%20b&flag&${TAGS}#sec`);
  assert.equal(link("https://x.com/?a=1+2&b=%2F&b=2"), `https://x.com/?a=1+2&b=%2F&b=2&${TAGS}`);
  assert.equal(link("x.com:8080/p"), `https://x.com:8080/p?${TAGS}`);
});

test("old tags go, in any capitals and in the fragment of a single-page app", () => {
  const r = U.buildURL(draft({ url: "https://x.com/?UTM_Source=old&keep=1&utm_id=9&utm_source_platform=y" }));
  assert.equal(r.url, `https://x.com/?keep=1&${TAGS}`);
  assert.deepEqual(r.stripped, ["UTM_Source", "utm_id", "utm_source_platform"]);
  assert.equal(link("https://x.com/#/plans?utm_source=old&id=3"), `https://x.com/?${TAGS}#/plans?id=3`);
  assert.equal(link("https://x.com/#/plans?utm_source=old"), `https://x.com/?${TAGS}#/plans`);
  assert.equal(link("https://x.com/#utm_source=old"), `https://x.com/?${TAGS}`);
});

test("the preview gets the fragment too", () => {
  assert.equal(U.buildURL(draft({ url: "https://x.com/a#sec" })).hash, "#sec");
});

test("links that cannot be tagged are refused with a reason", () => {
  for (const [url, why] of [["mailto:a@b.com", /web links/], ["ftp://x.com/a", /web links/], ["javascript:alert(1)", /web links/],
    ["https://user:pw@x.com/p", /login/], ["a@b.com", /email address/], ["http://localhost:3000", /full domain/], ["https://", /valid/]]) {
    const p = U.parseBase(url);
    assert.equal(p.ok, false, url);
    assert.match(p.msg, why, url);
  }
  assert.equal(U.parseBase("  ").empty, true);
});

test("macros stay readable, other characters are encoded", () => {
  const r = U.buildURL(draft({ utm_term: "{keyword}" })).url;
  assert.ok(r.endsWith("&utm_term={keyword}"), r);
  assert.ok(U.buildURL(draft({ utm_term: "a&b c" })).url.endsWith("&utm_term=a%26b%20c"));
});

/* ---- typed sources ---- */

test("a typed source is sent and stored as one tidy value", () => {
  const d = draft({ useCase: "Event — conference", utm_medium: "conference", utm_source: " Inbound 2025_boston " });
  assert.equal(U.sourceOf(d), "inbound-2025-boston");
  assert.match(U.buildURL(d).url, /utm_source=inbound-2025-boston&/);
  assert.equal(U.entryFrom(d, "1", "").f.utm_source, "inbound-2025-boston");
  assert.deepEqual(U.problems(d), []);
  assert.equal(U.slugify("Café.Zürich / News"), "cafe-zurich-news");
});

test("a source with nothing usable in it is refused", () => {
  assert.ok(U.problems(draft({ useCase: "Event — conference", utm_source: "!!!" })).some((m) => /letters or digits/.test(m)));
  assert.ok(U.problems(draft({ useCase: "Event — conference", utm_source: "" })).some((m) => /Add the source/.test(m)));
});

/* ---- positions in utm_content ---- */

const paid = (useCase, over) => U.contentValue(Object.assign({ useCase, cProgType: "cpgn", cName: "spring-sale" }, over)).split("_");
const at = (k) => 2 + U.CREATIVE_FIELDS.findIndex((f) => f.k === k);

test("a creative detail keeps its position whatever was skipped", () => {
  const p = paid("Google Ads — display", { kFormat: "static", kPeople: "noppl", kVersion: "v1" });
  assert.equal(p[at("kFormat")], "static");
  assert.equal(p[at("kPeople")], "noppl");
  assert.equal(p[at("kVersion")], "v1");
  assert.equal(p[at("kOffer")], "na");
});

test("the position is the same on every platform", () => {
  for (const uc of U.USE_CASES.filter((u) => u.paid && U.creativeFor(u).some((f) => f.k === "kHook")))
    assert.equal(paid(uc.l, { kHook: "pain" })[at("kHook")], "pain", uc.l);
  for (const uc of U.USE_CASES.filter((u) => u.paid)) assert.equal(paid(uc.l, { kMeans: "none" })[at("kMeans")], "none", uc.l);
});

test("empty ends are left off, and a value the platform does not have is not sent", () => {
  assert.deepEqual(paid("Meta Ads", {}), ["cpgn", "spring-sale"]);
  assert.deepEqual(paid("Google Ads — search", { kOffer: "demo", kHook: "pain" }), ["cpgn", "spring-sale", "demo"]);
  assert.equal(U.contentValue({ useCase: "Meta Ads", cProgType: "cpgn" }), "");
  assert.equal(U.contentValue({ useCase: "Email — HubSpot", cProgType: "cpgn", cSend: "em2" }), "cpgn_na_em2");
});

test("the program name comes back out of utm_content", () => {
  const name = (c) => U.programNameOf({ f: { utm_content: c } });
  assert.equal(name("event_demo-day_na_form"), "demo-day");
  assert.equal(name("cpgn_na_em2"), "");
  assert.equal(name(""), "");
});

/* ---- links edited by hand ---- */

const edited = (editedUrl) => draft({ edited: true, editedUrl });

test("a hand-edited link is checked", () => {
  for (const [url, why] of [["", /empty/], ["https://x.com/", /utm_source is missing/], ["mailto:a@b.com", /web links/],
    ["https://x.com/?utm_source=A&utm_medium=email&utm_campaign=c", /utm_source must be lowercase/],
    ["https://x.com/?UTM_Source=a&utm_medium=email&utm_campaign=c", /UTM_Source in lowercase/],
    ["https://x.com/?utm_source=a&utm_source=b&utm_medium=email&utm_campaign=c", /twice/]])
    assert.ok(U.problems(edited(url)).some((m) => why.test(m)), url);
  assert.deepEqual(U.problems(edited("https://x.com/?utm_source=meta&utm_medium=cpc&utm_campaign={campaign.Name}")), []);
});

test("the log stores what the hand-edited link carries", () => {
  const e = U.entryFrom(edited("https://y.com/p?a=1&utm_source=other&utm_medium=social&utm_campaign=c%20d&utm_term=t#s"), "1", "");
  assert.deepEqual(e.f, { utm_source: "other", utm_medium: "social", utm_campaign: "c d", utm_content: "", utm_term: "t" });
  assert.equal(e.base, "https://y.com/p?a=1#s");
  assert.equal(e.url, "https://y.com/p?a=1&utm_source=other&utm_medium=social&utm_campaign=c%20d&utm_term=t#s");
});

/* ---- the log ---- */

const row = (id, ts = "2025-01-0" + id) => ({ id: String(id), ts, fmt: "campaigns", base: "", manager: "", url: "u" + id, f: {} });
const ids = (s) => s.entries.map((e) => e.id);

test("operations work on the newest log and leave the old one alone", () => {
  const start = U.normalise({ entries: [row(1), row(2)] });
  const added = U.applyOp(start, ["addEntry", row(3)]);
  assert.deepEqual(ids(added), ["3", "1", "2"]);
  assert.deepEqual(ids(start), ["1", "2"]);
  assert.deepEqual(ids(U.applyOp(added, ["addEntry", row(3)])), ["3", "1", "2"]);
  assert.deepEqual(ids(U.applyOp(added, ["removeEntry", "1"])), ["3", "2"]);
  const named = U.applyOp(start, ["addCampaign", "event", "demo-day"]);
  assert.deepEqual(named.campaigns.event, ["demo-day"]);
  assert.deepEqual(U.applyOp(named, ["removeCampaign", "event", "demo-day"]).campaigns.event, []);
});

test("two logs merge without losing or doubling a row", () => {
  const a = { entries: [row(3), row(1)], campaigns: { event: ["a"] } }, b = { entries: [row(2), row(1)], campaigns: { event: ["a", "b"] } };
  const m = U.mergeLogs(a, b);
  assert.deepEqual(ids(m), ["3", "2", "1"]);
  assert.deepEqual(m.campaigns.event, ["a", "b"]);
});

test("a damaged log is read as far as it goes", () => {
  const s = U.normalise({ entries: [null, 5, { id: "1" }, { f: {} }], campaigns: { cpgn: ["ok", 7, null], event: "x" } });
  assert.deepEqual(ids(s), ["1"]);
  assert.equal(s.entries[0].f.utm_source, "");
  assert.deepEqual(s.campaigns, { content: [], cpgn: ["ok"], event: [], ongoing: [] });
  assert.deepEqual(U.normalise("x").entries, []);
  assert.deepEqual(U.normalise({ v: 2, campaigns: ["old"] }).campaigns.cpgn, ["old"]);
});

test("program names that would break the split are refused", () => {
  for (const [name, why] of [["a_b", /underscores/], ["Spring", /Lowercase/], ["a b", /spaces/], ["a!", /Letters/], ["", /Type/], ["na", /left out/]])
    assert.match(U.campaignNameError(name), why, name);
  assert.equal(U.campaignNameError("spring-sale-2"), null);
});

/* ---- export ---- */

test("cells cannot run as formulas, in the file or when pasted", () => {
  const e = Object.assign(row(1, ""), { manager: '=HYPERLINK("http://x","é")' });
  assert.ok(U.csv([U.rowOf(e)]).includes('"\'=HYPERLINK(""http://x"",""é"")"'));
  assert.ok(U.tsv([U.rowOf(e)], false).includes("\t'=HYPERLINK("));
  for (const v of ["+1", "-1", "@x", " =1", "\t=1"]) assert.ok(U.csv([[v]]).split("\r\n")[1].startsWith("\"'"), JSON.stringify(v));
  assert.ok(U.csv([["a=b"]]).endsWith('"a=b"'));
  assert.equal(U.BOM.charCodeAt(0), 0xfeff);
});

test("a row has one cell per column", () => {
  assert.equal(U.rowOf(row(1)).length, U.csv([]).split(",").length);
});

/* ---- the lists ---- */

test("every use case is complete", () => {
  const names = U.USE_CASES.map((u) => u.l);
  assert.equal(new Set(names).size, names.length);
  for (const u of U.USE_CASES) {
    assert.ok(u.m && (u.s || u.sMode), u.l);
    if (!u.paid) assert.ok(U.placementsFor(u).length, u.l);
    if (u.s) assert.equal(U.slugify(u.s), u.s, u.l);
  }
});

test("email and in-product tools are listed by type, HubSpot apart", () => {
  const sources = (g) => U.USE_CASES.filter((u) => u.g === g).map((u) => u.s);
  assert.deepEqual(sources("Email"), ["hubspot", "marketing-automation", "event-platform", "video-platform"]);
  assert.deepEqual(sources("In-product"), ["product-tour", "in-app", "release-notes", "help-center"]);
});

test("the library can be written into a page", () => {
  const src = require("node:fs").readFileSync(require.resolve("../lib.js"), "utf8");
  assert.ok(!/<\/script/i.test(src));
});
