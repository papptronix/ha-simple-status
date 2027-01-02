// Simple Status 0.18.0 | MIT License | built from app/ and src/: do not edit

// app/dom.js
var kept = /* @__PURE__ */ new Map();
var save = () => {
};
var storage = {
  getItem: (k) => kept.has(k) ? kept.get(k) : null,
  setItem: (k, v) => {
    if (kept.get(k) !== String(v)) {
      kept.set(k, String(v));
      save();
    }
  },
  removeItem: (k) => {
    if (kept.delete(k)) save();
  },
  clear: () => {
    if (kept.size) {
      kept.clear();
      save();
    }
  }
};
function remember(data, changed = () => {
}) {
  kept.clear();
  for (const [k, v] of Object.entries(data || {})) kept.set(k, String(v));
  save = () => changed(Object.fromEntries(kept));
}
var Part = class {
  constructor() {
    this.innerHTML = "";
    this.className = "";
    this.dataset = {};
    this.style = { setProperty() {
    }, removeProperty() {
    } };
  }
  addEventListener() {
  }
  removeEventListener() {
  }
  setAttribute() {
  }
  setPointerCapture() {
  }
  focus() {
  }
  getBoundingClientRect() {
    return { left: 0, width: 338 };
  }
  contains() {
    return false;
  }
  querySelectorAll() {
    return [];
  }
};
var Root = class {
  constructor() {
    this.parts = null;
    this.activeElement = null;
    this._html = "";
  }
  set innerHTML(v) {
    this._html = v;
    this.parts = /* @__PURE__ */ new Map();
  }
  get innerHTML() {
    return this._html;
  }
  querySelector(s) {
    if (!this.parts) return null;
    let p = this.parts.get(s);
    if (!p) this.parts.set(s, p = new Part());
    return p;
  }
  // (nothing before the page is built, as in a browser)
  addEventListener() {
  }
};
var g = globalThis;
var defined = /* @__PURE__ */ new Map();
g.window = g;
g.document = { hidden: false, addEventListener() {
}, removeEventListener() {
} };
g.localStorage = storage;
g.history = { pushState() {
} };
g.requestAnimationFrame = (fn) => setTimeout(fn, 16);
g.cancelAnimationFrame = (id) => clearTimeout(id);
g.dispatchEvent = () => true;
if (typeof g.CustomEvent !== "function") g.CustomEvent = class {
  constructor(type, o = {}) {
    this.type = type;
    this.detail = o.detail;
  }
};
var HEARD = /* @__PURE__ */ Symbol("listeners");
g.HTMLElement = class {
  constructor() {
    this.isConnected = false;
    this[HEARD] = /* @__PURE__ */ new Map();
  }
  attachShadow() {
    this.shadowRoot = new Root();
    return this.shadowRoot;
  }
  addEventListener(t, f) {
    if (!this[HEARD].has(t)) this[HEARD].set(t, /* @__PURE__ */ new Set());
    this[HEARD].get(t).add(f);
  }
  removeEventListener(t, f) {
    this[HEARD].get(t)?.delete(f);
  }
  dispatchEvent(e) {
    for (const f of this[HEARD].get(e.type) || []) f(e);
    return true;
  }
};
g.customElements = { define: (n, c) => defined.set(n, c), get: (n) => defined.get(n) };
console.info = () => {
};

// src/clock.js
var formats = /* @__PURE__ */ new Map();
function format(tz) {
  let f = formats.get(tz);
  if (!f) {
    const opt = { hourCycle: "h23", weekday: "long", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" };
    try {
      f = new Intl.DateTimeFormat("en-US", { ...opt, timeZone: tz || void 0 });
    } catch (_) {
      f = new Intl.DateTimeFormat("en-US", opt);
    }
    formats.set(tz, f);
  }
  return f;
}
function local(T, tz) {
  const out = {};
  for (const p of format(tz).formatToParts(new Date(T * 1e3))) {
    if (p.type === "weekday") out.weekday = p.value;
    else if (p.type === "year") out.y = +p.value;
    else if (p.type === "month") out.mo = +p.value;
    else if (p.type === "day") out.d = +p.value;
    else if (p.type === "hour") out.h = +p.value % 24;
    else if (p.type === "minute") out.mi = +p.value;
    else if (p.type === "second") out.s = +p.value;
  }
  return out;
}
var hourOf = (T, tz) => local(T, tz).h;
var secondOfDay = (T, tz) => {
  const l = local(T, tz);
  return l.h * 3600 + l.mi * 60 + l.s;
};
function midnight(T, tz) {
  T = Math.floor(T);
  const m = T - secondOfDay(T, tz), s = secondOfDay(m, tz);
  return s === 0 ? m : s > 43200 ? m + 86400 - s : m - s;
}
var nextDay = (day, tz) => midnight(day + 26 * 3600, tz);
var dayBefore = (day, tz) => midnight(day - 2 * 3600, tz);
function wall(day, sec, tz) {
  const t = day + sec;
  let off = (sec - secondOfDay(t, tz)) % 86400;
  if (off > 43200) off -= 86400;
  else if (off < -43200) off += 86400;
  return Math.abs(off) <= 7200 ? t + off : t;
}
function clock(T, tz, { h12 = true, ampm = true } = {}) {
  const l = local(T, tz), mm = String(l.mi).padStart(2, "0");
  if (!h12) return `${String(l.h).padStart(2, "0")}:${mm}`;
  return `${l.h % 12 || 12}:${mm}${ampm ? l.h < 12 ? " AM" : " PM" : ""}`;
}
function clockWord(T, tz, o) {
  const l = local(T, tz);
  if (l.mi === 0 && l.h === 0) return "midnight";
  if (l.mi === 0 && l.h === 12) return "noon";
  return clock(T, tz, o);
}
function span(sec) {
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return `${sec} sec`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) {
    const h = Math.floor(min / 60), m = Math.round(min % 60 / 5) * 5;
    return m === 60 ? `${h + 1} h` : m ? `${h} h ${m} min` : `${h} h`;
  }
  const d = Math.round(min / 1440);
  return d === 1 ? "1 day" : `${d} days`;
}
var ago = (sec) => sec < 45 ? sec < 10 ? "just now" : `${Math.round(sec / 5) * 5} seconds ago` : `${span(sec)} ago`;
var silentFor = (T, now, tz, o) => {
  const s = since(T, now, tz, o);
  return / ago$/.test(s) ? `for ${s.slice(0, -4)}` : `since ${s}`;
};
var MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
var dayOf = (t, tz, now) => {
  const d = Math.round((midnight(Math.floor(now), tz) - midnight(Math.floor(t), tz)) / 86400), l = local(t, tz);
  return d === 0 ? "" : d < 7 ? l.weekday.slice(0, 3) : `${MONTHS[l.mo - 1]} ${l.d}`;
};
var hourOn = (T, now, tz, o) => {
  const day = midnight(T, tz) < midnight(now, tz) ? dayOf(T, tz, now) : "";
  return `${day ? `${day} ` : ""}${clock(T, tz, o)}`;
};
var hoursOn = (a, b, now, tz, o) => {
  const from = hourOn(a, now, tz, o), to = hourOn(b, now, tz, o), day = (s) => s.replace(/\d+:\d\d.*$/, "");
  if (from === to) return from;
  if (day(from) !== day(to)) return `${from} \u2013 ${to}`;
  const end = to.slice(day(to).length), half = end.match(/\s?[AP]M$/)?.[0] || "";
  return `${half && from.endsWith(half) ? from.slice(0, -half.length) : from} \u2013 ${end}`;
};
function byDay(list3, now, tz) {
  const day = midnight(now, tz), five = wall(day, 5 * 3600, tz), up = now >= five, late = list3.filter((m) => m.on >= (up ? five : day)), early = list3.filter((m) => !late.includes(m));
  return [{ day: up ? "today" : "tonight", list: late }, { day: early.every((m) => m.on >= day || hourOf(m.on, tz) >= 18) ? "last night" : "yesterday", list: early }].filter((d) => d.list.length);
}
function since(T, now, tz, o) {
  const days = Math.round((midnight(now, tz) - midnight(T, tz)) / 86400);
  if (days <= 0) return clock(T, tz, o);
  if (days === 1) return `yesterday ${clock(T, tz, o)}`;
  return days < 7 ? local(T, tz).weekday : `${days} days ago`;
}

// src/day.js
var dayStart = (now, tz) => {
  const day = midnight(Math.floor(now), tz), six = wall(day, 6 * 3600, tz), eve = midnight(day - 7200, tz);
  if (now >= wall(day, 4 * 3600, tz) && now < wall(day, 12 * 3600, tz)) return wall(eve, 18 * 3600, tz);
  return six <= now ? six : wall(eve, 6 * 3600, tz);
};
function homeBand(w, from, to) {
  const people2 = w.units.filter((u) => u.kind === "person");
  if (!(to > from)) return [];
  if (!people2.length) return [{ from, to, out: false }];
  const lines2 = people2.map((u) => w.line(u)), at2 = /* @__PURE__ */ new Set([from]);
  for (const l of lines2) for (const [t] of l) if (t > from && t < to) at2.add(t);
  const out = [];
  for (const t of [...at2].sort((a, b) => a - b)) {
    const empty = people2.every((u) => w.through(u, t) === false), last3 = out[out.length - 1];
    if (last3 && last3.out === empty) continue;
    if (last3) last3.to = t;
    out.push({ from: t, to, out: empty });
  }
  return out.filter((s) => !(s.out && s.to - s.from < 300 && s.to < to)).reduce((l, s) => {
    const p = l[l.length - 1];
    if (p && p.out === s.out) p.to = s.to;
    else l.push({ ...s });
    return l;
  }, []);
}
function fit(items, from, to, gap = 14) {
  const out = [];
  let edge = from;
  items.forEach((m, i) => {
    const left = Math.min(Math.max(m.x - m.width / 2, i ? 0 : edge), to - m.width);
    if (i && left < edge) return;
    out.push({ i, left: Math.max(0, left) });
    edge = left + m.width + gap;
  });
  return out;
}

// src/usual.js
var DAY = 86400;
function daysLike(w, u, T, n = 10, over = null) {
  let days = 0, on = 0, near = false;
  const marks2 = [], sec = secondOfDay(T, w.tz), read2 = over || ((a, b) => w.overlap(u, a, b));
  const shifts = (to) => (sec - secondOfDay(to, w.tz)) % DAY !== 0;
  const look2 = (mid, at2) => {
    const o = read2(mid - 1800, mid + 1800);
    let known2 = o.known, lit = o.on;
    if (at2 !== void 0 && Math.abs(at2 - mid) > 60) {
      const o2 = read2(at2 - 1800, at2 + 1800);
      known2 = Math.max(known2, o2.known);
      lit = Math.max(lit, o2.on);
    }
    if (known2 < 1800) return null;
    days++;
    const was2 = lit >= 600;
    if (was2) on++;
    return was2;
  };
  const back = [];
  if (shifts(T - n * DAY)) for (let k = 1, day = midnight(T, w.tz); k <= n; k++) {
    day = dayBefore(day, w.tz);
    back[k] = wall(day, sec, w.tz);
  }
  for (let k = n; k >= 1; k--) marks2.push(look2(T - k * DAY, back[k]));
  if (!over && days < ENOUGH) {
    const lit = w.active(u, T).on === true;
    for (let k = 1, day = midnight(T, w.tz); days < n && T + k * DAY + 1800 <= w.now; k++) {
      const mid = T + k * DAY, moved = shifts(mid);
      day = nextDay(day, w.tz);
      if (lit) {
        const o = w.overlap(u, T, mid - 1800);
        if (o.known - o.on < 600) continue;
      }
      if (look2(mid, moved ? wall(day, sec, w.tz) : void 0) !== null) near = true;
    }
  }
  return { days, on, marks: marks2, near };
}
var emptyLike = (w, u, T, before = T, n = 10) => daysLike(w, u, T, n, (a, b) => {
  const sum = { known: 0, on: 0 };
  for (const s of homeBand(w, a, Math.min(b, before))) if (s.out) {
    const o = w.overlap(u, s.from, s.to);
    sum.known += o.known;
    sum.on += o.on;
  }
  return sum;
});
var scans = /* @__PURE__ */ new WeakMap();
function everRare(w, u, from, T, step = 900) {
  let m = scans.get(w);
  if (!m) scans.set(w, m = /* @__PURE__ */ new Map());
  const k = `${u.key}|${from}`;
  let s = m.get(k);
  if (!s) m.set(k, s = { hit: Infinity, next: from });
  for (; s.hit === Infinity && s.next < T; s.next += step) if (rare(daysLike(w, u, s.next))) s.hit = s.next;
  return s.hit < T;
}
var ENOUGH = 7;
var rare = (d) => d.days >= ENOUGH && d.on <= Math.floor(d.days * 0.1 + 1e-9);
var uncommon = (d) => d.days >= ENOUGH && d.on <= d.days * 0.3;
var common = (d) => d.days >= 3 && d.on >= d.days * 0.5;
var mostly = (d, least = ENOUGH) => d.on >= least && d.on * 10 >= d.days * 7;
function usualRun(w, u) {
  if (u._run !== void 0 && u._runAt === w.raw) return u._run;
  const l = w.line(u), runs = [], from = Math.max(w.start, l[0]?.[0] ?? w.now);
  for (let i = 0; i + 1 < l.length; i++) if (l[i][1] === true && l[i][0] > w.start && l[i + 1][0] < w.now - DAY) runs.push(l[i + 1][0] - l[i][0]);
  runs.sort((a, b) => a - b);
  u._run = runs.length >= 5 && w.now - from >= (ENOUGH - 0.1) * DAY ? runs[Math.floor(runs.length * 0.9)] : null;
  u._runAt = w.raw;
  return u._run;
}

// src/world.js
var NO = /* @__PURE__ */ new Set([void 0, null, "", "unavailable", "unknown"]);
var known = (s) => !NO.has(s);
var GRACE = 1800;
var LETGO = 120;
var BRIDGE = 12 * 3600;
var DOOR = /* @__PURE__ */ new Set(["door", "garage_door", "window", "opening"]);
var ALARM = /* @__PURE__ */ new Set(["moisture", "smoke", "gas", "carbon_monoxide"]);
var SWITCHED = /* @__PURE__ */ new Set(["lights", "light", "tv", "speaker"]);
var ABOUT = /* @__PURE__ */ new Set(["light", "switch", "fan", "media_player", "remote"]);
var TROUBLE = /* @__PURE__ */ new Set(["safety", "tamper", "problem"]);
var SEEN = /* @__PURE__ */ new Set(["motion", "occupancy", "presence"]);
var COVERS = /* @__PURE__ */ new Set(["garage", "door", "gate", "window"]);
var SAFE = (u) => u.kind === "lock" || u.kind === "door" || u.kind === "bad" && ALARM.has(u.cls);
var COMFORT = /* @__PURE__ */ new Set(["lights", "light", "tv", "speaker", "vacuum"]);
var GATES = "garage\\p{L}*|gates?|tor|hoftor|portail|port\xE3o|portao|cancello|port\xF3n|porton";
var GATE = new RegExp(`(?:^| )(?:${GATES})(?= |$)`, "u");
var COVER_NAME = new RegExp(`(?:^| )(${GATES}|doors?)(?= |$)`, "u");
var NO_DOOR = "blinds?|shades?|shutters?|curtains?|awnings?|vents?";
var DAMP = "rain|raining|rainfall|soil|plants?|flowers?|regen|regensensor|bodenfeuchte|pflanzen?|pluie|plantes?|lluvia|pioggia|chuva|regn|jord";
var LEAK = "leak|leaks|flood|leck|fuite|fuga|perdita|lekkage|vazamento";
var LID = "dishwashers?|washers?|washing machines?|dryers?|ovens?|microwaves?|fridges?|refrigerators?|freezers?|cabinets?|cupboards?|closets?|wardrobes?|drawers?|mail ?box|letter ?box|safe|k\xFChlschrank|gefrierschrank|sp\xFClmaschine|geschirrsp\xFCler|waschmaschine|trockner|backofen|schrank|briefkasten|tresor|frigo|r\xE9frig\xE9rateur|cong\xE9lateur|lave vaisselle|lave linge|s\xE8che linge|placard|armoire|bo\xEEte aux lettres|nevera|frigor\xEDfico|congelador|lavavajillas|lavadora|secadora|horno|armario|buz\xF3n|frigorifero|lavastoviglie|lavatrice|asciugatrice|forno|armadio|koelkast|vriezer|vaatwasser|wasmachine|droger|kast|brievenbus";
var LID_PART = "doors?|sensor|contact|opening|left|right|upper|lower|top|bottom|\\d+|t\xFCr|tuer|porte|puerta|porta|deur";
var BESIDE = "doors? (?:by|near|beside|behind|to|into|opposite|next to)";
var OUTDOORS = "(?:back|front|side|court)? ?yards?|gardens?|drive ?ways?|porch|patio|terrace|balcony|deck|pool|lawn|street|side ?walk|car ?port|outside|outdoors?|exterior|garten|vorgarten|hof|einfahrt|terrasse|balkon|drau\xDFen|au\xDFen|jardin|cour|all\xE9e|dehors|ext\xE9rieur|jard\xEDn|calle|exterior|giardino|cortile|balcone|esterno|tuin|oprit|terras|buiten";
var INDOORS = "inside|indoors?|interior|innen|drinnen|int\xE9rieur|interno|binnen";
var norm = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/['‘’ʼ`´]/g, "\u2019").replace(/[^\p{L}\p{N}\p{M}’]+/gu, " ").replace(/(^| )’+/g, "$1").replace(/\s+/g, " ").trim();
var words = (alts) => new RegExp(`(^| )(?:${alts})(?= |$)`, "g");
var has = (n, alts) => new RegExp(`(?:^| )(?:${alts})(?= |$)`).test(n);
var strip = (n, alts) => n.replace(words(alts), " ").replace(/\s+/g, " ").trim();
var LAST = new RegExp(`(?:^| )(?:${LID})$`);
var lid = (n) => !has(n, BESIDE) && LAST.test(strip(n, LID_PART));
var ANYONE = /^(?:children|kid|baby|toddler|boy|girl|men|women|master|guest|visitor|parent|nanny|maid|butler|dog|cat|pet|owner|landlord|tenant|neighbou?r)’s(?: |$)/;
var the = (n) => /^[\p{L}\p{N}]+’s(?: |$)/u.test(n) && !ANYONE.test(n) ? n.slice(0, 1).toUpperCase() + n.slice(1) : "the " + n;
var flat = (n) => n.replace(/’/g, "");
var inside = (n) => {
  const x = norm(n);
  return has(x, OUTDOORS) ? false : has(x, INDOORS) ? true : null;
};
var KIND = "water (?:leak )?(?:sensor|detector|alarm)(?: \\d+)?|water leak|flood(?: sensor| detector| alarm)?(?: \\d+)?|(?:fire|heat) (?:sensor|detector|alarm)(?: \\d+)?|leak|leaking|moisture|smoke|carbon monoxide|co|gas|detected|(?:sensor|detector|alarm)(?: \\d+)?|status";
var WHICH = /^(?:upstairs|downstairs|upper|lower|main|front|back|rear|left|right|north|south|east|west|top|bottom|inner|outer|(?:first|second|third|ground) floor)$/;
var BED_BY = /* @__PURE__ */ new Set(["bedjet", "eight_sleep", "sleepme_thermostat"]);
var BED = "beds?|bedjet|mattress(?: pad| topper| cover)?|blankets?|bett|betten|matratze|heizdecke|w\xE4rmeunterbett|lit|matelas|surmatelas|cama|colch\xF3n|colchon|letto|materasso|matras|deken";
var NO_BED = "rooms?|thermostat|ac|a c|air ?con(?:ditioner)?|hvac|heat ?pump|heater|radiator|mini ?split|floor|zimmer|heizung|klima|chambre|chauffage|clim|habitaci\xF3n|calefacci\xF3n|camera|stanza|kamer|verwarming";
var AIRS = /* @__PURE__ */ new Set(["cool", "dry", "fan_only"]);
var airs = (state, a) => AIRS.has(state) && Array.isArray(a?.fan_modes) && a.fan_modes.length > 1 && a.fan_modes.every((m) => /^\d+ ?%$/.test(m));
var glob = (g2) => new RegExp("^" + g2.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
var matcher = (globs) => {
  const rx = (globs || []).map(glob);
  return (id) => rx.some((r) => r.test(id));
};
function isOn(entity, state, cls) {
  const d = entity.split(".")[0];
  if (d === "lock") return ["unlocked", "unlocking", "locking", "open", "opening", "jammed"].includes(state);
  if (d === "cover" || d === "valve") return state === "open" || state === "opening" || state === "closing";
  if (d === "person") return state === "home";
  if (d === "vacuum") return state === "cleaning" || state === "returning";
  if (d === "climate") return state !== "off";
  if (d === "media_player") return cls === "tv" ? ["on", "idle", "playing", "paused", "buffering"].includes(state) : cls === "receiver" ? ["on", "playing", "paused", "buffering"].includes(state) : state === "playing";
  return state === "on";
}
function units(home, opts = {}) {
  const { states = {}, entities = {}, devices = {}, areas = {} } = home;
  const excluded = matcher(opts.exclude), out = [], rooms = /* @__PURE__ */ new Map(), lockDevices = /* @__PURE__ */ new Set();
  const cls = (e) => states[e]?.attributes?.device_class;
  const name = (e) => states[e]?.attributes?.friendly_name || e;
  const areaNames = Object.values(areas).map((a) => [a.area_id, flat(norm(a.name))]).filter(([, n]) => n).sort((a, b) => b[1].length - a[1].length);
  const areaOf = (e) => {
    const r = entities[e] || {}, a = r.area_id || devices[r.device_id]?.area_id;
    if (a && areas[a]) return a;
    const n = ` ${flat(norm(name(e)))} `;
    for (const [id, nm] of areaNames) if (n.includes(` ${nm} `)) return id;
    return null;
  };
  const ok = (e) => {
    const r = entities[e];
    return !!states[e] && !(r && (r.hidden || r.entity_category)) && !excluded(e);
  };
  const labelsOf = (e) => {
    const r = entities[e] || {};
    return [...r.labels || [], ...devices[r.device_id]?.labels || []];
  };
  const quiet2 = (e) => labelsOf(e).some((l) => (opts.may_be_offline || []).includes(l));
  const ids = Object.keys(states).sort();
  const progress = (e) => {
    const d = entities[e]?.device_id;
    return d && ids.find((x) => x.startsWith("sensor.") && entities[x]?.device_id === d && states[x].attributes?.unit_of_measurement === "%" && (entities[x].translation_key === "clean_percent" || /(?:^|_)progress$/.test(x))) || null;
  };
  const byDevice = /* @__PURE__ */ new Map();
  for (const e of ids) if (e.startsWith("light.") && ok(e)) {
    const k = entities[e]?.device_id || e;
    if (!byDevice.has(k)) byDevice.set(k, []);
    byDevice.get(k).push(e);
  }
  const main = /* @__PURE__ */ new Set();
  for (const [dev2, es] of byDevice) {
    const d = devices[dev2], dn = norm(d?.name_by_user || d?.name);
    const own = es.length > 1 ? es.filter((e) => norm(name(e)) === dn) : [];
    for (const e of own.length ? own : es) main.add(e);
  }
  const areaOfAll = (es) => new Set(es.map(areaOf).filter(Boolean));
  const members = (e) => {
    const m = states[e]?.attributes?.entity_id;
    return Array.isArray(m) ? m : null;
  };
  const group = (e) => {
    const m = members(e);
    if (!m) return false;
    if (states[e].attributes.hue_type === "zone" || m.some((x) => x !== e && main.has(x))) return true;
    const at2 = areaOfAll(m), a = areaOf(e);
    return a ? [...at2].some((x) => x !== a) : at2.size > 1;
  };
  const stands2 = (e) => !(members(e) || []).some((x) => x !== e && ok(x));
  const tvRooms = new Set(ids.filter((e) => e.startsWith("media_player.") && cls(e) === "tv" && ok(e)).map(areaOf).filter(Boolean));
  const unit = (key2, kind, nm, area, ents, more) => out.push({ key: key2, kind, name: nm, area, ents, quiet: ents.every(quiet2), ...more });
  const bedIds = new Set(Array.isArray(opts.beds) ? opts.beds : []);
  const bed = (e, n) => opts.beds !== false && (bedIds.has(e) || BED_BY.has(entities[e]?.platform) || has(n, BED) && !has(n, NO_BED));
  const people2 = ids.filter((e) => e.startsWith("person.")).map((e) => [e, norm(name(e)).split(" ")[0]]).filter(([, f]) => f.length > 1);
  const whose2 = (n) => {
    const l = people2.filter(([, f]) => has(n, `${f}|${f}\u2019s|${f}s`));
    return l.length === 1 ? l[0][0] : null;
  };
  for (const e of ids) {
    if (!ok(e)) continue;
    const d = e.split(".")[0], at2 = states[e].attributes || {}, n = norm(name(e));
    const c = d === "cover" && !cls(e) && !has(n, NO_DOOR) ? ((x) => !x ? void 0 : x.startsWith("garage") ? "garage" : x.startsWith("door") ? "door" : "gate")(COVER_NAME.exec(n)?.[1]) : cls(e);
    let a = areaOf(e);
    if (d !== "light" && !stands2(e)) continue;
    if (d === "light" && !a && members(e)) a = [...areaOfAll(members(e))][0] || null;
    if (d === "light") {
      if (!main.has(e) || at2.hue_type === "zone" || group(e)) continue;
      if (a) {
        if (!rooms.has(a)) rooms.set(a, []);
        rooms.get(a).push(e);
      } else unit(e, "light", name(e), null, [e]);
    } else if (d === "lock") {
      unit(e, "lock", name(e), a, [e], { act: e });
      lockDevices.add(entities[e]?.device_id);
    } else if (d === "cover" && COVERS.has(c)) unit(e, "door", name(e), a, [e], { act: e, cls: c });
    else if (d === "binary_sensor" && c === "lock") unit(e, "lock", name(e), a, [e], { act: opts.locks?.[e] });
    else if (d === "binary_sensor" && (c === "door" || c === "opening") && !opts.covers?.[e] && lid(n)) unit(e, "lid", name(e), a, [e], { cls: c });
    else if (d === "binary_sensor" && DOOR.has(c)) unit(e, "door", name(e), a, [e], { act: opts.covers?.[e], cls: c });
    else if (d === "binary_sensor" && c === "moisture" && has(n, DAMP) && !has(n, LEAK)) continue;
    else if (d === "binary_sensor" && (ALARM.has(c) || TROUBLE.has(c))) unit(e, "bad", name(e), a, [e], { cls: c });
    else if (d === "media_player") {
      if (entities[e]?.platform === "spotify") continue;
      if (c === "receiver" && a && tvRooms.has(a)) unit(e, "speaker", name(e), a, [e], { cls: c, play: true });
      else unit(e, c === "tv" || c === "receiver" ? "tv" : "speaker", name(e), a, [e], { cls: c });
    } else if (d === "valve" && e === opts.water_valve) continue;
    else if (d === "climate" && bed(e, n)) unit(e, "bed", name(e), a, [e], { person: whose2(n) });
    else if (d === "climate" || d === "vacuum" || d === "valve") unit(e, d, name(e), a, [e], d === "vacuum" ? { progress: progress(e) } : {});
    else if (d === "person" && Array.isArray(at2.device_trackers) && !at2.device_trackers.length && !known(states[e].state)) continue;
    else if (d === "person") unit(e, "person", name(e), null, [e]);
  }
  let list3 = out.filter((u) => !(u.kind === "lock" && u.key.startsWith("binary_sensor.") && entities[u.key]?.device_id && lockDevices.has(entities[u.key].device_id)));
  const moved = new Set(list3.filter((u) => u.key.startsWith("binary_sensor.") && u.act).map((u) => u.act));
  list3 = list3.filter((u) => !moved.has(u.key));
  for (const [a, ents] of rooms) list3.push({ key: `lights:${a}`, kind: "lights", name: areas[a].name, area: a, ents, quiet: ents.every(quiet2) });
  for (const u of list3) if (SWITCHED.has(u.kind)) {
    const own = new Set(u.ents), devs = new Set(u.ents.map((e) => entities[e]?.device_id).filter(Boolean));
    u.about = ids.filter((e) => ABOUT.has(e.split(".")[0]) && (own.has(e) || (members(e) || []).some((x) => own.has(x)) || u.area && areaOf(e) === u.area || devs.has(entities[e]?.device_id)));
  }
  const motion = /* @__PURE__ */ new Map();
  const see = (a, e) => {
    if (!motion.has(a)) motion.set(a, /* @__PURE__ */ new Set());
    motion.get(a).add(e);
  };
  for (const e of ids) if (e.startsWith("binary_sensor.") && SEEN.has(cls(e)) && ok(e) && stands2(e)) {
    const a = areaOf(e);
    if (a) see(a, e);
  }
  for (const [a, es] of Object.entries(opts.motion || {})) for (const e of es) if (states[e]) see(a, e);
  const inside2 = /* @__PURE__ */ new Map();
  for (const [a, es] of motion) for (const e of es) if (areas[a] && !inside2.has(e) && !has(norm(areas[a].name), OUTDOORS) && !has(norm(name(e)), OUTDOORS)) inside2.set(e, the(norm(areas[a].name)));
  const indoors = (n) => {
    const x = flat(strip(norm(n), "cameras?|cams?"));
    return areaNames.some(([a, nm]) => nm === x && !has(norm(areas[a].name), OUTDOORS));
  };
  const areaName = (a) => areas[a] ? norm(areas[a].name) : "";
  for (const u of list3) u.place = areaName(u.area) ? the(areaName(u.area)) : "";
  const label2 = (u, short3) => {
    let n = norm(u.name);
    if (u.kind === "lock" || u.kind === "door" || u.kind === "lid") {
      const thing = u.cls === "window" ? "window" : u.cls === "gate" ? "gate" : "door";
      if (u.kind === "lock" && !has(n, "doors?|gates?|windows?") && has(n, "lock|deadbolt")) n = strip(n, "sensor|contact") || "lock";
      else {
        n = strip(n, "lock|sensor|contact|opening").replace(words("door(?: door)+"), "$1door");
        if (!has(n, "doors?|gates?|windows?")) n = n ? `${n} ${thing}` : thing;
      }
      const a = areaName(u.area);
      if (short3 && a && n.startsWith(a + " ") && !/^(door|gate|window|lock|deadbolt)s?$/.test(n.slice(a.length + 1))) n = n.slice(a.length + 1);
      return the(n);
    }
    if (u.kind === "bed") {
      const mates = list3.filter((x) => x.kind === "bed");
      if (u.person && mates.filter((x) => x.person === u.person).length === 1) return `${name(u.person).trim().split(/\s+/)[0]}\u2019s bed`;
      return mates.length === 1 ? "the bed" : the(n);
    }
    if (u.kind === "lights") return the(`${n} lights`);
    if (u.kind === "light") return the(n + (has(n, "light|lamp|lights") ? "" : " light"));
    if (u.kind === "bad") {
      let r = strip(n, KIND);
      for (let was2 = null; was2 !== r; ) {
        was2 = r;
        r = r.replace(/^(?:and|or)(?: |$)|(?:^| )(?:and|or)$|^\d+$/g, "").trim();
      }
      const a = areaName(u.area);
      if (!r || r === a) return u.place || the(r || n);
      if (!a || !ALARM.has(u.cls) || areaNames.some(([, nm]) => ` ${flat(r)} `.includes(` ${nm} `))) return the(r);
      return the(WHICH.test(r) ? `${r} ${a}` : `${a} ${r}`);
    }
    return u.name;
  };
  const sort = (u) => u.kind === "lock" || u.kind === "door" ? "door" : u.kind;
  const dev = (u) => entities[u.key]?.device_id;
  const one = (a, b) => !!a.area && a.area === b.area || sort(a) === "door" && a.kind !== b.kind && (!!dev(a) && dev(a) === dev(b) || !a.area || !b.area);
  const twins = () => {
    const by = /* @__PURE__ */ new Map(), many = /* @__PURE__ */ new Map();
    for (const u of list3) {
      const k = sort(u) + "|" + u.label;
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(u);
    }
    for (const [k, us] of by) {
      const root = us.map((_, i) => i), find = (i) => root[i] === i ? i : root[i] = find(root[i]);
      for (let i = 0; i < us.length; i++) for (let j = 0; j < i; j++) if (one(us[i], us[j])) root[find(i)] = find(j);
      many.set(k, new Set(us.map((_, i) => find(i))).size > 1);
    }
    return (u) => many.get(sort(u) + "|" + u.label);
  };
  for (const u of list3) u.label = label2(u, true);
  for (const u of list3.slice()) {
    if (u.kind !== "lock" && u.kind !== "door") continue;
    const o = list3.find((x) => x !== u && x.kind === u.kind && x.label === u.label && (!!dev(x) && dev(x) === dev(u) || !!x.area && x.area === u.area));
    if (!o || !list3.includes(u)) continue;
    const [keep, drop] = !u.act && o.act ? [o, u] : [u, o];
    keep.ents = [...keep.ents, ...drop.ents];
    keep.quiet = keep.quiet && drop.quiet;
    list3.splice(list3.indexOf(drop), 1);
  }
  let twin = twins();
  for (const u of list3.filter(twin)) u.label = label2(u, false);
  twin = twins();
  for (const u of list3.filter(twin)) {
    const a = areaName(u.area), n = u.label.replace(/^the /, "");
    if (a && u.label !== u.place && u.label.startsWith("the ") && !(" " + n + " ").includes(` ${a} `)) u.label = the(`${a} ${n}`);
  }
  const locked = new Set(list3.filter((u) => u.kind === "lock").map((u) => u.label));
  for (const u of list3) if (u.kind === "door") u.plain = !u.act && u.ents.every((e) => e.startsWith("binary_sensor.")) && u.cls !== "garage_door" && !GATE.test(norm(u.name)) && !locked.has(u.label);
  return { units: list3, motion, inside: inside2, indoors, areaOf, quiet: quiet2, cls, excluded };
}
function followed(found) {
  const ids = /* @__PURE__ */ new Set();
  for (const u of found.units) for (const e of u.ents) ids.add(e);
  const seen2 = /* @__PURE__ */ new Set();
  for (const es of found.motion.values()) for (const e of es) seen2.add(e);
  return { ids: [...ids], motion: [...seen2] };
}
var bisect = (ts, T) => {
  let lo = 0, hi = ts.length;
  while (lo < hi) {
    const m = lo + hi >> 1;
    if (ts[m][0] <= T) lo = m + 1;
    else hi = m;
  }
  return lo - 1;
};
var reading = (a) => ({ action: a?.hvac_action, current: a?.current_temperature, target: a?.temperature ?? (a?.hvac_action === "cooling" ? a?.target_temp_high : a?.target_temp_low) });
var World = class {
  /**
   * found: units(); history: { entity: [[t, state], ...] } oldest first; states: the live states; now: seconds.
   * start: how far back the history goes (what is before it is unknown). unit: "°C" where the home counts so.
   */
  constructor(found, { history: history2 = {}, states = {}, now, start, tz, opts = {}, climate = {}, unit, me = null }) {
    Object.assign(this, { ...found, states, now, start: start ?? now, tz, opts, climate, celsius: unit === "\xB0C", me });
    this.raw = /* @__PURE__ */ new Map();
    this._clean = /* @__PURE__ */ new Map();
    this._line = /* @__PURE__ */ new Map();
    this._pressed = /* @__PURE__ */ new Map();
    this._stamp = /* @__PURE__ */ new Map();
    this.since = now;
    for (const [e, rows] of Object.entries(history2)) {
      this.raw.set(e, rows.map((r) => r[0] > now ? [now, r[1]] : r));
      if (rows.length) this._stamp.set(e, rows[rows.length - 1][0]);
      if (rows.length && rows[0][0] < this.since) this.since = rows[0][0];
    }
    this.byKey = new Map(this.units.map((u) => [u.key, u]));
    this.unitOf = /* @__PURE__ */ new Map();
    for (const u of this.units) for (const e of u.ents) this.unitOf.set(e, u);
    for (const [e, s] of Object.entries(states)) if (this.unitOf.has(e) || this._seenBy(e)) this.push(e, s.state, Date.parse(s.last_changed) / 1e3, now);
  }
  _seenBy(e) {
    if (e === this.opts.package?.entity) return true;
    for (const es of this.motion.values()) if (es.has(e)) return true;
    return false;
  }
  /**
   * A newer state of an entity. Returns whether anything changed. arrived: when this screen received it, if known.
   * A change that has arrived has happened: Home Assistant's clock may run ahead of this screen's, and a stamp after
   * the arrival is taken as the arrival (see also series: nothing is ever later than now).
   * unseen: this screen was not listening before this arrived (it slept, or was not connected). Then the same state
   * as it last said, with a later stamp of Home Assistant's own (t: when it last changed), was something else in
   * between. That is no one stretch: it is so since that stamp, and what it was from when this screen last looked
   * until then is not known. (A light back on for two minutes was not "on for 13 h".) While it listens, the same state
   * is nothing new whatever its stamp (a sensor that reports on a schedule says the same again and again), and so is
   * one without a stamp, or with the one it had.
   */
  push(e, state, t, arrived, unseen = false) {
    let rows = this.raw.get(e);
    if (!rows) this.raw.set(e, rows = []);
    const last3 = rows[rows.length - 1], had = this._stamp.get(e);
    const anew = unseen && !!last3 && last3[1] === state && known(state) && Number.isFinite(t) && Number.isFinite(had) && t > had + 1;
    if (Number.isFinite(t) && !(t <= had)) this._stamp.set(e, t);
    if (last3 && last3[1] === state && !anew) return false;
    if (!Number.isFinite(t) || Number.isFinite(arrived) && t > arrived) t = Number.isFinite(arrived) ? arrived : this.now;
    if (anew) {
      const gap = Math.max(last3[0] + 1e-3, Math.min(this.now, t - 1e-3));
      rows.push([gap, null, true]);
      if (t <= gap) t = gap + 1e-3;
    } else if (last3 && t <= last3[0]) t = last3[0] + 1e-3;
    rows.push([t, state]);
    this._clean.delete(e);
    const u = this.unitOf.get(e);
    if (u) this._line.delete(u.key);
    return true;
  }
  /** Older states of an entity than those known so far. */
  before(e, rows) {
    const had = this.raw.get(e) || [], t = had[0]?.[0] ?? Infinity;
    this.raw.set(e, [...rows.filter((r) => r[0] < t), ...had]);
    this._clean.delete(e);
  }
  /** The card's own button was just pressed for this thing (at: seconds): if it now falls silent, that is its answer. */
  pressed(u, at2) {
    for (const e of u.ents) {
      this._pressed.set(e, at2);
      this._clean.delete(e);
    }
    this._line.delete(u.key);
  }
  /** An entity's states with short silences bridged: [[since, state or null]], no two alike in a row. [, null, true]: a break (see push). */
  series(e) {
    let out = this._clean.get(e);
    if (out) return out;
    out = [];
    const rows = this.raw.get(e) || [], comfort = COMFORT.has(this.unitOf.get(e)?.kind), pressed = this._pressed.get(e);
    for (let i = 0; i < rows.length; i++) {
      const t = Math.min(rows[i][0], this.now), raw = rows[i][1], s = known(raw) ? raw : null;
      if (s === null && out.length && !rows[i][2]) {
        let end = null;
        for (let j = i + 1; j < rows.length; j++) if (known(rows[j][1])) {
          end = Math.min(rows[j][0], this.now);
          break;
        }
        const grace = end !== null || !comfort ? GRACE : pressed >= t - LETGO ? 0 : LETGO;
        if ((end ?? this.now) - t < grace) continue;
      }
      if (!out.length || out[out.length - 1][1] !== s) out.push(rows[i][2] ? [t, s, true] : [t, s]);
    }
    this._clean.set(e, out);
    return out;
  }
  /** [state or null, since] of an entity at T. */
  stateAt(e, T) {
    const l = this.series(e), i = bisect(l, T);
    return i >= 0 ? [l[i][1], l[i][0]] : [null, null];
  }
  /** A unit over time: [[since, true | false | null]]: on / open / playing, not, or cannot be told. [, null, true]: a break (see push). */
  line(u) {
    let out = this._line.get(u.key);
    if (out) return out;
    out = [];
    const on = (e, s) => s === null ? null : u.play ? s === "playing" : isOn(e, s, this.cls(e));
    if (u.ents.length === 1) {
      for (const [t, s, cut2] of this.series(u.ents[0])) {
        const v = on(u.ents[0], s);
        if (!out.length || out[out.length - 1][1] !== v) out.push(cut2 ? [t, v, true] : [t, v]);
      }
    } else {
      const events = [];
      for (const e of u.ents) for (const [t, s, cut2] of this.series(e)) events.push([t, e, on(e, s), cut2]);
      events.sort((a, b) => a[0] - b[0]);
      const cur = /* @__PURE__ */ new Map(), cuts = /* @__PURE__ */ new Set();
      for (let i = 0; i < events.length; i++) {
        const [t, e, v, cut2] = events[i];
        cur.set(e, v);
        if (cut2) cuts.add(e);
        else cuts.delete(e);
        if (i + 1 < events.length && events[i + 1][0] === t) continue;
        let any = false, some = false;
        for (const x of cur.values()) {
          if (x) any = true;
          if (x !== null) some = true;
        }
        const v2 = any ? true : some ? false : null, last3 = out[out.length - 1], cut22 = v2 === null && cuts.size > 0;
        if (!last3 || last3[1] !== v2) out.push(cut22 ? [t, v2, true] : [t, v2]);
        else if (cut22) last3[2] = true;
      }
    }
    this._line.set(u.key, out);
    return out;
  }
  /**
   * { on: true | false | null, since, open, atLeast } at T. open: it was already so when the history begins.
   * A thing back from a silence (under 12 h) in the state it had before is the same stretch: it keeps the earlier
   * beginning, as "at least" (it may have changed unseen). The silence itself stays unknown time for the habits.
   * Not over a break: there Home Assistant itself says that it changed.
   */
  active(u, T) {
    const l = this.line(u);
    let i = bisect(l, T);
    if (i < 0) return { on: null, since: null, open: true, atLeast: true };
    const on = l[i][1];
    let bridged = false;
    if (on !== null) while (i >= 2 && l[i - 1][1] === null && !l[i - 1][2] && l[i - 2][1] === on && l[i][0] - l[i - 1][0] < BRIDGE) {
      i -= 2;
      bridged = true;
    }
    return { on, since: l[i][0], open: i === 0, atLeast: i === 0 || bridged };
  }
  /**
   * on / not / cannot be told at T, a silence seen through when it ended as it began (under 12 h, and no break): a phone
   * that could not be told of for an hour and is still away was away. A silence that has not ended stays unknown.
   */
  through(u, T) {
    const l = this.line(u), i = bisect(l, T);
    if (i < 0) return null;
    const [t, on, cut2] = l[i], next2 = l[i + 1];
    return on === null && !cut2 && i > 0 && next2 && next2[1] === l[i - 1][1] && next2[0] - t < BRIDGE ? next2[1] : on;
  }
  /** A stretch that begins at t right after a silence (no break) before which the thing said the same: since when it was silent. null: it does not. */
  resumed(u, t) {
    const l = this.line(u), i = bisect(l, t);
    return i >= 2 && l[i][0] === t && l[i - 1][1] === null && !l[i - 1][2] && l[i - 2][1] === l[i][1] ? l[i - 1][0] : null;
  }
  /**
   * On at T; or it fell silent while on less than half an hour before T and has not answered by then: what it explains
   * (a room's lights in use, the TV's own sound) still holds. Not when its own button was pressed: that silence is its answer.
   */
  still(u, T) {
    const a = this.active(u, T);
    if (a.on !== null) return a.on;
    const was2 = this.last(u, T);
    return !!was2?.on && T - was2.silent < GRACE && !u.ents.some((e) => this._pressed.get(e) >= was2.silent - LETGO);
  }
  /**
   * What a thing that does not answer at T last said: active() of the moment before, and `silent`: since when it has
   * not answered. null: it answers, or it never said anything.
   */
  last(u, T) {
    const l = this.line(u), i = bisect(l, T);
    return i > 0 && l[i][1] === null ? { ...this.active(u, l[i - 1][0]), silent: l[i][0] } : null;
  }
  /** Since when an entity has not answered: the first of its last rows that say nothing ("unknown" after "unavailable" is the same silence). null: it answers. */
  mute(e) {
    const rows = this.raw.get(e) || [];
    let i = rows.length;
    while (i > 0 && !known(rows[i - 1][1])) i--;
    return i < rows.length ? rows[i][0] : null;
  }
  /**
   * Is it not answering now, and for how long (seconds)? 0 when it answers. The first two minutes do not count (a
   * restart), unless `grace` says otherwise (see dark).
   */
  silence(u, T, grace = 120) {
    if (T < this.now - 120) return 0;
    const ago2 = u.ents.map((e) => {
      const t = this.mute(e);
      return t === null ? -1 : this.now - t;
    });
    const least = Math.min(...ago2);
    return least >= 0 && (!grace || least > grace) ? Math.max(1, ...ago2) : 0;
  }
  /**
   * Everything watched for safety is silent at once (two things or more; what may be offline on purpose is not waited
   * for). One lock that blinks is a lock; all of them together is the house not being seen, and that is so at once.
   */
  dark() {
    const l = this.units.filter((u) => SAFE(u) && !u.quiet);
    return l.length > 1 && l.every((u) => u.ents.every((e) => this.mute(e) !== null));
  }
  /** Within [a, b): seconds it can be told of, and seconds it was on. */
  overlap(u, a, b) {
    const l = this.line(u);
    let knownFor = 0, onFor = 0;
    if (b <= a) return { known: 0, on: 0 };
    for (let i = Math.max(0, bisect(l, a)); i < l.length && l[i][0] < b; i++) {
      const from = Math.max(a, l[i][0], this.start), to = Math.min(b, i + 1 < l.length ? l[i + 1][0] : this.now);
      if (to <= from || l[i][1] === null) continue;
      knownFor += to - from;
      if (l[i][1]) onFor += to - from;
    }
    return { known: knownFor, on: onFor };
  }
  /** How long ago a person was last seen in a room at T: 0 while seen, null when the room has no eyes or they cannot be told. */
  sinceSeen(area, T) {
    const es = this.motion.get(area);
    if (!es) return null;
    let best = null;
    for (const e of es) {
      const l = this.series(e), i = bisect(l, T);
      if (i < 0 || l[i][1] === null) continue;
      if (l[i][1] === "on") return 0;
      let v = null;
      for (let j = i - 1; j >= 0; j--) if (l[j][1] === "on" || l[j][2]) {
        v = T - l[j + 1][0];
        break;
      }
      if (v === null) v = T - Math.max(l[0][0], this.start);
      best = best === null ? v : Math.min(best, v);
    }
    return best;
  }
  /** Time moves on: a thing that has been silent for longer than the grace is no longer taken as it was. */
  tick(now) {
    const was2 = this.now;
    this.now = now;
    for (const [e, rows] of this.raw) {
      const last3 = rows[rows.length - 1];
      if (last3 && (!known(last3[1]) || last3[0] > was2)) {
        this._clean.delete(e);
        const u = this.unitOf.get(e);
        if (u) this._line.delete(u.key);
      }
    }
  }
  /** How far along a thing is at T, 0 to 1: a robot's own percent, the way from where the heating began to its target. null: it does not say. */
  progress(u, T) {
    if (u.kind === "vacuum") {
      const s = u.progress && T >= this.now - 120 ? this.states[u.progress]?.state : null, p2 = known(s) ? +s / 100 : NaN;
      return p2 > 0 && p2 <= 1 ? p2 : null;
    }
    if (u.kind !== "climate") return null;
    const rows = this.climate[u.key] || [], r = this.climateAt(u, T);
    let i = bisect(rows, T);
    if (!r || i < 0 || rows[i][1].action !== r.action) return null;
    while (i > 0 && rows[i - 1][1].action === r.action) i--;
    const from = rows[i][1].current;
    if (![from, r.current, r.target].every((x) => known(x) && Number.isFinite(+x)) || from === r.target) return null;
    const p = (r.current - from) / (r.target - from);
    return p >= 0 && p < 1 ? p : null;
  }
  /** The thermostat's reading at T: { action, current, target } or null. */
  climateAt(u, T) {
    const rows = this.climate[u.key];
    if (rows?.length) {
      const i = bisect(rows, T);
      if (i >= 0 && T - rows[i][0] < 6 * 3600) return rows[i][1];
    }
    const s = this.states[u.key];
    if (s && T >= this.now - 120) return reading(s.attributes);
    return null;
  }
  /**
   * Is the heating not keeping the house warm at T: colder than COLD (pipes freeze not long after), three degrees or
   * more under what it is set to, and no warmer than an hour before? Since when, and both numbers; else null. One that
   * is off, or set to no more than it is, is as somebody wants it.
   */
  cold(u, T) {
    const r = this.climateAt(u, T), least = this.celsius ? 10 : 50, by = this.celsius ? 1.5 : 3, num2 = (x) => known(x) ? +x : NaN;
    if (!r || !(num2(r.current) < least) || !(num2(r.target) - num2(r.current) >= by) || this.stateAt(u.key, T)[0] === "off") return null;
    const rows = this.climate[u.key] || [];
    let i = bisect(rows, T), since2 = T;
    for (; i >= 0 && num2(rows[i][1].current) < least; i--) since2 = rows[i][0];
    const j = bisect(rows, T - 3600);
    return j >= 0 && num2(rows[j][1].current) < num2(r.current) ? null : { since: Math.min(since2, T), atLeast: i < 0, current: num2(r.current), target: num2(r.target), least };
  }
  /** Is this the bed of whoever looks at this screen: "your bed". */
  mine(u) {
    return !!this.me && !!u.person && this.states[u.person]?.attributes?.user_id === this.me;
  }
  /**
   * A bed at T: what it is doing (its mode), and the number it is set to. The number only for now (the past keeps
   * modes, not numbers), and not in a mode that only moves air. -> { mode, target: degrees or null }
   */
  bedAt(u, T) {
    const mode = this.stateAt(u.key, T)[0], s = this.states[u.key], t = s?.attributes?.temperature;
    return { mode, target: T >= this.now - 120 && s?.state === mode && !airs(mode, s.attributes) && typeof t === "number" ? t : null };
  }
  /** A reading as it is said, the same wherever it stands: whole degrees, and half ones where the home counts in °C. */
  deg(x) {
    return this.celsius ? Math.round(x * 2) / 2 : Math.round(x);
  }
};

// src/didnt.js
var JUST = 600;
var LOOKS = 14;
var RULES = 40;
var CALLS = 8;
var MOST = 3;
var AGAIN = 600;
var PLUMBING = /^(?:time pattern|Home Assistant (?:starting|stopping))/;
var LATELY = 4 * 86400;
var DID = { on: "off", off: "on", lock: "unlocked", close: "open" };
var list = (v) => Array.isArray(v) ? v : v === void 0 || v === null || v === "" ? [] : typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [v];
var isId = (e) => typeof e === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(e);
var plural = (n) => /(?:lights|lamps|doors|windows|blinds|shades|curtains|speakers)$/i.test(n);
var words2 = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
var sentence = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);
var VERB = { turn_on: "on", turn_off: "off", lock: "lock", close_cover: "close", media_play: "on" };
var THINGS = /* @__PURE__ */ new Set(["light", "switch", "fan", "humidifier", "media_player", "lock", "cover", "homeassistant"]);
var condition = (c) => typeof c === "string" ? { condition: "template", value_template: c } : ["and", "or", "not"].reduce((x, k) => x && typeof x === "object" && x.condition === void 0 && x[k] !== void 0 ? { condition: k, conditions: x[k], alias: x.alias } : x, c);
var conditional = (a) => typeof a === "string" || !!a && typeof a === "object" && (a.condition !== void 0 || ["and", "or", "not"].some((k) => k in a));
function aimed(hass, domain, a, ids = {}) {
  const t = { ...a.data && typeof a.data === "object" ? a.data : {}, ...a.target && typeof a.target === "object" ? a.target : {}, ...a.entity_id ? { entity_id: a.entity_id } : {}, ...a.type && a.device_id ? { device_id: void 0 } : {} };
  const reg = hass.entities || {}, out = /* @__PURE__ */ new Set(), fits = (e) => domain === "homeassistant" ? THINGS.has(e.split(".")[0]) : e.startsWith(`${domain}.`);
  const add = (test) => {
    for (const e of Object.keys(hass.states || {})) if (fits(e) && !reg[e]?.hidden && !reg[e]?.entity_category && test(reg[e] || {}, hass.devices?.[reg[e]?.device_id] || {})) out.add(e);
  };
  for (const x of list(t.entity_id)) {
    const e = ids[x] || x;
    if (e === "all") add(() => true);
    else if (isId(e) && fits(e)) out.add(e);
  }
  const room2 = (r, d) => r.area_id || d.area_id;
  for (const x of list(t.area_id)) add((r, d) => room2(r, d) === x);
  for (const x of list(t.floor_id)) add((r, d) => hass.areas?.[room2(r, d)]?.floor_id === x);
  for (const x of list(t.device_id)) add((r) => r.device_id === x);
  for (const x of list(t.label_id)) add((r, d) => [...r.labels || [], ...d.labels || [], ...hass.areas?.[room2(r, d)]?.labels || []].includes(x));
  return [...out];
}
function effects(hass, config, { root = "action", ids = {}, scripts = {} } = {}) {
  const out = [], all = config?.[`${root}s`] ?? config?.[root];
  if (!all || /"(?:action|service)":"scene\.create"/.test(JSON.stringify(all))) return out;
  const scene = (e, path2, gates) => {
    if (isId(e) && !/(?:^|_)off(?:_|$)/.test(e.split(".")[1]) && !/\boff\b/i.test(hass.states?.[e]?.attributes?.friendly_name || "")) out.push({ how: "on", ents: [], scene: e, path: path2, gates });
  };
  const script = (e, path2, gates) => {
    if (!scripts[e]) {
      if (isId(e)) out.push({ how: "script", ents: [], script: e, path: path2, gates });
      return;
    }
    for (const x of effects(hass, scripts[e], { root: "sequence", ids })) if (!x.gates.length) out.push({ ...x, script: e, path: path2, gates });
  };
  const walk = (seq, at2, before) => {
    const gates = before.slice();
    (Array.isArray(seq) ? seq : [seq]).forEach((a, i) => {
      const path2 = `${at2}/${i}`, here2 = gates.slice();
      if (!a || a.enabled === false) return;
      if (conditional(a)) {
        gates.push({ path: path2, c: a });
        return;
      }
      if (typeof a !== "object") return;
      const conds = (v, p) => (Array.isArray(v) ? v : [v]).filter((c) => c !== void 0).map((c, k) => ({ path: `${p}/${k}`, c }));
      if (a.if !== void 0) {
        walk(a.then || [], `${path2}/then`, [...here2, ...conds(a.if, `${path2}/if/condition`)]);
        if (a.else) walk(a.else, `${path2}/else`, [...here2, { path: `${path2}/else`, other: true }]);
        return;
      }
      if (a.choose !== void 0) {
        list(a.choose).forEach((o, k) => walk(o?.sequence || [], `${path2}/choose/${k}/sequence`, [...here2, ...conds(o?.conditions, `${path2}/choose/${k}/conditions`)]));
        if (a.default) walk(a.default, `${path2}/default`, [...here2, { path: `${path2}/default`, other: true }]);
        return;
      }
      if (a.repeat?.sequence) return walk(a.repeat.sequence, `${path2}/repeat/sequence`, here2);
      if (a.parallel) return list(a.parallel).forEach((p, k) => walk(p?.sequence || [p], `${path2}/parallel/${k}/sequence`, here2));
      if (a.sequence) return walk(a.sequence, `${path2}/sequence`, here2);
      if (a.scene) return scene(a.scene, path2, here2);
      const act = a.action ?? a.service ?? (a.device_id && a.domain && a.type ? `${a.domain}.${a.type}` : null);
      if (typeof act !== "string") return;
      const [d, s] = act.split(".");
      if (d === "scene" && s === "turn_on") return list(a.target?.entity_id ?? a.entity_id ?? a.data?.entity_id).forEach((e) => scene(ids[e] || e, path2, here2));
      if (d === "script") return (s === "turn_on" ? list(a.target?.entity_id ?? a.entity_id ?? a.data?.entity_id) : [act]).forEach((e) => script(e, path2, here2));
      if (!VERB[s] || !THINGS.has(d) || s === "turn_on" && [a.data?.brightness, a.data?.brightness_pct].some((v) => v === 0)) return;
      const ents = aimed(hass, d, a, ids);
      if (ents.length) out.push({ how: VERB[s], ents, path: path2, gates: here2 });
    });
  };
  walk(all, root, []);
  return out;
}
var last = (trace, path2) => {
  const l = trace?.[path2];
  return Array.isArray(l) ? l[l.length - 1] : null;
};
function leaves(trace, c0, path2, no = false) {
  const c = condition(c0), kind = c?.condition, el = last(trace, path2);
  if (!c || c.enabled === false) return [];
  if (kind === "and" || kind === "or" || kind === "not") {
    const inner2 = no !== (kind === "not"), found = list(c.conditions).map((x, i) => [x, `${path2}/conditions/${i}`]).filter(([, p]) => last(trace, p)?.result?.result === inner2);
    const l = (kind === "and" && !no ? found.slice(0, 1) : found).flatMap(([x, p]) => leaves(trace, x, p, inner2));
    return l.length ? l : c.alias ? [{ c: { alias: c.alias }, r: {}, no }] : [];
  }
  const each = list(c.entity_id).map((e, i) => ({ c: { ...c, entity_id: e }, r: last(trace, `${path2}/entity_id/${i}`)?.result || (i ? null : el?.result), no })).filter((x) => x.r && x.r.result === no);
  return each.length ? each : [{ c, r: el?.result || {}, no }];
}
function stopped(run2, fx, root = "action") {
  const how = run2.script_execution, trace = run2.trace || {};
  if (/^failed_(?:single|max_runs)$/.test(how)) return "busy";
  const own = list(run2.config?.conditions ?? run2.config?.condition).map((c, i) => ({ path: `condition/${i}`, c }));
  const at2 = last(trace, fx.path);
  if (at2) return at2.error ? "error" : "told";
  for (const g2 of [...root === "action" ? own : [], ...fx.gates]) {
    if (g2.other) return null;
    if (last(trace, g2.path)?.result?.result === false) {
      const l = leaves(trace, g2.c, g2.path);
      return l.length ? l : null;
    }
    if (last(trace, g2.path)?.error) return "error";
  }
  return how === "error" ? "error" : null;
}
var OPEN = ["open", "closed"];
var CLASS = { door: OPEN, garage_door: OPEN, window: OPEN, opening: OPEN, lock: ["unlocked", "locked"], moisture: ["wet", "dry"], battery: ["low", "not low"], plug: ["plugged in", "unplugged"], connectivity: ["connected", "not connected"] };
var SEES = /* @__PURE__ */ new Set(["motion", "occupancy", "presence"]);
function called(x, e) {
  const u = x.w.unitOf?.get(e), n = String(x.hass.states?.[e]?.attributes?.friendly_name || e).trim();
  return u && u.ents.length === 1 && u.kind !== "person" && /^the /.test(u.label || "") ? u.label : /:/.test(n) ? `\u201C${n}\u201D` : n;
}
function then(x, e, t) {
  const s = x.hass.states?.[e];
  if (!s) return null;
  if (Date.parse(s.last_changed) / 1e3 <= t + 1) return s.state;
  return x.w.raw?.get(e)?.length ? x.w.stateAt(e, t)[0] : null;
}
var number = (n) => Number.isInteger(n) ? n : Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
function fact(x, e, state, want, attribute) {
  const d = e.split(".")[0], n = called(x, e), cls = x.hass.states?.[e]?.attributes?.device_class, be = plural(n) ? "were" : "was", plain2 = (s) => String(s).replace(/_/g, " ");
  if (state === void 0 || state === null) return "";
  if (attribute) return typeof state === "object" ? "" : `the ${plain2(attribute)} of ${n} ${be === "were" ? "was" : be} ${plain2(state)}`;
  if (!known(state)) return `${n} ${be} not answering`;
  if (d === "zone" && /^\d+(\.0+)?$/.test(String(state))) {
    const k = +state, where = e === "zone.home" ? "home" : `at ${n}`;
    return k === 0 ? `nobody was ${where}` : k === 1 ? `someone was ${where}` : `${k} people were ${where}`;
  }
  if (d === "person" || d === "device_tracker") return `${n} was ${state === "home" ? "home" : state === "not_home" ? "out" : `at ${state}`}`;
  if (e === "sun.sun") return `the sun was ${state === "above_horizon" ? "up" : "down"}`;
  if (d === "binary_sensor" && SEES.has(cls)) return `${n} saw ${state === "on" ? "someone" : "nobody"}`;
  if (d === "binary_sensor" && CLASS[cls]) return `${n} ${be} ${CLASS[cls][state === "on" ? 0 : 1]}`;
  const two2 = ["on", "off"].includes(state) || ["lock", "cover"].includes(d);
  return `${n} ${be} ${plain2(state)}${!two2 && typeof want === "string" && known(want) && want !== state && !isId(want) ? `, not ${plain2(want)}` : ""}`;
}
function measured(x, e, value, r, attribute) {
  const v = Number(value), unit = attribute ? "" : x.hass.states?.[e]?.attributes?.unit_of_measurement || "", u = /^°/.test(unit) ? "\xB0" : unit === "%" ? " %" : unit ? ` ${unit}` : "";
  if (e.startsWith("zone.")) return fact(x, e, value);
  if (!Number.isFinite(v)) return known(value) ? "" : fact(x, e, value ?? "unavailable");
  const low = r.wanted_state_above, high = r.wanted_state_below, want = low ?? high, w = Number(want), near = Number.isFinite(w) && number(w) === number(v), say2 = (n2) => `${near ? Math.round(n2 * 100) / 100 : number(n2)}${u}`;
  const n = called(x, e);
  return `${attribute ? `the ${String(attribute).replace(/_/g, " ")} of ${n}` : n} was ${say2(v)}${want !== void 0 && want !== null && Number.isFinite(w) ? `, not ${low !== void 0 && low !== null ? "over" : "under"} ${say2(w)}` : ""}`;
}
function hour(v, h12) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? ""));
  if (!m) return "";
  const h = +m[1], mi = m[2];
  return h12 ? `${h % 12 || 12}${mi === "00" ? "" : `:${mi}`} ${h < 12 ? "AM" : "PM"}` : `${String(h).padStart(2, "0")}:${mi}`;
}
var WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
var DAY2 = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
var ONLY = "the automation runs only ";
function onTime(x, c, r, no) {
  const min = (v) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? ""));
    return m ? +m[1] * 60 + +m[2] : null;
  };
  let a = min(r.after ?? c.after), b = min(r.before ?? c.before);
  const now = min(r.now_time), A = hour(r.after ?? c.after, x.h12), B2 = hour(r.before ?? c.before, x.h12);
  if (a === 0) a = null;
  if (b !== null && b >= 1439) b = null;
  const inside2 = now === null || (a === null || b === null || a < b ? (a === null || now >= a) && (b === null || now < b) : now >= a || now < b), days = list(r.weekday ?? c.weekday);
  if ((no ? inside2 : !inside2) && (a !== null || b !== null)) return a !== null && b !== null ? `${ONLY}${no ? `from ${B2} to ${A}` : `from ${A} to ${B2}`}` : `${ONLY}${a !== null !== no ? "after" : "before"} ${a !== null ? A : B2}`;
  if (!days.length || days.length > 6) return "";
  const on = WEEK.filter((d) => days.includes(d) !== no), key2 = on.join();
  return `${ONLY}${key2 === "mon,tue,wed,thu,fri" ? "on weekdays" : key2 === "sat,sun" ? "on weekends" : `on ${words2(on.map((d) => `${DAY2[d]}s`))}`}`;
}
function bySun(c, no) {
  const off = (v) => {
    if (v === void 0 || v === null || v === "") return 0;
    if (typeof v === "number") return v;
    if (typeof v === "object") return (v.hours || 0) * 3600 + (v.minutes || 0) * 60 + (v.seconds || 0);
    const m = /^([-+]?)(\d+):(\d{2})(?::(\d{2}))?$/.exec(String(v).trim());
    return m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60 + +(m[4] || 0)) : NaN;
  };
  const at2 = (what, o) => {
    const s = Math.round(Math.abs(o) / 60);
    return !s ? what : `${s % 60 === 0 ? `${s / 60} h` : `${s} min`} ${o < 0 ? "before" : "after"} ${what}`;
  };
  let { after, before } = c;
  const oa = off(c.after_offset), ob = off(c.before_offset);
  if (!after && !before || !Number.isFinite(oa) || !Number.isFinite(ob)) return "";
  let a = after && at2(after, oa), b = before && at2(before, ob);
  if (no) [a, b] = [b, a];
  const edge = (t, w) => /^\d/.test(t) ? w === "after" ? `from ${t}` : `until ${t}` : `${w} ${t}`;
  return `${ONLY}${a && b ? `from ${a} to ${b}` : a ? edge(a, "after") : edge(b, "before")}`;
}
var ENTITY = "'([a-z_]+\\.[a-z0-9_]+)'";
var STR = "'([^']*)'";
var LIST = "\\[((?:\\s*'[^']*'\\s*,?)+)\\]";
var CAST = "(?:\\s*\\|\\s*(?:int|float|round)(?:\\([^()]*\\))?)*";
var NUM = "(-?\\d+(?:\\.\\d+)?)";
var FORMS = [
  [new RegExp(`^is_state\\(\\s*${ENTITY}\\s*,\\s*(?:${STR}|${LIST})\\s*\\)$`), (m) => ({ e: m[1], want: m[2] !== void 0 ? [m[2]] : strings(m[3]) })],
  [new RegExp(`^states\\(\\s*${ENTITY}\\s*\\)\\s*(==|!=)\\s*${STR}$`), (m) => ({ e: m[1], want: [m[3]], not: m[2] === "!=" })],
  [new RegExp(`^states\\(\\s*${ENTITY}\\s*\\)\\s*(not )?\\s*in\\s*${LIST}$`), (m) => ({ e: m[1], want: strings(m[3]), not: !!m[2] })],
  [new RegExp(`^states\\.([a-z_]+\\.[a-z0-9_]+)\\.state\\s*(==|!=)\\s*${STR}$`), (m) => ({ e: m[1], want: [m[3]], not: m[2] === "!=" })],
  [new RegExp(`^\\(*states\\(\\s*${ENTITY}\\s*\\)${CAST}\\)*${CAST}\\s*(<=|>=|==|<|>)\\s*${NUM}$`), (m) => ({ e: m[1], op: m[2], n: +m[3] })]
];
var strings = (s) => [...String(s).matchAll(/'([^']*)'/g)].map((m) => m[1]);
function split(s, word) {
  const out = [];
  let deep = 0, quote = false, from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "'") quote = !quote;
    else if (quote) continue;
    else if ("([{".includes(s[i])) deep++;
    else if (")]}".includes(s[i])) deep--;
    else if (!deep && s.startsWith(` ${word} `, i)) {
      out.push(s.slice(from, i));
      from = i + word.length + 2;
      i = from - 1;
    }
  }
  return [...out, s.slice(from)].map((p) => p.trim());
}
function template(x, src, entities, t) {
  let s = String(src || "").replace(/"/g, "'").replace(/\s+/g, " ").trim();
  if (/\btrigger\b/.test(s)) return [];
  const m = /^\{\{-? ?([^{}]*?) ?-?\}\}$/.exec(s), timed = /\b(?:now|utcnow|today_at|as_timestamp|last_changed|last_updated|last_triggered)\b/.test(s);
  const bare5 = (p) => {
    let y = p.trim();
    while (y.startsWith("(") && y.endsWith(")")) {
      let d = 0, whole = true;
      for (let i = 0; i < y.length - 1; i++) {
        d += y[i] === "(" ? 1 : y[i] === ")" ? -1 : 0;
        if (!d) {
          whole = false;
          break;
        }
      }
      if (!whole) break;
      y = y.slice(1, -1).trim();
    }
    return y;
  };
  const read2 = (p0) => {
    let p = bare5(p0);
    const or = split(p, "or");
    if (or.length > 1) {
      const l = or.map(read2);
      return { ok: l.some((i) => i.ok) ? true : l.some((i) => i.ok === null) ? null : false, say: l.flatMap((i) => i.say) };
    }
    const and3 = split(p, "and");
    if (and3.length > 1) {
      const l = and3.map(read2), bad = l.filter((i) => i.ok === false);
      return { ok: bad.length ? false : l.some((i) => i.ok === null) ? null : true, say: (bad.length ? bad : l).flatMap((i) => i.say) };
    }
    let not = false;
    while (/^not\b/.test(p)) {
      not = !not;
      p = bare5(p.slice(3));
    }
    if (not && (split(p, "or").length > 1 || split(p, "and").length > 1)) {
      const r2 = read2(p);
      return { ok: r2.ok === null ? null : !r2.ok, say: r2.say };
    }
    for (const [rx, make] of FORMS) {
      const f = rx.exec(p);
      if (!f) continue;
      const g2 = make(f), state = then(x, g2.e, t);
      if (state === null) return { ok: null, say: [] };
      if (g2.op) {
        const v = Number(state), ok = !Number.isFinite(v) ? null : g2.op === "<" ? v < g2.n : g2.op === ">" ? v > g2.n : g2.op === "<=" ? v <= g2.n : g2.op === ">=" ? v >= g2.n : v === g2.n;
        return { ok: ok === null ? null : ok !== not, say: [measured(x, g2.e, state, not || g2.op === "==" ? {} : g2.op[0] === "<" ? { wanted_state_below: g2.n } : { wanted_state_above: g2.n })].filter(Boolean) };
      }
      return { ok: g2.want.includes(state) !== (!!g2.not !== not), say: [fact(x, g2.e, state, g2.want.length === 1 && !g2.not && !not ? g2.want[0] : void 0)].filter(Boolean) };
    }
    return { ok: null, say: [] };
  };
  const r = m ? read2(m[1]) : { ok: null, say: [] };
  if (r.ok === false && r.say.length) return r.say;
  const seen2 = [...new Set(list(entities))].filter((e) => isId(e) && x.hass.states?.[e]);
  if (seen2.length === 1 && !timed) {
    const state = then(x, seen2[0], t), f = state === null || String(state).length > 24 ? "" : fact(x, seen2[0], state);
    if (f) return [f];
  }
  return [];
}
function because(x, leaf, t) {
  const c = { ...leaf.c?.options && typeof leaf.c.options === "object" ? leaf.c.options : {}, ...leaf.c }, r = leaf.r || {}, e = x.ids?.[c.entity_id] || c.entity_id, kind = c.condition, one = (s) => s ? [s] : [];
  let out = [];
  if (kind === "state" && isId(e)) out = one(r.duration && r.state !== void 0 && !leaf.no ? `${called(x, e)} had not been ${String(fact(x, e, r.state)).split(/ (?:was|were) /)[1] || r.state} for long enough` : fact(x, e, r.state ?? (c.attribute ? null : then(x, e, t)), r.wanted_state, c.attribute));
  else if (kind === "numeric_state" && isId(e)) out = one(c.value_template ? "" : measured(x, e, r.state ?? then(x, e, t), leaf.no ? {} : r, c.attribute));
  else if (kind === "time") out = one(onTime(x, c, r, leaf.no));
  else if (kind === "sun") out = one(bySun(c, leaf.no));
  else if (kind === "zone" && isId(e)) out = one(fact(x, e, then(x, e, t)));
  else if (kind === "template") out = leaf.no ? [] : template(x, c.value_template ?? c.template, r.entities, t);
  else if (kind === "trigger") return [];
  else if (typeof kind === "string" && (kind === "device" ? /^is_/.test(c.type || "") : /^[a-z_]+\.is_/.test(kind))) {
    const at2 = kind === "device" ? [e].filter(isId) : aimed(x.hass, kind.split(".")[0], { target: c.target }, x.ids).concat(list(c.target?.entity_id).map((i) => x.ids?.[i] || i).filter(isId));
    const l = [...new Set(at2)];
    out = l.length === 1 ? one(fact(x, l[0], then(x, l[0], t))) : [];
  }
  return out.length ? out : c.alias ? [`\u201C${String(c.alias).trim()}\u201D was not so`] : [];
}
var daily = (x, l) => {
  const c = l.c || {}, lit = (e) => e === "sun.sun" || x.hass.states?.[e]?.attributes?.device_class === "illuminance" || /^lx$/i.test(x.hass.states?.[e]?.attributes?.unit_of_measurement || ""), seen2 = list(l.r?.entities);
  return ["time", "sun"].includes(c.condition) || ["numeric_state", "state"].includes(c.condition) && lit(c.entity_id) || c.condition === "template" && seen2.length > 0 && seen2.every(lit);
};
function joined(l) {
  const some = [...new Set(l)].slice(0, 2);
  return some.map((s, i) => i && s.startsWith(ONLY) && some[0].startsWith(ONLY) ? `another only ${s.slice(ONLY.length)}` : s).join(", and ");
}
function about(x, fx) {
  const { w, hass } = x, out = /* @__PURE__ */ new Map(), st = hass.states || {}, put = (u) => {
    if (u) out.set(u.key, u);
  }, room2 = (a) => a && w.byKey.get(`lights:${a}`);
  const one = (e) => {
    const u = w.unitOf.get(e);
    if (u) return put(u);
    const d = e.split(".")[0], m = Array.isArray(st[e]?.attributes?.entity_id) ? st[e].attributes.entity_id : [];
    if (d === "light") {
      const own = m.map((i) => w.unitOf.get(i)).filter(Boolean);
      return own.length ? own.forEach(put) : put(room2(w.areaOf(e)));
    }
    const r = hass.entities?.[e];
    if (["switch", "fan", "humidifier"].includes(d) && st[e] && !r?.hidden && !r?.entity_category && !w.excluded(e) && !w.quiet(e)) put({ key: e, kind: "thing", name: st[e].attributes?.friendly_name || e, label: the(norm(st[e].attributes?.friendly_name || e)), area: w.areaOf(e), ents: [e] });
  };
  for (const e of fx.ents) one(e);
  if (fx.scene && !w.excluded(fx.scene)) {
    const m = list(st[fx.scene]?.attributes?.entity_id);
    if (m.length) m.filter((e) => e.startsWith("light.")).forEach(one);
    else put(room2(w.areaOf(fx.scene)));
  }
  return [...out.values()].filter((u) => !u.quiet && ({ on: ["lights", "light", "tv", "speaker", "thing"], off: ["lights", "light", "tv", "speaker", "thing"], lock: ["lock"], close: ["door"] }[fx.how] || []).includes(u.kind));
}
function stands(x, u) {
  if (u.kind !== "thing") return x.w.active(u, x.now);
  const s = x.hass.states[u.key];
  return { on: !known(s?.state) ? null : s.state !== "off", since: Date.parse(s?.last_changed) / 1e3 };
}
function missed(w, T) {
  const usual2 = (u, t) => {
    const d = daysLike(w, u, t);
    return d.days >= ENOUGH && d.on >= 0.9 * d.days;
  }, out = [];
  for (const u of w.units) {
    if (u.kind !== "lights" && u.kind !== "light" || u.quiet) continue;
    const a = w.active(u, T);
    if (a.on !== false || a.since > T - 3600 || !usual2(u, T) || !usual2(u, T - 1800)) continue;
    let from = T - 1800;
    while (T - from < 6 * 3600 && a.since <= from - 3600 && usual2(u, from - 1800)) from -= 1800;
    if (a.since <= from - 3600) out.push({ u, from, start: T - from < 6 * 3600 });
  }
  return out;
}
var rules = /* @__PURE__ */ new WeakMap();
var RANK = { told: 0, error: 1, off: 2, silent: 3, busy: 4, why: 5, idle: 6 };
var FAULT = /* @__PURE__ */ new Set([RANK.told, RANK.error, RANK.off, RANK.silent]);
async function didnt(hass, w, { now, loose = [], home = true, guarded = /* @__PURE__ */ new Set(), h12 = true } = {}) {
  const x = { hass, w, now, h12, ids: {} }, st = hass.states || {}, ask = (m) => Promise.resolve().then(() => hass.callWS(m)).catch(() => null);
  const found = /* @__PURE__ */ new Map();
  const put = (u, how, usual2 = false) => {
    const k = `${how}|${u.key}|${usual2}`;
    if (!found.has(k)) found.set(k, { u, how, usual: usual2, whys: [] });
    return found.get(k);
  };
  const miss = home ? missed(w, now) : [], guards = (a) => (w.opts.protect || []).filter((p) => p.areas.includes(a) && st[p.entity]?.state === "on").map((p) => p.entity);
  const want = [];
  for (const { u, from, start } of miss) {
    const at2 = put(u, "on", true), g2 = u.area ? guards(u.area) : [];
    if (g2.length) at2.whys.push({ rank: RANK.why, text: fact(x, g2[0], "on").replace(/ was /, " is ").replace(/ were /, " are "), rule: null, t: now });
    else want.push({ u, how: "on", from: from - 1800, at: at2, start: start ? from : null });
  }
  for (const f of loose) {
    const u = w.byKey.get(f.key), how = { lit: "off", tv: "off", speaker: "off", unlocked: "lock", open: "close" }[f.group];
    if (u && how && f.held === void 0) want.push({ u, how, from: f.since, at: null });
  }
  const lists = await Promise.all(["automation", "script"].map((domain) => ask({ type: "trace/list", domain }))), may = lists.some(Array.isArray);
  const traces = lists.flatMap((l, i) => list(Array.isArray(l) ? l : null).map((r) => ({ ...r, domain: ["automation", "script"][i] }))).filter((r) => r && r.state === "stopped" && !r.not_triggered && Number.isFinite(Date.parse(r.timestamp?.start))).map((r) => ({ ...r, t: Date.parse(r.timestamp.start) / 1e3 })).sort((a, b) => b.t - a.t);
  const byItem = /* @__PURE__ */ new Map();
  for (const [e, s] of Object.entries(st)) if (e.startsWith("automation.") && s.attributes?.id) byItem.set(`automation|${s.attributes.id}`, e);
  const ruleOf = (r) => {
    const e = r.domain === "script" ? `script.${r.item_id}` : byItem.get(`automation|${r.item_id}`);
    return e && st[e] && !w.excluded(e) ? { entity: e, name: String(st[e].attributes?.friendly_name || e), script: r.domain === "script" } : null;
  };
  const runs = /* @__PURE__ */ new Map(), full = (r) => {
    if (!runs.has(r.run_id)) runs.set(r.run_id, ask({ type: "trace/get", domain: r.domain, item_id: r.item_id, run_id: r.run_id }));
    return runs.get(r.run_id);
  };
  const numbered = (config2) => {
    if (/"entity_id":(?:\[)?"[0-9a-f]{32}"/.test(JSON.stringify(config2 || {}))) x.asked ||= ask({ type: "config/entity_registry/list" }).then((l) => {
      for (const e of list(l)) if (e?.id) x.ids[e.id] = e.entity_id;
    });
    return x.asked;
  };
  const kept2 = rules.get(w) || rules.set(w, /* @__PURE__ */ new Map()).get(w), config = async (e) => {
    const k = kept2.get(e);
    if (k && now - k.at < AGAIN) return k.config;
    const r = await ask({ type: `${e.split(".")[0]}/config`, entity_id: e });
    kept2.set(e, { at: now, config: r?.config || null });
    return r?.config || null;
  };
  const would = async (c, root = "action") => {
    await numbered(c);
    const need = [...new Set(effects(hass, c, { root, ids: x.ids }).filter((f) => f.how === "script" && st[f.script]).map((f) => f.script))].slice(0, CALLS);
    const scripts = Object.fromEntries((await Promise.all(need.map(async (s) => [s, await config(s)]))).filter(([, v]) => v));
    for (const v of Object.values(scripts)) await numbered(v);
    return effects(hass, c, { root, ids: x.ids, scripts });
  };
  const tell2 = (r, run2, fxs, only = null) => {
    const root = r.domain === "script" ? "sequence" : "action", rule = ruleOf(r);
    if (!rule) return;
    const by = /^(?:numeric )?state of ([a-z_]+\.[a-z0-9_]+)/.exec(r.trigger || "")?.[1];
    for (const fx of fxs) {
      const us = about(x, fx).filter((u) => !(by && (u.ents.includes(by) || (u.about || []).includes(by))) && (!only || only.u.key === u.key && only.how === fx.how));
      if (!us.length) continue;
      const s = stopped(run2, fx, root);
      if (!s) continue;
      if (s === "told" && (r.script_execution !== "finished" || now - r.t < 20 || fx.scene || fx.script)) continue;
      const what = rule.script ? "script" : "automation";
      for (const u of us) {
        const a = stands(x, u), at0 = only?.at || found.get(`${fx.how}|${u.key}|false`);
        if (a.on !== (fx.how !== "on") || a.since > (s === "told" ? r.t - 1 : r.t + 2) || s === "told" && !["lights", "light", "thing"].includes(u.kind) && fx.how === "on" || at0?.whys.some((i) => i.rule?.entity === rule.entity)) continue;
        const own = (e) => typeof e === "string" && (u.ents.includes(e) || (u.about || []).includes(e) && e.split(".")[0] === u.ents[0]?.split(".")[0] || e.startsWith("light.") && !!u.area && w.areaOf(e) === u.area);
        const why = (Array.isArray(s) ? s.filter((l) => !own(l.c?.entity_id) && !list(l.r?.entities).some(own)).flatMap((l) => because(x, l, r.t)) : [s === "error" ? `the ${what} stopped with an error` : s === "busy" ? `the ${what} was still busy` : `told to at ${clock(r.t, w.tz, { h12 })}, without an answer`]).slice(0, 2);
        if (!why.length) continue;
        if (!only && Array.isArray(s) && st["sun.sun"]?.state === "above_horizon" && s.every((l) => daily(x, l))) {
          const d = u.kind === "thing" ? { days: ENOUGH, on: 0 } : daysLike(w, u, now);
          if (d.days >= ENOUGH && !d.on) continue;
        }
        const at2 = only?.at || put(u, fx.how);
        at2.whys.push({ rank: Array.isArray(s) ? RANK.why : RANK[s], text: joined(why), rule: { ...rule, did: `${s === "told" ? "ran" : "stopped"} at ${clock(r.t, w.tz, { h12 })}` }, t: r.t, fx });
      }
    }
  };
  if (home) {
    const late = [], had = /* @__PURE__ */ new Set();
    for (const r of traces) {
      if (r.t < now - JUST) break;
      const k = `${r.domain}|${r.item_id}`;
      if (had.has(k) || PLUMBING.test(r.trigger || "") || r.script_execution === "cancelled") continue;
      had.add(k);
      late.push(r);
    }
    await Promise.all(late.slice(0, LOOKS).map(async (r) => {
      const run2 = await full(r);
      if (!run2?.config) return;
      tell2(r, run2, (await would(run2.config, r.domain === "script" ? "sequence" : "action")).filter((f) => f.how === "on"));
    }));
  }
  if (want.length && may) {
    const related = async (type, id) => id ? await ask({ type: "search/related", item_type: type, item_id: id }) || {} : {};
    await Promise.all(want.map(async (q) => {
      const near = await Promise.all([related("area", q.u.area), ...q.u.ents.slice(0, 8).map((e) => related("entity", e))]), scripts = [...new Set(near.flatMap((r) => list(r.script)))].slice(0, 12);
      const over = await Promise.all(scripts.map((s) => related("script", s))), autos = [...new Set([...near, ...over].flatMap((r) => list(r.automation)))].filter((e) => st[e] && !w.excluded(e)).slice(0, RULES);
      const mine3 = (await Promise.all(autos.map(async (e) => {
        const c = await config(e);
        if (!c) return null;
        const fxs = (await would(c)).filter((f) => f.how === q.how && about(x, f).some((u) => u.key === q.u.key));
        return fxs.length ? { e, c, fxs } : null;
      }))).filter(Boolean);
      const usually = async (m) => {
        const id = st[m.e].attributes?.id, near2 = (t) => q.start === null || Math.abs(((t - q.start) % 86400 + 129600) % 86400 - 43200) < 7200;
        for (const r of traces.filter((i) => i.domain === "automation" && i.item_id === id && i.t < q.from && i.t > now - LATELY && near2(i.t))) {
          const run2 = await full(r);
          if (run2?.trace && m.fxs.some((f) => stopped({ ...run2, config: run2.config || m.c }, f) === "told")) return true;
        }
        return false;
      };
      if (q.at) {
        const l = await Promise.all(mine3.map(usually));
        mine3.splice(0, mine3.length, ...mine3.filter((_, i) => l[i]));
      }
      if (!mine3.length) return;
      const at2 = q.at || { u: q.u, how: q.how, usual: false, whys: [] }, rule = (e, did2) => ({ entity: e, name: String(st[e].attributes?.friendly_name || e), did: did2 });
      const off = mine3.filter((m) => st[m.e].state === "off");
      if (off.length) {
        const rows2 = q.at ? null : await ask({ type: "history/history_during_period", start_time: new Date((now - LATELY) * 1e3).toISOString(), end_time: new Date(now * 1e3).toISOString(), entity_ids: off.map((m) => m.e), minimal_response: true, no_attributes: true, significant_changes_only: false }) || {};
        for (const m of off) if (!rows2 || list(rows2[m.e]).some((r) => r?.s === "on")) at2.whys.push({ rank: RANK.off, text: "the automation is switched off", rule: rule(m.e, "is switched off"), t: now, fx: m.fxs[0] });
      }
      await Promise.all(mine3.filter((m) => st[m.e].state !== "off").map(async (m) => {
        const r = traces.find((i) => i.domain === "automation" && i.item_id === st[m.e].attributes?.id && i.t >= q.from && !PLUMBING.test(i.trigger || "")), had = at2.whys.length;
        if (r) {
          const run2 = await full(r);
          if (run2?.trace) tell2(r, { ...run2, config: run2.config || m.c }, m.fxs, { ...q, at: at2 });
        }
        if (at2.whys.length > had || r) return;
        const mute = list(m.c.triggers ?? m.c.trigger).flatMap((i) => [...list(i?.entity_id), ...list(i?.target?.entity_id)]).map((e) => x.ids[e] || e).filter((e) => isId(e) && st[e]?.state === "unavailable");
        if (mute.length) at2.whys.push({ rank: RANK.silent, text: fact(x, mute[0], "unavailable").replace(/ was /, " is ").replace(/ were /, " are "), rule: rule(m.e, "waits for its sensor"), t: now, fx: m.fxs[0] });
        else if (q.at && !(Date.parse(st[m.e].attributes?.last_triggered) / 1e3 >= midnight(now, w.tz))) at2.whys.push({ rank: RANK.idle, text: "the automation has not run today", rule: rule(m.e, "has not run today"), t: now, fx: m.fxs[0] });
      }));
      if (!q.at && at2.whys.length) found.set(`${q.how}|${q.u.key}|false`, at2);
    }));
  }
  const out = /* @__PURE__ */ new Map(), rows = [...found.values()].map((f) => {
    const whys = f.whys.sort((a, b) => a.rank - b.rank || b.t - a.t), best = whys.filter((i) => i.rank === whys[0].rank);
    return { ...f, best: best[0], why: joined(best.map((i) => i.text)), no: !!best[0] && FAULT.has(best[0].rank) };
  });
  for (const f of rows.sort((a, b) => b.no - a.no || b.usual - a.usual || (a.u.kind === "thing") - (b.u.kind === "thing") || (b.best?.t || 0) - (a.best?.t || 0))) {
    const other = rows.find((o) => o !== f && o.u === f.u && o.how === f.how);
    if (f.usual ? !f.why && other?.why : !f.why || other && other.why) continue;
    const k = `${f.how}|${f.usual}|${f.why}`;
    if (!out.has(k)) out.set(k, { how: f.how, no: f.no, usual: f.usual, why: f.why, units: [], rule: f.best?.rule || null, t: f.best?.t ?? now, fx: f.best?.fx || null });
    out.get(k).units.push(f.u);
  }
  return [...out.values()].slice(0, MOST).map((r) => {
    const us = r.units, name = (u2) => (u2.label || u2.name).replace(/^the /, ""), many = us.length > 2, what = many ? us.every((u2) => u2.kind === "lights") ? `lights in ${us.length} rooms` : `${us.length} things` : words2(us.map(name)), be = many || us.length > 1 || plural(what) ? "are" : "is";
    const u = us.length === 1 && r.how === "on" && (us[0].kind === "lights" || us[0].kind === "light") && !guarded.has(us[0].area) ? us[0] : null;
    const only = (fx) => {
      const l = about(x, { how: "on", ents: [], ...fx });
      return l.length === 1 && l[0] === u;
    }, lamps = u ? (r.fx?.ents || []).filter((e) => e.startsWith("light.") && st[e] && only({ ents: [e] })) : [];
    return {
      key: `didnt:${r.how}:${us[0].key}`,
      how: r.how,
      no: r.no,
      units: us,
      what: sentence(what),
      text: r.usual ? ` ${be} usually on by now` : ` stayed ${DID[r.how]}`,
      why: r.why,
      t: r.t,
      usual: r.usual,
      rule: r.rule,
      call: u ? { how: "on", key: u.key, entity: u.key, ask: false, name: u.label || u.name, ...r.fx?.scene && st[r.fx.scene] && only({ scene: r.fx.scene }) ? { scene: r.fx.scene } : { lamps: (lamps.length ? lamps : u.ents).filter((e) => known(st[e]?.state)) } } : null
    };
  });
}
var still = (w, r, now, states = w.states) => r.units.every((u) => u.kind === "thing" ? states[u.key]?.state === (r.how === "on" ? "off" : "on") : w.active(u, now).on === (r.how !== "on"));

// src/quiet.js
var SETTLE = 120;
var TOGETHER = 1200;
var LEAST = 3;
var WORTH = 1800;
var MAIN = ["media_player", "light", "switch", "climate", "cover", "lock", "vacuum", "fan", "humidifier", "valve", "siren", "alarm_control_panel", "camera", "water_heater", "lawn_mower", "remote", "event", "binary_sensor", "sensor"];
function quietNow(home, w, now = w.now) {
  const { states = {}, entities = {}, devices = {}, areas = {} } = home, by = /* @__PURE__ */ new Map();
  let boot = Infinity;
  for (const [e, s] of Object.entries(states)) {
    const t = Date.parse(s.last_changed) / 1e3;
    if (t < boot) boot = t;
    const r = entities[e], d = r?.device_id, rank = MAIN.indexOf(e.split(".")[0]);
    if (!d || rank < 0 || r.hidden || r.entity_category || !devices[d] || devices[d].entry_type === "service" || w.excluded(e)) continue;
    if (!by.has(d)) by.set(d, []);
    by.get(d).push({ e, t, rank, gone: s.state === "unavailable", platform: r.platform });
  }
  const things = [], names = /* @__PURE__ */ new Set();
  for (const [d, l] of by) {
    if (!l.every((x) => x.gone)) continue;
    l.sort((a, b) => a.rank - b.rank || (a.e < b.e ? -1 : 1));
    const main = l[0], since2 = Math.min(now, Math.max(...l.map((x) => x.t))), name = String(devices[d].name_by_user || devices[d].name || states[main.e].attributes?.friendly_name || main.e).trim();
    const area = w.areaOf(main.e), same2 = `${area}|${norm(name)}`;
    if (l.some((x) => w.quiet(x.e)) || !(now - since2 >= SETTLE) || names.has(same2)) continue;
    names.add(same2);
    const u = w.unitOf.get(main.e);
    things.push({ key: main.e, name, area, since: since2, open: since2 - boot < 300, watched: main.e.startsWith("camera.") || !!u && SAFE(u), light: main.e.startsWith("light."), platform: main.platform });
  }
  things.sort((a, b) => b.since - a.since || (a.name < b.name ? -1 : 1));
  const out = [], rooms = /* @__PURE__ */ new Map();
  for (const x of things) if (x.area && areas[x.area] && !x.open) {
    if (!rooms.has(x.area)) rooms.set(x.area, []);
    rooms.get(x.area).unshift(x);
  }
  for (const [area, l] of rooms) {
    let best = null;
    for (let i = 0; i < l.length; i++) {
      const g2 = l.slice(i).filter((x) => x.since - l[i].since <= TOGETHER);
      if (g2.length >= LEAST && new Set(g2.map((x) => x.platform)).size > 1 && g2.filter((x) => !x.light).length > 1 && (!best || g2.length > best.length)) best = g2;
    }
    if (best) out.push({ area, place: the(norm(areas[area].name)), since: best[0].since, sure: best[LEAST - 1].since + SETTLE, things: best });
  }
  if (out.length > 2) return { things, out: [{ area: null, place: "much of the house", since: Math.min(...out.map((o) => o.since)), sure: Math.min(...out.map((o) => o.sure)), things: out.flatMap((o) => o.things) }] };
  return { things, out };
}
var outKey = (o) => `power:${o.area || "home"}`;
var alone = (q, now) => {
  const said = new Set((q?.out || []).flatMap((o) => o.things.map((x) => x.key)));
  return (q?.things || []).filter((x) => !x.watched && !said.has(x.key) && now - x.since >= WORTH);
};

// src/finger.js
function mind(root) {
  let f = null;
  const drop = (older = 0) => {
    if (!f || performance.now() - f.at < older) return false;
    const { id, on } = f;
    f = null;
    for (const e of /* @__PURE__ */ new Set([...on.isConnected ? [on] : [], ...root.querySelectorAll(".line, .wide")])) e.dispatchEvent(new PointerEvent("pointercancel", { pointerId: id, bubbles: true }));
    return true;
  };
  const over = (e) => {
    if (f?.id === e.pointerId) f = null;
  };
  root.addEventListener("pointerdown", (e) => {
    if (e.isPrimary === false) return;
    drop();
    f = { id: e.pointerId, at: performance.now(), on: e.target };
  }, true);
  root.addEventListener("pointermove", (e) => {
    if (f?.id === e.pointerId) f.at = performance.now();
  }, true);
  root.addEventListener("pointerup", over, true);
  root.addEventListener("pointercancel", over, true);
  return drop;
}

// src/next.js
var DAY3 = 86400;
var EARLY = 4 * 3600;
var NEAR = 75 * 60;
var dayNo = (T, tz) => Math.round(midnight(T - EARLY, tz) / DAY3);
var timeOfDay = (T, tz) => (secondOfDay(T, tz) - EARLY + DAY3) % DAY3 + EARLY;
var apart = (a, b) => {
  const d = Math.abs(a - b) % DAY3;
  return Math.min(d, DAY3 - d);
};
var median = (l) => {
  const s = l.slice().sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
var inSentence = (s) => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
function planned(schedule, states, T, tz, within = 24 * 3600) {
  const out = [], sun = states["sun.sun"]?.attributes || {}, day = midnight(T, tz);
  const onDay = (s, t) => !Array.isArray(s.days) || !s.days.length || s.days.includes(local(t, tz).weekday.slice(0, 3).toLowerCase());
  for (const s of Array.isArray(schedule) ? schedule : []) {
    if (!s || !s.say) continue;
    if (s.entity && states[s.entity]?.state !== "on") continue;
    if (s.when && states[s.when]?.state !== "on") continue;
    const times = [];
    if (s.at) {
      const [h, m, sec] = String(s.at).split(":").map(Number);
      if (Number.isFinite(h)) for (const d of [day, nextDay(day, tz)]) times.push(wall(d, h * 3600 + (m || 0) * 60 + (sec || 0), tz));
    } else if (s.sun) {
      const iso2 = sun[s.sun === "sunrise" ? "next_rising" : "next_setting"], t = Date.parse(iso2) / 1e3;
      if (t) for (const k of [-1, 0, 1]) times.push(t + k * DAY3 + (+s.offset || 0));
    }
    for (const t of times) if (t > T && t <= T + within && onDay(s, t)) out.push({ t, say: String(s.say), entity: s.entity || null, kind: "set" });
  }
  out.sort((a, b) => a.t - b.t);
  return out.filter((x, i) => !i || out[i - 1].say !== x.say || x.t - out[i - 1].t > 3600);
}
var byHand = (r) => r.context_event_type === "automation_triggered" ? /^state of event\./.test(r.context_source || "") : !!r.context_user_id;
var STARTED = /* @__PURE__ */ new Set(["script", "scene", "button", "input_button"]);
var BEGUN = { media_player: (s) => s === "playing" || s === "on", cover: (s) => s === "open" || s === "opening" };
var begun = (d, s) => BEGUN[d] ? BEGUN[d](s) : s === "on";
function moves(rows, tz, names = {}, skip = () => false, span2 = null, nameOf = () => null) {
  const hand = /* @__PURE__ */ new Map(), runs = /* @__PURE__ */ new Map(), first = /* @__PURE__ */ new Map(), who = /* @__PURE__ */ new Map();
  const list3 = (rows || []).filter((r) => r && r.entity_id && Number.isFinite(r.when)).sort((a, b) => a.when - b.when);
  if (!list3.length) return [];
  const from = Number.isFinite(span2?.from) ? span2.from : list3[0].when, to = Number.isFinite(span2?.to) ? span2.to : midnight(list3[list3.length - 1].when - EARLY, tz) + EARLY + DAY3 + 7200;
  const today2 = dayNo(to, tz);
  for (const r of list3) if (r.message === "started" && r.context_id && !first.has(r.context_id)) first.set(r.context_id, r);
  const add = (m, e, t) => {
    if (!m.has(e)) m.set(e, []);
    m.get(e).push(t);
  };
  const later = /* @__PURE__ */ new Map(), slip = /* @__PURE__ */ new Set();
  for (let i = list3.length - 1; i >= 0; i--) {
    const r = list3[i], d = r.entity_id.split(".")[0], n = later.get(r.entity_id);
    if (!STARTED.has(d) && begun(d, r.state) && n && !begun(d, n.state) && n.state !== "unavailable" && n.state !== "unknown" && n.when - r.when < 60) slip.add(r);
    later.set(r.entity_id, r);
  }
  for (const r of list3) {
    const e = r.entity_id, d = e.split(".")[0];
    if (slip.has(r)) continue;
    let started2, direct;
    if (d === "script") {
      started2 = r.message === "started";
      direct = started2 && (!r.context_id || first.get(r.context_id) === r);
    } else if (d === "scene") {
      started2 = r.state !== void 0 && r.state !== "unavailable" && r.state !== "unknown";
      direct = started2 && !!r.context_user_id && r.context_domain === "scene";
    } else {
      started2 = d === "button" || d === "input_button" ? r.state !== void 0 && r.state !== "unavailable" && r.state !== "unknown" : begun(d, r.state);
      direct = started2 && !!r.context_user_id && (r.context_domain === d || r.context_domain === "homeassistant");
    }
    if (!started2 || skip(e)) continue;
    add(runs, e, r.when);
    if (direct && byHand(r)) {
      add(hand, e, r.when);
      if (r.context_user_id) {
        if (!who.has(e)) who.set(e, {});
        who.get(e)[r.context_user_id] = (who.get(e)[r.context_user_id] || 0) + 1;
      }
    }
  }
  const out = [];
  for (const [entity, every] of hand) {
    const tod = every.filter((t) => dayNo(t, tz) < today2).map((t) => [timeOfDay(t, tz), dayNo(t, tz)]);
    const near = (s, c) => s + DAY3 * Math.round((c - s) / DAY3), occasion = (s, day, c) => day - Math.round((c - s) / DAY3);
    let best = null;
    for (const [c] of tod) {
      const by = /* @__PURE__ */ new Map();
      for (const [s, day] of tod) {
        const n = near(s, c), o = occasion(s, day, c);
        if (apart(s, c) <= NEAR && (!by.has(o) || Math.abs(n - c) < Math.abs(by.get(o) - c))) by.set(o, n);
      }
      const inside2 = tod.filter(([s]) => apart(s, c) <= NEAR).length;
      if (!best || by.size > best.days || by.size === best.days && inside2 > best.inside) best = { days: by.size, inside: inside2, at: median([...by.values()]), c };
    }
    if (!best) continue;
    best.at = ((best.at - EARLY) % DAY3 + DAY3) % DAY3 + EARLY;
    const could = /* @__PURE__ */ new Set();
    for (let base = midnight(from - EARLY, tz), i = 0; i < 400 && Math.round(base / DAY3) < today2; base = nextDay(base, tz), i++) if (wall(base, best.at, tz) >= from) could.add(Math.round(base / DAY3));
    const days = new Set(tod.filter(([s]) => apart(s, best.c) <= NEAR).map(([s, day]) => occasion(s, day, best.at)).filter((o) => could.has(o))).size, of2 = could.size;
    if (days < 3 || days < 0.3 * of2 || best.inside < 0.6 * tod.length) continue;
    const given = names[entity], name = (typeof given === "string" ? given : given?.say) || nameOf(entity) || rowName(list3, entity);
    out.push({ entity, name: String(name), does: typeof given === "object" && given?.does || "", at: best.at, days, of: of2, runs: runs.get(entity) || [], by: who.get(entity) || {}, hands: every.length });
  }
  return out.sort((a, b) => a.at - b.at);
}
var rowName = (rows, entity) => rows.find((r) => r.entity_id === entity && r.name)?.name || entity.split(".")[1].replace(/_/g, " ");
var mine = (found, me) => {
  const all = found || [], own = (m) => m.by?.[me] || 0;
  if (!me) return all;
  return all.filter((m) => STARTED.has(m.entity.split(".")[0]) || own(m) >= 2 || Object.values(m.by || {}).reduce((a, b) => a + b, 0) - own(m) <= (m.hands || 0) / 2);
};
function usual(found, T, tz, { before = 3 * 3600, after = NEAR, skip = {}, on = () => false, me = null } = {}) {
  const base = midnight(T - EARLY, tz), out = [];
  for (const m of mine(found, me)) {
    const t = wall(base, m.at, tz);
    if (m.runs.some((r) => r >= wall(base, EARLY, tz) && r <= T)) continue;
    if (skip[m.entity] === dayNo(T, tz)) continue;
    if (on(m.entity)) continue;
    if (t - T <= before && T - t <= after) out.push({ ...m, t, kind: "usual" });
  }
  return out.sort((a, b) => a.t - b.t);
}
var today = (T, tz) => dayNo(T, tz);
function usualReturn(w, person2, T) {
  const l = w.line(person2), day = midnight(T, w.tz), times = [];
  for (let i = 1; i < l.length; i++) {
    if (l[i][1] !== true || l[i - 1][1] !== false || l[i][0] >= day) continue;
    const s = secondOfDay(l[i][0], w.tz);
    if (s >= 14 * 3600 && s <= 22 * 3600) times.push(s);
  }
  if (times.length < 3) return null;
  const mid = median(times), close = times.filter((s) => Math.abs(s - mid) <= 3600);
  return close.length >= 3 && close.length >= 0.6 * times.length ? { t: wall(day, median(close), w.tz), days: close.length } : null;
}
var about2 = (t) => Math.round(t / 300) * 300;
function when(t, T, tz, h12) {
  const far = t - T > 11 * 3600, other = local(t, tz).d !== local(T, tz).d && t - T > 6 * 3600;
  const c = clockWord(t, tz, { h12, ampm: far || other });
  return other && !/midnight|noon/.test(c) ? `${c} tomorrow` : c;
}
function next(w, T, { schedule, found, skip, h12 = true, me = null, kept: kept2 = () => false } = {}) {
  const on = (e) => {
    const d = e.split(".")[0], s2 = w.states?.[e]?.state;
    return !STARTED.has(d) && begun(d, s2) || kept2(e);
  };
  const set = planned(schedule, w.states, T, w.tz), hab = usual(found, T, w.tz, { skip, on, me });
  const soon = [...set, ...hab.filter((m) => m.t > T).map((m) => ({ t: m.t, kind: "usual", say: inSentence(m.name), entity: m.entity, days: m.days, of: m.of }))];
  for (const p of w.units.filter((u) => u.kind === "person" && w.active(u, T).on === false)) {
    const r = usualReturn(w, p, T);
    if (r && r.t > T - 1800 && r.t <= T + 8 * 3600) soon.push({ t: Math.max(r.t, T + 60), kind: "usual", say: `${p.name} is usually back`, entity: p.key, days: r.days });
  }
  soon.sort((a, b) => a.t - b.t);
  const offer = hab.filter((m) => T >= m.t - 2400).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0] || null;
  const s = soon.find((x) => !offer || x.entity !== offer.entity);
  return { soon, offer, first: s ? { say: s.say, at: s.kind === "set" ? when(s.t, T, w.tz, h12) : `around ${when(about2(s.t), T, w.tz, h12)}`, entity: s.entity } : null };
}

// src/facts.js
var band = (h) => h >= 22 || h < 6 ? "n" : h < 17 ? "d" : "e";
function facts(w, T, { live = false, teach = {} } = {}) {
  const opts = w.opts, [n0, n1] = opts.night || [0, 6], h = hourOf(T, w.tz);
  const night = n0 <= n1 ? h >= n0 && h < n1 : h >= n0 || h < n1;
  const people2 = w.units.filter((u) => u.kind === "person"), where = people2.map((u) => w.active(u, T));
  const home = people2.filter((_, i) => where[i].on === true), out_ = people2.filter((_, i) => where[i].on === false), unsure = people2.filter((_, i) => where[i].on === null);
  const away2 = people2.length > 0 && where.every((a) => a.on === false);
  const left = away2 ? where.reduce((b, a) => a.since > b.since ? a : b) : null, sinceAway = left ? left.since : null, awayOpen = !!left?.open;
  const out = [], aside = [], lit = [], passing = /* @__PURE__ */ new Set();
  const tvRooms = new Set(w.units.filter((u) => u.kind === "tv" && u.area && w.still(u, T)).map((u) => u.area));
  const grown = w.now - Math.max(w.start, w.since) >= (ENOUGH - 0.1) * 86400, lamps = [];
  let asEver = false;
  const guarded = /* @__PURE__ */ new Set();
  for (const p of opts.protect || []) if (w.states[p.entity]?.state !== "off" && T >= w.now - 120) for (const a of p.areas || []) guarded.add(a);
  const hushed = (u, a, why) => {
    const x = teach.hush?.[u.key];
    return !!x && T >= x.at && a.since <= x.at && (!x.until || x.until > T) && !(why === "away" && sinceAway !== null && x.at < sinceAway);
  };
  const feat = (e) => +w.states[e]?.attributes?.supported_features || 0, there = (e) => !!e && known(w.states[e]?.state);
  const can = {
    lock: (u) => there(u.act) ? ["lock", u.act] : null,
    door: (u) => there(u.act) && (!u.act.startsWith("cover.") || feat(u.act) & 2) ? ["close", u.act] : null,
    tv: (u) => feat(u.key) & 256 ? ["off", u.key] : null,
    speaker: (u) => feat(u.key) & 1 ? ["pause", u.key] : feat(u.key) & 4096 ? ["stop", u.key] : feat(u.key) & 256 ? ["off", u.key] : null,
    vacuum: (u) => feat(u.key) & 16 ? ["dock", u.key] : null,
    valve: (u) => feat(u.key) & 2 ? ["close", u.key] : null,
    // The main water valve, when the options name one and it is open (a valve, or a switch that is on while water flows).
    water: () => {
      const e = opts.water_valve, s = w.states[e]?.state;
      return e && (s === "open" || s === "on") ? ["shut", e] : null;
    }
  };
  const normal = (u) => !away2 && (teach.normal?.[u.key] || "").includes(band(h));
  for (const u of w.units) {
    if (u.kind === "person") continue;
    const k = u.kind, safe = SAFE(u), keeps = safe && (k === "bad" || !u.quiet);
    let a = w.active(u, T), held;
    if (keeps && a.on === null) {
      const was2 = w.last(u, T);
      if (was2?.on) {
        held = was2.silent;
        a = was2;
      }
    } else if (keeps && a.on && w.silence(u, T)) held = Math.max(...u.ents.map((e) => w.mute(e)));
    if (a.on === null) {
      if (safe && !u.quiet && a.since !== null) out.push({ tier: "small", group: "silent", u, since: a.since, atLeast: a.open });
      continue;
    }
    if (!a.on) continue;
    const ice = k === "climate" ? w.cold(u, T) : null;
    if (ice) {
      const f = { u, tier: "loose", group: "cold", why: "cold", fix: null, since: ice.since, atLeast: ice.atLeast, lasted: T - ice.since, current: w.deg(ice.current), target: w.deg(ice.target), least: ice.least };
      if (hushed(u, { since: ice.since }, "away")) out.push({ ...f, tier: "going", group: "heating" });
      else out.push(f);
      continue;
    }
    const lasted = Math.max(0, T - a.since), d = () => fact2.usual ??= daysLike(w, u, T);
    const fact2 = { u, since: a.since, lasted, atLeast: a.atLeast, open: a.open, ...held === void 0 ? {} : { held } };
    const stays = (minLast) => {
      if (rare(d())) return lasted >= minLast;
      return uncommon(d()) && everRare(w, u, a.since + minLast, T);
    };
    const begun2 = keeps && w.resumed(u, a.since) || a.since, gone2 = away2 && T - Math.max(begun2, sinceAway ?? begun2) >= 300;
    const empty = (minLast) => gone2 && d().days < ENOUGH && T - Math.max(a.since, sinceAway ?? a.since) >= minLast;
    const run2 = usualRun(w, u), long = run2 !== null && lasted > Math.max(2 * run2, 900);
    const add = (tier, group, more) => {
      Object.assign(fact2, { tier, group }, more);
      if (u.area && guarded.has(u.area)) {
        fact2.fix = null;
        fact2.guarded = true;
      }
      if (tier === "loose" && hushed(u, a, fact2.why)) {
        aside.push({ ...fact2, aside: "hush", until: teach.hush[u.key].until });
        fact2.tier = "going";
        fact2.why = "";
      } else if (tier === "loose" && fact2.why !== "away" && normal(u)) {
        aside.push({ ...fact2, aside: "normal" });
        fact2.tier = "going";
        fact2.why = "";
      }
      out.push(fact2);
    };
    if (k === "bad") {
      if (ALARM.has(u.cls)) {
        const water = u.cls === "moisture", more = { tier: "alarm", group: u.cls, fix: water ? can.water() : null, shut: water && ["closed", "off"].includes(w.states[opts.water_valve]?.state) };
        if (hushed(u, a)) aside.push({ ...fact2, ...more, aside: "hush", until: teach.hush[u.key].until });
        else out.push({ ...fact2, ...more });
      } else if (live) out.push({ ...fact2, tier: "small", group: "look" });
    } else if (k === "lid") {
      if (long) add("loose", "open", { why: "long", fix: null, run: run2 });
    } else if (k === "lock" || k === "door") {
      if (k === "door" && lasted < 300 && !away2) {
        passing.add(u.key);
        continue;
      }
      const wont = !!u.plain && (gone2 ? a.since <= sinceAway + 300 && mostly(emptyLike(w, u, T, sinceAway), 3) : night && mostly(d()));
      const why = gone2 && !wont ? "away" : away2 && T - begun2 < 300 ? "" : night && !wont ? "night" : stays(1800) ? "rare" : long ? "long" : "";
      const raw = k === "lock" && u.key.startsWith("lock.") ? w.stateAt(u.key, held === void 0 ? T : held - 1e-3)[0] : null;
      const how = raw === "jammed" ? "jammed" : ["locking", "unlocking", "opening"].includes(raw) ? "not locked" : "";
      add(why ? "loose" : "going", k === "lock" ? "unlocked" : "open", { why, fix: held !== void 0 ? null : k === "lock" ? can.lock(u) : can.door(u), run: run2, ...how ? { how } : {}, ...wont && !why ? { wont } : {} });
    } else if (k === "lights" || k === "light") {
      const seen2 = u.area ? w.sinceSeen(u.area, T) : null, inUse = seen2 !== null && seen2 < 1200 && lasted < 7200 || u.area && tvRooms.has(u.area);
      const why = inUse ? "" : stays(seen2 === null ? 1800 : 900) ? "rare" : long && lasted >= 1800 ? "long" : empty(1800) ? "away" : "";
      const tell2 = () => add("loose", "lit", { why, fix: ["off", u.key], run: run2, seen: seen2 });
      if (why === "away" && grown) lamps.push({ u, tell: tell2 });
      else if (why) tell2();
      else {
        lit.push(u);
        if (!inUse && d().days >= ENOUGH && !rare(d())) asEver = true;
      }
    } else if (k === "tv" || k === "speaker") {
      if (k === "speaker" && tvRooms.has(u.area)) continue;
      const seen2 = u.area ? w.sinceSeen(u.area, T) : null;
      const house = k === "tv" || u.area || u.cls;
      const odd = house && ((gone2 || night && (seen2 === null || seen2 >= 1800)) && stays(900) || empty(900));
      add(odd ? "loose" : "going", k, { why: odd ? gone2 ? "away" : "night" : "", fix: can[k](u), seen: seen2 });
    } else if (k === "climate") {
      const r = w.climateAt(u, T), gap = r && known(r.target) && known(r.current) ? r.target - r.current : NaN, least = w.celsius ? 0.5 : 1;
      if (r && (r.action === "heating" && gap >= least || r.action === "cooling" && gap <= -least)) out.push({ ...fact2, tier: "going", group: r.action, target: Math.round(r.target * 10) / 10, current: w.deg(r.current) });
    } else if (k === "bed") {
      const off = (w.states[u.key]?.attributes?.hvac_modes || []).includes("off") || feat(u.key) & 128;
      out.push({ ...fact2, tier: "going", group: "bed", why: "", fix: off ? ["off", u.key] : null, ...w.bedAt(u, T) });
    } else if (k === "vacuum") {
      const back = w.stateAt(u.key, T)[0] === "returning";
      add("going", back ? "returning" : "cleaning", { why: "", fix: back ? null : can.vacuum(u) });
    } else if (k === "valve") {
      if (run2 === null && lasted > 6 * 3600) continue;
      add(long ? "loose" : "going", "running", { why: long ? "long" : "", fix: can.valve(u), run: run2 });
    }
  }
  for (const { u, tell: tell2 } of lamps) if (asEver) lit.push(u);
  else tell2();
  for (const o of w.quiets?.out || []) {
    if (T < o.sure) continue;
    const u = { key: outKey(o), kind: "power", name: o.place, label: o.place, place: o.place, area: o.area, ents: [] };
    const f = { u, tier: "loose", group: "power", why: "power", fix: null, since: o.since, lasted: T - o.since, things: o.things, usual: { days: 0, on: 0 } };
    if (hushed(u, f, "power")) aside.push({ ...f, aside: "hush", until: teach.hush[u.key].until });
    else if (normal(u)) aside.push({ ...f, aside: "normal" });
    else out.push(f);
  }
  const wide = new Set(out.filter((f) => f.group === "open").map((f) => f.u.label));
  const kept2 = out.filter((f) => !(f.group === "unlocked" && wide.has(f.u.label)));
  for (const f of kept2) if (f.group === "unlocked" || f.group === "open" || f.group === "tv" || f.group === "speaker") f.asUsual = f.tier === "going" && (!!f.wont || !!f.usual && common(f.usual));
  return { facts: kept2, guarded, aside, lit, passing, home, out: out_, unsure, people: people2, away: away2, night, hour: h, sinceAway, awayOpen };
}
function upkeep(home, found, opts = {}) {
  const { states = {}, entities = {} } = home, out = [], low = opts.low_battery ?? 15, skip = found.quiet;
  const add = (kind, entity, name, what, more) => out.push({ kind, entity, name, what, text: `${name} ${what}`, ...more });
  for (const [e, s] of Object.entries(states)) {
    const r = entities[e];
    if (r?.hidden || found.excluded(e)) continue;
    const c = s.attributes?.device_class, name = s.attributes?.friendly_name || e;
    if (e.startsWith("sensor.") && c === "battery" && s.attributes?.unit_of_measurement === "%" && known(s.state) && +s.state <= low && !skip(e))
      add("battery", e, `${name.replace(/\s*battery( level)?$/i, "")} battery`, `${Math.round(+s.state)} %`, { order: +s.state });
    else if (e.startsWith("camera.") && s.state === "unavailable" && !r?.entity_category && !skip(e) && !found.excluded(e))
      add("camera", e, `${name} camera`.replace(/camera camera/i, "camera"), "offline", { since: Date.parse(s.last_changed) / 1e3 || null, order: 200 });
  }
  return out.sort((a, b) => a.order - b.order);
}

// src/say.js
var ORDER = ["cold", "unlocked", "open", "power", "running", "lit", "bed", "tv", "speaker", "heating", "cooling", "cleaning", "returning"];
var BED2 = { heat: "warming", cool: "cooling", dry: "drying", fan_only: "airing" };
var STATE = { unlocked: ["unlocked", "locked"], open: ["open", "closed"], lit: ["on", "off"], tv: ["on", "off"], speaker: ["playing", "off"], running: ["running", "off"] };
var VERB2 = { lock: "Lock", close: "Close", off: "Turn off", pause: "Pause", stop: "Stop", dock: "Send home" };
var SHORT = { unlocked: "lock up", open: "close up", lit: "lights off", tv: "TV off", speaker: "music off", running: "water off" };
var DANGER = { moisture: "Water", smoke: "Smoke", gas: "Gas", carbon_monoxide: "Carbon monoxide" };
var RANK2 = { carbon_monoxide: 0, smoke: 1, gas: 2, moisture: 3 };
var worst = (a, b) => (RANK2[a.group] ?? 4) - (RANK2[b.group] ?? 4) || (a.since || 0) - (b.since || 0);
var heads = (list3) => list3.filter((f, i) => list3.findIndex((g2) => g2.group === f.group) === i).slice(0, 2);
var cap = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);
var text = (parts2) => parts2.map((p) => typeof p === "string" ? p : p.t).join("");
function capParts(parts2) {
  const out = parts2.slice();
  if (!out.length) return out;
  out[0] = typeof out[0] === "string" ? cap(out[0]) : { ...out[0], t: cap(out[0].t) };
  return out;
}
function and(list3, last3 = " and ") {
  const out = [];
  list3.forEach((p, i) => {
    if (i) out.push(i === list3.length - 1 ? last3 : ", ");
    out.push(...p);
  });
  return out;
}
var joined2 = (list3, by) => list3.flatMap((p, i) => i ? [by, ...p] : p);
var words3 = (list3) => list3.length < 2 ? list3.join("") : list3.slice(0, -1).join(", ") + " and " + list3[list3.length - 1];
function named(u, m, l = u.label || u.name) {
  return /^the /.test(l) ? ["the ", { t: l.slice(4), k: u.key, m }] : [{ t: l, k: u.key, m }];
}
var room = (u) => named(u, false, u.place);
var unheard = (f, when2) => [...named(f.u, false, `${f.u.label || f.u.name}${f.u.kind === "bad" ? " sensor" : ""}`), ` has not answered ${when2}.`];
var several = (u) => u.kind === "light" && /lights$/.test(u.label || "");
var whenAt = (t, T, tz, o) => {
  const s = since(t, T, tz, o);
  return / ago$/.test(s) ? s : /^yesterday /.test(s) ? s.replace(" ", " at ") : /^\d/.test(s) ? `at ${s}` : `on ${s}`;
};
function last2(fs, m) {
  const f = fs[0], state = f.how || f.group, lock = f.how === "jammed" && !/(?:lock|deadbolt)$/.test(f.u.label || "") ? " lock" : "";
  if (fs.length === 1) return [...named(f.u, m), `${lock} was ${state} when it stopped answering ${f.when}`];
  return [...and(fs.map((x) => named(x.u, m))), ` were ${state} when they stopped answering`];
}
function lasting(fs) {
  if (fs.length > 2 || !fs.every((f) => f.lasted >= 60 && f.held === void 0 && f.group !== "cold" && f.group !== "power")) return "";
  const t = fs.map((f) => `${f.atLeast ? "more than " : ""}${span(f.lasted)}`);
  return `${t[1] && t[0] === t[1] ? "Both for" : "For"} ${[...new Set(t)].join(" and ")}.`;
}
function clause(w, group, fs, m) {
  const n = fs.length, be = n === 1 ? "is" : "are", still3 = m && fs.some((f) => f.lasted >= 1800) ? " still" : "";
  const X = (t, f) => ({ t, k: f ? f.u.key : `group:${group}`, m });
  const places = [...new Set(fs.map((f) => f.u.place).filter(Boolean))];
  if (group === "unlocked" || group === "open") {
    if (group === "unlocked" && n === 1 && fs[0].how === "jammed") return [...named(fs[0].u, m), `${/(?:lock|deadbolt)$/.test(fs[0].u.label || "") ? "" : " lock"} is${still3} jammed`];
    const state = group === "open" ? "open" : fs.some((f) => f.how) ? "not locked" : "unlocked";
    if (n > 3) {
      const kind = (f) => f.u.cls === "window" ? "window" : f.u.cls === "gate" ? "gate" : "door", count = (k, one) => k === 1 ? `a ${one}` : `${k} ${one}s`;
      const tally = ["door", "window", "gate"].map((one) => [one, fs.filter((f) => kind(f) === one).length]).filter(([, k]) => k).sort((a, b) => b[1] - a[1]);
      return [X(tally.length === 1 ? `${n} ${tally[0][0]}s` : words3(tally.map(([one, k]) => count(k, one)))), ` are${still3} ${state}`];
    }
    const usual2 = !m && fs.every((f) => f.asUsual) ? ", as usual at this hour" : "";
    return [...and(fs.map((f) => named(f.u, m))), ` ${be}${still3} ${state}${usual2}`];
  }
  if (group === "lit") {
    if (n > 2) {
      const what = fs.every((f) => f.u.kind === "lights") ? "rooms" : "places", all = (why2) => fs.every((f) => f.why === why2), more = !all("rare") && !all("long") && fs.every((f) => f.why !== "away");
      const where = `${n} ${more ? "more " : ""}${what}`, why = all("rare") ? " where they usually are not" : all("long") ? " longer than usual" : more ? " than usual" : "";
      return [X("lights"), ` are${why ? "" : still3} on in ${where}${why}`];
    }
    return [...and(fs.map((f) => named(f.u, m))), ` ${n === 1 && fs[0].u.kind === "light" && !several(fs[0].u) ? "is" : "are"}${still3} on`];
  }
  if (group === "cold") return [`it\u2019s only `, X(`${fs[0].current}\xB0`, fs[0]), ` ${w.units.filter((u) => u.kind === "climate").length > 1 && fs[0].u.place ? `in ${fs[0].u.place}` : "inside"}`];
  if (group === "power") return fs[0].u.area ? [...and(fs.map((f) => named(f.u, m))), " may have lost power"] : [X(fs[0].u.label, fs[0]), " is not answering"];
  if (group === "bed") {
    if (n > 2) return [X(`${n} beds`), " are on"];
    const l = fs.slice().sort((a2, b2) => w.mine(b2.u) - w.mine(a2.u)), own = (f) => w.mine(f.u) ? "your bed" : f.u.label || f.u.name;
    const is = (f) => f.target !== null ? " at " : " ", word = (f) => X(f.target !== null ? `${w.deg(f.target)}\xB0` : BED2[f.mode] || "on", f);
    const [a, b] = l, more = !b ? [] : /’s bed$/.test(own(b)) ? [`, ${own(b).slice(0, -4)}${b.target !== null ? "" : " is"}${is(b)}`, word(b)] : [` and ${own(b)} is${is(b)}`, word(b)];
    return [`${own(a)} is${is(a)}`, word(a), ...more];
  }
  if (group === "tv") {
    if (n === 1) return fs[0].u.place ? ["the ", X("TV", fs[0]), ` is${still3} on in ${fs[0].u.place}`] : [X(fs[0].u.name, fs[0]), ` is${still3} on`];
    return places.length === n ? [X("TVs"), ` are on in ${words3(places)}`] : [X(`${n} TVs`), " are on"];
  }
  if (group === "speaker") {
    const rooms = new Set(fs.map((f) => f.u.area || f.u.key)).size;
    if (places.length === rooms && rooms <= 2) return [X("music", n === 1 ? fs[0] : null), ` is${still3} playing in ${words3(places)}`];
    if (n === 1) return [X(fs[0].u.name, fs[0]), ` is${still3} playing`];
    return [X("music"), ` is playing in ${rooms} rooms`];
  }
  if (group === "heating" || group === "cooling") {
    const verb = group === "heating" ? "warming" : "cooling", all = w.units.filter((u) => u.kind === "climate" && !u.quiet).length;
    if (all === 1 || !places.length) return ["the house is ", { ...X(`${verb} to ${fs[0].target}\xB0`, fs[0]), p: fs[0].progress }];
    return [X(`the ${group}`, n === 1 ? fs[0] : null), ` is on in ${words3(places)}`];
  }
  if (group === "cleaning") {
    if (n > 1) return [X(`${n} robots`), " are cleaning"];
    const one = w.units.filter((u) => u.kind === "vacuum").length === 1, p = fs[0].progress;
    if (p) return [...one ? ["the "] : [], { ...X(`${one ? "robot" : fs[0].u.name} is ${Math.round(p * 100)} % done`, fs[0]), p }];
    return one ? ["the ", X("robot", fs[0]), " is cleaning"] : [X(fs[0].u.name, fs[0]), " is cleaning"];
  }
  if (group === "returning") {
    if (n > 1) return [X(`${n} robots`), " are heading back"];
    return w.units.filter((u) => u.kind === "vacuum").length === 1 ? ["the ", X("robot", fs[0]), " is heading back"] : [X(fs[0].u.name, fs[0]), " is heading back"];
  }
  if (group === "running") return [...and(fs.slice(0, 2).map((f) => [X(f.u.name, f)])), ` ${be}${still3} running`];
  return [];
}
function clauses(w, fs, m) {
  const by = /* @__PURE__ */ new Map(), sort = (f) => f.held === void 0 ? f.group : `was ${f.how || f.group}`;
  for (const f of fs.slice().sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || (a.since || 0) - (b.since || 0))) {
    if (!by.has(sort(f))) by.set(sort(f), []);
    by.get(sort(f)).push(f);
  }
  return [...by.values()].map((l) => ({ group: l[0].group, facts: l, parts: l[0].held === void 0 ? clause(w, l[0].group, l, m) : last2(l, m) })).filter((c) => c.parts.length);
}
var chill = (f) => `set to ${f.target}\xB0${f.lasted >= 60 ? `, and under ${f.least}\xB0 for ${f.atLeast ? "more than " : ""}${span(f.lasted)}` : ""}`;
var outOf = (d) => d.near ? `${d.days}` : `the last ${d.days}`;
var gone = (f, T, w) => `${f.things.length} things${f.u.area ? " there" : ""} stopped answering ${whenAt(f.since, T, w.tz, { h12: w.opts.h24 !== true })}`;
function reason(w, T, f, many, inside2) {
  const st = STATE[f.group] || ["on", "off"], h = local(T, w.tz).h, nights = h >= 18 || h < 6 ? "nights" : "days", it = f.u.kind === "lights" || several(f.u) ? "they were" : "it was";
  if (f.group === "cold") return `${f.current}\xB0, ${chill(f)}.`;
  if (f.group === "power") return `${gone(f, T, w)}: ${words3(f.things.map((i) => i.name))}.`;
  const first = f.held !== void 0 ? `${f.how || st[0]} when it stopped answering ${f.when}` : `${f.how || st[0]} ${f.atLeast ? "for more than" : "for"} ${span(f.lasted)}`;
  const d = f.usual || (f.why === "night" ? daysLike(w, f.u, T) : null);
  let ev = "";
  if (f.why === "away") ev = inside2 ? "someone is inside" : "nobody is home";
  else if (f.why === "night") ev = d && d.days >= 3 ? d.on * 2 <= d.days ? `at this hour ${it} ${st[1]} on ${d.days - d.on} of ${outOf(d)} nights` : `as on ${d.on} of ${outOf(d)} nights` : "it is night";
  else if (f.why === "rare" && d) ev = `at this hour ${it} ${st[1]} on ${d.days - d.on} of ${outOf(d)} ${nights}`;
  else if (f.why === "long") ev = `usually ${st[0]} for under ${span(f.run)}` + (f.seen >= 1200 ? `, and nobody was seen there for ${span(f.seen)}` : "");
  const lead = many ? `${cap((f.u.label || f.u.name).replace(/^the /, ""))}: ${first}` : cap(first);
  return `${lead}${ev ? `; ${ev}` : ""}.`;
}
function because2(w, T, told3, brief = false) {
  const h = local(T, w.tz).h, nights = h >= 18 || h < 6 ? "nights" : "days", ev = [];
  for (const f of told3) {
    const st = STATE[f.group] || ["on", "off"], d = f.usual || (f.why === "night" ? daysLike(w, f.u, T) : null);
    if (f.why === "cold") ev.push({ f, text: chill(f) });
    else if (f.why === "power") ev.push({ f, text: gone(f, T, w) });
    else if (f.why === "long") ev.push({ f, text: `usually ${st[0]} for under ${span(f.run)}${f.seen >= 1200 ? `, and nobody seen there for ${span(f.seen)}` : ""}` });
    else if (f.why === "rare" && d || f.why === "night" && d?.days >= 3) {
      const as = d.on * 2 <= d.days;
      ev.push({ f, word: as ? st[1] : st[0], k: as ? d.days - d.on : d.on, n: d.days, of: outOf(d) });
    }
  }
  if (!ev.length) return "";
  const most = (e) => e.n && e.k >= 0.7 * e.n;
  if (brief && ev.every(most)) return `${told3.length > ev.length ? `${cap((ev[0].f.u.label || ev[0].f.u.name).replace(/^the /, ""))}: usually` : "Usually"} ${[...new Set(ev.map((e) => e.word))].join(" and ")} at this hour.`;
  const [a, b] = ev, on = (e) => `${e.k} of ${e.of} ${nights}`;
  if (told3.length === 2 && ev.length === 2 && a.n && a.n === b.n) {
    if (a.k === b.k) return `${cap(a.word === b.word ? a.word : `${a.word} and ${b.word}`)} at this hour on ${on(a)}.`;
    return `At this hour ${a.word} on ${a.k} and ${b.word} on ${on(b)}.`;
  }
  const line = a.n ? `${a.word} at this hour on ${on(a)}` : a.text;
  return `${told3.length > 1 ? `${cap((a.f.u.label || a.f.u.name).replace(/^the /, ""))}: ${line}` : cap(line)}.`;
}
function button(fix) {
  if (!fix.length) return null;
  let label2;
  const water = fix.find((f) => f.fix[0] === "shut");
  if (water) return { label: "Shut off the water", count: 1, does: "Closes the main water valve.", calls: [{ how: "shut", key: water.u.key, entity: water.fix[1], ask: false, name: "the water" }] };
  if (fix.length === 1) {
    const f = fix[0];
    label2 = `${VERB2[f.fix[0]]} ${f.group === "tv" ? "the TV" : f.group === "speaker" ? "the music" : f.u.label || f.u.name}`;
  } else label2 = cap([...new Set(fix.map((f) => SHORT[f.group] || "put right"))].join(", "));
  const once = fix.filter((f, i) => fix.findIndex((g2) => g2.fix[1] === f.fix[1]) === i);
  return { label: label2, count: once.length, calls: once.map((f) => ({ how: f.fix[0], key: f.u.key, entity: f.fix[1], ask: f.fix[0] === "lock" || f.fix[0] === "close", name: f.u.label || f.u.name })) };
}
function checked(w, T, x, going, past2, live) {
  const grace = w.dark() ? 0 : void 0;
  const at2 = (pred) => w.units.filter(pred).map((u) => {
    const a = w.active(u, T), s = a.on !== null ? w.silence(u, T, grace) : 0;
    return { u, a: s ? { ...a, on: null, since: T - s } : a };
  });
  const stuck = new Set(x.facts.filter((f) => f.how).map((f) => f.u.key));
  const usualOpen = /* @__PURE__ */ new Set([...x.passing, ...x.facts.filter((f) => f.tier === "going" && (f.group === "unlocked" || f.group === "open")).map((f) => f.u.key)]);
  const tell2 = (list3, fine, one2, many2) => {
    if (!list3.length) return null;
    const blind2 = list3.filter((i) => i.a.on === null && i.a.since !== null && !i.u.quiet), on = list3.filter((i) => i.a.on === true), seen2 = list3.filter((i) => i.a.on !== null);
    if (!seen2.length && !blind2.length) return null;
    const n2 = seen2.length - on.length, bits = [], bare5 = (i) => (i.u.label || i.u.name).replace(/^the /, "");
    const odd = on.some((i) => !usualOpen.has(i.u.key)), mark = (t) => odd ? { t, no: true } : t;
    if (seen2.length > 1 || seen2.length && !on.length) bits.push([on.length ? mark(`${n2} of ${seen2.length} ${seen2.length === 1 ? one2 : many2} ${fine}`) : seen2.length === 1 ? `${fine === "quiet" ? `${(DANGER[seen2[0].u.cls] || "").toLowerCase()} alarm`.trim() : bare5(seen2[0])} ${fine}` : `${seen2.length} ${many2} ${fine}`]);
    if (on.length && seen2.length === 1) bits.push([mark(`${words3(on.slice(0, 3).map(bare5))} ${fine === "dry" ? "wet" : fine === "locked" ? on.some((i) => stuck.has(i.u.key)) ? "not locked" : "unlocked" : fine === "quiet" ? "sounding" : "open"}`)]);
    if (blind2.length) bits.push([...and(blind2.slice(0, 3).map((i) => [{ t: bare5(i), k: i.u.key }])), " not answering"].map((p) => typeof p === "string" ? { t: p, no: true } : { ...p, no: true }));
    const parts2 = joined2(bits, ", ");
    return { ok: !on.length && !blind2.length, blind: blind2.length > 0, on: on.length, parts: parts2, text: text(parts2), all: seen2.length > 0 && !on.length && !blind2.length };
  };
  const shut = at2((u) => u.kind === "door"), wins = shut.filter((i) => i.u.cls === "window").length;
  const [one, many] = !wins ? ["door", "doors"] : wins === shut.length ? ["window", "windows"] : ["door or window", "doors and windows"];
  const locks = tell2(at2((u) => u.kind === "lock"), "locked", "door", "doors"), doors = tell2(shut, "closed", one, many);
  const leaks = tell2(at2((u) => u.kind === "bad" && u.cls === "moisture"), "dry", "leak sensor", "leak sensors");
  const smoke = tell2(at2((u) => u.kind === "bad" && ALARM.has(u.cls) && u.cls !== "moisture"), "quiet", "alarm", "alarms");
  const rows = [], join = (...p) => {
    const parts2 = joined2(p.filter(Boolean).map((r) => r.parts), " \xB7 ");
    return { parts: parts2, text: text(parts2) };
  };
  const loose = x.facts.filter((f) => f.tier === "loose");
  if (locks || doors) rows.push({ name: "Secure", ok: [locks, doors].every((r) => !r || r.ok || !r.blind && at2((u) => u.kind === "lock" || u.kind === "door").filter((i) => i.a.on).every((i) => usualOpen.has(i.u.key))), blind: !!(locks?.blind || doors?.blind), ...join(locks, doors) });
  if (leaks || smoke) rows.push({ name: "Safe", ok: [leaks, smoke].every((r) => !r || r.ok), blind: !!(leaks?.blind || smoke?.blind), ...join(leaks, smoke) });
  const warm = w.units.filter((u) => u.kind === "climate").map((u) => ({ ...w.climateAt(u, T), key: u.key })).filter((r) => known(r.current) && Number.isFinite(+r.current)).sort((a, b) => a.current - b.current);
  const work = going.find((g2) => g2.group === "heating" || g2.group === "cooling"), own = work && warm.find((r) => r.key === work.u.key), heat = own || warm[warm.length - 1 >> 1];
  if (heat) rows.push({ name: "Inside", ok: !loose.some((f) => f.group === "cold"), key: heat.key, text: `${w.deg(heat.current)}\xB0${own ? ` and ${work.group === "heating" ? "warming" : "cooling"} to ${work.target}\xB0` : ""}` });
  const set = x.aside.filter((f) => f.tier !== "alarm").map((f) => ({ key: f.u.key, text: `${(f.u.label || f.u.name).replace(/^the /, "")} ${f.aside === "hush" ? "snoozed" : "always snoozed at this hour"}` }));
  const days = Math.floor((w.now - w.since) / 86400 + 0.05), learning = days < ENOUGH;
  rows.push({ name: "In order", ok: !loose.length, text: loose.length ? `${loose.length} ${loose.length === 1 ? "thing" : "things"} out of the ordinary` : !past2 ? "nothing left open or on that should not be" : learning ? `nothing left open or on that should not be; what is usual here is still being learned (${Math.max(0, days)} of ${ENOUGH} days)` : [...x.lit, ...going.filter((f) => f.group === "tv" || f.group === "speaker").map((f) => f.u)].some((u) => rare(daysLike(w, u, T))) ? "nothing that needs you" : "nothing on that is usually off", more: set });
  const watch = at2((u) => u.kind === "lock" || u.kind === "door" || u.kind === "bad" && ALARM.has(u.cls)).filter((i) => i.a.on !== null || i.a.since !== null && !i.u.quiet), blind = watch.filter((i) => i.a.on === null);
  const sort = (i) => i.u.kind === "bad" ? "safety" : i.u.cls === "window" ? "window" : "door", sorts = ["door", "window", "safety"].filter((k) => watch.some((i) => sort(i) === k));
  const n = watch.length, kinds2 = `${words3(sorts)} ${n === 1 ? "sensor" : "sensors"}`;
  if (n) rows.push({ name: "Seen", ok: !blind.length, blind: blind.length > 0, text: blind.length ? `${n - blind.length} of ${n} ${kinds2} connected` : n === 1 ? `the one ${kinds2} is connected` : `${n === 2 ? "both" : `all ${n}`} ${kinds2} connected` });
  const mute = live ? alone(w.quiets, T) : [], few = mute.length > 4 ? mute.slice(0, 3) : mute;
  if (mute.length) rows.push({ name: "Silent", ok: false, blind: true, parts: ["Not answering: ", ...and([...few.map((i) => [{ t: i.name, k: i.key, no: true }]), ...mute.length > few.length ? [[{ t: `${mute.length - few.length} more`, k: "silent", no: true }]] : []])], text: `not answering: ${words3(mute.map((i) => i.name))}` });
  const sum = [];
  if (x.lit.length) sum.push(`${x.lit.length} ${x.lit.length === 1 ? "room" : "rooms"} lit`);
  for (const c of clauses(w, going.filter((f) => ["tv", "speaker", "heating", "cooling", "cleaning", "returning"].includes(f.group)), false)) sum.push(text(c.parts).replace(/^the house is (warming|cooling) to .*$/, (m, v) => `the ${v === "warming" ? "heating" : "cooling"} on`).replace(/ is(?: still)? (on|playing)/, " $1").replace(/ are (on|playing)/, " $1"));
  const all = [...x.lit, ...going.filter((f) => f.group === "tv" || f.group === "speaker").map((f) => f.u)].every((u) => common(daysLike(w, u, T)));
  const usual2 = sum.length ? `${cap(sum.join(", "))}${loose.length || !all ? "." : ": as usual at this hour."}` : "";
  const proof = [locks?.all && "Locked", doors?.all && "Closed", leaks?.all && "Dry", smoke?.all && "No smoke"].filter(Boolean);
  return { rows, usual: usual2, proof, blind, heat: heat && { ...heat, to: own ? work.target : void 0 }, none: !w.units.some((u) => u.kind !== "person" && w.active(u, T).on !== null) };
}
function people(w, T, x, h12) {
  const n = x.people.length, is = (l) => l.length === 1 ? "is" : "are";
  const home = x.home.map((u) => u.name), out = x.out.map((u) => u.name), unsure = x.unsure.map((u) => u.name);
  if (!n) return "";
  if (!out.length && !unsure.length) return n > 1 ? "Everyone\u2019s home." : `${home[0]} is home.`;
  if (x.away) {
    const ago2 = T - x.sinceAway, days = Math.round((midnight(T, w.tz) - midnight(x.sinceAway, w.tz)) / 86400);
    if (x.awayOpen) return ago2 >= 86400 ? `Nobody\u2019s been home for more than ${span(Math.floor(ago2 / 86400) * 86400)}.` : "Nobody\u2019s home.";
    if (days >= 7) return `Nobody\u2019s been home for ${span(Math.floor(ago2 / 86400) * 86400)}.`;
    return `Nobody\u2019s been home since ${days <= 0 ? clock(x.sinceAway, w.tz, { h12, ampm: false }) : since(x.sinceAway, T, w.tz, { h12 })}.`;
  }
  if (!home.length && !out.length) return "Who is home cannot be told.";
  const told3 = [home.length && `${words3(home)} ${is(home)} home`, out.length && `${words3(out)} ${is(out)} out`].filter(Boolean).join(", ");
  return `${told3}${unsure.length ? `; where ${words3(unsure)} ${is(unsure)} cannot be told` : ""}.`;
}
function whereabouts(w, T, x, h12) {
  const n = x.people.length, home = x.home.map((u) => u.name), out = x.out.map((u) => u.name);
  if (!n || x.unsure.length) return "";
  if (!out.length) return n > 1 ? "Everyone home" : `${home[0]} home`;
  if (x.away) {
    const days = Math.round((midnight(T, w.tz) - midnight(x.sinceAway, w.tz)) / 86400);
    return x.awayOpen ? "Nobody home" : days <= 0 ? `Out since ${clock(x.sinceAway, w.tz, { h12, ampm: false })}` : days === 1 ? "Out since yesterday" : days < 7 ? `Out since ${local(x.sinceAway, w.tz).weekday}` : `Out for ${days} days`;
  }
  return out.length === 1 ? `${out[0]} out` : home.length === 1 ? `${home[0]} home` : `${home.length} of ${n} home`;
}
var inPast = (parts2) => parts2.map((p) => typeof p === "string" ? was(p) : / is \d+ % done$/.test(p.t) ? { ...p, t: was(p.t) } : p);
var WAS = { is: "was", are: "were", has: "had", have: "had", seems: "seemed", answers: "answered" };
var was = (s) => s.replace(/\b([Nn]obody|[Ee]veryone)’s been\b/g, "$1 had been").replace(/\b([Nn]obody|[Ee]veryone|[Ii]t)’s\b/g, "$1 was").replace(/(?<!may )\b(?:is|are|has|have|seems|answers)\b/g, (v) => WAS[v]);
function say(w, T, { live = false, teach, upkeep: upkeep2 = [], alone: alone2 = false, inside: inside2 = false, doubt = "", past: past2 = true, warm = true } = {}) {
  const single = w.units.filter((u) => u.kind === "climate" && !u.quiet).length === 1;
  const x = facts(w, T, { live, teach }), tier = (t) => x.facts.filter((f) => f.tier === t);
  const alarm = tier("alarm").sort(worst), loose = tier("loose"), going = tier("going"), small = tier("small");
  const h12 = w.opts.h24 !== true;
  const who = people(w, T, x, h12);
  for (const f of going) if (f.group === "cleaning" || f.group === "heating" || f.group === "cooling") f.progress = w.progress(f.u, T);
  for (const f of x.facts) if (f.held !== void 0) f.when = whenAt(f.held, T, w.tz, { h12 });
  const mute = (a) => a.held === void 0 ? "" : `The sensor has not answered ${silentFor(a.held, T, w.tz, { h12 })}.`;
  const silent = small.filter((f) => f.group === "silent");
  const parcel2 = w.opts.package?.entity ? w.stateAt(w.opts.package.entity, T) : null, pack = parcel2?.[0] === "on" ? { ...w.opts.package, since: parcel2[1] } : null;
  const look2 = checked(w, T, x, going, past2, live);
  let tone, hero, why = "", evidence = "", odd = "";
  const where = (a) => a.u.place && a.u.label === a.u.place ? ` in ${a.u.place}` : ` at ${a.u.label || a.u.name}`;
  const quieted = x.aside.filter((f) => f.tier === "alarm").sort(worst);
  const danger = (a, i) => `${i ? (DANGER[a.group] || "danger").toLowerCase() : DANGER[a.group] || "Danger"}${where(a)}`;
  const named2 = heads(alarm.length ? alarm : quieted);
  if (alarm.length) {
    tone = "alarm";
    const rest = alarm.length - named2.length;
    hero = [named2.map(danger).join(rest ? ", " : ", and "), rest ? `, and ${rest} more.` : "."];
  } else if (quieted.length) {
    tone = "note";
    const a = quieted[0], rest = quieted.length - named2.length;
    hero = [`${named2.map(danger).join(" and ")}, `, { t: "silenced", k: a.u.key, m: true }, rest ? `, and ${rest} more.` : "."];
    why = a.until ? `Silenced until ${clock(a.until, w.tz, { h12 })}. ${mute(a) || "The sensor still reports it."}` : `Marked as handled. ${mute(a) || "This stays here until the sensor is clear again."}`;
  } else if (loose.length) {
    tone = "note";
    const cl = clauses(w, loose, true), shown = cl.slice(0, 2), more = cl.slice(2).reduce((s, c) => s + c.facts.length, 0);
    const end = [...more ? [", and ", { t: `${more} more`, k: "group:more", m: true }] : [], x.away && inside2 ? ", and someone is inside." : x.away && !alone2 ? ", and nobody\u2019s home." : "."];
    hero = capParts([...and(shown.map((c) => c.parts), ", and "), ...end]);
    const named3 = shown.flatMap((c) => c.facts);
    evidence = because2(w, T, named3);
    odd = because2(w, T, named3, true);
    why = lasting(named3) || odd;
  } else {
    tone = "calm";
    hero = [look2.none ? w.units.some((u) => u.kind !== "person") ? "Nothing here answers." : "Nothing to watch here yet." : look2.blind.length || doubt ? "All seems well." : "All is well."];
  }
  const body = [], on = clauses(w, going.filter((f) => f.group !== "heating" && f.group !== "cooling"), false).slice(0, 3);
  const busy = on.length ? [...capParts(and(on.map((c) => c.parts), ", and ")), "."] : [];
  if (alarm.length) {
    const a = alarm[0];
    body.push(`${cap(a.open ? "some time ago" : a.atLeast ? `more than ${span(a.lasted)} ago` : ago(a.lasted))}.`);
    if (mute(a)) body.push(` ${mute(a)}`);
    if (loose.length) body.push(" Also, ", ...and(clauses(w, loose, false).slice(0, 2).map((c) => c.parts), ", and "), ".");
  } else {
    if (x.unsure.length && who) body.push(who);
    if (quieted.length && loose.length) body.push(body.length ? " " : "", "Also, ", ...and(clauses(w, loose, false).slice(0, 2).map((c) => c.parts), ", and "), ".");
    const run2 = clauses(w, warm || !single ? going : going.filter((f) => f.group !== "heating" && f.group !== "cooling"), false).slice(0, 3);
    if (alone2) body.push(...busy);
    else if (run2.length) body.push(body.length ? " " : "", ...capParts(and(run2.map((c) => c.parts), ", and ")), ".");
    if (pack && !alone2) body.push(body.length ? " " : "", "A ", { t: "package", k: "package" }, ` has been ${pack.where || "at the door"} since ${since(pack.since, T, w.tz, { h12, ampm: false })}.`);
    if (tone === "calm" && !look2.none && !alone2) {
      const bits = [], n = x.lit.length, at2 = [...new Set(x.lit.map((u) => u.place).filter(Boolean))];
      if (n) bits.push(n < 3 && at2.length === n ? ["lights are on in ", ...and(x.lit.map(room))] : ["lights are on in ", { t: x.lit.every((u) => u.kind === "lights") ? `${n} ${n === 1 ? "room" : "rooms"}` : `${n} ${n === 1 ? "place" : "places"}`, k: "lit" }]);
      if (warm && look2.heat && !going.some((f) => f.group === "heating" || f.group === "cooling")) bits.push([bits.length ? "it\u2019s " : "It\u2019s ", { t: `${w.deg(look2.heat.current)}\xB0`, k: look2.heat.key }, " inside"]);
      if (bits.length) body.push(body.length ? " " : "", ...capParts(and(bits, ", and ")), ".");
    }
    for (const f of silent.slice(0, 2)) body.push(body.length ? " " : "", ...capParts(unheard(f, silentFor(f.since, T, w.tz, { h12 }))));
    if (silent.length > 2) body.push(` So have ${silent.length - 2} more.`);
  }
  const fix = alarm.length ? named2.filter((f) => f.fix) : [...named2.filter((f) => f.fix), ...loose.filter((f) => f.fix)];
  const go = button(fix), does0 = go?.does || ((alarm.length ? alarm : quieted).some((f) => f.shut) ? "The main water valve is closed." : "");
  let does = does0;
  const unfixable = loose.filter((f) => !f.fix);
  if (tone === "note" && unfixable.length && unfixable.length < loose.length && !go?.does) does = `${cap(words3(unfixable.slice(0, 2).map((f) => f.u.label || f.u.name)))} ${unfixable.length === 1 ? "needs" : "need"} a hand.`;
  const later = [...small.filter((f) => f.group === "look").map((f) => [`${f.u.name.toLowerCase()} needs a look`]), ...upkeep2.map((i) => [{ t: i.name, k: i.entity }, ` ${i.what}${i.since ? ` since ${since(i.since, T, w.tz, { h12 })}` : ""}`])];
  const wait = [...joined2(later.slice(0, 3), " \xB7 "), ...later.length > 3 ? [` \xB7 ${later.length - 3} more`] : []];
  return {
    t: T,
    because: evidence,
    odd: odd || why,
    tone,
    blind: look2.blind.length > 0 || !!doubt,
    hero,
    why,
    body,
    busy,
    go,
    does,
    package: pack,
    who: whereabouts(w, T, x, h12),
    people: who,
    look: look2,
    proof: tone === "calm" && doubt !== "starting" ? look2.proof : [],
    unseen: tone === "calm" ? upkeep2.filter((i) => i.kind === "camera").map((i) => i.text) : [],
    checked: look2.rows,
    facts: x.facts,
    lit: x.lit,
    guarded: x.guarded,
    usual: look2.usual,
    later: text(wait),
    wait,
    upkeep: upkeep2,
    silent: live ? w.quiets?.things || [] : [],
    loose: loose.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, group: f.group, why: f.why, since: f.since, lasted: f.lasted, atLeast: !!f.atLeast, held: f.held, fix: f.fix, reason: reason(w, T, f, false, inside2), usual: f.usual || daysLike(w, f.u, T) })),
    alarm: alarm.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, group: f.group, since: f.since, held: f.held })),
    aside: x.aside.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, how: f.aside, alarm: f.tier === "alarm", group: f.group, until: f.until || 0, since: f.since })),
    away: x.away,
    night: x.night,
    home: x.home.map((u) => u.key).join(","),
    key: `${tone}|${text(hero)}`
  };
}

// src/trip.js
var LEFT = 300;
var WORTH2 = 900;
var TOLD = 3600;
var LONGEST = 12 * 3600;
var GOING = 120;
var COMING = 300;
var SAME = 300;
var PARCEL = 600;
var STILL = 900;
var SETTLE2 = 300;
var AGAIN2 = 3600;
var ENTER = 600;
var LAG = 60;
var SEEN2 = 300;
var LED = 1800;
var BLIP = 60;
var ECHO = 300;
var FLAP = /(?:^| )(?:flap|(?:cat|dog|pet)s? door)(?: |$)/;
var INNER = /(?:^| )(?:bed ?room|bath ?room|toilet|wc|shower|nursery|pantry)(?: door)?$/;
var way = (u) => u.kind === "lock" || u.kind === "door" && u.cls !== "window" && !FLAP.test(u.label || u.name) && !(u.plain && INNER.test(norm(u.label || u.name)));
var EMPTY = 3 * 3600;
function away(w, now) {
  const people2 = w.units.filter((u) => u.kind === "person");
  if (!people2.length) return null;
  const read2 = w.since < w.now;
  const of2 = (b, out) => {
    const last3 = people2.map((u) => w.active(u, b.from)).reduce((x, y) => y.since > x.since ? y : x), open = b.from <= w.start + 1 || last3.open;
    const to = out ? now : b.to, from = open && read2 ? Math.min(to, Math.max(b.from, w.start, w.since)) : b.from;
    return { from, to, out, open, least: open && read2, far: open && read2 && from <= w.start + 1 };
  };
  return { people: people2, bands: homeBand(w, w.start, now), of: of2 };
}
function trip(w, now, tells = () => true) {
  const all = away(w, now), bands = all?.bands || [], last3 = bands[bands.length - 1];
  if (!last3) return null;
  const { people: people2, of: of2 } = all;
  if (last3.out && now - last3.from >= LEFT) return of2(last3, true);
  if (!last3.out && !people2.some((u) => w.active(u, now).on === true)) return null;
  for (let i = bands.length - (last3.out ? 3 : 2); i >= 0 && now - bands[i].to < LONGEST; i -= 2) {
    if (bands[i].to - bands[i].from < WORTH2) continue;
    const was2 = of2(bands[i], false);
    if (now - was2.to < (was2.far ? LONGEST : Math.min(LONGEST, Math.max(TOLD, (was2.to - was2.from) / 24))) && tells(was2)) return was2;
  }
  return null;
}
function tales(w, now) {
  const out = [];
  trip(w, now, (t) => {
    out.push(t);
    return false;
  });
  return out;
}
function trips(w, from, now) {
  const all = away(w, now), l = all?.bands || [];
  return l.filter((b, i) => b.out && b.to > from && (i < l.length - 1 || now - b.from >= LEFT)).map((b) => all.of(b, b === l[l.length - 1]));
}
var NOBODY = /^(?:no ?(?:one|body)|nothing|no person|empty)\b/i;
var list2 = (v) => Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
var str = (v) => typeof v === "string" ? v.trim() : "";
var DELIVERED = /^(?!.*\b(?:with|pick\w*|tak\w*|carry\w*|hold\w*)\b).*(?:\b(?:leaving|leaves|left|drop\w*|plac\w*|put\w*|sets|setting|deliver\w*)\b.*\b(?:packages?|parcels?|box(?:es)?|envelopes?)\b|\b(?:package|parcel|box|envelope) (?:left|delivered|dropped)\b)/i;
var brought = (kind, words5) => (kind === "seen" || kind === "ring") && DELIVERED.test(words5 || "") ? "package" : kind;
function noted(entries, wrong = false) {
  const out = [];
  for (const e of list2(entries)) {
    if (!e || typeof e !== "object" || !Number.isFinite(e.t)) continue;
    const k = list2(e.k), kind = k.includes("package") ? "package" : k.includes("ring") ? "ring" : k.includes("person") ? "seen" : k.includes("open") || k.includes("unlock") ? "door" : null;
    if (!kind) continue;
    const c = str(e.c), no = NOBODY.test(c), file = (n) => /^[\w.,-]+$/.test(str(n)), pics = [], which = { cam: str(e.s), file: file(e.d) && file(e.b) ? `${e.d}/${e.b}` : "" };
    if (no && kind === "seen") {
      if (wrong) out.push({ t: e.t, kind, no, ...which });
      continue;
    }
    if (str(e.picture)) pics.push(str(e.picture));
    if (file(e.look)) pics.push(`/media/local/bestnest/.looks/${e.look}.webp`);
    if (file(e.d) && file(e.b)) pics.push(...e.m ? [`/media/local/bestnest/${e.d}/${e.b}.webp`] : [], `/media/local/bestnest/${e.d}/${e.b}.jpg`);
    const say2 = no ? "" : c || str(e.package);
    const path2 = str(e.path) || (str(e.s) && "look" in e ? `/best-nest?camera=${encodeURIComponent(e.s)}${file(e.d) && file(e.b) ? `&day=${e.d}&event=${encodeURIComponent(e.b)}` : ""}` : "");
    out.push({ t: e.t, kind: brought(kind, say2), place: str(e.n), words: say2, pics, path: path2, entity: str(e.entity_id), ...Number.isFinite(e.after) && e.after < e.t ? { after: e.after } : {}, ...which });
  }
  return out;
}
var at = (place2) => `${/(?:stairs|stairway|staircase|landing|bridge)$/.test(place2) ? "on" : "in"} ${place2}`;
var stretches = (l, cut2 = 0) => l.slice().sort((a, b) => a.t - b.t).reduce((out, h) => {
  const last3 = out[out.length - 1];
  if (last3 && h.t - last3.end < STILL && !(last3.t <= cut2 && h.t > cut2)) {
    last3.end = Math.max(last3.end, h.end);
    if (!last3.places.includes(h.place)) last3.places.push(h.place);
  } else out.push({ t: h.t, end: h.end, places: [h.place] });
  return out;
}, []);
function comings(doors, hits, till) {
  const out = [], end = (h) => h.on ? till : Math.min(till, h.end);
  let cur = null, i = 0;
  const grow = () => {
    for (; i < hits.length && hits[i].t - cur.end < STILL; i++) {
      cur.hits.push(hits[i]);
      cur.end = Math.max(cur.end, end(hits[i]));
    }
  };
  for (const d of doors) {
    if (cur && d.t - cur.end < STILL) {
      cur.doors.push(d);
      cur.end = Math.max(cur.end, d.t);
      grow();
      continue;
    }
    while (i < hits.length && hits[i].t < d.t - LAG) i++;
    let j = i;
    while (j < hits.length && hits[j].t < d.t) j++;
    if (j === hits.length || hits[j].t - d.t > ENTER) continue;
    out.push(cur = { t: d.t, end: d.t, doors: [d], hits: [] });
    grow();
  }
  return out;
}
var and2 = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
function movement(w, tr) {
  const from = tr.from + SETTLE2, to = tr.out ? tr.to : tr.to - COMING, robots = w.units.filter((u) => u.kind === "vacuum").map((u) => w.line(u));
  const robot = (t) => robots.some((l) => l.some(([a, on], i) => {
    const n = l[i + 1];
    return on && t >= a - 60 && t < (!n ? Infinity : n[1] === null ? n[0] + GRACE : n[0]) + SETTLE2;
  }));
  const hits = (l, spans) => {
    const out = [];
    let k = 0;
    l.forEach(([t, s], i) => {
      if (s !== "on" || !i || l[i - 1][1] !== "off") return;
      while (k < spans.length && spans[k][1] < t) k++;
      if (k < spans.length && t >= spans[k][0] && !robot(t)) out.push({ t, end: l[i + 1]?.[0] ?? t, k, on: i + 1 === l.length });
    });
    return out;
  };
  const today2 = midnight(Math.floor(to), w.tz), empty = homeBand(w, w.start, to).filter((s) => s.out).map((s) => [s.from + SETTLE2, s.to >= to ? to : s.to - COMING]);
  const rooms = /* @__PURE__ */ new Map(), tell2 = [], usual2 = [], often = [], ask = [];
  for (const [e, place2] of w.inside || []) rooms.set(place2, [...rooms.get(place2) || [], e]);
  const opened = () => w.units.filter(way).flatMap((u) => w.line(u).filter(([t, on], i, l) => on && i && l[i - 1][1] === false && empty.some(([a, b]) => t >= a && t <= b)).map(([t]) => ({ t }))).sort((a, b) => a.t - b.t);
  const all = () => [...rooms.values()].flat().flatMap((e) => hits(w.series(e), empty)).sort((a, b) => a.t - b.t);
  let led = null;
  const own = (h) => !(led ||= comings(opened(), all(), to)).some((c) => h.t >= c.t - LAG && h.t <= Math.min(c.end, c.doors[c.doors.length - 1].t + LED));
  for (const [place2, ents] of rooms) {
    const lists = ents.map((e) => w.series(e)), mine3 = lists.flatMap((l) => hits(l, [[from, to]])).map((h) => ({ ...h, place: place2 }));
    if (!mine3.length) continue;
    ask.push(...ents);
    const since2 = Math.max(w.start, Math.min(...lists.map((l) => l[0]?.[0] ?? Infinity))), spans = [], days = [];
    for (let d = midnight(Math.floor(since2), w.tz), i = 0; d < today2 && i < 40; i++) {
      const next2 = nextDay(d, w.tz), parts2 = empty.map(([a, b]) => [Math.max(a, d, since2), Math.min(b, next2), days.length]).filter(([a, b]) => b > a);
      if (parts2.reduce((sum, [a, b]) => sum + b - a, 0) >= EMPTY) {
        spans.push(...parts2);
        days.push(false);
      }
      d = next2;
    }
    for (const h of lists.flatMap((l) => hits(l, spans)).filter(own)) days[spans[h.k][2]] = true;
    let on = 0;
    const pets = days.some((moved, i) => {
      if (moved) on++;
      return on >= 3 && on * 2 >= i + 1;
    }), n = days.length < 3 ? stretches(mine3).length : 0;
    if (pets) usual2.push(at(place2));
    else if (n > 3 && n > (to - from) / 10800) often.push(`${at(place2)} ${n} times`);
    else tell2.push(...mine3);
  }
  const notes = [usual2.length && `Movement ${and2(usual2)} is usual while nobody is home.`, often.length && `Movement ${and2(often)}: taken for a pet.`].filter(Boolean);
  return { hits: tell2.sort((a, b) => a.t - b.t), notes, ask };
}
function switches(w, tr) {
  const from = tr.from + SETTLE2, to = tr.out ? tr.to : tr.to - COMING, out = [];
  for (const u of w.units) {
    if (!SWITCHED.has(u.kind)) continue;
    const lit = u.kind === "lights" || u.kind === "light";
    w.line(u).forEach(([t, on], i, l) => {
      if (!i || on === null || l[i - 1][1] !== !on || t < from || t > to || !lit && !on) return;
      const end = on ? l[i + 1]?.[0] ?? null : null;
      if (on ? end !== null && end - t < BLIP : t - l[i - 1][0] < BLIP) return;
      out.push({ t, end, on, u, key: `${u.key}|${Math.round(t)}` });
    });
  }
  return out.sort((a, b) => a.t - b.t);
}
function judged(w, list3) {
  const out = /* @__PURE__ */ new Map();
  for (const c of list3) {
    let who = w.causes?.get(c.key);
    if (who === "own" && c.on && c.u.kind.startsWith("light")) {
      const before = list3.filter((x) => x.u === c.u && x.t < c.t).pop();
      if (before && !before.on && c.t - before.t <= ECHO && ["ha", "app", "echo"].includes(out.get(before.key))) who = "echo";
    }
    if (who) out.set(c.key, who);
  }
  return out;
}
function switched(w, tr) {
  const list3 = switches(w, tr), who = judged(w, list3), own = list3.filter((c) => who.get(c.key) === "own");
  const events = [], often = [];
  for (const u of new Set(own.map((c) => c.u))) {
    const mine3 = own.filter((c) => c.u === u), lit = u.kind.startsWith("light"), ons = mine3.filter((c) => c.on);
    const tell2 = mine3.filter((c) => c.on || !ons.some((o) => o.end !== null && Math.abs(o.end - c.t) < 2));
    const where = u.place || "", name = (u.label || u.name || "").replace(/^the /, "");
    const what = lit ? "lights" : u.kind === "tv" ? "tv" : "music";
    const place2 = lit ? u.kind === "lights" && where ? `in ${where}` : `the ${name}` : where ? `in ${where}` : `the ${name}`;
    if (tell2.length > 3 && new Set(tell2.map((c) => midnight(Math.floor(c.t), w.tz))).size >= 3) {
      often.push(lit ? u.kind === "lights" && where ? `the lights in ${where}` : `the ${name}` : what === "tv" ? where ? `the TV in ${where}` : `the ${name}` : where ? `music in ${where}` : `the ${name}`);
      continue;
    }
    for (const c of tell2) events.push({ t: c.t, end: c.end, kind: "switch", what, on: c.on, lone: u.kind === "light" || !lit && !where, place: place2, area: u.area || null, words: "", pics: [], path: "", unit: u.key });
  }
  events.sort((a, b) => a.t - b.t);
  const one = events.filter((e) => !(e.what === "music" && e.area && events.some((x) => x.what === "tv" && x.area === e.area && Math.abs(x.t - e.t) <= BLIP)));
  const many = often.length > 1 || /^the lights /.test(often[0] || "");
  const notes = often.length ? [`${cap(and2(often))} ${many ? "switch" : often[0].startsWith("music") ? "starts" : /^the TV /.test(often[0]) ? "comes on" : "switches"} by ${many ? "themselves" : "itself"} while nobody is home.`] : [];
  return { events: one, notes };
}
function dangers(w, from, to, cut2 = 0) {
  const out = [];
  for (const u of w.units) if (u.kind === "bad" && ALARM.has(u.cls)) {
    let last3 = null;
    w.line(u).filter((r) => r[1] !== null).filter((r, i, l) => !i || l[i - 1][1] !== r[1]).forEach(([t, on], i, l) => {
      if (!on || !i || t < from || t > to) return;
      const over = l[i + 1]?.[1] === false && l.at(-1)[1] === false;
      if (last3 && t - last3.end < AGAIN2 && !(last3.t <= cut2 && t > cut2)) {
        last3.end = l[i + 1]?.[0] ?? to;
        last3.over = over;
        return;
      }
      out.push(last3 = { t, end: l[i + 1]?.[0] ?? to, place: u.label === u.place ? `in ${u.place}` : `at ${u.label || u.name}`, cls: u.cls, over });
    });
  }
  return out;
}
function happened(w, tr, moved = movement(w, tr), own = switched(w, tr), cut2 = 0) {
  const from = tr.from + GOING, to = tr.out ? tr.to : tr.to - COMING, within = (t, end = to) => t >= from && t <= end;
  const all = noted(w.states[w.timeline]?.attributes?.entries), seen2 = w.timeline ? all : w.sightings || [], out = [];
  for (const e of seen2.filter((x) => x.kind !== "door" && within(x.t, x.kind === "ring" ? tr.to : to)).sort((a, b) => a.t - b.t)) {
    const last3 = out[out.length - 1];
    if (last3 && !e.after && e.t - last3.end < SAME && !(last3.end <= cut2 && e.t > cut2)) {
      last3.end = e.t;
      last3.pics.push(...e.pics || []);
      last3.of.push(e);
      if (e.kind === "package" || e.kind === "ring" && last3.kind !== "package") last3.kind = e.kind;
      if (!last3.words && e.words) {
        last3.words = e.words;
        last3.place = e.place;
        last3.path = e.path;
        last3.pics = [...e.pics || [], ...last3.pics];
      }
    } else out.push({ ...e, pics: [...e.pics || []], end: e.t, of: [e] });
  }
  const p = w.opts.package, came = p?.entity ? w.series(p.entity).filter(([t, s], i, l) => s === "on" && i > 0 && l[i - 1][1] === "off" && t >= from && t <= tr.to).map(([t]) => t) : [];
  for (const t of came) {
    const near = out.filter((e) => t - e.t <= PARCEL && e.t - t <= 120 && !(e.end <= cut2 && t > cut2)), by = near.filter((e) => e.kind === "package").pop() || near.pop();
    if (by) {
      by.kind = "package";
      by.end = Math.max(by.end, t);
      by.path ||= p.path;
      if (!by.pics.length && p.camera) by.pics.push(p.camera);
    } else out.push({ t, kind: "package", place: p.where || "", words: "", pics: p.camera ? [p.camera] : [], path: p.path });
  }
  if (came.length) out.sort((a, b) => a.t - b.t);
  else if (tr.open && p?.entity) {
    const [state, since2] = w.stateAt(p.entity, tr.from + 1);
    if (state === "on" && w.stateAt(p.entity, tr.to)[1] === since2) out.push({ t: tr.from, kind: "package", old: true, place: p.where || "", words: "", pics: p.camera ? [p.camera] : [], path: p.path });
  }
  const doors = [];
  for (const u of w.units) {
    if (u.kind !== "lock" && u.kind !== "door") continue;
    w.line(u).forEach(([t, on], i, l) => {
      if (!on || !i || l[i - 1][1] !== false || !within(t)) return;
      const name = u.label || u.name, shot = all.find((e) => e.kind === "door" && u.ents.includes(e.entity) && Math.abs(e.t - t) < 60);
      const twin = doors.find((d) => d.place === name && Math.abs(d.t - t) < PARCEL && !(d.t <= cut2 && t > cut2));
      if (twin) {
        twin.t = Math.min(twin.t, t);
        twin.way ||= way(u);
        if (u.kind === "door") twin.how = "opened";
        if (shot) {
          twin.pics = [...twin.pics, ...shot.pics];
          twin.path ||= shot.path;
          twin.of.push(shot);
        }
        return;
      }
      doors.push({ t, kind: "door", place: name, words: "", how: u.kind === "door" ? "opened" : "unlocked", way: way(u), pics: shot?.pics || [], path: shot?.path || "", of: shot ? [shot] : [] });
    });
  }
  doors.sort((a, b) => a.t - b.t);
  const part = /* @__PURE__ */ new Set(), entries = [];
  for (const c of comings(doors.filter((d) => d.t >= tr.from + SETTLE2 && d.way), moved.hits, to)) {
    const lasts = to - c.end < STILL;
    if (!tr.out && lasts && to - c.t < STILL) continue;
    const by = (e, a) => e.end >= a - SEEN2 && e.t <= a + SEEN2, later = (e) => w.indoors(e.place) && e.t > c.t && e.t <= (lasts ? to : c.end + SEEN2) || c.doors.slice(1).some((d) => by(e, d.t)) || !lasts && e.end >= c.end && e.t <= c.end + SEEN2;
    const who = out.filter((e) => !part.has(e) && (e.kind === "seen" || e.kind === "ring") && (e.end >= c.t - SEEN2 && e.t <= c.t + LAG || e.kind === "seen" && later(e)));
    const lead = who.find((e) => e.words) || who[0], shown = [...lead ? [lead] : [], ...who.filter((e) => e !== lead), ...c.doors];
    for (const x of [...who, ...c.doors, ...c.hits]) part.add(x);
    entries.push({ t: c.t, end: c.end, kind: "entry", going: tr.out && lasts, place: c.doors[0].place, words: lead?.words || "", pics: shown.flatMap((x) => x.pics), path: shown.find((x) => x.path)?.path || "", of: shown.flatMap((x) => x.of || []) });
  }
  const rest = (l) => l.filter((x) => !part.has(x));
  const stir = stretches(rest(moved.hits), cut2).map((m) => ({ ...m, kind: "motion", place: m.places.length > 1 ? `in ${m.places.length} rooms` : at(m.places[0]), words: "", pics: [], path: "" }));
  const bad = dangers(w, tr.from, tr.to, cut2).map((d) => ({ ...d, kind: "danger", words: "", pics: [], path: "" }));
  const blind = (w.gaps || []).filter((g2) => g2.to > tr.from && g2.from < tr.to).map((g2) => ({ t: Math.max(g2.from, tr.from), end: Math.min(g2.to, tr.to), more: !!g2.more, kind: "offline", place: "", words: "", pics: [], path: "" }));
  const lit = own.events.filter((e) => !entries.some((c) => e.t >= c.t - LAG && e.t <= c.end + LED));
  return [...rest(out), ...rest(doors), ...entries, ...stir, ...lit, ...bad, ...blind].sort((a, b) => a.t - b.t).map((e) => ({ ...e, key: `${e.kind}:${Math.round(e.t)}${["switch", "danger", "door"].includes(e.kind) ? `:${e.unit || e.place}` : ""}` }));
}
var bare = (n) => cap(String(n).replace(/^(?:the|at the|at) /, ""));
var LONG = 48;
var SAYS = { package: /\b(?:packages?|parcels?|box(?:es)?|envelopes?|deliver\w*)\b/i, ring: /\b(?:ring(?:s|ing)?|rang|(?:door ?)?bell)\b/i };
var headline = (e) => e.words && e.words.length <= LONG && (e.kind === "seen" || SAYS[e.kind]?.test(e.words)) ? cap(e.words.replace(/[.\s]+$/, "")) : "";
var ON = /(?:drive ?way|porch|patio|deck|terrace|balcony|lawn|street|side ?walk|steps|stoop)$/;
var IN = /(?:yard|garden|garage|car ?port|court|shed|alley)$/;
var person = (e) => {
  const p = norm(e.place).replace(/^the /, "");
  return p ? `Person ${ON.test(p) ? "on" : IN.test(p) ? "in" : "at"} ${the(p)}` : "Someone was seen";
};
var hour2 = (t, tz, o) => `${o?.now && dayOf(t, tz, o.now) ? `${dayOf(t, tz, o.now)} ` : ""}${clock(t, tz, { ...o, ampm: !!o?.full || !!(o?.now && dayOf(t, tz, o.now)) })}`;
var stay = (e) => !e.going && e.end - e.t >= 60 ? span(e.end - e.t) : "";
var turned = (e, brief = false) => {
  const over = e.on && e.end !== null && e.end - e.t >= 60, run2 = over && !brief ? ` for ${span(e.end - e.t)}` : "";
  if (e.lone) return `${cap(e.place)} ${!e.on ? "went off" : over ? `was on${run2}` : "came on"}`;
  if (e.what === "music") return `Music ${over ? "played" : "started"} ${e.place}${run2}`;
  return `${e.what === "tv" ? "The TV" : "Lights"} ${!e.on ? "went off" : over ? `${e.what === "tv" ? "was" : "were"} on` : "came on"} ${e.place}${run2}`;
};
var words4 = (e, tz, o) => e.kind === "entry" ? e.going ? `Someone is inside, since ${hour2(e.t, tz, o)}` : `Someone came in${stay(e) && ` for ${stay(e)}`}` : headline(e) ? headline(e) : e.kind === "ring" ? "Someone rang" : e.kind === "package" ? e.old ? `A package ${e.place || "at the door"}` : "A package came" : e.kind === "door" ? `${bare(e.place)} ${e.how}` : e.kind === "motion" ? `Motion ${e.place}` : e.kind === "switch" ? turned(e) : e.kind === "danger" ? `${DANGER[e.cls]} ${e.place}${e.over ? `, now ${e.cls === "moisture" ? "dry" : "clear"}` : ""}` : e.kind === "offline" ? `The house was offline for ${e.more ? "more than " : ""}${span(e.end - e.t)}` : person(e);
function told(events, sure = true, tz, o) {
  if (!events.length) return sure ? "All quiet." : "All seems quiet.";
  const one = events.length === 1 ? events[0] : events.find((e) => e.going);
  if (one) return `${words4(one, tz, o)}${one.kind === "switch" && one.on && one.end !== null && one.end - one.t >= 60 ? `, until ${hour2(one.end, tz, o)}` : ""}.`;
  const bits = kinds(events, o), say2 = (l) => cap(l.map((b) => b.text).join(", "));
  if (bits.length <= 3) return `${say2(bits)}.`;
  const first = foremost(bits);
  return `${say2(first)}, ${events.length - first[0].n - first[1].n} more.`;
}
var foremost = (bits) => [...bits].sort((a, b) => a.rank - b.rank).slice(0, 2);
function kinds(events, o) {
  const of2 = (...k) => events.filter((e) => k.includes(e.kind)), bits = [], times = (l) => l.length > 1 ? ` ${l.length} times` : "";
  const bit = (list3, rank, text2) => {
    if (list3.length) bits.push({ n: list3.length, rank, text: text2(list3), list: list3 });
  };
  bit(of2("danger"), 0, (l) => l.length > 1 ? `${l.length} alarms` : `${DANGER[l[0].cls].toLowerCase()} ${l[0].place}`);
  bit(of2("entry"), 1, (l) => `someone came in${times(l)}`);
  bit(of2("motion"), 2, (l) => `motion inside${times(l)}`);
  bit(of2("seen", "ring"), 4, (l) => l.length === 1 ? "a visit" : `${l.length} visits`);
  bit(of2("package"), 5, (l) => l.length > 1 ? `${l.length} packages` : "a package");
  bit(of2("door"), 3, (l) => {
    const how = l.some((d) => d.how === "opened") ? "opened" : "unlocked", names = new Set(l.map((d) => d.place));
    return names.size > 1 ? `${names.size} doors ${how}` : `${bare(l[0].place).toLowerCase()} ${how}${times(l)}`;
  });
  const own = /* @__PURE__ */ new Map();
  for (const e of of2("switch")) own.set(e.unit, [...own.get(e.unit) || [], e]);
  if (o?.each && own.size && (own.size > 1 || bits.length) && own.size + bits.length <= 3) for (const l of own.values()) bit(l, 3.5, () => `${l[0].lone ? l[0].place : `${l[0].what === "tv" ? "TV" : l[0].what === "music" ? "music" : "lights"} ${l[0].place}`}${times(l)}`);
  else bit(of2("switch"), 3.5, (l) => {
    if (own.size > 1) return `${l.length} things switched`;
    const e = l[0];
    if (o?.each && e.what === "tv" && !e.lone && l.every((x) => x.on)) return `the TV was on ${e.place}${times(l)}`;
    if (l.length === 1) return ((x) => x[0].toLowerCase() + x.slice(1))(turned(e, true));
    return `${e.lone ? `${e.place} ${e.what === "lights" ? "switched" : "on"}` : e.what === "music" ? `music ${e.place}` : `${e.what === "tv" ? "TV on" : "lights switched"} ${e.place}`}${times(l)}`;
  });
  bit(of2("offline"), 6, (l) => `offline for ${l.some((g2) => g2.more) ? "more than " : ""}${span(l.reduce((sum, g2) => sum + g2.end - g2.t, 0))}`);
  return bits;
}
function label(e, alone2, tz, o) {
  const other = o?.now && dayOf(e.t, tz, o.now), at2 = e.old ? `before ${other || hour2(e.t, tz, o)}` : `${e.after ? "by " : ""}${hour2(e.t, tz, o)}`, place2 = ["door", "motion", "danger", "offline", "switch"].includes(e.kind) ? "" : bare(e.place);
  if (e.kind === "entry") return [at2 + (!alone2 && stay(e) ? ` \xB7 ${stay(e)}` : ""), e.words && cap(e.words) || place2];
  return [at2, alone2 && !(e.kind === "package" && e.words) ? place2 : e.words && cap(e.words) || e.kind === "seen" && place2 || words4(e)];
}
function ends(tr, tz, o) {
  const long = tr.to - tr.from > 20 * 3600, now = o?.now ?? tr.to, day = (t) => dayOf(t, tz, now) || local(t, tz).weekday.slice(0, 3), week = /\d/.test(day(tr.from)), at2 = (t) => `${long ? `${day(t)} ` : ""}${clock(t, tz, { ...o, ampm: false })}`;
  const out = [{ at: 0, text: !tr.open ? at2(tr.from) : tr.far ? `since ${day(tr.from)}` : "" }, { at: 1, text: tr.out ? "now" : at2(tr.to) }], days = (tr.to - tr.from) / 86400;
  if (days >= 1.5) for (let m = nextDay(midnight(tr.from, tz), tz), i = 0; m < tr.to && i < 40; m = nextDay(m, tz), i++) {
    const x = (m - tr.from) / (tr.to - tr.from);
    if (x > (week ? 0.4 : 0.24) && x < 0.86 && (days <= 5 || i % Math.ceil(days / 4) === 0)) out.push({ at: x, text: day(m + 3600) });
  }
  return out;
}
var outSince = (tr, tz, o, now) => {
  if (!tr.out) {
    const [a, b] = ends(tr, tz, o);
    return a.text && !tr.open ? `Out ${a.text} \u2013 ${b.text}` : "While you were out";
  }
  if (tr.open) return tr.least && tr.to - tr.from >= 86400 ? `Out ${Math.floor((tr.to - tr.from) / 86400)}+ days` : "Nobody home";
  const days = Math.round((midnight(now, tz) - midnight(tr.from, tz)) / 86400);
  return days <= 0 ? `Out since ${clock(tr.from, tz, { ...o, ampm: false })}` : days === 1 ? `Out since ${dayOf(tr.from, tz, now)}` : `Out ${days} days`;
};
function gather(xs, width, size) {
  const lo = size / 2, hi = Math.max(lo, width - size / 2);
  let l = xs.map((x, i) => ({ x: Math.min(hi, Math.max(lo, x)), of: [i] }));
  for (let again = true; again; ) {
    again = false;
    for (let i = 1; i < l.length; i++) if (l[i].x - l[i - 1].x < size + 4) {
      const a = l[i - 1], b = l[i], n = a.of.length + b.of.length;
      l.splice(i - 1, 2, { x: (a.x * a.of.length + b.x * b.of.length) / n, of: [...a.of, ...b.of] });
      again = true;
      break;
    }
  }
  return l;
}
function spread(xs, gaps, width, pin = null) {
  const n = xs.length, sum = (l2) => l2.reduce((a, b) => a + b, 0), need = sum(gaps), all = need > width ? gaps.map((x2) => x2 * width / need) : gaps;
  const fit2 = (g3, from, to, lo, hi) => {
    const off = [], pools = [], out = [];
    for (let i = from, s = 0; i < to; i++) {
      s += g3[i];
      off.push(s);
    }
    const room2 = Math.max(0, hi - lo - (off[off.length - 1] || 0) - g3[to]);
    for (let i = from; i < to; i++) {
      pools.push({ sum: xs[i] - lo - off[i - from], n: 1 });
      for (let p = pools.length - 1; p > 0 && pools[p - 1].sum / pools[p - 1].n > pools[p].sum / pools[p].n; p--) {
        pools[p - 1].sum += pools[p].sum;
        pools[p - 1].n += pools[p].n;
        pools.pop();
      }
    }
    for (const p of pools) for (let k = 0; k < p.n; k++) out.push(lo + Math.min(room2, Math.max(0, p.sum / p.n)) + off[out.length]);
    return out;
  };
  if (!pin || !(pin.i >= 0 && pin.i < n)) return fit2(all, 0, n, 0, width);
  const first = all[0], end = all[n], before = sum(all.slice(0, pin.i + 1)) - first, after = sum(all.slice(pin.i + 1)) - end, tight = Math.min(1, Math.max(0, pin.tight ?? 1));
  const x = Math.max(first + before * tight, Math.min(width - end - after * tight, pin.x)), l = before > x - first ? (x - first) / before : 1, r = after > width - end - x ? (width - end - x) / after : 1;
  const g2 = all.map((v, i) => i === 0 || i === n ? v : v * (i <= pin.i ? l : r));
  return [...fit2(g2, 0, pin.i, 0, x), x, ...fit2(g2, pin.i + 1, n, x, width)];
}
function place(ts, xs, t) {
  const n = ts.length - 1;
  if (!(t > ts[0])) return xs[0];
  if (t >= ts[n]) return xs[n];
  let i = 0;
  while (i < n - 1 && ts[i + 1] <= t) i++;
  return xs[i] + (t - ts[i]) / Math.max(1e-9, ts[i + 1] - ts[i]) * (xs[i + 1] - xs[i]);
}
function moment(ts, xs, x) {
  const n = xs.length - 1;
  if (!(x > xs[0])) return ts[0];
  if (x >= xs[n]) return ts[n];
  let i = 0;
  while (i < n - 1 && xs[i + 1] <= x) i++;
  return ts[i] + (x - xs[i]) / Math.max(1e-9, xs[i + 1] - xs[i]) * (ts[i + 1] - ts[i]);
}
function slide(x, notches) {
  const n = notches.reduce((a, b) => a && Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b, null);
  if (!n) return x;
  const d = x - n.x, beside = notches.reduce((a, m) => (m.x - n.x) * d > 0 ? Math.min(a, Math.abs(m.x - n.x)) : a, Infinity), u = Math.abs(d) / Math.min(n.reach, beside / 2);
  return u < 1 ? n.x + d * u * (2 - u) : x;
}

// src/visits.js
var NEAR2 = 180;
var ENTER2 = 45;
var AGAIN3 = 600;
var TWIN = 120;
var STREET = /(?:^| )(?:street|side ?walk|pavement|road|neighbou?r)/;
var FILE = /^(\d{2})(\d{2})(\d{2})\.([a-z0-9_]+)\.([a-z,]+)\.([A-Za-z0-9,_-]+)\.\d+\.\d+\.m[01]\.(jpg|webp|mp4)$/;
function recorded(titles, day, t0, tz, told3 = {}) {
  const by = /* @__PURE__ */ new Map();
  for (const title of titles || []) {
    const m = typeof title === "string" ? FILE.exec(title) : null;
    if (!m || +m[1] > 23 || +m[2] > 59 || +m[3] > 59) continue;
    const base = title.slice(0, title.lastIndexOf(".")), said = told3?.[`${day}/${base}`];
    if (!by.has(base)) by.set(base, { t: wall(t0, +m[1] * 3600 + +m[2] * 60 + +m[3], tz), cam: m[4], kinds: m[5].split(","), zones: m[6].split(",").map((z) => z.replace(/^D-/, "").replace(/[-_]+/g, " ").trim()).filter((z) => /[A-Za-z]/.test(z)), day, base, words: typeof said === "string" ? said.split(" \xB7 ")[0].trim() : "", has: /* @__PURE__ */ new Set() });
    by.get(base).has.add(m[7]);
  }
  return [...by.values()].map(({ has: has2, ...r }) => ({ ...r, pics: ["webp", "jpg"].filter((x) => has2.has(x)).map((x) => `/media/local/bestnest/${day}/${r.base}.${x}`), path: `/best-nest?camera=${r.cam}&day=${day}&event=${encodeURIComponent(r.base)}` })).sort((a, b) => a.t - b.t);
}
function outdoors(w) {
  const indoors = (name) => inside(name) ?? w.indoors(name), title = (cam) => cam.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  if (w.nest) {
    const seen2 = (w.recorded || []).filter((r) => (r.kinds.includes("person") || r.kinds.includes("ring")) && !(r.zones.length && r.zones.every((z) => STREET.test(norm(z)))) && !(indoors(r.cam) || r.zones.length && r.zones.every((z) => inside(z))) && !(NOBODY.test(r.words) && !r.kinds.includes("ring"))).map((r) => ({ ...r, kind: r.kinds.includes("ring") ? "ring" : "seen", place: title(r.cam), mine: r.kinds.includes("open") || r.kinds.includes("unlock") }));
    return { seen: seen2, free: false };
  }
  if (w.timeline) return { seen: noted(w.states[w.timeline]?.attributes?.entries).filter((e) => e.kind !== "door").map((e) => ({ ...e, cam: e.cam || e.place })), free: true };
  return { seen: (w.sightings || []).filter((x) => x.kind === "ring" || !indoors(x.place)).map((x) => ({ ...x, cam: x.place })), free: false };
}
function household(w) {
  const ways = w.units.filter(way);
  const moves2 = w.units.filter((u) => u.kind === "person").flatMap((u) => w.line(u).filter((r) => r[1] !== null).filter((r, i, l) => i && l[i - 1][1] !== r[1]));
  return { opened: ways.flatMap((u) => w.line(u).filter(([, on], i, l) => on && i && l[i - 1][1] === false)).map((r) => r[0]), came: moves2.filter((r) => r[1]).map((r) => r[0]), went: moves2.filter((r) => !r[1]).map((r) => r[0]) };
}
var theirs = ({ opened, came, went }, t) => opened.some((x) => t - x <= NEAR2 && x - t <= ENTER2) || went.some((x) => t >= x && t - x <= NEAR2) || came.some((x) => Math.abs(x - t) <= NEAR2);
function visits(w, from, now, trs = trips(w, from, now), { seen: seen2, free } = outdoors(w)) {
  const part = (t) => {
    const tr = trs.find((x) => t >= x.from && t <= x.to);
    return !tr ? "home" : t < tr.from + GOING ? "going" : !tr.out && t > tr.to - COMING ? "coming" : "out";
  };
  const own = household(w), ours2 = (t) => theirs(own, t);
  const groups = [], last3 = /* @__PURE__ */ new Map();
  for (const x of seen2.filter((s) => s.t >= from && s.t <= now).sort((a, b) => a.t - b.t)) {
    const g2 = last3.get(x.cam);
    if (g2 && x.t - g2.end < AGAIN3) {
      g2.end = x.t;
      g2.of.push(x);
    } else {
      groups.push({ t: x.t, end: x.t, of: [x] });
      last3.set(x.cam, groups[groups.length - 1]);
    }
  }
  const out = [];
  for (const g2 of groups) {
    const ring = g2.of.some((x) => x.kind === "ring"), where = part(g2.t);
    if (!w.nest && (where === "out" || where === "coming")) continue;
    if (where !== "out" && !ring && (where !== "home" || !free && (g2.of[0].mine || ours2(g2.t)))) continue;
    const lead = g2.of.find((x) => x.words) || g2.of.find((x) => x.kind === "ring") || g2.of[0], rest = g2.of.filter((x) => x !== lead);
    out.push({ t: g2.t, end: g2.end, kind: ring ? "ring" : "seen", place: lead.place, words: lead.words || "", pics: [lead, ...rest].flatMap((x) => x.pics || []), path: lead.path || rest.find((x) => x.path)?.path || "", open: lead.open || "", of: g2.of });
  }
  return out;
}
function marks(w, from, now) {
  const trs = trips(w, from, now), told3 = trs.flatMap((tr) => happened(w, tr)).filter((e) => (e.end ?? e.t) >= from), saw = outdoors(w), seen2 = visits(w, from, now, trs, saw), rest = [];
  const entries = w.nest ? noted(w.states[w.timeline]?.attributes?.entries, true) : [];
  const twin = (v, e) => v.of.some((r) => e.file ? e.file === `${r.day}/${r.base}` : (e.cam ? e.cam === r.cam : !!e.place && norm(e.place) === norm(r.cam)) && Math.abs(e.t - r.t) < TWIN);
  for (const v of seen2) {
    const m = w.nest ? told3.find((e2) => (e2.of || []).some((x) => twin(v, x))) : null, e = m ? null : entries.find((x) => twin(v, x));
    if (m) {
      m.pics = [.../* @__PURE__ */ new Set([...v.pics, ...m.pics])];
      m.path = v.path || m.path;
      if (!m.words && m.kind !== "door") {
        m.words = v.words;
        m.kind = brought(m.kind, v.words);
      }
      continue;
    }
    if (e?.no && v.kind !== "ring") continue;
    const say2 = e && !e.no && !v.words ? { words: e.words, place: e.place || v.place } : {}, kind = e?.kind === "package" ? "package" : brought(v.kind, say2.words || v.words);
    rest.push({ ...v, ...say2, kind, key: `${v.kind}:${Math.round(v.t)}:${v.of[0].cam}` });
  }
  for (const e of entries) if (e.kind === "package" && e.after && e.t >= from && e.t <= now && !told3.some((m) => m.kind === "package" && Math.abs(m.t - e.t) < TWIN)) rest.push({ ...e, end: e.t, of: [e], key: `package:${Math.round(e.t)}:${e.cam}` });
  parcels(w, from, now, told3, rest, saw.seen);
  return [...told3, ...rest].sort((a, b) => a.t - b.t);
}
function parcels(w, from, now, told3, rest, seen2) {
  const p = w.opts.package;
  if (!p?.entity) return;
  const said = w.parcels || [], came = w.series(p.entity).filter(([, s], i, l) => s === "on" && i > 0 && l[i - 1][1] === "off").map(([t]) => ({ t, what: "" }));
  const all = [...said, ...came.filter((c) => !said.some((x) => Math.abs(x.t - c.t) < TWIN))].sort((a, b) => a.t - b.t), newest = all[all.length - 1], own = Object.values(household(w)).flat(), about3 = (a, b) => own.some((x) => x >= a && x <= b), door = /[?&]camera=([a-z0-9_]+)/i.exec(p.path || "")?.[1] || "";
  for (const c of all) {
    if (c.t < from || c.t > now) continue;
    const near = (m) => c.t - (m.end ?? m.t) <= PARCEL && m.t - c.t <= TWIN, list3 = [...told3, ...rest].filter(near), had = list3.find((m) => m.kind === "package");
    const shows = p.camera && c === newest && w.stateAt(p.entity, w.now)[0] === "on" ? [p.camera] : [];
    if (had) {
      had.box ||= c.t;
      continue;
    }
    const cam = (x) => (x.of?.[0] || x).cam, at2 = (x) => cam(x) === door, on = (x) => list3.some((m) => m.of?.includes(x) || cam(m) === x.cam && Math.abs((m.end ?? m.t) - x.t) < TWIN), who = list3.filter((m) => m.kind === "seen" || m.kind === "ring"), by = door ? who.filter(at2).pop() : who.pop();
    const left = seen2.filter((x) => !x.mine && x.t <= c.t && c.t - x.t <= PARCEL && x.t >= from && (!door || at2(x)) && !about3(x.t - NEAR2, x.t) && !on(x)).sort((a, b) => a.t - b.t).pop();
    if (by && !(left && left.t > (by.end ?? by.t))) {
      by.kind = "package";
      by.box = c.t;
      by.end = Math.max(by.end ?? by.t, c.t);
      by.words ||= c.what;
      by.path ||= p.path;
      by.pics = [...by.pics, ...shows];
    } else if (left) rest.push({ t: left.t, end: c.t, box: c.t, kind: "package", place: left.place, words: left.words || c.what, pics: [...left.pics || [], ...shows], path: left.path || p.path, open: left.open || "", of: [left], key: `package:${Math.round(left.t)}:${left.cam}` });
    else if (came.some((x) => Math.abs(x.t - c.t) < TWIN) || !about3(c.t - PARCEL, c.t)) rest.push({ t: c.t, end: c.t, box: c.t, kind: "package", place: p.where || "", words: c.what, pics: shows, path: p.path, open: "", of: [], key: `package:${Math.round(c.t)}` });
  }
}
function caption(e, tz, o) {
  const [at2, what] = label(e, false, tz, { ...o, now: void 0, full: true });
  if (e.kind === "entry") return [at2.split(" \xB7 ")[0], words4(e, tz, o)];
  return [at2, e.kind === "seen" && !e.words ? words4(e) : what];
}
function here(events, shown, tz, o) {
  const e = events[0], dot = (s) => `${s.replace(/[.\s]+$/, "")}.`;
  if (events.length > 1) return [told(events, true, tz, { ...o, each: true }), ""];
  return [told([e], true, tz, o), e.words && !headline(e) ? cap(e.words) : shown || !e.place || ["door", "motion", "danger", "offline", "switch"].includes(e.kind) || e.kind === "seen" && !e.words || e.old ? "" : bare(e.place)];
}

// src/data.js
var DAYS = 10;
var iso = (t) => new Date(t * 1e3).toISOString();
var homeOf = (hass) => ({ states: hass.states || {}, entities: hass.entities || {}, devices: hass.devices || {}, areas: hass.areas || {} });
function eyes(hass, found) {
  const out = {};
  for (const [e, s] of Object.entries(hass.states || {})) {
    const a = s.attributes || {}, r = hass.entities?.[e], d = e.split(".")[0];
    if (d !== "event" && d !== "binary_sensor" || r?.hidden || r?.entity_category || found.excluded(e)) continue;
    const dev = hass.devices?.[r?.device_id], full = String(a.friendly_name || e), short3 = full.replace(/\b(?:camera|doorbell|chime|ringing|motion|person|visitor|occupancy|detected|detection)\b/gi, "").replace(/\s+/g, " ").trim();
    const place2 = short3 || dev?.name_by_user || dev?.name || full;
    if (d === "event") {
      const types = (Array.isArray(a.event_types) ? a.event_types : []).filter((t) => /person|ring|visitor/i.test(t));
      if (a.device_class === "doorbell") out[e] = { kind: "ring", place: place2, types: null };
      else if (types.length) out[e] = { kind: "seen", place: place2, types };
    } else if (/_(?:visitor|ringing|doorbell)$/.test(e) && [void 0, "occupancy", "sound"].includes(a.device_class)) out[e] = { kind: "ring", place: place2, types: null };
    else if (/_person(?:_detected|_detection|_occupancy|_motion)?(?:_\d+)?$/.test(e) && ["motion", "occupancy"].includes(a.device_class)) out[e] = { kind: "seen", place: place2, types: null };
    if (out[e]) out[e].open = r?.device_id && Object.keys(hass.states).find((c) => c.startsWith("camera.") && hass.entities?.[c]?.device_id === r.device_id && !hass.entities[c].hidden) || e;
  }
  return out;
}
function sighting(e, eye, state, attributes, t) {
  if (!known(state)) return null;
  if (e.startsWith("binary_sensor.")) return state === "on" ? { t, kind: eye.kind, place: eye.place, words: "", pics: [], path: "", e, open: eye.open } : null;
  const type = attributes?.event_type, at2 = Date.parse(state) / 1e3;
  if (!Number.isFinite(at2) || eye.types && !eye.types.includes(type)) return null;
  return { t: at2, kind: /ring/i.test(type || "") ? "ring" : eye.kind, place: eye.place, words: "", pics: [], path: "", e, open: eye.open };
}
var past = (hass, entity_ids, from, to, more) => entity_ids.length && to > from ? Promise.resolve().then(() => hass.callWS({ type: "history/history_during_period", start_time: iso(from), end_time: iso(to), entity_ids, minimal_response: true, no_attributes: true, significant_changes_only: false, ...more })) : Promise.resolve({});
var NONE = Object.freeze({});
var quiet = (p) => p.then((r) => r || {}, (e) => e?.code === "unknown_command" ? NONE : null);
var MOVED = 2 * 86400;
var CAUGHT = 3 * 86400;
function caughtBy(world, rows) {
  for (const [e, list3] of Object.entries(rows || {})) if (Array.isArray(list3)) list3.forEach((r, i) => {
    if (!r || !i || r.s === list3[i - 1]?.s || e.startsWith("binary_sensor.") && !known(list3[i - 1]?.s)) return;
    const x = sighting(e, world.eyes[e], r.s, r.a, r.lc ?? r.lu);
    if (x) world.sightings.push(x);
  });
}
function look(hass, opts) {
  const found = units(homeOf(hass), opts);
  const nest = Object.keys(hass.states || {}).find((e) => hass.entities?.[e]?.platform === "best_nest" && Array.isArray(hass.states[e].attributes?.entries)) || "";
  found.timeline = opts.timeline || nest;
  found.nest = !!nest;
  found.eyes = found.timeline ? {} : eyes(hass, found);
  return found;
}
var shape = (found) => JSON.stringify([found.units.map((u) => [u.key, u.kind, u.name, u.label, u.area, u.place, u.ents, u.act, u.cls, u.quiet, u.plain, u.play, u.progress]), [...found.motion].map(([a, es]) => [a, [...es]]), [...found.inside], found.timeline, found.eyes, found.nest]);
function parcel(world, state, attributes) {
  const t = state === "on" ? Date.parse(attributes?.seen_at) / 1e3 : NaN, what = typeof attributes?.what === "string" ? attributes.what.trim() : "";
  if (!Number.isFinite(t) || (world.parcels ||= []).some((p) => Math.abs(p.t - t) < 5)) return false;
  world.parcels.push({ t, what });
  return true;
}
function build(hass, opts, now, found, { main, seen: seen2, warm, caught } = {}) {
  const history2 = {}, climate = {}, box = opts.package?.entity;
  for (const part of [main, seen2]) for (const [e, rows] of Object.entries(part || {})) if (Array.isArray(rows)) history2[e] = rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lc ?? r.lu, r.s]);
  for (const [e, rows] of Object.entries(warm || {})) if (Array.isArray(rows) && e !== box) climate[e] = rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lu, reading(r.a)]);
  const world = new World(found, { history: history2, states: hass.states, now, start: now - DAYS * 86400, tz: hass.config?.time_zone, opts, climate, unit: hass.config?.unit_system?.temperature, me: hass.user?.id || null });
  world.sightings = [];
  world.gaps = [];
  world.recorded = [];
  world.parcels = [];
  if (box) for (const r of [...Array.isArray(warm?.[box]) ? warm[box] : [], { s: hass.states?.[box]?.state, a: hass.states?.[box]?.attributes }]) parcel(world, r?.s, r?.a);
  caughtBy(world, caught);
  return world;
}
function present(hass, opts, now) {
  const found = look(hass, opts);
  return { world: build(hass, opts, now, found), found, past: false, none: false };
}
async function load(hass, opts, now) {
  const found = look(hass, opts), { ids, motion } = followed(found), start = now - DAYS * 86400;
  const heat = found.units.filter((u) => u.kind === "climate").map((u) => u.key);
  const ask = (entity_ids, from, more) => past(hass, entity_ids, from, now, more);
  if (opts.package?.entity && hass.states?.[opts.package.entity]) {
    ids.push(opts.package.entity);
    heat.push(opts.package.entity);
  }
  const [main, seen2, warm, caught] = await Promise.all([quiet(ask(ids, start)), quiet(ask(motion.filter((e) => !ids.includes(e)), now - MOVED)), quiet(ask(heat, now - 2 * 86400, { minimal_response: false, no_attributes: false })), quiet(ask(Object.keys(found.eyes), now - CAUGHT, { minimal_response: false, no_attributes: false }))]);
  return { world: build(hass, opts, now, found, { main, seen: seen2, warm, caught }), found, past: main !== null && main !== NONE, none: main === NONE };
}
var NEST = "media-source://media_source/local/bestnest";
async function recordings(hass, world, now, from = null) {
  if (!world.nest) return false;
  const tz = world.tz, ask = (m) => Promise.resolve().then(() => hass.callWS(m)), name = (t) => {
    const l = local(t, tz);
    return `${l.y}-${String(l.mo).padStart(2, "0")}-${String(l.d).padStart(2, "0")}`;
  };
  const days = [...new Set([from ?? dayStart(now, tz), now].map((t) => midnight(t, tz)))].map((t0) => [name(t0 + 43200), t0]);
  const [told3, ...lists] = await Promise.all([ask({ type: "best_nest/captions" }).then((r) => r?.captions || {}, () => ({})), ...days.map(([day]) => ask({ type: "media_source/browse_media", media_content_id: `${NEST}/${day}` }).then((r) => Array.isArray(r?.children) ? r.children.map((c) => c?.title) : null, () => null))]);
  if (lists.every((l) => !l)) return false;
  const other = (world.recorded || []).filter((r) => r.t > Date.now() / 1e3 - 12 * 86400 && !days.some(([day]) => day === r.day));
  world.recorded = [...other, ...days.flatMap(([day, t0], i) => lists[i] ? recorded(lists[i], day, t0, tz, told3) : (world.recorded || []).filter((r) => r.day === day))].sort((a, b) => a.t - b.t);
  return true;
}
var BOOT = 600;
var DOWN = 600;
var FAR = [1, 2, 4, 8, 16].map((d) => d * 86400);
var STARTS = 30;
var stamped = (rows) => rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lc ?? r.lu, r.s]);
var outings = (world, now) => {
  const tr = trip(world, now), held = tales(world, now);
  const day = [...trips(world, dayStart(now, world.tz), now), ...held].filter((t, i, l) => t.from !== tr?.from && l.findIndex((x) => x.from === t.from) === i);
  return { tr, day, far: Math.min(tr?.from ?? Infinity, ...held.map((t) => t.from)) };
};
async function lookBack(hass, world, now, seen2 = () => {
}) {
  try {
    const { tr, day, far } = outings(world, now);
    if (!tr && !day.length) return false;
    let more = false;
    const older = async (entities, days, how) => far < now - days ? await quiet(past(hass, entities, far, now - days, how)) || {} : {};
    const [moved, caught] = await Promise.all([older([...world.inside.keys()].filter((e) => world.states[e]), MOVED), older(Object.keys(world.eyes || {}), CAUGHT, { minimal_response: false, no_attributes: false })]);
    for (const [e, rows] of Object.entries(moved)) if (Array.isArray(rows) && rows.length) {
      world.before(e, stamped(rows));
      more = true;
    }
    if (Object.keys(caught).length) {
      caughtBy(world, caught);
      world.sightings.sort((a, b) => a.t - b.t);
      more = true;
    }
    if (await daysBefore(hass, world, now)) more = true;
    seen2();
    const warm = await older(world.units.filter((u) => u.kind === "climate").map((u) => u.key), MOVED, { minimal_response: false, no_attributes: false });
    for (const [e, rows] of Object.entries(warm)) if (Array.isArray(rows)) {
      const had = world.climate[e] || [], t = had[0]?.[0] ?? Infinity;
      world.climate[e] = [...rows.filter((r) => r && r.lu < t).map((r) => [r.lu, reading(r.a)]), ...had];
      more = true;
    }
    const from = Math.min(far, ...day.map((t) => Math.max(t.from, dayStart(now, world.tz))));
    if (await causes(hass, world, now)) more = true;
    world.gaps = tr || started(hass, from) ? await silences(hass, world, from, now, [...tr ? [tr] : [], ...day].map((t) => [t.from, t.to])) : [];
    return more || world.gaps.length > 0;
  } catch (_) {
    return false;
  } finally {
    seen2();
  }
}
var WHOSE = "simple-status-causes";
var KEPT = 12 * 86400;
var SOON = 20;
var AROUND = 15;
var ACTED = 10;
var ASKS = 40;
var ACT = /^(?:automation|script|scene)\./;
function stored(now) {
  const m = /* @__PURE__ */ new Map();
  try {
    for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(WHOSE) || "{}"))) if (typeof v === "string" && +k.split("|").pop() > now - KEPT) m.set(k, v);
  } catch (_) {
  }
  return m;
}
function causes(hass, world, now) {
  return world.causing ||= whose(hass, world, now).finally(() => {
    world.causing = null;
  });
}
async function whose(hass, world, now) {
  try {
    const { tr, day } = outings(world, now), known2 = world.causes ||= stored(now);
    const need = [...tr ? [tr] : [], ...day].flatMap((t) => switches(world, t)).filter((c, i, l) => !known2.has(c.key) && c.t <= now - SOON && l.findIndex((x) => x.key === c.key) === i).sort((a, b) => a.t - b.t);
    if (!need.length) return false;
    const groups = [];
    for (const c of need) {
      const g2 = groups[groups.length - 1];
      if (g2 && c.t - g2[0].t <= 20) g2.push(c);
      else groups.push([c]);
    }
    let learned = false;
    await Promise.all(groups.slice(-ASKS).map(async (g2) => {
      const rows = await Promise.resolve().then(() => hass.callWS({ type: "logbook/get_events", start_time: iso(g2[0].t - AROUND), end_time: iso(g2[g2.length - 1].t + AROUND) })).catch(() => null);
      if (!Array.isArray(rows)) return;
      for (const c of g2) {
        const near = rows.filter((r) => r && Number.isFinite(r.when) && Math.abs(r.when - c.t) <= AROUND), about3 = new Set(c.u.about || c.u.ents), mine3 = near.filter((r) => about3.has(r.entity_id));
        const asked = (r) => !!r.context_domain || !!r.context_event_type && r.context_event_type !== "state_changed" || ACT.test(r.context_entity_id || "");
        const acted = (r) => ACT.test(r.entity_id || "") && !(r.entity_id.startsWith("script.") && r.state === "off") && r.when >= c.t - ACTED && r.when <= c.t && !about3.has(r.context_entity_id);
        known2.set(c.key, mine3.some((r) => r.context_user_id) ? "app" : mine3.some(asked) || near.some(acted) ? "ha" : "own");
        learned = true;
      }
    }));
    if (learned) try {
      localStorage.setItem(WHOSE, JSON.stringify(Object.fromEntries([...known2].filter(([k]) => +k.split("|").pop() > now - KEPT))));
    } catch (_) {
    }
    return learned;
  } catch (_) {
    return false;
  }
}
var started = (hass, from) => !Object.values(hass.states || {}).some((s) => Date.parse(s?.last_updated) / 1e3 <= from);
async function daysBefore(hass, world, now) {
  try {
    const { tr, day } = outings(world, now), asked = world.asked ||= /* @__PURE__ */ new Set(), need = [...new Set([...tr ? [tr] : [], ...day].flatMap((t) => movement(world, t).ask))].filter((e) => !asked.has(e) && world.states[e]);
    if (!need.length) return false;
    for (const e of need) asked.add(e);
    const outs = homeBand(world, world.start, Math.min(...need.map((e) => world.series(e)[0]?.[0] ?? now))).filter((s) => s.out);
    const rows = outs.length ? await quiet(past(hass, need, outs[0].from, outs[outs.length - 1].to)) || {} : {};
    let more = false;
    for (const [e, l] of Object.entries(rows)) if (Array.isArray(l) && l.length) {
      world.before(e, stamped(l));
      more = true;
    }
    return more;
  } catch (_) {
    return false;
  }
}
async function silences(hass, world, from, now, outs = [[from, now]]) {
  const KINDS = ["lock", "door", "bad", "lights", "light", "speaker"], live = (e) => known(world.states[e]?.state);
  const still3 = KINDS.flatMap((k) => world.units.filter((u) => u.kind === k).map((u) => u.ents[0])).filter(live).slice(0, 12);
  if (still3.length < 3) return [];
  const rows = await quiet(past(hass, still3, from, now, { minimal_response: false })) || {}, anew = [], mute = [];
  for (const [e, l] of Object.entries(rows)) if (Array.isArray(l)) {
    let was2 = null;
    for (const r of l) {
      if (!r || !Number.isFinite(r.lu)) continue;
      if (!known(r.s)) mute.push(r.lu);
      if (known(r.s)) {
        if (r.s === was2 && (r.lc === void 0 || r.lc === r.lu)) anew.push([r.lu, e]);
        was2 = r.s;
      }
    }
  }
  anew.sort((a, b) => a[0] - b[0]);
  const starts2 = [];
  for (let i = 0; i < anew.length; i++) {
    const t = anew[i][0], group = anew.filter(([x]) => x >= t && x < t + 300);
    if (new Set(group.map((x) => x[1])).size < Math.max(3, still3.length / 2)) continue;
    starts2.push(Math.min(t, ...mute.filter((x) => x > t - 120 && x < t)));
    i += group.length - 1;
  }
  if (!starts2.length) return [];
  const busy = Object.values(world.states).filter((s) => s.entity_id?.startsWith("sensor.") && s.attributes?.unit_of_measurement && !world.excluded(s.entity_id) && live(s.entity_id)).map((s) => [Date.parse(s.last_updated) || 0, s.entity_id]).sort((a, b) => b[0] - a[0]).slice(0, 12).map((x) => x[1]);
  const spoke = async (a, b, start) => Object.values(await quiet(past(hass, busy, a, b, { include_start_time_state: false })) || {}).flatMap((l) => Array.isArray(l) ? l.map((r) => r.lc ?? r.lu) : []).filter((t) => Number.isFinite(t) && t < start).sort((x, y) => x - y);
  const hole = (ts, start) => [...ts, start].map((t, i, l) => [l[i - 1], t]).filter(([, t], i) => i && t >= start - BOOT).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0];
  const gap = async (start, lo) => {
    let ts = await spoke(start - BOOT - DOWN - 300, start - 1, start), silent = 0, sure = true;
    if (ts.length && ts[0] < start - BOOT && ((h) => h[1] - h[0])(hole(ts, start)) < DOWN) return null;
    const before = (l) => l.length && l[0] < start - BOOT;
    for (const back of [7200, 86400]) {
      ts = await spoke(start - back, start - 1, start);
      if (before(ts)) break;
      ts = [];
    }
    if (!ts.length) for (const d of FAR) {
      const a = Math.max(start - d - 3600, lo);
      ts = await spoke(a, a + 3600, start);
      if (ts.length) {
        sure = d === FAR[0];
        break;
      }
      if (d === FAR[0] || a >= from) silent = d;
      if (a === lo) break;
    }
    if (!ts.length) return null;
    const [last3, to] = hole(ts, start);
    const hour3 = ts.filter((t) => t >= last3 - 3600 && t <= last3), pause = Math.max(0, ...hour3.slice(1).map((t, i) => t - hour3[i]));
    if (!(to - last3 >= DOWN && hour3.length >= 5 && to - last3 > 3 * pause)) return null;
    return sure ? { from: last3, to } : { from: to - silent, to, more: true };
  };
  const each = starts2.map((s, i) => [s, starts2[i - 1] ?? world.start]).filter(([s, lo]) => s - lo >= DOWN && outs.some(([a, b]) => s > a && s <= b + BOOT)).slice(-STARTS);
  return (await Promise.all(each.map(([s, lo]) => gap(s, lo)))).filter(Boolean);
}
function keepUp(world, hass, before, watch, unseen = false) {
  const was2 = before || {}, now = hass.states || {}, stamp = Date.now() / 1e3;
  let changed = false;
  for (const e of watch.ids) {
    const s = now[e];
    if (s === was2[e]) continue;
    const t = s ? Date.parse(s.last_changed) / 1e3 : stamp;
    if (world.push(e, s ? s.state : "unavailable", t, stamp, unseen)) changed = true;
    if (s && e === world.opts.package?.entity && parcel(world, s.state, s.attributes)) changed = true;
    if (e.startsWith("climate.") && s) {
      const rows = world.climate[e] ||= [], r = reading(s.attributes), last3 = rows[rows.length - 1]?.[1];
      if (!last3 || last3.action !== r.action || last3.current !== r.current || last3.target !== r.target) {
        rows.push([Math.max(stamp, (rows[rows.length - 1]?.[0] || 0) + 1e-3), r]);
        changed = true;
      }
    }
  }
  for (const e of watch.also) if (now[e] !== was2[e]) changed = true;
  for (const e of Object.keys(world.eyes || {})) {
    const s = now[e];
    if (!s || !was2[e] || s.state === was2[e].state || e.startsWith("binary_sensor.") && !known(was2[e].state)) continue;
    const x = sighting(e, world.eyes[e], s.state, s.attributes, stamp);
    if (x && !world.sightings.some((y) => y.e === e && Math.abs(y.t - x.t) < 1)) {
      world.sightings.push(x);
      changed = true;
    }
  }
  world.states = now;
  return changed;
}
function watched(found, opts) {
  const { ids, motion } = followed(found), also = /* @__PURE__ */ new Set(["sun.sun"]);
  for (const p of opts.protect || []) if (p?.entity) also.add(p.entity);
  if (opts.package?.entity) ids.push(opts.package.entity);
  for (const u of found.units) if (u.progress) also.add(u.progress);
  if (opts.water_valve) also.add(opts.water_valve);
  if (found.timeline) also.add(found.timeline);
  for (const s of Array.isArray(opts.schedule) ? opts.schedule : []) {
    if (s?.entity) also.add(s.entity);
    if (s?.when) also.add(s.when);
  }
  return { ids: [.../* @__PURE__ */ new Set([...ids, ...motion])], also: [...also] };
}
var THINGS2 = /* @__PURE__ */ new Set(["switch", "input_boolean", "fan", "humidifier", "media_player", "cover"]);
function startable(hass, opts, found) {
  const st = hass.states || {}, reg = hass.entities || {};
  const never = new Set([opts.water_valve, ...Object.values(opts.locks || {}), ...Object.values(opts.covers || {}), ...(found.units || []).filter((u) => u.kind === "door" || u.kind === "lock").flatMap((u) => [u.key, u.act])].filter(Boolean));
  const lights = new Set((found.units || []).filter((u) => u.kind === "lights" || u.kind === "light").flatMap((u) => u.ents));
  const beds = new Set((found.units || []).filter((u) => u.kind === "bed").map((u) => reg[u.key]?.device_id).filter(Boolean));
  return Object.keys(st).filter((e) => {
    const d = e.split(".")[0], r = reg[e];
    if (r?.hidden || r?.entity_category || found.excluded(e) || never.has(e) || beds.has(r?.device_id)) return false;
    if (d === "light") return lights.has(e) || Array.isArray(st[e].attributes?.entity_id);
    if (!THINGS2.has(d)) return false;
    if (d === "cover") return !["garage", "door", "gate"].includes(found.cls(e));
    return !(d === "media_player" && r?.platform === "spotify");
  });
}
var CACHE = "simple-status-moves";
var FRESH = 6 * 3600;
async function learnMoves(hass, opts, found, now, since2 = null) {
  const named2 = opts.moves && typeof opts.moves === "object" ? opts.moves : {};
  const things = new Set(startable(hass, opts, found));
  const ids = Object.keys(hass.states || {}).filter((e) => (/^(script|scene)\./.test(e) || e in named2 || things.has(e)) && !found.excluded(e) && !hass.entities?.[e]?.hidden);
  if (opts.learn_moves === false || !ids.length) return [];
  const sig = `${ids.length}|${JSON.stringify(named2)}|${hass.config?.time_zone}`;
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) || "null");
    if (c && c.sig === sig && now >= c.at && now - c.at < FRESH && Array.isArray(c.found)) return made(c.found, hass);
  } catch (_) {
  }
  const rows = await hass.callWS({ type: "logbook/get_events", start_time: iso(now - DAYS * 86400), end_time: iso(now), entity_ids: ids });
  const from = Math.max(now - DAYS * 86400, Number.isFinite(since2) && since2 < now ? since2 : -Infinity);
  const nameOf = (e) => {
    const s = hass.states?.[e], n = typeof s?.attributes?.friendly_name === "string" ? s.attributes.friendly_name.trim() : "";
    return !n ? null : e.startsWith("light.") && !/(?:^|\s)(?:lights?|lamps?|lanterns?|chandeliers?|sconces?|spots?|strips?|bulbs?)(?:\s|$)/i.test(n) ? `${n} ${Array.isArray(s.attributes.entity_id) ? "lights" : "light"}` : n;
  };
  const out = moves(Array.isArray(rows) ? rows : [], hass.config?.time_zone, named2, (e) => found.excluded(e), { from, to: now }, nameOf);
  try {
    localStorage.setItem(CACHE, JSON.stringify({ sig, at: now, found: out.map((m) => ({ ...m, runs: m.runs.filter((t) => t > now - 2 * 86400) })) }));
  } catch (_) {
  }
  return made(out, hass);
}
function lastRun(s, entity) {
  if (!s) return null;
  const d = entity.split(".")[0];
  const iso2 = d === "script" ? s.attributes?.last_triggered : d === "scene" || d === "button" || d === "input_button" ? s.state : begun(d, s.state) ? s.last_changed : null;
  const t = typeof iso2 === "string" ? Date.parse(iso2) / 1e3 : NaN;
  return Number.isFinite(t) ? t : null;
}
function made(found, hass) {
  for (const m of found) {
    const t = lastRun(hass.states?.[m.entity], m.entity);
    if (t !== null && !m.runs.some((r) => Math.abs(r - t) < 5)) m.runs.push(t);
  }
  return found;
}
function noteRuns(found, hass, before) {
  let changed = false;
  for (const m of found || []) {
    const s = hass.states?.[m.entity];
    if (!s || s === before?.[m.entity]) continue;
    const t = lastRun(s, m.entity);
    if (t !== null && !m.runs.some((r) => Math.abs(r - t) < 5)) {
      m.runs.push(t);
      changed = true;
    }
  }
  return changed;
}

// src/options.js
var two = (n) => String(n).padStart(2, "0");
function clockTime(v) {
  if (typeof v === "number") {
    if (!Number.isInteger(v) || v < 0 || v >= 86400) return null;
    if (v < 1440) return `${two(Math.floor(v / 60))}:${two(v % 60)}`;
    return `${two(Math.floor(v / 3600))}:${two(Math.floor(v / 60) % 60)}${v % 60 ? `:${two(v % 60)}` : ""}`;
  }
  const m = typeof v === "string" && /^\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(?:([AaPp])\.?\s*[Mm]\.?)?\s*$/.exec(v);
  if (!m) return null;
  let h = +m[1];
  const mi = +m[2], s = m[3] === void 0 ? null : +m[3], half = m[4]?.toLowerCase();
  if (mi > 59 || s !== null && s > 59) return null;
  if (half) {
    if (h < 1 || h > 12) return null;
    h = h % 12 + (half === "p" ? 12 : 0);
  } else if (h > 23) return null;
  return `${two(h)}:${two(mi)}${s ? `:${two(s)}` : ""}`;
}
function offsetOf(v) {
  if (v === void 0 || v === null || v === "") return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  if (/^\s*[-+]?\d+(\.\d+)?\s*$/.test(v)) return +v;
  const m = /^\s*([-+]?)(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/.exec(v);
  if (!m || +m[3] > 59 || m[4] !== void 0 && +m[4] > 59) return null;
  return (m[1] === "-" ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60 + +(m[4] || 0));
}
function entry(s, list3) {
  if (!s || typeof s !== "object" || Array.isArray(s)) return null;
  const bad = (why) => {
    console.warn(`Simple Status: the schedule entry ${JSON.stringify(typeof s.say === "string" ? s.say : s).slice(0, 120)} is left out: ${why}.`);
    return null;
  };
  if (typeof s.say !== "string") return bad("it has no say");
  let when2;
  if (s.at !== void 0) {
    const at2 = clockTime(s.at);
    if (at2 === null) return bad(`its time ${JSON.stringify(s.at)} is not a clock time such as 21:30 or 9:30 PM`);
    when2 = { at: at2 };
  } else if (s.sun === "sunset" || s.sun === "sunrise") {
    const offset = offsetOf(s.offset);
    if (offset === null) return bad(`its offset ${JSON.stringify(s.offset)} is not seconds or -01:00:00`);
    when2 = { sun: s.sun, offset };
  } else return bad(s.sun !== void 0 ? `its sun ${JSON.stringify(s.sun)} is not sunset or sunrise` : "it has no at or sun");
  return { say: s.say, ...when2, ...typeof s.entity === "string" ? { entity: s.entity } : {}, ...typeof s.when === "string" ? { when: s.when } : {}, ...Array.isArray(s.days) ? { days: list3(s.days).map((d) => d.slice(0, 3).toLowerCase()) } : {} };
}
var LOOKS2 = ["one-line", "pages", "one-thing", "margin"];
var lookOf = (v) => {
  const n = typeof v === "string" ? v.trim().toLowerCase().replace(/[\s_]+/g, "-") : "";
  return LOOKS2.includes(n) || n === "timeline" ? n : LOOKS2[0];
};
function clean(c) {
  const list3 = (v) => typeof v === "string" && v ? [v] : Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  const map = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const strings2 = (v) => Object.fromEntries(Object.entries(map(v)).filter(([, x]) => typeof x === "string"));
  const night = Array.isArray(c.night) && c.night.length === 2 && c.night.every((n) => Number.isFinite(+n)) ? c.night.map((n) => (Math.floor(+n) % 24 + 24) % 24) : [0, 6];
  const p = map(c.package);
  return {
    exclude: list3(c.exclude),
    may_be_offline: list3(c.may_be_offline),
    night,
    locks: strings2(c.locks),
    covers: strings2(c.covers),
    motion: Object.fromEntries(Object.entries(map(c.motion)).map(([a, v]) => [a, list3(v)])),
    protect: (Array.isArray(c.protect) ? c.protect : []).filter((x) => x && typeof x.entity === "string").map((x) => ({ entity: x.entity, areas: list3(x.areas) })),
    package: typeof p.entity === "string" ? { entity: p.entity, camera: typeof p.camera === "string" ? p.camera : "", path: typeof p.path === "string" ? p.path : "", where: typeof p.where === "string" ? p.where : "" } : null,
    timeline: typeof c.timeline === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(c.timeline) ? c.timeline : "",
    schedule: (Array.isArray(c.schedule) ? c.schedule : []).map((s) => entry(s, list3)).filter(Boolean),
    moves: Object.fromEntries(Object.entries(map(c.moves)).filter(([, v]) => typeof v === "string" || v && typeof v.say === "string")),
    learn_moves: c.learn_moves !== false,
    store: typeof map(c.store).hush === "string" && typeof map(c.store).normal === "string" ? { hush: c.store.hush, normal: c.store.normal } : null,
    beds: c.beds === false ? false : list3(c.beds),
    // more beds than are found by themselves; false: none is one
    water_valve: typeof c.water_valve === "string" && /^(valve|switch)\./.test(c.water_valve) ? c.water_valve : "",
    low_battery: Number.isFinite(+c.low_battery) && c.low_battery !== null && c.low_battery !== "" ? +c.low_battery : 15,
    look: lookOf(c.look),
    wide: c.wide === true,
    h24: c.h24 === true ? true : c.h24 === false ? false : void 0,
    theme: c.theme === "night" || c.theme === "paper" ? c.theme : "auto",
    height: /^\s*\d+(\.\d+)?\s*$/.test(c.height) ? `${parseFloat(c.height)}px` : typeof c.height === "string" ? c.height : ""
    // a bare number: pixels
  };
}
function inRooms(opts, areas = {}) {
  const same2 = (s) => String(s).trim().toLowerCase(), by = new Map(Object.values(areas).map((a) => [same2(a.name), a.area_id])), missing = [];
  const id = (a) => {
    const x = areas[a] ? a : by.get(same2(a));
    if (!x) missing.push(a);
    return x || a;
  };
  const protect = opts.protect.map((p) => ({ ...p, areas: p.areas.map(id) })), motion = {};
  for (const [a, es] of Object.entries(opts.motion)) motion[id(a)] = [...motion[id(a)] || [], ...es];
  return { opts: { ...opts, protect, motion }, missing: [...new Set(missing)] };
}

// src/looks/flick.js
var still2 = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
var told2 = (c) => c._said?.tone === "calm" || c._said?.tone === "note" && !!c._sub?.both;
var fresh = (c) => c.hasAttribute("own") && (!c._view.open && c._lies() || !!c._trip && told2(c) && !c._stale && c._pick === null && c._scrub === null && !c._view.open && !c._view.sel && c._news.length > 0 && !c._events.some((e) => e.going));
var thrown = (c) => {
  const q = (s) => c.shadowRoot.querySelector(s);
  return c._said?.tone === "note" ? q(".slot.fill .shot") || q(".und") : q(".slot.fill") || q(".top");
};
var starts = (c, e) => fresh(c) && e.composedPath().includes(thrown(c));
function carry(c, dy) {
  const el = thrown(c), y = dy < 0 ? dy : dy / 4;
  el.style.translate = `0 ${y}px`;
  el.style.opacity = String(Math.max(0.15, 1 + y / 420));
}
function letGo(c, dy, speed, lost) {
  const note = c._said?.tone === "note", el = thrown(c), was2 = { translate: el.style.translate || "0 0", opacity: el.style.opacity || "1" };
  el.style.translate = "";
  el.style.opacity = "";
  if (lost || !(dy < -90 || dy < -24 && speed > 0.45)) {
    el.animate([was2, { translate: "0 0", opacity: "1" }], { duration: 260, easing: "cubic-bezier(.3,.75,.2,1)" });
    return;
  }
  const seen2 = () => {
    c._goAt = -1e9;
    c._click({ composedPath: () => [{ dataset: { act: "seen" } }] });
  };
  if (still2()) return seen2();
  const run2 = el.animate([was2, { translate: "0 -70%", opacity: "0" }], { duration: 220, easing: "ease-in", fill: "forwards" });
  run2.onfinish = () => {
    seen2();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      run2.cancel();
      c.shadowRoot.querySelector(note ? ".und" : "h1")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    }));
  };
}

// src/looks/one-line.js
var STYLE = `
:host([look="one-line"]) ha-card { --gold: #9A6C0C; --goldink: #1D1B18; --mark: var(--gold); --late: var(--gold); --rule: #DCD5C6; }
:host([look="one-line"]) ha-card.night { --gold: #E9B949; --goldink: #F1ECE2; --rule: #303134; }
:host([look="one-line"]) ha-card.alarm { --gold: #FFF6EE; --goldink: #FFF6EE; }
:host([look="one-line"]) .screen { height: var(--simple-status-height, min(560px, calc(100dvh - 190px))); min-height: 340px; } :host([look="one-line"]) .wide { min-height: 0; } :host([look="one-line"]:not([open])) .screen:not(:has(.slot.fill)) { height: auto; min-height: max(340px, var(--simple-status-height, min(560px, calc(100dvh - 190px)))); } :host([look="one-line"]:not([open])) .screen:not(:has(.slot.fill)) .wide { flex: 1 0 auto; } /* (large letters on a small screen: the page is as long as what it says) */ :host([look="one-line"]:not([own])) .screen { padding-bottom: 22px; } :host([look="one-line"]:not([own])) .line { margin-bottom: 10px; }
/* One typeface, two sizes: the sentence, and all the rest. */
:host([look="one-line"]) .screen { --s: min(12.2cqi, 9vh); --r: clamp(17px, 3.4cqi, 20px); padding-top: 22px; padding-bottom: 10px; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: default; }
:host([look="one-line"]) :is(.hr, .why, .saw, p.body, .also, .list li, .cap, .does, .cap button, .list .pick span) { font: 400 var(--r)/1.38 ui-serif, "New York", "Iowan Old Style", Georgia, serif; letter-spacing: -.003em; color: var(--soft); }
:host([look="one-line"]) :is(.saw, .also) b { font: inherit; color: var(--ink); margin-right: 6px; }
:host([look="one-line"]) h1 { margin-top: 0; letter-spacing: -.025em; line-height: 1.08; font-size: clamp(25px, 8.9cqi, 42px); } :host([look="one-line"]) h1.long { font-size: clamp(23px, 8cqi, 38px); } :host([look="one-line"]) h1.big { font-size: clamp(40px, 14.2cqi, 72px); line-height: 1; letter-spacing: -.035em; } :host([look="one-line"]) .alarm h1 { font-size: clamp(32px, 12.4cqi, 56px); }
/* The grey line, and the caret after its last word. A camera's words may need a second row; it stands under the sentence, so nothing over it moves. */
:host([look="one-line"]) .und { margin: 11px 0 0; position: relative; overflow-x: clip; font: 400 var(--r)/1.4 ui-serif, "New York", "Iowan Old Style", Georgia, serif; color: var(--soft); font-variant-numeric: tabular-nums; text-wrap: pretty; }
:host([look="one-line"]) .und b { font: inherit; color: var(--ink); margin-right: 5px; } :host([look="one-line"]) .und :is(.u, .o) { position: relative; background: none; color: var(--ink); font: inherit; padding: 0; margin: 0; border-radius: 4px; white-space: nowrap; } :host([look="one-line"]) .und :is(.u, .o)::after { content: ""; position: absolute; inset: -9px -3px; } :host([look="one-line"]) .und .sel { background: color-mix(in srgb, var(--ink) 12%, transparent); }
:host([look="one-line"]) .und .tail { white-space: nowrap; } :host([look="one-line"]) .und .more { display: inline-block; width: 22px; height: 1em; margin: 0; position: relative; vertical-align: baseline; } :host([look="one-line"]) .und .more::before { left: 9px; top: 0; width: 6px; height: 6px; } :host([look="one-line"]) .und .more.up::before { top: 4px; transform: scaleY(.8) rotate(-135deg); } :host([look="one-line"]) .und .more::after { content: ""; position: absolute; inset: -14px -400px -14px 2px; }
:host([look="one-line"]) .then h1 { opacity: 1; }
:host([look="one-line"]) h1 .w, :host([look="one-line"]) .night h1 .w, :host([look="one-line"]) .alarm h1 .w { background: none; color: var(--gold); padding: 0; margin: 0; text-decoration: none; }
:host([look="one-line"]) .then h1 .w, :host([look="one-line"]) .night.then h1 .w { color: inherit; } /* (nor is anything gold that has gone by: only the dot is in the hand) */
:host([look="one-line"]) h1 .w.sel, :host([look="one-line"]) .night h1 .w.sel { background: none; }
:host([look="one-line"]) :is(.why, .saw, p.body, .also) { margin: 14px 0 0; text-wrap: pretty; } :host([look="one-line"]) .also + .also { margin-top: 7px; }
/* Gold is what a finger can do something with. */
:host([look="one-line"]) :is(.u, p.body .o, .list .o, .list .u, .cap .u, .cap button, .does .u) { background: none; color: var(--goldink); font: inherit; padding: 0; margin: 0; }
/* The full stop. */
:host([look="one-line"]) .fin { white-space: nowrap; }
:host([look="one-line"]) .fs { display: inline-block; width: .22em; height: .22em; margin-left: .07em; border-radius: 50%; background: var(--gold); position: relative; vertical-align: baseline; }
:host([look="one-line"][day]) .fs { visibility: hidden; }
/* One thing under the sentence. */
:host([look="one-line"]) .slot { margin: 0; }
:host([look="one-line"]) .slot.fill { flex: 0 1 104cqi; min-height: 128px; margin: 16px 0 auto; max-height: none; } :host([look="one-line"]) .wide:has(.slot.fill) .grow { display: none; } :host([look="one-line"]) .wide { transition: padding .26s cubic-bezier(.3,.7,.2,1); }
:host([look="one-line"]) .shot { border-radius: 22px; } :host([look="one-line"][own][news]) .slot.fill, :host([look="one-line"][own][news]:not([open])) .top:not(:has(~ .slot.fill)) { touch-action: none; } /* (it can be flicked away) */ :host([look="one-line"]) .slot.fill .cap { margin: 10px 0 0; }
:host([look="one-line"]) .go { font: 500 19px/1.15 ui-serif, "New York", Georgia, serif; letter-spacing: -.01em; min-height: 58px; border-radius: 22px; }
:host([look="one-line"]) .go.quiet { box-shadow: inset 0 0 0 1px var(--faint); } :host([look="one-line"]) .go.armed { box-shadow: inset 0 0 0 2px var(--gold); }
:host([look="one-line"]) .cap { margin-bottom: 12px; } :host([look="one-line"]) .cap > button { margin-left: auto !important; }
:host([look="one-line"]) .cap b { font-weight: 400; } :host([look="one-line"]) .does { margin-top: 16px; display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: 20px; }
/* The day: there while it is measured, in the place of the one thing. */
:host([look="one-line"]) .line { position: absolute; left: var(--side); right: var(--side); bottom: 2px; pointer-events: none; }
:host([look="one-line"]) .line .marks { --hr: 46px; opacity: 0; transition: opacity .22s, --hr .36s cubic-bezier(.3,.7,.3,1); } :host([look="one-line"]:is([day], [trail])) .line .marks { --hr: 1500px; } :host([look="one-line"]:not([tone="alarm"])) .line .marks { opacity: 1; }
:host([look="one-line"]) .line .marks:not(.wide) { --a: calc(var(--hx, 100%) - var(--hr)); --b: calc(var(--hx, 100%) + var(--hr)); -webkit-mask-image: linear-gradient(90deg, transparent var(--a), #000 calc(var(--a) + 44px), #000 calc(var(--b) - 44px), transparent var(--b)); mask-image: linear-gradient(90deg, transparent var(--a), #000 calc(var(--a) + 44px), #000 calc(var(--b) - 44px), transparent var(--b)); margin: 0 -18px; border: solid transparent; border-width: 0 18px; }
:host([look="one-line"]) .marks > * { transition: opacity .22s; } :host([look="one-line"]:not([tone="alarm"], [day], [trail])) .marks > :not(.track) { opacity: 0; } :host([look="one-line"]:not([tone="alarm"], [day], [trail])) .track { background: var(--soft); opacity: .8; }
:host([look="one-line"]) .knob { visibility: hidden; transition: width .14s, height .14s, margin .14s, top .14s, box-shadow .14s; }
:host([look="one-line"][day]) .line .marks { opacity: 1; }
:host([look="one-line"][day]) .knob { visibility: visible; } :host([look="one-line"]:not([tone="alarm"]):not([day])) .knob, :host([look="one-line"]:not([tone="alarm"]):not([day])) .knob.lens { visibility: visible; top: 31.5px; width: 9px; height: 9px; margin-left: -4.5px; background: var(--soft); box-shadow: none; }
:host([look="one-line"]) :is(.hours, .name) { display: none; }
:host([look="one-line"][day]) .wide, :host([look="one-line"]:not([tone="alarm"])) .wide { padding-bottom: 66px; } /* (the line has its room at rest already: nothing moves when it comes) */ :host([look="one-line"][touch]:not([past])) .slot:not(.fill) { visibility: hidden; } /* (a finger at now: the button waits for it to be lifted) */
/* A picture and a button: the button stays at the foot, and the picture is as large under a finger as it was at rest. */
:host([look="one-line"][hand]) .slot.fill { flex: 1 1 auto; margin-bottom: 0; } :host([look="one-line"][hand]) .slot.fill .shot { flex: 0 1 104cqi; } :host([look="one-line"][hand]) .slot.fill .row { margin-top: auto; padding-top: 14px; } :host([look="one-line"][hand]) .slot.fill .cap + .row { padding-top: 0; }
:host([look="one-line"][hand]) .slot.fill:not(:has(.row)) { padding-bottom: var(--hand, 72px); } :host([look="one-line"][touch]:not([past])) .slot.fill :is(.row, .cap) { visibility: hidden; }
/* On a low screen the picture would be a strip with nobody's face in it: there the button stands beside it. */
@media (max-height: 760px) and (max-aspect-ratio: 1/1) {
  :host([look="one-line"][hand]) .slot.fill { display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) clamp(92px, 35%, 116px); column-gap: 12px; padding-bottom: 0 !important; min-height: 84px; } :host([look="one-line"][hand]) .slot.fill .shot { grid-area: 1 / 1 / 3 / 2; height: 100%; width: 100%; }
  :host([look="one-line"][hand]) .slot.fill:has(.row) .row { grid-area: 2 / 2; padding: 0; } :host([look="one-line"][hand]) .slot.fill .cap { grid-area: 1 / 2; align-self: end; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; margin: 0 4px 16px; font-size: 15px; text-align: right; } :host([look="one-line"][hand]) .slot.fill .go { font-size: 17px; padding: 8px 10px; min-height: 64px; }
}
:host([look="one-line"]) .ev.sel { box-shadow: 0 0 0 2.5px var(--bg); }
:host([look="one-line"]) .track { height: 1px; } :host([look="one-line"]) .seg.in, :host([look="one-line"]) .seg.out { top: 35.5px; height: 1px; border-radius: 0; background: var(--soft); } :host([look="one-line"]) .seg.late { top: 34.5px; height: 3px; background: var(--ink); } :host([look="one-line"]) .line .ev.bad { background: var(--ink); }
:host([look="one-line"]) .knob, :host([look="one-line"]) .knob.lens, :host([look="one-line"]) .knob.lens.small { background: var(--gold); top: 28px; width: 16px; height: 16px; margin-left: -8px; box-shadow: 0 0 0 4px var(--bg); }
:host([look="one-line"]) .knob.hoop.lens { background: transparent; top: 16.5px; width: 39px; height: 39px; margin-left: -19.5px; box-shadow: 0 0 0 2px var(--gold); }
/* Opened: all of it, a line each. No ticks: what is not in order is the sentence. */
:host([look="one-line"]) .list { margin: 14px 0 0; animation: open .24s ease-out; } @keyframes open { from { opacity: 0; translate: 0 -6px; } }
:host([look="one-line"]) .list li { display: block; padding: 0 0 7px; transition: opacity .2s; } :host([look="one-line"]) .list:has(.sel) li:not(:has(.sel)) { opacity: .5; } :host([look="one-line"]) .list li em { display: none; }
/* (a large house: the lines go on under the edge, and only they scroll) */
:host([look="one-line"][open]) .top { min-height: 0; display: flex; flex-direction: column; } :host([look="one-line"][open]) .top > * { flex: none; } :host([look="one-line"][open]) .top:has(~ .slot.fill) { flex: none; } /* (a word was touched, and a picture is there: the words keep their room) */
:host([look="one-line"][open]) .top > .list { flex: 0 1 auto; min-height: 0; overflow-y: auto; scrollbar-width: none; overscroll-behavior: contain; padding-bottom: 18px; -webkit-mask-image: linear-gradient(#000 calc(100% - 26px), transparent); mask-image: linear-gradient(#000 calc(100% - 26px), transparent); } :host([look="one-line"][open]) .grow { min-height: 0; }
/* Open, the thing at the foot is as wide as the page; on its side it has the right half, where a thumb is, and the words the left. */
@container (min-width: 560px) { :host([look="one-line"]) .slot { width: 100%; align-self: stretch; } }
@media (min-aspect-ratio: 1/1) { @container (min-width: 560px) {
  :host([look="one-line"]) .screen { --r: 17px; }
  :host([look="one-line"]) .wide, :host([look="one-line"]) .wide:has(.slot.fill) { display: flex; margin-bottom: 0; }
  :host([look="one-line"]) .wide h1:not(.big), :host([look="one-line"]) .wide:has(.slot.fill) h1:not(.big) { font-size: clamp(28px, 5.4cqi, 44px); }
  :host([look="one-line"]) .slot:not(.none), :host([look="one-line"]) .slot.fill { position: absolute; right: var(--side); bottom: 10px; width: calc(50% - 18px); }
  :host([look="one-line"]:not([own])) .slot:not(.none), :host([look="one-line"]:not([own])) .slot.fill { bottom: 22px; }
  :host([look="one-line"]) .slot.fill { top: 4px; margin: 0; transition: bottom .26s cubic-bezier(.3,.7,.2,1); } :host([look="one-line"][day]) .slot:not(.none), :host([look="one-line"]:not([tone="alarm"])) .slot:not(.none) { margin: 0; bottom: 74px; } :host([look="one-line"][day]:not([own])) .slot:not(.none), :host([look="one-line"]:not([tone="alarm"]):not([own])) .slot:not(.none) { bottom: 88px; }
  :host([look="one-line"]) .slot:not(.none):not(.fill) { width: calc(45% - 14px); } :host([look="one-line"]) .list { width: 55%; } :host([look="one-line"]) .top:has(~ .slot.fill) { width: calc(50% - 18px); }
} }
`;
var esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
var h1 = (html) => (html.match(/<h1[\s\S]*<\/h1>/) || [""])[0];
var of = (html, c) => (html.match(new RegExp(`<p class="${c}">[\\s\\S]*?</p>`)) || [""])[0];
var inner = (p) => p.replace(/^<p[^>]*>|<\/p>$/g, "");
var GOLDEN = (html) => html.replace(/([^\s<>]+)\.(<\/(?:button|span)>)?<\/h1>/, (_, last3, end = "") => `<span class="fin">${last3}<i class="fs"></i></span>${end}</h1>`);
var li = (html, more = "") => html ? `<li${more}><span>${html}</span></li>` : "";
var bare2 = (s) => s.trim().replace(/\.(<\/(?:span|button)>)*$/, "$1");
var lines = (html) => inner(of(html, "body")).split(/(?<=\.(?:<\/span>)?) (?=[A-Z<])/).filter(Boolean);
var plain = (html) => html.replace(/<[^>]+>/g, "");
var cap2 = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);
var short = (html) => {
  const s = bare2(html.replace(/<\/?span[^>]*>/g, ""));
  return s.replace(/^Lights (?:are|were) on in (.*)$/, (_, r) => `${r.replace(/(^| )the /g, "$1")} lit`).replace(/ (?:is|was) (\d+(?: |&nbsp;)?% done(?:<\/button>)?)$/, " $1").replace(/^(?:The |the )?(<button.*?<\/button>|[^<]*?) (?:is|are|was|were)( still)? on(?: in .*)?$/, "$1 on").replace(/^(?:The |the )?(<button.*?<\/button>|[^<]*?) (?:is|was)( still)? playing in .*$/, "$1 on").replace(/^A (<button[^>]*>package<\/button>|package) ha[sd] been /, "$1 ").replace(/^Your bed (?:is|was) at /, "bed at ").replace(/^The /, "").replace(/, as usual at this hour$/, "");
};
function lay(P) {
  try {
    CSS.registerProperty({ name: "--hr", syntax: "<length>", inherits: true, initialValue: "46px" });
  } catch (_) {
  }
  const { _build, _render, _gone, _now, _earlier, _later, _slot, _set, _knob, _click } = P;
  P._sub = { words: [], when: "", out: null, slid: false, page: null, sorts: [], run: null, nth: -1 };
  P._head = function(when2, words5, corner, opens) {
    this._sub.when = esc(when2);
    this._sub.words = words5.filter(Boolean).map((w) => Array.isArray(w) ? w[0] : esc(w));
    return "";
  };
  P._set = function(el, html) {
    return _set.call(this, el, el.classList?.contains("top") ? GOLDEN(html) : html);
  };
  const first = (html) => html.replace(/^(<button[^>]*>)?([a-z])/, (_, b = "", c) => b + c.toUpperCase());
  const lead = (when2) => when2 ? `<b>${cap2(when2)}</b> ` : "";
  const und = (card, html, opens = true) => {
    html = html.replace(/<button[^<]*<\/button>,/g, `<span class="tail">$&</span>`);
    const open = card._view.open === "checked", at2 = `data-act="proof" aria-expanded="${open}" aria-label="${open ? "Close what was checked" : "What was checked"}"`;
    const more = opens ? `<button class="more${open ? " up" : ""}" ${at2}></button>` : "", tail = html.match(/^([\s\S]*?)([^\s<>]+|<button[^<]*<\/button>)$/);
    return `<div class="und">${more && tail ? `${tail[1]}<span class="tail">${tail[2]}${more}</span>` : html + more}</div>`;
  };
  const join = (l) => l.filter(Boolean).map((x, i) => i ? x.replace(/^(?:Every|No)(?=one\b|body\b)/, (w) => w.toLowerCase()) : x).join(", ");
  const came = (card, now, h12) => {
    const at2 = card._said?.package?.since, l = card._trip ? [] : card._marks.filter((m) => !(at2 && Math.abs(m.box - at2) < 5)), o = { h12, now, each: true };
    card._sub.sorts = [];
    if (!l.length) return "";
    const word = (list3, t) => {
      const keys = list3.map((m) => m.key).reverse();
      card._sub.sorts.push(keys);
      return `<button class="u" data-act="fresh" data-k="${esc(keys[0])}">${esc(t)}</button>`;
    };
    if (l.length === 1) return word(l, `${bare2(card._there(l[0], now, { h12 }, true).t).replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase())} ${byDay(l, now, card._world.tz)[0].day}`);
    const few = (bits, list3, n) => {
      if (bits.length <= n) return bits;
      const top = foremost(bits).slice(0, n - 1), rest = list3.filter((m) => !top.some((b) => b.list.includes(m)));
      return [...top, { text: `${rest.length} more`, list: rest }];
    };
    const days = byDay(l, now, card._world.tz).map((d) => ({ ...d, bits: kinds(d.list, o) })), full = days.reduce((n, d) => n + d.bits.length, 0) > 3;
    return days.map((d, i) => `${few(d.bits, d.list, days.length < 2 ? 3 : full ? 2 - i : 3).map((b) => word(b.list, b.text)).join(days.length < 2 ? ", " : " and ")} ${d.day}`).join(", ");
  };
  const nth = (card, key2) => {
    const l = card._sub.run, i = l && card._drag === null && l[card._sub.nth] === key2 ? card._sub.nth : -1;
    return i < 0 || l.length < 2 ? "" : `<button class="u" data-act="before" data-k="${esc(l[(i + 1) % l.length])}" aria-label="${i + 1} of ${l.length}. Show ${i + 1 < l.length ? "the one before" : "the last one"}">${i + 1} of ${l.length}</button>`;
  };
  const lies = (card) => {
    const open = card._view.open;
    card._view.open = null;
    try {
      return card._lies();
    } finally {
      card._view.open = open;
    }
  };
  const all = (card, said, now, html) => {
    const n = card._next?.first, news = card._news || [], trip2 = card._trip;
    const why = said.tone === "note" ? plain(of(html, "why")).split(/(?<=\.) /).slice(1) : [], body = lines(html), on_ = card._sub.words.filter((w) => !/^Out |^since /.test(plain(w)));
    const rows = card._checked(said, true).replace(/^<ul class="list">|<\/ul>$/g, "").replace(/ · /g, ", ").replace(/\.<\/span><\/li>/g, "</span></li>");
    const next2 = n && !trip2?.out && said.tone === "calm" ? `${esc(cap2(n.say))} ${/^around /.test(n.at) ? "" : "at "}${n.at}` : "", put = trip2 && news.length && said.tone === "calm" ? `<button class="u" data-act="seen">Clear what is new</button>` : lies(card) ? `<button class="u" data-act="seen">Put the picture of the package away</button>` : trip2 && news.length ? `<button class="u" data-act="fresh">${bare2(plain(card._tripTitle(said, now, { h12: true })))}</button>` : "";
    const away2 = put && said.tone === "note" && trip2 && !news.some((e) => e.going) ? `<button class="u" data-act="seen">Clear what is new</button>` : "";
    return `<ul class="list">${why.map((x) => li(bare2(x))).join("")}${card._missing(said)}${[...body, body.length || said.tone === "note" ? cap2(join(on_)) : ""].map((x) => li(bare2(x))).join("")}${rows}${li(next2)}${li(put)}${li(away2)}</ul>`;
  };
  const last3 = (card, now, o) => {
    const e = card._events[card._chosen()], pick = card._pick;
    if (!e || e.cleared) return null;
    card._pick = e.key;
    const at2 = card._picked(now, o)?.when || "";
    card._pick = pick;
    const s = card._shot(e, false, card._world.tz, o), shot = s.shot ? { ...s.shot, line: "", of: e.key } : null;
    return { grey: `${lead(at2.replace(/^(\d+:\d+) [AP]M$/, "$1"))}${shot ? esc(shot.what) : s.say}`, shot };
  };
  P._gone = function(said, nx, now, o) {
    const open = this._view.open, [h, s] = _gone.call(this, said, nx, now, o), x = this._sub, v = this._view, news = this._news;
    if (open && !v.open && this._trip) v.open = open;
    let grey = join([x.words[0]?.replace(/^Out since /, "Since "), ...lines(h).map(short), ...x.words.slice(1)]);
    if (s?.shot || s && !s.keys?.length && !s.step && s.say) {
      const i = this._chosen(), e = this._events[i], pick = this._pick;
      let at2 = "";
      if (e) {
        this._pick = e.key;
        at2 = this._picked(now, o)?.when || "";
        this._pick = pick;
      }
      const what = s.shot ? s.shot.line : s.say;
      s.shot ? s.shot.line = "" : s.say = "";
      if (at2 && news.length) grey = what ? `${lead(at2.replace(/^(\d+:\d+) [AP]M$/, "$1"))}${what}` : join([`<b style="margin:0">${cap2(at2.replace(/^(\d+:\d+) [AP]M$/, "$1"))}</b>`, ...lines(h).map(short), x.words[x.words.length - 1]]);
    }
    if (v.note) grey = esc(v.note.replace(/\.$/, ""));
    const head = h1(h) + und(this, grey);
    if (v.note && !v.open && !v.sel && s && !s.shot && !s.keys?.length && !s.step) {
      const l = news.length ? last3(this, now, o) : null;
      if (l?.shot) return [head, { ...s, shot: l.shot }];
    }
    if (v.open !== "checked") return [head, news.length && !this.hasAttribute("own") && !this._stale && !news.some((e) => e.going) && !s?.keys?.length && !s?.step ? { say: "", keys: [], ...s, link: ["seen", "Clear"] } : s];
    return [head + all(this, said, now, h), s?.keys?.length || s?.step || /^didnt:/.test(v.sel || "") ? s : null];
  };
  P._now = function(said, nx, now, o) {
    const was2 = _now.call(this, said, nx, now, o), h = was2[0], v = this._view, x = this._sub, held = !!x.when;
    let s = was2[1];
    x.both = false;
    if (said.tone === "alarm") return [h1(h) + und(this, bare2(plain(of(h, "body"))), false), s];
    const temp = x.words[x.words.length - 1], busy = lines(h).map(short), who = x.words[0], some = x.words.slice(1, -1).filter((w) => /offline/.test(plain(w)));
    let grey = held ? `${lead(x.when)}${temp || ""}` : said.tone === "note" ? bare2(plain(of(h, "why")).split(/(?<=\.) (?=[A-Z])/)[0] || "") || join(x.words) : join([...busy, came(this, now, o.h12), ...busy.length ? [] : [who], ...some, x.words.length > 1 ? temp : ""]);
    const live = !this._stale && this._hass.connected !== false, l = said.tone === "note" && live && !held && this._trip && this._news.length && !v.open && !v.sel ? last3(this, now, o) : null;
    if (l) {
      const why = bare2(plain(of(h, "why")).split(/(?<=\.) (?=[A-Z])/)[0] || "");
      x.both = true;
      grey = `${why ? `${why}. ` : ""}${l.grey}`;
      if (l.shot) s = { say: "", keys: [], ...s, shot: l.shot };
      if (!this.hasAttribute("own") && !this._news.some((e) => e.going) && !s?.link) s = { say: "", keys: [], ...s, link: ["seen", "Clear"] };
    }
    if (v.note) grey = esc(v.note.replace(/\.$/, ""));
    const head = h1(h) + und(this, first(grey), !this._stale && !held);
    if (v.open === "list") return [head + this._list(said), s];
    if (v.open !== "checked") return [head, s];
    return [head + all(this, said, now, h), s?.keys?.length || s?.step || /^didnt:/.test(v.sel || "") ? s : null];
  };
  P._earlier = function(said, T, now, o, held, at2) {
    const [h, s] = _earlier.call(this, said, T, now, o, held, at2), x = this._sub, what = s?.shot ? s.shot.line : s && !s.keys.length ? s.say : "";
    if (s?.shot) s.shot.line = "";
    const rest = what ? what.replace("</b> \xB7 ", "</b> ").replace(/<b>/g, "<b>") : first(join([!held && !at2 && said.tone === "note" ? bare2(plain(of(h, "why"))) : "", ...lines(h).map(short), ...x.words]));
    let when2 = x.when, tell2 = rest;
    if (what && /<b>/.test(rest)) {
      const e = this._events.find((v) => v.key === s.shot?.of) || at2, pick = this._pick;
      tell2 = rest.replace(/<b>.*?<\/b> ?/, "");
      if (e) {
        this._pick = e.key;
        when2 = this._picked(now, o)?.when || when2;
        this._pick = pick;
      } else when2 = rest.match(/<b>(.*?)<\/b>/)[1];
    }
    return [h1(h) + und(this, `${lead(when2)}${[tell2, nth(this, held?.key)].filter(Boolean).join(/[.!?]$/.test(tell2) ? " " : ", ")}`, false), s && !s.shot && !s.keys.length ? null : s];
  };
  P._later = function(nx, T, o) {
    const r = _later.call(this, nx, T, o);
    const b = of(r[0], "body") || of(r[0], "why");
    return [h1(r[0]) + und(this, `${lead(this._sub.when)}${b ? bare2(inner(b)) : ""}`, false), r[1]];
  };
  P._slot = function(s, off) {
    if (s?.link && !this._view.armed && s.keys?.some((k) => k.move)) s = { ...s, say: "", link: null };
    if (s?.shot && !s.shot.of) s = { ...s, shot: { ...s.shot, of: this._events[this._chosen()]?.key } };
    if (s?.after) s = { ...s, after: s.after.replace("Silence for 10 minutes", "Silence for 10 min").replace("</button> \xB7 <button", "</button><button") };
    const v = this._view, note = v.note;
    if (note) v.note = "";
    try {
      return _slot.call(this, s, off);
    } finally {
      v.note = note;
    }
  };
  P._click = function(e) {
    const { act, k } = e.composedPath().find((n) => n.dataset && n.dataset.act)?.dataset || {};
    if (act === "fresh" || act === "before") {
      const l = this._news;
      if (this._trip && l.length) this._choose(l[l.length - 1].key);
      else {
        const m = this._marks.find((x) => x.key === k);
        if (m) {
          if (act === "fresh") this._sub.run = this._sub.sorts.find((s) => s[0] === k) || null;
          this._sub.nth = (this._sub.run || []).indexOf(k);
          this._view.open = null;
          this._with = null;
          this._scrub = m.on;
          this._held = this._aim = m.key;
          this._letGo();
          this._refresh();
        }
      }
      return;
    }
    if (act === "seen" && this._view.open) {
      if (!this._settled(performance.now())) return;
      this._view.open = null;
      this._goAt -= 1e3;
    }
    return _click.call(this, e);
  };
  P._knob = function(x, width, how, who, zoom) {
    this._knobWas = who === "finger" && this._knobWas?.who !== "finger" && !this._sub.home ? null : this._knobWas;
    this._sub.home = this._drag !== null && !!this._homed;
    const face = this._trip ? null : this.shadowRoot.querySelector(".ev.face.held"), mid = face ? parseFloat(face.style.left) : NaN, on = Math.abs(mid - x) < 9;
    _knob.call(this, on ? mid + (x - mid) / 4 : x, width, how, who, zoom);
    if (who === "now") this.shadowRoot.querySelector(".marks").style.setProperty("--hx", `${(x + 18).toFixed(1)}px`);
    const near = on || this._trip && this._pick !== null && this.shadowRoot.querySelector(".ev.held:not(.bare)") && (this._spots || []).some((s) => Math.abs(s.x - x) < 7);
    this.shadowRoot.querySelector(".knob").classList.toggle("hoop", !!near);
  };
  const fly = (el, from, ms) => {
    if (!el?.animate || !from?.width || still2()) return;
    const to = el.getBoundingClientRect();
    if (!to.width) return;
    const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2, k = from.width / to.width;
    el.animate([{ translate: `${x}px ${y}px`, scale: k }, { translate: "0px 0px", scale: 1 }], { duration: ms, easing: "cubic-bezier(.3,.75,.2,1)" });
  };
  P._reels = function() {
    return !!this._sub.out && this._scrub !== null;
  };
  P._render = function(...a) {
    const root = this.shadowRoot, q = (s) => root.querySelector(s), x = this._sub, from = q(x.out ? ".knob" : ".fs")?.getBoundingClientRect(), r = _render.apply(this, a);
    if (!x.met && q(".fs")) {
      x.met = true;
      if (!still2() && !q(".go")) {
        x.hello = true;
        setTimeout(() => {
          x.hello = false;
          this._refresh();
        }, 380);
      }
    }
    const out = this._drag !== null || this._scrub !== null || this._pick !== null || !!x.hello;
    this.toggleAttribute("trail", !!this._trip && !!this._news?.length && this._said?.tone !== "alarm" && !this._stale);
    if (this._drag === null && this._scrub === null && this._pick === null) {
      const row = q(".slot.fill .row"), hand = !!row && !!q(".slot.fill .shot");
      this.toggleAttribute("hand", hand);
      if (hand) q(".slot").style.setProperty("--hand", `${(row.offsetHeight + (q(".slot .cap")?.offsetHeight || 0)).toFixed(0)}px`);
    }
    if (out !== x.out) {
      const first2 = x.out === null;
      x.out = out;
      this.toggleAttribute("day", out);
      if (!first2) fly(q(out ? ".knob" : ".fs"), from, out ? 260 : 380);
    }
    return r;
  };
  P._build = function(...a) {
    const r = _build.apply(this, a), page = this.shadowRoot.querySelector(".screen");
    if (this._sub.page === page) return r;
    this._sub.page = page;
    let g2 = null;
    const row = () => this.shadowRoot.querySelector(".line").getBoundingClientRect(), shows = () => this.hasAttribute("day") || this.hasAttribute("trail"), onLine = (y) => shows() && !this._sub.hello && y > row().top - 6;
    const went = (d) => {
      const m = Math.abs(d);
      return m <= 9 ? 0 : d - Math.sign(d) * 9 * Math.exp((9 - m) / 24);
    };
    const to = (x) => {
      const l = row();
      if (g2.abs) return x;
      const b = page.getBoundingClientRect(), a2 = Math.max(0, b.left) + 12, z = Math.min(innerWidth, b.right) - 12, k = (room2, way2) => Math.min(2.2, Math.max(1, room2 / Math.max(1, way2)));
      const v = g2.at + went(x - g2.x) * (x < g2.x ? k(g2.at - l.left, g2.x - a2) : k(l.right - g2.at, z - g2.x));
      if (v < l.left || v > l.right) {
        g2.x = x;
        g2.at = v < l.left ? l.left : l.right;
      }
      return Math.min(l.right, Math.max(l.left, v));
    };
    const begin = (x, t) => {
      const k = this.shadowRoot.querySelector(".knob").getBoundingClientRect(), l = row();
      g2.mode = "time";
      this._sub.slid = true;
      this._sub.run = null;
      g2.abs = onLine(g2.y);
      g2.at = k.width ? Math.min(l.right, Math.max(l.left, k.left + k.width / 2)) : l.right;
      try {
        page.setPointerCapture(g2.id);
      } catch (_) {
      }
      this._drag = g2.id;
      this._stop = null;
      this._at = null;
      this._met = /* @__PURE__ */ new Set();
      this._rest = null;
      this._scrubTo(to(x), t);
      this._fetch();
    };
    page.addEventListener("pointerdown", (e) => {
      if (!this._world || e.button > 0 || g2 || e.pointerType === "touch" && (e.clientX < 14 || e.clientX > innerWidth - 14)) return;
      this._sub.slid = false;
      g2 = { id: e.pointerId, x: e.clientX, y: e.clientY, y0: e.clientY, mode: "", flick: starts(this, e), trail: [] };
    });
    page.addEventListener("pointermove", (e) => {
      if (!g2 || e.pointerId !== g2.id) return;
      const dx = e.clientX - g2.x, dy = e.clientY - g2.y0;
      if (!g2.mode && Math.abs(dx) > 9 && Math.abs(dx) >= Math.abs(dy)) {
        if (this._said?.tone === "alarm" && this._scrub === null) g2.mode = "none";
        else begin(e.clientX, e.timeStamp);
      } else if (!g2.mode && dy < -9 && g2.flick) {
        g2.mode = "away";
        this._sub.slid = true;
        try {
          page.setPointerCapture(g2.id);
        } catch (_) {
        }
      } else if (!g2.mode && Math.abs(dy) > 12) g2.mode = "none";
      if (g2.mode === "time") this._scrubTo(to(e.clientX), e.timeStamp);
      if (g2.mode === "away") {
        g2.trail.push([e.timeStamp, e.clientY]);
        while (g2.trail.length > 2 && e.timeStamp - g2.trail[0][0] > 90) g2.trail.shift();
        carry(this, dy);
      }
    });
    const end = (e) => {
      if (!g2 || e.pointerId !== g2.id) return;
      const { mode, y0, trail } = g2;
      g2 = null;
      if (mode === "time") this._lift();
      if (mode === "away") {
        const a2 = trail[0];
        letGo(this, e.clientY - y0, a2 && e.timeStamp > a2[0] ? (a2[1] - e.clientY) / (e.timeStamp - a2[0]) : 0, e.type !== "pointerup");
      }
    };
    page.addEventListener("pointerup", end);
    page.addEventListener("pointercancel", end);
    page.addEventListener("lostpointercapture", (e) => {
      if (e.target === page) end(e);
    });
    page.addEventListener("contextmenu", (e) => {
      e.preventDefault();
    });
    page.addEventListener("dragstart", (e) => e.preventDefault());
    page.addEventListener("touchmove", (e) => {
      if (g2 && (g2.mode === "time" || g2.mode === "away") && e.cancelable) e.preventDefault();
    }, { passive: false });
    page.addEventListener("click", (e) => {
      if (this._sub.slid) {
        this._sub.slid = false;
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);
    page.addEventListener("click", (e) => {
      if (!this._world) return;
      if (this._scrub === null && this._pick === null) {
        const x = e.clientX - row().left, s = this.hasAttribute("trail") && onLine(e.clientY) && !this._stale ? [...this._spots || []].sort((a2, b) => Math.abs(a2.x - x) - Math.abs(b.x - x))[0] : null;
        if (s && Math.abs(s.x - x) <= 24) {
          this._stop = null;
          this._at = null;
          this._sub.run = null;
          this._choose(s.key, s.dot || null);
        }
        return;
      }
      if (onLine(e.clientY)) {
        this._sub.run = null;
        this._stop = null;
        this._at = null;
        this._met = /* @__PURE__ */ new Set();
        this._scrubTo(e.clientX, performance.now());
        this._letGo();
        this._refresh();
        return;
      }
      if (!e.composedPath().some((n) => n.dataset && n.dataset.act)) this._letGo(0);
    });
    return r;
  };
}

// src/looks/pages.js
var V = `:host([look="pages"])`;
var R = `:host([look="pages"][ruler])`;
var G = `:host([look="pages"][paging])`;
var STYLE2 = `
/* The page slides from edge to edge, and nothing it slides past makes the page itself wider. */
${G} ha-card { overflow: visible; overflow-x: clip; margin-left: calc(-1 * var(--el, 0px)); margin-right: calc(-1 * var(--er, 0px)); padding-left: var(--el, 0px); padding-right: var(--er, 0px); }
${V} .screen { touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
${G} .wide { will-change: transform; }
${V} .leaf { position: absolute; pointer-events: none; } ${V} .leaf .shot img { animation: none; }
${V} .leaf h1 { opacity: 1; } ${V} .leaf.past h1 { opacity: .82; } ${G} .shot img { animation: none; }

/* The words in the corner are gestures now. They are still there for a keyboard and for VoiceOver. */
:host([look="pages"][own]) .corner, ${V} .corner:not([data-act=seen]) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } :host([look="pages"][own]) .when .corner::after, ${V} .when .corner:not([data-act=seen])::after { content: none; } /* (where a card shares its page nothing is flicked: there "Clear" is a word) */
:host([look="pages"][own][news]) .slot.fill, :host([look="pages"][own][news]:not([open])) .top:not(:has(~ .slot.fill)) { touch-action: none; }
/* The caret turns over where it stands: what opened the list closes it. */
${V} .more.up::before { top: 9px; transform: scaleY(.8) rotate(-135deg); }
${V} .saw b { margin-right: 6px; }

/* The dots, and the line they open into. */
${V} .line { height: 60px; cursor: default; margin-top: 2px; } ${V}[tone="alarm"]:not([past]) .line { height: 6px; pointer-events: none; }
${V} .marks, ${V} .hours { top: -11px; bottom: 11px; } ${V} .knob { margin-top: -11px; }
${V} .marks { opacity: 0; transform: scaleX(.35); transition: opacity .16s, transform .3s cubic-bezier(.2,.8,.2,1); }
${V} .knob { opacity: 0; transition: opacity .16s, top .15s, width .15s, height .15s, margin-left .15s; }
${V} .hours { opacity: 0; } ${V} .name { display: none; }
${R} .marks { opacity: 1; transform: none; } ${R} .knob { opacity: 1; } ${R} .hours { opacity: 1; }
.dots { display: none; } ${V} .dots { display: block; inset: 0; }
${V} .dots i { position: absolute; left: 0; top: 25px; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--faint); transform: translateX(var(--x)) scale(var(--s, 1)); opacity: var(--o, 1);
  transition: transform .32s cubic-bezier(.2,.8,.2,1), opacity .2s, background-color .2s, box-shadow .2s; }
${V} .dots i.old { --s: .65; }
${V} .dots i.soon { background: transparent; box-shadow: inset 0 0 0 1.4px var(--faint); }
${V} .dots i.bad { background: var(--late); }
${V} .dots i.now { background: var(--soft); } ${V} .dots i.now.bad { background: var(--late); }
${V} .dots i.on { background: var(--ink); --s: 1.15; box-shadow: none; } ${V} .dots i.on.bad { background: var(--late); }
${V} .dots i.new { --s: 0; }
${R} .dots i { opacity: 0; }
@media (prefers-reduced-motion: reduce) { ${V} .marks, ${V} .dots i { transition: opacity .16s; } }
`;
var esc2 = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
function lay2(P) {
  const { _build, _render, _head, _shot } = P, mine3 = /* @__PURE__ */ new WeakMap(), of2 = (c) => {
    let s = mine3.get(c);
    if (!s) mine3.set(c, s = { g: null, dots: /* @__PURE__ */ new Map() });
    return s;
  };
  const LEARNT = "simple-status-pages";
  const face = (c) => {
    if (!c._trip || c._said?.tone !== "calm") return null;
    const p = c._pick;
    c._pick = null;
    const e = c._events[c._chosen()];
    c._pick = p;
    return e && !e.cleared ? e.key : null;
  };
  function pages(c) {
    const now = c._clock(), tr = c._trip, top = face(c), last3 = [...c._events].reverse().find((e) => !e.going)?.key, l = [];
    if (tr) {
      for (const e of c._events) if (!e.going && (e.key !== top || e.key !== last3 || e.key === c._pick)) l.push({ key: e.key, t: e.t, bad: e.kind === "danger", old: !!e.cleared, e });
    } else for (const e of c._marks || []) l.push({ key: e.key, t: e.on, bad: e.kind === "danger", e });
    const late = c._late(now) || [], over = c._trail?.open ? late.slice(0, -1) : late, all = tr ? c._events : c._marks || [];
    for (const [, , a, b] of over) if (!all.some((e) => e.kind === "danger" && (e.on ?? e.t) > a - 1800 && (e.on ?? e.t) < b + 1800)) l.push({ key: `late ${a}`, t: a, at: (a + b) / 2, a, b, bad: true });
    l.sort((p, q) => p.t - q.t);
    l.push({ key: "now", t: now, now: true, bad: c._said?.tone === "note" });
    return l;
  }
  function stand(c, l) {
    const T = c._scrub, key2 = c._trip ? T === null ? c._pick : null : c._held, i = T === null && c._pick === null ? l.findIndex((p) => p.now) : key2 !== null ? l.findIndex((p) => p.key === key2) : l.findIndex((p) => p.at && T >= p.a - 1 && T <= p.b + 1);
    if (i >= 0) return { i, before: i - 1, after: i + 1 };
    const t = T ?? c._clock(), a = l.findIndex((p) => p.t > t);
    return { i: -1, before: (a < 0 ? l.length : a) - 1, after: a < 0 ? l.length : a };
  }
  const beside = (c, l, dir) => {
    const at2 = stand(c, l);
    return (dir > 0 ? l[at2.before] : l[at2.after]) || null;
  };
  const keep = (c) => ({ p: c._pick, s: c._scrub, h: c._held, w: c._with, v: { ...c._view }, cleared: c._cleared, shut: c._shut, handed: { ...c._handed || {} } });
  const back = (c, k) => {
    c._pick = k.p;
    c._scrub = k.s;
    c._held = k.h;
    c._with = k.w;
    for (const n of ["sel", "open", "note", "more"]) c._view[n] = k.v[n];
    c._cleared = k.cleared;
    c._shut = k.shut;
    c._handed = k.handed;
  };
  function turn(c, p) {
    const v = c._view;
    v.sel = null;
    v.open = null;
    v.note = "";
    v.more = null;
    c._with = null;
    c._stop = null;
    c._pick = null;
    c._held = null;
    c._scrub = null;
    if (p.now) return;
    if (p.at) c._scrub = p.at;
    else if (c._trip) c._pick = p.key;
    else {
      c._scrub = p.t;
      c._held = p.key;
    }
  }
  const load2 = (c, l) => {
    const at2 = stand(c, l);
    for (const p of [l[at2.before - 1], l[at2.before], l[at2.after]]) {
      const u = p?.e && c._picOf(p.e)?.url;
      if (u && !c._ready.has(u)) {
        const i = new Image();
        i.src = u;
        c._ready.set(u, i);
      }
    }
  };
  const wide = (c) => c.shadowRoot.querySelector(".wide:not(.leaf)");
  const put = (el, x) => {
    el.style.transform = x ? `translate3d(${x.toFixed(1)}px,0,0)` : "";
  };
  function lift(c, g2) {
    const page = (c._page || document.documentElement).getBoundingClientRect(), box = c.getBoundingClientRect(), card = c.shadowRoot.querySelector("ha-card"), w = wide(c);
    card.style.setProperty("--el", `${Math.max(0, box.left - page.left)}px`);
    card.style.setProperty("--er", `${Math.max(0, page.right - box.right)}px`);
    g2.mode = "page";
    g2.wide = page.width;
    g2.from = keep(c);
    g2.list = pages(c);
    g2.at = stand(c, g2.list).i;
    g2.dir = 0;
    g2.x = 0;
    clearTimeout(c._back);
    c.setAttribute("paging", "");
    load2(c, g2.list);
    const l = g2.leaf = w.cloneNode(true);
    l.classList.add("leaf");
    l.classList.toggle("past", card.classList.contains("then"));
    for (const n of ["--shot", "--said"]) {
      const v = card.style.getPropertyValue(n);
      if (v) l.style.setProperty(n, v);
      card.style.removeProperty(n);
    }
    clearTimeout(of2(c).shut);
    of2(c).open = false;
    l.setAttribute("aria-hidden", "true");
    l.querySelectorAll("[data-act]").forEach((b) => {
      b.removeAttribute("data-act");
      b.tabIndex = -1;
    });
    l.querySelectorAll("img").forEach((i) => i.decoding = "sync");
    Object.assign(l.style, { left: `${w.offsetLeft}px`, top: `${w.offsetTop}px`, width: `${w.offsetWidth}px`, height: `${w.offsetHeight}px` });
  }
  function drag(c, g2, x) {
    const dir = Math.sign(x) || g2.dir || 1, w = wide(c);
    if (dir !== g2.dir) {
      if (g2.dir) {
        back(c, g2.from);
        g2.leaf.remove();
      }
      g2.dir = dir;
      g2.to = beside(c, g2.list, dir);
      if (g2.to) {
        turn(c, g2.to);
        c._shown = null;
        w.after(g2.leaf);
      }
      c._render(false);
    }
    g2.x = g2.to ? x : Math.sign(x) * 70 * (1 - Math.exp(-Math.abs(x) / 180));
    put(w, g2.to ? g2.x - dir * g2.wide : g2.x);
    if (g2.to) put(g2.leaf, g2.x);
    dots(c);
  }
  function settle(c, g2, speed) {
    const far = Math.abs(g2.x) / g2.wide, go = !!g2.to && (speed * g2.dir > 0.25 || far > 0.33 && speed * g2.dir > -0.15), w = wide(c), dir = g2.dir;
    const a = g2.to ? g2.x - dir * g2.wide : g2.x, to = g2.to && !go ? -dir * g2.wide : 0, time = still2() ? 1 : Math.min(420, Math.max(240, Math.abs(to - a) / Math.max(1, Math.abs(speed) * 1e3) * 2600)), how = { duration: time, easing: "cubic-bezier(.2,.85,.25,1)", fill: "forwards" };
    g2.mode = "rest";
    g2.go = go;
    if (go) {
      c._feel(!!g2.to.now);
      try {
        localStorage.setItem(LEARNT, "1");
      } catch (_) {
      }
      if (c._scrub === null && c._pick === null) c._due = 0;
      else c._letGo();
    } else if (c._due) c._letGo();
    const run2 = [w.animate([{ transform: `translate3d(${a}px,0,0)` }, { transform: `translate3d(${to}px,0,0)` }], how)];
    if (g2.to) run2.push(g2.leaf.animate([{ transform: `translate3d(${g2.x}px,0,0)` }, { transform: `translate3d(${go ? dir * g2.wide : 0}px,0,0)` }], how));
    g2.end = () => {
      if (g2.over) return;
      g2.over = true;
      if (!go && g2.to) {
        back(c, g2.from);
        c._shown = null;
      }
      put(w, 0);
      if (!go) c._render(false);
      run2.forEach((r) => r.cancel());
      g2.leaf.remove();
      if (of2(c).g === g2) of2(c).g = null;
      c.removeAttribute("paging");
      c._render(false);
      load2(c, pages(c));
    };
    run2[0].finished.then(g2.end, () => {
    });
    dots(c);
  }
  function apart3(xs, a, b, gap) {
    const r = [...xs];
    for (let i = 0; i < r.length; i++) r[i] = Math.max(r[i], i ? r[i - 1] + gap : a);
    for (let i = r.length - 1; i >= 0; i--) r[i] = Math.min(r[i], i < r.length - 1 ? r[i + 1] - gap : b);
    return r;
  }
  function dots(c) {
    const root = c.shadowRoot, line = root.querySelector(".line"), s = of2(c), g2 = s.g?.list ? s.g : null;
    let box = line?.querySelector(".dots");
    if (!line || !c._world) return;
    if (!box) {
      box = document.createElement("div");
      box.className = "dots";
      line.append(box);
    }
    const hold = g2 && (g2.mode === "page" || !g2.go), l = hold ? g2.list : pages(c), at2 = hold ? g2.to && Math.abs(g2.x) > g2.wide / 2 ? g2.list.indexOf(g2.to) : g2.at : stand(c, l).i;
    const ruler = c._drag !== null || s.open || at2 < 0 && !g2, W = c._box?.width || line.clientWidth, n = l.length, range = c._range(c._clock()), spots = new Map((c._trip ? c._spots || [] : c._dots || []).map((d) => [d.key, d.x]));
    if (c.hasAttribute("ruler") !== ruler) c.toggleAttribute("ruler", ruler);
    const quiet2 = c._said?.tone === "alarm", seen2 = /* @__PURE__ */ new Set(), xs = l.map((p) => p.now && (c._trip || c._ended) ? W - 5 : spots.get(p.key) ?? (p.t - range.start) / Math.max(1, range.end - range.start) * W), till = c._trip ? xs : l.map((p) => (p.t - range.start) / Math.max(1, c._clock() - range.start) * (W - 5)), rest = apart3(till, 5, W - 5, Math.min(13, (W - 10) / Math.max(1, n - 1)));
    l.forEach((p, i) => {
      let d = s.dots.get(p.key), born = !d;
      if (born) {
        d = document.createElement("i");
        s.dots.set(p.key, d);
        box.append(d);
      }
      seen2.add(p.key);
      const x = ruler ? xs[i] : rest[i], how = [i === at2 ? "on" : "", p.old ? "old" : "", p.soon ? "soon" : "", p.bad ? "bad" : "", p.now ? "now" : ""].filter(Boolean).join(" ");
      d.style.setProperty("--x", `${x.toFixed(1)}px`);
      d.style.setProperty("--o", quiet2 ? "0" : "1");
      d.className = how;
      d._x = x;
      if (born && s.drawn && d.animate && !still2()) d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    });
    for (const [k, d] of s.dots) if (!seen2.has(k)) {
      d.remove();
      s.dots.delete(k);
    }
    s.drawn = true;
  }
  function tap(c, x) {
    const l = pages(c), W = c.shadowRoot.querySelector(".line").getBoundingClientRect(), px = x - W.left, s = of2(c), near = l.map((p2) => ({ p: p2, d: Math.abs((s.dots.get(p2.key)?._x ?? 1e4) - px) })).sort((a, b) => a.d - b.d)[0], p = near && near.d < 20 ? near.p : l.find((q) => q.now);
    if (!p || c._said?.tone === "alarm") return;
    if (l.indexOf(p) !== stand(c, l).i) return glide(c, p, l);
    s.open = true;
    clearTimeout(s.shut);
    s.shut = setTimeout(() => {
      s.open = false;
      dots(c);
    }, 8e3);
    c._faces = true;
    c._refresh();
    dots(c);
  }
  function glide(c, p, l = pages(c)) {
    const s = of2(c), at2 = stand(c, l), i = l.indexOf(p);
    if (i < 0 || i === at2.i) return;
    const g2 = s.g = { trail: [] };
    lift(c, g2);
    g2.dir = i < (at2.i < 0 ? at2.after : at2.i) ? 1 : -1;
    g2.list = l;
    g2.to = p;
    turn(c, p);
    c._shown = null;
    wide(c).after(g2.leaf);
    c._render(false);
    settle(c, g2, g2.dir);
  }
  P._build = function(...a) {
    const r = _build.apply(this, a), c = this, s = of2(c), screen = c.shadowRoot.querySelector(".screen"), line = c.shadowRoot.querySelector(".line");
    if (s.built === screen) return r;
    s.built = screen;
    const close = () => {
      if (!s.took) return;
      s.took = false;
      s.open = false;
      clearTimeout(s.shut);
      c._refresh();
    };
    line.addEventListener("pointerup", close);
    line.addEventListener("pointercancel", close);
    const slide2 = (e) => {
      const g2 = s.g;
      clearTimeout(g2.wait);
      s.g = null;
      c._drag = e.pointerId;
      c._stop = null;
      c._at = null;
      c._met = /* @__PURE__ */ new Set();
      c._rest = null;
      c._hold();
      c._scrubTo(e.clientX, e.timeStamp);
      c._fetch();
    };
    screen.addEventListener("pointerdown", (e) => {
      if (!c._world || e.button > 0 || c._drag !== null || e.isPrimary === false) return;
      s.g?.end?.();
      clearTimeout(s.hint);
      s.hinted?.cancel();
      const g2 = { id: e.pointerId, x0: e.clientX, y0: e.clientY, mode: "", trail: [], flick: starts(c, e) };
      if (e.composedPath().includes(line)) {
        if (c.hasAttribute("ruler")) {
          s.took = true;
          clearTimeout(s.shut);
          return;
        }
        e.stopPropagation();
        try {
          line.setPointerCapture(e.pointerId);
        } catch (_) {
        }
        g2.mode = "dots";
        g2.wait = setTimeout(() => {
          if (s.g === g2) slide2({ pointerId: g2.id, clientX: g2.last ?? g2.x0, timeStamp: performance.now() });
        }, 180);
      } else if (e.pointerType !== "mouse" && (e.clientX < 14 || e.clientX > innerWidth - 14)) return;
      s.g = g2;
    }, true);
    screen.addEventListener("pointermove", (e) => {
      const g2 = s.g;
      if (!g2 || g2.id !== e.pointerId || g2.mode === "rest") return;
      const x = e.clientX - g2.x0, y = e.clientY - g2.y0;
      g2.last = e.clientX;
      if (g2.mode === "dots") {
        if (Math.abs(x) > 5) slide2(e);
        return;
      }
      if (!g2.mode) {
        if (y < -9 && -y > Math.abs(x) && g2.flick) {
          g2.mode = "off";
          g2.y1 = e.clientY;
          try {
            screen.setPointerCapture(e.pointerId);
          } catch (_) {
          }
        } else if (Math.abs(y) > 9 && Math.abs(y) > Math.abs(x)) {
          s.g = null;
          return;
        }
        if (g2.mode !== "off" && Math.abs(x) < 9) return;
        if (g2.mode !== "off" && c._said?.tone === "alarm" && c._scrub === null) {
          s.g = null;
          return;
        }
        if (g2.mode !== "off") try {
          screen.setPointerCapture(e.pointerId);
        } catch (_) {
        }
        if (g2.mode !== "off") {
          g2.x0 = e.clientX - Math.sign(x) * 2;
          lift(c, g2);
        }
      }
      if (g2.mode === "off") {
        g2.trail.push([e.timeStamp, e.clientY]);
        while (g2.trail.length > 2 && e.timeStamp - g2.trail[0][0] > 90) g2.trail.shift();
        carry(c, e.clientY - g2.y0);
        return;
      }
      g2.trail.push([e.timeStamp, e.clientX]);
      while (g2.trail.length > 2 && e.timeStamp - g2.trail[0][0] > 90) g2.trail.shift();
      drag(c, g2, e.clientX - g2.x0);
    }, true);
    const up = (e) => {
      const g2 = s.g;
      if (!g2 || g2.id !== e.pointerId || g2.mode === "rest") return;
      clearTimeout(g2.wait);
      if (g2.mode === "dots") {
        s.g = null;
        if (e.type === "pointerup") tap(c, e.clientX);
        return;
      }
      if (g2.mode === "off") {
        s.g = null;
        s.quiet = performance.now() + 350;
        const a3 = g2.trail[0];
        letGo(c, e.clientY - g2.y0, a3 && e.timeStamp > a3[0] ? (a3[1] - e.clientY) / (e.timeStamp - a3[0]) : 0, e.type !== "pointerup");
        return;
      }
      if (g2.mode !== "page") {
        s.g = null;
        return;
      }
      const [a2, b] = [g2.trail[0], g2.trail[g2.trail.length - 1]], v = a2 && b && b[0] > a2[0] && e.timeStamp - b[0] < 80 ? (b[1] - a2[1]) / (b[0] - a2[0]) : 0;
      s.quiet = performance.now() + 350;
      settle(c, g2, e.type === "pointerup" ? v : 0);
    };
    screen.addEventListener("pointerup", up, true);
    screen.addEventListener("pointercancel", up, true);
    screen.addEventListener("click", (e) => {
      if (performance.now() < (s.quiet || 0)) {
        e.stopPropagation();
        e.preventDefault();
      }
    }, true);
    screen.addEventListener("touchmove", (e) => {
      if ((s.g?.mode === "page" || s.g?.mode === "off") && e.cancelable) e.preventDefault();
    }, { passive: false });
    screen.addEventListener("dragstart", (e) => e.preventDefault());
    return r;
  };
  const { _toNow, _earlier } = P;
  P._toNow = function() {
    if (this._world && this.isConnected && !document.hidden && this._drag === null && !of2(this).g && !still2()) {
      const l = pages(this), at2 = stand(this, l), n = l.find((p) => p.now);
      if (at2.i >= 0 && l[at2.i] !== n) {
        clearTimeout(this._back);
        this._due = 0;
        return glide(this, n, l);
      }
    }
    return _toNow.call(this);
  };
  P._earlier = function(said, T, now, o, held, at2) {
    const e = held || at2;
    return _earlier.call(this, e && e.kind !== "danger" && said.tone === "note" ? { ...said, tone: "calm", why: "", loose: [] } : said, T, now, o, held, at2);
  };
  P._opens = () => false;
  P._render = function(...a) {
    const r = _render.apply(this, a);
    dots(this);
    hint(this);
    return r;
  };
  function hint(c) {
    const s = of2(c);
    if (s.told || !c._world || still2()) return;
    s.told = true;
    try {
      if (localStorage.getItem(LEARNT)) return;
    } catch (_) {
    }
    s.hint = setTimeout(() => {
      const l = pages(c), at2 = stand(c, l);
      if (s.g || c._drag !== null || !l[at2.i]?.now || at2.before < 0 || c._view.open || c._view.sel || c._said?.tone === "alarm") return;
      s.hinted = wide(c).animate([{ transform: "none" }, { transform: "translateX(22px)", offset: 0.38, easing: "cubic-bezier(.3,0,.3,1)" }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.3,.7,.3,1)" });
    }, 2600);
  }
  const { _checked, _click } = P;
  P._checked = function(said, apart4) {
    const h = _checked.call(this, said, apart4);
    const n = this._next?.first, next2 = n && !this._trip?.out && said.tone === "calm" ? `<li><em>\u2192</em><span>${esc2(n.say.slice(0, 1).toUpperCase() + n.say.slice(1))} ${/^around /.test(n.at) ? "" : "at "}${n.at}</span></li>` : "", clear = fresh(this) ? `<li><em>\xB7</em><span><button class="u" data-act="seen">Clear what is new</button></span></li>` : "";
    return h.replace(/<\/ul>$/, `${next2}${clear}</ul>`);
  };
  P._click = function(e) {
    if (this._view.open && e.composedPath().find((n) => n.dataset?.act)?.dataset.act === "seen") {
      if (!this._settled(performance.now())) return;
      this._view.open = null;
      this._goAt -= 1e3;
    }
    return _click.call(this, e);
  };
  P._head = function(when2, words5, corner, opens) {
    const h = _head.call(this, when2, words5, corner, opens);
    return opens && this._view.open === "checked" ? h.replace(/(<button class="corner"|<\/div>$)/, '<button class="more up" data-act="proof" aria-expanded="true" aria-label="Close what was checked"></button>$1') : h;
  };
  P._shot = function(e, alone2, tz, o) {
    const r = _shot.call(this, e, alone2, tz, o);
    if (this._pick !== null) return r;
    this._pick = e.key;
    const at2 = this._picked(this._clock(), o)?.when.replace(/^(\d+:\d+) [AP]M$/, "$1");
    this._pick = null;
    if (!at2 || alone2 && r.shot && !r.shot.line && this._said?.busy.length) return r;
    const b = `<b>${at2}</b> `;
    if (r.shot) r.shot.line = b + (r.shot.line || "");
    else r.say = b + (r.say || "");
    return r;
  };
}

// src/looks/one-thing.js
var STYLE3 = `
:host([look="one-thing"]) .screen { --gold: #F2C14E; --slab: #1D1B18; --edge: transparent; padding: 22px var(--side) 18px; min-height: max(380px, var(--simple-status-height, min(560px, calc(100dvh - 190px)))); } :host([look="one-thing"][own]) .screen { padding-block: 10px; }
:host([look="one-thing"]) .night .screen, :host([look="one-thing"]) .screen.night { --slab: #1D1E21; --edge: rgba(242,193,78,.34); }
:host([look="one-thing"]) .alarm .screen { --gold: #9E1B12; --slab: #FFF6EE; --edge: transparent; }
:host([look="one-thing"]) .wide { display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; margin: 0; min-height: 0; }
:host([look="one-thing"]) .wide .grow { display: none; }
:host([look="one-thing"]) .top { width: 100%; min-height: 0 !important; }
:host([look="one-thing"]) .wide .slot { width: 100%; max-width: 500px; margin: 0; align-self: center; }
:host([look="one-thing"]) .wide .slot.none { display: none; }

/* The words. One size for what is calm, one for what is to be read. */
:host([look="one-thing"]) h1 { margin: 0; font-size: clamp(30px, 10.6cqi, 60px); line-height: 1.1; text-wrap: balance; }
:host([look="one-thing"]) h1 > button { display: inline; text-align: center; }
:host([look="one-thing"]) h1.gl-calm { font-size: clamp(40px, 19cqi, 118px); line-height: 1; letter-spacing: -.04em; }
:host([look="one-thing"]) h1.gl-long { font-size: clamp(25px, 8.4cqi, 46px); line-height: 1.14; }
:host([look="one-thing"]) h1.gl-cap { font-size: clamp(21px, 6.5cqi, 30px); line-height: 1.2; letter-spacing: -.012em; }
:host([look="one-thing"]) .gl-sub { font: 500 14px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--soft); margin: 14px 0 0; text-wrap: balance; }
:host([look="one-thing"]) .gl-cap + .gl-sub { margin-top: 4px; } :host([look="one-thing"]) .aloud + .gl-sub { margin-top: 0; }
:host([look="one-thing"][gl=see]) .top, :host([look="one-thing"][gl=do]) .top { opacity: calc(1 - 1.5 * var(--p, 0)); } /* (the words go with their picture) */
:host([look="one-thing"]) .gl-sub b { font-weight: 600; color: var(--ink); }
:host([look="one-thing"]) .then h1 { opacity: 1; } :host([look="one-thing"]) h1 .w { background: none; color: var(--late); padding: 0; margin: 0; }
/* Along the line the words keep their place, with a picture over them or without: under a finger nothing jumps. */
:host([look="one-thing"][gl=past]) .wide { container-type: size; }

/* A pile of pictures: what matters most lies on top, and the edges behind it are all that is said of the rest. */
:host([look="one-thing"]:is([gl=see], [gl=door])) .wide, :host([look="one-thing"][gl=past][gl-pic]) .wide { container-type: size; }
.gl-card.gl-many { font-size: clamp(16px, min(8.4cqw, 10.5cqh), 42px); line-height: 1.16; }
.gl-deck { display: none; }
:host([look="one-thing"]:is([gl=see], [gl=door], [gl=past])) .gl-deck { display: block; position: relative; flex: 0 1 auto; margin: 22px 0 14px; height: min(calc(100cqh - 118px), calc(100cqw * 1.14)); width: min(100cqw, calc((100cqh - 118px) * 1.62)); touch-action: pan-y; }
:host([look="one-thing"]:is([gl=see], [gl=door], [gl=past])) .top { flex: none; height: 82px; } /* (whatever is said under it, the picture holds still) */
.gl-card { position: absolute; inset: 0; border-radius: 26px; overflow: hidden; background: var(--rule); transform-origin: 50% 0; --d: max(0, calc(var(--i, 0) - var(--p, 0))); transform: translateY(calc(var(--d) * -7.5px)) scale(calc(1 - var(--d) * .055)); z-index: calc(9 - var(--i, 0)); transition: transform .32s cubic-bezier(.2,.8,.25,1), opacity .2s; box-shadow: 0 0 0 2.5px var(--bg); -webkit-user-select: none; user-select: none; }
.gl-card.gl-held, .gl-card.gl-near { transition: none; }
.gl-card::after { content: ""; position: absolute; inset: 0; background: var(--bg); opacity: calc(min(1, var(--d)) * .34 + max(0, calc(var(--d) - 1)) * .2); transition: opacity .32s; pointer-events: none; }
.gl-card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; display: block; pointer-events: none; }
:host([look="one-thing"][gl=door]) .gl-card img { object-position: 50% 82%; }
.gl-card.gl-words { background: #E7DFCF; color: #1D1B18; display: flex; align-items: center; justify-content: center; padding: 26px; font-size: clamp(17px, min(10.6cqw, 13.5cqh), 54px); line-height: 1.12; letter-spacing: -.02em; font-weight: 500; text-align: center; text-wrap: balance; }
.gl-card.gl-key { background: var(--slab); }
.gl-card.gl-go { opacity: 0; transition: opacity .16s; pointer-events: none; }

/* The button is what there is to do, in words as large as a sentence: the sentence that said the same is gone. */
.gl-slab { position: relative; display: flex; width: 100%; min-height: clamp(168px, 58cqi, 260px); padding: 22px 20px; border-radius: 26px; background: var(--slab); color: var(--gold); box-shadow: inset 0 0 0 1px var(--edge); flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; font: 500 clamp(34px, 12.4cqi, 54px)/1.06 ui-serif, "New York", "Iowan Old Style", Georgia, serif; letter-spacing: -.025em; text-wrap: balance; transition: transform .16s, background-color .25s; touch-action: pan-y; }
.gl-slab:active { transform: scale(.985); } .gl-slab[disabled] { opacity: .72; cursor: default; }
.gl-slab small { font: 500 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; letter-spacing: 0; opacity: .82; }
.gl-slab.gl-hollow { background: var(--bg); color: var(--ink); cursor: default; } .gl-slab.gl-hollow:active { transform: none; }
.gl-slab.gl-armed { box-shadow: inset 0 0 0 2px var(--gold); }
:host([look="one-thing"][gl=do]) .top { order: 2; } :host([look="one-thing"][gl=do]) .slot { position: relative; }
/* News behind a button: they lie under it, and their edges show over it. */
:host([look="one-thing"][gl=do]) .gl-keys { position: relative; } :host([look="one-thing"][gl=do]) .gl-slab { z-index: 10; box-shadow: inset 0 0 0 1px var(--edge), 0 0 0 2.5px var(--bg); } :host([look="one-thing"][gl=do]) .gl-slab.gl-armed { box-shadow: inset 0 0 0 2px var(--gold), 0 0 0 2.5px var(--bg); }
:host([look="one-thing"][gl=do]) .gl-slab.gl-hollow { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--late) 58%, var(--bg)), 0 0 0 2.5px var(--bg); }
:host([look="one-thing"]) .gl-hollow h1 { font-size: clamp(28px, 9.6cqi, 46px); } :host([look="one-thing"]) .gl-hollow h1.gl-long { font-size: clamp(24px, 7.5cqi, 40px); }
:host([look="one-thing"]) h1.gl-why { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 22px; font: 500 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; letter-spacing: 0; margin: 10px 0 0; }
:host([look="one-thing"]) h1.gl-why button { display: block; padding: 10px 2px; color: var(--ink); font-weight: 600; } h1.gl-why s { text-decoration: none; color: var(--soft); font-weight: 500; margin-left: 5px; font-variant-numeric: tabular-nums; }

/* What may be done, and need not: an outline. */
.gl-quiet { text-wrap: balance; display: inline-flex; align-items: center; justify-content: center; min-height: 54px; min-width: 200px; padding: 8px 30px; border-radius: 27px; box-shadow: inset 0 0 0 1.5px var(--rule); font: 600 17px/1.2 -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); text-align: center; transition: transform .12s; }
.gl-quiet:active { transform: scale(.985); } .gl-quiet.gl-armed { box-shadow: inset 0 0 0 2px var(--late); } .gl-quiet[disabled] { opacity: .5; }
.gl-word { font: 600 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); padding: 14px 16px; }
.gl-keys { display: flex; flex-direction: column; align-items: center; gap: 4px; } .gl-keys .gl-pair { display: flex; gap: 10px; justify-content: center; width: 100%; } .gl-pair .gl-quiet { flex: 1 1 0; min-width: 0; max-width: 230px; }
:host([look="one-thing"][gl=calm]) .slot, :host([look="one-thing"][gl=say]) .slot { position: absolute; bottom: 88px; left: var(--side); right: var(--side); width: auto; margin: 0 auto; }
:host([look="one-thing"][gl=calm]) .gl-keys { flex-direction: column-reverse; } /* (what comes with the first tap stands over the button, which is still under the thumb for the second) */
:host([look="one-thing"][gl=one]) .slot { margin-top: 26px; } :host([look="one-thing"][gl=past]) .slot { margin-top: 22px; }
.gl-step { display: flex; align-items: center; justify-content: center; gap: 14px; font: 500 clamp(64px, 23cqi, 120px)/1 ui-serif, "New York", Georgia, serif; letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
.gl-step + .gl-pair { margin-top: 24px; } .gl-step span { min-width: 2.1em; text-align: center; padding-left: .16em; } .gl-step button { width: 64px; height: 64px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--rule); font: 400 32px/62px -apple-system, system-ui, sans-serif; text-align: center; letter-spacing: 0; flex: none; }
:host([look="one-thing"][gl=alarm]) h1 { font-size: clamp(42px, 14.6cqi, 74px); line-height: 1.02; letter-spacing: -.03em; } :host([look="one-thing"][gl=alarm]) .slot { margin-top: 28px; } :host([look="one-thing"][gl=alarm]) .gl-slab { min-height: clamp(120px, 38cqi, 180px); font-size: clamp(28px, 9.6cqi, 46px); }
:host([look="one-thing"]) .does { margin: 12px 0 0; text-align: center; font-size: 15px; } :host([look="one-thing"]) .does .u { padding: 8px 4px; }
:host([look="one-thing"][gl=alarm]) .line { opacity: 0; } :host([look="one-thing"][gl=alarm][touch]) .line { opacity: 1; }

:host(:not([look="one-thing"])) .gl-foot, :host(:not([look="one-thing"])) .gl-hour { display: none; }
/* The one small row. The line is in it, drawn in to the point that is now. */
.gl-row { animation: come .25s; position: absolute; left: var(--side); bottom: 18px; height: 72px; display: flex; align-items: center; z-index: 3; pointer-events: none; transition: opacity .2s; font: 600 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--soft); font-variant-numeric: tabular-nums; }
.gl-row button { pointer-events: auto; position: relative; } .gl-row button::after { content: ""; position: absolute; inset: -14px 0 -14px -8px; } .gl-row .gl-caret::after { inset: -14px -16px -14px -2px; }
:host([look="one-thing"]) .gl-row .u { background-color: transparent; color: var(--ink); background: none; }
.gl-caret { width: 20px; height: 20px; margin-left: 3px; } .gl-caret::before { content: ""; position: absolute; left: 7px; top: 8.5px; width: 5.5px; height: 5.5px; border: solid var(--soft); border-width: 1.3px 0 0 1.3px; transform: scaleY(.82) rotate(45deg); transition: transform .25s; } .gl-caret:first-child { margin-left: -7px; } .gl-caret.gl-shut::before { transform: translateY(-2.5px) scaleY(-.82) rotate(45deg); border-color: var(--ink); }
:host([look="one-thing"][touch]) .gl-row { opacity: 0; pointer-events: none; }
:host([look="one-thing"]) .line .marks:not(.wide) { --a: calc(var(--gl-x, 100%) - var(--gl-r)); --b: calc(var(--gl-x, 100%) + var(--gl-r)); -webkit-mask-image: linear-gradient(90deg, transparent var(--a), #000 calc(var(--a) + 44px), #000 calc(var(--b) - 44px), transparent var(--b)); mask-image: linear-gradient(90deg, transparent var(--a), #000 calc(var(--a) + 44px), #000 calc(var(--b) - 44px), transparent var(--b)); inset: 0 -18px; border: solid transparent; border-width: 0 18px; }
:host([look="one-thing"]) .line .marks { --gl-r: 46px; transition: --gl-r .34s cubic-bezier(.3,.7,.3,1); }
:host([look="one-thing"][touch]) .line .marks, :host([look="one-thing"][past]) .line .marks { --gl-r: 1500px; }
:host([look="one-thing"]) .marks > * { transition: opacity .22s; }
:host([look="one-thing"]:not([touch]):not([past])) .marks > :not(.track) { opacity: 0; }
:host([look="one-thing"]) .track { background: var(--soft); opacity: .75; } :host([look="one-thing"][touch]) .track, :host([look="one-thing"][past]) .track { background: var(--rule); opacity: 1; }
:host([look="one-thing"]) .marks > .name { display: none; }
:host([look="one-thing"]:not([touch]):not([past])) .knob.gone { display: block; opacity: 1 !important; } :host([look="one-thing"]:not([touch]):not([past])) .knob { top: 30.5px; width: 11px; height: 11px; margin-left: -5.5px; }
:host([look="one-thing"][away]:not([touch]):not([past])) .knob { margin-left: -11px; } /* (the point ends where the page's one thing does) */
.line .gl-hour { top: -5px; left: 0; font: 600 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); white-space: nowrap; opacity: 0; transition: opacity .15s; font-variant-numeric: tabular-nums; z-index: 3; }
:host([look="one-thing"][touch]) .gl-hour, :host([look="one-thing"][past]) .gl-hour { opacity: 1; }
:host([own]) .gl-row, :host([own]) .gl-back { bottom: 10px; } .gl-back { position: absolute; right: var(--side); bottom: 18px; z-index: 4; font: 600 14px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); } .gl-back::after { content: ""; position: absolute; inset: -4px -14px -14px -24px; }
:host([look="one-thing"][touch]) .gl-back { opacity: 0; }

/* Asked for: all the rest, to be read. */
:host([look="one-thing"][gl=open]) .wide { text-align: left; } :host([look="one-thing"][gl=open]) h1 > button { text-align: left; }
:host([look="one-thing"][gl=open]) h1 { font-size: clamp(27px, 9cqi, 46px); } :host([look="one-thing"][gl=open]) p.body { font-size: clamp(18px, 5.6cqi, 24px); line-height: 1.5; margin: 10px 0 0; }
:host([look="one-thing"][gl=open]) .list { margin-top: 12px; } :host([look="one-thing"]) .list li { font-size: 15px; padding: 4px 0; } .gl-last { display: block; margin-top: 10px; font: 600 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; padding: 10px 0; }
@container (min-width: 560px) { :host([look="one-thing"][gl=open]) .top { max-width: 480px; } }

/* A page that is low for its width: the button is as wide as a hand, not as the page. */
@media (max-height: 480px) and (min-aspect-ratio: 1/1) { :host([look="one-thing"]) .gl-slab { min-height: 150px; font-size: 46px; } :host([look="one-thing"]) h1.gl-calm { font-size: 104px; } :host([look="one-thing"][gl=alarm]) h1 { font-size: 54px; } :host([look="one-thing"][gl=alarm]) .gl-slab { min-height: 92px; font-size: 34px; } :host([look="one-thing"][gl=alarm]) .slot { margin-top: 18px; } .gl-step { font-size: 96px; } }
@media (prefers-reduced-motion: reduce) { .gl-card, .gl-card::after, .gl-slab, .gl-row, :host([look="one-thing"]) .line .marks { transition: none; } }
`;
function lay3(P) {
  try {
    CSS.registerProperty({ name: "--gl-r", syntax: "<length>", inherits: true, initialValue: "46px" });
  } catch (_) {
  }
  const { _gone, _now, _earlier, _later, _slot, _render, _knob, _click, _tripTitle, _toNow } = P, UNDER = 6e4;
  const esc5 = (s) => String(s ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`), bare5 = (n) => {
    const s = String(n).replace(/^the /, "");
    return s.slice(0, 1).toUpperCase() + s.slice(1);
  };
  const long = (s) => {
    const m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60);
    return h >= 48 ? `${Math.round(h / 24)} days` : h ? `${h} h${m % 60 && h < 10 ? ` ${m % 60} min` : ""}` : `${m} min`;
  };
  const read2 = (html) => {
    const t = document.createElement("template");
    t.innerHTML = html;
    return t.content;
  }, plain2 = (n) => (n?.textContent || "").trim();
  const size = (t, sure) => sure && t.length <= 18 ? "gl-calm" : t.length > 58 ? "gl-long" : "";
  const HOW = { unlocked: "unlocked", open: "open", lit: "on", tv: "on", speaker: "on", running: "running" };
  const RANK3 = { danger: 6, entry: 5, package: 4, ring: 3, seen: 2 }, rank = (e) => e.going ? 9 : RANK3[e.kind] || 1;
  const PUT = "simple-status-put";
  P._glPut = /* @__PURE__ */ new Map();
  try {
    P._glPut = new Map(JSON.parse(localStorage.getItem(PUT) || "[]"));
  } catch (_) {
  }
  const pile = (c) => (c._news || []).filter((e) => !c._glPut.has(e.key)).sort((a, b) => rank(b) - rank(a) || b.t - a.t);
  P._glRow = function(said, o, shut = null) {
    if (this._stale) {
      this._glFoot = `<div class="gl-row">${this._stood(false, o)}</div>`;
      return "";
    }
    const w = said.loose.some((f) => f.group === "cold") ? "" : this._warm(said), t = (Array.isArray(w) ? w[0] : esc5(w)).replace(/\s*→\s*[\d.]+°/, "");
    this._glFoot = `<div class="gl-row">${t}<button class="gl-caret${shut ? " gl-shut" : ""}" ${shut || 'data-act="proof"'} aria-label="${shut ? "Close" : "Everything else"}"></button></div>`;
    return "";
  };
  P._glAll = function(said, nx, title, o) {
    const n = pile(this).length, first = nx?.first;
    let h = `<h1><button data-act="proof">${title}</button></h1>`;
    if (said.tone === "note" && said.because) h += `<p class="gl-sub">${esc5(said.because)}</p>`;
    const body = this._trip?.out ? said.busy : said.body;
    if (body.length) h += `<p class="body">${this._parts(body, "body")}</p>`;
    h += this._checked(said).replace('<ul class="list">', `<ul class="list">${this._glWho(said, o)}`).replace("</ul>", `${first ? `<li><em>\u2192</em><span>${esc5(`${bare5(first.say)} ${first.at}`)}</span></li>` : ""}</ul>`);
    if (n && this._trip) h += `<button class="gl-last" data-act="seen">${n > 1 ? `Put all ${n} new things away` : "Put it away"}</button>`;
    return h;
  };
  P._glWho = function(said, o) {
    const t = this._trip?.out ? plain2(read2(_gone.call(this, said, { soon: [] }, this._clock(), o)[0]).querySelector(".tk button, .tk span")) : said.who;
    return t ? `<li><em>\u2713</em><span>${esc5(t)}</span></li>` : "";
  };
  P._glOne = function(said, one, o) {
    this._glMode = "one";
    const k = this._view.sel, name = one.open && this._hass.states[one.open] ? `<button data-act="open" data-k="${esc5(one.open)}">${esc5(one.title)}</button>` : esc5(one.title), words5 = this._words(one) || (one.step ? esc5(one.text) : "");
    return [`${this._glRow(said, o, `data-act="word" data-k="${esc5(k)}"`)}<h1>${name}</h1>${words5 ? `<p class="gl-sub">${words5.replace(/^[a-z]/, (c) => c.toUpperCase())}</p>` : ""}`, { say: "", keys: one.keys, step: one.step }];
  };
  P._glNote = function(said, o) {
    const v = this._view;
    this._glMode = "say";
    return [`${this._glRow(said, o)}<h1 class="${size(v.note)}">${esc5(v.note)}</h1>`, v.more ? { say: "", keys: [] } : null];
  };
  P._gone = function(said, nx, now, o) {
    const v = this._view, one = this._stale ? null : this._one(said, now), news = this._news;
    if (!one) v.sel = null;
    const told3 = (l) => {
      this._news = l;
      const t = plain2(read2(_tripTitle.call(this, said, now, o, false)));
      this._news = news;
      return t;
    }, quiet2 = this._trip.out ? told3([]) : said.hero.join("");
    if (one) return this._glOne(said, one, o);
    if (v.note) return this._glNote(said, o);
    if (v.open) {
      this._glMode = "open";
      return [this._glRow(said, o, 'data-act="proof"') + this._glAll(said, nx, esc5(pile(this).length ? told3(pile(this)) : quiet2), o), null];
    }
    return this._glSee(said, now, o) || (this._glMode = "calm", [`${this._glRow(said, o)}<h1 class="${size(quiet2, true)}"><button data-act="proof">${esc5(quiet2)}</button></h1>`, null]);
  };
  P._glSee = function(said, now, o, last3 = null) {
    const l = pile(this), e = l[0];
    if (!e) return null;
    const pick = this._with;
    this._with = null;
    const it = l.slice(0, 4).map((x) => {
      const f2 = this._there(x, now, o, false);
      return { e: x, f: f2, pic: this._picOf(x) };
    });
    this._with = pick;
    this._glMode = "see";
    this._glPile = [...it.map(({ e: x, f: f2, pic: pic2 }) => ({ key: x.key, pic: pic2, words: pic2 ? "" : f2.t.replace(/(\d) (h|min|AM|PM)\b/g, "$1\xA0$2").replace(/(h) (\d)/g, "$1\xA0$2"), path: x.path })), ...last3 ? [last3] : []];
    const { f, pic } = it[0], rest = pic ? f.s?.shot?.line : (f.s?.say || "").replace(/<\/?button[^>]*>/g, "");
    return [`${this._glRow(said, o)}<h1 class="${pic ? "gl-cap" : "aloud"}">${esc5(f.t)}</h1><p class="gl-sub">${rest ? `${rest} \xB7 ` : ""}${esc5(rest ? f.when : bare5(f.when))}</p>`, null];
  };
  P._now = function(said, nx, now, o) {
    const v = this._view, alarm = said.tone === "alarm";
    if (alarm) {
      v.open = null;
      v.sel = null;
    }
    if (v.open === "list" && !said.loose.length) v.open = null;
    const one = this._stale ? null : this._one(said, now);
    if (!one) v.sel = null;
    const hero = said.hero.map((p) => typeof p === "string" ? p : p.t).join(""), s = this._stale || this._hass.connected === false ? null : this._offerNow(said, nx, one, now, o);
    if (alarm) {
      this._glMode = "alarm";
      return [`<h1>${this._parts(said.hero, "hero")}</h1>${said.body.length ? `<p class="gl-sub">${this._parts(said.body, "body")}</p>` : ""}`, s];
    }
    if (one) return this._glOne(said, one, o);
    if (v.note) return this._glNote(said, o);
    if (v.open) {
      this._glMode = "open";
      return [this._glRow(said, o, 'data-act="proof"') + (v.open === "list" ? `<h1>${this._parts(said.hero, "hero")}</h1>${this._list(said)}` : this._glAll(said, nx, this._parts(said.hero, "then"), o)), null];
    }
    if (said.tone === "calm" && s?.shot) {
      this._glMode = "door";
      this._glPile = [{ key: `door ${said.package.since}`, pic: { url: s.shot.url, id: s.shot.id }, path: s.shot.open && this._world.opts.package.path }];
      return [`${this._glRow(said, o)}<h1 class="gl-cap"><button data-act="proof">${esc5(hero)}</button></h1><p class="gl-sub">${esc5(`Package ${this._world.opts.package.where || "at the door"} since ${since(said.package.since, now, this._world.tz, { ...o, ampm: false })}`)}</p>`, null];
    }
    if (said.tone === "calm") {
      this._glMode = "calm";
      return [`${this._glRow(said, o)}<h1 class="${size(hero, true)}"><button data-act="proof">${esc5(hero)}</button></h1>`, s?.keys?.length ? { say: "", keys: s.keys, link: s.link } : null];
    }
    const key2 = said.go && s?.keys?.length, more = pile(this).length;
    if (more && this._glUnder > performance.now()) {
      const p = this._glSee(said, now, o, { key: "slab", slab: true });
      if (p) return p;
    }
    this._glMode = "do";
    this._glMore = more;
    if (!key2) return [`${this._glRow(said, o)}${said.why ? `<p class="gl-sub">${esc5(said.why)}</p>` : ""}`, { say: "", keys: [], hollow: `<h1 class="${size(hero)}">${this._parts(said.hero, "hero")}</h1>` }];
    const l = said.loose, some = l.length > 3 ? l.slice(0, 2) : l;
    return [`${this._glRow(said, o)}<h1 class="gl-why">${some.map((x) => `<button data-act="word" data-k="${esc5(x.key)}">${esc5(bare5(x.name))}<s>${[HOW[x.group] || "", x.lasted ? `${x.atLeast ? "over " : ""}${long(x.lasted)}` : ""].filter(Boolean).join(" ")}</s></button>`).join("")}${l.length > 3 ? `<button data-act="proof">${l.length - 2} more</button>` : ""}</h1>`, s];
  };
  P._glThen = function([html, s], quiet2) {
    const d = read2(html), bits = [...d.querySelectorAll(".tk")].map((t) => plain2(t).replace(/^·\s*/, "")), h = d.querySelector("h1"), why = plain2(d.querySelector(".why")), body = plain2(d.querySelector("p.body")), shot = s?.shot;
    this._glMode = "past";
    this._glFoot = `<button class="gl-back" data-act="now" aria-label="Back to now">Back</button>`;
    this._glWhen = bits[0] || "";
    this._glPile = shot ? [{ key: shot.of || shot.id, pic: { url: shot.url, id: shot.id }, path: shot.open }] : [];
    const words5 = quiet2 && !shot ? "All quiet." : plain2(h), under = shot ? shot.line : s?.say ? s.say.replace(/<\/?button[^>]*>/g, "") : esc5(bare5([why, body, bits.slice(1).join(" \xB7 ")].filter(Boolean)[0] || ""));
    return [`<h1 class="${shot ? "gl-cap" : size(words5, h.classList.contains("big") || quiet2)}">${quiet2 && !shot ? words5 : h.innerHTML}</h1>${under ? `<p class="gl-sub">${under}</p>` : ""}`, s?.keys?.length ? { say: "", keys: s.keys } : null];
  };
  P._earlier = function(said, T, now, o, held, at2 = null) {
    const r = _earlier.call(this, said, T, now, o, held, at2);
    return this._glThen(r, !!this._trip && !held && !at2 && said.tone === "calm");
  };
  P._later = function(nx, T, o) {
    const r = _later.call(this, nx, T, o);
    return this._glThen(r, false);
  };
  P._slot = function(s, off) {
    if (!s) return "";
    const v = this._view, mode = this._glMode, id = (k) => v.armed === this._id(k), low = (t) => t.slice(0, 1).toLowerCase() + t.slice(1);
    const at2 = (k) => ({ i: s.keys.indexOf(k), armed: id(k), doing: this._doing(k) }), dis = (d) => d || off ? " disabled" : "";
    const slab = (k) => {
      const { i, armed: armed2, doing: doing2 } = at2(k);
      return `<button class="gl-slab${armed2 ? " gl-armed" : ""}" data-act="do" data-k="${i}"${dis(doing2)}><span>${esc5(doing2 || (armed2 ? "Tap again" : k.label))}</span>${armed2 ? `<small>to ${esc5(low(k.label))}</small>` : ""}</button>`;
    };
    const quiet2 = (k) => {
      const { i, armed: armed2, doing: doing2 } = at2(k);
      return `<button class="gl-quiet${armed2 ? " gl-armed" : ""}" data-act="do" data-k="${i}"${dis(doing2)}>${esc5(doing2 || (armed2 ? k.move ? "Tap again to start" : `Tap again to ${low(k.label)}` : k.label))}</button>`;
    };
    let h = "";
    if (s.step) {
      const t = this._temp(s.step), air = s.step.air;
      h += `<div class="gl-step"><button data-act="less" aria-label="${air ? "Less air" : "Cooler"}">\u2212</button><span aria-live="polite">${t}${air ? "%" : "\xB0"}</span><button data-act="more" aria-label="${air ? "More air" : "Warmer"}">+</button></div>`;
    }
    const big = s.keys.filter((k) => !k.quiet && (mode === "do" || mode === "alarm" || k.act !== "package") && mode !== "past" && (mode !== "one" || (this._said?.loose || []).some((l) => l.key === v.sel))), small = s.keys.filter((k) => !big.includes(k));
    if (mode === "do" && this._glMore) h += pile(this).slice(0, 2).map((e, n) => {
      const p = this._picOf(e);
      return `<div class="gl-card${p ? "" : " gl-words"}" style="--i:${n + 1}">${p ? `<img src="${esc5(p.url)}" data-pic="${esc5(p.id)}" alt="">` : ""}</div>`;
    }).join("");
    if (s.hollow) h += `<div class="gl-slab gl-hollow">${s.hollow}</div>`;
    h += big.map(slab).join("");
    if (small.length) h += mode === "one" && big.length ? small.map((k) => `<button class="gl-word" data-act="do" data-k="${s.keys.indexOf(k)}"${dis(this._doing(k))}>${esc5(this._doing(k) || k.label)}</button>`).join("") : `<div class="gl-pair">${small.map(quiet2).join("")}</div>`;
    const armed = s.keys.some(id);
    if (v.more && mode === "say") h += `<div class="gl-pair"><button class="gl-quiet" data-act="${esc5(v.more[0])}" data-k="${esc5(v.more[2] || "")}">${esc5(v.more[1])}</button></div>`;
    if (s.link && (mode === "say" || armed)) h += `<button class="gl-word" data-act="${esc5(s.link[0])}" data-k="${esc5(s.link[2] || "")}">${esc5(s.link[1])}</button>`;
    if (s.after) h += `<div class="does">${v.note ? `${esc5(v.note)} ` : ""}${s.after}</div>`;
    return h ? `<div class="gl-keys">${h}</div>` : "";
  };
  P._knob = function(x, width, how, who, zoom) {
    const r = _knob.call(this, x, width, how, who, zoom);
    const line = this.shadowRoot.querySelector(".line"), marks2 = line.querySelector(".marks");
    let el = line.querySelector(".gl-hour");
    if (!el) {
      el = document.createElement("div");
      el.className = "gl-hour";
      line.append(el);
    }
    if (this._drag === null && this._scrub === null && this._pick === null) marks2.style.setProperty("--gl-x", `${(x + 18).toFixed(1)}px`);
    const t = this._glMode === "past" ? this._glWhen : "Now";
    if (el.textContent !== t) {
      el.textContent = t;
      this._glWide = el.offsetWidth;
    }
    const w = this._glWide || el.offsetWidth;
    el.style.transform = `translateX(${Math.min(width - w, Math.max(0, x - w / 2)).toFixed(1)}px)`;
    return r;
  };
  P._render = function(...a) {
    this._glMode = "calm";
    this._glPile = null;
    this._glMore = 0;
    this._glFoot = "";
    const r = _render.apply(this, a), set = (k, v) => v ? this.getAttribute(k) !== v && this.setAttribute(k, v) : this.hasAttribute(k) && this.removeAttribute(k);
    if (!this._world) return r;
    set("gl", this._glMode);
    set("gl-pic", this._glPile?.length ? "1" : "");
    set("gl-more", this._glMode === "do" && this._glMore ? String(Math.min(2, this._glMore)) : "");
    let foot = this.shadowRoot.querySelector(".gl-foot");
    if (!foot) {
      foot = document.createElement("div");
      foot.className = "gl-foot";
      this.shadowRoot.querySelector(".screen").append(foot);
    }
    this._set(foot, this._glFoot);
    this._glDeck();
    return r;
  };
  P._glDeck = function() {
    const wide = this.shadowRoot.querySelector(".wide");
    let deck = wide.querySelector(".gl-deck");
    if (!deck) {
      deck = document.createElement("div");
      deck.className = "gl-deck";
      wide.prepend(deck);
      this._glTouch(wide);
    }
    const list3 = this._glPile || [], keep = new Map([...deck.children].filter((c) => !c.classList.contains("gl-go") && !c._glOff).map((c) => [c._glKey, c]));
    if (!list3.length && !this._glPile) {
      if (!deck.querySelector(".gl-go")) deck.replaceChildren();
      return;
    }
    list3.forEach((it, i) => {
      let c = keep.get(it.key);
      keep.delete(it.key);
      if (!c) {
        c = document.createElement("div");
        c._glKey = it.key;
        c.className = `gl-card${it.slab ? " gl-key" : it.pic ? "" : it.words.length > 38 ? " gl-words gl-many" : " gl-words"}`;
        if (it.pic) {
          const m = new Image();
          m.alt = "";
          m.dataset.pic = it.pic.id || "";
          m.src = it.pic.url;
          c.append(m);
        } else if (it.words) c.append(it.words);
        deck.append(c);
        if (deck.children.length > 1 && !i && c.animate) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130 });
      } else if (it.pic && this._glMode === "door") {
        const m = c.querySelector("img");
        if (m.dataset.pic !== it.pic.id) {
          m.dataset.pic = it.pic.id;
          m.src = it.pic.url;
        }
      } else if (it.pic && !c.querySelector("img")) {
        const m = new Image();
        m.alt = "";
        m.src = it.pic.url;
        c.className = "gl-card";
        c.replaceChildren(m);
      }
      c.style.setProperty("--i", i);
      c._glPath = it.path;
      const opens = !i && !it.slab && !!it.path;
      c.toggleAttribute("inert", i > 0);
      for (const [k, v] of [["role", "button"], ["tabindex", "0"], ["aria-label", `${this.shadowRoot.querySelector("h1")?.textContent || "What is new"} Open it`]]) if (opens) c.setAttribute(k, v);
      else c.removeAttribute(k);
    });
    for (const c of keep.values()) {
      c.classList.add("gl-go");
      setTimeout(() => c.remove(), 170);
    }
  };
  P._glTouch = function(wide) {
    let f = null;
    const deck = wide.querySelector(".gl-deck"), far = () => Math.max(1, wide.clientWidth);
    const top = () => ["see", "door"].includes(this._glMode) ? [...deck.children].filter((c) => !c._glOff && !c.classList.contains("gl-go")).sort((a, b) => a.style.getPropertyValue("--i") - b.style.getPropertyValue("--i"))[0] : this._glMode === "do" && this._glMore ? wide.querySelector(".gl-slab") : null;
    const move = (dx) => {
      f.el.style.transform = `translateX(${dx}px) rotate(${(dx * 0.012).toFixed(2)}deg)`;
      wide.style.setProperty("--p", Math.min(1, Math.abs(dx) / (far() * 0.55)).toFixed(3));
    };
    wide.addEventListener("pointerdown", (e) => {
      const el = top();
      if (!el || f || !e.composedPath().includes(el)) return;
      f = { el, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: false, dx: 0 };
    });
    wide.addEventListener("pointermove", (e) => {
      if (!f || f.id !== e.pointerId) return;
      const dx = e.clientX - f.x, dy = e.clientY - f.y;
      if (!f.on) {
        if (Math.abs(dx) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          f = null;
          return;
        }
        f.on = true;
        f.from = dx;
        try {
          wide.setPointerCapture(e.pointerId);
        } catch (_) {
        }
        for (const c of wide.querySelectorAll(".gl-card")) c.classList.add(c === f.el ? "gl-held" : "gl-near");
        f.el.style.transition = "none";
      }
      f.dx = dx - f.from;
      f.v = (e.clientX - (f.lx ?? e.clientX)) / Math.max(1, e.timeStamp - (f.lt ?? e.timeStamp - 16));
      f.lx = e.clientX;
      f.lt = e.timeStamp;
      move(f.dx);
    });
    const end = (e) => {
      if (!f || f.id !== e.pointerId) return;
      const { el, dx, v = 0, on: was2 } = f;
      f = null;
      if (!was2) return;
      this._glNo = performance.now();
      for (const c of wide.querySelectorAll(".gl-card")) c.classList.remove("gl-near", "gl-held");
      el.style.transition = "";
      const away2 = e.type === "pointerup" && (Math.abs(dx) > far() * 0.28 || Math.abs(v) > 0.45 && Math.sign(v) === Math.sign(dx));
      if (!away2) {
        el.style.transform = "";
        wide.style.removeProperty("--p");
        return;
      }
      const to = Math.sign(dx) * far() * 1.25, slab = el.classList.contains("gl-slab"), run2 = el.animate([{ transform: el.style.transform }, { transform: `translateX(${to}px) rotate(${Math.sign(dx) * 5}deg)` }], { duration: 230, easing: "cubic-bezier(.3,.6,.5,1)", fill: "forwards" });
      wide.style.setProperty("--p", "1");
      run2.finished.catch(() => {
      }).then(() => {
        if (slab) {
          this._glUnder = performance.now() + UNDER;
          setTimeout(() => this._refresh(), UNDER + 50);
          el.style.transform = "";
          run2.cancel();
        } else if (el._glKey === "slab") {
          this._glUnder = 0;
          el._glOff = true;
          el.remove();
        } else {
          el._glOff = true;
          el.remove();
          this._glAway(el._glKey);
        }
        for (const c of deck.children) {
          c.style.transition = "none";
        }
        wide.style.removeProperty("--p");
        this._refresh();
        requestAnimationFrame(() => requestAnimationFrame(() => {
          for (const c of deck.children) c.style.transition = "";
        }));
      });
    };
    wide.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("gl-card")) {
        e.preventDefault();
        e.target.click();
      }
    });
    wide.addEventListener("pointerup", end);
    wide.addEventListener("pointercancel", end);
  };
  P._glAway = function(key2) {
    if (this._glMode === "door") {
      this._goAt = 0;
      _click.call(this, { composedPath: () => [{ dataset: { act: "seen" } }] });
      return;
    }
    const now = Date.now();
    this._glPut.set(key2, now);
    for (const [k, t] of this._glPut) if (now - t > 12 * 864e5) this._glPut.delete(k);
    try {
      localStorage.setItem(PUT, JSON.stringify([...this._glPut]));
    } catch (_) {
    }
    if (pile(this).length) return;
    this._goAt = 0;
    _click.call(this, { composedPath: () => [{ dataset: { act: "seen" } }] });
  };
  P._click = function(e) {
    {
      if (performance.now() - (this._glNo || -1e4) < 350) return;
      const act = e.composedPath().find((n) => n.dataset && n.dataset.act)?.dataset.act;
      if (act === "seen") {
        this._view.open = null;
        this._goAt = 0;
      }
      if (!act && ["see", "past", "door"].includes(this._glMode)) {
        const c = e.composedPath().find((n) => n._glKey);
        if (c && this._glMode === "door") this._go(c._glPath);
        else if (c?._glKey === "slab") {
          this._glUnder = 0;
          this._refresh();
        } else if (c) {
          const x = [...this._events, ...this._marks].find((y) => y.key === c._glKey);
          if (x) this._go(x.path);
        }
        return;
      }
    }
    return _click.call(this, e);
  };
}

// src/looks/margin.js
var GAP = 17;
var HALF = 8;
var REACH = 12;
var WEEK2 = 6;
var WEEKPX = 17;
var STEPS = [60, 300, 600, 900, 1800, 3600, 7200, 10800, 21600];
var CSS2 = `
:host([look=margin]) .wide, :host([look=margin]) .line { --tm: 46px; }
:host([look=margin]) .wide { padding-right: var(--tm); }
/* The one way on from here heads the margin, at every size. */
:host([look=margin]) .when .corner { position: absolute; top: 28px; right: var(--side); z-index: 2; } @media (max-height: 720px) { :host([look=margin]) .when .corner { top: 20px; } }
:host([look=margin][tone=alarm]) .wide { padding-right: 0; } :host([look=margin][tone=alarm]) .line { display: none; }

:host([look=margin]) .line { position: absolute; top: 56px; bottom: 16px; right: var(--side); width: var(--tm); height: auto; cursor: ns-resize; border-radius: 4px; }
:host([look=margin]) .line:before { inset: -4px -14px -16px -4px; }
:host([look=margin]) .line .knob, :host([look=margin]) .line .hours { display: none; }
:host([look=margin]) .marks { inset: 0; }
:host([look=margin][touch]) .screen { user-select: none; -webkit-user-select: none; } /* (a thumb drawn in over the words picks none of them up) */

/* A thing: its hour where it is news, a small dot where it is not; under a thumb all are hours. */
.tmh { right: 0; height: 16px; margin-top: -8px; white-space: nowrap; font-weight: 500; font-size: 12.5px; line-height: 16px; font-variant-numeric: tabular-nums; color: var(--soft); transition: color .15s; }
.tmh u { text-decoration: none; transition: opacity .15s; } .tmh s { text-decoration: none; }
.tmh::after { content: ""; position: absolute; right: -11px; top: 5.5px; width: 5px; height: 5px; border-radius: 50%; background: var(--faint); opacity: 0; transition: opacity .15s; }
.tmh.dash u { opacity: 0; } .tmh.dash::after { opacity: 1; }
.line.on .tmh.dash u, .tmh.dash.sel u { opacity: 1; } .line.on .tmh.dash::after, .tmh.dash.sel::after { opacity: 0; }
.tmh.bad { color: var(--late); } .tmh.sel { color: var(--ink); font-weight: 600; } .tmh.next u { color: var(--ink); } .tmh.next s { color: var(--soft); } .tmh i { position: absolute; right: 0; top: 15px; font-style: normal; font-weight: 500; }
/* What is shown: a dot in the margin, beside the hour it comes to. At rest it stands at now. */
.tmdot { right: -13px; width: 9px; height: 9px; margin-top: -4.5px; border-radius: 50%; background: var(--ink); transition: top .3s cubic-bezier(.2,.7,.3,1), background-color .15s; } .line.on .tmdot { transition-duration: .07s, .15s; }
.tmdot.late { background: var(--late); } .tmdot.away { background: var(--soft); }
/* Where the sentence was amber. */
.tmlate { right: -10px; width: 3px; border-radius: 2px; background: var(--late); }
/* The hours of the day: only under a thumb. */
.tms { right: 0; height: 16px; margin-top: -8px; white-space: nowrap; font-weight: 500; font-size: 12.5px; line-height: 16px; color: var(--faint); opacity: 0; transition: opacity .2s; }
.line.on .tms, .tms.here { opacity: 1; }
/* At home, at rest, only small dots stand there: the words have the width. */
:host([look=margin]:not([away]):not([past]):not([touch]):not([tone=alarm])) .top { margin-right: calc(12px - var(--tm)); }
:host([look=margin]) .slot.fill { max-height: 62vh; } :host([look=margin]) .slot.fill.kept { max-height: min(62vh, var(--shot, 62vh)); }
@container (min-width: 560px) {
  :host([look=margin]) .wide, :host([look=margin]) .line { --tm: 64px; } :host([look=margin]) .slot.fill { max-height: 640px; } :host([look=margin]) .slot.fill.kept { max-height: var(--shot, 640px); }
  .tmh, .tms { font-size: 14px; }
}
@media (min-aspect-ratio: 1/1) { @container (min-width: 560px) { :host([look=margin]) .wide:has(.slot.fill), :host([look=margin]) .wide:has(.corner[data-act=now]) { grid-template-columns: minmax(0, 1fr) minmax(0, 50%); column-gap: 24px; } :host([look=margin]) .wide:has(.slot.fill) h1:not(.big), :host([look=margin]) .wide:has(.corner[data-act=now]) h1:not(.big) { font-size: clamp(26px, 4.9cqi, 46px); } } }
@media (prefers-reduced-motion: reduce) { .tmdot { transition: none; } }
`;
var STYLE4 = CSS2.replace(/(^ *|[},{] *)(\.(?:tm|line\.on)[^{}]*)(?=\{)/gm, (_, a, sel) => a + sel.split(",").map((x) => `:host([look=margin]) ${x.trim()}`).join(", ") + " ");
var parts = /* @__PURE__ */ new Map();
var walls = /* @__PURE__ */ new Map();
function wall2(T, tz) {
  T = Math.floor(T);
  let w = walls.get(T);
  if (!w || w.tz !== tz) {
    if (walls.size > 2e3) walls.clear();
    walls.set(T, w = { ...read(T, tz), tz });
  }
  return w;
}
function read(T, tz) {
  let f = parts.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz || void 0, hourCycle: "h23", weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    parts.set(tz, f);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(T * 1e3)).map((x) => [x.type, x.value])), M = "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(p.month) / 3;
  return { day: p.weekday, date: `${p.month} ${p.day}`, h: +p.hour % 24, m: +p.minute, off: Date.UTC(+p.year, M, +p.day, +p.hour % 24, +p.minute, +p.second) / 1e3 - Math.floor(T) };
}
var esc3 = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
function apart2(xs, gap, lo, hi) {
  const n = xs.length;
  if (!n) return [];
  const g2 = Math.min(gap, n > 1 ? (hi - lo) / (n - 1) : gap), pools = [];
  xs.forEach((x, i) => {
    pools.push([x - i * g2, 1]);
    while (pools.length > 1 && pools[pools.length - 2][0] > pools[pools.length - 1][0]) {
      const [b, m] = pools.pop(), [a, k] = pools.pop();
      pools.push([(a * k + b * m) / (k + m), k + m]);
    }
  });
  return pools.flatMap(([v, k]) => Array(k).fill(v)).map((v, i) => Math.min(hi - (n - 1) * g2, Math.max(lo, v)) + i * g2);
}
function lay4(P) {
  const { _build, _scrubTo, _mapOf, _expand, _line, _tripLine, _head, _toNow } = P;
  P._build = function(...a) {
    const r = _build.apply(this, a), root = this.shadowRoot, line = root.querySelector(".line");
    if (line && !line._tm) {
      line._tm = true;
      const real = line.getBoundingClientRect.bind(line);
      line.getBoundingClientRect = () => {
        const b = real();
        return { left: b.top, right: b.bottom, width: b.height, top: b.left, bottom: b.right, height: b.width, x: b.top, y: b.left };
      };
      const at2 = (e) => {
        this._tmPt = { x: e.clientX, y: e.clientY, down: e.type === "pointerdown", edge: real().left };
      };
      root.addEventListener("pointerdown", at2, true);
      root.addEventListener("pointermove", at2, true);
      root.addEventListener("selectstart", (e) => {
        if (this._drag !== null) e.preventDefault();
      });
      line.addEventListener("keydown", (e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          e.stopImmediatePropagation();
          line.dispatchEvent(new KeyboardEvent("keydown", { key: e.key === "ArrowUp" ? "ArrowLeft" : "ArrowRight" }));
        }
      }, true);
    }
    return r;
  };
  P._expand = () => {
  };
  P._opens = () => false;
  P._mapOf = function(...a) {
    return this._tmMap ? this._tmMap : _mapOf.apply(this, a);
  };
  P._tmPlan = function(things, soon, now, len) {
    const tr = this._trip, { start, end } = this._range(now), top = HALF, bottom = len - 5, ts = [], xs = [], put = (t, x) => {
      ts.push(t);
      xs.push(Math.max(x, xs[xs.length - 1] ?? x));
    };
    const week = tr ? 0 : Math.min(WEEK2 * (len > 560 ? 20 : WEEKPX), len * 0.24), a = top + week, b = tr ? bottom : this._reel(bottom - (soon.length ? GAP * soon.length + 6 : 0), start), stop = tr ? end : now;
    const lin = (t) => a + (Math.min(stop, Math.max(start, t)) - start) / Math.max(1, stop - start) * (b - a), gap = len > 560 ? 20 : GAP, ps = apart2(things.map((e) => lin(e.t)), gap, a, b - GAP);
    if (week) put(start - WEEK2 * 86400, top);
    put(start, a);
    things.forEach((e, i) => put(Math.max(start, e.t), ps[i]));
    put(stop, b);
    const later = soon.map((s, i) => b + 6 + GAP * (i + 1));
    soon.forEach((s, i) => put(s.t, later[i]));
    this._tmMap = { ts, xs };
    return { len, now: b, a, start, stop, ps, later, week, at: (t) => {
      const i = ts.findIndex((v) => v > t);
      if (i < 0) return xs[xs.length - 1];
      if (!i) return xs[0];
      return xs[i - 1] + (t - ts[i - 1]) / Math.max(1, ts[i] - ts[i - 1]) * (xs[i] - xs[i - 1]);
    } };
  };
  P._tmRound = function(p, rate) {
    const { ts, xs } = this._tmMap;
    let i = xs.findIndex((v) => v > p);
    if (i < 0) i = xs.length - 1;
    if (!i) i = 1;
    const per = (ts[i] - ts[i - 1]) / Math.max(1, xs[i] - xs[i - 1]), T = ts[i - 1] + (p - xs[i - 1]) * per, least = per * Math.max(rate, 0.12), step = STEPS.find((s) => s >= least) || 43200, step_ = Math.max(rate > 0.6 ? 300 : 60, step), { off } = wall2(T, this._world.tz);
    return Math.round((T + off) / step_) * step_ - off;
  };
  P._scrubTo = function(x, t) {
    const line = this.shadowRoot.querySelector(".line"), r = line.getBoundingClientRect(), pl = this._tmAt, pt = this._tmPt;
    this._tmPt = null;
    if (!r.width || !pl) return;
    if (typeof t !== "number") t = performance.now();
    clearTimeout(this._back);
    let p = x - r.left, rate = 1;
    if (pt) {
      const y = pt.y - r.left, off = Math.max(0, pt.edge - 24 - pt.x), was2 = this._tmWas;
      rate = 1 / (1 + off / 36);
      if (pt.down || !was2) p = y;
      else {
        p = was2.p + (y - was2.y) * rate;
        if (off < was2.off || !off) p += (y - p) * (off ? Math.min(1, (was2.off - off) / (was2.off + 1)) : 1);
      }
      p = Math.min(pl.len - 5, Math.max(HALF, p));
      this._tmWas = { p, y, off };
    }
    this._x = r.left + p;
    const now = this._clock(), tr = this._trip, from = this._at;
    const slow = rate < 0.6, all = (pl.stops || []).map((s) => ({ ...s, r: slow ? Math.max(2, s.r * rate) : s.r, a: s.x, b: s.x })), near = all.map((s) => ({ s, d: Math.abs(s.x - p) })).filter((c) => c.d <= c.s.r).sort((m, n) => m.d - n.d)[0]?.s;
    const home = !near && Math.abs(p - pl.now) <= (tr ? REACH : 7) * (slow ? rate : 1), v = this._view;
    this._t = t;
    this._reach(from, p, pl.now, home);
    const held = this._stop?.id, got = slow ? near || null : this._catch(p, t, near, all, home);
    if (slow) {
      if (got && got.id !== held) this._feel();
      this._stop = got ? { id: got.id, since: t, rest: null, off: false } : null;
      this._at = p;
    }
    clearTimeout(this._tmRest);
    if (got && !near && this._drag !== null && Math.abs(got.x - p) > got.r + 5) this._tmRest = setTimeout(() => {
      if (this._drag === null) return;
      this._stop = null;
      this._at = null;
      this._scrubTo(this._x, performance.now());
    }, 800);
    v.sel = null;
    v.open = null;
    v.note = "";
    v.more = null;
    this._with = null;
    const late = this._late(now), at2 = got ? null : this._tmRound(p, rate), amber = at2 === null ? null : (pl.late || []).find((l) => p >= l.a - 2 && p <= l.b + 2);
    if (amber && this._tmIn !== amber.id && from !== null && !got) this._feel();
    this._tmIn = amber ? amber.id : got ? this._tmIn : null;
    if (got && got.kind === "thing" && tr) return this._choose(got.key);
    this._pick = null;
    this._held = got && got.kind === "thing" ? got.key : null;
    if (home) this._scrub = null;
    else if (got) this._scrub = got.t;
    else {
      const l = amber && late.find((q) => q[2] === amber.first), T = l ? Math.min(l[3], Math.max(l[2], at2)) : at2;
      this._scrub = Math.abs(T - now) < 60 ? null : tr ? Math.min(tr.out ? now - 60 : tr.to, Math.max(tr.from, T)) : T > now ? T : Math.min(now - 60, T);
    }
    this._refresh(true);
  };
  const row = (y, text2, cls, key2 = "") => `<div class="tmh${cls}" data-k="${esc3(key2)}" style="top:${y.toFixed(1)}px"><u>${text2}</u></div>`;
  P._tmHour = function(t, o) {
    const w = wall2(t, this._world.tz);
    return o.h12 ? `${w.h % 12 || 12}:${String(w.m).padStart(2, "0")}` : `${String(w.h).padStart(2, "0")}:${String(w.m).padStart(2, "0")}`;
  };
  P._tmDay = function(t, now) {
    const a = wall2(t, this._world.tz), b = wall2(now, this._world.tz), n = Math.floor((now + b.off) / 86400) - Math.floor((t + a.off) / 86400);
    return !n ? "" : n < 7 ? a.day : a.date;
  };
  P._tmScale = function(pl, now, taken, named2, o) {
    const tz = this._world.tz, out = [], say2 = (T) => {
      const { h } = wall2(T, tz);
      return !o.h12 ? `${String(h).padStart(2, "0")}:00` : h === 12 ? "noon" : `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
    };
    const things = taken.slice(), add = (y, text2, cls = "") => {
      if (y < 0 || y > pl.len || things.some((x) => Math.abs(x - y) < 20) || taken.some((x) => Math.abs(x - y) < 15)) return;
      taken.push(y);
      out.push(`<div class="tms${cls}" style="top:${y.toFixed(1)}px">${esc3(text2)}</div>`);
    };
    if (this._scrub !== null || this._pick !== null) add(pl.now, "now", " here");
    const dawn = (T) => {
      const { off: off2 } = wall2(T, tz);
      return Math.floor((T + off2) / 86400) * 86400 - off2;
    }, s0 = pl.start;
    if (pl.week) for (let d = 1; d <= WEEK2; d++) {
      const T = s0 - (d - 0.5) * 86400;
      add(pl.at(T), wall2(T, tz).day);
    }
    const len = pl.stop - s0, px = (pl.now - pl.a) / Math.max(1, len);
    if (this._trip && this._tmDay(s0, now)) {
      for (let T = dawn(s0) + 43200; T < pl.stop; T += 86400) if (T > s0 && !named2.has(this._tmDay(T, now))) add(pl.at(T), this._tmDay(T, now) || "today");
      return out.join("");
    }
    if (this._trip) add(pl.a, this._tmHour(s0, o));
    const step = [3600, 7200, 10800, 21600].find((s) => s * px >= 84) || 21600, { off } = wall2(s0, tz);
    for (let T = Math.ceil((s0 + off) / step) * step - off; T < pl.stop; T += step) add(pl.at(T), say2(T));
    return out.join("");
  };
  P._tmDraw = function(things, soon, now, T, live, o, said) {
    const root = this.shadowRoot, line = root.querySelector(".line"), len = this._box.width || 400, tr = this._trip, pl = this._tmAt = this._tmPlan(things, soon, now, len);
    const open = live && [...said.loose, ...said.alarm].some((l) => l.since !== null), days = !!tr && !!this._tmDay(tr.from, now), f = this._finger(len);
    const amber = this._amber(now, open, pl.stop).filter(([a, b]) => b > pl.start).map(([a, b, first]) => ({ id: first, first, a: pl.at(a), b: pl.at(b) }));
    const xs = [...pl.ps, pl.now, ...pl.later], reach = (i) => Math.min(REACH, ...[xs[i - 1], xs[i + 1]].filter((x) => x !== void 0).map((x) => Math.abs(x - xs[i]) / 2 + 0.5));
    pl.stops = [...things.map((e, i) => ({ id: e.key, key: e.key, t: e.t, x: pl.ps[i], r: reach(i), kind: "thing" })), ...soon.map((s, i) => ({ id: `soon ${s.t}`, t: s.t, x: pl.later[i], r: reach(things.length + 1 + i), kind: "soon" }))];
    pl.late = amber;
    this._spots = this._dots = pl.stops.filter((s) => s.kind === "thing");
    const shown = tr ? this._pick !== null || live && said.tone === "calm" ? this._events[this._chosen()]?.key : null : live ? null : this._held, taken = [], named2 = /* @__PURE__ */ new Set();
    let m = "", before = "";
    things.forEach((e, i) => {
      const day = days ? this._tmDay(e.t, now) : "", first = day !== before;
      before = day;
      const news = e.news && (!day || first), sel = e.key === shown;
      const byDay2 = news && day && !(sel && this._pick !== null), room2 = (things[i + 1] ? pl.ps[i + 1] : pl.now + 8) - pl.ps[i] >= 32;
      if (byDay2) named2.add(day);
      taken.push(pl.ps[i]);
      m += row(pl.ps[i], byDay2 ? `${esc3(day)}${sel && room2 ? `<i>${esc3(this._tmHour(e.t, o))}</i>` : ""}` : esc3(this._tmHour(e.t, o)), `${news ? "" : " dash"}${e.bad ? " bad" : ""}${sel ? " sel" : ""}`, e.key);
    });
    const free = live && this._drag === null && said.tone === "calm" && root.querySelector(".slot").classList.contains("none") && !this._view.open, next2 = this._next?.first && soon.find((s) => s.say === this._next.first.say);
    soon.forEach((s, i) => {
      const y2 = pl.later[i], h = this._tmHour(s.t, o), is = free && s === (next2 || soon[0]);
      taken.push(y2);
      m += row(y2, is ? `<s>${esc3(s.say.replace(/^the /, ""))}</s> ${h === "12:00" && wall2(s.t, this._world.tz).h === 0 ? "midnight" : h}` : h, `${is ? " next" : " dash"}${!live && T === s.t ? " sel" : ""}`, `soon ${i}`);
    });
    const on_ = pl.stops.some((s) => s.kind === "soon" ? !live && T === s.t : s.key === shown && (this._pick !== null || !tr)), y = f !== null && !on_ && !(live && this._pick === null) ? f : live && this._pick === null ? pl.now : on_ ? pl.stops.find((s) => s.kind === "soon" ? T === s.t : s.key === shown).x : pl.at(T);
    m += amber.map((l) => `<div class="tmlate" style="top:${(l.a - 3).toFixed(1)}px;height:${Math.max(6, l.b - l.a + 6).toFixed(1)}px"></div>`).join("");
    m += this._tmScale(pl, now, taken, named2, o);
    m += `<div class="tmdot${on_ ? "" : live ? this._stale ? " away" : open ? " late" : "" : ""}" style="top:${y.toFixed(1)}px"></div>`;
    this._set(root.querySelector(".marks"), m);
    this._knobWas = null;
    line.setAttribute("aria-orientation", "vertical");
    line.setAttribute("aria-valuetext", live && this._pick === null ? `Now, ${this._tmHour(now, o)}` : root.querySelector(".when b")?.textContent || "");
  };
  P._line = function(said, nx, now, T, live, o) {
    const { start, end } = this._range(now), box = said.package?.since;
    const things = this._marks.map((e) => ({ key: e.key, t: e.on, bad: e.kind === "danger" }));
    if (box >= start && box <= now && !things.some((e) => Math.abs(e.t - box) <= 900)) {
      things.push({ key: "box", t: box });
      things.sort((a, b) => a.t - b.t);
    }
    this._tmDraw(things, nx.soon.filter((s) => s.t > now + 240 && s.t <= end).slice(0, 4), now, T, live, o, said);
  };
  P._tripLine = function(said, now, T, live, o) {
    this._tmDraw(this._events.map((e) => ({ key: e.key, t: e.t, news: !e.cleared, bad: e.kind === "danger" })), [], now, T, live, o, said);
  };
  P._head = function(when2, words5, corner, opens) {
    if (when2 && !this._trip && this._scrub !== null && this._scrub < this._range(this._clock()).start) when2 = `${this._tmDay(this._scrub, this._clock())} ${when2}`;
    return _head.call(this, when2, words5, corner, opens);
  };
  P._toNow = function(...a) {
    this._tmWas = null;
    this._tmIn = null;
    return _toNow.apply(this, a);
  };
}

// src/looks.js
var LOOKS3 = { "one-line": [STYLE, lay], pages: [STYLE2, lay2], "one-thing": [STYLE3, lay3], margin: [STYLE4, lay4] };
function tell(card) {
  const set = (k, on, val = "") => on ? card.getAttribute(k) !== val && card.setAttribute(k, val) : card.hasAttribute(k) && card.removeAttribute(k);
  set("tone", !!card._said, card._said?.tone);
  set("past", card._scrub !== null || card._pick !== null);
  set("touch", card._drag !== null);
  set("open", !!(card._view.open || card._view.sel));
  set("away", !!card._trip);
  set("news", !!card._news?.length || card._lies());
}
function wear(card, name) {
  for (const k of card._worn || []) delete card[k];
  for (const k of ["tone", "past", "touch", "open", "away", "news"]) card.removeAttribute?.(k);
  const look2 = LOOKS3[name], had = new Set(Object.keys(card));
  if (!look2) {
    card._worn = [];
    card.removeAttribute?.("look");
    return "";
  }
  const { _render } = card;
  card._render = function(...a) {
    const r = _render.apply(this, a);
    tell(this);
    return r;
  };
  look2[1](card);
  card._worn = Object.keys(card).filter((k) => !had.has(k) && k !== "_worn");
  card.setAttribute("look", name);
  return look2[0];
}

// src/report.js
function standing(said, w, { inside: inside2 = false, starting: starting2 = false } = {}) {
  const row = (n) => said.look.rows.find((r) => r.name === n), heat = said.look.heat;
  const on = said.lit.length ? [...said.lit, ...said.loose.filter((l) => l.group === "lit").map((l) => w.byKey.get(l.key)).filter(Boolean)] : [], lit = on.length;
  return {
    fine: starting2 ? [] : ["Secure", "Safe"].filter((n) => {
      const r = row(n);
      return r?.ok && !r.blind && !(n === "Secure" && inside2);
    }),
    heat: heat ? `${w.deg(heat.current)}\xB0${heat.to !== void 0 ? ` \u2192 ${heat.to}\xB0` : ""}` : "",
    lit: lit ? `${lit} ${on.every((u) => u.kind === "lights") ? lit === 1 ? "room" : "rooms" : lit === 1 ? "light" : "lights"} lit` : ""
  };
}
function report(said, w, { trip: trip2 = null, news = [], events = [], next: next2 = null, starting: starting2 = false, o = {}, now = said.t } = {}) {
  const calm2 = said.tone === "calm", away2 = !!trip2 && calm2;
  const line = away2 ? told(news, !said.blind, w.tz, { ...o, now }) : text(said.hero);
  let detail = "";
  if (away2 && trip2.out) {
    const s = standing(said, w, { inside: events.some((e) => e.going), starting: starting2 });
    detail = [...s.fine, s.heat, s.lit].filter(Boolean).join(" \xB7 ");
  } else if (calm2) detail = said.proof.join(" \xB7 ");
  else detail = said.tone === "note" ? said.odd : said.does || "";
  return {
    state: away2 && !trip2.out ? `While you were out: ${line}` : line,
    // (back home: the sentence alone would read as the present)
    tone: said.tone,
    people: said.who || "",
    detail,
    next: next2 ? `${next2.say.slice(0, 1).toUpperCase()}${next2.say.slice(1)} ${/^around /.test(next2.at) ? "" : "at "}${next2.at}` : ""
  };
}

// src/store.js
var KEY = "simple-status-teach";
var B = 36;
var HELD = 60;
var seen = (s) => `${s?.last_updated ?? ""}|${s?.state}`;
var MARK = { cleared: "~c", shut: "~s", box: "~b" };
var KEPT2 = 30 * 86400;
function code(key2) {
  let h = 2166136261;
  for (let i = 0; i < key2.length; i++) {
    h ^= key2.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(B);
}
var num = (s) => {
  const n = parseInt(s, B);
  return Number.isFinite(n) ? n : null;
};
function parse(hushText, normalText) {
  const t = { hush: {}, normal: {}, skip: {} };
  for (const part of String(hushText || "").split(",")) {
    const f = part.split(".");
    if (f.length === 3 && f[0]) {
      const at2 = num(f[1]), until2 = num(f[2]);
      if (at2 !== null && until2 !== null) t.hush[f[0]] = { at: at2, until: until2 };
    } else if (f.length === 2 && f[0]) {
      const day = num(f[1]);
      if (day !== null) t.skip[f[0]] = day;
    }
  }
  for (const part of String(normalText || "").split(",")) {
    const f = part.split(".");
    if (f.length === 2 && f[0] && /^[nde]{1,3}$/.test(f[1])) t.normal[f[0]] = f[1];
  }
  return t;
}
function format2(t, now, max = 255) {
  const room2 = (k) => (typeof max === "object" && max ? max[k] : max) ?? 255;
  const fit2 = (parts2, n) => {
    const l = parts2.slice();
    while (l.length && l.map((p) => p.s).join(",").length > n) {
      const i = l.findIndex((p) => !p.keep);
      l.splice(i < 0 ? 0 : i, 1);
    }
    return l.map((p) => p.s).join(",");
  };
  const hush = Object.entries(t.hush || {}).filter(([, x]) => x.until ? x.until > now : now - x.at < 3 * 86400).sort((a, b) => a[1].at - b[1].at).map(([c, x]) => ({ s: `${c}.${Math.floor(x.at).toString(B)}.${Math.round(x.until || 0).toString(B)}`, keep: !x.until }));
  const day = Math.floor(now / 86400);
  const skip = Object.entries(t.skip || {}).filter(([, d]) => d >= day - 1).map(([c, d]) => ({ s: `${c}.${d.toString(B)}` }));
  const normal = Object.entries(t.normal || {}).filter(([, b]) => b).map(([c, b]) => ({ s: `${c}.${b}` }));
  return { hush: fit2([...skip, ...hush], room2("hush")), normal: fit2(normal, room2("normal")) };
}
var roomOf = (s) => {
  const n = Math.floor(+s?.attributes?.max);
  return Math.min(255, Number.isFinite(n) && n > 0 ? n : 100);
};
var Store = class {
  /** where: { hush: "input_text.x", normal: "input_text.y" } or nothing. */
  constructor(where) {
    this.where = where && where.hush && where.normal ? where : null;
    this._local = null;
    this._sent = {};
  }
  _shared(hass) {
    return !!this.where && !!hass?.states?.[this.where.hush] && !!hass.states[this.where.normal];
  }
  /**
   * A helper's text. What this card wrote and Home Assistant has not shown back yet stands in for it, so a second
   * tap builds on the first one's text and does not undo it. Once the helper shows that text, or anything else
   * (another phone wrote), the helper's own text counts again.
   */
  _text(hass, e) {
    const s = hass.states[e], own = s.state === "unknown" || s.state === "unavailable" ? "" : s.state, sent = this._sent[e];
    if (!sent) return own;
    const last3 = sent.values[sent.values.length - 1];
    if (own === last3 || seen(s) !== sent.over && !sent.values.includes(own) || Date.now() / 1e3 - sent.at > HELD) {
      delete this._sent[e];
      return own;
    }
    return last3;
  }
  _texts(hass) {
    if (this._shared(hass)) return [this._text(hass, this.where.hush), this._text(hass, this.where.normal)];
    if (!this._local) {
      try {
        this._local = JSON.parse(localStorage.getItem(KEY) || "[]");
      } catch (_) {
        this._local = [];
      }
      if (!Array.isArray(this._local)) this._local = [];
    }
    return [this._local[0] || "", this._local[1] || ""];
  }
  /** What identifies the stored words, so the card can tell when another phone changed them. */
  stamp(hass) {
    return this._texts(hass).join("|");
  }
  /** As the engine wants it: by the things' own keys. keys: every key that may be named. */
  read(hass, keys) {
    const raw = parse(...this._texts(hass)), by = new Map(keys.map((k) => [code(k), k])), t = { hush: {}, normal: {}, skip: {} };
    for (const kind of ["hush", "normal", "skip"]) for (const [c, v] of Object.entries(raw[kind])) if (by.has(c)) t[kind][by.get(c)] = v;
    return t;
  }
  /** Change what is stored: change(raw) edits the coded form in place. */
  async write(hass, change, now) {
    const was2 = this._texts(hass), raw = parse(...was2);
    change(raw);
    if (this._shared(hass)) {
      const { hush, normal } = this.where, out = format2(raw, now, { hush: roomOf(hass.states[hush]), normal: roomOf(hass.states[normal]) });
      const set = async (e, value, base) => {
        if (base === value) return;
        const sent = this._sent[e] ||= { values: [], over: seen(hass.states[e]) };
        sent.values.push(value);
        sent.at = Date.now() / 1e3;
        try {
          await hass.callService("input_text", "set_value", { entity_id: e, value });
        } catch (err) {
          if (this._sent[e] === sent) {
            sent.values = sent.values.filter((x) => x !== value);
            if (!sent.values.length) delete this._sent[e];
          }
          throw err;
        }
      };
      const done = await Promise.allSettled([set(hush, out.hush, was2[0]), set(normal, out.normal, was2[1])]);
      const failed = done.find((d) => d.status === "rejected");
      if (failed) throw failed.reason;
    } else {
      const out = format2(raw, now);
      this._local = [out.hush, out.normal];
      try {
        localStorage.setItem(KEY, JSON.stringify(this._local));
      } catch (_) {
      }
    }
  }
  /** Until when things were put away on any device: { cleared, shut, box } (seconds; 0: never). Only helpers are shared: without them each device keeps its own. */
  marks(hass) {
    if (!this._shared(hass)) return { cleared: 0, shut: 0, box: 0 };
    const raw = parse(...this._texts(hass));
    return { cleared: raw.hush[MARK.cleared]?.at || 0, shut: raw.hush[MARK.shut]?.at || 0, box: raw.hush[MARK.box]?.at || 0 };
  }
  /** Put away up to these times ({ cleared, shut, box }, those that changed), for every device. Without helpers there is nothing to write. */
  mark(hass, at2, now) {
    return this._shared(hass) ? this.write(hass, (r) => {
      for (const [k, t] of Object.entries(at2)) r.hush[MARK[k]] = { at: Math.ceil(t), until: Math.round(now + KEPT2) };
    }, now) : Promise.resolve();
  }
  // ceil: what happened in that very second was seen too
  hush(hass, key2, now, until2) {
    return this.write(hass, (r) => {
      r.hush[code(key2)] = { at: Math.floor(now), until: until2 ? Math.round(until2) : 0 };
    }, now);
  }
  // floor: it holds from this very second
  flag(hass, key2, now) {
    return this.write(hass, (r) => {
      delete r.hush[code(key2)];
      delete r.normal[code(key2)];
    }, now);
  }
  normal(hass, key2, band2, now) {
    return this.write(hass, (r) => {
      const c = code(key2), b = r.normal[c] || "";
      if (!b.includes(band2)) r.normal[c] = b + band2;
      delete r.hush[c];
    }, now);
  }
  skip(hass, entity, day, now) {
    return this.write(hass, (r) => {
      r.skip[code(entity)] = day;
    }, now);
  }
};

// src/styles.js
var STYLES = `
:host { display: block; direction: ltr; text-align: left; } /* (every word here is English, also on a page that runs from right to left) */
ha-card { display: block; --bg: #F5F1E8; --ink: #1D1B18; --soft: #6F6A60; --faint: #A39C8D; --rule: #DDD6C8; --mark: #F2C14E; --late: #C77700; --btn: #1D1B18; --btnink: #F5F1E8;
  background: var(--bg); color: var(--ink); border: 0; box-shadow: none; border-radius: 28px; overflow: hidden; transition: background .6s, color .6s;
  font-family: ui-serif, "New York", "Iowan Old Style", "Palatino Linotype", Georgia, serif; -webkit-font-smoothing: antialiased; }
ha-card.night { --bg: #121315; --ink: #F1ECE2; --soft: #A39D90; --faint: #77726A; --rule: #2A2B2E; --late: #F2C14E; --btn: #F1ECE2; --btnink: #121315; }
ha-card.alarm { --bg: #9E1B12; --ink: #FFF6EE; --soft: #F6CFC4; --faint: #D98C7E; --rule: #B8443A; --mark: #FFF6EE; --late: #FFF6EE; --btn: #FFF6EE; --btnink: #9E1B12; }
/* On a page of its own the page is the paper: no frame, and the words begin where the page's own do. */
:host([own]) ha-card { background: none; border-radius: 0; overflow: visible; transition: none; }
:host([own]) .screen { --side: 6px !important; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.screen { container-type: inline-size; min-height: var(--simple-status-height, min(560px, calc(100dvh - 190px))); --side: 26px; padding: 28px var(--side) 18px; position: relative; display: flex; flex-direction: column; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: inherit; border-radius: 4px; }
button:focus-visible, .line:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
.when, .why, .slot, .line, .list { font-family: -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; }
.aloud { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

/* The one small line over the sentence. Everything on the card begins at the same left edge. */
.when { font-weight: 500; font-size: 14px; line-height: 20px; color: var(--soft); display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; min-height: 20px; }
.when b { font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
/* Always one row, so the sentence under it never moves: what has no room (a wide font, a small phone) goes to a second row far enough down to be cut off. */
.toks { min-width: 0; overflow: hidden; box-sizing: border-box; max-height: 48px; padding: 14px 4px; margin: -14px -4px; } .tks { display: flex; flex-wrap: wrap; align-items: baseline; row-gap: 20px; margin-left: -1.1em; } .tk { display: flex; align-items: baseline; min-width: 0; } .tk > i { flex: none; width: 1.1em; text-align: center; font-style: normal; }
.when button { position: relative; } .when button::after { content: ""; position: absolute; inset: -14px -4px -10px; } /* (a finger's height, for 20 px of line; it ends where the sentence begins) */
/* What was checked is behind this: a hairline, 7 px wide, that points to where it opens. All that is left of the line is its button. */
.more { flex: 1 0 22px; align-self: stretch; margin-left: -8px; } .more::before { content: ""; position: absolute; left: 1px; top: 6px; width: 5px; height: 5px; border: solid var(--soft); border-width: 0 1.2px 1.2px 0; transform: scaleY(.8) rotate(45deg); } .when .more::after { inset: -14px -10px -10px -4px; }
/* The one way on from here: Clear, Close or Back, always in this corner, never two. */
.corner { flex: none; font-weight: 600; color: var(--ink); } .when .corner::after { inset: -14px -22px -10px -18px; }
/* A word that can be touched, wherever it stands, is in full ink. The only line ever under one is how far along the thing is. */
.u, p.body .o { background: linear-gradient(currentColor, currentColor) 0 100% / var(--p, 0%) 1.5px no-repeat; color: var(--ink); }
.u { border-radius: 4px 4px 0 0; padding-bottom: 2px; margin-bottom: -2px; } .u.sel { background-color: color-mix(in srgb, var(--ink) 12%, transparent); }

/* Two sizes. Large: there is nothing to read here. The other: read this. */
h1 { font-weight: 500; letter-spacing: -.02em; margin: 16px 0 0; font-size: clamp(24px, 8.5cqi, 40px); line-height: 1.12; text-wrap: balance; overflow-wrap: break-word; }
h1 > button:not(.w) { display: block; letter-spacing: inherit; text-wrap: balance; }
h1.big { font-size: clamp(46px, 17.5cqi, 78px); line-height: 1; letter-spacing: -.035em; }
h1.long { font-size: clamp(22px, 7.4cqi, 34px); }
h1 .w { display: inline; border-radius: 3px; padding: 0 .06em; margin: 0 -.06em; background: linear-gradient(transparent 58%, var(--mark) 58%, var(--mark) 94%, transparent 94%); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.night h1 .w { background: none; color: var(--mark); padding: 0; margin: 0; }
.alarm h1 { font-size: clamp(28px, 10.6cqi, 48px); }
.alarm h1 .w { background: none; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: .12em; }
h1 .w.sel { background: var(--mark); } .night h1 .w.sel { background: color-mix(in srgb, var(--mark) 22%, transparent); }
.then h1 { opacity: .82; }

.why { font-weight: 500; font-size: 14px; line-height: 20px; color: var(--soft); margin: 10px 0 0; text-wrap: balance; }
.saw { font-size: clamp(16px, 4.8cqi, 19px); line-height: 1.35; color: var(--soft); margin: 8px 0 0; text-wrap: pretty; } .saw b { font: 600 14px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); margin-right: 4px; }
p.body { font-size: clamp(17px, 6cqi, 22px); line-height: 1.6; color: var(--soft); margin: 12px 0 0; text-wrap: pretty; }
p.body .o { display: inline; font-weight: 500; white-space: nowrap; border-radius: 4px 4px 0 0; padding: 0 0 .15em; }
p.body .nb { white-space: nowrap; }
p.body .o.wrap { white-space: normal; } p.body .o.sel { background-color: color-mix(in srgb, var(--ink) 12%, transparent); }
p.body b { font-weight: 500; color: var(--ink); }

.wide { flex: 1; display: flex; flex-direction: column; }
.grow { flex: 1; min-height: 16px; }
/* The one place for buttons, always just above the line. */
.slot { margin: 0 0 4px; } .slot.none { margin: 0; }
.cap { display: flex; align-items: baseline; gap: 12px; font-size: 14px; line-height: 20px; color: var(--soft); margin: 0 0 9px; } .cap:last-child { margin-bottom: 6px; }
.cap b, .cap button { color: var(--ink); font-weight: 600; } .cap > button { margin-left: auto; white-space: nowrap; padding: 6px 0; margin-block: -6px; } .cap > button:disabled { color: var(--soft); }
.cap .u { position: relative; } .cap .u::after { content: ""; position: absolute; inset: -10px 0; }
/* A name in the line that is a word itself ("hall, kitchen"): as it was read, and a finger's height to hit. */
.cap .n { font-weight: inherit; white-space: nowrap; line-height: 1.4; } .cap .n::after { inset: -4.5px -2px; } .cap.names { line-height: 2.2; } /* (lines of names stand as far apart as a name can be hit: one on the next line is not under the finger that meant this one) */
.row { display: flex; gap: 8px; } .go { text-wrap: balance; }
.go { flex: 1 1 0; min-width: 0; min-height: 56px; display: flex; align-items: center; justify-content: center; text-align: center; padding: 8px 14px; border-radius: 19px; background: var(--btn); color: var(--btnink); font-weight: 600; font-size: 17px; line-height: 1.15; transition: transform .12s, opacity .2s; }
button.go:active { transform: scale(.985); }
.go.quiet { background: none; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--rule); }
.go.armed { background: none; color: var(--ink); box-shadow: inset 0 0 0 2px var(--late); }
.go.s { flex: 0 0 72px; font-size: 24px; } .go.t { font: 500 26px/1 ui-serif, "New York", Georgia, serif; }
.go[disabled] { opacity: .5; cursor: default; }
.does { font-size: 14px; line-height: 1.6; color: var(--soft); margin: 10px 0 0; }
.does .u { font-weight: 600; padding: 3px 0; }

/* What happened while nobody was home: the picture takes the room there is. */
.slot.fill { flex: 100 1 128px; min-height: 128px; max-height: 480px; display: flex; flex-direction: column; margin-top: 14px; } .slot.fill.kept { max-height: var(--shot, 480px); } .then .top:has(.corner[data-act=now]) { min-height: var(--said, 0); } /* (a time out: the picture and the sentence keep the room they had when the finger came down) */
.shot { position: relative; flex: 1; min-height: 0; width: 100%; border-radius: 20px; overflow: hidden; background: var(--rule) 50% 60% / cover; } @keyframes come { from { opacity: 0; } } .shot[disabled] { cursor: default; }
.shot img { animation: come .13s; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 60%; } /* (a tall picture of a door: who stands there, and what was put down) */ .shot[data-act=package] { background-position: 50% 82%; } .shot[data-act=package] img { object-position: 50% 82%; } /* (and what lies there: on the ground) */
.line .ev { top: 19px; width: 34px; height: 34px; margin-left: -17px; border-radius: 50%; background: var(--rule); box-shadow: 0 0 0 2.5px var(--bg); } .ev img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; object-position: 50% 35%; display: block; }
.line .ev.bare { top: 31px; width: 10px; height: 10px; margin-left: -5px; background: var(--ink); } .line .ev.bad { background: var(--late); } .line .ev.hole { background: var(--bg); box-shadow: inset 0 0 0 2px var(--soft), 0 0 0 2.5px var(--bg); }
.line .ev.bare.old { top: 33px; width: 6px; height: 6px; margin-left: -3px; background: var(--soft); box-shadow: 0 0 0 2px var(--bg); } /* seen and put away: a small dot, still there to touch */
.line .ev.seen:not(.bare) { top: 25px; width: 22px; height: 22px; margin-left: -11px; } .line .ev.bare.seen { top: 32.5px; width: 7px; height: 7px; margin-left: -3.5px; } .ev.seen.held:not(.bare) { scale: 1.7; } .ev.bare.seen.held { scale: 1.8; } .ev.seen i { min-width: 13px; height: 13px; padding: 0 3px; font-size: 9px; line-height: 13px; } .ev.bare.seen i { right: -9px; top: -10px; } /* not new: smaller */
/* On the day's line: smaller, and they may lie over each other, the newest on top; the one that is shown is in front, as large as on a time out. */
.line .ev.face { top: 22px; width: 28px; height: 28px; margin-left: -14px; box-shadow: 0 0 0 2px var(--bg); } .ev.face i { left: -6px; right: auto; } .ev.face.sel.held { scale: 1.22; }
.ev.sel { z-index: 1; box-shadow: 0 0 0 2.5px var(--bg), 0 0 0 4.5px var(--ink); }
.ev i { position: absolute; right: -5px; top: -5px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 9px; background: var(--ink); color: var(--bg); font: 700 10.5px/16px -apple-system, system-ui, sans-serif; text-align: center; } .ev.bare i { right: -11px; top: -11px; }

.line { position: relative; height: 72px; touch-action: none; cursor: ew-resize; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; border-radius: 6px; }
/* A finger on it moves the line and never the page, and it can be taken from the edge of the card to the edge: at now the knob stands at the line's very end. */
.line:before { content: ""; position: absolute; inset: 0 -20px -12px; } :host([own]) .line:before { left: -14px; right: -14px; } :host([own]) .when .corner::after { right: -14px; } /* (nothing reaches past the page, whose own edge is as narrow as 14 px) */
.line div { position: absolute; pointer-events: none; } .marks, .hours { inset: 0; } .marks.wide { left: -8px; right: -8px; border: solid transparent; border-width: 0 8px; -webkit-mask-image: linear-gradient(90deg, transparent, #000 var(--from), #000 calc(100% - var(--to)), transparent); mask-image: linear-gradient(90deg, transparent, #000 var(--from), #000 calc(100% - var(--to)), transparent); } /* stretched: it fades where it goes on */
.track { left: 0; right: 0; top: 35.5px; height: 1px; background: var(--rule); }
.seg.in { top: 34px; height: 4px; border-radius: 2px; background: var(--ink); }
.seg.out { top: 35.5px; height: 1px; background: var(--soft); }
.seg.guest { top: 34.5px; height: 3px; border-radius: 2px; background: var(--soft); }
.seg.gap { top: 34px; height: 4px; background: var(--bg); }
.seg.late { top: 32px; height: 8px; min-width: 3px; border-radius: 4px; background: var(--late); }
.dot { top: 33px; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: var(--bg); box-shadow: inset 0 0 0 1.5px var(--faint); } .dot.was { background: var(--soft); box-shadow: 0 0 0 2px var(--bg); } .here { top: 31.5px; width: 9px; height: 9px; margin-left: -4.5px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 2px var(--bg); } /* now, while another moment is shown */
/* One row of words, under the line. At rest: the name of what comes next, or the hour of what is shown, each at its place. Under a finger: the hours of the line. */
.name { top: 56px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; font-size: 12.5px; line-height: 16px; color: var(--ink); } .name s { text-decoration: none; color: var(--soft); } .name.mid { transform: translateX(-50%); } .name.at { color: var(--soft); }
.knob { top: 29px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 4px var(--bg); } .knob.late { background: var(--late); } .knob.away { background: var(--soft); }
.hours { font-weight: 500; font-size: 12.5px; line-height: 16px; color: var(--faint); opacity: 0; transition: opacity .2s; } .line.on .hours { opacity: 1; }
.hours span { position: absolute; top: 56px; transform: translateX(-50%); white-space: nowrap; } .hours span.first, .hours span.last { transform: none; }
.knob.gone { display: none; } .knob { z-index: 2; transition: top .15s, width .15s, height .15s, margin-left .15s, background-color .15s, box-shadow .15s; }
/* Under a finger, and on a thing that was touched: a ring to look through, as large as what it stands on. */
.knob.lens { top: 16.5px; width: 39px; height: 39px; margin-left: -19.5px; background: transparent; box-shadow: 0 0 0 1.5px var(--ink); }
.knob.lens.small { top: 23.5px; width: 25px; height: 25px; margin-left: -12.5px; } .ev.sel.held:not(.hole) { box-shadow: 0 0 0 2.5px var(--bg); } .ev.held { scale: 1.1; } .ev.bare.held { scale: 1.3; } .ev.bare.old.held { scale: 1.8; } /* (one ring, the knob's: what is shown is larger) */

.list { margin: 8px 0 0; padding: 0; list-style: none; text-wrap: pretty; }
.list li { display: grid; grid-template-columns: 20px 1fr; align-items: baseline; padding: 3.5px 0; font-size: 14px; line-height: 20px; color: var(--soft); }
.list li em { font-style: normal; color: var(--soft); }
/* What is not as it should be has the colour of a warning, its name too, and only that much of the row: not the good news beside it. */
.list .no em, .list .no .amiss, .list .no .amiss .u.n { color: var(--late); } .list .no .amiss { font-weight: 600; }
.list .u { position: relative; } .list .u::after { content: ""; position: absolute; inset: -6px 0; }
.list li.pick { display: block; padding: 0; } .list .pick .row { display: block; width: 100%; padding: 9px 0; } .list .pick b, .list .pick span { display: block; } .list .pick span { font-size: 13.5px; } .list .pick .sel b { color: var(--late); }

/* A low screen (a folded phone, a phone on its side): the same, closer together. */
@media (max-height: 720px) {
  .slot.fill { margin-top: 10px; }
  .screen { --side: 22px; padding: 20px var(--side) 12px; }
  h1 { margin-top: 10px; } h1.big { font-size: clamp(42px, 15cqi, 64px); }
  p.body { margin-top: 6px; line-height: 1.52; font-size: clamp(16px, 5.6cqi, 20px); }
  .grow { min-height: 8px; } .go { min-height: 50px; border-radius: 17px; }
}
/* The smallest phones: the line over the sentence a little smaller and closer, so that the hour and how many rooms were lit both have room, in any font. */
@container (max-width: 280px) { .when { font-size: 13px; gap: 8px; } .tks { margin-left: -.9em; } .tk > i { width: .9em; } }
/* A wide card (an unfolded phone, a tablet): larger, and the button at the side a thumb is on. */
@container (min-width: 560px) {
  .slot { align-self: flex-end; width: min(400px, 100%); } .slot.fill { align-self: stretch; width: 100%; max-height: 640px; } .slot.none { width: 0; }
  h1 { font-size: clamp(38px, 7.6cqi, 60px); } h1.big { font-size: clamp(64px, 14cqi, 116px); } h1.long { font-size: clamp(32px, 6.2cqi, 48px); }
  p.body { font-size: clamp(20px, 4cqi, 28px); }
}
/* Wide enough for two: the sentence on one side, its button on the other, the day across both. */
@container (min-width: 760px) {
  .wide { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 34%); grid-template-rows: 1fr; column-gap: 40px; margin-bottom: 6px; }
  .wide .grow { display: none; } .wide .slot { align-self: end; width: auto; } .wide .slot.fill { align-self: stretch; margin-top: 0; }
  .wide:has(.slot.none) { grid-template-columns: 1fr; }
  .wide:has(.slot.fill), .wide:has(.corner[data-act=now]) { grid-template-columns: minmax(0, 1fr) minmax(320px, 46%); } /* (along the line the words keep their column, with a picture beside them or without) */
  h1 { font-size: clamp(36px, 6cqi, 60px); } h1.big { font-size: clamp(64px, 12cqi, 116px); } h1.long { font-size: clamp(30px, 5cqi, 48px); }
  p.body { font-size: clamp(20px, 3.4cqi, 28px); }
}
/* A screen that is wide for its height (an open foldable on its side): a picture stands beside the words, as tall as there is room for, and not as a strip under them. */
@media (min-aspect-ratio: 1/1) { @container (min-width: 560px) {
  .wide:has(.slot.fill), .wide:has(.corner[data-act=now]) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 46%); grid-template-rows: 1fr; column-gap: 28px; margin-bottom: 6px; }
  .wide:has(.slot.fill) .grow, .wide:has(.corner[data-act=now]) .grow { display: none; } .wide .slot.fill { align-self: stretch; margin-top: 0; }
  .wide:has(.slot.fill) h1:not(.big), .wide:has(.corner[data-act=now]) h1:not(.big) { font-size: clamp(28px, 5.4cqi, 48px); }
} }
@media (prefers-reduced-motion: reduce) { .shot img { animation: none; } ha-card, .go, .knob { transition: none; } }
`;

// src/touch.js
var DO = { lock: "Lock", close: "Close", off: "Turn off", pause: "Pause", play: "Play", stop: "Stop", dock: "Send home", shut: "Shut off" };
var IS = { unlocked: "unlocked", open: "open", lit: "on", tv: "on", speaker: "playing", running: "running", heating: "heating", cooling: "cooling", cleaning: "cleaning", returning: "heading back" };
var BAND = { n: "at night", d: "by day", e: "in the evening" };
var wakes = (night, h12) => h12 ? night ? "6 AM" : "5 PM" : night ? "06:00" : "17:00";
var isNight = (T, tz) => {
  const h = hourOf(T, tz);
  return h >= 17 || h < 6;
};
var bare3 = (n) => {
  const s = String(n).replace(/^the /, "");
  return s.slice(0, 1).toUpperCase() + s.slice(1);
};
var call = (how, f, entity) => ({ how, key: f.u.key, entity, ask: how === "lock" || how === "close", name: f.u.label || f.u.name });
var key = (how, f, entity, more) => {
  const c = call(how, f, entity);
  return { label: DO[how], calls: [c], ask: c.ask, ...more };
};
function stepper(hass, entity, keep) {
  const s = hass.states?.[entity], a = s?.attributes || {}, can = +a.supported_features || 0;
  if (!s || !known(s.state) || s.state === "off") return null;
  const step = a.target_temp_step > 0 ? a.target_temp_step : hass.config?.unit_system?.temperature === "\xB0C" ? 0.5 : 1, min = a.min_temp ?? -Infinity, max = a.max_temp ?? Infinity;
  if (can & 1 && typeof a.temperature === "number") return { entity, value: a.temperature, step, min, max };
  const low = a.target_temp_low, high = a.target_temp_high, now = a.current_temperature;
  if (!(can & 2) || typeof low !== "number" || typeof high !== "number") return null;
  const on = keep === "low" || keep === "high" ? keep : a.hvac_action === "cooling" ? "high" : /heating$/.test(a.hvac_action) || typeof now !== "number" || now - low <= high - now ? "low" : "high";
  return on === "low" ? { entity, value: low, step, min, max: Math.min(max, high), side: on, low, high } : { entity, value: high, step, min: Math.max(min, low), max, side: on, low, high };
}
function bedStep(hass, entity, keep) {
  const s = hass.states?.[entity], a = s?.attributes || {};
  if (!s || !known(s.state) || s.state === "off") return null;
  if (!airs(s.state, a)) return stepper(hass, entity, keep);
  const all = a.fan_modes.map((m) => parseInt(m, 10)).sort((x, y) => x - y), value = parseInt(a.fan_mode, 10);
  return (+a.supported_features || 0) & 8 && Number.isFinite(value) ? { entity, value, step: all[1] - all[0] || 5, min: all[0], max: all[all.length - 1], air: true } : null;
}
var side = (step, value = step?.value) => step?.side ? `${step.side === "low" ? "heat" : "cool"} to ${value}\xB0` : "";
function touch(w, said, k, T, hass, keep) {
  const h12 = w.opts.h24 !== true, o = { h12 }, snooze = `Snooze until ${wakes(isNight(T, w.tz), h12)}`, own = (e) => /^[a-z_]+\.[a-z0-9_]+$/.test(e) ? e : null;
  const from = (f2) => f2.atLeast ? "" : ` since ${since(f2.since, T, w.tz, { h12, ampm: false })}`;
  if (k === "package") {
    const p = said.package;
    return p && { title: "Package", text: `${p.where || "at the door"} since ${since(p.since, T, w.tz, { h12, ampm: false })}`, keys: p.path ? [{ label: "See the package", act: "package" }] : [] };
  }
  const d = (said.didnt || []).find((x) => x.key === k);
  if (d) {
    const r = d.rule, kind = r && (r.script ? "script" : "automation"), name = r && bare3(r.name), on2 = d.call && `Turn ${d.call.name} on`;
    return { title: name || d.what, text: r ? `${new RegExp(`${kind}s?$`, "i").test(name) ? "" : `${kind} `}${r.did}` : d.usual ? `${d.text.trim()}` : "", open: r?.entity || own(d.units[0].key), keys: d.call ? [{ label: on2.length > 32 ? "Turn the lights on" : on2, calls: [d.call], ask: false, quiet: true }] : [] };
  }
  const a = said.aside.find((x) => x.key === k);
  if (a) {
    const text2 = a.alarm ? a.until ? `silenced until ${clock(a.until, w.tz, o)}` : "marked as handled" : a.how === "hush" ? a.until ? `snoozed until ${clock(a.until, w.tz, o)}` : "snoozed until it ends" : "always snoozed at this hour";
    return { title: bare3(a.name), text: text2, open: k, keys: [{ label: a.alarm ? "Show the alarm again" : "End snooze", act: "flag", quiet: true }] };
  }
  if (k === "lit") {
    const l = said.lit || [], free = l.filter((u2) => !(u2.area && said.guarded?.has(u2.area))), name = (u2) => (u2.place || u2.label || u2.name).replace(/^the /, ""), some = l.slice(0, 4), more = l.length > 4 ? ` and ${l.length - 4} more` : "";
    if (!l.length) return null;
    return { title: "Lights", text: `${some.map(name).join(", ")}${more}`, words: [...some.flatMap((u2, i) => [...i ? [", "] : [], { t: name(u2), k: u2.key }]), ...more ? [more] : []], keys: free.length ? [{ label: free.length > 1 ? "Turn all off" : "Turn off", calls: free.map((u2) => ({ how: "off", key: u2.key, entity: u2.key, ask: false, name: u2.label || u2.name })), ask: free.length > 1, quiet: true }] : [] };
  }
  if (k === "group:bed") {
    const fs = said.facts.filter((f2) => f2.group === "bed"), name = (f2) => (w.mine(f2.u) ? "your bed" : f2.u.label || f2.u.name).replace(/^the /, "");
    return fs.length ? { title: "Beds", text: fs.map(name).join(", "), words: fs.flatMap((f2, i) => [...i ? [", "] : [], { t: name(f2), k: f2.u.key }]), keys: [] } : null;
  }
  if (k.startsWith("group:")) {
    const g2 = k.slice(6), fs = said.facts.filter((f2) => f2.group === g2 && f2.tier === "going"), fix = fs.filter((f2) => f2.fix);
    if (!fs.length) return null;
    const how = fix[0]?.fix[0], same2 = fix.filter((f2) => f2.fix[0] === how);
    return { title: g2 === "speaker" ? "Music" : g2 === "tv" ? "TVs" : bare3(g2), text: fs.map((f2) => f2.u.place.replace(/^the /, "") || f2.u.name).join(", "), keys: same2.length ? [{ label: `${DO[how]}${how === "dock" ? "" : " all"}`, calls: same2.map((f2) => call(how, f2, f2.fix[1])), ask: how === "lock" || how === "close" }] : [] };
  }
  const list3 = (l) => l.flatMap((i, n) => [...n ? [", "] : [], { t: i.name, k: i.key }]);
  if (k === "silent") {
    const l = alone({ things: said.silent || [], out: w.quiets?.out }, T);
    return l.length ? { title: "Not answering", text: l.map((i) => i.name).join(", "), words: list3(l), keys: [] } : null;
  }
  let f = said.facts.find((x) => x.u.key === k && x.tier !== "small");
  if (f?.group === "power") return { title: bare3(f.u.label), text: f.things.map((i) => i.name).join(", "), words: list3(f.things), keys: [{ label: snooze, act: "fine", quiet: true, what: bare3(f.u.label), always: `Always snooze ${BAND[band(hourOf(T, w.tz))]}` }] };
  const u = w.byKey.get(k);
  if (u?.kind === "bed") {
    if (!f) return null;
    const name = w.mine(u) ? "your bed" : u.label || u.name;
    return { title: bare3(name), text: `${BED2[f.mode] || "on"}${from(f)}`, open: own(k), step: bedStep(hass, k, keep), keys: f.fix ? [{ label: DO.off, calls: [{ how: "off", key: k, entity: f.fix[1], ask: false, name }], ask: false, quiet: true, link: true }] : [] };
  }
  if (u?.kind === "climate") {
    const r = w.climateAt(u, T), guarded = u.area && said.guarded?.has(u.area), step = guarded ? null : stepper(hass, k, keep);
    return { title: bare3(u.name), text: known(r?.current) && Number.isFinite(+r.current) ? `${w.deg(r.current)}\xB0 now` : "", open: k, step, keys: f?.group === "cold" && f.tier === "loose" ? [{ label: snooze, act: "fine", quiet: true, link: true, what: bare3(u.name), always: "" }] : [] };
  }
  const lit = !f && (said.lit || []).find((x) => x.key === k), on = lit ? w.active(lit, T) : null;
  if (on?.on) {
    const guarded = !!(lit.area && said.guarded?.has(lit.area));
    f = { u: lit, tier: "going", group: "lit", since: on.since, atLeast: on.atLeast, fix: guarded ? null : ["off", lit.key], guarded };
  }
  if (!f) {
    const b = (said.look?.blind || []).find((i2) => i2.u.key === k);
    if (b) return { title: `${bare3(b.u.label || b.u.name)}${b.u.kind === "bad" ? " sensor" : ""}`, text: `not answering ${silentFor(b.a.since, T, w.tz, o)}`, open: own(k), keys: [] };
    const i = (said.upkeep || []).find((x) => x.entity === k);
    const q = !i && (said.silent || []).find((x) => x.key === k);
    if (q) return { title: bare3(q.name), text: q.open ? "not answering since Home Assistant started" : `not answering ${silentFor(q.since, T, w.tz, o)}`, open: own(k), keys: [] };
    return i ? { title: i.name, text: `${i.what}${i.since ? ` since ${since(i.since, T, w.tz, o)}` : ""}`, open: own(k), keys: [] } : null;
  }
  const is = f.held !== void 0 ? `not answering ${silentFor(f.held, T, w.tz, o)}; ${f.how || IS[f.group]} then` : `${f.how || IS[f.group] || "on"}${from(f)}`;
  const out = { title: f.group === "tv" && f.u.place ? "TV" : bare3(f.u.label || f.u.name), text: `${f.u.place && f.group === "tv" ? `${f.u.place.replace(/^the /, "")}, ` : ""}${is}`, open: own(k), keys: [] };
  const s = hass.states?.[k], feat = +s?.attributes?.supported_features || 0;
  if (f.guarded) out.text += "; not switched from here just now";
  else if (f.group === "tv") {
    if (s?.state === "playing" && feat & 1) out.keys.push(key("pause", f, k));
    else if (s?.state === "paused" && feat & 16384) out.keys.push(key("play", f, k));
    if (feat & 256) out.keys.push(key("off", f, k, { quiet: out.keys.length > 0 }));
  } else if (f.group === "cleaning") {
    if (feat & 4) out.keys.push(key("pause", f, k));
    if (feat & 16) out.keys.push(key("dock", f, k, { quiet: out.keys.length > 0 }));
  } else if (f.fix) out.keys.push(key(f.fix[0], f, f.fix[1], lit ? { quiet: true } : void 0));
  if (f.tier === "loose") {
    if (!f.fix && !f.guarded && f.held === void 0) out.text += "; the house cannot do this one";
    out.keys.push({ label: snooze, act: "fine", quiet: true, what: out.title, always: f.why === "away" ? "" : `Always snooze ${BAND[band(hourOf(T, w.tz))]}` });
  }
  return out;
}
var DOING = { on: "Turning on", lock: "Locking", close: "Closing", off: "Turning off", pause: "Pausing", play: "Starting", stop: "Stopping", dock: "Sending home", shut: "Shutting off" };
var doing = (calls) => `${calls.every((c) => c.how === calls[0].how) ? DOING[calls[0].how] : "Putting it right"}\u2026`;
var PAST = { on: "on", lock: "locked", close: "closed", off: "off", pause: "paused", play: "playing", stop: "stopped", dock: "heading back", shut: "shut off" };
var NOT = { on: "did not turn on", lock: "did not lock", close: "did not close", off: "did not turn off", pause: "did not pause", play: "did not start", stop: "did not stop", dock: "did not turn back", shut: "is still open" };
var patience = (calls) => Math.max(...calls.map((c) => ({ close: 45, shut: 45, lock: 20, dock: 20 })[c.how] || 12));
function did(c, w, states) {
  const s = states[c.entity]?.state, u = w.byKey.get(c.key);
  if (c.how === "on") return !!u && u.ents.some((e) => states[e]?.state === "on");
  if (c.how === "lock") return s === "locked";
  if (c.how === "close" || c.how === "shut") return s === "closed" || s === "off";
  if (c.how === "off" && u?.kind === "bed") return s === "off";
  if (c.how === "off") return u && (u.kind === "lights" || u.kind === "light") ? u.ents.every((e) => states[e]?.state !== "on") : ["off", "standby", "unavailable"].includes(s);
  if (c.how === "pause") return s !== "playing" && s !== "cleaning";
  if (c.how === "play") return s === "playing";
  if (c.how === "stop") return s !== "playing";
  if (c.how === "dock") return s === "returning" || s === "docked";
  return true;
}
function outcome(calls, fine) {
  if (fine && calls.length > 2 && calls.every((c) => c.how === "off" && /^lights?[.:]/.test(c.key))) return `Lights off in ${calls.length} rooms`;
  const l = calls.map((c) => `${String(c.name).replace(/^the /, "")} ${(fine ? PAST : NOT)[c.how]}`), s = l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
  return s.slice(0, 1).toUpperCase() + s.slice(1);
}

// src/card.js
var VERSION = true ? "0.18.0" : "dev";
var TAG = "simple-status-card";
var esc4 = (s) => String(s ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
var lower = (s) => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
var bare4 = (name) => cap(String(name).replace(/^the /, ""));
var tied = (html) => html.replace(/(\d) h (\d+) min/g, "$1&nbsp;h&nbsp;$2&nbsp;min").replace(/(\d) (h|min|sec|%|AM|PM)(?![a-z])/g, "$1&nbsp;$2");
var isEntity = (k) => typeof k === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(k);
var SETTLE3 = 400;
var CONFIRM = 550;
var SNAP = 900;
var ours = (p) => typeof p === "string" && /^\/(?![\/\\])/.test(p);
var WARN = 3e3;
var SLOW = 8e3;
var SOON2 = 1e4;
var HIDDEN = 300;
var RETRY = [30, 120, 600];
var starting = (h) => h?.config?.state === "NOT_RUNNING" || h?.config?.state === "STARTING";
var PULL = 16;
var LEAST2 = 8;
var LOUD = 150;
var PIC = 34;
var FACE = 28;
var DOT = 9;
var CLEAR = 11.5;
var NEAR3 = 10;
var TURN = 550;
var HOVER = 500;
var SOONER = 300;
var STILL2 = 5;
var GROW = 300;
var SHARE = 1 / 6;
var MIN = 1200;
var MAX = 24 * 3600;
var ENDS = 8;
var CLOSE = 16;
var THUMB = 24;
var APART = PIC + 4;
var BESIDE2 = 24;
var WIDE = 14;
var FILL = 0.85;
var TIGHT = 0.6;
var toScale = () => ({ on: false, at: -1e9, k: 0, a: 0, b: 0, last: false, x: 0, pin: null, sync: false, from: null, moved: 0 });
var ease = (u) => 0.5 - Math.cos(Math.PI * u) / 2;
var eased = (y) => Math.acos(1 - 2 * y) / Math.PI;
var calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
var STAY = 800;
var SLIP = 12;
var KEEP = 1.75;
var FLICK = 60;
var SIGNED = 86400;
var GONE = 5 * 6e4;
var HOLD = 6e4;
var LISTED = 600;
var LOOKED = "simple-status-looked";
var AWHILE = 120;
var GLANCE = 2e3;
var SEEN3 = "simple-status-seen";
var BOXED = "simple-status-boxed";
var CLEARED = "simple-status-cleared";
var CAP = "--ha-view-sections-column-max-width";
var PAPER = "--lovelace-background";
var LOOK = { "one-line": "One line: a sentence, one line under it, and nothing else", pages: "Pages: swipe from one thing that happened to the next", "one-thing": "One thing: large words, a picture or a button, in the middle", margin: "Margin: the day runs down the right edge" };
var LABEL = { look: "Look", theme: "Light or dark", height: "Height", wide: "This card has a page of its own", exclude: "Leave these out", may_be_offline: "Labels of things that may be offline", water_valve: "Main water valve", low_battery: "Mention a battery at or under", learn_moves: "Suggest what you start or switch on by hand about now", hush: "Helper for \u201CSnooze\u201D", normal: "Helper for \u201CAlways snooze\u201D" };
var HELP = { height: "A CSS length, such as 600px", wide: "It then has the whole width, where Home Assistant keeps a section to 500 pixels, and no frame: the page is its paper", exclude: "Entity ids. * stands for anything: camera.*_snapshot", water_valve: "Offered as \u201CShut off the water\u201D when a leak sensor is wet", hush: "Two text helpers, 255 characters long, and both are needed. Without them each device remembers for itself" };
var cut = (words5, tone) => tone !== "note" && words5.length <= 24 ? "big" : words5.length > 96 ? "long" : "";
var roundTo = (T, per, start, end, tz) => {
  const step = [60, 300, 600, 900, 1800, 3600].find((v) => v >= per * 0.8) || 7200, day = midnight(T, tz);
  return Math.min(end, Math.max(start, day + Math.round((T - day) / step) * step));
};
var until = (events, T) => events.filter((e) => e.t <= T + 1).map((e) => e.end > T && e.kind !== "offline" ? { ...e, end: null, over: false } : e);
var same = (a, b) => a.nodeName === b.nodeName && (a.nodeType !== 1 || a.dataset.act === b.dataset.act && a.dataset.k === b.dataset.k && (a.dataset.act !== "do" || a.textContent === b.textContent) && (a.localName !== "img" || a.getAttribute("src") === b.getAttribute("src") || !!a.dataset.pic && a.dataset.pic === b.dataset.pic && a.naturalWidth > 0));
function patch(at2, to) {
  const left = [...at2.childNodes], now = [...to.childNodes].map((b) => {
    const i = left.findIndex((a2) => same(a2, b));
    if (i < 0) return b;
    const [a] = left.splice(i, 1);
    if (a.nodeType !== 1) {
      if (a.data !== b.data) a.data = b.data;
    } else if (a.localName !== "img") {
      for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
      for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
      patch(a, b);
    }
    return a;
  });
  for (const a of left) a.remove();
  now.forEach((n, i) => {
    if (at2.childNodes[i] !== n) at2.insertBefore(n, at2.childNodes[i] || null);
  });
}
var mold;
var SimpleStatusCard = class extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._view = { open: null, sel: null, armed: null, note: "", more: null, temp: null, waits: [] };
    this._keys = [];
    this._scrub = null;
    this._pick = null;
    this._pics = /* @__PURE__ */ new Map();
    this._ready = /* @__PURE__ */ new Map();
    this._trip = null;
    this._events = [];
    this._sig = null;
    this._goAt = 0;
    this._armedAt = 0;
    this._drag = null;
    this._x = 0;
    this._zoom = toScale();
    this._map = null;
    this._aim = null;
    this._rest = null;
    this._knobWas = null;
    this._swelled = null;
    this._marks = [];
    this._dots = [];
    this._held = null;
    this._with = null;
    this._stop = null;
    this._at = null;
    this._met = /* @__PURE__ */ new Set();
    this._off = false;
    this._in = false;
    this._loud = 0;
    this._t = 0;
    this._ago = 0;
    this._turning = 0;
    this._due = 0;
    this._ended = false;
    this._reeled = null;
    this._drawn = null;
    this._listedAt = 0;
    this._stale = null;
    this._epoch = 0;
    this._fails = 0;
    this._tried = 0;
    this._vis = () => {
      this._mind?.();
      this._look(!document.hidden);
      if (!document.hidden) this._tick();
    };
  }
  static getStubConfig() {
    return {};
  }
  // The options most homes want; the rest (locks, motion, protect, schedule, moves...) are lists, written in YAML.
  static getConfigForm() {
    const names = { text: { multiple: true } }, helper = { entity: { filter: { domain: "input_text" } } };
    return {
      schema: [
        { name: "look", default: LOOKS2[0], selector: { select: { mode: "list", options: LOOKS2.map((value) => ({ value, label: LOOK[value] })) } } },
        { name: "theme", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: "Follow Home Assistant" }, { value: "paper", label: "Light" }, { value: "night", label: "Dark" }] } } },
        { name: "height", selector: { text: {} } },
        { name: "wide", selector: { boolean: {} } },
        { name: "exclude", selector: names },
        { name: "may_be_offline", selector: { label: { multiple: true } } },
        { name: "water_valve", selector: { entity: { filter: { domain: ["valve", "switch"] } } } },
        { name: "low_battery", selector: { number: { min: 0, max: 50, mode: "box", unit_of_measurement: "%" } } },
        { name: "learn_moves", default: true, selector: { boolean: {} } },
        { name: "store", type: "expandable", title: "Remember on every device", schema: [{ name: "hush", selector: helper }, { name: "normal", selector: helper }] }
      ],
      computeLabel: (s) => LABEL[s.name],
      computeHelper: (s) => HELP[s.name]
    };
  }
  getCardSize() {
    return 9;
  }
  getGridOptions() {
    return { columns: "full" };
  }
  getLayoutOptions() {
    return { grid_columns: "full" };
  }
  setConfig(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("Simple Status: the card's options must be a list of settings (or nothing at all).");
    this._opts = clean(config);
    this._store = new Store(this._opts.store);
    this._world = null;
    this._moves = null;
    this._movesAt = 0;
    this._learning = null;
    this._error = "";
    this._teachStamp = null;
    this._trail = null;
    this._stale = null;
    this._owed = false;
    this._failed = false;
    this._fails = 0;
    this._past = false;
    this._none = false;
    this._doubt = "";
    this._kept = null;
    this._told = null;
    clearTimeout(this._rl);
    clearTimeout(this._retry);
    clearTimeout(this._slowT);
    clearTimeout(this._staleT);
    if (this._opts.look !== this._wearing) {
      const first = this._wearing === void 0;
      this._wearing = this._opts.look;
      this._rules = wear(this, this._opts.look);
      if (!first) {
        this.shadowRoot.innerHTML = "";
        this._tint = void 0;
      }
    }
    this._build();
    if (this.isConnected) this._widen();
    if (this._hass) this._start();
  }
  set hass(h) {
    const prev = this._hass;
    this._hass = h;
    if (!this._opts || !h) return;
    if (!this._world) {
      if (!this._loading && !this._error) this._start();
      return;
    }
    const now = Date.now() / 1e3, on = h.connected !== false, was2 = !prev || prev.connected !== false;
    let changed = !prev;
    this._woke(now);
    if (on !== was2) {
      changed = true;
      this._freeze();
      if (on) {
        for (const [p, x] of this._pics) if (x.url) x.old = true;
        else this._pics.delete(p);
        this._epoch++;
        if (starting(h)) this._reloadSoon(true);
        else this._read();
        this._fallSoon();
      }
    }
    if (prev && starting(prev) !== starting(h)) {
      changed = true;
      if (!starting(h)) this._reloadSoon(true);
    }
    if (h.states !== this._kept) {
      if (on) this._heard = now;
      const n = Object.keys(h.states || {}).length;
      if (n > this._count) this._born(h, prev?.states);
      this._count = n;
      if (!this._stale) {
        const had = this._world.parcels?.length;
        if (keepUp(this._world, h, this._kept, this._watch)) changed = true;
        this._kept = h.states;
        if (this._world.parcels?.length > had) this._record();
      } else if (on && this._danger(h)) this._thaw();
    }
    if (!prev || h.states !== prev.states) {
      if (this._moves && noteRuns(this._moves, h, prev?.states)) changed = true;
      if (this._store.stamp(h) !== this._teachStamp) changed = true;
    }
    if (prev && (h.themes?.darkMode !== prev.themes?.darkMode || h.locale !== prev.locale)) changed = true;
    if (prev && (h.entities !== prev.entities || h.areas !== prev.areas || h.devices !== prev.devices)) this._reloadSoon();
    if (changed) {
      this._drawn = null;
      this._refresh();
    }
  }
  get hass() {
    return this._hass;
  }
  /**
   * With `wide`, the page is this card's own. It has the whole width: Home Assistant keeps a section to 500 px. (What is
   * kept free at the edges of a screen, a clock at the side of a folded phone, a camera, stays free.) And it has no
   * frame: the page takes the card's colour, paper by day, ink by night, red in danger. A page that has a background
   * of its own keeps it, and then the card keeps its frame.
   */
  _widen() {
    this._narrow();
    if (!this._opts?.wide) return;
    for (let n = this; n; n = n.parentNode || n.host) {
      if (n.localName === "hui-sections-view") {
        n.style.setProperty(CAP, "1200px");
        this._capped = n;
      }
      if (n.localName === "hui-view-container") {
        const back = n.querySelector("hui-view-background");
        if (back && !getComputedStyle(back).getPropertyValue("--view-background").trim()) this._page = n;
        break;
      }
    }
    this._paper();
  }
  _narrow() {
    this._capped?.style.removeProperty(CAP);
    this._page?.style.removeProperty(PAPER);
    this._capped = this._page = null;
    this._paper();
  }
  /** The page in the card's colour, as that is now. */
  _paper() {
    const card = this.shadowRoot.querySelector("ha-card"), tint = this._page && card?.className;
    if (!card || tint === this._tint) return;
    this._tint = tint;
    this.toggleAttribute?.("own", !!this._page);
    this._page?.style.setProperty(PAPER, getComputedStyle(card).getPropertyValue("--bg").trim());
  }
  connectedCallback() {
    this._widen();
    this._look(true);
    clearTimeout(this._pageT);
    this._pageT = setTimeout(() => this._widen(), 1500);
    clearInterval(this._timer);
    this._timer = setInterval(() => this._tick(), 3e4);
    document.addEventListener("visibilitychange", this._vis);
    if (typeof ResizeObserver === "function") {
      this._ro = new ResizeObserver(([e]) => {
        const w = Math.round(e.contentRect.width);
        if (w && w !== this._wide) {
          this._wide = w;
          this._refresh();
        }
      });
      this._ro.observe(this);
    }
    this._goAt = performance.now();
    this._sig = null;
    if (this._world) {
      this._tick();
      if (this._owed || this._failed) this._read();
      else this._reloadSoon();
      if (this._stale) {
        this._fallSoon();
        clearTimeout(this._staleT);
        this._staleT = setTimeout(() => this._refresh(), WARN + 20);
      }
    } else if (this._hass && this._opts && !this._loading) this._start();
  }
  disconnectedCallback() {
    clearTimeout(this._pageT);
    this._narrow();
    this._look(false);
    this._ro?.disconnect();
    this._ro = null;
    clearInterval(this._timer);
    clearTimeout(this._rl);
    clearTimeout(this._retry);
    clearTimeout(this._slowT);
    clearTimeout(this._staleT);
    clearTimeout(this._back);
    clearTimeout(this._armT);
    clearTimeout(this._noteT);
    clearTimeout(this._selT);
    clearTimeout(this._waitT);
    this._sendTemp();
    document.removeEventListener("visibilitychange", this._vis);
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
    const v = this._view;
    clearTimeout(v.temp?.timer);
    this._ready.clear();
    this._scrub = null;
    this._pick = null;
    this._held = null;
    this._stop = null;
    this._zoom = toScale();
    this._rest = null;
    this._ago = 0;
    this._turning = 0;
    clearTimeout(this._turnT);
    clearTimeout(this._dwell);
    this._drag = null;
    v.armed = null;
    v.sel = null;
    v.note = "";
    v.more = null;
    v.waits = [];
    v.temp = null;
  }
  /**
   * What is new since this device was last looked at: `_looked` is when that was. Kept when the card leaves the screen,
   * read when it comes back; back within two minutes is the same look. A screen that is always on has no last look.
   */
  _look(on) {
    let kept2 = {};
    try {
      kept2 = JSON.parse(localStorage.getItem(LOOKED) || "{}");
    } catch (_) {
    }
    const now = Date.now() / 1e3;
    if (on) {
      this._looked = now - (kept2.left || 0) > AWHILE ? kept2.left || 0 : kept2.from || 0;
      this._onAt = performance.now();
      return;
    }
    if (!this._world || !(performance.now() - this._onAt > GLANCE)) return;
    try {
      localStorage.setItem(LOOKED, JSON.stringify({ from: this._looked || 0, left: Math.round(now) }));
    } catch (_) {
    }
  }
  // ---- reading the home -------------------------------------------------------------------------------------------
  _h24(hass) {
    if (this._opts.h24 !== void 0) return this._opts.h24;
    const f = hass.locale?.time_format;
    if (f === "24") return true;
    if (f === "12") return false;
    try {
      return !new Intl.DateTimeFormat(f === "system" ? void 0 : hass.locale?.language, { hour: "numeric" }).resolvedOptions().hour12;
    } catch (_) {
      return false;
    }
  }
  /**
   * Read the home: what it is made of, and its last ten days. One reading at a time. A history that could not be read
   * is asked again (after 30 s, 2 min, then every 10 min), and so is a reading that threw; a recorder that takes its
   * time is not waited for: after a few seconds the card speaks from the present, and swaps when the history arrives.
   */
  async _start() {
    if (this._loading) {
      this._again = true;
      return;
    }
    this._loading = true;
    this._sure = false;
    clearTimeout(this._rl);
    clearTimeout(this._retry);
    const hass = this._hass, now = Date.now() / 1e3, epoch = this._epoch, mine3 = this._opts;
    let opts = null, read2 = false;
    this._tried = now;
    if (!this._world) this._refresh();
    const slow = setTimeout(() => {
      if (!this._world && opts && mine3 === this._opts) try {
        const t = Date.now() / 1e3;
        this._take(present(this._hass, opts, t), opts, this._hass, t);
      } catch (_) {
      }
      this._refresh();
    }, SLOW);
    try {
      const { opts: at2, missing } = inRooms(this._opts, hass.areas);
      opts = { ...at2, h24: this._h24(hass) };
      const r = await load(hass, opts, now);
      if (mine3 !== this._opts) {
        this._again = true;
        return;
      }
      read2 = r.past || r.none;
      if (read2 || !this._world) {
        if (this._world?.causes) r.world.causes = new Map(this._world.causes);
        let seen2;
        const early = new Promise((ok) => {
          seen2 = ok;
        }), more = this._looking = lookBack(hass, r.world, now, seen2);
        early.then(() => {
          if (this._looking === more) this._looking = null;
        });
        if (this._world && this._past) await more;
        else {
          await early;
          more.then((found) => {
            if (found && this._world === r.world) {
              this._drawn = null;
              this._refresh();
            }
          });
        }
        if (mine3 !== this._opts) {
          this._again = true;
          return;
        }
        this._take(r, opts, hass, now);
        this._record();
        for (const p of opts.protect || []) if (!this._hass.states[p.entity] && !(this._warned ||= /* @__PURE__ */ new Set()).has(p.entity)) {
          this._warned.add(p.entity);
          console.warn(`Simple Status: the protect entity ${p.entity} is not in this home, so nothing is switched in ${(p.areas || []).join(", ") || "its rooms"}.`);
        }
        for (const a of missing) if (!(this._warned ||= /* @__PURE__ */ new Set()).has(a)) {
          this._warned.add(a);
          console.warn(`Simple Status: there is no area ${JSON.stringify(a)} in this home (protect, motion).`);
        }
        if ((!this._moves || now - this._movesAt > 6 * 3600) && !this._learning) this._learn(opts, r, now);
      }
    } catch (e) {
      if (!this._world) this._error = String(e?.message || e);
    } finally {
      clearTimeout(slow);
      this._loading = false;
      const on = this._hass?.connected !== false;
      if (this._again) {
        this._again = false;
        this._start();
      } else if (epoch !== this._epoch && on) this._start();
      else {
        this._failed = !read2;
        if (read2) {
          this._fails = 0;
          this._owed = false;
        } else if (on && this.isConnected) this._retry = setTimeout(() => this._read(), RETRY[Math.min(this._fails++, RETRY.length - 1)] * 1e3);
        if (on) this._thaw();
        this._refresh();
      }
    }
  }
  /** A reading becomes the home the card speaks of. */
  _take(r, opts, hass, now) {
    if (this._world?.recorded?.length && r.world.nest) r.world.recorded = this._world.recorded;
    this._drawn = null;
    this._world = r.world;
    this._found = r.found;
    this._past = r.past;
    this._none = !!r.none;
    this._watch = watched(r.found, opts);
    this._shape = shape(r.found);
    this._loadedAt = now;
    this._trail = null;
    this._error = "";
    keepUp(this._world, this._hass, hass.states, this._watch, !r.past);
    this._kept = this._hass.states;
    this._count = Object.keys(this._kept || {}).length;
    if (this._hass.connected === false) this._freeze();
    else this._heard = Date.now() / 1e3;
  }
  _learn(opts, r, now) {
    const token = this._learning = {}, since2 = r.past ? r.world.since : null;
    learnMoves(this._hass, opts, r.found, now, since2).then((m) => {
      if (this._learning !== token) return;
      for (const x of m) {
        const old = (this._moves || []).find((o) => o.entity === x.entity);
        for (const t of old?.runs || []) if (!x.runs.some((y) => Math.abs(y - t) < 5)) x.runs.push(t);
      }
      this._moves = m;
      this._movesAt = now;
      this._learning = null;
      this._teachStamp = null;
      this._refresh();
    }, () => {
      if (this._learning !== token) return;
      this._learning = null;
      if (!this._moves) this._moves = [];
    });
  }
  /**
   * A home with Best Nest Camera: what its cameras recorded today, for the line (see data.recordings). With each
   * reading of the house, and again every ten minutes while the card is on a screen: a visit shows without a reload.
   */
  /** day: when an earlier day of the line begins (see _turnDay), whose recordings are asked for when it is first turned to. */
  _record(day = null) {
    const w = this._world;
    if (!w?.nest || this._hass?.connected === false || day && w.listed?.has(day)) return;
    if (day) (w.listed ||= /* @__PURE__ */ new Set()).add(day);
    else this._listedAt = Date.now() / 1e3;
    recordings(this._hass, w, day ? day + 86400 : this._listedAt, day).then((read2) => {
      if (read2 && this._world === w) {
        this._drawn = null;
        this._refresh();
      }
    }, () => {
    });
  }
  /** Read the house again, now. Not without a connection (it is read when that is back), and never two readings at once. */
  _read() {
    if (this._hass?.connected === false) return;
    if (this._loading) return this._reloadSoon();
    this._start();
  }
  /**
   * Read again in a while: once nothing more has come for ten seconds (the registries change in bursts, and after a
   * start integrations bring their things one by one). sure: whatever is found then. Else only if there is something
   * to read that the last reading did not know: a registry handed anew, or a sensor the card does not read, costs nothing.
   */
  _reloadSoon(sure = false) {
    this._sure ||= sure;
    clearTimeout(this._rl);
    this._rl = setTimeout(() => {
      if (this._loading) return this._reloadSoon();
      const s = this._sure;
      this._sure = false;
      if (s || this._grown()) this._read();
    }, SOON2);
  }
  _grown() {
    try {
      const h = this._hass;
      return shape(look(h, { ...inRooms(this._opts, h.areas).opts, h24: this._h24(h) })) !== this._shape;
    } catch (_) {
      return true;
    }
  }
  /**
   * Home Assistant has a state for something it had none for (after a start, long after the dashboard is served).
   * A danger among the newcomers is read at once; the rest when no more have come for a while.
   */
  _born(h, before = {}) {
    for (const e in h.states) if (!(e in before) && e.startsWith("binary_sensor.") && h.states[e]?.state === "on" && ALARM.has(h.states[e].attributes?.device_class)) return this._read();
    this._reloadSoon();
  }
  /** Do these states show smoke, gas or water, as far as the home is known? */
  _danger(h) {
    return this._world.units.some((u) => u.kind === "bad" && ALARM.has(u.cls) && u.ents.some((e) => h.states?.[e]?.state === "on"));
  }
  /**
   * Did this screen sleep, or was it off the page: no timer of its own ran and nothing arrived for minutes? Then what it
   * holds is old. It stays as it stood, and the house is read before anything new is said.
   */
  _woke(now) {
    const last3 = Math.max(this._beat || 0, this._heard || 0);
    if (!this._world || !last3 || now - last3 < HIDDEN) return false;
    this._beat = now;
    this._epoch++;
    this._freeze();
    if (this._hass.connected !== false) {
      this._read();
      this._fallSoon();
    }
    return true;
  }
  /** From here on the screen stands at the moment the house was last heard: no minute is counted, nothing is offered, until it has been read again. */
  _freeze() {
    if (this._stale || !this._world) return;
    this._stale = { T: this._heard ?? null, since: performance.now() };
    this._owed = true;
    clearTimeout(this._staleT);
    this._staleT = setTimeout(() => this._refresh(), WARN + 20);
    this._refresh();
  }
  /**
   * Live again. If the home was read meanwhile, it is that home; if not (the history is slow, or failed), the one it
   * had catches up with what arrived, and what Home Assistant stamps as changed meanwhile is so since then, not since before.
   */
  _thaw() {
    clearTimeout(this._slowT);
    if (!this._stale) return;
    clearTimeout(this._staleT);
    this._stale = null;
    if (this._hass.states !== this._kept) {
      keepUp(this._world, this._hass, this._kept, this._watch, true);
      this._kept = this._hass.states;
    }
    this._heard = Date.now() / 1e3;
    this._refresh();
  }
  /** Connected, and the reading is on its way: if that takes long the card speaks from the present meanwhile. It is never left faded. */
  _fallSoon() {
    clearTimeout(this._slowT);
    this._slowT = setTimeout(() => {
      if (this._hass?.connected !== false) this._thaw();
    }, SLOW);
  }
  /** The moment the screen stands at: now, or when the house was last heard. */
  _clock() {
    const st = this._stale, real = Date.now() / 1e3;
    return st ? Math.max(Math.min(real, st.T ?? 0), this._world?.now ?? 0) : real;
  }
  /** Not connected, and for long enough to say so. */
  _dead() {
    const st = this._stale;
    return !!st && this._hass?.connected === false && performance.now() - st.since >= WARN;
  }
  _tick() {
    if (!this._world || !this.isConnected) return;
    const now = Date.now() / 1e3, ran = now - this._beat < 90;
    if (!this._woke(now) && ran && !this._stale && this._hass.connected !== false) this._heard = now;
    this._beat = now;
    if (document.hidden) return;
    if (this._mind?.(HOLD)) this._toNow();
    if (this._due && now >= this._due && this._drag === null) this._toNow();
    if (now - Math.max(this._loadedAt, this._tried) > 6 * 3600) this._read();
    else if (now - this._listedAt >= LISTED && !this._stale && !this._loading) this._record();
    this._refresh();
  }
  /** Draw with the next frame. finger: only the finger moved, or the line under it; what happened in the house is as it was. */
  _refresh(finger = false) {
    this._whole ||= !finger;
    if (this._raf || !this.isConnected) return;
    this._raf = requestAnimationFrame(() => {
      const only = !this._whole;
      this._raf = 0;
      this._whole = false;
      try {
        this._render(only);
      } catch (e) {
        console.error("Simple Status", e);
      }
    });
  }
  // ---- the page ---------------------------------------------------------------------------------------------------
  _build() {
    const root = this.shadowRoot;
    if (!root.querySelector("ha-card")) {
      root.innerHTML = `<style>${STYLES}${this._rules || ""}</style><ha-card><div class="screen"><div class="wide"><div class="top"></div><div class="grow"></div><div class="slot"></div></div>
        <div class="line" role="slider" tabindex="0" aria-label="The day. Drag back to see what happened, forward to see what comes next."><div class="marks"></div><div class="knob"></div><div class="hours"></div></div><div class="aloud" aria-live="polite"></div></div></ha-card>`;
      if (!this._wired) root.addEventListener("click", (e) => this._click(e));
      if (!this._wired) this._mind = mind(root);
      if (!this._wired) root.addEventListener("error", (e) => {
        const p = e.target?.dataset?.pic;
        if (p) {
          this._pics.set(p, { url: "", at: Date.now() });
          this._refresh();
        }
      }, true);
      this._wired = true;
      const line = root.querySelector(".line");
      line.addEventListener("pointerdown", (e) => {
        if (!this._world || e.button !== void 0 && e.button > 0 || this._drag !== null && e.isPrimary === false) return;
        try {
          line.setPointerCapture(e.pointerId);
        } catch (_) {
        }
        this._drag = e.pointerId;
        this._stop = null;
        this._at = null;
        this._met = /* @__PURE__ */ new Set();
        this._rest = null;
        this._hold();
        this._scrubTo(e.clientX, e.timeStamp);
        this._fetch();
      });
      line.addEventListener("pointermove", (e) => {
        if (this._drag === e.pointerId) this._scrubTo(e.clientX, e.timeStamp);
      });
      const end = (e) => {
        if (this._drag === e.pointerId) this._lift();
      };
      line.addEventListener("pointerup", end);
      line.addEventListener("pointercancel", end);
      line.addEventListener("lostpointercapture", end);
      line.addEventListener("contextmenu", (e) => {
        if (this._drag !== null) e.preventDefault();
      });
      line.addEventListener("touchmove", (e) => {
        if (this._drag !== null && e.cancelable) e.preventDefault();
      }, { passive: false });
      line.addEventListener("keydown", (e) => {
        if (!this._world) return;
        const now = this._clock(), { start, end: end2 } = this._range(now), at2 = this._scrub ?? Math.round((now - start) / 300) * 300 + start;
        if (this._trip && e.key === "End") {
          e.preventDefault();
          this._toNow();
          return;
        }
        if (this._events.length && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          const l = this._events, left = e.key === "ArrowLeft", T2 = this._scrub, i = this._chosen(), after = T2 === null ? -1 : l.findIndex((x) => x.t > T2);
          const j = T2 !== null ? left ? (after < 0 ? l.length : after) - 1 : after < 0 ? l.length : after : i < 0 ? l.length - 1 : i + (left ? -1 : 1);
          e.preventDefault();
          if (j >= l.length && (T2 !== null || this._pick !== null)) this._toNow();
          else this._choose(l[Math.min(l.length - 1, Math.max(0, j))].key);
          return;
        }
        const to = e.key === "ArrowLeft" ? at2 - 900 : e.key === "ArrowRight" ? at2 + 900 : e.key === "Home" ? start : e.key === "End" ? end2 : null;
        if (e.key === "Escape") {
          this._letGo(0);
          return;
        }
        if (to === null) return;
        e.preventDefault();
        if (to < start - 1 && this._canTurn(1)) {
          this._ago++;
          this._zoom = toScale();
          this._drawn = null;
          this._record(this._dayStart(now));
          this._scrub = to;
          this._held = null;
          this._with = null;
          this._letGo();
          this._refresh();
          return;
        }
        if (this._ago && to > end2) {
          this._ago--;
          this._zoom = toScale();
          this._drawn = null;
          this._scrub = to;
          this._held = null;
          this._with = null;
          this._letGo();
          this._refresh();
          return;
        }
        const T = Math.min(end2, Math.max(start, to)), stop = e.key.startsWith("Arrow") ? this._marks.filter((m) => (m.on - at2) * (T - at2) > 0 && Math.abs(m.on - at2) <= Math.abs(T - at2)).sort((a, b) => Math.abs(a.on - at2) - Math.abs(b.on - at2))[0] : null;
        if (!stop && Math.abs(T - now) < 300) {
          this._toNow();
          return;
        }
        this._scrub = stop ? stop.on : T;
        this._held = this._aim = stop ? stop.key : null;
        this._with = null;
        this._letGo();
        this._refresh();
      });
    }
    const card = root.querySelector("ha-card");
    if (this._opts.height) card.style.setProperty("--simple-status-height", this._opts.height);
    else card.style.removeProperty("--simple-status-height");
  }
  /** Where the line of the day begins (6 AM, for 24 hours). `_ago`: how many days back it was turned (see _turnDay). */
  _dayStart(now, ago2 = this._ago) {
    let t = dayStart(now, this._world.tz);
    for (let i = 0; i < ago2; i++) t = dayStart(t - 43200, this._world.tz);
    return t;
  }
  /** What the line covers: the day, or the trip while nobody is home (and for a while after). */
  _range(now) {
    const tr = this._trip;
    if (tr) return { start: tr.from, end: tr.out ? Math.max(now, tr.to) : tr.to };
    const start = this._dayStart(now);
    return { start, end: this._ago ? this._dayStart(now, this._ago - 1) : this._ended ? now : Math.max(start + 86400, now) };
  }
  // (max: the day the clocks go back has an hour more)
  /**
   * While something that has happened is on the screen the line of the day ends at now, as the line of a time out does: all
   * the way to the right is the way back, and nothing of what is still to come is in it (`_ended`). A finger that sets out
   * from now has the whole day, with what comes next. Under a finger it stays as it is: a line never moves there.
   */
  _close(now) {
    if (this._drag !== null) return;
    this._ended = !this._trip && this._scrub !== null && this._scrub < now;
    if (this._scrub === null && this._pick === null) this._shrink();
  }
  /**
   * Where the line is drawn to (v: where it should be; start: of which day), px or s: when it comes to end at now, or
   * goes on again, it gets there in one short move, once a stretched line stands whole again. At once where nobody would
   * see it go (_reels; or the line is stretched: what of it is on the stretch moves there, see _stretch), and under a finger.
   */
  _reel(v, start) {
    const t = performance.now(), was2 = this._reeled, same2 = was2 && was2.start === start && this._drag === null && !calm();
    if (!same2 || was2.ended !== this._ended && !this._reels()) {
      this._reeled = { ended: this._ended, start, from: v, at: -Infinity, v };
      return v;
    }
    if (was2.ended !== this._ended) {
      const z = this._zoom;
      if (z.on ? z.k < 1 : z.k > 0) return was2.v;
      was2.ended = this._ended;
      was2.from = was2.v;
      was2.at = z.on ? -Infinity : t;
    }
    const u = Math.min(1, (t - was2.at) / GROW);
    was2.v = u < 1 ? was2.from + (v - was2.from) * ease(u) : v;
    if (u < 1) this._refresh(true);
    return was2.v;
  }
  _reels() {
    return true;
  }
  /**
   * At home the line is a day. A finger that stays at its left end turns it back to the day before, and to the one
   * before that for as long as it stays; at the right end it comes forward again. As far as the home's history goes.
   */
  _canTurn(by) {
    return !this._trip && (by < 0 ? this._ago > 0 : this._dayStart(this._clock()) - 3600 > (this._world?.start ?? Infinity));
  }
  _turnAt(px, width) {
    const z = this._zoom, by = this._trip || this._drag === null || z.on ? 0 : px <= ENDS ? 1 : px >= width - ENDS && this._ago ? -1 : 0;
    if (by === (this._turning || 0)) return;
    this._turning = by;
    clearTimeout(this._turnT);
    if (by) this._turnT = setTimeout(() => this._turnDay(by), TURN);
  }
  _turnDay(by) {
    if (this._drag === null || !this._turning || !this._canTurn(by)) return;
    this._ago += by;
    this._ended = true;
    this._stop = null;
    this._at = null;
    this._met = /* @__PURE__ */ new Set();
    this._rest = null;
    this._held = null;
    this._drawn = null;
    clearTimeout(this._dwell);
    this._record(this._dayStart(this._clock()));
    if (!calm()) for (const el of [".marks", ".hours"].map((q) => this.shadowRoot.querySelector(q))) el?.animate?.([{ translate: `${-by * 60}px`, opacity: 0 }, { translate: "0px", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.7,.3,1)" });
    this._turnT = setTimeout(() => this._turnDay(by), TURN + 250);
    this._scrubTo(this._x, performance.now());
  }
  /** The event the picture shows: the one touched, else someone who is inside now (what the sentence is about), else the newest that has a picture, else the newest. */
  _chosen() {
    const l = this._events, i = this._pick === null ? -1 : l.findIndex((e) => e.key === this._pick), g2 = l.findIndex((e) => e.going);
    if (i >= 0 || g2 >= 0) return i >= 0 ? i : g2;
    for (let j = l.length - 1; j >= 0; j--) if (!l[j].cleared && this._picOf(l[j])) return j;
    for (let j = l.length - 1; j >= 0; j--) if (!l[j].cleared) return j;
    return -1;
  }
  // (what was put away is chosen only by hand)
  /** dot: the keys of all that stands behind the dot it was found in, when that is more than this one thing (see here). */
  _choose(key2, dot = null) {
    const v = this._view;
    this._pick = key2;
    this._with = dot;
    this._scrub = null;
    v.sel = null;
    v.open = null;
    v.note = "";
    v.more = null;
    if (this._drag === null) {
      this._aim = key2;
      this._letGo();
    }
    this._refresh(this._drag !== null);
  }
  _scrubTo(x, t) {
    const r = this.shadowRoot.querySelector(".line").getBoundingClientRect(), now = this._clock(), { start, end } = this._range(now), g2 = this._reeled;
    if (!r.width) return;
    if (typeof t !== "number") t = performance.now();
    if (g2 && !this._trip && (g2.ended !== this._ended || performance.now() - g2.at < GROW)) {
      this._reeled = null;
      this._render(true);
    }
    clearTimeout(this._back);
    this._aim = null;
    const z = this._zoom;
    if (this._at === null && z.on && (z.k < 1 || z.from)) {
      z.at = -Infinity;
      z.from = null;
      this._render(true);
    }
    const px = x - r.left;
    this._x = x;
    this._turnAt(px, r.width);
    if (z.on && (z.a > start && px <= ENDS && px < z.x - SLIP || !z.last && px >= r.width - ENDS && px > z.x + SLIP)) this._shrink(true);
    this._t = t;
    const moved = this._drag !== null && !z.on && (this._rest === null || Math.abs(x - this._rest) > STILL2), wait = (ms) => {
      clearTimeout(this._dwell);
      this._dwell = setTimeout(() => this._expand(), ms);
    };
    if (moved) {
      this._rest = x;
      wait(HOVER);
    }
    if ((z.on ? z.k < 1 : z.k > 0) && this._at !== null && Math.abs(px - this._at) < STILL2) return;
    const M = this._mapOf(start, end, r.width), X = (T2) => place(M.ts, M.xs, T2), there = moment(M.ts, M.xs, Math.min(r.width, Math.max(0, px))), shown = z.on ? z.b - z.a : end - start;
    if (this._trip) {
      this._homed = false;
      const reach2 = this._reaches();
      const last3 = (!z.on || z.last) && r.width - px < r.width * 0.03, edge = last3 || end - there < Math.max(60, shown * 0.03);
      const late2 = this._late(now), on = late2.find(([a, b]) => there >= a && there <= b), when2 = (k) => this._events.find((e) => e.key === k)?.t;
      const spots = (this._spots || []).filter((s) => !(on && !(when2(s.key) >= on[0] && when2(s.key) <= on[1])));
      const at3 = last3 ? void 0 : spots.filter((s) => Math.abs(s.x - px) <= reach2.get(s.key)).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
      const hit = at3 || last3 && !on ? null : on || late2.filter(([a, b]) => px >= X(a) - NEAR3 && px <= X(b) + NEAR3).sort((p, q) => Math.abs(X((p[2] + p[3]) / 2) - px) - Math.abs(X((q[2] + q[3]) / 2) - px))[0];
      const all2 = [...spots.map((s) => ({ id: s.key, a: s.x, b: s.x, r: reach2.get(s.key), key: s.key, dot: s.dot })), ...late2.map((l) => ({ id: `late ${l[2]}`, a: X(l[0]), b: X(l[1]), r: NEAR3, late: l }))];
      const under2 = at3 ? all2.find((s) => s.key === at3.key) : hit ? all2.find((s) => s.late === hit) : null;
      const home2 = !under2 && edge;
      this._reach(this._at, px, r.width, home2 || last3);
      const stop = this._catch(px, t, under2, all2, home2);
      if (stop && stop.key !== void 0) {
        if (moved && stop.dot) wait(SOONER);
        return this._choose(stop.key, stop.dot);
      }
      this._pick = null;
      const T2 = stop ? Math.min(stop.late[3], Math.max(stop.late[2], there)) : roundTo(there, shown / r.width, start, end, this._world.tz);
      this._scrub = (stop ? end - T2 < Math.max(60, shown * 0.03) : edge) ? null : T2;
      this._view.sel = null;
      this._view.open = null;
      this._view.note = "";
      this._view.more = null;
      return this._refresh(true);
    }
    const at2 = there, late = this._late(now), step = z.on ? 60 : 300, said = late.find(([a, b]) => there >= a && there <= b), t0 = start + Math.round((there - start) / step) * step, T = said ? Math.min(said[3], Math.max(said[2], t0)) : t0, snap = Math.max(150, SNAP * shown / 86400), reach = z.on ? 11 : DOT * 0.75;
    const came = this._marks, box = this._said?.package?.since, lone = box !== void 0 && !came.some((m) => m.kind === "package" && Math.abs(m.on - box) <= SNAP);
    const amber = (t2) => late.some(([a, b]) => t2 >= a && t2 <= b);
    const from = this._at, stood = this._stop?.id, dots = (this._dots || []).filter((d) => !(amber(at2) && !amber(d.t))), under = dots.filter((d) => Math.abs(d.x - px) <= reach).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
    const fx = Math.min(r.width, px), home = now >= start && now <= end ? this._isNow(fx, X(now), this._scrub === null ? null : X(this._scrub), [...dots.map((d) => d.x), ...(this._next?.soon || []).map((s) => X(s.t))]) : this._homed = false;
    if (now >= start && now <= end) this._reach(from, fx, X(now), home);
    else {
      this._in = false;
      this._off = true;
    }
    const all = dots.map((d) => ({ id: d.key, a: d.x, b: d.x, r: reach, dot: d })), dot = this._catch(px, t, under && !home ? all.find((s) => s.dot === under) : null, all, home || !under && Math.abs(T - now) < 300)?.dot;
    const near = [...(this._next?.soon || []).map((s) => ({ t: s.t })), ...lone ? [{ t: box }] : []].filter((c) => c.t >= start && c.t <= end && Math.abs(c.t - T) <= snap).sort((a, b) => Math.abs(a.t - at2) - Math.abs(b.t - at2))[0];
    this._scrub = dot ? dot.t : home || Math.abs(T - now) < 300 ? null : near?.t ?? T;
    this._held = dot ? dot.key : null;
    this._with = dot?.dot || null;
    if (moved && this._with) wait(SOONER);
    const w = snap * r.width / shown, set = [...(this._next?.soon || []).map((s) => s.t), ...lone ? [box] : []].filter((v) => v >= start && v <= end);
    this._meet(from, home ? X(now) : px, !!dot && dot.key !== stood, [...set.map((v) => ({ id: `mark ${v}`, a: X(v) - w, b: X(v) + w })), ...late.map((l) => ({ id: `late ${l[2]}`, a: X(l[0]), b: X(l[1]) }))]);
    this._view.sel = null;
    this._view.open = null;
    this._view.note = "";
    this._view.more = null;
    this._refresh(true);
  }
  /**
   * Is the finger at now? Now draws in a finger that comes back to it, so that nobody has to aim: from PULL px, or from
   * half the way to what stands beside it, but always from LEAST; and it lets go a little further off than it takes hold.
   * A finger that sets out from now is not held back: what happened ten minutes ago is found right beside it.
   * a: where the finger is, at: where now is, shown: where what is shown stands (null: now), beside: what else stands
   * on the line, all px.
   */
  _isNow(a, at2, shown, beside) {
    const d = a - at2, gap = beside.reduce((m, x) => (x - at2) * d > 0 ? Math.min(m, Math.abs(x - at2)) : m, Infinity);
    if (this._at === null) {
      this._homed = false;
      this._far = shown !== null && (this._drag === null || Math.abs(shown - at2) > PULL);
    }
    if (Math.abs(d) > PULL) this._far = true;
    const reach = Math.max(LEAST2, Math.min(PULL, gap / 2));
    if (!this._homed) {
      if (this._far && Math.abs(d) <= reach) {
        this._homed = true;
        this._side = Math.sign(d);
      }
      return this._homed;
    }
    const past2 = d * this._side < 0;
    if (Math.abs(d) > (past2 ? LEAST2 : reach + STILL2)) {
      this._homed = false;
      if (past2) this._far = Math.abs(d) > PULL;
    }
    return this._homed;
  }
  /**
   * From how far a finger finds each thing of a trip, px: as far as a picture and a half, but where the next one is near no
   * further than leaves some of the line between them to itself. (On a trip of days the hours between two visits could not be
   * read at all.) (Several behind one dot reach each other: a finger on the dot is on one of them.) key -> px
   */
  _reaches() {
    const l = this._spots || [], out = /* @__PURE__ */ new Map();
    for (const s of l) {
      let gap = Infinity;
      for (const n of l) if (n !== s && !s.dot?.includes(n.key)) gap = Math.min(gap, Math.abs(n.x - s.x));
      out.set(s.key, Math.min(PIC * 0.75, Math.max(s.dot ? PIC / 2 / (s.dot.length - 1) + 2 : 9, (gap - 14) / 2)));
    }
    return out;
  }
  /** The picture of a time out keeps the height it has at rest while a finger is on the line, whatever is said over it. */
  _hold() {
    if (!this._trip || this._scrub !== null || this._pick !== null) return;
    const root = this.shadowRoot, card = root.querySelector("ha-card"), px = (e) => e ? `${e.getBoundingClientRect().height.toFixed(1)}px` : "", shot = root.querySelector(".slot")?.querySelector?.(".shot"), top = root.querySelector(".top");
    for (const [k, v] of [["--shot", px(shot)], ["--said", px(top)]]) if (v) card.style.setProperty(k, v);
    else card.style.removeProperty(k);
  }
  /**
   * The finger is lifted: the knob comes to rest on what is shown, if that is no further than a flick goes past a thing.
   * What the finger passed at speed and left further behind (see _catch) does not call it back across the line: the knob
   * rests where it was let go, and that moment is shown.
   */
  _land() {
    const id = this._stop?.id, l = (this._trip ? this._spots : this._dots) || [], s = l.find((e) => e.key === id), left = this.shadowRoot.querySelector(".line").getBoundingClientRect().left;
    if (!s || Math.abs(s.x - (this._x - left)) <= FLICK) return;
    this._stop = null;
    this._at = null;
    this._scrubTo(this._x, performance.now());
  }
  /** The line as it was drawn last (see _stretch): moments and their px, in order. */
  _mapOf(start, end, width) {
    return this._map && this._map.ts[0] === start && this._zoom.k > 0 ? this._map : { ts: [start, end], xs: [0, width] };
  }
  /**
   * A finger that rests on the line stretches it, as a film is stretched where its ends are set: SHARE of the line comes
   * to fill it, around the finger, and what the finger rests on (the thing it is on, or that moment) stays where it is.
   * There a small move is a small step. It shrinks back when the finger reaches an end of the stretch, or is lifted.
   * Only where there is something to tell apart: where nothing happened, or one thing by itself, the line stays whole.
   * key: no finger, but the thing that is shown (see _around): the line is stretched for it, or moved on to it.
   */
  _expand(key2 = null) {
    const z = this._zoom, r = this.shadowRoot.querySelector(".line")?.getBoundingClientRect();
    if (!this._world || !r?.width || key2 === null && (this._drag === null || z.on || z.k > 0 || this._homed)) return;
    const now = this._clock(), { start, end } = this._range(now), span2 = end - start, some = Math.min(MAX, Math.max(MIN, span2 * SHARE));
    if (some > span2 * 0.7) return;
    if (key2 !== null) {
      const l = this._trip ? this._events : this._marks, one = l.find((v) => v.key === key2), T = one && (this._trip ? one.t : one.on), s = z.on ? null : (this._trip ? this._spots : this._dots).find((v) => v.key === key2);
      if (!one) return;
      const near2 = this._trip ? APART : l.some((v) => this._faced(v)) ? BESIDE2 : CLOSE, alone2 = l.filter((v) => Math.abs((this._trip ? v.t : v.on) - T) * (r.width / span2) < near2).length < 2;
      const crowd2 = alone2 ? null : this._crowd(T, some * 1.1, r.width / span2, now, near2);
      if (crowd2) this._spanTo(crowd2, T, s ? s.x : (T - start) / span2 * r.width, { key: key2 }, some, start, end, r.width);
      else if (z.on) this._shrink();
      return;
    }
    const px = Math.min(r.width, Math.max(0, this._x - r.left)), by = this._trip && this._stop ? (this._spots || []).find((v) => v.key === this._stop.id) : null, near = by ? this._reaches().get(by.key) : 0;
    if (by && Math.abs(by.x - px) > near && Math.abs(by.x - px) <= KEEP * near) {
      this._stop = null;
      this._at = null;
      this._scrubTo(this._x, performance.now());
    }
    const shown = this._trip ? this._events.find((e) => e.key === this._pick) : this._marks.find((m) => m.key === this._held);
    const thing = shown && (this._trip ? this._spots : this._dots).some((s) => s.key === shown.key && Math.abs(s.x - px) <= (this._trip ? PIC : DOT) * 0.75) ? shown : null, home = !!this._trip && !shown && this._scrub === null;
    const x = home ? r.width : px, t = home ? end : Math.min(end, Math.max(start, thing ? this._trip ? thing.t : thing.on : (shown ? null : this._scrub) ?? moment([start, end], [0, r.width], x)));
    const crowd = this._crowd(t, some * 1.1, r.width / span2, now);
    if (!crowd) return;
    this._spanTo(crowd, t, x, thing ? { key: thing.key } : { t }, some, start, end, r.width);
  }
  /**
   * The stretch for a crowd: as much of the line on either side of t (which is at x, and stays there) as there is, but in
   * any case all that it is stretched for. From the whole line it opens, from another stretch the line moves on to it.
   */
  _spanTo(crowd, t, x, pin, some, start, end, width) {
    const W = Math.min(end - start, Math.max(some, (crowd[1] - crowd[0]) / 0.86)), a = Math.min(end - W, Math.max(start, crowd[1] + W * 0.07 - W, Math.min(crowd[0] - W * 0.07, t - x / width * W))), at2 = performance.now() - (calm() ? GROW : 0), on = this._zoom.on;
    this._zoom = { on: true, at: on ? this._zoom.at : at2, k: on ? this._zoom.k : 0, a, b: a + W, last: a + W > end - 1, x, pin: { ...pin, x, w: width }, sync: false, from: on ? this._map : null, moved: at2 };
    this._refresh();
  }
  /**
   * What is shown is seen on the line too, also when no finger found it there: a word of the page or a key opened it
   * (_aim). Where it stands among others, too near to be seen by itself, the line is stretched around it. And while
   * something past is shown the line stays as it is stretched: it is whole again with now (see _close), or when what is
   * shown is by itself.
   */
  _around() {
    const z = this._zoom, key2 = this._trip ? this._pick : this._held, g2 = this._reeled;
    if (this._drag !== null || !this._opens() || this._scrub === null && this._pick === null) return;
    const one = key2 === null ? null : (this._trip ? this._events : this._marks).find((v) => v.key === key2), T = one ? this._trip ? one.t : one.on : this._scrub;
    if (T === null) return;
    const own = key2 !== null && key2 === this._aim, edge = own && z.pin?.key !== key2 ? (z.b - z.a) * 0.1 : 0;
    if (z.on && z.k === 1 && !z.from && (T < z.a + (z.a > this._range(this._clock()).start + 1 ? edge : 0) || T > z.b - (z.last ? 0 : edge))) {
      if (own) this._expand(key2);
      else this._shrink();
    } else if (!z.on && !(z.k > 0) && own && !this._with && (this._trip || !g2 || performance.now() - g2.at >= GROW)) this._expand(key2);
  }
  /** Whether the line is seen while something past is shown, so that it is worth stretching for it. */
  _opens() {
    return true;
  }
  /**
   * Whether there is something to tell apart at the finger (t): two things that stand too near each other on the whole
   * line, or three in no more than W seconds of it. -> [from, to] of as many of those as W seconds hold, with the
   * finger; null where there is nothing. px: of a second.
   */
  _crowd(t, W, px, now, near = this._trip ? APART : CLOSE) {
    const set = this._trip ? this._events.map((e) => e.t) : [...this._marks.map((m) => m.on), ...(this._next?.soon || []).map((s) => s.t).filter((v) => v <= this._range(now).end)];
    const l = [...set, ...this._late(now).filter(([p, q]) => (q - p) * px < near).map(([p, q]) => (p + q) / 2)].sort((p, q) => p - q), off = ([p, q]) => Math.max(0, p - t, t - q);
    const many = l.flatMap((p, i) => [...l[i + 1] !== void 0 && (l[i + 1] - p) * px < near ? [[p, l[i + 1]]] : [], ...l[i + 2] !== void 0 ? [[p, l[i + 2]]] : []]);
    let hull = null;
    for (const [p, q] of many.filter((m) => off(m) * px <= THUMB).sort((m, n) => off(m) - off(n) || m[1] - m[0] - (n[1] - n[0]))) {
      const c = [Math.min(p, hull ? hull[0] : t), Math.max(q, hull ? hull[1] : t)];
      if (c[1] - c[0] <= W) hull = c;
    }
    return hull;
  }
  /** And back to the whole line. left: the finger moved off the stretch (it is still down: once the line stands again, what is under it then is shown). */
  _shrink(left = false) {
    const z = this._zoom, at2 = performance.now();
    if (!z.on) return;
    z.on = false;
    z.at = at2 - (calm() ? GROW : eased(1 - z.k) * GROW);
    z.sync = left;
    this._rest = null;
    this._refresh();
  }
  /**
   * What the finger holds on the line (a: where it is on the line; under: the thing it is on, of all that stand on
   * it; edge: it is at now). A thing it passes at speed is not gone at once, or it would show for a blink: it is
   * caught also between two looks at the finger, it is shown for STAY at least, and then for as long as the finger
   * rests. It gives way at once to the next thing reached and to now, and to the finger moving on. A slow finger
   * has looked at it for longer than STAY already, and leaves it a few pixels past where it found it.
   */
  _catch(a, t, under, all, edge) {
    const from = this._at, was2 = this._stop && all.some((s) => s.id === this._stop.id) ? this._stop : null;
    this._at = a;
    const lo = Math.min(from ?? a, a), hi = Math.max(from ?? a, a), far = (s) => Math.max(0, s.a - a, a - s.b), left = (s) => far(s) > s.r + STILL2, anew = (s) => was2?.id !== s.id || was2.off;
    if (edge) {
      if (hi - lo > STILL2 && all.some((s) => anew(s) && s.b >= lo && s.a <= hi)) this._feel();
      this._stop = null;
      return null;
    }
    const got = under || all.filter((s) => s.b >= lo && s.a <= hi).sort((p, q) => far(p) - far(q))[0] || null;
    if (got) {
      if (anew(got)) this._feel();
      this._stop = { id: got.id, since: was2?.id === got.id ? was2.since : t, rest: null, off: left(got) };
      return got;
    }
    if (!was2) {
      this._stop = null;
      return null;
    }
    if (t - was2.since >= STAY) {
      if (was2.rest === null) was2.rest = from ?? a;
      if (Math.abs(a - was2.rest) > SLIP && far(all.find((s) => s.id === was2.id)) > KEEP * all.find((s) => s.id === was2.id).r) {
        this._stop = null;
        return null;
      }
    }
    const it = all.find((s) => s.id === was2.id);
    if (left(it)) was2.off = true;
    return it;
  }
  /**
   * The line is felt under the finger, where the Home Assistant app can give a tick: one firm tick as the finger comes to
   * a thing on it, or passes one. No hours are felt, nor the line that stretches, so a tick
   * always means that something is there; and now has a feel of its own (see _reach). What is caught ticks when it is caught (see _catch); this is for the rest of
   * what stands on the day line. from, a: where the finger was and is, px; felt: it has ticked already for this move.
   */
  _meet(from, a, felt, things) {
    const lo = Math.min(from ?? a, a), hi = Math.max(from ?? a, a), had = this._met, met = things.filter((s) => s.b >= lo && s.a <= hi);
    if (!felt && met.some((s) => !had.has(s.id))) this._feel();
    this._met = new Set(things.filter((s) => (had.has(s.id) || met.includes(s)) && s.a - a <= STILL2 && a - s.b <= STILL2).map((s) => s.id));
  }
  /**
   * Now is felt as two beats, unlike the one tick of a thing: as the finger comes back to it, and as it flies past it in
   * one move, however fast. Not when the finger comes down there or sets out from it: only once it has been well away.
   * from, a: where the finger was and is, at: where now is, px; home: it is drawn in by now.
   */
  _reach(from, a, at2, home) {
    if (from !== null && this._off && !this._in && (home || (from - at2) * (a - at2) < 0)) {
      this._feel(true);
      this._off = false;
    }
    if (from === null) this._off = false;
    if (Math.abs(a - at2) > PULL) this._off = true;
    this._in = home;
  }
  _feel(now = false) {
    const t = this._drag !== null ? this._t : performance.now();
    if (now) this._loud = t + LOUD;
    else if (t < this._loud) return;
    try {
      this.dispatchEvent(new CustomEvent("haptic", { detail: now ? "success" : "medium", bubbles: true, composed: true }));
    } catch (_) {
    }
  }
  /** Back to now, a minute after the finger (or a key) was last on the line: time to look at what was found there. */
  /** The finger has left the line. */
  _lift() {
    if (this._zoom.sync) {
      this._zoom.sync = false;
      this._stop = null;
      this._at = null;
      this._map = null;
      this._scrubTo(this._x, performance.now());
    }
    this._drag = null;
    this._turning = 0;
    clearTimeout(this._turnT);
    clearTimeout(this._dwell);
    this._land();
    if (!this._opens() || this._scrub === null && this._pick === null) this._shrink();
    this._letGo();
    this._refresh();
  }
  _letGo(after = HOLD) {
    clearTimeout(this._back);
    this._due = (Date.now() + after) / 1e3;
    this._back = setTimeout(() => this._toNow(), after);
  }
  _toNow() {
    clearTimeout(this._back);
    this._due = 0;
    this._ago = 0;
    this._ready.clear();
    this._scrub = null;
    this._pick = null;
    this._held = null;
    this._aim = null;
    this._shrink();
    this._refresh();
  }
  /** What the day line holds behind now, each where it stands on it (on): see visits.marks. Worked out anew when the home changed, and each minute. */
  _dayMarks(now) {
    const w = this._world, start = this._dayStart(now), key2 = `${start}|${Math.floor(now / 60)}`;
    if (this._ago) now = this._range(now).end;
    if (this._drawn?.w !== w || this._drawn.key !== key2) this._drawn = { w, key: key2, list: marks(w, start, now).map((e) => ({ ...e, on: Math.min(now, Math.max(start, e.t)) })) };
    return this._drawn.list;
  }
  /**
   * The stretches behind now in which the screen itself was amber or red: [[from, to, first, last]]. Not from when a
   * thing began: lights can be on all afternoon and be left too long only late at night, and a line that is amber where
   * the sentence says "All is well." says more than the sentence. The home is read every `step` seconds (the moments a
   * finger on the day line can reach); a stretch runs from half a step before the first such moment (first) to half a
   * step after the last (last), so whoever touches the amber finds it said.
   */
  _late(now) {
    const w = this._world, { start, end: stop } = this._range(now), step = Math.max(300, Math.round((stop - start) / 288)), until2 = Math.min(now, stop);
    if (!this._trail || this._trail.start !== start) this._trail = { start, upto: start + Math.ceil(Math.max(0, w.start + 300 - start) / step) * step, late: [], open: false };
    const tr = this._trail;
    for (let T = tr.upto, n = 0; T <= until2 && n < 300; T += step, n++) {
      const s = say(w, T, { teach: this._teach }), on = s.loose.length + s.alarm.length > 0, last3 = tr.late[tr.late.length - 1];
      if (on && tr.open && last3) {
        last3[1] = T + step / 2;
        last3[3] = T;
      } else if (on) tr.late.push([Math.max(start, T - step / 2), T + step / 2, T, T]);
      tr.open = on;
      tr.upto = T + step;
    }
    return tr.late;
  }
  /** Those stretches as the line draws them: the last one runs up to `to` while the screen is amber or red right now. */
  _amber(now, open, to) {
    const late = this._late(now).map((x) => x.slice()), last3 = late[late.length - 1], { start, end } = this._range(now);
    if (open && last3 && this._trail.open) last3[1] = to;
    else if (open) late.push([Math.max(start, to - (end - start) / 576), to, to, to]);
    return late.map((x) => {
      x[1] = Math.min(x[1], to);
      return x;
    }).filter(([a, b]) => b > a);
  }
  _parts(parts2, how) {
    const sel = this._view.sel;
    return tied(parts2.map((p) => {
      if (typeof p === "string") return esc4(p);
      const on = p.k === sel ? " sel" : "";
      if (how === "hero") return p.m ? `<button class="w${on}" data-act="word" data-k="${esc4(p.k)}" aria-pressed="${!!on}">${esc4(p.t)}</button>` : esc4(p.t);
      if (how === "then") return p.m ? `<span class="w">${esc4(p.t)}</span>` : esc4(p.t);
      if (!this._touches(p.k)) return `<b>${esc4(p.t)}</b>`;
      const far = p.p ? ` style="--p:${Math.round(p.p * 100)}%"` : "";
      return `<button class="o${on}${p.t.length > 22 ? " wrap" : ""}" data-act="word" data-k="${esc4(p.k)}" aria-pressed="${!!on}"${far}>${esc4(p.t)}</button>`;
    }).join("")).replace(/(<button class="o(?: sel)?"[^>]*>[^<]*<\/button>)([.,;])/g, '<span class="nb">$1$2</span>').replace(/ (\w{1,3}\.)$/, "&nbsp;$1");
  }
  _touches(k) {
    return typeof k === "string" && !!this._said && !!touch(this._world, this._said, k, Date.now() / 1e3, this._hass);
  }
  /** What the touched word offers now. A thermostat in Auto stays on the side being moved while its number is on its way. */
  _one(said, now) {
    const v = this._view, t = v.temp;
    return v.sel ? touch(this._world, said, v.sel, now, this._hass, t && t.entity === v.sel ? t.side : void 0) : null;
  }
  /** Words outside the sentence (a row of what was checked, the line over the button): a name that can be touched is a button, the rest is read. */
  /** no: that part is not as it should be; parts of it that follow each other are one. */
  _bits(parts2, live = true) {
    const one = (p) => live && p.k && this._touches(p.k) ? `<button class="u n" data-act="word" data-k="${esc4(p.k)}">${esc4(p.t)}</button>` : tied(esc4(p.t ?? p));
    return parts2.map((p, i) => p.no ? `${parts2[i - 1]?.no ? "" : '<span class="amiss">'}${one(p)}${parts2[i + 1]?.no ? "" : "</span>"}` : one(p)).join("");
  }
  /** The touched thing's name: the way to its own page in Home Assistant, when it has one. */
  _name(one) {
    return one.open && this._hass.states[one.open] ? `<button class="u" data-act="open" data-k="${esc4(one.open)}">${esc4(one.title)}</button>` : `<b>${esc4(one.title)}</b>`;
  }
  /**
   * Its own line; for a thermostat in Auto also which of its two targets the minus and plus move: "68° now, heat to 70°".
   * The rooms behind "3 rooms" are each a word: touched, the button is that room's own.
   */
  _words(one) {
    return one.step && !one.step.side && one.open === this._said?.look.heat?.key ? "" : one.words ? this._bits(one.words) : esc4([one.text, side(one.step, one.step && this._temp(one.step))].filter(Boolean).join(", "));
  }
  /**
   * The one small line over the sentence: when it is (only where that is not now), who is home, and how the house stands.
   * It opens what was checked. At its end stands the one way on from here, and never two of them: Close, Back (to now), or Clear.
   * Each is a verb: beside the hour of what was found, a bare "Now" read as when that happened.
   * words: strings, or [html] for a word that is a control of its own.
   */
  _head(when2, words5, corner, opens = false) {
    const open = `data-act="proof" aria-expanded="${this._view.open === "checked"}"`, low = (s) => s.replace(/^(Every|No|Out )/, (x) => x.toLowerCase());
    const bits = [...when2 ? [`<b>${esc4(cap(when2))}</b>`] : [], ...words5.filter(Boolean).map((x, i) => {
      if (Array.isArray(x)) return x[0];
      const t = esc4(when2 && !i ? low(x) : x);
      return opens ? `<button ${open}>${t}</button>` : `<span>${t}</span>`;
    })];
    const more = opens && bits.length && !this._view.open ? `<button class="more" ${open} aria-label="What was checked"></button>` : "";
    return `<div class="when"><span class="toks"><span class="tks">${bits.map((b) => `<span class="tk"><i aria-hidden="true">\xB7</i>${b}</span>`).join("")}</span></span>${more}${corner ? `<button class="corner" data-act="${corner[0]}"${corner[0] === "now" ? ' aria-label="Back to now"' : ""}>${corner[1]}</button>` : ""}</div>`;
  }
  /** How warm it is, in the line over the sentence: a word to touch, its underline how far along the warming is. T: as it was then, to be read. */
  _warm(said, T = null) {
    const w = this._world, h = said.look.heat, k = h?.key;
    if (!h) return "";
    if (T !== null) {
      const r = w.climateAt(w.byKey.get(k), T);
      return r && Number.isFinite(+r.current) ? `${w.deg(r.current)}\xB0` : "";
    }
    const t = standing(said, w).heat, p = said.facts.find((f) => f.u.key === k && (f.group === "heating" || f.group === "cooling"))?.progress, on = this._view.sel === k;
    return this._touches(k) && !this._stale ? [`<button class="u${on ? " sel" : ""}" data-act="word" data-k="${esc4(k)}" aria-pressed="${on}"${p ? ` style="--p:${Math.round(p * 100)}%"` : ""}>${esc4(t)}</button>`] : t;
  }
  /** What the trip's sentence is, now and wherever the finger is on its line: it holds still. */
  _tripTitle(said, now, o, opens = false) {
    const n = this._news, t = told(n, !said.blind, this._world.tz, { ...o, now });
    return `<h1 class="${n.length ? cut(t, "note") : "big"}">${opens ? `<button data-act="proof">${esc4(t)}</button>` : esc4(t)}</h1>`;
  }
  /** The hour of the thing that was picked on the trip's line. */
  _picked(now, o) {
    const e = this._pick === null ? null : this._events.find((x) => x.key === this._pick);
    return e ? { e, when: e.old ? label(e, false, this._world.tz, { ...o, now })[0] : e.after ? hoursOn(e.after, e.t, now, this._world.tz, o) : hourOn(e.t, now, this._world.tz, o) } : null;
  }
  _render(finger = false) {
    if (this._world) this._close(this._clock());
    const root = this.shadowRoot, card = root.querySelector("ha-card"), hass = this._hass, w = this._world;
    if (!card || !hass) return;
    const top = root.querySelector(".top"), slot = root.querySelector(".slot"), line = root.querySelector(".line");
    const dark = this._opts.theme === "auto" ? !!hass.themes?.darkMode : this._opts.theme === "night";
    if (!w) {
      card.className = dark ? "night" : "";
      this._paper();
      line.style.visibility = "hidden";
      this._set(top, this._error ? `<div class="when">Simple Status</div><p class="why">This home could not be read: ${esc4(this._error)}</p>` : `<div class="when">Reading the house</div>`);
      return;
    }
    line.style.visibility = "";
    const st = this._stale, now = this._clock(), v = this._view, h12 = w.opts.h24 !== true, o = { h12 };
    this._box = line.getBoundingClientRect();
    if (now - w.now > 1) {
      w.tick(now);
      finger = false;
    }
    if (!finger) this._outing(now);
    if (!finger && !st && hass.connected !== false) {
      w.quiets = quietNow(homeOf(hass), w, now);
      const outs = w.quiets.out.map((o2) => `${outKey(o2)} ${o2.since}`).join();
      if (outs !== (this._outs || "")) {
        this._outs = outs;
        this._trail = null;
        this._teachStamp = null;
      }
    }
    const stamp = this._store.stamp(hass);
    if (stamp !== this._teachStamp) {
      this._teachStamp = stamp;
      this._teach = this._store.read(hass, [...w.units.map((u) => u.key), ...(w.quiets?.out || []).map(outKey), ...(this._moves || []).map((m) => m.entity)]);
      if (stamp !== this._trailOf) {
        this._trailOf = stamp;
        this._trail = null;
      }
    }
    if (this._scrub !== null && this._drag === null) {
      const d = say(w, now, { live: true, alone: !!this._trip?.out, teach: this._teach });
      if (d.tone === "alarm" && d.key !== this._said?.key) {
        clearTimeout(this._back);
        this._scrub = null;
        this._held = null;
        this._close(now);
      }
    }
    const live = this._scrub === null, T = live ? now : this._scrub, off = hass.connected === false || !!st;
    if (this._trip) this._ago = 0;
    this._marks = this._trip ? [] : this._dayMarks(now);
    const held = live || T > now ? null : this._marks.find((m) => m.key === this._held) || null;
    this._checkWait();
    if (!st) this._doubt = starting(hass) ? "starting" : !this._past && !this._none || this._owed ? "unread" : "";
    const said = say(w, Math.min(T, now), { live, alone: live ? !!this._trip?.out : !!this._trip, inside: live && this._events.some((e) => e.going), teach: this._teach, upkeep: live ? upkeep(homeOf(hass), this._found, w.opts) : [], doubt: this._doubt, past: this._past, warm: false });
    const nx = finger && this._next ? this._next : next(w, now, { schedule: w.opts.schedule, found: this._moves || [], skip: this._teach.skip, h12, me: hass.user?.id || null, kept: (e) => {
      const a = this._found?.areaOf(e);
      return !!a && said.guarded.has(a);
    } });
    if (live) {
      this._unsaid(said, now, off);
      this._said = said;
    }
    const away2 = this._trip, seen2 = away2 && live && said.tone === "calm";
    this._next = nx;
    const at2 = away2 && live && this._pick !== null && said.tone !== "alarm" ? this._events.find((e) => e.key === this._pick && !e.going) : null;
    let html, s;
    if (!live && T > now) [html, s] = this._later(nx, T, o);
    else if (!live) [html, s] = this._earlier(said, T, now, o, held);
    else if (at2) [html, s] = this._earlier(say(w, Math.min(at2.t, now), { live: false, alone: true, teach: this._teach, doubt: this._doubt, past: this._past }), at2.t, now, o, null, at2);
    else if (seen2) [html, s] = this._gone(said, nx, now, o);
    else [html, s] = this._now(said, nx, now, o);
    this._keys = s?.keys || [];
    const sig = JSON.stringify([live ? said.key : "", away2 ? [away2.from, away2.out, this._pick, this._news.map((e) => e.key)] : 0, live ? v.sel : "", v.open, off, this._keys.map((k) => [k.label, k.calls, k.move, k.act]), s?.step?.entity, held?.key, s?.shot?.act, v.more?.[2], v.open && said.didnt?.map((d) => d.key)]);
    if (sig !== this._sig) {
      this._sig = sig;
      this._goAt = performance.now();
      v.armed = null;
    }
    const how = [dark ? "night" : "", live && said.tone === "alarm" ? "alarm" : "", !live || at2 || st && said.tone !== "alarm" ? "then" : ""].filter(Boolean).join(" ");
    if (card.className !== how) card.className = how;
    this._paper();
    if (s?.shot?.line && !v.open) html += `<p class="saw">${tied(s.shot.line)}</p>`;
    this._set(top, html);
    line.className = this._drag !== null ? "line on" : "line";
    this._set(slot, this._slot(s, off));
    slot.className = `slot${!s ? " none" : s.shot?.url ? held ? " fill held" : at2 ? " fill kept" : " fill" : ""}`;
    if (st) {
      if (this._dead()) this._set(root.querySelector(".aloud"), esc4(`Not connected.${st.T ? ` Last heard from the house ${whenAt(st.T, Date.now() / 1e3, w.tz, o)}.` : ""}`));
    } else if (live) this._set(root.querySelector(".aloud"), esc4(seen2 ? told(this._news, !said.blind, w.tz, { ...o, now }) : text(said.hero)));
    if (live && !st) this._tell(report(said, w, { trip: away2, news: this._news, events: this._events, next: nx.first, starting: this._doubt === "starting", o, now }));
    if (away2) this._tripLine(said, now, T, live, o);
    else this._line(said, nx, now, T, live, o);
    this._around();
    if (this._drag !== null && !finger) this._fetch();
  }
  /**
   * What the screen says, for whoever listens where there is no screen (the Simple Status app makes a sensor of it):
   * the event "simple-status-report", once each time it changes. Its detail: see report.
   */
  _tell(r) {
    const s = JSON.stringify(r);
    if (s === this._told) return;
    this._told = s;
    this.report = r;
    this.dispatchEvent(new CustomEvent("simple-status-report", { detail: r, bubbles: true, composed: true }));
  }
  /** The trip, if nobody is home (or somebody has just come back to something worth telling), and what happened in it. */
  _outing(now) {
    const w = this._world, seen2 = /* @__PURE__ */ new Map();
    const of2 = (t) => {
      let x = seen2.get(t.from);
      if (!x) {
        const moved2 = movement(w, t), own2 = switched(w, t);
        seen2.set(t.from, x = { moved: moved2, own: own2, events: happened(w, t, moved2, own2, cleared) });
      }
      return x;
    };
    let shut = 0;
    try {
      shut = +localStorage.getItem(SEEN3) || 0;
    } catch (_) {
    }
    const far = this._store.marks(this._hass), mine3 = { shut: Math.max(shut, this._shut || 0), cleared: 0 };
    shut = Math.max(mine3.shut, far.shut);
    let cleared = 0;
    try {
      cleared = +localStorage.getItem(CLEARED) || 0;
    } catch (_) {
    }
    mine3.cleared = Math.max(cleared, this._cleared || 0);
    cleared = Math.max(mine3.cleared, far.cleared);
    let boxed = 0;
    try {
      boxed = +localStorage.getItem(BOXED) || 0;
    } catch (_) {
    }
    mine3.box = Math.max(boxed, this._boxed || 0);
    this._boxed = Math.max(mine3.box, far.box);
    if (this._hass?.connected !== false && !this._stale) {
      const put = {};
      for (const k of ["cleared", "shut", "box"]) if (mine3[k] > far[k] && (this._handed ||= {})[k] !== mine3[k]) put[k] = this._handed[k] = mine3[k];
      if (Object.keys(put).length) this._store.mark(this._hass, put, Date.now() / 1e3).catch(() => {
      });
    }
    const fresh2 = (e) => e.going || e.t > cleared;
    const tr = trip(w, now, (t) => t.to > shut + 60 && of2(t).events.some(fresh2)), { moved = null, own = null } = tr ? of2(tr) : {}, events = tr ? of2(tr).events.map((e) => fresh2(e) ? e : { ...e, cleared: true }) : [];
    if (tr && !this._asking && this._past && !this._stale && this._hass.connected !== false && now - (this._askedAt || 0) > (this._askWait || 60) && switches(w, tr).some((c) => !w.causes?.has(c.key) && c.t <= now - 20)) {
      this._askedAt = now;
      const p = this._asking = causes(this._hass, w, now);
      p.then((found) => {
        if (this._asking === p) this._asking = null;
        this._askWait = found ? 60 : Math.min((this._askWait || 60) * 2, 1800);
        if (found && this._world === w) {
          this._drawn = null;
          this._refresh();
        }
      });
    }
    this._own = own;
    if (moved?.ask.some((e) => !w.asked?.has(e)) && !this._looking && this._past && !this._stale && this._hass.connected !== false) {
      const p = this._looking = daysBefore(this._hass, w, now);
      p.then((found) => {
        if (this._looking === p) this._looking = null;
        if (found && this._world === w) this._refresh();
      });
    }
    this._moved = moved;
    if (tr?.out !== this._trip?.out || (tr?.out ? tr.from !== this._trip.from : tr?.to !== this._trip?.to)) {
      this._scrub = null;
      this._pick = null;
      this._held = null;
      this._stop = null;
      this._trail = null;
      this._zoom = toScale();
    }
    this._trip = tr;
    this._events = events;
    this._news = events.filter((e) => !e.cleared);
  }
  /** The address of a picture of this Home Assistant, signed when it needs to be. "": not yet, or there is none. */
  _pic(p) {
    if (isEntity(p)) p = this._hass.states[p]?.attributes?.entity_picture;
    if (!ours(p)) return "";
    const had = this._pics.get(p), age = had ? Date.now() - had.at : 0, old = had && (had.old || age > (had.url ? SIGNED * 500 : GONE));
    if (!/^\/(?:media|api)\//.test(p) || /[?&](?:authSig|token)=/.test(p)) return had?.url === "" && !old ? "" : p;
    if (had?.url && age > (SIGNED - 60) * 1e3) had.url = void 0;
    if (had && !old || this._hass.connected === false) return had?.url || "";
    this._pics.set(p, { url: had?.url, at: had?.url ? had.at : Date.now() });
    if (this._signing?.has(p)) return had?.url || "";
    (this._signing ||= /* @__PURE__ */ new Set()).add(p);
    this._hass.callWS({ type: "auth/sign_path", path: p, expires: SIGNED }).finally(() => this._signing.delete(p)).then((r) => {
      this._pics.set(p, { url: r?.path || "", at: Date.now() });
      this._refresh();
    }, () => {
      this._pics.set(p, { url: "", at: Date.now() });
      this._refresh();
    });
    return had?.url || "";
  }
  /** While a finger is on the line, the pictures of the eight things nearest to it are fetched: each is there when the finger is. */
  _fetch() {
    if (typeof Image !== "function" || !this._box) return;
    const x = this._finger(), at2 = new Map((this._trip ? this._spots || [] : this._dots).map((s) => [s.key, Math.abs(s.x - x)])), far = (e) => at2.get(e.key) ?? 1e4;
    for (const e of [...this._trip ? this._events : this._marks].sort((a, b) => far(a) - far(b)).slice(0, 8)) {
      const p = this._picOf(e);
      if (p && !this._ready.has(p.url)) {
        const i = new Image();
        i.src = p.url;
        this._ready.set(p.url, i);
      }
    }
  }
  /** Whether it has a picture, as far as is known without asking for it. */
  _faced(e) {
    return e.pics.some((p) => {
      const q = isEntity(p) ? this._hass.states[p]?.attributes?.entity_picture : p;
      return ours(q) && this._pics.get(q)?.url !== "";
    });
  }
  _picOf(e) {
    const moving = (p) => /\.webp(?:$|[?#])/.test(p), calm2 = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const p of calm2 ? [...e.pics.filter((x) => !moving(x)), ...e.pics.filter(moving)] : e.pics) {
      const url = this._pic(p);
      if (url) return { url, id: isEntity(p) ? this._hass.states[p]?.attributes?.entity_picture : p };
      if (this._pics.get(p)?.url === void 0 && ours(p)) return null;
    }
    return null;
  }
  /** Nobody home, and nothing left to put right: what happened since, in one line, one picture and the trip. */
  _gone(said, nx, now, o) {
    const w = this._world, v = this._view, tr = this._trip, l = this._events, news = this._news, i = this._chosen(), e = l[i], tz = w.tz, one = this._stale ? null : this._one(said, now), at2 = this._picked(now, o);
    const clear = tr.out && news.length > 0 && !l.some((x) => x.going);
    if (!one) v.sel = null;
    if (!tr.out) v.open = null;
    const corner = v.open ? ["proof", "Close"] : at2 ? ["now", "Back"] : !tr.out ? ["seen", "Close"] : clear ? ["seen", "Clear"] : null;
    let words5 = [outSince(tr, tz, o, now)];
    if (at2) words5 = [this._warm(said, at2.e.t)];
    else if (tr.out) {
      const st = standing(said, w), sel = v.sel === "lit";
      const blind = said.unseen.length > 1 ? `${said.unseen.length} cameras offline` : said.unseen.length ? "camera offline" : "", lit = st.lit && (this._touches("lit") && !this._stale ? [`<button class="u${sel ? " sel" : ""}" data-act="word" data-k="lit" aria-pressed="${sel}">${esc4(st.lit)}</button>`] : st.lit);
      words5.push(blind || lit, this._warm(said));
    }
    let h = this._stale ? this._stood(false, o) : this._head(at2 ? at2.when : "", words5, corner, tr.out && !at2);
    h += this._tripTitle(said, now, o, tr.out && !at2);
    if (tr.out && said.busy.length && !at2) h += `<p class="body">${this._parts(said.busy, "body")}</p>`;
    if (v.open === "checked") h += this._checked(said);
    if (one) return [h, { say: `${this._name(one)} ${this._words(one)}`.trim(), keys: one.keys, step: one.step }];
    if (v.note) return [h, { say: "", keys: [] }];
    return [h, e ? this._shot(e, news.length === 1 && !e.cleared, tz, o) : null];
  }
  /** The picture, and what the camera saw as the line under the sentence, where the sentence is not that itself. When it was stands under the picture on the line, or over the sentence while a finger is on it. */
  _shot(e, alone2, tz, o) {
    const [at2, what] = label(e, alone2, tz, { ...o, now: this._clock() }), stay2 = at2.split(" \xB7 ")[1], say2 = `${what}${stay2 ? ` \xB7 ${stay2}` : ""}`, pic = this._picOf(e);
    const rest = alone2 ? here([e], !!pic, tz, { ...o, now: this._clock() })[1] : !pic || e.words || stay2 ? say2 : "";
    return pic ? { say: "", keys: [], shot: { ...pic, what: say2, line: esc4(rest), open: ours(e.path) } } : { say: esc4(rest), keys: [] };
  }
  /** What the home will do, or what the people here usually do, at about the time under the finger. */
  _later(nx, T, o) {
    const w = this._world, near = nx.soon.filter((s) => Math.abs(s.t - T) <= 1200).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0], after = nx.soon.find((s) => s.t > T);
    const person2 = (s) => s.entity?.startsWith("person."), at2 = (s) => clock(about2(s.t), w.tz, { ...o, ampm: false });
    const tell2 = (s) => s.kind === "set" ? `At ${clockWord(s.t, w.tz, { ...o, ampm: false })}, ${s.say}.` : person2(s) ? `${s.say} around ${at2(s)}.` : `Around ${at2(s)}, usually ${s.say}.`;
    const what = (s) => s.kind === "set" ? `${cap(s.say)}.` : person2(s) ? `${s.say}.` : `Usually ${s.say}.`, when2 = near ? `${near.kind === "set" ? "" : "Around "}${near.kind === "set" ? cap(clockWord(near.t, w.tz, o)) : clock(about2(near.t), w.tz, o)}` : clock(T, w.tz, o);
    let h = this._head(when2, [], ["now", "Back"]);
    h += `<h1>${esc4(near ? what(near) : after ? "Nothing is set." : "Nothing more is set.")}</h1>`;
    const nights = near && isNight(near.t, w.tz) ? "nights" : "days";
    const why = !near ? after ? `Next: ${lower(tell2(after))}` : "" : near.kind === "set" ? "" : near.of ? `On ${near.days} of the last ${near.of} ${nights}` : near.days ? `On ${near.days} recent days` : "";
    const move = near?.kind === "usual" && !person2(near) ? (this._moves || []).find((m) => m.entity === near.entity) : null;
    if (why) h += `<p class="why">${esc4(why)}</p>`;
    return [h, { say: "", keys: move ? [{ label: cap(move.name), move: move.entity, ask: true, quiet: true, does: move.does }] : [] }];
  }
  /**
   * Where the finger found something on the line (e): what is there is the sentence, and all of it, also the small things
   * that stand behind the same dot (see visits.here). Under it the picture of the one the finger is on, or that one's own
   * words where the sentence does not have them: it counts several, or (lone) it is about something else. Touching them
   * opens the recording, or the camera. -> { t: the sentence, when: its hours, act: what touching it opens, s: what stands under it }
   */
  _there(e, now, o, lone) {
    const tz = this._world.tz, list3 = this._trip ? this._events : this._marks, all = this._with ? list3.filter((x) => this._with.includes(x.key)) : [], many = !lone && all.length > 1 && all.includes(e), full = { ...o, now };
    const shown = many && !this._picOf(e) ? all.filter((x) => this._picOf(x)).pop() || e : e, pic = this._picOf(shown);
    const soon = !pic && shown.pics.some((p) => ours(p) && !isEntity(p) && this._pics.has(p) && this._pics.get(p).url === void 0);
    const [t, rest] = here(many ? all : [e], !!pic || soon, tz, full), [hour3, own] = caption(shown, tz, o), what = many || lone ? own : rest, at2 = many ? hour3 : "";
    const when2 = (many ? all[0] : e).old ? label(many ? all[0] : e, false, tz, full)[0].split(" \xB7 ")[0] : many ? hoursOn(all[0].after || all[0].t, all[all.length - 1].t, now, tz, full) : e.after ? hoursOn(e.after, e.t, now, tz, full) : hourOn(e.t, now, tz, full);
    if (pic) return { t, when: when2, many, act: "", s: { say: "", keys: [], shot: { ...pic, what: own, line: what ? `${at2 ? `<b>${esc4(at2)}</b> ` : ""}${esc4(what)}` : "", open: ours(shown.path), of: shown.key } } };
    const act = ours(e.path) ? ' data-act="event"' : isEntity(e.open) && this._hass.states[e.open] ? ` data-act="open" data-k="${esc4(e.open)}"` : "", line = `${at2 ? `<b>${esc4(at2)}</b> \xB7 ` : ""}${esc4(what)}`;
    return { t, when: when2, many, act, s: what ? { say: act && (many || lone) ? `<button class="u"${act}>${line}</button>` : line, keys: [] } : null };
  }
  /** What the screen would have said then; or what the finger found there on the line (held: a mark of the day, at: a thing of the trip). */
  _earlier(said, T, now, o, held, at2 = null) {
    said = { ...said, hero: inPast(said.hero), body: inPast(said.body) };
    const tr = this._trip, w = this._world, tz = w.tz, e = held || at2, calm2 = said.tone === "calm" || e?.kind === "danger", it = e && this._there(e, now, o, !calm2), quiet2 = !!tr && !e && calm2, st = standing(said, w);
    const so = quiet2 ? until(this._news, T) : [], sum = so.length > 0, one = so.length === 1 && !so[0].old ? so[0] : null, had = quiet2 ? told(so, !said.blind, tz, { ...o, now }) : "";
    const t = it && calm2 ? it.t : quiet2 ? one && !/\d:\d\d/.test(had) ? `${had.replace(/\.$/, "")}${midnight(one.t, tz) === midnight(T, tz) ? ` at ${clock(one.t, tz, { ...o, ampm: false })}` : `, ${hourOn(one.t, now, tz, o)}`}.` : had : text(said.hero);
    let h = this._head(it ? it.when : tr || this._ago ? `${sum ? "By " : ""}${hourOn(T, now, tz, o)}` : clock(T, tz, o), [!tr && said.who ? said.who.replace(/ since .*$/, "").replace(/^Out$/, "Nobody home") : "", tr && !it?.many ? st.lit : "", said.loose.some((f) => f.group === "cold") ? "" : tr ? st.heat.split(" ")[0] : st.heat], ["now", "Back"]);
    h += `<h1 class="${cut(t, it && calm2 || quiet2 && !/ quiet\.$/.test(t) ? "note" : said.tone)}">${it && calm2 ? it.act ? `<button${it.act}>${esc4(t)}</button>` : esc4(t) : quiet2 ? esc4(t) : this._parts(said.hero, "then")}</h1>`;
    if (said.why && !(tr && e)) h += `<p class="why">${tied(esc4(said.why))}</p>`;
    if (said.body.length && !e && !tr) h += `<p class="body">${esc4(text(said.body))}</p>`;
    if (e || tr) return [h, it ? it.s : null];
    return [h, calm2 && said.package && Math.abs(said.package.since - T) <= SNAP ? this._parcel(said, true) : null];
  }
  /**
   * The package at the door, as the one thing under the sentence: its picture, else the button that leads to it. Now it is
   * the porch as it was last looked at, and a touch opens that camera; in the past it is the picture of its mark on the line.
   */
  _newest(said) {
    return Math.max(said.package.since, ...(this._world.parcels || []).map((p) => p.t));
  }
  /** Whether the picture of the package stands there by itself, so that it can be put away: until another one comes. (The words still say that it is there, and a touch on them shows it.) */
  _lies() {
    const s = this._said, v = this._view;
    return !!this._lay && !!s?.package && s.tone === "calm" && !this._trip && !this._stale && this._pick === null && this._scrub === null && !v.sel && !!this._parcel(s)?.shot;
  }
  _parcel(said, then2 = false) {
    const p = said.package, e = this._marks.find((m) => m.box && Math.abs(m.box - p.since) < 5), pic = !then2 && p.camera && this._picOf({ pics: [p.camera] }) || e && this._picOf(e), what = "The picture of the package";
    if (pic && !this._view.open) return { say: "", keys: [], shot: then2 ? { ...pic, what, line: "", open: ours(e.path), of: e.key } : { ...pic, what, line: "", open: ours(p.path), act: "package" } };
    return p.path ? { say: "", keys: [{ label: "See the package", act: "package", quiet: !then2 }] } : null;
  }
  /**
   * The line over a screen that is not live: the house is being read again, or it is not connected. That is written
   * only after a moment, so that opening the app flashes no warning; "last heard" is when anything last arrived.
   */
  _stood(alarm, o) {
    const st = this._stale;
    if (!this._dead()) return `<div class="when">Reading the house</div>`;
    return `<div class="when">Not connected${st.T ? ` \xB7 last heard ${esc4(since(st.T, Date.now() / 1e3, this._world.tz, o))}` : ""}</div>`;
  }
  /** The screen for this moment. Not live (see _stood), it is the screen as it stood, and no word of it is a control. */
  _now(said, nx, now, o) {
    const v = this._view, w = this._world, alarm = said.tone === "alarm", st = this._stale;
    if (alarm) {
      v.open = null;
      v.sel = null;
    }
    if (v.open === "list" && !said.loose.length) v.open = null;
    const one = st ? null : this._one(said, now);
    if (!one) v.sel = null;
    const hero = text(said.hero), out = this._trip?.out && !alarm, at2 = out ? this._picked(now, o) : null, seen2 = said.tone !== "calm" ? "" : said.unseen.length > 1 ? `${said.unseen.length} cameras offline` : said.unseen[0];
    const corner = v.open ? ["proof", "Close"] : at2 ? ["now", "Back"] : null;
    let h = st ? this._stood(alarm, o) : alarm ? this._head("", [said.who], null) : this._head(at2 ? at2.when : "", at2 ? [this._warm(said, at2.e.t)] : [out ? outSince(this._trip, w.tz, o, now) : said.who, seen2, said.loose.some((f) => f.group === "cold") ? "" : this._warm(said)], corner, !at2);
    h += `<h1 class="${cut(hero, said.tone)}">${said.tone === "calm" && !at2 ? `<button data-act="proof">${esc4(hero)}</button>` : this._parts(said.hero, st ? "then" : "hero")}</h1>`;
    if (said.tone === "note" && said.why) h += `<p class="why">${tied(esc4(v.open === "checked" && said.because ? [said.why, said.because].filter((x) => x && x !== said.odd).join(" ") : said.why))}</p>`;
    if (v.open === "list") h += this._list(said);
    else if (said.body.length) h += `<p class="body">${this._parts(said.body, st ? "then" : "body")}</p>`;
    if (v.open === "checked") h += this._checked(said);
    if (st || this._hass.connected === false) return [h, null];
    return [h, this._offerNow(said, nx, one, now, o)];
  }
  /** What stands in the one place for buttons: the danger's, the touched word's, the fix, or what is usually done about now. */
  _offerNow(said, nx, one, now, o) {
    this._lay = false;
    if (this._pick !== null && said.tone !== "alarm") {
      const e = this._events.find((x) => x.key === this._pick);
      if (e) return this._shot(e, false, this._world.tz, o);
    }
    const v = this._view, go = said.go && said.go.calls.length ? { label: said.go.label, calls: said.go.calls, ask: said.go.calls.some((c) => c.ask) } : null;
    if (said.tone === "alarm") return { say: "", after: `${go ? "" : `${esc4(said.does || "The house has nothing it can shut off for this.")} `}<button class="u" data-act="silence">Silence for 10 minutes</button> \xB7 <button class="u" data-act="handled">It\u2019s handled</button>`, keys: go ? [go] : [] };
    if (one) {
      const p = v.sel === "package" ? this._parcel(said) : null;
      return p?.shot ? p : { say: `${this._name(one)} ${this._words(one)}`.trim(), keys: one.keys, step: one.step };
    }
    if (v.open === "list") return v.note ? { say: "", keys: [] } : null;
    const m = this._trip?.out ? null : nx.offer, offer = m ? { label: cap(m.name), move: m.entity, ask: true, quiet: true, does: m.does } : null, unusual = m && `Usually around ${esc4(clock(about2(m.t), this._world.tz, { ...o, ampm: false }))}`;
    if (go) return { say: esc4(said.does), keys: [go] };
    if (offer) return { say: said.does ? esc4(said.does) : unusual, link: ["offer-skip", isNight(now, this._world.tz) ? "Not tonight" : "Not today", m.entity], keys: [offer] };
    if (said.does) return { say: esc4(said.does), keys: [] };
    if (said.package && said.tone === "calm" && (v.open || this._newest(said) > (this._boxed || 0))) {
      const s = this._parcel(said);
      if (s) {
        this._lay = this._newest(said) > (this._boxed || 0);
        return s;
      }
    }
    return v.note ? { say: "", keys: [] } : null;
  }
  _slot(s, off) {
    const v = this._view;
    if (!s) {
      this._shown = null;
      return "";
    }
    const armed = s.keys.find((k) => v.armed === this._id(k));
    let say2 = v.note ? s.after ? "" : esc4(v.note) : armed?.does ? esc4(cap(armed.does)) : s.say, link = v.note ? null : s.link, more = s.after ? null : v.more;
    let h = "";
    if (s.shot?.id !== this._shown?.id) this._shown = { id: s.shot?.id, was: this._shown?.url };
    if (s.shot) {
      const was2 = this._shown.was;
      this._shown.url = s.shot.url;
      h = `<button class="shot" data-act="${s.shot.act || "event"}" aria-label="${esc4(s.shot.what)}"${s.shot.of ? ` data-k="${esc4(s.shot.of)}"` : ""}${was2 ? ` style="background-image:url(&quot;${esc4(was2)}&quot;)"` : ""}${s.shot.open ? "" : " disabled"}><img src="${esc4(s.shot.url)}" data-pic="${esc4(s.shot.id)}" alt=""></button>`;
    }
    const li2 = link ? -1 : s.keys.findIndex((k) => k.link), lk = s.keys[li2], busy = lk && this._doing(lk);
    if (say2 || link || lk) h += `<div class="cap${/class="u n"/.test(say2 || "") ? " names" : ""}"><span>${tied(say2 || "")}</span>${link ? `<button data-act="${esc4(link[0])}" data-k="${esc4(link[2] || "")}">${esc4(link[1])}</button>` : lk ? `<button data-act="do" data-k="${li2}"${busy || off ? " disabled" : ""}>${esc4(busy || lk.label)}</button>` : ""}</div>`;
    if (s.step) {
      const t = this._temp(s.step), air = s.step.air;
      h += `<div class="row"><button class="go quiet s" data-act="less" aria-label="${air ? "Less air" : "Cooler"}">\u2212</button><span class="go quiet t" aria-live="polite">${t}${air ? " %" : "\xB0"}</span><button class="go quiet s" data-act="more" aria-label="${air ? "More air" : "Warmer"}">+</button></div>`;
    }
    if (more || s.keys.some((k) => k !== lk)) h += `<div class="row">${s.keys.map((k, i) => {
      if (k === lk) return "";
      const a = k === armed, at2 = this._doing(k);
      return `<button class="go${k.quiet ? " quiet" : ""}${a ? " armed" : ""}" data-act="do" data-k="${i}"${at2 || off ? " disabled" : ""}>${esc4(at2 || (a ? k.move ? "Tap again to start" : `Tap again to ${lower(k.label)}` : k.label))}</button>`;
    }).join("")}${more ? `<button class="go quiet" data-act="${esc4(more[0])}" data-k="${esc4(more[2] || "")}">${esc4(more[1])}</button>` : ""}</div>`;
    if (s.after) h += `<div class="does">${v.note ? `${esc4(v.note)} ` : ""}${s.after}</div>`;
    return h;
  }
  /** The day: thick while somebody was home, amber where something was left too long, and the names of what comes next. */
  _line(said, nx, now, T, live, o) {
    const root = this.shadowRoot, w = this._world, line = root.querySelector(".line"), tz = w.tz;
    const start = this._dayStart(now), end = this._reel(this._range(now).end, start), span2 = Math.max(1, end - start), share = (t) => Math.min(1, Math.max(0, (t - start) / span2)), width = this._box.width || 338, past2 = this._marks;
    const open = live ? [...said.loose, ...said.alarm].filter((l) => l.since !== null) : [];
    const amber = this._amber(now, open.length > 0, now), soon = nx.soon.filter((s) => s.t > now + 240 && s.t <= end);
    const has2 = past2.map((e) => this._faced(e)), some = has2.some(Boolean);
    this._faces ||= !live || this._drag !== null;
    const groups = gather(past2.map((e) => share(e.on) * width), share(now) * width - CLEAR, DOT), home = [];
    for (const g2 of groups) for (const i of g2.of) home[i] = g2.x;
    const zoom = this._stretch(past2.map((e, i) => ({ key: e.key, t: e.on, x: home[i] })), amber, { start, end, width, apart: some ? FACE + 4 : BESIDE2, lead: DOT / 2, tail: DOT / 2, now, clear: CLEAR + DOT / 2 }), at2 = zoom ? zoom.at : (t) => share(t) * width;
    const pc = (x2) => `${(Math.min(width + 60, Math.max(-60, x2)) / width * 100).toFixed(2)}%`, X = (t) => pc(at2(t)), on = (x2) => x2 > -FACE / 2 && x2 < width + FACE / 2;
    const seg = (from, to, cls) => {
      if (!(to > from)) return "";
      if (!zoom) return `<div class="seg ${cls}" style="left:${X(from)};width:${((share(to) - share(from)) * 100).toFixed(2)}%"></div>`;
      const x2 = at2(from), y = at2(to);
      return y > -20 && x2 < width + 20 ? `<div class="seg ${cls}" style="left:${pc(x2)};width:calc(${pc(y)} - ${pc(x2)})"></div>` : "";
    };
    let m = `<div class="track"></div>`;
    for (const s of homeBand(w, start, Math.min(now, end))) m += seg(s.from, s.to, s.out ? "out" : "in");
    for (const [a, b] of amber) m += seg(a, b, "late");
    if (said.package && said.package.since >= start && live && !past2.some((e) => e.kind === "package" && Math.abs(e.on - said.package.since) <= SNAP)) m += `<div class="dot was" style="left:${X(said.package.since)}"></div>`;
    this._dots = [];
    let small = "", shown = null;
    const mark = (px2, of2) => {
      const l = of2.filter((i) => has2[i]), mine3 = of2.some((i) => past2[i].key === this._held) && !live;
      if (!this._faces || !l.length) {
        small += `<div class="dot was came" style="left:${pc(px2)}"></div>`;
        return;
      }
      const pic = l.map((i) => this._picOf(past2[i])).filter(Boolean).pop();
      if (mine3) shown = this._held;
      m += `<div class="ev face${mine3 ? " sel held" : ""}" style="left:${px2.toFixed(1)}px" data-k="${esc4(past2[of2[0]].key)}">${pic ? `<img src="${esc4(pic.url)}" data-pic="${esc4(pic.id)}" alt="">` : ""}${of2.length > 1 ? `<i>${of2.length}</i>` : ""}</div>`;
    };
    if (zoom) past2.forEach((e, i) => {
      if (on(zoom.ev[i])) {
        this._dots.push({ key: e.key, t: e.on, x: zoom.ev[i] });
        mark(zoom.ev[i], [i]);
      }
    });
    else for (const g2 of groups) {
      const n = g2.of.length;
      g2.of.forEach((i, k) => this._dots.push({ key: past2[i].key, t: past2[i].on, dot: n > 1 ? g2.of.map((j) => past2[j].key) : null, x: g2.x + (n > 1 ? (k / (n - 1) - 0.5) * DOT : 0) }));
      mark(g2.x, g2.of);
    }
    m += small;
    for (const s of soon) if (on(at2(s.t))) m += `<div class="dot" style="left:${X(s.t)}"></div>`;
    if (!live && now <= end && on(at2(now))) m += `<div class="here" style="left:${X(now)}"></div>`;
    const names = [];
    if (live && said.tone !== "alarm" && this._drag === null) {
      const size = (t) => t.length * 6.4, first = nx.first;
      const list3 = [...(first ? soon.filter((s) => s.say === first.say) : []).slice(0, 1), ...soon.filter((s) => s.say !== first?.say && s.t > (soon.find((x2) => x2.say === first?.say)?.t ?? 0))].map((s) => ({ s, at: s.kind === "set" ? clockWord(s.t, tz, { ...o, ampm: false }) : `around ${clock(about2(s.t), tz, { ...o, ampm: false })}`, say: s.say.replace(/^the /, "") }));
      for (const { i, left } of fit(list3.map((l) => ({ x: share(l.s.t) * width, width: size(`${l.say} ${l.at}`) })), 0, width)) {
        const wide = size(`${list3[i].say} ${list3[i].at}`), right = left + wide >= width - 1;
        names.push(right ? [width - wide, width] : [left, left + wide]);
        m += `<div class="name${right || !left ? "" : " mid"}" style="${right ? "right:0" : left ? `left:${(left + wide / 2).toFixed(0)}px` : "left:0"}">${esc4(list3[i].say)} <s>${esc4(list3[i].at)}</s></div>`;
      }
    }
    this._set(root.querySelector(".marks"), m);
    this._swell(shown);
    const f = this._homed ? null : this._finger(width);
    const free = f === null ? null : this._clearOf(now, f, start, end, width), box = said.package?.since;
    const dot = live ? null : this._dots.find((d) => d.key === this._held), x = f === null ? dot ? dot.x : at2(T) : this._ride(f, width, [
      // (a dot stands clear of now: the ring goes where it is drawn)
      ...this._dots.filter((d) => free(d.t)).map((d) => ({ x: d.x, reach: NEAR3 })),
      ...[...soon.map((s) => s.t), ...box >= start ? [box] : []].map((t) => ({ x: at2(t), reach: NEAR3 })),
      { x: at2(now), reach: NEAR3 }
    ]);
    this._knob(x, width, f !== null || dot ? shown === null ? "lens small" : "lens" : live && !this._stale ? open.length ? "late" : "" : "away", f !== null ? "finger" : live ? "now" : dot ? `at ${dot.key}` : "past", zoom);
    this._ends(zoom);
    const hours = o.h12 ? ["6 am", "noon", "6 pm", "midnight"] : ["06:00", "12:00", "18:00", "00:00"];
    if (hourOf(start, tz) === 18) hours.push(...hours.splice(0, 2));
    const shut = this._ended && !this._ago && end - now < 60, px = (i) => i * 21600 * width / span2;
    const under = (t, i) => {
      const half = t.length * 3.3, a = i ? px(i) - half : 0;
      return names.some(([b, c]) => a < c + 8 && a + 2 * half > b - 8) || i > 0 && a + 2 * half > width - (shut ? 34 : 0);
    };
    this._set(root.querySelector(".hours"), zoom && zoom.k > 0.5 ? this._under([...this._fine(zoom, width - (shut && this._zoom.last ? 34 : 0), tz, o, () => o.h12 ? "midnight" : "00:00"), ...shut && this._zoom.last ? [{ x: width, text: "now" }] : []], width, 2 * zoom.k - 1) : hours.map((t, i) => under(t, i) ? "" : `<span class="${i ? "" : "first"}" style="left:${(px(i) / width * 100).toFixed(2)}%${zoom ? `;opacity:${(1 - 2 * zoom.k).toFixed(2)}` : ""}">${t}</span>`).join("") + (shut ? `<span class="last" style="right:0${zoom ? `;opacity:${(1 - 2 * zoom.k).toFixed(2)}` : ""}">now</span>` : ""));
    const held = live ? null : past2.find((e) => e.key === this._held);
    line.setAttribute("aria-valuetext", live && !this._stale ? `Now, ${clock(now, tz, o)}${past2.length ? `. ${past2.length} ${past2.length === 1 ? "thing" : "things"} happened earlier.` : ""}` : held ? caption(held, tz, o).join(", ") : clock(T, tz, o));
  }
  /**
   * The line while a finger rests on it (see _expand): the stretch from z.a to z.b fills it, and the rest has moved off
   * its ends. What would still stand too close to be told apart there gets a place of its own, moved as little as can be
   * (see spread). things: [{ key, t, x }] in order (x: where each is drawn on the whole line); amber: [[from, to]];
   * size: how far things stand apart (apart), from the line's own ends (lead, tail), and from now where now is on the
   * line (now, clear). -> null while the line is whole, else { k: how far it has got (0 to 1), at: the px of a moment,
   * ev: the px of each thing, am: [from, to] px of each stretch of amber, off: whether the line goes on at each end }.
   */
  _stretch(things, amber, { start, end, width, apart: apart3, lead, tail, now = null, clear = 0 }) {
    if (this._zoom.on && this._zoom.a < start - 1) this._zoom = toScale();
    const z = this._zoom, u = Math.min(1, Math.max(0, (performance.now() - z.at) / GROW)), k = z.on ? ease(u) : 1 - ease(u);
    if (z.on && k === 1 && z.b > end + 1) {
      const W = Math.min(z.b - z.a, end - start);
      z.from = this._map;
      z.moved = performance.now() - (calm() ? GROW : 0);
      z.b = end;
      z.a = end - W;
      z.last = true;
    }
    const m = z.from ? Math.min(1, (performance.now() - z.moved) / GROW) : 1, was2 = m < 1 ? z.from : null;
    if (!was2) z.from = null;
    z.k = k;
    this._map = null;
    if (u < 1 || was2) this._refresh(true);
    else if (!z.on && z.sync) {
      z.sync = false;
      setTimeout(() => {
        if (this._drag !== null && !this._zoom.on) {
          this._stop = null;
          this._at = null;
          this._scrubTo(this._x, performance.now());
        }
      }, 0);
    } else if (!this._trip && this._reeled && this._reeled.ended !== this._ended) this._refresh(true);
    if (!k) return null;
    if (z.last && z.on) z.b = end;
    const { a, b } = z, px = (t) => (t - start) / Math.max(1, end - start) * width, wide = (t) => (t - a) / (b - a) * width, clip = (t) => Math.min(end, Math.max(start, t));
    const pts = [
      ...things.map((e, i) => {
        const t = clip(e.t), j = amber.findIndex(([p, q]) => t >= p && t <= q);
        return { t, x: e.x, ev: i, ord: j < 0 ? 0 : 3 * j + 1 };
      }),
      ...amber.flatMap(([p, q], j) => [{ t: p, x: px(p), am: j, ord: 3 * j }, { t: q, x: px(q), am: j, ord: 3 * j + 2 }]),
      ...now === null ? [] : [{ t: now, x: px(now), now: true, ord: 3 * amber.length }]
    ].sort((p, q) => p.t - q.t || p.ord - q.ord);
    for (const p of pts) p.to = wide(p.t);
    const list3 = pts.filter((p) => p.t >= a && p.t <= b), is = (p) => p.ev !== void 0, within = (e, m2) => e.ord === 3 * m2.am + 1;
    const gap = (p, q) => !p ? a <= start && is(q) ? lead : 0 : !q ? b >= end && is(p) ? tail : 0 : is(p) && is(q) ? apart3 : p.now || q.now ? is(p) || is(q) ? clear : 0 : !is(p) && !is(q) ? p.am === q.am ? WIDE : 4 : (is(p) ? within(p, q) : within(q, p)) ? apart3 - 4 : apart3 / 2;
    if (list3.length) {
      const gaps = [];
      for (let i2 = 0; i2 <= list3.length; i2++) gaps.push(gap(list3[i2 - 1], list3[i2]));
      let last3 = list3.length - 1;
      while (last3 >= 0 && !is(list3[last3])) last3--;
      if (b >= end && last3 >= 0 && last3 < list3.length - 1) gaps[last3 + 1] = Math.max(gaps[last3 + 1], tail - gaps.slice(last3 + 2).reduce((p, q) => p + q, 0));
      const need = gaps.reduce((p, q) => p + q, 0), free = gaps[0] + gaps[gaps.length - 1];
      if (need > FILL * width && need > free) {
        const cut2 = Math.max(0, FILL * width - free) / (need - free);
        for (let i2 = 1; i2 < gaps.length - 1; i2++) gaps[i2] *= cut2;
      }
      const x = z.pin.x * (width / (z.pin.w || width));
      let i = z.pin.key !== void 0 ? list3.findIndex((p) => is(p) && things[p.ev].key === z.pin.key) : -1;
      if (i < 0 && z.pin.t !== void 0) {
        i = list3.findIndex((p2) => p2.t > z.pin.t);
        if (i < 0) i = list3.length;
        const g2 = gaps[i], p = list3[i - 1], q = list3[i], left = Math.max(0, x - (p ? p.to : 0)), right = Math.max(0, (q ? q.to : width) - x), of2 = left + right;
        list3.splice(i, 0, { t: clip(z.pin.t), x: px(clip(z.pin.t)), to: x });
        gaps.splice(i, 1, ...!p ? [0, Math.max(0, g2 - x)] : !q ? [Math.max(0, g2 - (width - x)), 0] : of2 ? [g2 * left / of2, g2 * right / of2] : [g2 / 2, g2 / 2]);
      }
      spread(list3.map((p) => p.to), gaps, width, i >= 0 ? { i, x, tight: TIGHT } : null).forEach((v, j) => {
        list3[j].to = v;
      });
    }
    const all = [{ t: start, x: 0, to: wide(start) }, ...pts.filter((p) => p.t < a), { t: a, x: px(a), to: 0 }, ...list3, { t: b, x: px(b), to: width }, ...pts.filter((p) => p.t > b), { t: end, x: width, to: wide(end) }];
    const ev = [], am = amber.map(() => [0, 0]), xs = [];
    for (const p of all) {
      const to = was2 ? place(was2.ts, was2.xs, p.t) + ease(m) * (p.to - place(was2.ts, was2.xs, p.t)) : p.to, v = p.x + k * (to - p.x);
      if (is(p)) ev[p.ev] = v;
      else if (p.am !== void 0) am[p.am][p.ord % 3 ? 1 : 0] = v;
      xs.push(Math.max(v, xs.length ? xs[xs.length - 1] : v));
    }
    this._map = { ts: all.map((p) => p.t), xs };
    const { ts } = this._map;
    return { k, at: (t) => place(ts, xs, t), ev, am, off: [a > start, b < end] };
  }
  /** The hours under a stretched line, as many as fit, each at its place: { x, text }. day: how midnight is called there. */
  _fine(zoom, width, tz, o, day) {
    const { a, b } = this._zoom, step = [300, 600, 900, 1800, 3600, 7200, 10800, 21600].find((v) => v / (b - a) * width >= 62) || 43200, out = [];
    for (let t = midnight(Math.floor(a), tz), n = 0; t <= b && n < 600; t += step, n++) {
      const x = zoom.at(t), l = local(t, tz);
      if (t < a || x < 18 || x > width - 18 || out.length && x - out[out.length - 1].x < 46) continue;
      out.push({ x, text: l.mi ? clock(t, tz, { ...o, ampm: false }) : l.h === 0 ? day(l) : !o.h12 ? clock(t, tz, o) : l.h === 12 ? "noon" : `${l.h % 12} ${l.h < 12 ? "am" : "pm"}` });
    }
    return out;
  }
  _under(list3, width, seen2) {
    return list3.map(({ x, text: text2 }) => `<span class="${x >= width ? "last" : ""}" style="${x >= width ? "right:0" : `left:${(x / width * 100).toFixed(2)}%`};opacity:${seen2.toFixed(2)}">${esc4(text2)}</span>`).join("");
  }
  /** Where the finger is on the line, px (null: none is). */
  _finger(width = this._box.width) {
    return this._drag === null ? null : Math.min(width, Math.max(0, this._x - this._box.left));
  }
  /** Where the knob is under a finger (see slide), always on the line. A line that moves back under it does not shake it: things draw it in again as the line comes to stand. */
  _ride(f, width, notches) {
    const z = this._zoom, x = slide(f, notches), pull = z.on ? 1 : Math.max(0, 1 - z.k * 8);
    return Math.min(width, Math.max(0, f + (x - f) * pull));
  }
  /** Which moments a finger at x may be drawn to: all, but from a stretch of amber only those in it (as _scrubTo reads it). */
  _clearOf(now, x, start, end, width) {
    const M = this._mapOf(start, end, width), there = moment(M.ts, M.xs, x), on = this._late(now).find(([a, b]) => there >= a && there <= b);
    return (t) => !on || t >= on[0] && t <= on[1];
  }
  /**
   * The knob stands at what is shown: at now, at a past moment, at the thing that was touched. Under a finger it goes
   * where the finger goes, all along the line, and clicks into place at each thing on its way (see slide); it is a ring
   * then, so what it stands on can be seen. who: what puts it there. When that changes (a finger comes down, or lets
   * go) it moves over, and does not jump. It is not drawn where the stretch does not reach.
   */
  _knob(x, width, how, who, zoom) {
    const knob = this.shadowRoot.querySelector(".knob"), was2 = this._knobWas, turn = was2 && was2.who !== who && was2.width === width && !!knob.animate && !calm(), seen2 = turn ? parseFloat(getComputedStyle(knob).translate) || 0 : 0, off = how === "gone" || zoom && (x < -1 || x > width + 1);
    knob.className = `knob${how ? ` ${how}` : ""}`;
    knob.style.left = `${(x / width * 100).toFixed(2)}%`;
    knob.style.opacity = off ? "0" : "";
    if (turn && !off && Math.abs(was2.x + seen2 - x) > 1) knob.animate([{ translate: `${(was2.x + seen2 - x).toFixed(1)}px` }, { translate: "0px" }], { duration: 200, easing: "cubic-bezier(.2,.7,.3,1)" });
    this._knobWas = off ? null : { x, who, width };
  }
  /** What is shown (key) grows to its size on the line, and shrinks back when it is let go: nothing there blinks under a finger. */
  _swell(key2) {
    const marks2 = this.shadowRoot.querySelector(".marks"), was2 = this._swelled, el = key2 === null ? null : marks2.querySelector(".ev.held"), left = el?.style.left;
    if ((was2?.key ?? null) === key2) {
      if (was2 && el) was2.left = left;
      return;
    }
    const size = (e) => getComputedStyle(e).scale, run2 = (e, from) => {
      if (e?.animate && from && !calm()) e.animate([{ scale: from }, { scale: size(e) === "none" ? "1" : size(e) }], { duration: 160, easing: "ease-out" });
    };
    this._swelled = key2 === null ? null : { key: key2, left, size: el ? size(el) : "" };
    if (was2 && was2.left === left) return;
    if (el) run2(el, "1");
    if (was2) run2([...marks2.children].find((e) => e.style.left === was2.left && e.classList.contains("ev")), was2.size);
  }
  /** What the stretch does to the line: its ends fade where it goes on. */
  _ends(zoom) {
    const marks2 = this.shadowRoot.querySelector(".marks"), fade = (on) => `${zoom && on ? (26 * zoom.k).toFixed(1) : 0}px`;
    marks2.className = zoom ? "marks wide" : "marks";
    marks2.style.setProperty("--from", fade(zoom?.off[0]));
    marks2.style.setProperty("--to", fade(zoom?.off[1]));
  }
  /** The trip: from when the last one left until now, and what happened on the way, as pictures in their place. */
  _tripLine(said, now, T, live, o) {
    const root = this.shadowRoot, w = this._world, line = root.querySelector(".line"), tr = this._trip, l = this._events, { start, end } = this._range(now);
    const width = this._box.width || 338, share = (t) => Math.min(1, Math.max(0, (t - start) / Math.max(1, end - start))), pc = (x2) => `${(Math.min(width + 60, Math.max(-60, x2)) / width * 100).toFixed(2)}%`;
    const open = live ? [...said.loose, ...said.alarm].filter((x2) => x2.since !== null) : [], amber = this._amber(now, open.length > 0, end);
    const room2 = width - 24, chosen = l.length ? this._chosen() : -1, ring = chosen >= 0 && l.length > 1 && live && (this._pick !== null || said.tone === "calm"), groups = gather(l.map((e2) => share(e2.t) * width), room2, PIC);
    const home = [];
    for (const g2 of groups) for (const i of g2.of) home[i] = g2.x;
    const zoom = this._stretch(l.map((e2, i) => ({ key: e2.key, t: e2.t, x: home[i] })), amber, { start, end, width, apart: APART, lead: PIC / 2, tail: PIC / 2 + 24 }), at2 = zoom ? zoom.at : (t) => share(t) * width;
    const seg = (x2, y, cls) => y > -20 && x2 < width + 20 ? `<div class="seg ${cls}" style="left:${pc(x2)};width:calc(${pc(y)} - ${pc(x2)})"></div>` : "";
    let m = `<div class="track"></div><div class="seg out" style="left:0;width:100%"></div>`;
    for (const e2 of l) if (e2.kind === "entry") m += seg(at2(e2.t), at2(e2.end), "guest");
    amber.forEach(([a, b], j) => {
      m += zoom ? seg(...zoom.am[j], "late") : `<div class="seg late" style="left:${pc(at2(a))};width:${((share(b) - share(a)) * 100).toFixed(2)}%"></div>`;
    });
    for (const e2 of l) if (e2.kind === "offline") m += seg(at2(e2.t), at2(e2.end), "gap");
    const seen2 = (i) => zoom.ev[i] > -PIC / 2 && zoom.ev[i] < width + PIC / 2;
    this._spots = zoom ? l.map((e2, i) => ({ key: e2.key, t: e2.t, x: zoom.ev[i] })).filter((_, i) => seen2(i)) : groups.flatMap((g2) => g2.of.map((i, k) => ({ key: l[i].key, t: l[i].t, dot: g2.of.length > 1 ? g2.of.map((j) => l[j].key) : null, x: g2.x + (g2.of.length > 1 ? (k / (g2.of.length - 1) - 0.5) * PIC : 0) })));
    const f = this._finger(width), free = f === null ? null : this._clearOf(now, f, start, end, width), held = this._pick !== null && chosen >= 0, spot = chosen < 0 ? 0 : zoom ? zoom.ev[chosen] : home[chosen];
    const reach = f === null ? null : this._reaches();
    const x = f !== null ? this._ride(f, width, [
      ...this._spots.filter((s) => free(s.t)).map((s) => ({ x: s.x, reach: reach.get(s.key) })),
      ...amber.map(([a, b]) => [at2(a), at2(b)]).filter(([a, b]) => b - a < PIC / 2 && b > 0 && a < width).map(([a, b]) => ({ x: (a + b) / 2, reach: (b - a) / 2 + NEAR3 })),
      ...!zoom || this._zoom.last ? [{ x: width, reach: PIC * 0.75 }] : []
    ]) : held ? spot : at2(T);
    const lens = f !== null || held;
    const seen_ = (e2) => e2.t <= (this._looked || 0) && !e2.going && !e2.cleared ? " seen" : "";
    const ev = (px, pic, sel, more, key2) => `<div class="ev${pic ? "" : " bare"}${more}${sel ? lens ? " sel held" : " sel" : ""}" style="left:${px.toFixed(1)}px" data-k="${esc4(key2)}">${pic ? `<img src="${esc4(pic.url)}" data-pic="${esc4(pic.id)}" alt="">` : ""}`;
    if (zoom) {
      const put = (i) => !!l[i].cleared;
      for (const i of l.map((_, j) => j).filter(seen2).sort((a, b) => put(b) - put(a) || a - b)) {
        const e2 = l[i], old = put(i), pic = old ? null : this._picOf(e2);
        m += `${ev(zoom.ev[i], pic, ring && i === chosen, (old ? " old" : !pic && e2.kind === "danger" ? " bad" : !pic && e2.kind === "offline" ? " hole" : "") + seen_(e2), e2.key)}</div>`;
      }
    } else for (const g2 of groups) {
      const news = g2.of.filter((i) => !l[i].cleared), old = !news.length, face = news.map((i) => this._picOf(l[i])).filter(Boolean), pic = face[face.length - 1] || null, n = g2.of.length, count = old ? 0 : news.length || n;
      m += `${ev(g2.x, pic, ring && g2.of.includes(chosen), (old ? " old" : !pic && g2.of.some((i) => l[i].kind === "danger") ? " bad" : !pic && g2.of.every((i) => l[i].kind === "offline") ? " hole" : "") + (news.length && news.every((i) => seen_(l[i])) ? " seen" : ""), l[g2.of[0]].key)}${count > 1 ? `<i>${count}</i>` : ""}</div>`;
    }
    if (live && this._pick === null && chosen >= 0 && said.tone === "calm" && this._drag === null && !this._stale) {
      const t = label(l[chosen], false, w.tz, { ...o, now })[0].split(" \xB7 ")[0], half = t.length * 3.3;
      m += `<div class="name mid at" style="left:${Math.min(width - half, Math.max(half, home[chosen])).toFixed(0)}px">${esc4(t)}</div>`;
    }
    this._set(root.querySelector(".marks"), m);
    this._swell(lens && ring ? l[chosen].key : null);
    this._knob(x, width, lens ? "lens" : live && !this._stale ? open.length ? "late" : "" : "away", f !== null ? "finger" : held ? `at ${this._pick}` : live ? "now" : "past", zoom);
    this._ends(zoom);
    const far = this._stale && tr.out ? { ...tr, out: false } : tr;
    this._set(root.querySelector(".hours"), zoom && zoom.k > 0.5 ? this._under([...this._fine(zoom, width - (this._zoom.last && far.out ? 34 : 0), w.tz, o, (d) => d.weekday.slice(0, 3)), ...this._zoom.last && far.out ? [{ x: width, text: "now" }] : []], width, 2 * zoom.k - 1) : ends(far, w.tz, { ...o, now }).map((t) => `<span class="${t.at === 0 ? "first" : t.at === 1 ? "last" : ""}" style="${t.at === 1 ? "right:0" : `left:${(t.at * 100).toFixed(1)}%`}${zoom ? `;opacity:${(1 - 2 * zoom.k).toFixed(2)}` : ""}">${esc4(t.text)}</span>`).join(""));
    const e = l[chosen];
    line.setAttribute("aria-valuetext", !live ? clock(T, w.tz, o) : e ? label(e, false, w.tz, { ...o, now }).join(", ") : `Now, ${clock(now, w.tz, o)}`);
  }
  /** What did not happen, and why (see didnt): asked when what was checked is opened, and anew while it stays open. A moment later it leads the list: it is what a finger came for, and a low screen shows the first lines only. */
  _unsaid(said, now, off) {
    const x = this._why ||= { at: 0, rows: [], busy: false, open: false }, w = this._world, open = this._view.open === "checked", fresh2 = open && !x.open;
    x.open = open;
    if (!open || off || said.tone === "alarm") return;
    if (fresh2 && now - x.at > 30) x.rows = [];
    if (!x.busy && now - x.at > 30) {
      x.busy = true;
      didnt(this._hass, w, { now, loose: said.loose, home: !said.away, guarded: said.guarded, h12: w.opts.h24 !== true }).catch(() => []).then((rows) => {
        x.busy = false;
        x.at = Date.now() / 1e3;
        if (rows.length || x.rows.length) {
          x.rows = rows;
          this._refresh();
        }
      });
    }
    said.didnt = x.rows.filter((r) => still(w, r, now, this._hass.states));
  }
  _missing(said) {
    return (said.didnt || []).map((d) => `<li class="${d.no ? "no" : ""}"><em>${d.no ? "!" : "\xB7"}</em><span>${this._bits([{ t: d.what, k: d.key, no: d.no }, `${d.text}${d.why ? `: ${d.why}` : ""}`], !this._stale)}</span></li>`).join("");
  }
  /** "All is well." unfolded: what was looked at, and what it showed. apart: what did not happen is put where the look wants it. */
  _checked(said, apart3 = false) {
    const live = !this._stale;
    let h = `<ul class="list">${apart3 ? "" : this._missing(said)}`;
    if (said.people && (!said.who || /^\d/.test(said.who))) h += `<li><em>\xB7</em><span>${esc4(said.people)}</span></li>`;
    for (const r of said.checked) {
      if (r.name === "Inside" || r.name === "Seen" || r.name === "In order" && !r.ok && !r.more?.length) continue;
      h += `<li class="${r.ok ? "" : "no"}"><em>${r.blind ? "?" : r.ok ? "\u2713" : "!"}</em><span>${this._bits(r.parts || [r.ok ? cap(r.text) : { t: cap(r.text), no: true }], live)}</span></li>`;
      for (const a of r.more || []) h += `<li><em>\xB7</em><span>${live ? `<button class="u" data-act="word" data-k="${esc4(a.key)}">${esc4(cap(a.text))}</button>` : esc4(cap(a.text))}</span></li>`;
    }
    if (said.later) h += `<li><em>\xB7</em><span>${this._bits(said.wait, live)}</span></li>`;
    for (const n of this._trip ? [...this._moved?.notes || [], ...this._own?.notes || []] : []) h += `<li><em>\u2248</em><span>${tied(esc4(n))}</span></li>`;
    if (this._doubt === "starting") h += `<li><em>?</em><span>Home Assistant is still starting.</span></li>`;
    if (!this._none && (!this._past || this._owed) && live) h += `<li><em>?</em><span>${this._loading || !this._failed ? "The home\u2019s history is still being read." : `The home\u2019s history could not be read. <button class="u" data-act="again">Read it again</button>`}</span></li>`;
    return `${h}</ul>`;
  }
  /** Every loose end, one row each. */
  _list(said) {
    return `<ul class="list">${said.loose.map((l) => `<li class="pick"><button class="row${this._view.sel === l.key ? " sel" : ""}" data-act="word" data-k="${esc4(l.key)}"><b>${esc4(bare4(l.name))}</b><span>${tied(esc4(l.reason))}</span></button></li>`).join("")}</ul>`;
  }
  /** Replace a part of the page only when it changed, and keep the keyboard's place. */
  _set(el, html) {
    if (el._html === html) return;
    const active = this.shadowRoot.activeElement, key2 = active && el.contains(active) ? [active.dataset.act, active.dataset.k] : null;
    el._html = html;
    if (!el.firstChild) el.innerHTML = html;
    else {
      (mold ||= document.createElement("template")).innerHTML = html;
      patch(el, mold.content);
    }
    if (key2) {
      for (const b of el.querySelectorAll("[data-act]")) if (b.dataset.act === key2[0] && b.dataset.k === key2[1]) {
        b.focus();
        break;
      }
    }
  }
  // ---- acting -----------------------------------------------------------------------------------------------------
  _click(e) {
    const b = e.composedPath().find((n) => n.dataset && n.dataset.act);
    if (!b || !this._world) return;
    const act = b.dataset.act, k = b.dataset.k || "", v = this._view, hass = this._hass, w = this._world, now = Date.now() / 1e3, said = this._said;
    if (this._scrub !== null && !["now", "do", "seen", "event", "open"].includes(act)) return;
    if (act === "now") {
      this._letGo(0);
      return;
    }
    if (this._stale && !["proof", "again"].includes(act)) return;
    if (act === "again") {
      this._fails = 0;
      this._read();
      return this._refresh();
    }
    if (!this._settled(performance.now()) && !["word", "proof", "open", "less", "more"].includes(act)) return;
    if (act === "seen" && performance.now() - this._goAt < SNAP) return;
    if (act === "seen" && said?.package) {
      this._boxed = Math.max(this._boxed || 0, Math.ceil(this._newest(said)));
      try {
        localStorage.setItem(BOXED, String(this._boxed));
      } catch (_) {
      }
    }
    if (act === "seen" && !this._trip) {
    } else if (act === "seen" && this._trip.out) {
      this._cleared = Math.max(this._cleared || 0, ...this._news.map((e2) => e2.old ? now : Math.max(e2.t, e2.end || 0)));
      this._pick = null;
      try {
        localStorage.setItem(CLEARED, String(this._cleared));
      } catch (_) {
      }
    } else if (act === "seen") {
      this._shut = this._trip?.to || 0;
      try {
        localStorage.setItem(SEEN3, String(this._shut));
      } catch (_) {
      }
    } else if (act === "event") {
      const e2 = this._scrub !== null ? this._marks.find((m) => m.key === (k || this._held)) : this._events.find((x) => x.key === k) || this._events[this._chosen()];
      if (e2) this._go(e2.path);
      return;
    } else if (act === "proof") {
      v.open = v.open ? null : "checked";
      v.sel = null;
      this._backSoon();
    } else if (act === "word") {
      if (k.startsWith("group:") && said?.loose.some((l) => `group:${l.group}` === k || k === "group:more")) {
        v.open = v.open === "list" ? null : "list";
        v.sel = null;
      } else {
        v.sel = v.sel === k ? null : k;
        if (v.open === "list" && !v.sel) v.open = null;
      }
      v.note = "";
      v.more = null;
      v.armed = null;
      this._backSoon();
    } else if (act === "open") return this._open(k);
    else if (act === "package") return this._open("package");
    else if (act === "do") return this._press(+k);
    else if (act === "less" || act === "more") return this._step(act === "more" ? 1 : -1);
    else if (act === "always" && performance.now() - this._goAt < SNAP) return;
    else if (act === "always") return this._teachIt(this._store.normal(hass, k, band(hourOf(now, w.tz)), now), `${v.more?.[3] || "It is"} always snoozed ${{ n: "at night", d: "by day", e: "in the evening" }[band(hourOf(now, w.tz))]}, while someone is home.`);
    else if (act === "silence" || act === "handled") {
      const keys = (said?.alarm || []).map((a) => a.key);
      if (!keys.length) return;
      return this._teachIt(this._store.write(hass, (r) => {
        for (const key2 of keys) r.hush[code(key2)] = { at: Math.floor(now), until: act === "silence" ? Math.round(now + 600) : 0 };
      }, now), "");
    } else if (act === "offer-skip") return this._teachIt(this._store.skip(hass, k, today(now, w.tz), now), "");
    this._refresh();
  }
  /** A wall tablet comes back to the home by itself. */
  _backSoon() {
    const v = this._view;
    clearTimeout(this._selT);
    this._selT = setTimeout(() => {
      v.sel = null;
      v.open = null;
      this._refresh();
    }, 6e4);
  }
  /** Told to the card: once it is kept, `said` is shown (with a further answer, if there is one). Not kept: that is said, and nothing changes. */
  _teachIt(p, said, more = null) {
    const v = this._view, sel = v.sel, done = () => {
      this._teachStamp = null;
      this._refresh();
    };
    v.sel = null;
    return Promise.resolve(p).then(() => {
      done();
      if (said) this._note(said, more);
    }, () => {
      v.sel = sel;
      done();
      this._note("That could not be saved.");
    });
  }
  _fire(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail }));
  }
  _open(k) {
    const path2 = k === "package" ? this._world.opts.package?.path : null;
    if (k === "package") return this._go(path2);
    if (isEntity(k) && this._hass.states[k]) this._fire("hass-more-info", { entityId: k });
  }
  _go(path2) {
    if (ours(path2)) {
      history.pushState(null, "", path2);
      window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true, detail: { replace: false } }));
    }
  }
  _note(text2, more = null) {
    const v = this._view;
    v.note = text2;
    v.more = more;
    clearTimeout(this._noteT);
    this._noteT = setTimeout(() => {
      v.note = "";
      v.more = null;
      this._refresh();
    }, more ? 15e3 : 8e3);
    this._refresh();
  }
  // (one that asks something stays longer)
  /** One call of a fix, as a service of Home Assistant. */
  _call(c) {
    const hass = this._hass, u = this._world.byKey.get(c.key), e = c.entity;
    if (c.how === "on") return c.scene ? hass.callService("scene", "turn_on", { entity_id: c.scene }) : hass.callService("light", "turn_on", { entity_id: c.lamps });
    if (c.how === "lock") return hass.callService("lock", "lock", { entity_id: e });
    if (c.how === "shut") return e.startsWith("valve.") ? hass.callService("valve", "close_valve", { entity_id: e }) : hass.callService("homeassistant", "turn_off", { entity_id: e });
    if (c.how === "close") return e.startsWith("valve.") ? hass.callService("valve", "close_valve", { entity_id: e }) : hass.callService("cover", "close_cover", { entity_id: e });
    if (c.how === "off" && u && (u.kind === "lights" || u.kind === "light")) {
      const on = u.ents.filter((x) => isOn(x, hass.states[x]?.state));
      return on.length ? hass.callService("light", "turn_off", { entity_id: on }) : Promise.resolve();
    }
    if (c.how === "off" && e.startsWith("climate.")) return (hass.states[e]?.attributes?.hvac_modes || []).includes("off") ? hass.callService("climate", "set_hvac_mode", { entity_id: e, hvac_mode: "off" }) : hass.callService("climate", "turn_off", { entity_id: e });
    if (c.how === "off") return hass.callService("media_player", "turn_off", { entity_id: e });
    if (c.how === "pause" && e.startsWith("vacuum.")) return hass.callService("vacuum", "pause", { entity_id: e });
    if (c.how === "pause") return hass.callService("media_player", "media_pause", { entity_id: e });
    if (c.how === "play") return hass.callService("media_player", "media_play", { entity_id: e });
    if (c.how === "stop") return hass.callService("media_player", "media_stop", { entity_id: e });
    if (c.how === "dock") return hass.callService("vacuum", "return_to_base", { entity_id: e });
    return Promise.reject(new Error("unknown"));
  }
  /**
   * A fix. Every call goes out at once (the lights are off while the lock still turns), and the button says what it is
   * doing until the home's own states show it done. A call that never answers holds nothing up: each has its patience,
   * counted from the tap and anew from its answer, and then the button is there again.
   */
  _run(calls) {
    const v = this._view, w = this._world, t = performance.now(), x = { calls: calls.map((c) => ({ ...c, until: t + patience([c]) * 1e3 })) };
    v.armed = null;
    v.note = "";
    v.more = null;
    v.waits.push(x);
    for (const c of x.calls) {
      const u = w.byKey.get(c.key);
      if (u && c.how !== "on") w.pressed(u, Date.now() / 1e3);
      Promise.resolve().then(() => this._call(c)).then(() => {
        c.until = performance.now() + patience([c]) * 1e3;
      }, () => {
        c.failed = true;
        if (c.how === "lock" && v.waits.includes(x) && this._hass.states[c.entity]?.attributes?.code_format) {
          c.code = true;
          this._fire("hass-more-info", { entityId: c.entity });
        }
      }).then(() => {
        this._checkWait();
        this._refresh();
      });
    }
    this._refresh();
  }
  /** Sent is not done. What is under way is said once: when the home's own states show it done, or when its patience is over. */
  _checkWait() {
    const v = this._view, w = this._world, t = performance.now();
    clearTimeout(this._waitT);
    if (!w || !v.waits.length) return;
    let next2 = Infinity;
    for (const x of v.waits.slice()) {
      const end = () => {
        v.waits = v.waits.filter((y) => y !== x);
        this._goAt = t;
      };
      if (x.move) {
        const m = (this._moves || []).find((o) => o.entity === x.move), ran = !!m && (x.done || m.runs.some((r) => r > x.last));
        if (m && !ran && !x.failed && t < x.until) {
          next2 = Math.min(next2, x.until);
          continue;
        }
        end();
        if (ran) this._toNow();
        if (m) this._note(ran ? `${cap(m.name)}: started.` : `${cap(m.name)} did not start.`);
        continue;
      }
      const left = x.calls.filter((c) => !c.failed && !did(c, w, this._hass.states)), wait = left.filter((c) => t < c.until);
      if (wait.length) {
        next2 = Math.min(next2, ...wait.map((c) => c.until));
        continue;
      }
      end();
      const bad = x.calls.filter((c) => c.failed || left.includes(c));
      this._note(!bad.length ? `${outcome(x.calls, true)}, ${clock(Date.now() / 1e3, w.tz, { h12: w.opts.h24 !== true, ampm: false })}.` : bad.length === 1 && bad[0].code ? `${bare4(bad[0].name)} asks for its code.` : `${outcome(bad, false)}.`);
    }
    if (next2 < Infinity) this._waitT = setTimeout(() => {
      this._checkWait();
      this._refresh();
    }, next2 - t + 50);
  }
  /** What a button is doing right now, as its word ("Locking…"). "": nothing it would send is under way. */
  _doing(k) {
    for (const x of this._view.waits) {
      if (x.move) {
        if (k.move === x.move) return "Starting\u2026";
        continue;
      }
      const mine3 = (k.calls || []).filter((c) => x.calls.some((o) => o.entity === c.entity && o.how === c.how && !o.failed && !did(o, this._world, this._hass.states)));
      if (mine3.length) return doing(mine3);
    }
    return "";
  }
  /** Has the screen held still long enough for a tap to mean what it now shows. */
  _settled(t) {
    return t - this._goAt >= SETTLE3;
  }
  _id(k) {
    return JSON.stringify([k.label, k.calls || k.move || k.act]);
  }
  /** One of the buttons. What locks, closes or starts something asks once more, and only for exactly what it showed. */
  _press(i) {
    const v = this._view, k = this._keys[i], t = performance.now(), now = Date.now() / 1e3, hass = this._hass, w = this._world;
    if (!k || hass.connected === false || this._stale || this._doing(k)) return;
    if (k.act === "package") return this._open("package");
    if (k.act === "flag") return this._teachIt(this._store.flag(hass, v.sel, now), "");
    if (k.act === "fine") {
      const night = isNight(now, w.tz), h = hourOf(now, w.tz), day = midnight(now, w.tz), key2 = v.sel;
      const until2 = night ? wall(h < 6 ? day : nextDay(day, w.tz), 6 * 3600, w.tz) : wall(day, 17 * 3600, w.tz);
      return this._teachIt(this._store.hush(hass, key2, now, until2), `${k.what} snoozed until ${wakes(night, w.opts.h24 !== true)}.`, k.always ? ["always", k.always, key2, k.what] : null);
    }
    if (k.ask) {
      const id = this._id(k);
      if (v.armed !== id) {
        v.armed = id;
        v.note = "";
        v.more = null;
        this._armedAt = t;
        clearTimeout(this._armT);
        this._armT = setTimeout(() => {
          v.armed = null;
          this._refresh();
        }, 6e3);
        if (this._scrub !== null) this._letGo();
        return this._refresh();
      }
      if (t - this._armedAt < CONFIRM) return;
    }
    return k.move ? this._move(k.move) : this._run(k.calls);
  }
  // The thermostat: each tap moves the number, and what it stands at a moment after the last tap is sent. The number
  // asked for is shown until the thermostat's own target moves.
  _temp(step) {
    const t = this._view.temp;
    return t && t.entity === step.entity && t.side === step.side && t.air === !!step.air && !(t.sent && step.value !== t.from) ? t.value : step.value;
  }
  /** The number as the thing itself has it now: a thermostat's target, a bed's degrees or its air. */
  _stepNow(t) {
    return this._world.byKey.get(t.entity)?.kind === "bed" ? bedStep(this._hass, t.entity, t.side) : stepper(this._hass, t.entity, t.side);
  }
  _step(by) {
    const v = this._view, s = this._one(this._said, Date.now() / 1e3)?.step;
    if (!s || this._hass.connected === false || this._stale) return;
    const value = Math.round(Math.min(s.max, Math.max(s.min, this._temp(s) + by * s.step)) * 100) / 100, was2 = v.temp && v.temp.entity === s.entity && v.temp.side === s.side && v.temp.air === !!s.air ? v.temp : null;
    clearTimeout(v.temp?.timer);
    v.temp = { entity: s.entity, side: s.side, air: !!s.air, value, asked: was2?.sent ? was2.value : was2?.asked, at: performance.now(), timer: setTimeout(() => this._sendTemp(), 900) };
    this._refresh();
  }
  _sendTemp() {
    const v = this._view, t = v.temp, hass = this._hass;
    if (!t || t.sent) return;
    clearTimeout(t.timer);
    t.sent = true;
    const what = this._world.byKey.get(t.entity)?.kind === "bed" ? "bed" : "thermostat", sign = t.air ? " %" : "\xB0";
    const s = this._stepNow(t), lost = () => {
      if (v.temp !== t) return;
      clearTimeout(t.timer);
      v.temp = null;
      this._note(`That did not reach the ${what}.`);
    };
    if (!s || s.side !== t.side || !!s.air !== t.air) return lost();
    if (s.value === t.value && (t.asked === void 0 || t.asked === t.value)) {
      v.temp = null;
      return this._refresh();
    }
    t.from = s.value;
    const to = t.side ? { target_temp_low: t.side === "low" ? t.value : s.low, target_temp_high: t.side === "high" ? t.value : s.high } : { temperature: t.value };
    const air = t.air && (hass.states[t.entity]?.attributes?.fan_modes || []).find((m) => parseInt(m, 10) === t.value);
    if (t.air && !air) return lost();
    Promise.resolve().then(() => t.air ? hass.callService("climate", "set_fan_mode", { entity_id: t.entity, fan_mode: air }) : hass.callService("climate", "set_temperature", { entity_id: t.entity, ...to })).catch(lost);
    t.timer = setTimeout(() => {
      if (v.temp !== t) return;
      const now = this._stepNow(t);
      v.temp = null;
      if (now && now.side === t.side && !!now.air === t.air && now.value === t.from && now.value !== t.value) this._note(`The ${what} stayed at ${now.value}${sign}.`);
      else this._refresh();
    }, Math.max(0, 12e3 - (performance.now() - t.at)));
  }
  /**
   * A move of the household, started from the card: only from the opened offer, never from the first tap. Started is
   * when its call answers, or when the thing's own state says it ran (noteRuns); a call that never answers holds nothing up.
   */
  _move(entity) {
    const v = this._view, hass = this._hass, m = (this._moves || []).find((x2) => x2.entity === entity);
    if (!m || hass.connected === false || this._stale || !hass.states[entity]) return;
    const d = entity.split(".")[0], press = d === "button" || d === "input_button", x = { move: entity, last: Math.max(0, ...m.runs), until: performance.now() + 12e3 };
    v.armed = null;
    v.note = "";
    v.more = null;
    v.waits.push(x);
    const play = d === "media_player" && hass.states[entity].state !== "off" && (+hass.states[entity].attributes?.supported_features || 0) & 16384;
    Promise.resolve().then(() => d === "script" || d === "scene" ? hass.callService(d, "turn_on", { entity_id: entity }) : press ? hass.callService(d, "press", { entity_id: entity }) : play ? hass.callService("media_player", "media_play", { entity_id: entity }) : hass.callService("homeassistant", "turn_on", { entity_id: entity })).then(() => {
      const now = Date.now() / 1e3, runs = (this._moves || []).find((o) => o.entity === entity)?.runs;
      x.done = true;
      if (runs && !runs.some((r) => Math.abs(r - now) < 5)) runs.push(now);
    }, () => {
      x.failed = true;
    }).then(() => {
      this._checkWait();
      this._refresh();
    });
    this._refresh();
  }
};
if (!customElements.get(TAG)) customElements.define(TAG, SimpleStatusCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG)) window.customCards.push({ type: TAG, name: "Simple Status", description: "The state of the home as one sentence, one button and one line for the day.", preview: false, documentationURL: "https://github.com/papptronix/ha-simple-status" });
console.info(`%c SIMPLE STATUS %c ${VERSION} `, "background:#1D1B18;color:#F2C14E;font-weight:700", "background:#F2C14E;color:#1D1B18");

// app/find.js
var TYPE = "custom:simple-status-card";
function cardIn(config) {
  const seen2 = /* @__PURE__ */ new Set();
  const walk = (o) => {
    if (!o || typeof o !== "object" || seen2.has(o)) return null;
    seen2.add(o);
    if (Array.isArray(o)) {
      for (const x of o) {
        const f = walk(x);
        if (f) return f;
      }
      return null;
    }
    if (o.type === TYPE) {
      const { type, grid_options, layout_options, view_layout, visibility, ...opts } = o;
      return opts;
    }
    for (const k in o) {
      const f = walk(o[k]);
      if (f) return f;
    }
    return null;
  };
  return walk(config);
}
async function options(link, want = "") {
  const one = String(want ?? "").trim().replace(/^\/+|\/+$/g, "");
  let paths = [one], unsure = false;
  if (!one) {
    paths = [null];
    try {
      paths.push(...(await link.ask({ type: "lovelace/dashboards/list" })).map((d) => d.url_path).filter(Boolean));
    } catch (_) {
      unsure = true;
    }
  }
  for (const url_path of paths) {
    let cfg;
    try {
      cfg = await link.ask({ type: "lovelace/config", url_path, force: false });
    } catch (e) {
      unsure ||= e?.code !== "config_not_found";
      continue;
    }
    const found = cardIn(cfg);
    if (found) return { options: found, where: url_path || "the first dashboard" };
  }
  return { options: {}, where: null, unsure };
}

// app/house.js
var READS = /* @__PURE__ */ new Set(["history/history_during_period", "logbook/get_events", "media_source/browse_media", "best_nest/captions"]);
var BATCH = 250;
var SETTLE4 = 1e3;
function entitiesOf(r) {
  const out = {}, cats = r?.entity_categories || {};
  for (const e of r?.entities || []) out[e.ei] = { entity_id: e.ei, device_id: e.di, area_id: e.ai, labels: e.lb || [], translation_key: e.tk, platform: e.pl, entity_category: e.ec !== void 0 ? cats[e.ec] : void 0, name: e.en, hidden: e.hb, has_entity_name: e.hn, display_precision: e.dp, icon: e.ic };
  return out;
}
var byKey = (list3, key2) => Object.fromEntries((list3 || []).map((x) => [x[key2], x]));
var House = class {
  /** changed(): something of the house is new (called at most every quarter of a second). */
  constructor(link, changed = () => {
  }) {
    this.link = link;
    this.changed = changed;
    this.states = {};
    this.entities = {};
    this.devices = {};
    this.areas = {};
    this.config = {};
    this._late = /* @__PURE__ */ new Map();
  }
  async read() {
    const l = this.link;
    await l.hear("state_changed", (e) => this._state(e.data));
    for (const [type, what] of [["entity_registry_updated", "entities"], ["device_registry_updated", "devices"], ["area_registry_updated", "areas"], ["core_config_updated", "config"], ["homeassistant_started", "config"]]) await l.hear(type, () => this._again(what));
    const [states] = await Promise.all([l.ask({ type: "get_states" }), this._load("entities"), this._load("devices"), this._load("areas"), this._load("config")]);
    const now = {};
    for (const s of states) now[s.entity_id] = s;
    for (const [id, s] of this._late) {
      if (s) now[id] = s;
      else delete now[id];
    }
    this._late.clear();
    this.states = now;
    this._read = true;
    this._started();
  }
  async _load(what) {
    const l = this.link;
    if (what === "entities") this.entities = entitiesOf(await l.ask({ type: "config/entity_registry/list_for_display" }));
    else if (what === "devices") this.devices = byKey(await l.ask({ type: "config/device_registry/list" }), "id");
    else if (what === "areas") this.areas = byKey(await l.ask({ type: "config/area_registry/list" }), "area_id");
    else this.config = await l.ask({ type: "get_config" });
  }
  /** A registry changes in bursts: read once it has been still for a second. */
  _again(what) {
    clearTimeout(this._t?.[what]);
    (this._t ||= {})[what] = setTimeout(() => {
      this._load(what).then(() => {
        if (what === "config") this._started();
        this.changed();
      }, () => {
      });
    }, SETTLE4);
  }
  /** A Home Assistant that is still starting says so in its settings: looked at again until it has finished. */
  _started() {
    clearTimeout(this._poll);
    if (this.link.open && this.config?.state && this.config.state !== "RUNNING") {
      this._poll = setTimeout(() => this._again("config"), 5e3);
      this._poll.unref?.();
    }
  }
  _state({ entity_id: id, new_state: s }) {
    if (!this._read) {
      this._late.set(id, s);
      return;
    }
    (this._next ||= /* @__PURE__ */ new Map()).set(id, s);
    if (!this._flush) this._flush = setTimeout(() => {
      this._flush = null;
      const now = { ...this.states };
      for (const [e, st] of this._next) {
        if (st) now[e] = st;
        else delete now[e];
      }
      this._next = null;
      this.states = now;
      this.changed();
    }, BATCH);
  }
  stop() {
    clearTimeout(this._flush);
    clearTimeout(this._poll);
    for (const t of Object.values(this._t || {})) clearTimeout(t);
  }
  /** What a card is given. connected: false once the line is gone (the states are then those last heard). */
  hass(connected = true) {
    const link = this.link, lang = this.config?.language || "en";
    return {
      states: this.states,
      entities: this.entities,
      devices: this.devices,
      areas: this.areas,
      config: this.config,
      connected,
      locale: this._locale = this._locale?.language === lang ? this._locale : { language: lang, time_format: "language" },
      themes: this._themes ||= { darkMode: false },
      callWS: (m) => m?.type === "auth/sign_path" ? Promise.resolve({ path: "" }) : READS.has(m?.type) ? link.ask(m, 6e4) : Promise.reject(new Error(`Simple Status only reads here (${m?.type})`)),
      callService: (d, s) => Promise.reject(new Error(`Simple Status only reads here (${d}.${s})`))
    };
  }
};

// app/link.js
var WAIT = 3e4;
var PING = 3e4;
var PONG = 1e4;
var Refused = class extends Error {
};
var Link = class {
  /** url: ws://…/api/websocket. Socket: the WebSocket to use (node's own). */
  constructor(url, token, { Socket = globalThis.WebSocket, wait = WAIT, ping = PING, pong = PONG } = {}) {
    this.url = url;
    this.token = token;
    this.Socket = Socket;
    this.wait = wait;
    this.ping = ping;
    this.pong = pong;
    this.id = 0;
    this.asked = /* @__PURE__ */ new Map();
    this.heard = /* @__PURE__ */ new Map();
    this.version = "";
    this.open = false;
    this.closed = new Promise((ok) => {
      this._gone = ok;
    });
  }
  /** Open and sign in. Rejects when the line cannot be had; with Refused when the token is not taken. */
  connect() {
    return new Promise((ok, no) => {
      let s;
      try {
        s = this.s = new this.Socket(this.url);
      } catch (e) {
        this._end();
        return no(e);
      }
      const fail = (e) => {
        no(e);
        this.close();
      };
      const timer = setTimeout(() => fail(new Error("Home Assistant did not answer")), this.wait);
      s.onmessage = (ev) => {
        let m;
        try {
          m = JSON.parse(typeof ev.data === "string" ? ev.data : String(ev.data));
        } catch (_) {
          return;
        }
        for (const x of Array.isArray(m) ? m : [m]) {
          if (x.type === "auth_required") s.send(JSON.stringify({ type: "auth", access_token: this.token }));
          else if (x.type === "auth_ok") {
            clearTimeout(timer);
            this.version = x.ha_version || "";
            this.open = true;
            this._beat();
            ok();
          } else if (x.type === "auth_invalid") {
            clearTimeout(timer);
            fail(new Refused(x.message || "The token was not accepted"));
          } else this._take(x);
        }
      };
      s.onerror = () => {
      };
      s.onclose = () => {
        clearTimeout(timer);
        this._end();
        no(new Error("The connection closed"));
      };
    });
  }
  _take(m) {
    if (m.type === "event") {
      this.heard.get(m.id)?.(m.event);
      return;
    }
    const q = this.asked.get(m.id);
    if (!q) return;
    this.asked.delete(m.id);
    clearTimeout(q.timer);
    if (m.type === "pong" || m.success) q.ok(m.result);
    else q.no(Object.assign(new Error(m.error?.message || "Home Assistant said no"), { code: m.error?.code }));
  }
  /** A line that is open but silent (a cable pulled, a host that froze) is found out by asking, and closed. */
  _beat() {
    clearInterval(this._pinger);
    this._pinger = setInterval(() => {
      this.ask({ type: "ping" }, this.pong).catch(() => this.close());
    }, this.ping);
    this._pinger.unref?.();
  }
  /** Ask, and get the answer. Rejects when Home Assistant says no, does not answer in time, or the line closes. */
  ask(msg, wait = this.wait) {
    return new Promise((ok, no) => {
      if (!this.open) return no(new Error("Not connected"));
      const id = ++this.id, timer = setTimeout(() => {
        this.asked.delete(id);
        no(new Error(`No answer to ${msg.type}`));
      }, wait);
      this.asked.set(id, { ok, no, timer });
      try {
        this.s.send(JSON.stringify({ ...msg, id }));
      } catch (e) {
        this.asked.delete(id);
        clearTimeout(timer);
        no(e);
      }
    });
  }
  /** Hear every event of this kind, until the line closes. */
  async hear(type, fn) {
    const id = this.id + 1;
    this.heard.set(id, fn);
    try {
      await this.ask({ type: "subscribe_events", event_type: type });
    } catch (e) {
      this.heard.delete(id);
      throw e;
    }
  }
  close() {
    try {
      this.s?.close();
    } catch (_) {
    }
    this._end();
  }
  _end() {
    if (this._ended) return;
    this._ended = true;
    this.open = false;
    clearInterval(this._pinger);
    for (const q of this.asked.values()) {
      clearTimeout(q.timer);
      q.no(new Error("The connection closed"));
    }
    this.asked.clear();
    this.heard.clear();
    this._gone();
  }
};

// app/main.js
import { mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
var ICON = { calm: "mdi:check-circle-outline", note: "mdi:alert-circle-outline", alarm: "mdi:alert" };
var NAME = "Simple Status now";
var AGAIN4 = [5, 10, 20, 40, 60];
var SETTLE5 = 2e3;
var short2 = (s, n = 255) => s.length > n ? `${s.slice(0, n - 1)}\u2026` : s;
function run({ url, api, token, sensor = "sensor.simple_status", dashboard = "", dir = null, dry = false, log = () => {
}, said = () => {
}, Socket = globalThis.WebSocket, fetch = globalThis.fetch, again = AGAIN4, settle = SETTLE5 } = {}) {
  const file = dir ? path.join(dir, "kept.json") : null;
  let had = {};
  if (file) try {
    had = JSON.parse(readFileSync(file, "utf8"));
  } catch (_) {
  }
  let writing = null, unsaved = null;
  const keep = () => {
    clearTimeout(writing);
    writing = null;
    if (!unsaved) return;
    const all = unsaved;
    unsaved = null;
    try {
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${file}.new`, JSON.stringify(all));
      renameSync(`${file}.new`, file);
    } catch (e) {
      log(`Could not keep ${file}: ${e.message}`);
    }
  };
  remember(had, (all) => {
    if (!file) return;
    unsaved = all;
    if (!writing) {
      writing = setTimeout(keep, 2e3);
      writing.unref?.();
    }
  });
  const card = new (customElements.get("simple-status-card"))();
  let stopped2 = false, link = null, house = null, last3 = null, sent = "", sending = false, owed = false, flight = null, retry = null, calm2 = null, opts = null, first, gaveUp, timer = null, looking = null;
  const ready = new Promise((ok) => {
    first = ok;
  }), refused = new Promise((ok) => {
    gaveUp = ok;
  });
  const bodyOf = (r) => JSON.stringify({ state: short2(r.state), attributes: { friendly_name: NAME, icon: ICON[r.tone] || ICON.calm, tone: r.tone, people: r.people, detail: r.detail, next: r.next } });
  const post = (body, wait = 15e3) => fetch(`${api}/states/${sensor}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(wait) }).then((r) => {
    if (!r.ok) throw new Error(`Home Assistant answered ${r.status}`);
  });
  async function write(force = false) {
    if (!last3 || stopped2) return;
    if (sending) {
      owed ||= force;
      return;
    }
    const body = bodyOf(last3);
    if (body === sent && !force) return;
    if (dry) {
      sent = body;
      return;
    }
    sending = true;
    clearTimeout(retry);
    let done = false;
    try {
      await (flight = post(body));
      sent = body;
      done = true;
    } catch (e) {
      log(`Could not write ${sensor}: ${e.message}`);
    }
    sending = false;
    flight = null;
    if (stopped2) return;
    if (!done) {
      if (link?.open) {
        retry = setTimeout(() => write(true), 5e3);
        retry.unref?.();
      }
      return;
    }
    const more = owed;
    owed = false;
    if (more || bodyOf(last3) !== sent) write(more);
  }
  card.addEventListener("simple-status-report", (e) => {
    last3 = e.detail;
    log(`${last3.state}${[last3.people, last3.detail, last3.next].filter(Boolean).map((x) => `  \xB7  ${x}`).join("")}`);
    said(last3);
    first(last3);
    clearTimeout(calm2);
    if (last3.tone === "alarm" || !settle) write();
    else {
      calm2 = setTimeout(write, settle);
      calm2.unref?.();
    }
  });
  async function follow() {
    const l = link;
    const found = await options(l, dashboard);
    if (l !== link || stopped2) return;
    if (!found.where && found.unsure) {
      clearTimeout(looking);
      looking = setTimeout(() => follow().catch(() => {
      }), 6e4);
      looking.unref?.();
      if (opts !== null) return;
    }
    const s = JSON.stringify(found.options);
    if (s === opts) return;
    log(found.where ? `Following the card on ${found.where}.` : dashboard ? `No Simple Status card on the dashboard \u201C${dashboard}\u201D: reading the house with the card\u2019s own defaults.` : "No Simple Status card on a dashboard yet: reading the house with the card\u2019s own defaults.");
    opts = s;
    card.setConfig({ ...found.options, look: "timeline" });
  }
  async function once() {
    link = new Link(url, token, { Socket });
    await link.connect();
    const l = link, h = house = new House(l, () => {
      if (l === link && !stopped2) card.hass = h.hass();
    });
    log(`Connected to Home Assistant${l.version ? ` ${l.version}` : ""}.`);
    await h.read();
    await follow();
    await l.hear("lovelace_updated", () => {
      clearTimeout(looking);
      looking = setTimeout(() => follow().catch(() => {
      }), 2e3);
    });
    if (!card.isConnected) {
      card.isConnected = true;
      card.connectedCallback();
    }
    card.hass = h.hass();
    if (last3) {
      sent = "";
      clearTimeout(calm2);
      if (last3.tone === "alarm" || !settle) write(true);
      else {
        calm2 = setTimeout(() => write(true), settle);
        calm2.unref?.();
      }
    }
    await l.closed;
    h.stop();
    if (!stopped2) {
      card.hass = h.hass(false);
      log("The connection to Home Assistant closed.");
    }
  }
  (async () => {
    for (let n = 0; !stopped2; ) {
      const began = Date.now();
      try {
        await once();
      } catch (e) {
        if (e instanceof Refused) {
          log(`Home Assistant does not accept the token (${e.message}). Stopping.`);
          stopped2 = true;
          gaveUp();
          break;
        }
        if (!stopped2) log(`Not connected: ${e.message}`);
        link?.close();
        house?.stop();
        if (house && !stopped2 && card.isConnected) try {
          card.hass = house.hass(false);
        } catch (_) {
        }
      }
      if (stopped2) break;
      n = Date.now() - began > 12e4 ? 0 : n + 1;
      await new Promise((ok) => {
        timer = setTimeout(ok, again[Math.min(n, again.length) - 1] * 1e3 || 1e3);
      });
    }
  })();
  return {
    ready,
    card,
    /** Resolves when Home Assistant refused the token and nothing more is tried. */
    refused,
    /** Stop. gone: also say that the sensor no longer speaks (a sentence nobody keeps true must not stand). */
    async stop(gone2 = true) {
      if (stopped2 && !link) return;
      stopped2 = true;
      clearTimeout(timer);
      clearTimeout(looking);
      clearTimeout(retry);
      clearTimeout(calm2);
      if (card.isConnected) {
        card.isConnected = false;
        card.disconnectedCallback();
      }
      if (flight) await flight.catch(() => {
      });
      if (gone2 && !dry && sent && link?.open) try {
        await post(JSON.stringify({ state: "unavailable", attributes: { friendly_name: NAME, icon: ICON.calm } }), 3e3);
      } catch (_) {
      }
      house?.stop();
      link?.close();
      link = null;
      keep();
    }
  };
}
async function cli() {
  const env = process.env, args = new Set(process.argv.slice(2)), sup = env.SUPERVISOR_TOKEN;
  const stamp = () => (/* @__PURE__ */ new Date()).toLocaleTimeString("en-GB", { hour12: false }), log = (m) => console.log(`${stamp()}  ${m}`);
  if (args.has("--version")) {
    console.log(VERSION);
    return;
  }
  let set = {};
  if (sup) try {
    set = JSON.parse(readFileSync("/data/options.json", "utf8"));
  } catch (_) {
  }
  const base = (env.HA_URL || "").replace(/\/+$/, "");
  if (!sup && !(base && env.HA_TOKEN)) {
    console.error("Simple Status: run as a Home Assistant app, or set HA_URL and HA_TOKEN.");
    process.exit(2);
  }
  log(`Simple Status ${VERSION}${args.has("--dry") ? " (dry: nothing is written)" : ""}`);
  const app = run({
    url: sup ? "ws://supervisor/core/websocket" : `${base.replace(/^http/, "ws")}/api/websocket`,
    api: sup ? "http://supervisor/core/api" : `${base}/api`,
    token: sup || env.HA_TOKEN,
    dashboard: set.dashboard || env.SIMPLE_STATUS_DASHBOARD || "",
    dir: sup ? "/data" : env.SIMPLE_STATUS_DIR || null,
    dry: args.has("--dry"),
    log
  });
  const end = async (code2) => {
    await app.stop();
    process.exit(code2);
  };
  app.refused.then(() => end(1));
  process.on("SIGTERM", () => end(0));
  process.on("SIGINT", () => end(0));
  process.on("uncaughtException", (e) => {
    console.error(e);
    end(1);
  });
  process.on("unhandledRejection", (e) => {
    log(`Unhandled: ${e?.message || e}`);
  });
  if (args.has("--once")) {
    await Promise.race([app.ready, new Promise((ok) => setTimeout(ok, 9e4))]);
    await new Promise((ok) => setTimeout(ok, 1500));
    await end(0);
  }
}
var mine2 = false;
try {
  mine2 = !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
} catch (_) {
}
if (mine2) cli();
export {
  VERSION,
  run
};
