/* The naming rules of the UTM builder: the lists, how a link is put together, what is checked, what is exported.
   No page and no storage in here, so the tests can run it in Node. index.html loads it with a plain script tag, which
   works from a double-clicked file too.

   It is one function because a published copy has to carry it: buildDocument() in index.html writes utmLib.toString()
   into the page. For the same reason, never write a closing script tag in this file. */
function utmLib(){
"use strict";

/* ============================ the lists ============================
   Everything the form offers. Swap in your own values here. */

/* "none" is a real value rather than a blank, so every campaign name keeps
   the same number of parts and stays splittable on "_" */
/* "none" leads so the opt-out is the first thing in the list */
var PROGRAM_CONTENT = ["none","brand","product-a","product-a-video","product-b"];

/* the offer part of the campaign name */
var CAMPAIGN_TERMS = [
  "demo","contact-sales","meeting-requested",
  "product-signup","newsletter-signup","webinar","webinar-od","field-event",
  "whitepaper","website-tools","chatbot","awareness"
];

var PARAM_META = {
  utm_source:{short:"source", src:"Platform"},
  utm_medium:{short:"medium", src:"Format"},
  utm_campaign:{short:"campaign", src:"Campaign name"},
  utm_content:{short:"content", src:"Pillar"},
  utm_term:{short:"term", src:"Variant / detail"}
};

/* Content syndication vendors. Placeholders; replace them with yours. */
var SYND_VENDORS = [
  {v:"vendor-one",   n:"vendor-one"},
  {v:"vendor-two",   n:"vendor-two"},
  {v:"vendor-three", n:"vendor-three"}
];

/* Ad sizes only make sense per platform: IAB units on display, feed and story
   ratios on social, and none at all on search or video — where the format
   field (video15 / video30) already says what it is. */
var SIZES_IAB      = ["300x250","728x90","160x600","300x600","320x50"];
var SIZES_META     = ["1080x1080","1200x628","1080x1920"];
var SIZES_LINKEDIN = ["1200x627","1080x1080","1200x1200"];

/* Which creative attributes apply. A search ad has no colour, imagery or
   size; a video ad has no fixed size. Anything not listed is not shown and
   not required. */
var CREATIVE_ALL    = ["kOffer","kMeans","kFormat","kColour","kImagery","kPeople","kText","kHook","kSize","kVersion"];
/* Search is bought by ad group, and the creative varies within one — every
   hook runs under the same ad group, and there is no versioned ad copy. So
   search keeps only what is constant (offer, means) and names the ad group. */
var CREATIVE_SEARCH = ["kOffer","kMeans","kAdGroup"];
var CREATIVE_VIDEO  = ["kOffer","kMeans","kFormat","kColour","kImagery","kPeople","kText","kHook","kVersion"];

/* Each use case sets source + medium together. The tools named here are well-known
   examples, not a list of what anyone uses.
     s           the fixed source, or sMode "choice" (pick from sChoices) or "free" (typed)
     termMacro   what the platform fills into utm_term by itself, "" when it has to be typed */
var USE_CASES = [
  {g:"Paid", l:"Google Ads — search", m:"cpc", s:"google-ads",
    paid:true, termMacro:"{keyword}", keywordType:true, sizes:[], creative:CREATIVE_SEARCH,
    note:"Google Ads publishes no ad-<i>name</i> macro — <code>{creative}</code> returns a numeric id, so type the ad name."},
  {g:"Paid", l:"Google Ads — display", m:"paid-display", s:"google-ads",
    paid:true, termMacro:"", sizes:SIZES_IAB, creative:CREATIVE_ALL, note:"No keyword on display — type the targeting."},
  /* PMax spans search, display, video and discovery from one asset group, so
     there is no single size and no keyword to report */
  /* its own medium rather than cpc: PMax spend and performance are reported
     separately from search, so folding it into cpc would hide it */
  {g:"Paid", l:"Google Ads — Performance Max", m:"pmax", s:"google-ads",
    paid:true, termMacro:"", sizes:[], creative:CREATIVE_VIDEO,
    note:"PMax has no keyword targeting — <code>{keyword}</code> comes back empty, so type the audience signal or asset group."},
  {g:"Paid", l:"Google Ads — YouTube", m:"video", s:"youtube",
    paid:true, termMacro:"", sizes:[], creative:CREATIVE_VIDEO, note:"No keyword on YouTube — type the targeting."},
  {g:"Paid", l:"Meta Ads", m:"paid-social", s:"meta",
    paid:true, termMacro:"{{adset.name}}", sizes:SIZES_META, creative:CREATIVE_ALL},
  {g:"Paid", l:"LinkedIn Ads", m:"paid-social", s:"linkedin",
    paid:true, termMacro:"", sizes:SIZES_LINKEDIN, creative:CREATIVE_ALL, note:"LinkedIn publishes no macros — type the targeting."},
  {g:"Paid", l:"Programmatic display", m:"paid-display", s:"programmatic",
    paid:true, termMacro:"", sizes:SIZES_IAB, creative:CREATIVE_ALL, note:"No macros set up here — type the targeting."},

  {g:"Email", l:"Email — HubSpot", m:"email", s:"hubspot"},
  {g:"Email", l:"Email — marketing automation", m:"email", s:"marketing-automation"},
  {g:"Email", l:"Email — event platform", m:"email", s:"event-platform"},
  {g:"Email", l:"Email — video platform", m:"email", s:"video-platform"},

  {g:"Referral programs", l:"Partner — HubSpot share", m:"referral", s:"hubspot"},
  {g:"Referral programs", l:"Partner — Shopify share", m:"referral", s:"shopify"},
  {g:"Referral programs", l:"Partner — LinkedIn share", m:"referral", s:"linkedin", note:"Only when LinkedIn is posting on our behalf. If we are posting, use an Organic social use case instead."},
  {g:"Referral programs", l:"Partner — other", m:"referral", sMode:"free", sph:"partner name, lowercase"},

  {g:"Events", l:"Event — partner", m:"conference", sMode:"free", sph:"e.g. inbound, forrester", note:"Lowercase, no spaces."},
  {g:"Events", l:"Event — conference", m:"conference", sMode:"free", sph:"conference name, lowercase", note:"Lowercase, no spaces."},
  {g:"Events", l:"Event — booth QR code", m:"conference", sMode:"free", sph:"event name, lowercase", note:"Lowercase, no spaces."},

  {g:"Organic social", l:"Facebook organic", m:"social", s:"facebook"},
  {g:"Organic social", l:"LinkedIn organic", m:"social", s:"linkedin"},
  {g:"Organic social", l:"Twitter organic", m:"social", s:"twitter"},
  {g:"Organic social", l:"Instagram organic", m:"social", s:"instagram"},
  {g:"Organic social", l:"YouTube organic", m:"social", s:"youtube"},
  {g:"Organic social", l:"Reddit organic", m:"social", s:"reddit"},
  {g:"Organic social", l:"TikTok organic", m:"social", s:"tiktok"},
  {g:"Organic social", l:"Internal team member share", m:"social", s:"linkedin", note:"For sharing the ungated asset to your own LinkedIn network."},

  {g:"Review sites & directories", l:"G2", m:"referral", s:"g2"},
  {g:"Review sites & directories", l:"TrustRadius", m:"referral", s:"trustradius"},
  {g:"Review sites & directories", l:"Capterra", m:"referral", s:"capterra"},
  {g:"Review sites & directories", l:"Gartner Peer Insights", m:"referral", s:"gartner"},
  {g:"Review sites & directories", l:"Review site — other", m:"referral", sMode:"free", sph:"site name, lowercase"},

  {g:"Marketplaces & integrations", l:"HubSpot App Marketplace", m:"referral", s:"hubspot-marketplace"},
  {g:"Marketplaces & integrations", l:"Shopify App Store", m:"referral", s:"shopify-appstore"},
  {g:"Marketplaces & integrations", l:"Marketplace — other", m:"referral", sMode:"free", sph:"marketplace name, lowercase"},

  {g:"In-product", l:"In-product — product tour", m:"referral", s:"product-tour",
    note:"In-product links restart the GA4 session and the traffic is nearly all existing customers. If app and www share a GA4 property with cross-domain measurement, tagging this overwrites the original source — see the Guide."},
  {g:"In-product", l:"In-app banner or announcement", m:"referral", s:"in-app",
    note:"Same caveat as the product tour — check cross-domain measurement before relying on this."},
  {g:"In-product", l:"Release notes", m:"referral", s:"release-notes"},
  {g:"In-product", l:"Help centre article", m:"referral", s:"help-center"},

  {g:"PR & earned media", l:"Press release", m:"referral", sMode:"free", sph:"e.g. businesswire, prnewswire"},
  {g:"PR & earned media", l:"Guest byline or contributed post", m:"referral", sMode:"free", sph:"publication, lowercase"},
  {g:"PR & earned media", l:"Analyst or earned coverage", m:"referral", sMode:"free", sph:"outlet, lowercase"},

  {g:"Sales outreach", l:"Rep LinkedIn message", m:"social", s:"linkedin",
    note:"One-to-one rep outreach, not a sponsored InMail — that is a paid placement and belongs in the Paid format."},
  {g:"Sales outreach", l:"Scheduling link", m:"referral", sMode:"free", sph:"e.g. booking-tool"},
  {g:"Sales outreach", l:"Personalised video", m:"referral", sMode:"free", sph:"e.g. video-tool"},

  {g:"Content syndication", l:"Content syndication", m:"contsynd", sMode:"choice", sChoices:SYND_VENDORS},
  {g:"Content syndication", l:"Content syndication — vendor not on the list", m:"contsynd", sMode:"free", sph:"vendor name, lowercase"}
];

var FORMATS = [
  {k:"campaigns", n:"Campaigns"},
  {k:"events",    n:"Events"},
  {k:"content",   n:"Content"},
  {k:"general",   n:"General"}
];

/* Campaigns, Events and General are the same form over the same use cases —
   they differ only in which program type they are pinned to, which is why the
   type is locked rather than chosen on those three. */
var FORMAT_PROG_TYPE = {content:"content", campaigns:"cpgn", events:"event", general:"ongoing"};

/* The program type leads utm_content, followed by the program name.
   cpgn = a defined campaign, event = a specific event, ongoing = always-on
   activity with no start and end date. */
var PROGRAM_TYPES  = ["content","cpgn","event","ongoing"];

var EMAIL_TYPES = ["newsletter","promotional","behavioral","nurture"];
/* which send in the sequence this link came from: the third part of utm_content on email */
var SENDS       = ["em1","em2","em3","em4","em5","em6","em7","em8"]; /* change to match your longest sequence */

/* Paid only: creative attributes that follow the program name in utm_content.
   Every field owns ONE position, whatever the platform and whatever was
   skipped: a gap is filled with NA. Splitting on "_" therefore always finds
   the hook in the same column. Add new fields at the end. */
var CREATIVE_FIELDS = [
  {k:"kOffer",   label:"Offer",   list:["demo","webinar","whitepaper","freesignup","awareness"]},
  {k:"kMeans",   label:"Means",   list:["chatbot","form","lgf","signup","none"]},
  /* search only — typed, since Google publishes no ad-group-NAME macro */
  {k:"kAdGroup", label:"Ad group", free:true, ph:"e.g. brand-exact", list:[]},
  {k:"kFormat",  label:"Format",  list:["static","carousel","video15","video30","document","message"]},
  {k:"kColour",  label:"Colour",  list:["dark","light","bright"]},
  {k:"kImagery", label:"Imagery", list:["illus","photo","screenshot","noimage"]},
  {k:"kPeople",  label:"People",  list:["ppl","noppl"]},
  {k:"kText",    label:"Text",    list:["txt","notxt"]},
  {k:"kHook",    label:"Hook",    list:["proof","pain","stat","question","offer-led","authority","none"]},
  {k:"kSize",    label:"Size",    bySize:true, list:[]},
  /* typed rather than picked — versions run past any list we would keep */
  {k:"kVersion", label:"Version", free:true, ph:"v1", list:[]}
];
/* sizes use an ASCII x (300x250) rather than the × sign, so the
   value stays clean in a URL */

var SEP = "_";
/* fills the position of a part that was skipped or does not apply. Not "none", which is a real answer for Means and Hook. */
var NA = "na";

/* Campaign name structure:
     segment _ pillar _ geo _ offer _ stage-tactic [_ keyword-type]
   Same in every format; keyword type is paid search only. Because this IS the
   campaign naming convention, the assembled value is also the platform
   campaign name — so it satisfies the CRM exact match by construction. */
/* every part of the campaign name is lowercase — GA4 is case-sensitive, so
   mixed case would split the same campaign in two */
/* the audience the campaign is aimed at */
var SEGMENTS       = ["consumer","business","partner"];
var GEOS           = ["namer","emea","apac","xgeo"];
/* customer sits after the funnel stages — existing-customer activity rather
   than a stage on the way in */
var STAGE_TACTICS  = ["bofu","mofu","tofu","customer"];
var KEYWORD_TYPES  = ["brand-kw","generic-kw","competitor-kw"];

var COMPOSITE_FIELDS = [
  {k:"cSegment", label:"Segment",      list:SEGMENTS},
  {k:"cPillar",  label:"Pillar",       list:PROGRAM_CONTENT},
  {k:"cGeo",     label:"Geo",          list:GEOS},
  {k:"cOffer",   label:"Offer",        list:CAMPAIGN_TERMS},
  {k:"cStage",   label:"Stage-tactic", list:STAGE_TACTICS},
  {k:"cKeyword", label:"Keyword type", list:KEYWORD_TYPES,
   when:function(uc){ return !!(uc && uc.keywordType); }}
];

/* utm_content on campaigns is the placement — where on that source the link
   actually sat. The options depend on the use-case group, because a review
   site and an in-product banner have nothing in common. */
var PLACEMENTS = {
  "Email":                    EMAIL_TYPES,
  "Referral programs":        ["partner-page","newsletter","blog-post","resource-hub","email-footer"],
  "Events":                   ["booth-qr","agenda-listing","sponsor-page","session-slide","event-email"],
  "Organic social":           ["single-image","carousel","video-post","link-in-bio","story","comment"],
  "Review sites & directories":["profile","comparison-page","review-cta","badge","category-page"],
  "Marketplaces & integrations":["listing","integration-page","partner-directory"],
  "In-product":               ["banner","tooltip","empty-state","release-note","nav-link"],
  "PR & earned media":        ["byline","press-release","quote-link","interview"],
  "Sales outreach":           ["dm","signature","scheduling-link","video-message"],
  "Content syndication":      ["asset-landing","nurture-email","newsletter-slot"]
};

/* ============================ parts of a link ============================ */

function findUC(label){
  for(var i=0;i<USE_CASES.length;i++) if(USE_CASES[i].l === label) return USE_CASES[i];
  return null;
}
function placementsFor(uc){ return (uc && PLACEMENTS[uc.g]) || []; }
function isEmail(uc){ return !!(uc && uc.m === "email"); }
function listFor(f, uc){ return f.bySize ? ((uc && uc.sizes) || []) : f.list; }
/* the creative fields a use case shows */
function creativeFor(uc){
  if(!uc || !uc.paid) return [];
  return CREATIVE_FIELDS.filter(function(f){
    return (uc.creative || CREATIVE_ALL).indexOf(f.k) >= 0 && (f.free || listFor(f, uc).length > 0);
  });
}
function compositeFields(uc){
  return COMPOSITE_FIELDS.filter(function(f){ return !f.when || f.when(uc); });
}

function campaignValue(d){
  return compositeFields(findUC(d.useCase)).map(function(f){ return d[f.k] || ""; }).filter(Boolean).join(SEP);
}
/* type _ name _ then the creative on paid or the send on email. Positions never
   move: a skipped part becomes NA, and only NAs at the very end are dropped. */
function contentValue(d){
  var uc = findUC(d.useCase), parts = [d.cName || ""];
  if(uc && uc.paid){
    var shown = creativeFor(uc);
    parts = parts.concat(CREATIVE_FIELDS.map(function(f){ return shown.indexOf(f) >= 0 ? d[f.k] || "" : ""; }));
  } else if(isEmail(uc)) parts.push(d.cSend || "");
  while(parts.length && !parts[parts.length-1]) parts.pop();
  if(!parts.length) return "";
  return [d.cProgType].concat(parts.map(function(p){ return p || NA; })).join(SEP);
}
/* the program name back out of utm_content */
function programNameOf(e){
  var parts = String((e && e.f && e.f.utm_content) || "").split(SEP);
  return PROGRAM_TYPES.indexOf(parts[0]) >= 0 && parts[1] && parts[1] !== NA ? parts[1] : "";
}

/* names and sources: lowercase letters, digits and hyphens. Underscore is left
   out on purpose, because the values are split on it downstream. */
var NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
function slugify(v){
  return String(v||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
    .replace(/[\s_.\/]+/g,"-").replace(/[^a-z0-9-]/g,"").replace(/-+/g,"-").replace(/^-|-$/g,"");
}
/* A typed source is stored the way it is sent, so one partner cannot turn into three rows in a report. */
function sourceOf(d){
  var uc = findUC(d.useCase);
  return uc && uc.sMode === "free" ? slugify(d.utm_source) : String(d.utm_source||"").trim();
}

/* ============================ urls ============================ */

var PARAM_ORDER = ["utm_source","utm_medium","utm_campaign","utm_content","utm_term"];

/* macros such as {keyword} stay readable, or the platform cannot fill them in */
function encVal(v){
  return encodeURIComponent(v).replace(/%7B/g,"{").replace(/%7D/g,"}");
}
function decode(v){
  try{ return decodeURIComponent(v.replace(/\+/g," ")); }catch(e){ return v; }
}
function keyOf(pair){ return decode(pair.split("=")[0]).trim(); }
function isTag(pair){ return /^utm_/i.test(keyOf(pair)); }

function parseBase(raw){
  var s = String(raw||"").trim();
  if(!s) return {ok:false, empty:true};
  /* a colon after the first word is a scheme (mailto:), unless a port follows it (example.com:8080) */
  var scheme = /^([a-z][a-z0-9+.-]*):(?!\d+(?:[\/?#]|$))/i.exec(s);
  if(scheme && !/^https?$/i.test(scheme[1]))
    return {ok:false, msg:"Only web links can be tagged, and this one starts with “" + scheme[1].toLowerCase() + ":”."};
  if(/^\/\//.test(s)) s = "https:" + s;
  else if(!scheme) s = "https://" + s;
  var u;
  try{ u = new URL(s); }catch(e){ return {ok:false, msg:"That isn’t a valid URL."}; }
  if(u.username || u.password)
    return {ok:false, msg:"That looks like an email address or a link with a login in it. Remove everything up to the @."};
  if(!/[^.]\.[^.]/.test(u.hostname)) return {ok:false, msg:"That doesn’t look like a full domain."};
  return {ok:true, url:u};
}

/* Takes the utm tags out of "a=1&utm_source=x" and leaves every other character as it was: URLSearchParams would
   rewrite the rest too, turning %20 into + and "flag" into "flag=". */
function stripTags(query, found){
  return query.split("&").filter(function(p){
    if(!isTag(p)) return true;
    var k = keyOf(p); if(found.indexOf(k) < 0) found.push(k);
    return false;
  }).join("&");
}
/* The address without its tags, in pieces. Tags can also sit in the fragment of a single-page app: #/plans?utm_source=x */
function cleanBase(u){
  var stripped = [], kept = stripTags(u.search.slice(1), stripped), hash = u.hash, q = hash.indexOf("?");
  if(q >= 0){
    var rest = stripTags(hash.slice(q+1), stripped);
    hash = hash.slice(0, q) + (rest ? "?" + rest : "");
  } else if(isTag(hash.slice(1))){
    var left = stripTags(hash.slice(1), stripped);
    hash = left ? "#" + left : "";
  }
  return {base:u.origin + u.pathname, kept:kept, hash:hash, stripped:stripped};
}

function activeParams(d){
  return PARAM_ORDER.map(function(k){
    return {k:k, v:k === "utm_source" ? sourceOf(d) : String(d[k]||"").trim()};
  }).filter(function(x){ return x.v !== ""; });
}

function buildURL(d){
  var p = parseBase(d.url);
  if(!p.ok) return {ok:false, empty:!!p.empty, msg:p.msg, stripped:[]};
  var c = cleanBase(p.url), params = activeParams(d);
  var qs = [c.kept].concat(params.map(function(x){ return x.k + "=" + encVal(x.v); })).filter(Boolean).join("&");
  return {ok:true, url:c.base + (qs ? "?" + qs : "") + c.hash, base:c.base, kept:c.kept, hash:c.hash,
          stripped:c.stripped, params:params};
}

/* What a hand-edited link really carries. GA4 reads the query only, and only lowercase tag names. */
function readLink(raw){
  var p = parseBase(raw), tags = {}, errs = [];
  if(p.empty) return {ok:false, errs:["The edited link is empty. Type one, or go back to the fields."], tags:tags};
  if(!p.ok) return {ok:false, errs:["Edited link: " + p.msg], tags:tags};
  p.url.search.slice(1).split("&").filter(isTag).forEach(function(pair){
    var k = keyOf(pair), eq = pair.indexOf("=");
    if(k !== k.toLowerCase()) errs.push("Edited link: write " + k + " in lowercase, or GA4 ignores it.");
    else if(tags.hasOwnProperty(k)) errs.push("Edited link: " + k + " is in there twice.");
    else tags[k] = eq < 0 ? "" : decode(pair.slice(eq+1)).trim();
  });
  ["utm_source","utm_medium","utm_campaign"].forEach(function(k){
    var v = tags[k];
    if(!v) errs.push("Edited link: " + k + " is missing.");
    else if(/[A-Z\s]/.test(v.replace(/\{[^{}]*\}/g,"")))
      errs.push("Edited link: " + k + " must be lowercase with no spaces.");
  });
  var c = cleanBase(p.url);
  return {ok:!errs.length, errs:errs, tags:tags, url:p.url.href,
          dest:c.base + (c.kept ? "?" + c.kept : "") + c.hash};
}

function finalURL(d){
  var r = d.edited ? readLink(d.editedUrl) : buildURL(d);
  return r.url || "";
}

/* One saved row. A hand-edited link is logged with the values it carries, not with what the fields say. */
function entryFrom(d, id, ts){
  var link = d.edited ? readLink(d.editedUrl) : null, f = {};
  PARAM_ORDER.forEach(function(k){
    f[k] = link ? link.tags[k] || "" : k === "utm_source" ? sourceOf(d) : String(d[k]||"").trim();
  });
  return {id:id, ts:ts, fmt:d.fmt, base:link ? link.dest : String(d.url||"").trim(), manager:String(d.manager||"").trim(),
          url:finalURL(d), f:f};
}

/* ============================ checks ============================ */

function problems(d){
  var errs = [], uc = findUC(d.useCase);
  if(!String(d.manager||"").trim()) errs.push("Add the program manager.");
  /* utm_content and utm_term are optional: a blank one is simply left off the
     URL. What is typed still has to be well formed. */
  creativeFor(uc).forEach(function(f){
    if(f.free && d[f.k] && !NAME_RE.test(d[f.k]))
      errs.push(f.label + " must be lowercase letters, digits and hyphens — no underscores or spaces.");
  });
  compositeFields(uc).forEach(function(f){
    if(!d[f.k]) errs.push("Choose a " + f.label.toLowerCase() + ".");
  });
  var p = parseBase(d.url);
  if(p.empty) errs.push("Add a destination URL.");
  else if(!p.ok) errs.push(p.msg);
  if(!uc) errs.push("Choose a use case.");
  if(!sourceOf(d)) errs.push(String(d.utm_source||"").trim()
    ? "The source needs letters or digits (utm_source)." : "Add the source (utm_source).");
  if(d.edited) errs = errs.concat(readLink(d.editedUrl).errs);
  return errs;
}

/* ============================ the log ============================ */

function strings(a){ return (Array.isArray(a) ? a : []).filter(function(x){ return typeof x === "string" && x; }); }
/* whatever was stored, in the shape the page expects */
function normalise(s){
  if(!s || typeof s !== "object") s = {};
  var out = {v:3, entries:[], campaigns:{}}, c = s.campaigns && typeof s.campaigns === "object" ? s.campaigns : {};
  out.entries = (Array.isArray(s.entries) ? s.entries : []).filter(function(e){ return e && typeof e === "object" && e.id; })
    .map(function(e){
      var f = e.f && typeof e.f === "object" ? e.f : {}, row = {id:String(e.id), f:{}};
      ["ts","fmt","base","manager","url"].forEach(function(k){ row[k] = String(e[k] == null ? "" : e[k]); });
      PARAM_ORDER.forEach(function(k){ row.f[k] = String(f[k] == null ? "" : f[k]); });
      return row;
    });
  PROGRAM_TYPES.forEach(function(t){ out.campaigns[t] = strings(c[t]); });
  /* an older log kept one flat list of names, most of them campaigns */
  if(Array.isArray(s.campaigns)) out.campaigns.cpgn = strings(s.campaigns);
  return out;
}

/* Every change is a small operation on a log, never "write what this tab has in memory". The page runs it on the
   newest stored copy, so two tabs can save and delete in any order and nothing is lost or comes back. */
var OPS = {
  addEntry:function(s, e){
    if(!s.entries.some(function(x){ return x.id === e.id; })) s.entries.unshift(e);
  },
  removeEntry:function(s, id){ s.entries = s.entries.filter(function(x){ return x.id !== id; }); },
  addCampaign:function(s, type, name){ if(s.campaigns[type].indexOf(name) < 0) s.campaigns[type].push(name); },
  removeCampaign:function(s, type, name){
    s.campaigns[type] = s.campaigns[type].filter(function(n){ return n !== name; });
  },
  merge:function(s, other){ var m = mergeLogs(s, other); s.entries = m.entries; s.campaigns = m.campaigns; }
};
function applyOp(s, op){
  var out = normalise(JSON.parse(JSON.stringify(s)));
  OPS[op[0]].apply(null, [out].concat(op.slice(1)));
  return out;
}
/* two logs into one, newest first. Used when a shared log turns out to be read-only and work moves to this browser */
function mergeLogs(a, b){
  var out = normalise(a), other = normalise(b), seen = {};
  out.entries.forEach(function(e){ seen[e.id] = 1; });
  out.entries = out.entries.concat(other.entries.filter(function(e){ return !seen[e.id]; }))
    .sort(function(x,y){ return x.ts < y.ts ? 1 : x.ts > y.ts ? -1 : 0; });
  PROGRAM_TYPES.forEach(function(t){
    other.campaigns[t].forEach(function(n){ OPS.addCampaign(out, t, n); });
  });
  return out;
}

/* why a new program name is refused, or null */
function campaignNameError(v){
  if(!v) return "Type a program name first.";
  if(NAME_RE.test(v)) return v === NA ? "“na” marks a part that was left out. Choose another name." : null;
  /* underscore is the dangerous one: utm_content is split on "_", so a
     name containing one would silently become two parts downstream */
  if(v.indexOf("_") >= 0) return "No underscores — utm_content is split on “_”, so one here would break the name into extra parts. Use hyphens.";
  if(/[A-Z]/.test(v)) return "Lowercase only — GA4 counts “" + v + "” and “" + v.toLowerCase() + "” as two different names.";
  if(/\s/.test(v)) return "No spaces — use hyphens instead.";
  return "Letters, numbers and single hyphens only.";
}

/* ============================ export ============================ */

var COLS = ["Saved","Format","Destination URL","utm_source","utm_medium","utm_campaign","utm_content","utm_term","Program manager","Final URL"];

function fmtTS(iso){
  var d = new Date(iso), p = function(n){ return (n<10?"0":"") + n; };
  if(isNaN(d)) return String(iso||"");
  return d.getFullYear() + "-" + p(d.getMonth()+1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
}
function rowOf(e){
  return [fmtTS(e.ts), e.fmt, e.base, e.f.utm_source, e.f.utm_medium, e.f.utm_campaign, e.f.utm_content, e.f.utm_term,
          e.manager, e.url];
}
/* A cell that starts with = + - or @ runs as a formula in a spreadsheet. The apostrophe makes it plain text. */
function plain(v){ v = String(v==null?"":v); return /^\s*[=+\-@]|^[\t\r]/.test(v) ? "'" + v : v; }
function tsv(rows, withHeader){
  var line = function(r){ return r.map(function(v){ return plain(v).replace(/[\t\r\n]+/g," "); }).join("\t"); };
  return (withHeader ? [COLS] : []).concat(rows).map(line).join("\n");
}
function csv(rows){
  var line = function(r){ return r.map(function(v){ return '"' + plain(v).replace(/"/g,'""') + '"'; }).join(","); };
  return [COLS].concat(rows).map(line).join("\r\n");
}
/* without this mark at the start of the file, Excel reads é as Ã© */
var BOM = "\ufeff";

return {
  PARAM_META:PARAM_META, USE_CASES:USE_CASES, FORMATS:FORMATS, FORMAT_PROG_TYPE:FORMAT_PROG_TYPE, PROGRAM_TYPES:PROGRAM_TYPES,
  PROGRAM_CONTENT:PROGRAM_CONTENT, CAMPAIGN_TERMS:CAMPAIGN_TERMS, EMAIL_TYPES:EMAIL_TYPES, SENDS:SENDS, SEGMENTS:SEGMENTS, GEOS:GEOS,
  STAGE_TACTICS:STAGE_TACTICS, KEYWORD_TYPES:KEYWORD_TYPES, CREATIVE_FIELDS:CREATIVE_FIELDS, COMPOSITE_FIELDS:COMPOSITE_FIELDS,
  PARAM_ORDER:PARAM_ORDER, SEP:SEP, NA:NA, BOM:BOM,
  findUC:findUC, placementsFor:placementsFor, isEmail:isEmail, listFor:listFor, creativeFor:creativeFor, compositeFields:compositeFields,
  campaignValue:campaignValue, contentValue:contentValue, programNameOf:programNameOf, slugify:slugify, sourceOf:sourceOf,
  encVal:encVal, parseBase:parseBase, buildURL:buildURL, readLink:readLink, finalURL:finalURL, entryFrom:entryFrom, problems:problems,
  normalise:normalise, applyOp:applyOp, mergeLogs:mergeLogs, campaignNameError:campaignNameError,
  fmtTS:fmtTS, rowOf:rowOf, tsv:tsv, csv:csv
};
}
var UTM = utmLib();
if(typeof module !== "undefined") module.exports = UTM;
