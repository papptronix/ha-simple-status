// Simple Status 0.12.0 | MIT License | built from app/ and src/: do not edit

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
  const lines = people2.map((u) => w.line(u)), at2 = /* @__PURE__ */ new Set([from]);
  for (const l of lines) for (const [t] of l) if (t > from && t < to) at2.add(t);
  const out = [];
  for (const t of [...at2].sort((a, b) => a - b)) {
    const empty = people2.every((u) => w.through(u, t) === false), last2 = out[out.length - 1];
    if (last2 && last2.out === empty) continue;
    if (last2) last2.to = t;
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

// src/next.js
var DAY = 86400;
var EARLY = 4 * 3600;
var NEAR = 75 * 60;
var dayNo = (T, tz) => Math.round(midnight(T - EARLY, tz) / DAY);
var timeOfDay = (T, tz) => (secondOfDay(T, tz) - EARLY + DAY) % DAY + EARLY;
var apart = (a, b) => {
  const d = Math.abs(a - b) % DAY;
  return Math.min(d, DAY - d);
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
      if (t) for (const k of [-1, 0, 1]) times.push(t + k * DAY + (+s.offset || 0));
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
  const list2 = (rows || []).filter((r) => r && r.entity_id && Number.isFinite(r.when)).sort((a, b) => a.when - b.when);
  if (!list2.length) return [];
  const from = Number.isFinite(span2?.from) ? span2.from : list2[0].when, to = Number.isFinite(span2?.to) ? span2.to : midnight(list2[list2.length - 1].when - EARLY, tz) + EARLY + DAY + 7200;
  const today2 = dayNo(to, tz);
  for (const r of list2) if (r.message === "started" && r.context_id && !first.has(r.context_id)) first.set(r.context_id, r);
  const add = (m, e, t) => {
    if (!m.has(e)) m.set(e, []);
    m.get(e).push(t);
  };
  const later = /* @__PURE__ */ new Map(), slip = /* @__PURE__ */ new Set();
  for (let i = list2.length - 1; i >= 0; i--) {
    const r = list2[i], d = r.entity_id.split(".")[0], n = later.get(r.entity_id);
    if (!STARTED.has(d) && begun(d, r.state) && n && !begun(d, n.state) && n.state !== "unavailable" && n.state !== "unknown" && n.when - r.when < 60) slip.add(r);
    later.set(r.entity_id, r);
  }
  for (const r of list2) {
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
    const near = (s, c) => s + DAY * Math.round((c - s) / DAY), occasion = (s, day, c) => day - Math.round((c - s) / DAY);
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
    best.at = ((best.at - EARLY) % DAY + DAY) % DAY + EARLY;
    const could = /* @__PURE__ */ new Set();
    for (let base = midnight(from - EARLY, tz), i = 0; i < 400 && Math.round(base / DAY) < today2; base = nextDay(base, tz), i++) if (wall(base, best.at, tz) >= from) could.add(Math.round(base / DAY));
    const days = new Set(tod.filter(([s]) => apart(s, best.c) <= NEAR).map(([s, day]) => occasion(s, day, best.at)).filter((o) => could.has(o))).size, of = could.size;
    if (days < 3 || days < 0.3 * of || best.inside < 0.6 * tod.length) continue;
    const given = names[entity], name = (typeof given === "string" ? given : given?.say) || nameOf(entity) || rowName(list2, entity);
    out.push({ entity, name: String(name), does: typeof given === "object" && given?.does || "", at: best.at, days, of, runs: runs.get(entity) || [], by: who.get(entity) || {}, hands: every.length });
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
var about = (t) => Math.round(t / 300) * 300;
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
  return { soon, offer, first: s ? { say: s.say, at: s.kind === "set" ? when(s.t, T, w.tz, h12) : `around ${when(about(s.t), T, w.tz, h12)}`, entity: s.entity } : null };
}

// src/usual.js
var DAY2 = 86400;
function daysLike(w, u, T, n = 10, over = null) {
  let days = 0, on = 0, near = false;
  const marks2 = [], sec = secondOfDay(T, w.tz), read = over || ((a, b) => w.overlap(u, a, b));
  const shifts = (to) => (sec - secondOfDay(to, w.tz)) % DAY2 !== 0;
  const look2 = (mid, at2) => {
    const o = read(mid - 1800, mid + 1800);
    let known2 = o.known, lit = o.on;
    if (at2 !== void 0 && Math.abs(at2 - mid) > 60) {
      const o2 = read(at2 - 1800, at2 + 1800);
      known2 = Math.max(known2, o2.known);
      lit = Math.max(lit, o2.on);
    }
    if (known2 < 1800) return null;
    days++;
    const was = lit >= 600;
    if (was) on++;
    return was;
  };
  const back = [];
  if (shifts(T - n * DAY2)) for (let k = 1, day = midnight(T, w.tz); k <= n; k++) {
    day = dayBefore(day, w.tz);
    back[k] = wall(day, sec, w.tz);
  }
  for (let k = n; k >= 1; k--) marks2.push(look2(T - k * DAY2, back[k]));
  if (!over && days < ENOUGH) {
    const lit = w.active(u, T).on === true;
    for (let k = 1, day = midnight(T, w.tz); days < n && T + k * DAY2 + 1800 <= w.now; k++) {
      const mid = T + k * DAY2, moved = shifts(mid);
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
  for (let i = 0; i + 1 < l.length; i++) if (l[i][1] === true && l[i][0] > w.start && l[i + 1][0] < w.now - DAY2) runs.push(l[i + 1][0] - l[i][0]);
  runs.sort((a, b) => a - b);
  u._run = runs.length >= 5 && w.now - from >= (ENOUGH - 0.1) * DAY2 ? runs[Math.floor(runs.length * 0.9)] : null;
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
  const stands = (e) => !(members(e) || []).some((x) => x !== e && ok(x));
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
    if (d !== "light" && !stands(e)) continue;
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
  let list2 = out.filter((u) => !(u.kind === "lock" && u.key.startsWith("binary_sensor.") && entities[u.key]?.device_id && lockDevices.has(entities[u.key].device_id)));
  const moved = new Set(list2.filter((u) => u.key.startsWith("binary_sensor.") && u.act).map((u) => u.act));
  list2 = list2.filter((u) => !moved.has(u.key));
  for (const [a, ents] of rooms) list2.push({ key: `lights:${a}`, kind: "lights", name: areas[a].name, area: a, ents, quiet: ents.every(quiet2) });
  for (const u of list2) if (SWITCHED.has(u.kind)) {
    const own = new Set(u.ents), devs = new Set(u.ents.map((e) => entities[e]?.device_id).filter(Boolean));
    u.about = ids.filter((e) => ABOUT.has(e.split(".")[0]) && (own.has(e) || (members(e) || []).some((x) => own.has(x)) || u.area && areaOf(e) === u.area || devs.has(entities[e]?.device_id)));
  }
  const motion = /* @__PURE__ */ new Map();
  const see = (a, e) => {
    if (!motion.has(a)) motion.set(a, /* @__PURE__ */ new Set());
    motion.get(a).add(e);
  };
  for (const e of ids) if (e.startsWith("binary_sensor.") && SEEN.has(cls(e)) && ok(e) && stands(e)) {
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
  for (const u of list2) u.place = areaName(u.area) ? the(areaName(u.area)) : "";
  const label2 = (u, short2) => {
    let n = norm(u.name);
    if (u.kind === "lock" || u.kind === "door" || u.kind === "lid") {
      const thing = u.cls === "window" ? "window" : u.cls === "gate" ? "gate" : "door";
      if (u.kind === "lock" && !has(n, "doors?|gates?|windows?") && has(n, "lock|deadbolt")) n = strip(n, "sensor|contact") || "lock";
      else {
        n = strip(n, "lock|sensor|contact|opening").replace(words("door(?: door)+"), "$1door");
        if (!has(n, "doors?|gates?|windows?")) n = n ? `${n} ${thing}` : thing;
      }
      const a = areaName(u.area);
      if (short2 && a && n.startsWith(a + " ") && !/^(door|gate|window|lock|deadbolt)s?$/.test(n.slice(a.length + 1))) n = n.slice(a.length + 1);
      return the(n);
    }
    if (u.kind === "bed") {
      const mates = list2.filter((x) => x.kind === "bed");
      if (u.person && mates.filter((x) => x.person === u.person).length === 1) return `${name(u.person).trim().split(/\s+/)[0]}\u2019s bed`;
      return mates.length === 1 ? "the bed" : the(n);
    }
    if (u.kind === "lights") return the(`${n} lights`);
    if (u.kind === "light") return the(n + (has(n, "light|lamp|lights") ? "" : " light"));
    if (u.kind === "bad") {
      let r = strip(n, KIND);
      for (let was = null; was !== r; ) {
        was = r;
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
    for (const u of list2) {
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
  for (const u of list2) u.label = label2(u, true);
  for (const u of list2.slice()) {
    if (u.kind !== "lock" && u.kind !== "door") continue;
    const o = list2.find((x) => x !== u && x.kind === u.kind && x.label === u.label && (!!dev(x) && dev(x) === dev(u) || !!x.area && x.area === u.area));
    if (!o || !list2.includes(u)) continue;
    const [keep, drop] = !u.act && o.act ? [o, u] : [u, o];
    keep.ents = [...keep.ents, ...drop.ents];
    keep.quiet = keep.quiet && drop.quiet;
    list2.splice(list2.indexOf(drop), 1);
  }
  let twin = twins();
  for (const u of list2.filter(twin)) u.label = label2(u, false);
  twin = twins();
  for (const u of list2.filter(twin)) {
    const a = areaName(u.area), n = u.label.replace(/^the /, "");
    if (a && u.label !== u.place && u.label.startsWith("the ") && !(" " + n + " ").includes(` ${a} `)) u.label = the(`${a} ${n}`);
  }
  const locked = new Set(list2.filter((u) => u.kind === "lock").map((u) => u.label));
  for (const u of list2) if (u.kind === "door") u.plain = !u.act && u.ents.every((e) => e.startsWith("binary_sensor.")) && u.cls !== "garage_door" && !GATE.test(norm(u.name)) && !locked.has(u.label);
  return { units: list2, motion, inside: inside2, indoors, areaOf, quiet: quiet2, cls, excluded };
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
    const last2 = rows[rows.length - 1], had = this._stamp.get(e);
    const anew = unseen && !!last2 && last2[1] === state && known(state) && Number.isFinite(t) && Number.isFinite(had) && t > had + 1;
    if (Number.isFinite(t) && !(t <= had)) this._stamp.set(e, t);
    if (last2 && last2[1] === state && !anew) return false;
    if (!Number.isFinite(t) || Number.isFinite(arrived) && t > arrived) t = Number.isFinite(arrived) ? arrived : this.now;
    if (anew) {
      const gap = Math.max(last2[0] + 1e-3, Math.min(this.now, t - 1e-3));
      rows.push([gap, null, true]);
      if (t <= gap) t = gap + 1e-3;
    } else if (last2 && t <= last2[0]) t = last2[0] + 1e-3;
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
        const v2 = any ? true : some ? false : null, last2 = out[out.length - 1], cut22 = v2 === null && cuts.size > 0;
        if (!last2 || last2[1] !== v2) out.push(cut22 ? [t, v2, true] : [t, v2]);
        else if (cut22) last2[2] = true;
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
    const was = this.last(u, T);
    return !!was?.on && T - was.silent < GRACE && !u.ents.some((e) => this._pressed.get(e) >= was.silent - LETGO);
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
    const was = this.now;
    this.now = now;
    for (const [e, rows] of this.raw) {
      const last2 = rows[rows.length - 1];
      if (last2 && (!known(last2[1]) || last2[0] > was)) {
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
      const was = w.last(u, T);
      if (was?.on) {
        held = was.silent;
        a = was;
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
    const lasted = Math.max(0, T - a.since), d = () => fact.usual ??= daysLike(w, u, T);
    const fact = { u, since: a.since, lasted, atLeast: a.atLeast, open: a.open, ...held === void 0 ? {} : { held } };
    const stays = (minLast) => {
      if (rare(d())) return lasted >= minLast;
      return uncommon(d()) && everRare(w, u, a.since + minLast, T);
    };
    const begun2 = keeps && w.resumed(u, a.since) || a.since, gone = away2 && T - Math.max(begun2, sinceAway ?? begun2) >= 300;
    const empty = (minLast) => gone && d().days < ENOUGH && T - Math.max(a.since, sinceAway ?? a.since) >= minLast;
    const run2 = usualRun(w, u), long = run2 !== null && lasted > Math.max(2 * run2, 900);
    const add = (tier, group, more) => {
      Object.assign(fact, { tier, group }, more);
      if (u.area && guarded.has(u.area)) {
        fact.fix = null;
        fact.guarded = true;
      }
      if (tier === "loose" && hushed(u, a, fact.why)) {
        aside.push({ ...fact, aside: "hush", until: teach.hush[u.key].until });
        fact.tier = "going";
        fact.why = "";
      } else if (tier === "loose" && fact.why !== "away" && normal(u)) {
        aside.push({ ...fact, aside: "normal" });
        fact.tier = "going";
        fact.why = "";
      }
      out.push(fact);
    };
    if (k === "bad") {
      if (ALARM.has(u.cls)) {
        const water = u.cls === "moisture", more = { tier: "alarm", group: u.cls, fix: water ? can.water() : null, shut: water && ["closed", "off"].includes(w.states[opts.water_valve]?.state) };
        if (hushed(u, a)) aside.push({ ...fact, ...more, aside: "hush", until: teach.hush[u.key].until });
        else out.push({ ...fact, ...more });
      } else if (live) out.push({ ...fact, tier: "small", group: "look" });
    } else if (k === "lid") {
      if (long) add("loose", "open", { why: "long", fix: null, run: run2 });
    } else if (k === "lock" || k === "door") {
      if (k === "door" && lasted < 300 && !away2) {
        passing.add(u.key);
        continue;
      }
      const wont = !!u.plain && (gone ? a.since <= sinceAway + 300 && mostly(emptyLike(w, u, T, sinceAway), 3) : night && mostly(d()));
      const why = gone && !wont ? "away" : away2 && T - begun2 < 300 ? "" : night && !wont ? "night" : stays(1800) ? "rare" : long ? "long" : "";
      const raw = k === "lock" && u.key.startsWith("lock.") ? w.stateAt(u.key, held === void 0 ? T : held - 1e-3)[0] : null;
      const how = raw === "jammed" ? "jammed" : ["locking", "unlocking", "opening"].includes(raw) ? "not locked" : "";
      add(why ? "loose" : "going", k === "lock" ? "unlocked" : "open", { why, fix: held !== void 0 ? null : k === "lock" ? can.lock(u) : can.door(u), run: run2, ...how ? { how } : {}, ...wont && !why ? { wont } : {} });
    } else if (k === "lights" || k === "light") {
      const seen2 = u.area ? w.sinceSeen(u.area, T) : null, inUse = seen2 !== null && seen2 < 1200 && lasted < 7200 || u.area && tvRooms.has(u.area);
      const why = inUse ? "" : stays(seen2 === null ? 1800 : 900) ? "rare" : long && lasted >= 1800 ? "long" : empty(1800) ? "away" : "";
      if (why) add("loose", "lit", { why, fix: ["off", u.key], run: run2, seen: seen2 });
      else lit.push(u);
    } else if (k === "tv" || k === "speaker") {
      if (k === "speaker" && tvRooms.has(u.area)) continue;
      const seen2 = u.area ? w.sinceSeen(u.area, T) : null;
      const house = k === "tv" || u.area || u.cls;
      const odd = house && ((gone || night && (seen2 === null || seen2 >= 1800)) && stays(900) || empty(900));
      add(odd ? "loose" : "going", k, { why: odd ? gone ? "away" : "night" : "", fix: can[k](u), seen: seen2 });
    } else if (k === "climate") {
      const r = w.climateAt(u, T), gap = r && known(r.target) && known(r.current) ? r.target - r.current : NaN, least = w.celsius ? 0.5 : 1;
      if (r && (r.action === "heating" && gap >= least || r.action === "cooling" && gap <= -least)) out.push({ ...fact, tier: "going", group: r.action, target: Math.round(r.target * 10) / 10, current: w.deg(r.current) });
    } else if (k === "bed") {
      const off = (w.states[u.key]?.attributes?.hvac_modes || []).includes("off") || feat(u.key) & 128;
      out.push({ ...fact, tier: "going", group: "bed", why: "", fix: off ? ["off", u.key] : null, ...w.bedAt(u, T) });
    } else if (k === "vacuum") {
      const back = w.stateAt(u.key, T)[0] === "returning";
      add("going", back ? "returning" : "cleaning", { why: "", fix: back ? null : can.vacuum(u) });
    } else if (k === "valve") {
      if (run2 === null && lasted > 6 * 3600) continue;
      add(long ? "loose" : "going", "running", { why: long ? "long" : "", fix: can.valve(u), run: run2 });
    }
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
var ORDER = ["cold", "unlocked", "open", "running", "lit", "bed", "tv", "speaker", "heating", "cooling", "cleaning", "returning"];
var BED2 = { heat: "warming", cool: "cooling", dry: "drying", fan_only: "airing" };
var STATE = { unlocked: ["unlocked", "locked"], open: ["open", "closed"], lit: ["on", "off"], tv: ["on", "off"], speaker: ["playing", "off"], running: ["running", "off"] };
var VERB = { lock: "Lock", close: "Close", off: "Turn off", pause: "Pause", stop: "Stop", dock: "Send home" };
var SHORT = { unlocked: "lock up", open: "close up", lit: "lights off", tv: "TV off", speaker: "music off", running: "water off" };
var DANGER = { moisture: "Water", smoke: "Smoke", gas: "Gas", carbon_monoxide: "Carbon monoxide" };
var RANK = { carbon_monoxide: 0, smoke: 1, gas: 2, moisture: 3 };
var worst = (a, b) => (RANK[a.group] ?? 4) - (RANK[b.group] ?? 4) || (a.since || 0) - (b.since || 0);
var heads = (list2) => list2.filter((f, i) => list2.findIndex((g2) => g2.group === f.group) === i).slice(0, 2);
var cap = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);
var text = (parts) => parts.map((p) => typeof p === "string" ? p : p.t).join("");
function capParts(parts) {
  const out = parts.slice();
  if (!out.length) return out;
  out[0] = typeof out[0] === "string" ? cap(out[0]) : { ...out[0], t: cap(out[0].t) };
  return out;
}
function and(list2, last2 = " and ") {
  const out = [];
  list2.forEach((p, i) => {
    if (i) out.push(i === list2.length - 1 ? last2 : ", ");
    out.push(...p);
  });
  return out;
}
var joined = (list2, by) => list2.flatMap((p, i) => i ? [by, ...p] : p);
var words2 = (list2) => list2.length < 2 ? list2.join("") : list2.slice(0, -1).join(", ") + " and " + list2[list2.length - 1];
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
function last(fs, m) {
  const f = fs[0], state = f.how || f.group, lock = f.how === "jammed" && !/(?:lock|deadbolt)$/.test(f.u.label || "") ? " lock" : "";
  if (fs.length === 1) return [...named(f.u, m), `${lock} was ${state} when it stopped answering ${f.when}`];
  return [...and(fs.map((x) => named(x.u, m))), ` were ${state} when they stopped answering`];
}
function lasting(fs) {
  if (fs.length > 2 || !fs.every((f) => f.lasted >= 60 && f.held === void 0 && f.group !== "cold")) return "";
  const t = fs.map((f) => `${f.atLeast ? "more than " : ""}${span(f.lasted)}`);
  return `${t[1] && t[0] === t[1] ? "Both for" : "For"} ${[...new Set(t)].join(" and ")}.`;
}
function clause(w, group, fs, m) {
  const n = fs.length, be = n === 1 ? "is" : "are", still = m && fs.some((f) => f.lasted >= 1800) ? " still" : "";
  const X = (t, f) => ({ t, k: f ? f.u.key : `group:${group}`, m });
  const places = [...new Set(fs.map((f) => f.u.place).filter(Boolean))];
  if (group === "unlocked" || group === "open") {
    if (group === "unlocked" && n === 1 && fs[0].how === "jammed") return [...named(fs[0].u, m), `${/(?:lock|deadbolt)$/.test(fs[0].u.label || "") ? "" : " lock"} is${still} jammed`];
    const state = group === "open" ? "open" : fs.some((f) => f.how) ? "not locked" : "unlocked";
    if (n > 3) {
      const kind = (f) => f.u.cls === "window" ? "window" : f.u.cls === "gate" ? "gate" : "door", count = (k, one) => k === 1 ? `a ${one}` : `${k} ${one}s`;
      const tally = ["door", "window", "gate"].map((one) => [one, fs.filter((f) => kind(f) === one).length]).filter(([, k]) => k).sort((a, b) => b[1] - a[1]);
      return [X(tally.length === 1 ? `${n} ${tally[0][0]}s` : words2(tally.map(([one, k]) => count(k, one)))), ` are${still} ${state}`];
    }
    const usual2 = !m && fs.every((f) => f.asUsual) ? ", as usual at this hour" : "";
    return [...and(fs.map((f) => named(f.u, m))), ` ${be}${still} ${state}${usual2}`];
  }
  if (group === "lit") {
    if (n > 2) {
      const where = fs.every((f) => f.u.kind === "lights") ? `${n} rooms` : `${n} places`;
      const why = fs.every((f) => f.why === "rare") ? " where they usually are not" : fs.every((f) => f.why === "long") ? " longer than usual" : "";
      return [X("lights"), ` are${why ? "" : still} on in ${where}${why}`];
    }
    return [...and(fs.map((f) => named(f.u, m))), ` ${n === 1 && fs[0].u.kind === "light" && !several(fs[0].u) ? "is" : "are"}${still} on`];
  }
  if (group === "cold") return [`it\u2019s only `, X(`${fs[0].current}\xB0`, fs[0]), ` ${w.units.filter((u) => u.kind === "climate").length > 1 && fs[0].u.place ? `in ${fs[0].u.place}` : "inside"}`];
  if (group === "bed") {
    if (n > 2) return [X(`${n} beds`), " are on"];
    const l = fs.slice().sort((a2, b2) => w.mine(b2.u) - w.mine(a2.u)), own = (f) => w.mine(f.u) ? "your bed" : f.u.label || f.u.name;
    const is = (f) => f.target !== null ? " at " : " ", word = (f) => X(f.target !== null ? `${w.deg(f.target)}\xB0` : BED2[f.mode] || "on", f);
    const [a, b] = l, more = !b ? [] : /’s bed$/.test(own(b)) ? [`, ${own(b).slice(0, -4)}${b.target !== null ? "" : " is"}${is(b)}`, word(b)] : [` and ${own(b)} is${is(b)}`, word(b)];
    return [`${own(a)} is${is(a)}`, word(a), ...more];
  }
  if (group === "tv") {
    if (n === 1) return fs[0].u.place ? ["the ", X("TV", fs[0]), ` is${still} on in ${fs[0].u.place}`] : [X(fs[0].u.name, fs[0]), ` is${still} on`];
    return places.length === n ? [X("TVs"), ` are on in ${words2(places)}`] : [X(`${n} TVs`), " are on"];
  }
  if (group === "speaker") {
    const rooms = new Set(fs.map((f) => f.u.area || f.u.key)).size;
    if (places.length === rooms && rooms <= 2) return [X("music", n === 1 ? fs[0] : null), ` is${still} playing in ${words2(places)}`];
    if (n === 1) return [X(fs[0].u.name, fs[0]), ` is${still} playing`];
    return [X("music"), ` is playing in ${rooms} rooms`];
  }
  if (group === "heating" || group === "cooling") {
    const verb = group === "heating" ? "warming" : "cooling", all = w.units.filter((u) => u.kind === "climate" && !u.quiet).length;
    if (all === 1 || !places.length) return ["the house is ", { ...X(`${verb} to ${fs[0].target}\xB0`, fs[0]), p: fs[0].progress }];
    return [X(`the ${group}`, n === 1 ? fs[0] : null), ` is on in ${words2(places)}`];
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
  if (group === "running") return [...and(fs.slice(0, 2).map((f) => [X(f.u.name, f)])), ` ${be}${still} running`];
  return [];
}
function clauses(w, fs, m) {
  const by = /* @__PURE__ */ new Map(), sort = (f) => f.held === void 0 ? f.group : `was ${f.how || f.group}`;
  for (const f of fs.slice().sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || (a.since || 0) - (b.since || 0))) {
    if (!by.has(sort(f))) by.set(sort(f), []);
    by.get(sort(f)).push(f);
  }
  return [...by.values()].map((l) => ({ group: l[0].group, facts: l, parts: l[0].held === void 0 ? clause(w, l[0].group, l, m) : last(l, m) })).filter((c) => c.parts.length);
}
var chill = (f) => `set to ${f.target}\xB0${f.lasted >= 60 ? `, and under ${f.least}\xB0 for ${f.atLeast ? "more than " : ""}${span(f.lasted)}` : ""}`;
var outOf = (d) => d.near ? `${d.days}` : `the last ${d.days}`;
function reason(w, T, f, many, inside2) {
  const st = STATE[f.group] || ["on", "off"], h = local(T, w.tz).h, nights = h >= 18 || h < 6 ? "nights" : "days", it = f.u.kind === "lights" || several(f.u) ? "they were" : "it was";
  if (f.group === "cold") return `${f.current}\xB0, ${chill(f)}.`;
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
function because(w, T, told2, brief = false) {
  const h = local(T, w.tz).h, nights = h >= 18 || h < 6 ? "nights" : "days", ev = [];
  for (const f of told2) {
    const st = STATE[f.group] || ["on", "off"], d = f.usual || (f.why === "night" ? daysLike(w, f.u, T) : null);
    if (f.why === "cold") ev.push({ f, text: chill(f) });
    else if (f.why === "long") ev.push({ f, text: `usually ${st[0]} for under ${span(f.run)}${f.seen >= 1200 ? `, and nobody seen there for ${span(f.seen)}` : ""}` });
    else if (f.why === "rare" && d || f.why === "night" && d?.days >= 3) {
      const as = d.on * 2 <= d.days;
      ev.push({ f, word: as ? st[1] : st[0], k: as ? d.days - d.on : d.on, n: d.days, of: outOf(d) });
    }
  }
  if (!ev.length) return "";
  const most = (e) => e.n && e.k >= 0.7 * e.n;
  if (brief && ev.every(most)) return `${told2.length > ev.length ? `${cap((ev[0].f.u.label || ev[0].f.u.name).replace(/^the /, ""))}: usually` : "Usually"} ${[...new Set(ev.map((e) => e.word))].join(" and ")} at this hour.`;
  const [a, b] = ev, on = (e) => `${e.k} of ${e.of} ${nights}`;
  if (told2.length === 2 && ev.length === 2 && a.n && a.n === b.n) {
    if (a.k === b.k) return `${cap(a.word === b.word ? a.word : `${a.word} and ${b.word}`)} at this hour on ${on(a)}.`;
    return `At this hour ${a.word} on ${a.k} and ${b.word} on ${on(b)}.`;
  }
  const line = a.n ? `${a.word} at this hour on ${on(a)}` : a.text;
  return `${told2.length > 1 ? `${cap((a.f.u.label || a.f.u.name).replace(/^the /, ""))}: ${line}` : cap(line)}.`;
}
function button(fix) {
  if (!fix.length) return null;
  let label2;
  const water = fix.find((f) => f.fix[0] === "shut");
  if (water) return { label: "Shut off the water", count: 1, does: "Closes the main water valve.", calls: [{ how: "shut", key: water.u.key, entity: water.fix[1], ask: false, name: "the water" }] };
  if (fix.length === 1) {
    const f = fix[0];
    label2 = `${VERB[f.fix[0]]} ${f.group === "tv" ? "the TV" : f.group === "speaker" ? "the music" : f.u.label || f.u.name}`;
  } else label2 = cap([...new Set(fix.map((f) => SHORT[f.group] || "put right"))].join(", "));
  const once = fix.filter((f, i) => fix.findIndex((g2) => g2.fix[1] === f.fix[1]) === i);
  return { label: label2, count: once.length, calls: once.map((f) => ({ how: f.fix[0], key: f.u.key, entity: f.fix[1], ask: f.fix[0] === "lock" || f.fix[0] === "close", name: f.u.label || f.u.name })) };
}
function checked(w, T, x, going, past2) {
  const grace = w.dark() ? 0 : void 0;
  const at2 = (pred) => w.units.filter(pred).map((u) => {
    const a = w.active(u, T), s = a.on !== null ? w.silence(u, T, grace) : 0;
    return { u, a: s ? { ...a, on: null, since: T - s } : a };
  });
  const stuck = new Set(x.facts.filter((f) => f.how).map((f) => f.u.key));
  const tell = (list2, fine, one2, many2) => {
    if (!list2.length) return null;
    const blind2 = list2.filter((i) => i.a.on === null && i.a.since !== null && !i.u.quiet), on = list2.filter((i) => i.a.on === true), seen2 = list2.filter((i) => i.a.on !== null);
    if (!seen2.length && !blind2.length) return null;
    const n2 = seen2.length - on.length, bits = [], bare4 = (i) => (i.u.label || i.u.name).replace(/^the /, "");
    if (seen2.length > 1 || seen2.length && !on.length) bits.push([on.length ? `${n2} of ${seen2.length} ${seen2.length === 1 ? one2 : many2} ${fine}` : seen2.length === 1 ? `${fine === "quiet" ? `${(DANGER[seen2[0].u.cls] || "").toLowerCase()} alarm`.trim() : bare4(seen2[0])} ${fine}` : `${seen2.length} ${many2} ${fine}`]);
    if (on.length && seen2.length === 1) bits.push([`${words2(on.slice(0, 3).map(bare4))} ${fine === "dry" ? "wet" : fine === "locked" ? on.some((i) => stuck.has(i.u.key)) ? "not locked" : "unlocked" : fine === "quiet" ? "sounding" : "open"}`]);
    if (blind2.length) bits.push([...and(blind2.slice(0, 3).map((i) => [{ t: bare4(i), k: i.u.key }])), " not answering"]);
    const parts = joined(bits, ", ");
    return { ok: !on.length && !blind2.length, blind: blind2.length > 0, on: on.length, parts, text: text(parts), all: seen2.length > 0 && !on.length && !blind2.length };
  };
  const shut = at2((u) => u.kind === "door"), wins = shut.filter((i) => i.u.cls === "window").length;
  const [one, many] = !wins ? ["door", "doors"] : wins === shut.length ? ["window", "windows"] : ["door or window", "doors and windows"];
  const locks = tell(at2((u) => u.kind === "lock"), "locked", "door", "doors"), doors = tell(shut, "closed", one, many);
  const leaks = tell(at2((u) => u.kind === "bad" && u.cls === "moisture"), "dry", "leak sensor", "leak sensors");
  const smoke = tell(at2((u) => u.kind === "bad" && ALARM.has(u.cls) && u.cls !== "moisture"), "quiet", "alarm", "alarms");
  const rows = [], join = (...p) => {
    const parts = joined(p.filter(Boolean).map((r) => r.parts), " \xB7 ");
    return { parts, text: text(parts) };
  };
  const loose = x.facts.filter((f) => f.tier === "loose");
  const usualOpen = /* @__PURE__ */ new Set([...x.passing, ...x.facts.filter((f) => f.tier === "going" && (f.group === "unlocked" || f.group === "open")).map((f) => f.u.key)]);
  if (locks || doors) rows.push({ name: "Secure", ok: [locks, doors].every((r) => !r || r.ok || !r.blind && at2((u) => u.kind === "lock" || u.kind === "door").filter((i) => i.a.on).every((i) => usualOpen.has(i.u.key))), blind: !!(locks?.blind || doors?.blind), ...join(locks, doors) });
  if (leaks || smoke) rows.push({ name: "Safe", ok: [leaks, smoke].every((r) => !r || r.ok), blind: !!(leaks?.blind || smoke?.blind), ...join(leaks, smoke) });
  const warm = w.units.filter((u) => u.kind === "climate").map((u) => ({ ...w.climateAt(u, T), key: u.key })).filter((r) => known(r.current) && Number.isFinite(+r.current)).sort((a, b) => a.current - b.current);
  const work = going.find((g2) => g2.group === "heating" || g2.group === "cooling"), own = work && warm.find((r) => r.key === work.u.key), heat = own || warm[warm.length - 1 >> 1];
  if (heat) rows.push({ name: "Inside", ok: !loose.some((f) => f.group === "cold"), key: heat.key, text: `${w.deg(heat.current)}\xB0${own ? ` and ${work.group === "heating" ? "warming" : "cooling"} to ${work.target}\xB0` : ""}` });
  const set = x.aside.filter((f) => f.tier !== "alarm").map((f) => ({ key: f.u.key, text: `${(f.u.label || f.u.name).replace(/^the /, "")} ${f.aside === "hush" ? f.u.kind === "lights" ? "left as they are for now" : "left as it is for now" : f.u.kind === "lights" ? "are normal here at this hour" : "is normal here at this hour"}` }));
  const days = Math.floor((w.now - w.since) / 86400 + 0.05), learning = days < ENOUGH;
  rows.push({ name: "In order", ok: !loose.length, text: loose.length ? `${loose.length} ${loose.length === 1 ? "thing" : "things"} out of the ordinary` : !past2 ? "nothing left open or on that should not be" : learning ? `nothing left open or on that should not be; what is usual here is still being learned (${Math.max(0, days)} of ${ENOUGH} days)` : [...x.lit, ...going.filter((f) => f.group === "tv" || f.group === "speaker").map((f) => f.u)].some((u) => rare(daysLike(w, u, T))) ? "nothing that needs you" : "nothing on that is usually off", more: set });
  const watch = at2((u) => u.kind === "lock" || u.kind === "door" || u.kind === "bad" && ALARM.has(u.cls)).filter((i) => i.a.on !== null || i.a.since !== null && !i.u.quiet), blind = watch.filter((i) => i.a.on === null);
  const sort = (i) => i.u.kind === "bad" ? "safety" : i.u.cls === "window" ? "window" : "door", sorts = ["door", "window", "safety"].filter((k) => watch.some((i) => sort(i) === k));
  const n = watch.length, kinds = `${words2(sorts)} ${n === 1 ? "sensor" : "sensors"}`;
  if (n) rows.push({ name: "Seen", ok: !blind.length, blind: blind.length > 0, text: blind.length ? `${n - blind.length} of ${n} ${kinds} connected` : n === 1 ? `the one ${kinds} is connected` : `${n === 2 ? "both" : `all ${n}`} ${kinds} connected` });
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
  const told2 = [home.length && `${words2(home)} ${is(home)} home`, out.length && `${words2(out)} ${is(out)} out`].filter(Boolean).join(", ");
  return `${told2}${unsure.length ? `; where ${words2(unsure)} ${is(unsure)} cannot be told` : ""}.`;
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
function say(w, T, { live = false, teach, upkeep: upkeep2 = [], alone = false, inside: inside2 = false, doubt = "", past: past2 = true, warm = true } = {}) {
  const single = w.units.filter((u) => u.kind === "climate" && !u.quiet).length === 1;
  const x = facts(w, T, { live, teach }), tier = (t) => x.facts.filter((f) => f.tier === t);
  const alarm = tier("alarm").sort(worst), loose = tier("loose"), going = tier("going"), small = tier("small");
  const h12 = w.opts.h24 !== true;
  const who = people(w, T, x, h12);
  for (const f of going) if (f.group === "cleaning" || f.group === "heating" || f.group === "cooling") f.progress = w.progress(f.u, T);
  for (const f of x.facts) if (f.held !== void 0) f.when = whenAt(f.held, T, w.tz, { h12 });
  const mute = (a) => a.held === void 0 ? "" : `The sensor has not answered ${silentFor(a.held, T, w.tz, { h12 })}.`;
  const silent = small.filter((f) => f.group === "silent");
  const parcel = w.opts.package?.entity ? w.stateAt(w.opts.package.entity, T) : null, pack = parcel?.[0] === "on" ? { ...w.opts.package, since: parcel[1] } : null;
  const look2 = checked(w, T, x, going, past2);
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
    const end = [...more ? [", and ", { t: `${more} more`, k: "group:more", m: true }] : [], x.away && inside2 ? ", and someone is inside." : x.away && !alone ? ", and nobody\u2019s home." : "."];
    hero = capParts([...and(shown.map((c) => c.parts), ", and "), ...end]);
    const named3 = shown.flatMap((c) => c.facts);
    evidence = because(w, T, named3);
    odd = because(w, T, named3, true);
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
    if (alone) body.push(...busy);
    else if (run2.length) body.push(body.length ? " " : "", ...capParts(and(run2.map((c) => c.parts), ", and ")), ".");
    if (pack && !alone) body.push(body.length ? " " : "", "A ", { t: "package", k: "package" }, ` has been ${pack.where || "at the door"} since ${since(pack.since, T, w.tz, { h12, ampm: false })}.`);
    if (tone === "calm" && !look2.none && !alone) {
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
  if (tone === "note" && unfixable.length && unfixable.length < loose.length && !go?.does) does = `${cap(words2(unfixable.slice(0, 2).map((f) => f.u.label || f.u.name)))} ${unfixable.length === 1 ? "needs" : "need"} a hand.`;
  const later = [...small.filter((f) => f.group === "look").map((f) => [`${f.u.name.toLowerCase()} needs a look`]), ...upkeep2.map((i) => [{ t: i.name, k: i.entity }, ` ${i.what}${i.since ? ` since ${since(i.since, T, w.tz, { h12 })}` : ""}`])];
  const wait = [...joined(later.slice(0, 3), " \xB7 "), ...later.length > 3 ? [` \xB7 ${later.length - 3} more`] : []];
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
var WORTH = 900;
var TOLD = 3600;
var LONGEST = 12 * 3600;
var GOING = 120;
var COMING = 300;
var SAME = 300;
var PARCEL = 600;
var STILL = 900;
var SETTLE = 300;
var AGAIN = 3600;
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
  const read = w.since < w.now;
  const of = (b, out) => {
    const last2 = people2.map((u) => w.active(u, b.from)).reduce((x, y) => y.since > x.since ? y : x), open = b.from <= w.start + 1 || last2.open;
    const to = out ? now : b.to, from = open && read ? Math.min(to, Math.max(b.from, w.start, w.since)) : b.from;
    return { from, to, out, open, least: open && read, far: open && read && from <= w.start + 1 };
  };
  return { people: people2, bands: homeBand(w, w.start, now), of };
}
function trip(w, now, tells = () => true) {
  const all = away(w, now), bands = all?.bands || [], last2 = bands[bands.length - 1];
  if (!last2) return null;
  const { people: people2, of } = all;
  if (last2.out && now - last2.from >= LEFT) return of(last2, true);
  if (!last2.out && !people2.some((u) => w.active(u, now).on === true)) return null;
  for (let i = bands.length - (last2.out ? 3 : 2); i >= 0 && now - bands[i].to < LONGEST; i -= 2) {
    if (bands[i].to - bands[i].from < WORTH) continue;
    const was = of(bands[i], false);
    if (now - was.to < (was.far ? LONGEST : Math.min(LONGEST, Math.max(TOLD, (was.to - was.from) / 24))) && tells(was)) return was;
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
var list = (v) => Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
var str = (v) => typeof v === "string" ? v.trim() : "";
var DELIVERED = /^(?!.*\b(?:with|pick\w*|tak\w*|carry\w*|hold\w*)\b).*(?:\b(?:leaving|leaves|left|drop\w*|plac\w*|put\w*|sets|setting|deliver\w*)\b.*\b(?:packages?|parcels?|box(?:es)?|envelopes?)\b|\b(?:package|parcel|box|envelope) (?:left|delivered|dropped)\b)/i;
var brought = (kind, words4) => (kind === "seen" || kind === "ring") && DELIVERED.test(words4 || "") ? "package" : kind;
function noted(entries, wrong = false) {
  const out = [];
  for (const e of list(entries)) {
    if (!e || typeof e !== "object" || !Number.isFinite(e.t)) continue;
    const k = list(e.k), kind = k.includes("package") ? "package" : k.includes("ring") ? "ring" : k.includes("person") ? "seen" : k.includes("open") || k.includes("unlock") ? "door" : null;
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
  const last2 = out[out.length - 1];
  if (last2 && h.t - last2.end < STILL && !(last2.t <= cut2 && h.t > cut2)) {
    last2.end = Math.max(last2.end, h.end);
    if (!last2.places.includes(h.place)) last2.places.push(h.place);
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
  const from = tr.from + SETTLE, to = tr.out ? tr.to : tr.to - COMING, robots = w.units.filter((u) => u.kind === "vacuum").map((u) => w.line(u));
  const robot = (t) => robots.some((l) => l.some(([a, on], i) => {
    const n = l[i + 1];
    return on && t >= a - 60 && t < (!n ? Infinity : n[1] === null ? n[0] + GRACE : n[0]) + SETTLE;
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
  const today2 = midnight(Math.floor(to), w.tz), empty = homeBand(w, w.start, to).filter((s) => s.out).map((s) => [s.from + SETTLE, s.to >= to ? to : s.to - COMING]);
  const rooms = /* @__PURE__ */ new Map(), tell = [], usual2 = [], often = [], ask = [];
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
      const next2 = nextDay(d, w.tz), parts = empty.map(([a, b]) => [Math.max(a, d, since2), Math.min(b, next2), days.length]).filter(([a, b]) => b > a);
      if (parts.reduce((sum, [a, b]) => sum + b - a, 0) >= EMPTY) {
        spans.push(...parts);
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
    else tell.push(...mine3);
  }
  const notes = [usual2.length && `Movement ${and2(usual2)} is usual while nobody is home.`, often.length && `Movement ${and2(often)}: taken for a pet.`].filter(Boolean);
  return { hits: tell.sort((a, b) => a.t - b.t), notes, ask };
}
function switches(w, tr) {
  const from = tr.from + SETTLE, to = tr.out ? tr.to : tr.to - COMING, out = [];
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
function judged(w, list2) {
  const out = /* @__PURE__ */ new Map();
  for (const c of list2) {
    let who = w.causes?.get(c.key);
    if (who === "own" && c.on && c.u.kind.startsWith("light")) {
      const before = list2.filter((x) => x.u === c.u && x.t < c.t).pop();
      if (before && !before.on && c.t - before.t <= ECHO && ["ha", "app", "echo"].includes(out.get(before.key))) who = "echo";
    }
    if (who) out.set(c.key, who);
  }
  return out;
}
function switched(w, tr) {
  const list2 = switches(w, tr), who = judged(w, list2), own = list2.filter((c) => who.get(c.key) === "own");
  const events = [], often = [];
  for (const u of new Set(own.map((c) => c.u))) {
    const mine3 = own.filter((c) => c.u === u), lit = u.kind.startsWith("light"), ons = mine3.filter((c) => c.on);
    const tell = mine3.filter((c) => c.on || !ons.some((o) => o.end !== null && Math.abs(o.end - c.t) < 2));
    const where = u.place || "", name = (u.label || u.name || "").replace(/^the /, "");
    const what = lit ? "lights" : u.kind === "tv" ? "tv" : "music";
    const place2 = lit ? u.kind === "lights" && where ? `in ${where}` : `the ${name}` : where ? `in ${where}` : `the ${name}`;
    if (tell.length > 3 && new Set(tell.map((c) => midnight(Math.floor(c.t), w.tz))).size >= 3) {
      often.push(lit ? u.kind === "lights" && where ? `the lights in ${where}` : `the ${name}` : what === "tv" ? where ? `the TV in ${where}` : `the ${name}` : where ? `music in ${where}` : `the ${name}`);
      continue;
    }
    for (const c of tell) events.push({ t: c.t, end: c.end, kind: "switch", what, on: c.on, lone: u.kind === "light" || !lit && !where, place: place2, area: u.area || null, words: "", pics: [], path: "", unit: u.key });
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
    let last2 = null;
    w.line(u).filter((r) => r[1] !== null).filter((r, i, l) => !i || l[i - 1][1] !== r[1]).forEach(([t, on], i, l) => {
      if (!on || !i || t < from || t > to) return;
      const over = l[i + 1]?.[1] === false && l.at(-1)[1] === false;
      if (last2 && t - last2.end < AGAIN && !(last2.t <= cut2 && t > cut2)) {
        last2.end = l[i + 1]?.[0] ?? to;
        last2.over = over;
        return;
      }
      out.push(last2 = { t, end: l[i + 1]?.[0] ?? to, place: u.label === u.place ? `in ${u.place}` : `at ${u.label || u.name}`, cls: u.cls, over });
    });
  }
  return out;
}
function happened(w, tr, moved = movement(w, tr), own = switched(w, tr), cut2 = 0) {
  const from = tr.from + GOING, to = tr.out ? tr.to : tr.to - COMING, within = (t, end = to) => t >= from && t <= end;
  const all = noted(w.states[w.timeline]?.attributes?.entries), seen2 = w.timeline ? all : w.sightings || [], out = [];
  for (const e of seen2.filter((x) => x.kind !== "door" && within(x.t, x.kind === "ring" ? tr.to : to)).sort((a, b) => a.t - b.t)) {
    const last2 = out[out.length - 1];
    if (last2 && !e.after && e.t - last2.end < SAME && !(last2.end <= cut2 && e.t > cut2)) {
      last2.end = e.t;
      last2.pics.push(...e.pics || []);
      last2.of.push(e);
      if (e.kind === "package" || e.kind === "ring" && last2.kind !== "package") last2.kind = e.kind;
      if (!last2.words && e.words) {
        last2.words = e.words;
        last2.place = e.place;
        last2.path = e.path;
        last2.pics = [...e.pics || [], ...last2.pics];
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
  for (const c of comings(doors.filter((d) => d.t >= tr.from + SETTLE && d.way), moved.hits, to)) {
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
var hour = (t, tz, o) => `${o?.now && dayOf(t, tz, o.now) ? `${dayOf(t, tz, o.now)} ` : ""}${clock(t, tz, { ...o, ampm: !!o?.full || !!(o?.now && dayOf(t, tz, o.now)) })}`;
var stay = (e) => !e.going && e.end - e.t >= 60 ? span(e.end - e.t) : "";
var turned = (e, brief = false) => {
  const over = e.on && e.end !== null && e.end - e.t >= 60, run2 = over && !brief ? ` for ${span(e.end - e.t)}` : "";
  if (e.lone) return `${cap(e.place)} ${!e.on ? "went off" : over ? `was on${run2}` : "came on"}`;
  if (e.what === "music") return `Music ${over ? "played" : "started"} ${e.place}${run2}`;
  return `${e.what === "tv" ? "The TV" : "Lights"} ${!e.on ? "went off" : over ? `${e.what === "tv" ? "was" : "were"} on` : "came on"} ${e.place}${run2}`;
};
var words3 = (e, tz, o) => e.kind === "entry" ? e.going ? `Someone is inside, since ${hour(e.t, tz, o)}` : `Someone came in${stay(e) && ` for ${stay(e)}`}` : headline(e) ? headline(e) : e.kind === "ring" ? "Someone rang" : e.kind === "package" ? e.old ? `A package ${e.place || "at the door"}` : "A package came" : e.kind === "door" ? `${bare(e.place)} ${e.how}` : e.kind === "motion" ? `Motion ${e.place}` : e.kind === "switch" ? turned(e) : e.kind === "danger" ? `${DANGER[e.cls]} ${e.place}${e.over ? `, now ${e.cls === "moisture" ? "dry" : "clear"}` : ""}` : e.kind === "offline" ? `The house was offline for ${e.more ? "more than " : ""}${span(e.end - e.t)}` : person(e);
function told(events, sure = true, tz, o) {
  if (!events.length) return sure ? "All quiet." : "All seems quiet.";
  const one = events.length === 1 ? events[0] : events.find((e) => e.going);
  if (one) return `${words3(one, tz, o)}${one.kind === "switch" && one.on && one.end !== null && one.end - one.t >= 60 ? `, until ${hour(one.end, tz, o)}` : ""}.`;
  const of = (...k) => events.filter((e) => k.includes(e.kind)), bits = [], times = (l) => l.length > 1 ? ` ${l.length} times` : "";
  const bit = (list2, rank, text2) => {
    if (list2.length) bits.push({ n: list2.length, rank, text: text2(list2) });
  };
  bit(of("danger"), 0, (l) => l.length > 1 ? `${l.length} alarms` : `${DANGER[l[0].cls].toLowerCase()} ${l[0].place}`);
  bit(of("entry"), 1, (l) => `someone came in${times(l)}`);
  bit(of("motion"), 2, (l) => `motion inside${times(l)}`);
  bit(of("seen", "ring"), 4, (l) => l.length === 1 ? "a visit" : `${l.length} visits`);
  bit(of("package"), 5, (l) => l.length > 1 ? `${l.length} packages` : "a package");
  bit(of("door"), 3, (l) => {
    const how = l.some((d) => d.how === "opened") ? "opened" : "unlocked", names = new Set(l.map((d) => d.place));
    return names.size > 1 ? `${names.size} doors ${how}` : `${bare(l[0].place).toLowerCase()} ${how}${times(l)}`;
  });
  const own = /* @__PURE__ */ new Map();
  for (const e of of("switch")) own.set(e.unit, [...own.get(e.unit) || [], e]);
  if (o?.each && own.size && (own.size > 1 || bits.length) && own.size + bits.length <= 3) for (const l of own.values()) bit(l, 3.5, () => `${l[0].lone ? l[0].place : `${l[0].what === "tv" ? "TV" : l[0].what === "music" ? "music" : "lights"} ${l[0].place}`}${times(l)}`);
  else bit(of("switch"), 3.5, (l) => {
    if (own.size > 1) return `${l.length} things switched`;
    const e = l[0];
    if (o?.each && e.what === "tv" && !e.lone && l.every((x) => x.on)) return `the TV was on ${e.place}${times(l)}`;
    if (l.length === 1) return ((x) => x[0].toLowerCase() + x.slice(1))(turned(e, true));
    return `${e.lone ? `${e.place} ${e.what === "lights" ? "switched" : "on"}` : e.what === "music" ? `music ${e.place}` : `${e.what === "tv" ? "TV on" : "lights switched"} ${e.place}`}${times(l)}`;
  });
  bit(of("offline"), 6, (l) => `offline for ${l.some((g2) => g2.more) ? "more than " : ""}${span(l.reduce((sum, g2) => sum + g2.end - g2.t, 0))}`);
  const say2 = (l) => cap(l.map((b) => b.text).join(", "));
  if (bits.length <= 3) return `${say2(bits)}.`;
  const first = [...bits].sort((a, b) => a.rank - b.rank).slice(0, 2);
  return `${say2(first)}, ${events.length - first[0].n - first[1].n} more.`;
}
function label(e, alone, tz, o) {
  const other = o?.now && dayOf(e.t, tz, o.now), at2 = e.old ? `before ${other || hour(e.t, tz, o)}` : `${e.after ? "by " : ""}${hour(e.t, tz, o)}`, place2 = ["door", "motion", "danger", "offline", "switch"].includes(e.kind) ? "" : bare(e.place);
  if (e.kind === "entry") return [at2 + (!alone && stay(e) ? ` \xB7 ${stay(e)}` : ""), e.words && cap(e.words) || place2];
  return [at2, alone && !(e.kind === "package" && e.words) ? place2 : e.words && cap(e.words) || e.kind === "seen" && place2 || words3(e)];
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
var AGAIN2 = 600;
var TWIN = 120;
var STREET = /(?:^| )(?:street|side ?walk|pavement|road|neighbou?r)/;
var FILE = /^(\d{2})(\d{2})(\d{2})\.([a-z0-9_]+)\.([a-z,]+)\.([A-Za-z0-9,_-]+)\.\d+\.\d+\.m[01]\.(jpg|webp|mp4)$/;
function recorded(titles, day, t0, tz, told2 = {}) {
  const by = /* @__PURE__ */ new Map();
  for (const title of titles || []) {
    const m = typeof title === "string" ? FILE.exec(title) : null;
    if (!m || +m[1] > 23 || +m[2] > 59 || +m[3] > 59) continue;
    const base = title.slice(0, title.lastIndexOf(".")), said = told2?.[`${day}/${base}`];
    if (!by.has(base)) by.set(base, { t: wall(t0, +m[1] * 3600 + +m[2] * 60 + +m[3], tz), cam: m[4], kinds: m[5].split(","), zones: m[6].split(",").map((z) => z.replace(/^D-/, "").replace(/[-_]+/g, " ").trim()).filter((z) => /[A-Za-z]/.test(z)), day, base, words: typeof said === "string" ? said.split(" \xB7 ")[0].trim() : "", has: /* @__PURE__ */ new Set() });
    by.get(base).has.add(m[7]);
  }
  return [...by.values()].map(({ has: has2, ...r }) => ({ ...r, pics: ["webp", "jpg"].filter((x) => has2.has(x)).map((x) => `/media/local/bestnest/${day}/${r.base}.${x}`), path: `/best-nest?camera=${r.cam}&day=${day}&event=${encodeURIComponent(r.base)}` })).sort((a, b) => a.t - b.t);
}
function visits(w, from, now, trs = trips(w, from, now)) {
  const part = (t) => {
    const tr = trs.find((x) => t >= x.from && t <= x.to);
    return !tr ? "home" : t < tr.from + GOING ? "going" : !tr.out && t > tr.to - COMING ? "coming" : "out";
  };
  const ways = w.units.filter(way);
  const own = [...ways.flatMap((u) => w.line(u).filter(([, on], i, l) => on && i && l[i - 1][1] === false)), ...w.units.filter((u) => u.kind === "person").flatMap((u) => w.line(u).filter((r) => r[1] !== null).filter((r, i, l) => i && l[i - 1][1] !== r[1]))].map((r) => r[0]);
  const ours2 = (t) => own.some((x) => Math.abs(x - t) <= NEAR2);
  const indoors = (name) => inside(name) ?? w.indoors(name), title = (cam) => cam.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  let seen2, free = false;
  if (w.nest) {
    seen2 = (w.recorded || []).filter((r) => (r.kinds.includes("person") || r.kinds.includes("ring")) && !(r.zones.length && r.zones.every((z) => STREET.test(norm(z)))) && !(indoors(r.cam) || r.zones.length && r.zones.every((z) => inside(z))) && !(NOBODY.test(r.words) && !r.kinds.includes("ring"))).map((r) => ({ ...r, kind: r.kinds.includes("ring") ? "ring" : "seen", place: title(r.cam), mine: r.kinds.includes("open") || r.kinds.includes("unlock") }));
  } else if (w.timeline) {
    seen2 = noted(w.states[w.timeline]?.attributes?.entries).filter((e) => e.kind !== "door").map((e) => ({ ...e, cam: e.cam || e.place }));
    free = true;
  } else seen2 = (w.sightings || []).filter((x) => x.kind === "ring" || !indoors(x.place)).map((x) => ({ ...x, cam: x.place }));
  const groups = [], last2 = /* @__PURE__ */ new Map();
  for (const x of seen2.filter((s) => s.t >= from && s.t <= now).sort((a, b) => a.t - b.t)) {
    const g2 = last2.get(x.cam);
    if (g2 && x.t - g2.end < AGAIN2) {
      g2.end = x.t;
      g2.of.push(x);
    } else {
      groups.push({ t: x.t, end: x.t, of: [x] });
      last2.set(x.cam, groups[groups.length - 1]);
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
  const trs = trips(w, from, now), told2 = trs.flatMap((tr) => happened(w, tr)).filter((e) => (e.end ?? e.t) >= from), seen2 = visits(w, from, now, trs), rest = [];
  const entries = w.nest ? noted(w.states[w.timeline]?.attributes?.entries, true) : [];
  const twin = (v, e) => v.of.some((r) => e.file ? e.file === `${r.day}/${r.base}` : (e.cam ? e.cam === r.cam : !!e.place && norm(e.place) === norm(r.cam)) && Math.abs(e.t - r.t) < TWIN);
  for (const v of seen2) {
    const m = w.nest ? told2.find((e2) => (e2.of || []).some((x) => twin(v, x))) : null, e = m ? null : entries.find((x) => twin(v, x));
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
  for (const e of entries) if (e.kind === "package" && e.after && e.t >= from && e.t <= now && !told2.some((m) => m.kind === "package" && Math.abs(m.t - e.t) < TWIN)) rest.push({ ...e, end: e.t, of: [e], key: `package:${Math.round(e.t)}:${e.cam}` });
  return [...told2, ...rest].sort((a, b) => a.t - b.t);
}
function caption(e, tz, o) {
  const [at2, what] = label(e, false, tz, { ...o, now: void 0, full: true });
  if (e.kind === "entry") return [at2.split(" \xB7 ")[0], words3(e, tz, o)];
  return [at2, e.kind === "seen" && !e.words ? words3(e) : what];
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
    const dev = hass.devices?.[r?.device_id], full = String(a.friendly_name || e), short2 = full.replace(/\b(?:camera|doorbell|chime|ringing|motion|person|visitor|occupancy|detected|detection)\b/gi, "").replace(/\s+/g, " ").trim();
    const place2 = short2 || dev?.name_by_user || dev?.name || full;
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
  for (const [e, list2] of Object.entries(rows || {})) if (Array.isArray(list2)) list2.forEach((r, i) => {
    if (!r || !i || r.s === list2[i - 1]?.s || e.startsWith("binary_sensor.") && !known(list2[i - 1]?.s)) return;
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
function build(hass, opts, now, found, { main, seen: seen2, warm, caught } = {}) {
  const history2 = {}, climate = {};
  for (const part of [main, seen2]) for (const [e, rows] of Object.entries(part || {})) if (Array.isArray(rows)) history2[e] = rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lc ?? r.lu, r.s]);
  for (const [e, rows] of Object.entries(warm || {})) if (Array.isArray(rows)) climate[e] = rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lu, reading(r.a)]);
  const world = new World(found, { history: history2, states: hass.states, now, start: now - DAYS * 86400, tz: hass.config?.time_zone, opts, climate, unit: hass.config?.unit_system?.temperature, me: hass.user?.id || null });
  world.sightings = [];
  world.gaps = [];
  world.recorded = [];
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
  if (opts.package?.entity && hass.states?.[opts.package.entity]) ids.push(opts.package.entity);
  const [main, seen2, warm, caught] = await Promise.all([quiet(ask(ids, start)), quiet(ask(motion.filter((e) => !ids.includes(e)), now - MOVED)), quiet(ask(heat, now - 2 * 86400, { minimal_response: false, no_attributes: false })), quiet(ask(Object.keys(found.eyes), now - CAUGHT, { minimal_response: false, no_attributes: false }))]);
  return { world: build(hass, opts, now, found, { main, seen: seen2, warm, caught }), found, past: main !== null && main !== NONE, none: main === NONE };
}
var NEST = "media-source://media_source/local/bestnest";
async function recordings(hass, world, now) {
  if (!world.nest) return false;
  const tz = world.tz, ask = (m) => Promise.resolve().then(() => hass.callWS(m)), name = (t) => {
    const l = local(t, tz);
    return `${l.y}-${String(l.mo).padStart(2, "0")}-${String(l.d).padStart(2, "0")}`;
  };
  const days = [...new Set([dayStart(now, tz), now].map((t) => midnight(t, tz)))].map((t0) => [name(t0 + 43200), t0]);
  const [told2, ...lists] = await Promise.all([ask({ type: "best_nest/captions" }).then((r) => r?.captions || {}, () => ({})), ...days.map(([day]) => ask({ type: "media_source/browse_media", media_content_id: `${NEST}/${day}` }).then((r) => Array.isArray(r?.children) ? r.children.map((c) => c?.title) : null, () => null))]);
  if (lists.every((l) => !l)) return false;
  world.recorded = days.flatMap(([day, t0], i) => lists[i] ? recorded(lists[i], day, t0, tz, told2) : (world.recorded || []).filter((r) => r.day === day));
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
        const near = rows.filter((r) => r && Number.isFinite(r.when) && Math.abs(r.when - c.t) <= AROUND), about2 = new Set(c.u.about || c.u.ents), mine3 = near.filter((r) => about2.has(r.entity_id));
        const asked = (r) => !!r.context_domain || !!r.context_event_type && r.context_event_type !== "state_changed" || ACT.test(r.context_entity_id || "");
        const acted = (r) => ACT.test(r.entity_id || "") && !(r.entity_id.startsWith("script.") && r.state === "off") && r.when >= c.t - ACTED && r.when <= c.t && !about2.has(r.context_entity_id);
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
  const still = KINDS.flatMap((k) => world.units.filter((u) => u.kind === k).map((u) => u.ents[0])).filter(live).slice(0, 12);
  if (still.length < 3) return [];
  const rows = await quiet(past(hass, still, from, now, { minimal_response: false })) || {}, anew = [], mute = [];
  for (const [e, l] of Object.entries(rows)) if (Array.isArray(l)) {
    let was = null;
    for (const r of l) {
      if (!r || !Number.isFinite(r.lu)) continue;
      if (!known(r.s)) mute.push(r.lu);
      if (known(r.s)) {
        if (r.s === was && (r.lc === void 0 || r.lc === r.lu)) anew.push([r.lu, e]);
        was = r.s;
      }
    }
  }
  anew.sort((a, b) => a[0] - b[0]);
  const starts = [];
  for (let i = 0; i < anew.length; i++) {
    const t = anew[i][0], group = anew.filter(([x]) => x >= t && x < t + 300);
    if (new Set(group.map((x) => x[1])).size < Math.max(3, still.length / 2)) continue;
    starts.push(Math.min(t, ...mute.filter((x) => x > t - 120 && x < t)));
    i += group.length - 1;
  }
  if (!starts.length) return [];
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
    const [last2, to] = hole(ts, start);
    const hour2 = ts.filter((t) => t >= last2 - 3600 && t <= last2), pause = Math.max(0, ...hour2.slice(1).map((t, i) => t - hour2[i]));
    if (!(to - last2 >= DOWN && hour2.length >= 5 && to - last2 > 3 * pause)) return null;
    return sure ? { from: last2, to } : { from: to - silent, to, more: true };
  };
  const each = starts.map((s, i) => [s, starts[i - 1] ?? world.start]).filter(([s, lo]) => s - lo >= DOWN && outs.some(([a, b]) => s > a && s <= b + BOOT)).slice(-STARTS);
  return (await Promise.all(each.map(([s, lo]) => gap(s, lo)))).filter(Boolean);
}
function keepUp(world, hass, before, watch, unseen = false) {
  const was = before || {}, now = hass.states || {}, stamp = Date.now() / 1e3;
  let changed = false;
  for (const e of watch.ids) {
    const s = now[e];
    if (s === was[e]) continue;
    const t = s ? Date.parse(s.last_changed) / 1e3 : stamp;
    if (world.push(e, s ? s.state : "unavailable", t, stamp, unseen)) changed = true;
    if (e.startsWith("climate.") && s) {
      const rows = world.climate[e] ||= [], r = reading(s.attributes), last2 = rows[rows.length - 1]?.[1];
      if (!last2 || last2.action !== r.action || last2.current !== r.current || last2.target !== r.target) {
        rows.push([Math.max(stamp, (rows[rows.length - 1]?.[0] || 0) + 1e-3), r]);
        changed = true;
      }
    }
  }
  for (const e of watch.also) if (now[e] !== was[e]) changed = true;
  for (const e of Object.keys(world.eyes || {})) {
    const s = now[e];
    if (!s || !was[e] || s.state === was[e].state || e.startsWith("binary_sensor.") && !known(was[e].state)) continue;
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
var THINGS = /* @__PURE__ */ new Set(["switch", "input_boolean", "fan", "humidifier", "media_player", "cover"]);
function startable(hass, opts, found) {
  const st = hass.states || {}, reg = hass.entities || {};
  const never = new Set([opts.water_valve, ...Object.values(opts.locks || {}), ...Object.values(opts.covers || {}), ...(found.units || []).filter((u) => u.kind === "door" || u.kind === "lock").flatMap((u) => [u.key, u.act])].filter(Boolean));
  const lights = new Set((found.units || []).filter((u) => u.kind === "lights" || u.kind === "light").flatMap((u) => u.ents));
  const beds = new Set((found.units || []).filter((u) => u.kind === "bed").map((u) => reg[u.key]?.device_id).filter(Boolean));
  return Object.keys(st).filter((e) => {
    const d = e.split(".")[0], r = reg[e];
    if (r?.hidden || r?.entity_category || found.excluded(e) || never.has(e) || beds.has(r?.device_id)) return false;
    if (d === "light") return lights.has(e) || Array.isArray(st[e].attributes?.entity_id);
    if (!THINGS.has(d)) return false;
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
function entry(s, list2) {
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
  return { say: s.say, ...when2, ...typeof s.entity === "string" ? { entity: s.entity } : {}, ...typeof s.when === "string" ? { when: s.when } : {}, ...Array.isArray(s.days) ? { days: list2(s.days).map((d) => d.slice(0, 3).toLowerCase()) } : {} };
}
function clean(c) {
  const list2 = (v) => typeof v === "string" && v ? [v] : Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  const map = (v) => v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const strings = (v) => Object.fromEntries(Object.entries(map(v)).filter(([, x]) => typeof x === "string"));
  const night = Array.isArray(c.night) && c.night.length === 2 && c.night.every((n) => Number.isFinite(+n)) ? c.night.map((n) => (Math.floor(+n) % 24 + 24) % 24) : [0, 6];
  const p = map(c.package);
  return {
    exclude: list2(c.exclude),
    may_be_offline: list2(c.may_be_offline),
    night,
    locks: strings(c.locks),
    covers: strings(c.covers),
    motion: Object.fromEntries(Object.entries(map(c.motion)).map(([a, v]) => [a, list2(v)])),
    protect: (Array.isArray(c.protect) ? c.protect : []).filter((x) => x && typeof x.entity === "string").map((x) => ({ entity: x.entity, areas: list2(x.areas) })),
    package: typeof p.entity === "string" ? { entity: p.entity, camera: typeof p.camera === "string" ? p.camera : "", path: typeof p.path === "string" ? p.path : "", where: typeof p.where === "string" ? p.where : "" } : null,
    timeline: typeof c.timeline === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(c.timeline) ? c.timeline : "",
    schedule: (Array.isArray(c.schedule) ? c.schedule : []).map((s) => entry(s, list2)).filter(Boolean),
    moves: Object.fromEntries(Object.entries(map(c.moves)).filter(([, v]) => typeof v === "string" || v && typeof v.say === "string")),
    learn_moves: c.learn_moves !== false,
    store: typeof map(c.store).hush === "string" && typeof map(c.store).normal === "string" ? { hush: c.store.hush, normal: c.store.normal } : null,
    beds: c.beds === false ? false : list2(c.beds),
    // more beds than are found by themselves; false: none is one
    water_valve: typeof c.water_valve === "string" && /^(valve|switch)\./.test(c.water_valve) ? c.water_valve : "",
    low_battery: Number.isFinite(+c.low_battery) && c.low_battery !== null && c.low_battery !== "" ? +c.low_battery : 15,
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
var MARK = { cleared: "~c", shut: "~s" };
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
  const fit2 = (parts, n) => {
    const l = parts.slice();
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
    const last2 = sent.values[sent.values.length - 1];
    if (own === last2 || seen(s) !== sent.over && !sent.values.includes(own) || Date.now() / 1e3 - sent.at > HELD) {
      delete this._sent[e];
      return own;
    }
    return last2;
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
    const was = this._texts(hass), raw = parse(...was);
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
      const done = await Promise.allSettled([set(hush, out.hush, was[0]), set(normal, out.normal, was[1])]);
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
  /** Until when things were put away on any device: { cleared, shut } (seconds; 0: never). Only helpers are shared: without them each device keeps its own. */
  marks(hass) {
    if (!this._shared(hass)) return { cleared: 0, shut: 0 };
    const raw = parse(...this._texts(hass));
    return { cleared: raw.hush[MARK.cleared]?.at || 0, shut: raw.hush[MARK.shut]?.at || 0 };
  }
  /** Put away up to t, for every device (which: "cleared" | "shut"). Without helpers there is nothing to write. */
  mark(hass, which, t, now) {
    return this._shared(hass) ? this.write(hass, (r) => {
      r.hush[MARK[which]] = { at: Math.ceil(t), until: Math.round(now + KEPT2) };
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
:host([own]) .screen { padding-left: 6px; padding-right: 6px; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.screen { container-type: inline-size; min-height: var(--simple-status-height, min(560px, calc(100dvh - 190px))); padding: 28px 26px 18px; position: relative; display: flex; flex-direction: column; }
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
.row { display: flex; gap: 8px; }
.go { flex: 1 1 0; min-width: 0; min-height: 56px; display: flex; align-items: center; justify-content: center; text-align: center; padding: 8px 14px; border-radius: 19px; background: var(--btn); color: var(--btnink); font-weight: 600; font-size: 17px; line-height: 1.15; transition: transform .12s, opacity .2s; }
button.go:active { transform: scale(.985); }
.go.quiet { background: none; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--rule); }
.go.armed { background: none; color: var(--ink); box-shadow: inset 0 0 0 2px var(--late); }
.go.s { flex: 0 0 72px; font-size: 24px; } .go.t { font: 500 26px/1 ui-serif, "New York", Georgia, serif; }
.go[disabled] { opacity: .5; cursor: default; }
.does { font-size: 14px; line-height: 1.6; color: var(--soft); margin: 10px 0 0; }
.does .u { font-weight: 600; padding: 3px 0; }
.clip { display: block; width: 100%; height: 140px; margin: 0 0 12px; border-radius: 18px; background: var(--rule); overflow: hidden; }
.clip img { width: 100%; height: 100%; object-fit: cover; display: block; }

/* What happened while nobody was home: the picture takes the room there is. */
.slot.fill { flex: 100 1 128px; min-height: 128px; max-height: 480px; display: flex; flex-direction: column; margin-top: 14px; } .slot.fill.kept { max-height: var(--shot, 480px); } .then .top:has(.corner[data-act=now]) { min-height: var(--said, 0); } /* (a time out: the picture and the sentence keep the room they had when the finger came down) */
.shot { position: relative; flex: 1; min-height: 0; width: 100%; border-radius: 20px; overflow: hidden; background: var(--rule) 50% 60% / cover; } @keyframes come { from { opacity: 0; } } .shot[disabled] { cursor: default; }
.shot img { animation: come .13s; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 60%; } /* (a tall picture of a door: who stands there, and what was put down) */
.line .ev { top: 19px; width: 34px; height: 34px; margin-left: -17px; border-radius: 50%; background: var(--rule); box-shadow: 0 0 0 2.5px var(--bg); } .ev img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; object-position: 50% 35%; display: block; }
.line .ev.bare { top: 31px; width: 10px; height: 10px; margin-left: -5px; background: var(--ink); } .line .ev.bad { background: var(--late); } .line .ev.hole { background: var(--bg); box-shadow: inset 0 0 0 2px var(--soft), 0 0 0 2.5px var(--bg); }
.line .ev.bare.old { top: 33px; width: 6px; height: 6px; margin-left: -3px; background: var(--soft); box-shadow: 0 0 0 2px var(--bg); } /* seen and put away: a small dot, still there to touch */
.line .ev.seen:not(.bare) { top: 25px; width: 22px; height: 22px; margin-left: -11px; } .line .ev.bare.seen { top: 32.5px; width: 7px; height: 7px; margin-left: -3.5px; } .ev.seen.held:not(.bare) { scale: 1.7; } .ev.bare.seen.held { scale: 1.8; } .ev.seen i { min-width: 13px; height: 13px; padding: 0 3px; font-size: 9px; line-height: 13px; } .ev.bare.seen i { right: -9px; top: -10px; } /* not new: smaller */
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
.dot { top: 33px; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: var(--bg); box-shadow: inset 0 0 0 1.5px var(--faint); } .dot.was { background: var(--soft); box-shadow: 0 0 0 2px var(--bg); }
/* One row of words, under the line. At rest: the name of what comes next, or the hour of what is shown, each at its place. Under a finger: the hours of the line. */
.name { top: 56px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; font-size: 12.5px; line-height: 16px; color: var(--ink); } .name s { text-decoration: none; color: var(--soft); } .name.mid { transform: translateX(-50%); } .name.at { color: var(--soft); }
.knob { top: 29px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 4px var(--bg); } .knob.late { background: var(--late); } .knob.away { background: var(--soft); }
.hours { font-weight: 500; font-size: 12.5px; line-height: 16px; color: var(--faint); opacity: 0; transition: opacity .2s; } .line.on .hours { opacity: 1; }
.hours span { position: absolute; top: 56px; transform: translateX(-50%); white-space: nowrap; } .hours span.first, .hours span.last { transform: none; }
.knob.gone { display: none; } .knob { z-index: 2; transition: top .15s, width .15s, height .15s, margin-left .15s, background-color .15s, box-shadow .15s; }
/* Under a finger, and on a thing that was touched: a ring to look through, as large as what it stands on. */
.knob.lens { top: 16.5px; width: 39px; height: 39px; margin-left: -19.5px; background: transparent; box-shadow: 0 0 0 1.5px var(--ink); }
.knob.lens.small { top: 23.5px; width: 25px; height: 25px; margin-left: -12.5px; } .ev.sel.held:not(.hole) { box-shadow: 0 0 0 2.5px var(--bg); } .ev.held { scale: 1.1; } .ev.bare.held { scale: 1.3; } .ev.bare.old.held { scale: 1.8; } /* (one ring, the knob's: what is shown is larger) */

.list { margin: 8px 0 0; padding: 0; list-style: none; }
.list li { display: grid; grid-template-columns: 20px 1fr; align-items: baseline; padding: 3.5px 0; font-size: 14px; line-height: 20px; color: var(--soft); }
.list li em { font-style: normal; color: var(--soft); } .list li.no { color: var(--late); }
.list .u { position: relative; } .list .u::after { content: ""; position: absolute; inset: -6px 0; }
.list li.pick { display: block; padding: 0; } .list .pick .row { display: block; width: 100%; padding: 9px 0; } .list .pick b, .list .pick span { display: block; } .list .pick span { font-size: 13.5px; } .list .pick .sel b { color: var(--late); }

/* A low screen (a folded phone, a phone on its side): the same, closer together. */
@media (max-height: 720px) {
  .slot.fill { margin-top: 10px; }
  .screen { padding: 20px 22px 12px; }
  h1 { margin-top: 10px; } h1.big { font-size: clamp(42px, 15cqi, 64px); }
  p.body { margin-top: 6px; line-height: 1.52; font-size: clamp(16px, 5.6cqi, 20px); }
  .grow { min-height: 8px; } .go { min-height: 50px; border-radius: 17px; }
  .clip { height: 104px; }
}
/* The smallest phones: the line over the sentence a little smaller and closer, so that the hour and how many rooms were lit both have room, in any font. */
@container (max-width: 280px) { .when { font-size: 13px; gap: 8px; } .tks { margin-left: -.9em; } .tk > i { width: .9em; } }
/* A wide card (an unfolded phone, a tablet): larger, and the button at the side a thumb is on. */
@container (min-width: 560px) {
  .slot { align-self: flex-end; width: min(400px, 100%); } .slot.fill { align-self: stretch; width: 100%; max-height: 640px; } .slot.none { width: 0; }
  h1 { font-size: clamp(38px, 7.6cqi, 60px); } h1.big { font-size: clamp(64px, 14cqi, 116px); } h1.long { font-size: clamp(32px, 6.2cqi, 48px); }
  p.body { font-size: clamp(20px, 4cqi, 28px); } .clip { height: 190px; }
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
var isNight = (T, tz) => {
  const h = hourOf(T, tz);
  return h >= 17 || h < 6;
};
var bare2 = (n) => {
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
  const h12 = w.opts.h24 !== true, o = { h12 }, night = isNight(T, w.tz), own = (e) => /^[a-z_]+\.[a-z0-9_]+$/.test(e) ? e : null;
  const from = (f2) => f2.atLeast ? "" : ` since ${since(f2.since, T, w.tz, { h12, ampm: false })}`;
  if (k === "package") {
    const p = said.package;
    return p && { title: "Package", text: `${p.where || "at the door"} since ${since(p.since, T, w.tz, { h12, ampm: false })}`, picture: p.camera, keys: p.path ? [{ label: "See the package", act: "package" }] : [] };
  }
  const a = said.aside.find((x) => x.key === k);
  if (a) {
    const text2 = a.alarm ? a.until ? `silenced until ${clock(a.until, w.tz, o)}` : "marked as handled" : a.how === "hush" ? a.until ? `left as it is until ${clock(a.until, w.tz, o)}` : "left as it is until it ends" : "normal here at this hour";
    return { title: bare2(a.name), text: text2, open: k, keys: [{ label: a.alarm ? "Show the alarm again" : "Flag it again", act: "flag", quiet: true }] };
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
    return { title: g2 === "speaker" ? "Music" : g2 === "tv" ? "TVs" : bare2(g2), text: fs.map((f2) => f2.u.place.replace(/^the /, "") || f2.u.name).join(", "), keys: same2.length ? [{ label: `${DO[how]}${how === "dock" ? "" : " all"}`, calls: same2.map((f2) => call(how, f2, f2.fix[1])), ask: how === "lock" || how === "close" }] : [] };
  }
  let f = said.facts.find((x) => x.u.key === k && x.tier !== "small");
  const u = w.byKey.get(k);
  if (u?.kind === "bed") {
    if (!f) return null;
    const name = w.mine(u) ? "your bed" : u.label || u.name;
    return { title: bare2(name), text: `${BED2[f.mode] || "on"}${from(f)}`, open: own(k), step: bedStep(hass, k, keep), keys: f.fix ? [{ label: DO.off, calls: [{ how: "off", key: k, entity: f.fix[1], ask: false, name }], ask: false, quiet: true, link: true }] : [] };
  }
  if (u?.kind === "climate") {
    const r = w.climateAt(u, T), guarded = u.area && said.guarded?.has(u.area), step = guarded ? null : stepper(hass, k, keep);
    return { title: bare2(u.name), text: known(r?.current) && Number.isFinite(+r.current) ? `${w.deg(r.current)}\xB0 now` : "", open: k, step, keys: f?.group === "cold" && f.tier === "loose" ? [{ label: night ? "Fine tonight" : "Fine today", act: "fine", quiet: true, link: true, always: "" }] : [] };
  }
  const lit = !f && (said.lit || []).find((x) => x.key === k), on = lit ? w.active(lit, T) : null;
  if (on?.on) {
    const guarded = !!(lit.area && said.guarded?.has(lit.area));
    f = { u: lit, tier: "going", group: "lit", since: on.since, atLeast: on.atLeast, fix: guarded ? null : ["off", lit.key], guarded };
  }
  if (!f) {
    const b = (said.look?.blind || []).find((i2) => i2.u.key === k);
    if (b) return { title: `${bare2(b.u.label || b.u.name)}${b.u.kind === "bad" ? " sensor" : ""}`, text: `not answering ${silentFor(b.a.since, T, w.tz, o)}`, open: own(k), keys: [] };
    const i = (said.upkeep || []).find((x) => x.entity === k);
    return i ? { title: i.name, text: `${i.what}${i.since ? ` since ${since(i.since, T, w.tz, o)}` : ""}`, open: own(k), keys: [] } : null;
  }
  const is = f.held !== void 0 ? `not answering ${silentFor(f.held, T, w.tz, o)}; ${f.how || IS[f.group]} then` : `${f.how || IS[f.group] || "on"}${from(f)}`;
  const out = { title: f.group === "tv" && f.u.place ? "TV" : bare2(f.u.label || f.u.name), text: `${f.u.place && f.group === "tv" ? `${f.u.place.replace(/^the /, "")}, ` : ""}${is}`, open: own(k), keys: [] };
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
    out.keys.push({ label: night ? "Fine tonight" : "Fine today", act: "fine", quiet: true, always: f.why === "away" ? "" : `Always fine ${BAND[band(hourOf(T, w.tz))]}` });
  }
  return out;
}
var DOING = { lock: "Locking", close: "Closing", off: "Turning off", pause: "Pausing", play: "Starting", stop: "Stopping", dock: "Sending home", shut: "Shutting off" };
var doing = (calls) => `${calls.every((c) => c.how === calls[0].how) ? DOING[calls[0].how] : "Putting it right"}\u2026`;
var PAST = { lock: "locked", close: "closed", off: "off", pause: "paused", play: "playing", stop: "stopped", dock: "heading back", shut: "shut off" };
var NOT = { lock: "did not lock", close: "did not close", off: "did not turn off", pause: "did not pause", play: "did not start", stop: "did not stop", dock: "did not turn back", shut: "is still open" };
var patience = (calls) => Math.max(...calls.map((c) => ({ close: 45, shut: 45, lock: 20, dock: 20 })[c.how] || 12));
function did(c, w, states) {
  const s = states[c.entity]?.state, u = w.byKey.get(c.key);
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
var VERSION = true ? "0.12.0" : "dev";
var TAG = "simple-status-card";
var esc = (s) => String(s ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
var lower = (s) => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
var bare3 = (name) => cap(String(name).replace(/^the /, ""));
var tied = (html) => html.replace(/(\d) h (\d+) min/g, "$1&nbsp;h&nbsp;$2&nbsp;min").replace(/(\d) (h|min|sec|%|AM|PM)(?![a-z])/g, "$1&nbsp;$2");
var isEntity = (k) => typeof k === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(k);
var SETTLE2 = 400;
var CONFIRM = 550;
var SNAP = 900;
var ours = (p) => typeof p === "string" && /^\/(?![\/\\])/.test(p);
var WARN = 3e3;
var SLOW = 8e3;
var SOON2 = 1e4;
var HIDDEN = 300;
var RETRY = [30, 120, 600];
var starting = (h) => h?.config?.state === "NOT_RUNNING" || h?.config?.state === "STARTING";
var PIC = 34;
var DOT = 9;
var CLEAR = 11.5;
var NEAR3 = 10;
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
var toScale = () => ({ on: false, at: -1e9, k: 0, a: 0, b: 0, last: false, x: 0, pin: null, sync: false });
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
var CLEARED = "simple-status-cleared";
var CAP = "--ha-view-sections-column-max-width";
var PAPER = "--lovelace-background";
var LABEL = { theme: "Look", height: "Height", wide: "This card has a page of its own", exclude: "Leave these out", may_be_offline: "Labels of things that may be offline", water_valve: "Main water valve", low_battery: "Mention a battery at or under", learn_moves: "Suggest what you start or switch on by hand about now", hush: "Helper for \u201CFine tonight\u201D", normal: "Helper for \u201CAlways fine\u201D" };
var HELP = { height: "A CSS length, such as 600px", wide: "It then has the whole width, where Home Assistant keeps a section to 500 pixels, and no frame: the page is its paper", exclude: "Entity ids. * stands for anything: camera.*_snapshot", water_valve: "Offered as \u201CShut off the water\u201D when a leak sensor is wet", hush: "Two text helpers, 255 characters long, and both are needed. Without them each device remembers for itself" };
var cut = (words4, tone) => tone !== "note" && words4.length <= 24 ? "big" : words4.length > 96 ? "long" : "";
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
    this._due = 0;
    this._drawn = null;
    this._listedAt = 0;
    this._stale = null;
    this._epoch = 0;
    this._fails = 0;
    this._tried = 0;
    this._vis = () => {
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
    const now = Date.now() / 1e3, on = h.connected !== false, was = !prev || prev.connected !== false;
    let changed = !prev;
    this._woke(now);
    if (on !== was) {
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
        if (keepUp(this._world, h, this._kept, this._watch)) changed = true;
        this._kept = h.states;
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
    let opts = null, read = false;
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
      read = r.past || r.none;
      if (read || !this._world) {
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
        this._failed = !read;
        if (read) {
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
  _record() {
    const w = this._world;
    if (!w?.nest || this._hass?.connected === false) return;
    this._listedAt = Date.now() / 1e3;
    recordings(this._hass, w, this._listedAt).then((read) => {
      if (read && this._world === w) {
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
    const last2 = Math.max(this._beat || 0, this._heard || 0);
    if (!this._world || !last2 || now - last2 < HIDDEN) return false;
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
      root.innerHTML = `<style>${STYLES}</style><ha-card><div class="screen"><div class="wide"><div class="top"></div><div class="grow"></div><div class="slot"></div></div>
        <div class="line" role="slider" tabindex="0" aria-label="The day. Drag back to see what happened, forward to see what comes next."><div class="marks"></div><div class="knob"></div><div class="hours"></div></div><div class="aloud" aria-live="polite"></div></div></ha-card>`;
      root.addEventListener("click", (e) => this._click(e));
      root.addEventListener("error", (e) => {
        const p = e.target?.dataset?.pic;
        if (p) {
          this._pics.set(p, { url: "", at: Date.now() });
          this._refresh();
        }
      }, true);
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
        if (this._drag !== e.pointerId) return;
        this._drag = null;
        clearTimeout(this._dwell);
        this._land();
        this._shrink();
        this._letGo();
        this._refresh();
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
        if (this._trip?.out && e.key === "End") {
          e.preventDefault();
          this._toNow();
          return;
        }
        if (this._events.length && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
          const l = this._events, left = e.key === "ArrowLeft", T2 = this._scrub, i = this._chosen(), after = T2 === null ? -1 : l.findIndex((x) => x.t > T2);
          const j = T2 !== null ? left ? (after < 0 ? l.length : after) - 1 : after < 0 ? l.length : after : i < 0 ? l.length - 1 : i + (left ? -1 : 1);
          e.preventDefault();
          if (j >= l.length && this._trip?.out && (T2 !== null || this._pick !== null)) this._toNow();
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
        const T = Math.min(end2, Math.max(start, to)), stop = e.key.startsWith("Arrow") ? this._marks.filter((m) => (m.on - at2) * (T - at2) > 0 && Math.abs(m.on - at2) <= Math.abs(T - at2)).sort((a, b) => Math.abs(a.on - at2) - Math.abs(b.on - at2))[0] : null;
        if (!stop && Math.abs(T - now) < 300) {
          this._toNow();
          return;
        }
        this._scrub = stop ? stop.on : T;
        this._held = stop ? stop.key : null;
        this._with = null;
        this._letGo();
        this._refresh();
      });
    }
    const card = root.querySelector("ha-card");
    if (this._opts.height) card.style.setProperty("--simple-status-height", this._opts.height);
    else card.style.removeProperty("--simple-status-height");
  }
  _dayStart(now) {
    return dayStart(now, this._world.tz);
  }
  // the line runs from 6 AM, for 24 hours
  /** What the line covers: the day, or the trip while nobody is home (and for a while after). */
  _range(now) {
    const tr = this._trip;
    if (tr) return { start: tr.from, end: tr.out ? Math.max(now, tr.to) : tr.to };
    const start = this._dayStart(now);
    return { start, end: Math.max(start + 86400, now) };
  }
  // (max: the day the clocks go back has an hour more)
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
    if (this._drag === null) this._letGo();
    this._refresh(this._drag !== null);
  }
  _scrubTo(x, t) {
    const r = this.shadowRoot.querySelector(".line").getBoundingClientRect(), now = this._clock(), { start, end } = this._range(now);
    if (!r.width) return;
    if (typeof t !== "number") t = performance.now();
    clearTimeout(this._back);
    const z = this._zoom, px = x - r.left;
    this._x = x;
    if (z.on && (z.a > start && px <= ENDS && px < z.x - SLIP || !z.last && px >= r.width - ENDS && px > z.x + SLIP)) this._shrink(true);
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
      const last2 = (!z.on || z.last) && r.width - px < r.width * 0.03, edge = last2 || end - there < Math.max(60, shown * 0.03);
      const late2 = this._late(now), on = late2.find(([a, b]) => there >= a && there <= b), when2 = (k) => this._events.find((e) => e.key === k)?.t;
      const spots = (this._spots || []).filter((s) => !(on && !(when2(s.key) >= on[0] && when2(s.key) <= on[1])));
      const at3 = this._trip.out && last2 ? void 0 : spots.filter((s) => Math.abs(s.x - px) <= PIC * 0.75).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
      const hit = at3 || this._trip.out && last2 && !on ? null : on || late2.filter(([a, b]) => px >= X(a) - NEAR3 && px <= X(b) + NEAR3).sort((p, q) => Math.abs(X((p[2] + p[3]) / 2) - px) - Math.abs(X((q[2] + q[3]) / 2) - px))[0];
      const all2 = [...spots.map((s) => ({ id: s.key, a: s.x, b: s.x, r: PIC * 0.75, key: s.key, dot: s.dot })), ...late2.map((l) => ({ id: `late ${l[2]}`, a: X(l[0]), b: X(l[1]), r: NEAR3, late: l }))];
      const under2 = at3 ? all2.find((s) => s.key === at3.key) : hit ? all2.find((s) => s.late === hit) : null;
      const home = !under2 && this._trip.out && edge, stop = this._catch(px, t, under2, all2, home);
      if (stop && stop.key !== void 0) {
        if (moved && stop.dot) wait(SOONER);
        return this._choose(stop.key, stop.dot);
      }
      this._pick = null;
      const T2 = stop ? Math.min(stop.late[3], Math.max(stop.late[2], there)) : there;
      this._scrub = this._trip.out && (stop ? end - T2 < Math.max(60, shown * 0.03) : edge) ? null : T2;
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
    const all = dots.map((d) => ({ id: d.key, a: d.x, b: d.x, r: reach, dot: d })), dot = this._catch(px, t, under ? all.find((s) => s.dot === under) : null, all, !under && Math.abs(T - now) < 300)?.dot;
    const near = [...(this._next?.soon || []).map((s) => ({ t: s.t })), ...lone ? [{ t: box }] : []].filter((c) => c.t >= start && c.t <= start + 86400 && Math.abs(c.t - T) <= snap).sort((a, b) => Math.abs(a.t - at2) - Math.abs(b.t - at2))[0];
    this._scrub = dot ? dot.t : Math.abs(T - now) < 300 ? null : near?.t ?? T;
    this._held = dot ? dot.key : null;
    this._with = dot?.dot || null;
    if (moved && this._with) wait(SOONER);
    const w = snap * r.width / shown, set = [...(this._next?.soon || []).map((s) => s.t), ...lone ? [box] : []].filter((v) => v >= start && v <= start + 86400);
    this._meet(from, px, !!dot && dot.key !== stood, [...set.map((v) => ({ id: `mark ${v}`, a: X(v) - w, b: X(v) + w })), ...late.map((l) => ({ id: `late ${l[2]}`, a: X(l[0]), b: X(l[1]) }))]);
    this._view.sel = null;
    this._view.open = null;
    this._view.note = "";
    this._view.more = null;
    this._refresh(true);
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
   */
  _expand() {
    const z = this._zoom, r = this.shadowRoot.querySelector(".line")?.getBoundingClientRect();
    if (this._drag === null || z.on || z.k > 0 || !this._world || !r?.width) return;
    const now = this._clock(), { start, end } = this._range(now), span2 = end - start, some = Math.min(MAX, Math.max(MIN, span2 * SHARE));
    if (some > span2 * 0.7) return;
    const px = Math.min(r.width, Math.max(0, this._x - r.left)), shown = this._trip ? this._events.find((e) => e.key === this._pick) : this._marks.find((m) => m.key === this._held);
    const thing = shown && (this._trip ? this._spots : this._dots).some((s) => s.key === shown.key && Math.abs(s.x - px) <= (this._trip ? PIC : DOT) * 0.75) ? shown : null, home = this._trip?.out && !shown && this._scrub === null;
    const x = home ? r.width : px, t = home ? end : Math.min(end, Math.max(start, thing ? this._trip ? thing.t : thing.on : (shown ? null : this._scrub) ?? moment([start, end], [0, r.width], x)));
    const crowd = this._crowd(t, some * 1.1, r.width / span2, now);
    if (!crowd) return;
    const W = Math.max(some, (crowd[1] - crowd[0]) / 0.86), a = Math.min(end - W, Math.max(start, crowd[1] + W * 0.07 - W, Math.min(crowd[0] - W * 0.07, t - x / r.width * W))), at2 = performance.now();
    this._zoom = { on: true, at: at2 - (calm() ? GROW : 0), k: 0, a, b: a + W, last: a + W > end - 1, x, pin: { ...thing ? { key: thing.key } : { t }, x, w: r.width }, sync: false };
    this._refresh();
  }
  /**
   * Whether there is something to tell apart at the finger (t): two things that stand too near each other on the whole
   * line, or three in no more than W seconds of it. -> [from, to] of as many of those as W seconds hold, with the
   * finger; null where there is nothing. px: of a second.
   */
  _crowd(t, W, px, now) {
    const near = this._trip ? APART : CLOSE, set = this._trip ? this._events.map((e) => e.t) : [...this._marks.map((m) => m.on), ...(this._next?.soon || []).map((s) => s.t)];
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
    const from = this._at, was = this._stop && all.some((s) => s.id === this._stop.id) ? this._stop : null;
    this._at = a;
    const lo = Math.min(from ?? a, a), hi = Math.max(from ?? a, a), far = (s) => Math.max(0, s.a - a, a - s.b), left = (s) => far(s) > s.r + STILL2, anew = (s) => was?.id !== s.id || was.off;
    if (edge) {
      if (hi - lo > STILL2 && all.some((s) => anew(s) && s.b >= lo && s.a <= hi)) this._feel();
      this._stop = null;
      return null;
    }
    const got = under || all.filter((s) => s.b >= lo && s.a <= hi).sort((p, q) => far(p) - far(q))[0] || null;
    if (got) {
      if (anew(got)) this._feel();
      this._stop = { id: got.id, since: was?.id === got.id ? was.since : t, rest: null, off: left(got) };
      return got;
    }
    if (!was) {
      this._stop = null;
      return null;
    }
    if (t - was.since >= STAY) {
      if (was.rest === null) was.rest = from ?? a;
      if (Math.abs(a - was.rest) > SLIP && far(all.find((s) => s.id === was.id)) > KEEP * all.find((s) => s.id === was.id).r) {
        this._stop = null;
        return null;
      }
    }
    const it = all.find((s) => s.id === was.id);
    if (left(it)) was.off = true;
    return it;
  }
  /**
   * The line is felt under the finger, where the Home Assistant app can give a tick: one firm tick as the finger comes to
   * a thing on it, or passes one. Nothing else is felt (no hours, not now, not the line that stretches), so a tick
   * always means that something is there. What is caught ticks when it is caught (see _catch); this is for the rest of
   * what stands on the day line. from, a: where the finger was and is, px; felt: it has ticked already for this move.
   */
  _meet(from, a, felt, things) {
    const lo = Math.min(from ?? a, a), hi = Math.max(from ?? a, a), had = this._met, met = things.filter((s) => s.b >= lo && s.a <= hi);
    if (!felt && met.some((s) => !had.has(s.id))) this._feel();
    this._met = new Set(things.filter((s) => (had.has(s.id) || met.includes(s)) && s.a - a <= STILL2 && a - s.b <= STILL2).map((s) => s.id));
  }
  _feel() {
    try {
      this.dispatchEvent(new CustomEvent("haptic", { detail: "medium", bubbles: true, composed: true }));
    } catch (_) {
    }
  }
  /** Back to now, a minute after the finger (or a key) was last on the line: time to look at what was found there. */
  _letGo(after = HOLD) {
    clearTimeout(this._back);
    this._due = (Date.now() + after) / 1e3;
    this._back = setTimeout(() => this._toNow(), after);
  }
  _toNow() {
    clearTimeout(this._back);
    this._due = 0;
    this._ready.clear();
    this._scrub = null;
    this._pick = null;
    this._held = null;
    this._refresh();
  }
  /** What the day line holds behind now, each where it stands on it (on): see visits.marks. Worked out anew when the home changed, and each minute. */
  _dayMarks(now) {
    const w = this._world, start = this._dayStart(now), key2 = `${start}|${Math.floor(now / 60)}`;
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
      const s = say(w, T, { teach: this._teach }), on = s.loose.length + s.alarm.length > 0, last2 = tr.late[tr.late.length - 1];
      if (on && tr.open && last2) {
        last2[1] = T + step / 2;
        last2[3] = T;
      } else if (on) tr.late.push([Math.max(start, T - step / 2), T + step / 2, T, T]);
      tr.open = on;
      tr.upto = T + step;
    }
    return tr.late;
  }
  /** Those stretches as the line draws them: the last one runs up to `to` while the screen is amber or red right now. */
  _amber(now, open, to) {
    const late = this._late(now).map((x) => x.slice()), last2 = late[late.length - 1], { start, end } = this._range(now);
    if (open && last2 && this._trail.open) last2[1] = to;
    else if (open) late.push([Math.max(start, to - (end - start) / 576), to, to, to]);
    return late.map((x) => {
      x[1] = Math.min(x[1], to);
      return x;
    }).filter(([a, b]) => b > a);
  }
  _parts(parts, how) {
    const sel = this._view.sel;
    return tied(parts.map((p) => {
      if (typeof p === "string") return esc(p);
      const on = p.k === sel ? " sel" : "";
      if (how === "hero") return p.m ? `<button class="w${on}" data-act="word" data-k="${esc(p.k)}" aria-pressed="${!!on}">${esc(p.t)}</button>` : esc(p.t);
      if (how === "then") return p.m ? `<span class="w">${esc(p.t)}</span>` : esc(p.t);
      if (!this._touches(p.k)) return `<b>${esc(p.t)}</b>`;
      const far = p.p ? ` style="--p:${Math.round(p.p * 100)}%"` : "";
      return `<button class="o${on}${p.t.length > 22 ? " wrap" : ""}" data-act="word" data-k="${esc(p.k)}" aria-pressed="${!!on}"${far}>${esc(p.t)}</button>`;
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
  _bits(parts, live = true) {
    return parts.map((p) => typeof p === "string" ? tied(esc(p)) : live && this._touches(p.k) ? `<button class="u n" data-act="word" data-k="${esc(p.k)}">${esc(p.t)}</button>` : esc(p.t)).join("");
  }
  /** The touched thing's name: the way to its own page in Home Assistant, when it has one. */
  _name(one) {
    return one.open && this._hass.states[one.open] ? `<button class="u" data-act="open" data-k="${esc(one.open)}">${esc(one.title)}</button>` : `<b>${esc(one.title)}</b>`;
  }
  /**
   * Its own line; for a thermostat in Auto also which of its two targets the minus and plus move: "68° now, heat to 70°".
   * The rooms behind "3 rooms" are each a word: touched, the button is that room's own.
   */
  _words(one) {
    return one.step && !one.step.side && one.open === this._said?.look.heat?.key ? "" : one.words ? this._bits(one.words) : esc([one.text, side(one.step, one.step && this._temp(one.step))].filter(Boolean).join(", "));
  }
  /**
   * The one small line over the sentence: when it is (only where that is not now), who is home, and how the house stands.
   * It opens what was checked. At its end stands the one way on from here, and never two of them: Close, Back (to now), or Clear.
   * Each is a verb: beside the hour of what was found, a bare "Now" read as when that happened.
   * words: strings, or [html] for a word that is a control of its own.
   */
  _head(when2, words4, corner, opens = false) {
    const open = `data-act="proof" aria-expanded="${this._view.open === "checked"}"`, low = (s) => s.replace(/^(Every|No|Out )/, (x) => x.toLowerCase());
    const bits = [...when2 ? [`<b>${esc(cap(when2))}</b>`] : [], ...words4.filter(Boolean).map((x, i) => {
      if (Array.isArray(x)) return x[0];
      const t = esc(when2 && !i ? low(x) : x);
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
    return this._touches(k) && !this._stale ? [`<button class="u${on ? " sel" : ""}" data-act="word" data-k="${esc(k)}" aria-pressed="${on}"${p ? ` style="--p:${Math.round(p * 100)}%"` : ""}>${esc(t)}</button>`] : t;
  }
  /** What the trip's sentence is, now and wherever the finger is on its line: it holds still. */
  _tripTitle(said, now, o, opens = false) {
    const n = this._news, t = told(n, !said.blind, this._world.tz, { ...o, now });
    return `<h1 class="${n.length ? cut(t, "note") : "big"}">${opens ? `<button data-act="proof">${esc(t)}</button>` : esc(t)}</h1>`;
  }
  /** The hour of the thing that was picked on the trip's line. */
  _picked(now, o) {
    const e = this._pick === null ? null : this._events.find((x) => x.key === this._pick);
    return e ? { e, when: e.old ? label(e, false, this._world.tz, { ...o, now })[0] : e.after ? hoursOn(e.after, e.t, now, this._world.tz, o) : hourOn(e.t, now, this._world.tz, o) } : null;
  }
  _render(finger = false) {
    const root = this.shadowRoot, card = root.querySelector("ha-card"), hass = this._hass, w = this._world;
    if (!card || !hass) return;
    const top = root.querySelector(".top"), slot = root.querySelector(".slot"), line = root.querySelector(".line");
    const dark = this._opts.theme === "auto" ? !!hass.themes?.darkMode : this._opts.theme === "night";
    if (!w) {
      card.className = dark ? "night" : "";
      this._paper();
      line.style.visibility = "hidden";
      this._set(top, this._error ? `<div class="when">Simple Status</div><p class="why">This home could not be read: ${esc(this._error)}</p>` : `<div class="when">Reading the house</div>`);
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
    const stamp = this._store.stamp(hass);
    if (stamp !== this._teachStamp) {
      this._teachStamp = stamp;
      this._teach = this._store.read(hass, [...w.units.map((u) => u.key), ...(this._moves || []).map((m) => m.entity)]);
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
      }
    }
    const live = this._scrub === null, T = live ? now : this._scrub, off = hass.connected === false || !!st;
    this._marks = this._trip ? [] : this._dayMarks(now);
    const held = live || T > now ? null : this._marks.find((m) => m.key === this._held) || null;
    this._checkWait();
    if (!st) this._doubt = starting(hass) ? "starting" : !this._past && !this._none || this._owed ? "unread" : "";
    const said = say(w, Math.min(T, now), { live, alone: !!this._trip?.out, inside: live && this._events.some((e) => e.going), teach: this._teach, upkeep: live ? upkeep(homeOf(hass), this._found, w.opts) : [], doubt: this._doubt, past: this._past, warm: false });
    const nx = finger && this._next ? this._next : next(w, now, { schedule: w.opts.schedule, found: this._moves || [], skip: this._teach.skip, h12, me: hass.user?.id || null, kept: (e) => {
      const a = this._found?.areaOf(e);
      return !!a && said.guarded.has(a);
    } });
    if (live) this._said = said;
    const away2 = this._trip, seen2 = away2 && live && said.tone === "calm";
    this._next = nx;
    const at2 = away2 && live && this._pick !== null && said.tone !== "alarm" ? this._events.find((e) => e.key === this._pick && !e.going) : null;
    let html, s;
    if (!live && T > now) [html, s] = this._later(nx, T, o);
    else if (!live) [html, s] = this._earlier(said, T, now, o, held);
    else if (at2) [html, s] = this._earlier(say(w, Math.min(at2.t, now), { live: false, alone: !!away2.out, teach: this._teach, doubt: this._doubt, past: this._past }), at2.t, now, o, null, at2);
    else if (seen2) [html, s] = this._gone(said, nx, now, o);
    else [html, s] = this._now(said, nx, now, o);
    this._keys = s?.keys || [];
    const sig = JSON.stringify([live ? said.key : "", away2 ? [away2.from, away2.out, this._pick, this._news.map((e) => e.key)] : 0, live ? v.sel : "", v.open, off, this._keys.map((k) => [k.label, k.calls, k.move, k.act]), s?.step?.entity, held?.key]);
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
      if (this._dead()) this._set(root.querySelector(".aloud"), esc(`Not connected.${st.T ? ` Last heard from the house ${whenAt(st.T, Date.now() / 1e3, w.tz, o)}.` : ""}`));
    } else if (live) this._set(root.querySelector(".aloud"), esc(seen2 ? told(this._news, !said.blind, w.tz, { ...o, now }) : text(said.hero)));
    if (live && !st) this._tell(report(said, w, { trip: away2, news: this._news, events: this._events, next: nx.first, starting: this._doubt === "starting", o, now }));
    if (away2) this._tripLine(said, now, T, live, o);
    else this._line(said, nx, now, T, live, o);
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
    const of = (t) => {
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
    if (this._hass?.connected !== false && !this._stale) {
      for (const k of ["cleared", "shut"]) if (mine3[k] > far[k] && (this._handed ||= {})[k] !== mine3[k]) {
        this._handed[k] = mine3[k];
        this._store.mark(this._hass, k, mine3[k], Date.now() / 1e3).catch(() => {
        });
      }
    }
    const fresh = (e) => e.going || e.t > cleared;
    const tr = trip(w, now, (t) => t.to > shut + 60 && of(t).events.some(fresh)), { moved = null, own = null } = tr ? of(tr) : {}, events = tr ? of(tr).events.map((e) => fresh(e) ? e : { ...e, cleared: true }) : [];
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
    let words4 = [outSince(tr, tz, o, now)];
    if (at2) words4 = [this._warm(said, at2.e.t)];
    else if (tr.out) {
      const st = standing(said, w), sel = v.sel === "lit";
      const blind = said.unseen.length > 1 ? `${said.unseen.length} cameras offline` : said.unseen.length ? "camera offline" : "", lit = st.lit && (this._touches("lit") && !this._stale ? [`<button class="u${sel ? " sel" : ""}" data-act="word" data-k="lit" aria-pressed="${sel}">${esc(st.lit)}</button>`] : st.lit);
      words4.push(blind || lit, this._warm(said));
    }
    let h = this._stale ? this._stood(false, o) : this._head(at2 ? at2.when : "", words4, corner, tr.out && !at2);
    h += this._tripTitle(said, now, o, tr.out && !at2);
    if (tr.out && said.busy.length && !at2) h += `<p class="body">${this._parts(said.busy, "body")}</p>`;
    if (v.open === "checked") h += this._checked(said);
    if (one) return [h, { say: `${this._name(one)} ${this._words(one)}`.trim(), keys: one.keys, step: one.step }];
    if (v.note) return [h, { say: "", keys: [] }];
    return [h, e ? this._shot(e, news.length === 1 && !e.cleared, tz, o) : null];
  }
  /** The picture, and what the camera saw as the line under the sentence, where the sentence is not that itself. When it was stands under the picture on the line, or over the sentence while a finger is on it. */
  _shot(e, alone, tz, o) {
    const [at2, what] = label(e, alone, tz, { ...o, now: this._clock() }), stay2 = at2.split(" \xB7 ")[1], say2 = `${what}${stay2 ? ` \xB7 ${stay2}` : ""}`, pic = this._picOf(e);
    const rest = alone ? here([e], !!pic, tz, { ...o, now: this._clock() })[1] : !pic || e.words || stay2 ? say2 : "";
    return pic ? { say: "", keys: [], shot: { ...pic, what: say2, line: esc(rest), open: ours(e.path) } } : { say: esc(rest), keys: [] };
  }
  /** What the home will do, or what the people here usually do, at about the time under the finger. */
  _later(nx, T, o) {
    const w = this._world, near = nx.soon.filter((s) => Math.abs(s.t - T) <= 1200).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0], after = nx.soon.find((s) => s.t > T);
    const person2 = (s) => s.entity?.startsWith("person."), at2 = (s) => clock(about(s.t), w.tz, { ...o, ampm: false });
    const tell = (s) => s.kind === "set" ? `At ${clockWord(s.t, w.tz, { ...o, ampm: false })}, ${s.say}.` : person2(s) ? `${s.say} around ${at2(s)}.` : `Around ${at2(s)}, usually ${s.say}.`;
    const what = (s) => s.kind === "set" ? `${cap(s.say)}.` : person2(s) ? `${s.say}.` : `Usually ${s.say}.`, when2 = near ? `${near.kind === "set" ? "" : "Around "}${near.kind === "set" ? cap(clockWord(near.t, w.tz, o)) : clock(about(near.t), w.tz, o)}` : clock(T, w.tz, o);
    let h = this._head(when2, [], ["now", "Back"]);
    h += `<h1>${esc(near ? what(near) : after ? "Nothing is set." : "Nothing more is set.")}</h1>`;
    const nights = near && isNight(near.t, w.tz) ? "nights" : "days";
    const why = !near ? after ? `Next: ${lower(tell(after))}` : "" : near.kind === "set" ? "" : near.of ? `On ${near.days} of the last ${near.of} ${nights}` : near.days ? `On ${near.days} recent days` : "";
    const move = near?.kind === "usual" && !person2(near) ? (this._moves || []).find((m) => m.entity === near.entity) : null;
    if (why) h += `<p class="why">${esc(why)}</p>`;
    return [h, { say: "", keys: move ? [{ label: cap(move.name), move: move.entity, ask: true, quiet: true, does: move.does }] : [] }];
  }
  /**
   * Where the finger found something on the line (e): what is there is the sentence, and all of it, also the small things
   * that stand behind the same dot (see visits.here). Under it the picture of the one the finger is on, or that one's own
   * words where the sentence does not have them: it counts several, or (lone) it is about something else. Touching them
   * opens the recording, or the camera. -> { t: the sentence, when: its hours, act: what touching it opens, s: what stands under it }
   */
  _there(e, now, o, lone) {
    const tz = this._world.tz, list2 = this._trip ? this._events : this._marks, all = this._with ? list2.filter((x) => this._with.includes(x.key)) : [], many = !lone && all.length > 1 && all.includes(e), full = { ...o, now };
    const shown = many && !this._picOf(e) ? all.filter((x) => this._picOf(x)).pop() || e : e, pic = this._picOf(shown);
    const soon = !pic && shown.pics.some((p) => ours(p) && !isEntity(p) && this._pics.has(p) && this._pics.get(p).url === void 0);
    const [t, rest] = here(many ? all : [e], !!pic || soon, tz, full), [hour2, own] = caption(shown, tz, o), what = many || lone ? own : rest, at2 = many ? hour2 : "";
    const when2 = (many ? all[0] : e).old ? label(many ? all[0] : e, false, tz, full)[0].split(" \xB7 ")[0] : many ? hoursOn(all[0].after || all[0].t, all[all.length - 1].t, now, tz, full) : e.after ? hoursOn(e.after, e.t, now, tz, full) : hourOn(e.t, now, tz, full);
    if (pic) return { t, when: when2, many, act: "", s: { say: "", keys: [], shot: { ...pic, what: own, line: what ? `${at2 ? `<b>${esc(at2)}</b> ` : ""}${esc(what)}` : "", open: ours(shown.path), of: shown.key } } };
    const act = ours(e.path) ? ' data-act="event"' : isEntity(e.open) && this._hass.states[e.open] ? ` data-act="open" data-k="${esc(e.open)}"` : "", line = `${at2 ? `<b>${esc(at2)}</b> \xB7 ` : ""}${esc(what)}`;
    return { t, when: when2, many, act, s: what ? { say: act && (many || lone) ? `<button class="u"${act}>${line}</button>` : line, keys: [] } : null };
  }
  /** What the screen would have said then; or what the finger found there on the line (held: a mark of the day, at: a thing of the trip). */
  _earlier(said, T, now, o, held, at2 = null) {
    const tr = this._trip, w = this._world, tz = w.tz, e = held || at2, calm2 = said.tone === "calm" || e?.kind === "danger", it = e && this._there(e, now, o, !calm2), quiet2 = !!tr && !e && calm2, st = standing(said, w);
    const t = it && calm2 ? it.t : quiet2 ? told(until(this._news, T), !said.blind, tz, { ...o, now }) : text(said.hero);
    let h = this._head(it ? it.when : tr ? hourOn(T, now, tz, o) : clock(T, tz, o), [!tr && said.who ? said.who.replace(/ since .*$/, "").replace(/^Out$/, "Nobody home") : "", tr && !it?.many ? st.lit : "", said.loose.some((f) => f.group === "cold") ? "" : tr ? st.heat.split(" ")[0] : st.heat], ["now", "Back"]);
    h += `<h1 class="${cut(t, it && calm2 || quiet2 && !/ quiet\.$/.test(t) ? "note" : said.tone)}">${it && calm2 ? it.act ? `<button${it.act}>${esc(t)}</button>` : esc(t) : quiet2 ? esc(t) : this._parts(said.hero, "then")}</h1>`;
    if (said.why && !(tr && e)) h += `<p class="why">${tied(esc(said.why))}</p>`;
    if (said.body.length && !e && !tr) h += `<p class="body">${esc(text(said.body))}</p>`;
    if (e || tr) return [h, it ? it.s : null];
    const box = said.package?.path && Math.abs(said.package.since - T) <= SNAP;
    return [h, box ? { say: "", keys: [{ label: "See the package", act: "package" }] } : null];
  }
  /**
   * The line over a screen that is not live: the house is being read again, or it is not connected. That is written
   * only after a moment, so that opening the app flashes no warning; "last heard" is when anything last arrived.
   */
  _stood(alarm, o) {
    const st = this._stale;
    if (!this._dead()) return `<div class="when">Reading the house</div>`;
    return `<div class="when">Not connected${st.T ? ` \xB7 last heard ${esc(since(st.T, Date.now() / 1e3, this._world.tz, o))}` : ""}</div>`;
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
    h += `<h1 class="${cut(hero, said.tone)}">${said.tone === "calm" && !at2 ? `<button data-act="proof">${esc(hero)}</button>` : this._parts(said.hero, st ? "then" : "hero")}</h1>`;
    if (said.tone === "note" && said.why) h += `<p class="why">${tied(esc(v.open === "checked" && said.because ? [said.why, said.because].filter((x) => x && x !== said.odd).join(" ") : said.why))}</p>`;
    if (v.open === "list") h += this._list(said);
    else if (said.body.length) h += `<p class="body">${this._parts(said.body, st ? "then" : "body")}</p>`;
    if (v.open === "checked") h += this._checked(said);
    if (st || this._hass.connected === false) return [h, null];
    return [h, this._offerNow(said, nx, one, now, o)];
  }
  /** What stands in the one place for buttons: the danger's, the touched word's, the fix, or what is usually done about now. */
  _offerNow(said, nx, one, now, o) {
    if (this._pick !== null && said.tone !== "alarm") {
      const e = this._events.find((x) => x.key === this._pick);
      if (e) return this._shot(e, false, this._world.tz, o);
    }
    const v = this._view, go = said.go && said.go.calls.length ? { label: said.go.label, calls: said.go.calls, ask: said.go.calls.some((c) => c.ask) } : null;
    if (said.tone === "alarm") return { say: "", after: `${go ? "" : `${esc(said.does || "The house has nothing it can shut off for this.")} `}<button class="u" data-act="silence">Silence for 10 minutes</button> \xB7 <button class="u" data-act="handled">It\u2019s handled</button>`, keys: go ? [go] : [] };
    if (one) return { say: `${this._name(one)} ${this._words(one)}`.trim(), keys: one.keys, step: one.step, picture: one.picture };
    if (v.open === "list") return v.note ? { say: "", keys: [] } : null;
    const m = this._trip?.out ? null : nx.offer, offer = m ? { label: cap(m.name), move: m.entity, ask: true, quiet: true, does: m.does } : null, unusual = m && `Usually around ${esc(clock(about(m.t), this._world.tz, { ...o, ampm: false }))}`;
    if (go) return { say: esc(said.does), keys: [go] };
    if (offer) return { say: said.does ? esc(said.does) : unusual, link: ["offer-skip", isNight(now, this._world.tz) ? "Not tonight" : "Not today", m.entity], keys: [offer] };
    if (said.does) return { say: esc(said.does), keys: [] };
    if (said.package?.path && said.tone === "calm") return { say: "", keys: [{ label: "See the package", act: "package", quiet: true }] };
    return v.note ? { say: "", keys: [] } : null;
  }
  _slot(s, off) {
    const v = this._view;
    if (!s) {
      this._shown = null;
      return "";
    }
    const armed = s.keys.find((k) => v.armed === this._id(k));
    let say2 = v.note ? s.after ? "" : esc(v.note) : armed?.does ? esc(cap(armed.does)) : s.say, link = v.note ? v.more : s.link;
    let h = s.picture ? this._picture(s.picture) : "";
    if (s.shot?.id !== this._shown?.id) this._shown = { id: s.shot?.id, was: this._shown?.url };
    if (s.shot) {
      const was = this._shown.was;
      this._shown.url = s.shot.url;
      h = `<button class="shot" data-act="event" aria-label="${esc(s.shot.what)}"${s.shot.of ? ` data-k="${esc(s.shot.of)}"` : ""}${was ? ` style="background-image:url(&quot;${esc(was)}&quot;)"` : ""}${s.shot.open ? "" : " disabled"}><img src="${esc(s.shot.url)}" data-pic="${esc(s.shot.id)}" alt=""></button>`;
    }
    const li = link ? -1 : s.keys.findIndex((k) => k.link), lk = s.keys[li], busy = lk && this._doing(lk);
    if (say2 || link || lk) h += `<div class="cap${/class="u n"/.test(say2 || "") ? " names" : ""}"><span>${tied(say2 || "")}</span>${link ? `<button data-act="${esc(link[0])}" data-k="${esc(link[2] || "")}">${esc(link[1])}</button>` : lk ? `<button data-act="do" data-k="${li}"${busy || off ? " disabled" : ""}>${esc(busy || lk.label)}</button>` : ""}</div>`;
    if (s.step) {
      const t = this._temp(s.step), air = s.step.air;
      h += `<div class="row"><button class="go quiet s" data-act="less" aria-label="${air ? "Less air" : "Cooler"}">\u2212</button><span class="go quiet t" aria-live="polite">${t}${air ? " %" : "\xB0"}</span><button class="go quiet s" data-act="more" aria-label="${air ? "More air" : "Warmer"}">+</button></div>`;
    }
    if (s.keys.some((k) => k !== lk)) h += `<div class="row">${s.keys.map((k, i) => {
      if (k === lk) return "";
      const a = k === armed, at2 = this._doing(k);
      return `<button class="go${k.quiet ? " quiet" : ""}${a ? " armed" : ""}" data-act="do" data-k="${i}"${at2 || off ? " disabled" : ""}>${esc(at2 || (a ? k.move ? "Tap again to start" : `Tap again to ${lower(k.label)}` : k.label))}</button>`;
    }).join("")}</div>`;
    if (s.after) h += `<div class="does">${v.note ? `${esc(v.note)} ` : ""}${s.after}</div>`;
    return h;
  }
  _picture(camera) {
    const pic = this._hass.states[camera]?.attributes?.entity_picture;
    if (!ours(pic)) return "";
    return `<button class="clip" data-act="package" aria-label="The picture of the package"><img src="${esc(pic)}" alt=""></button>`;
  }
  /** The day: thick while somebody was home, amber where something was left too long, and the names of what comes next. */
  _line(said, nx, now, T, live, o) {
    const root = this.shadowRoot, w = this._world, line = root.querySelector(".line"), tz = w.tz;
    const start = this._dayStart(now), end = start + 86400, share = (t) => Math.min(1, Math.max(0, (t - start) / 86400)), width = this._box.width || 338, past2 = this._marks;
    const open = live ? [...said.loose, ...said.alarm].filter((l) => l.since !== null) : [];
    const amber = this._amber(now, open.length > 0, now), soon = nx.soon.filter((s) => s.t > now + 240 && s.t <= end);
    const groups = gather(past2.map((e) => share(e.on) * width), share(now) * width - CLEAR, DOT), home = [];
    for (const g2 of groups) for (const i of g2.of) home[i] = g2.x;
    const zoom = this._stretch(past2.map((e, i) => ({ key: e.key, t: e.on, x: home[i] })), amber, { start, end, width, apart: BESIDE2, lead: DOT / 2, tail: DOT / 2, now, clear: CLEAR + DOT / 2 }), at2 = zoom ? zoom.at : (t) => share(t) * width;
    const pc = (x2) => `${(Math.min(width + 60, Math.max(-60, x2)) / width * 100).toFixed(2)}%`, X = (t) => pc(at2(t)), on = (x2) => x2 > -DOT && x2 < width + DOT;
    const seg = (from, to, cls) => {
      if (!(to > from)) return "";
      if (!zoom) return `<div class="seg ${cls}" style="left:${X(from)};width:${((share(to) - share(from)) * 100).toFixed(2)}%"></div>`;
      const x2 = at2(from), y = at2(to);
      return y > -20 && x2 < width + 20 ? `<div class="seg ${cls}" style="left:${pc(x2)};width:calc(${pc(y)} - ${pc(x2)})"></div>` : "";
    };
    let m = `<div class="track"></div>`;
    for (const s of homeBand(w, start, now)) m += seg(s.from, s.to, s.out ? "out" : "in");
    for (const [a, b] of amber) m += seg(a, b, "late");
    if (said.package && said.package.since >= start && live && !past2.some((e) => e.kind === "package" && Math.abs(e.on - said.package.since) <= SNAP)) m += `<div class="dot was" style="left:${X(said.package.since)}"></div>`;
    this._dots = [];
    if (zoom) past2.forEach((e, i) => {
      if (on(zoom.ev[i])) {
        this._dots.push({ key: e.key, t: e.on, x: zoom.ev[i] });
        m += `<div class="dot was came" style="left:${pc(zoom.ev[i])}"></div>`;
      }
    });
    else for (const g2 of groups) {
      const n = g2.of.length;
      g2.of.forEach((i, k) => this._dots.push({ key: past2[i].key, t: past2[i].on, dot: n > 1 ? g2.of.map((j) => past2[j].key) : null, x: g2.x + (n > 1 ? (k / (n - 1) - 0.5) * DOT : 0) }));
      m += `<div class="dot was came" style="left:${(g2.x / width * 100).toFixed(2)}%"></div>`;
    }
    for (const s of soon) if (on(at2(s.t))) m += `<div class="dot" style="left:${X(s.t)}"></div>`;
    const names = [];
    if (live && said.tone !== "alarm" && this._drag === null) {
      const size = (t) => t.length * 6.4, first = nx.first;
      const list2 = [...(first ? soon.filter((s) => s.say === first.say) : []).slice(0, 1), ...soon.filter((s) => s.say !== first?.say && s.t > (soon.find((x2) => x2.say === first?.say)?.t ?? 0))].map((s) => ({ s, at: s.kind === "set" ? clockWord(s.t, tz, { ...o, ampm: false }) : `around ${clock(about(s.t), tz, { ...o, ampm: false })}`, say: s.say.replace(/^the /, "") }));
      for (const { i, left } of fit(list2.map((l) => ({ x: share(l.s.t) * width, width: size(`${l.say} ${l.at}`) })), 0, width)) {
        const wide = size(`${list2[i].say} ${list2[i].at}`), right = left + wide >= width - 1;
        names.push(right ? [width - wide, width] : [left, left + wide]);
        m += `<div class="name${right || !left ? "" : " mid"}" style="${right ? "right:0" : left ? `left:${(left + wide / 2).toFixed(0)}px` : "left:0"}">${esc(list2[i].say)} <s>${esc(list2[i].at)}</s></div>`;
      }
    }
    this._set(root.querySelector(".marks"), m);
    const f = this._finger(width);
    const free = f === null ? null : this._clearOf(now, f, start, end, width), box = said.package?.since;
    const dot = live ? null : this._dots.find((d) => d.key === this._held), x = f === null ? dot ? dot.x : at2(T) : this._ride(f, width, [
      // (a dot stands clear of now: the ring goes where it is drawn)
      ...this._dots.filter((d) => free(d.t)).map((d) => ({ x: d.x, reach: NEAR3 })),
      ...[...soon.map((s) => s.t), ...box >= start ? [box] : []].map((t) => ({ x: at2(t), reach: NEAR3 })),
      { x: at2(now), reach: NEAR3 }
    ]);
    this._knob(x, width, f !== null || dot ? "lens small" : live && !this._stale ? open.length ? "late" : "" : "away", f !== null ? "finger" : live ? "now" : "past", zoom);
    this._ends(zoom);
    const hours = o.h12 ? ["6 am", "noon", "6 pm", "midnight"] : ["06:00", "12:00", "18:00", "00:00"];
    if (hourOf(start, tz) === 18) hours.push(...hours.splice(0, 2));
    const under = (t, i) => {
      const half = t.length * 3.3, a = i ? i * width / 4 - half : 0;
      return names.some(([b, c]) => a < c + 8 && a + 2 * half > b - 8);
    };
    this._set(root.querySelector(".hours"), zoom && zoom.k > 0.5 ? this._under(this._fine(zoom, width, tz, o, () => o.h12 ? "midnight" : "00:00"), width, 2 * zoom.k - 1) : hours.map((t, i) => under(t, i) ? "" : `<span class="${i ? "" : "first"}" style="left:${i * 25}%${zoom ? `;opacity:${(1 - 2 * zoom.k).toFixed(2)}` : ""}">${t}</span>`).join(""));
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
  _stretch(things, amber, { start, end, width, apart: apart2, lead, tail, now = null, clear = 0 }) {
    const z = this._zoom, u = Math.min(1, Math.max(0, (performance.now() - z.at) / GROW)), k = z.on ? ease(u) : 1 - ease(u);
    z.k = k;
    this._map = null;
    if (u < 1) this._refresh(true);
    else if (!z.on && z.sync) {
      z.sync = false;
      setTimeout(() => {
        if (this._drag !== null && !this._zoom.on) {
          this._stop = null;
          this._at = null;
          this._scrubTo(this._x, performance.now());
        }
      }, 0);
    }
    if (!k) return null;
    if (z.last) z.b = end;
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
    const list2 = pts.filter((p) => p.t >= a && p.t <= b), is = (p) => p.ev !== void 0, within = (e, m) => e.ord === 3 * m.am + 1;
    const gap = (p, q) => !p ? a <= start && is(q) ? lead : 0 : !q ? b >= end && is(p) ? tail : 0 : is(p) && is(q) ? apart2 : p.now || q.now ? is(p) || is(q) ? clear : 0 : !is(p) && !is(q) ? p.am === q.am ? WIDE : 4 : (is(p) ? within(p, q) : within(q, p)) ? apart2 - 4 : apart2 / 2;
    if (list2.length) {
      const gaps = [];
      for (let i2 = 0; i2 <= list2.length; i2++) gaps.push(gap(list2[i2 - 1], list2[i2]));
      let last2 = list2.length - 1;
      while (last2 >= 0 && !is(list2[last2])) last2--;
      if (b >= end && last2 >= 0 && last2 < list2.length - 1) gaps[last2 + 1] = Math.max(gaps[last2 + 1], tail - gaps.slice(last2 + 2).reduce((p, q) => p + q, 0));
      const need = gaps.reduce((p, q) => p + q, 0), free = gaps[0] + gaps[gaps.length - 1];
      if (need > FILL * width && need > free) {
        const cut2 = Math.max(0, FILL * width - free) / (need - free);
        for (let i2 = 1; i2 < gaps.length - 1; i2++) gaps[i2] *= cut2;
      }
      const x = z.pin.x * (width / (z.pin.w || width));
      let i = z.pin.key !== void 0 ? list2.findIndex((p) => is(p) && things[p.ev].key === z.pin.key) : -1;
      if (i < 0 && z.pin.t !== void 0) {
        i = list2.findIndex((p2) => p2.t > z.pin.t);
        if (i < 0) i = list2.length;
        const g2 = gaps[i], p = list2[i - 1], q = list2[i], left = Math.max(0, x - (p ? p.to : 0)), right = Math.max(0, (q ? q.to : width) - x), of = left + right;
        list2.splice(i, 0, { t: clip(z.pin.t), x: px(clip(z.pin.t)), to: x });
        gaps.splice(i, 1, ...!p ? [0, Math.max(0, g2 - x)] : !q ? [Math.max(0, g2 - (width - x)), 0] : of ? [g2 * left / of, g2 * right / of] : [g2 / 2, g2 / 2]);
      }
      spread(list2.map((p) => p.to), gaps, width, i >= 0 ? { i, x, tight: TIGHT } : null).forEach((v, j) => {
        list2[j].to = v;
      });
    }
    const all = [{ t: start, x: 0, to: wide(start) }, ...pts.filter((p) => p.t < a), { t: a, x: px(a), to: 0 }, ...list2, { t: b, x: px(b), to: width }, ...pts.filter((p) => p.t > b), { t: end, x: width, to: wide(end) }];
    const ev = [], am = amber.map(() => [0, 0]), xs = [];
    for (const p of all) {
      const v = p.x + k * (p.to - p.x);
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
  _under(list2, width, seen2) {
    return list2.map(({ x, text: text2 }) => `<span class="${x >= width ? "last" : ""}" style="${x >= width ? "right:0" : `left:${(x / width * 100).toFixed(2)}%`};opacity:${seen2.toFixed(2)}">${esc(text2)}</span>`).join("");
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
    const knob = this.shadowRoot.querySelector(".knob"), was = this._knobWas, turn = was && was.who !== who && was.width === width && !!knob.animate && !calm(), seen2 = turn ? parseFloat(getComputedStyle(knob).translate) || 0 : 0, off = how === "gone" || zoom && (x < -1 || x > width + 1);
    knob.className = `knob${how ? ` ${how}` : ""}`;
    knob.style.left = `${(x / width * 100).toFixed(2)}%`;
    knob.style.opacity = off ? "0" : "";
    if (turn && !off && Math.abs(was.x + seen2 - x) > 1) knob.animate([{ translate: `${(was.x + seen2 - x).toFixed(1)}px` }, { translate: "0px" }], { duration: 200, easing: "cubic-bezier(.2,.7,.3,1)" });
    this._knobWas = off ? null : { x, who, width };
  }
  /** What is shown (key) grows to its size on the line, and shrinks back when it is let go: nothing there blinks under a finger. */
  _swell(key2) {
    const marks2 = this.shadowRoot.querySelector(".marks"), was = this._swelled, el = key2 === null ? null : marks2.querySelector(".ev.held"), left = el?.style.left;
    if ((was?.key ?? null) === key2) {
      if (was && el) was.left = left;
      return;
    }
    const size = (e) => getComputedStyle(e).scale, run2 = (e, from) => {
      if (e?.animate && from && !calm()) e.animate([{ scale: from }, { scale: size(e) === "none" ? "1" : size(e) }], { duration: 160, easing: "ease-out" });
    };
    this._swelled = key2 === null ? null : { key: key2, left, size: el ? size(el) : "" };
    if (was && was.left === left) return;
    if (el) run2(el, "1");
    if (was) run2([...marks2.children].find((e) => e.style.left === was.left && e.classList.contains("ev")), was.size);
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
    const room2 = width - (tr.out ? 24 : 0), chosen = l.length ? this._chosen() : -1, ring = chosen >= 0 && l.length > 1 && live && (this._pick !== null || said.tone === "calm"), groups = gather(l.map((e2) => share(e2.t) * width), room2, PIC);
    const home = [];
    for (const g2 of groups) for (const i of g2.of) home[i] = g2.x;
    const zoom = this._stretch(l.map((e2, i) => ({ key: e2.key, t: e2.t, x: home[i] })), amber, { start, end, width, apart: APART, lead: PIC / 2, tail: PIC / 2 + (tr.out ? 24 : 0) }), at2 = zoom ? zoom.at : (t) => share(t) * width;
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
    const x = f !== null ? this._ride(f, width, [
      ...this._spots.filter((s) => free(s.t)).map((s) => ({ x: s.x, reach: PIC * 0.75 })),
      ...amber.map(([a, b]) => [at2(a), at2(b)]).filter(([a, b]) => b - a < PIC / 2 && b > 0 && a < width).map(([a, b]) => ({ x: (a + b) / 2, reach: (b - a) / 2 + NEAR3 })),
      ...tr.out && (!zoom || this._zoom.last) ? [{ x: width, reach: PIC * 0.75 }] : []
    ]) : held ? spot : at2(T);
    const lens = f !== null || held;
    const seen_ = (e2) => e2.t <= (this._looked || 0) && !e2.going && !e2.cleared ? " seen" : "";
    const ev = (px, pic, sel, more, key2) => `<div class="ev${pic ? "" : " bare"}${more}${sel ? lens ? " sel held" : " sel" : ""}" style="left:${px.toFixed(1)}px" data-k="${esc(key2)}">${pic ? `<img src="${esc(pic.url)}" data-pic="${esc(pic.id)}" alt="">` : ""}`;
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
      m += `<div class="name mid at" style="left:${Math.min(width - half, Math.max(half, home[chosen])).toFixed(0)}px">${esc(t)}</div>`;
    }
    this._set(root.querySelector(".marks"), m);
    this._swell(lens && ring ? l[chosen].key : null);
    this._knob(x, width, lens ? "lens" : live ? tr.out ? this._stale ? "away" : open.length ? "late" : "" : "gone" : "away", f !== null ? "finger" : held ? `at ${this._pick}` : live ? "now" : "past", zoom);
    this._ends(zoom);
    const far = this._stale && tr.out ? { ...tr, out: false } : tr;
    this._set(root.querySelector(".hours"), zoom && zoom.k > 0.5 ? this._under([...this._fine(zoom, width - (this._zoom.last && far.out ? 34 : 0), w.tz, o, (d) => d.weekday.slice(0, 3)), ...this._zoom.last && far.out ? [{ x: width, text: "now" }] : []], width, 2 * zoom.k - 1) : ends(far, w.tz, { ...o, now }).map((t) => `<span class="${t.at === 0 ? "first" : t.at === 1 ? "last" : ""}" style="${t.at === 1 ? "right:0" : `left:${(t.at * 100).toFixed(1)}%`}${zoom ? `;opacity:${(1 - 2 * zoom.k).toFixed(2)}` : ""}">${esc(t.text)}</span>`).join(""));
    const e = l[chosen];
    line.setAttribute("aria-valuetext", !live ? clock(T, w.tz, o) : e ? label(e, false, w.tz, { ...o, now }).join(", ") : `Now, ${clock(now, w.tz, o)}`);
  }
  /** "All is well." unfolded: what was looked at, and what it showed. */
  _checked(said) {
    const live = !this._stale;
    let h = `<ul class="list">`;
    if (said.people && (!said.who || /^\d/.test(said.who))) h += `<li><em>\xB7</em><span>${esc(said.people)}</span></li>`;
    for (const r of said.checked) {
      if (r.name === "Inside" || r.name === "Seen" || r.name === "In order" && !r.ok && !r.more?.length) continue;
      h += `<li class="${r.ok ? "" : "no"}"><em>${r.blind ? "?" : r.ok ? "\u2713" : "!"}</em><span>${r.parts ? this._bits(r.parts, live) : tied(esc(cap(r.text)))}</span></li>`;
      for (const a of r.more || []) h += `<li><em>\xB7</em><span>${live ? `<button class="u" data-act="word" data-k="${esc(a.key)}">${esc(cap(a.text))}</button>` : esc(cap(a.text))}</span></li>`;
    }
    if (said.later) h += `<li><em>\xB7</em><span>${this._bits(said.wait, live)}</span></li>`;
    for (const n of this._trip ? [...this._moved?.notes || [], ...this._own?.notes || []] : []) h += `<li><em>\u2248</em><span>${tied(esc(n))}</span></li>`;
    if (this._doubt === "starting") h += `<li><em>?</em><span>Home Assistant is still starting.</span></li>`;
    if (!this._none && (!this._past || this._owed) && live) h += `<li><em>?</em><span>${this._loading || !this._failed ? "The home\u2019s history is still being read." : `The home\u2019s history could not be read. <button class="u" data-act="again">Read it again</button>`}</span></li>`;
    return `${h}</ul>`;
  }
  /** Every loose end, one row each. */
  _list(said) {
    return `<ul class="list">${said.loose.map((l) => `<li class="pick"><button class="row${this._view.sel === l.key ? " sel" : ""}" data-act="word" data-k="${esc(l.key)}"><b>${esc(bare3(l.name))}</b><span>${tied(esc(l.reason))}</span></button></li>`).join("")}</ul>`;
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
    if (act === "seen" && this._trip?.out) {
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
    else if (act === "always") return this._teachIt(this._store.normal(hass, k, band(hourOf(now, w.tz)), now), `Always fine ${{ n: "at night", d: "by day", e: "in the evening" }[band(hourOf(now, w.tz))]}, while someone is home.`);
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
    }, 8e3);
    this._refresh();
  }
  /** One call of a fix, as a service of Home Assistant. */
  _call(c) {
    const hass = this._hass, u = this._world.byKey.get(c.key), e = c.entity;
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
      if (u) w.pressed(u, Date.now() / 1e3);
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
      this._note(!bad.length ? `${outcome(x.calls, true)}, ${clock(Date.now() / 1e3, w.tz, { h12: w.opts.h24 !== true, ampm: false })}.` : bad.length === 1 && bad[0].code ? `${bare3(bad[0].name)} asks for its code.` : `${outcome(bad, false)}.`);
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
    return t - this._goAt >= SETTLE2;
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
      return this._teachIt(this._store.hush(hass, key2, now, until2), night ? "Left until morning." : "Left until this evening.", k.always ? ["always", k.always, key2] : null);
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
    const value = Math.round(Math.min(s.max, Math.max(s.min, this._temp(s) + by * s.step)) * 100) / 100, was = v.temp && v.temp.entity === s.entity && v.temp.side === s.side && v.temp.air === !!s.air ? v.temp : null;
    clearTimeout(v.temp?.timer);
    v.temp = { entity: s.entity, side: s.side, air: !!s.air, value, asked: was?.sent ? was.value : was?.asked, at: performance.now(), timer: setTimeout(() => this._sendTemp(), 900) };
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
var SETTLE3 = 1e3;
function entitiesOf(r) {
  const out = {}, cats = r?.entity_categories || {};
  for (const e of r?.entities || []) out[e.ei] = { entity_id: e.ei, device_id: e.di, area_id: e.ai, labels: e.lb || [], translation_key: e.tk, platform: e.pl, entity_category: e.ec !== void 0 ? cats[e.ec] : void 0, name: e.en, hidden: e.hb, has_entity_name: e.hn, display_precision: e.dp, icon: e.ic };
  return out;
}
var byKey = (list2, key2) => Object.fromEntries((list2 || []).map((x) => [x[key2], x]));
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
    }, SETTLE3);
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
var AGAIN3 = [5, 10, 20, 40, 60];
var SETTLE4 = 2e3;
var short = (s, n = 255) => s.length > n ? `${s.slice(0, n - 1)}\u2026` : s;
function run({ url, api, token, sensor = "sensor.simple_status", dashboard = "", dir = null, dry = false, log = () => {
}, said = () => {
}, Socket = globalThis.WebSocket, fetch = globalThis.fetch, again = AGAIN3, settle = SETTLE4 } = {}) {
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
  let stopped = false, link = null, house = null, last2 = null, sent = "", sending = false, owed = false, flight = null, retry = null, calm2 = null, opts = null, first, gaveUp, timer = null, looking = null;
  const ready = new Promise((ok) => {
    first = ok;
  }), refused = new Promise((ok) => {
    gaveUp = ok;
  });
  const bodyOf = (r) => JSON.stringify({ state: short(r.state), attributes: { friendly_name: NAME, icon: ICON[r.tone] || ICON.calm, tone: r.tone, people: r.people, detail: r.detail, next: r.next } });
  const post = (body, wait = 15e3) => fetch(`${api}/states/${sensor}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(wait) }).then((r) => {
    if (!r.ok) throw new Error(`Home Assistant answered ${r.status}`);
  });
  async function write(force = false) {
    if (!last2 || stopped) return;
    if (sending) {
      owed ||= force;
      return;
    }
    const body = bodyOf(last2);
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
    if (stopped) return;
    if (!done) {
      if (link?.open) {
        retry = setTimeout(() => write(true), 5e3);
        retry.unref?.();
      }
      return;
    }
    const more = owed;
    owed = false;
    if (more || bodyOf(last2) !== sent) write(more);
  }
  card.addEventListener("simple-status-report", (e) => {
    last2 = e.detail;
    log(`${last2.state}${[last2.people, last2.detail, last2.next].filter(Boolean).map((x) => `  \xB7  ${x}`).join("")}`);
    said(last2);
    first(last2);
    clearTimeout(calm2);
    if (last2.tone === "alarm" || !settle) write();
    else {
      calm2 = setTimeout(write, settle);
      calm2.unref?.();
    }
  });
  async function follow() {
    const l = link;
    const found = await options(l, dashboard);
    if (l !== link || stopped) return;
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
    card.setConfig(found.options);
  }
  async function once() {
    link = new Link(url, token, { Socket });
    await link.connect();
    const l = link, h = house = new House(l, () => {
      if (l === link && !stopped) card.hass = h.hass();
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
    if (last2) {
      sent = "";
      clearTimeout(calm2);
      if (last2.tone === "alarm" || !settle) write(true);
      else {
        calm2 = setTimeout(() => write(true), settle);
        calm2.unref?.();
      }
    }
    await l.closed;
    h.stop();
    if (!stopped) {
      card.hass = h.hass(false);
      log("The connection to Home Assistant closed.");
    }
  }
  (async () => {
    for (let n = 0; !stopped; ) {
      const began = Date.now();
      try {
        await once();
      } catch (e) {
        if (e instanceof Refused) {
          log(`Home Assistant does not accept the token (${e.message}). Stopping.`);
          stopped = true;
          gaveUp();
          break;
        }
        if (!stopped) log(`Not connected: ${e.message}`);
        link?.close();
        house?.stop();
        if (house && !stopped && card.isConnected) try {
          card.hass = house.hass(false);
        } catch (_) {
        }
      }
      if (stopped) break;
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
    async stop(gone = true) {
      if (stopped && !link) return;
      stopped = true;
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
      if (gone && !dry && sent && link?.open) try {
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
