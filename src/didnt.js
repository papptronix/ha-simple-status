// Why something did not happen. Home Assistant keeps the last runs of every automation and script, with the condition each
// of them stopped at; here that becomes a line: "Kitchen lights stayed off: the automation runs only before sunset".
// Three questions, asked only when what was checked is opened: what should have come on just now, what is usually on by
// now and was not, and what should have gone off, been locked or closed by itself and was not. Fixed rules, as everywhere:
// a reason that cannot be read is not guessed. Home Assistant answers these questions to administrators only; for everyone else the
// second one is told without its reason.
import { clock, midnight } from "./clock.js";
import { daysLike, ENOUGH } from "./usual.js";
import { known, norm, the } from "./world.js";

const JUST = 600;   // s: what stopped this short a while ago is what somebody standing in the dark asks about
const LOOKS = 14;   // runs looked at in one asking, the newest
const RULES = 40;   // rules read for the things that are missed or left on
const CALLS = 8;    // scripts read for one rule
const MOST = 3;     // lines
const AGAIN = 600;  // s: how long a rule is taken as it was read
const PLUMBING = /^(?:time pattern|Home Assistant (?:starting|stopping))/; // a look on a schedule or at a start: nobody waited for it
const LATELY = 4 * 86400; // s: an automation that saw to it within these days is the one that usually does
const DID = { on: "off", off: "on", lock: "unlocked", close: "open" }; // what should have been done -> how it stayed
const list = (v) => (Array.isArray(v) ? v : v === undefined || v === null || v === "" ? [] : typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [v]);
const isId = (e) => typeof e === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(e);
const plural = (n) => /(?:lights|lamps|doors|windows|blinds|shades|curtains|speakers)$/i.test(n);
const words = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
const sentence = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);

// ---- what a rule would do ---------------------------------------------------------------------------------------------
const VERB = { turn_on: "on", turn_off: "off", lock: "lock", close_cover: "close", media_play: "on" }; // (not play_media: most of what that plays is an announcement)
const THINGS = new Set(["light", "switch", "fan", "humidifier", "media_player", "lock", "cover", "homeassistant"]);
const condition = (c) => typeof c === "string" ? { condition: "template", value_template: c } : ["and", "or", "not"].reduce((x, k) => (x && typeof x === "object" && x.condition === undefined && x[k] !== undefined ? { condition: k, conditions: x[k], alias: x.alias } : x), c);
const conditional = (a) => typeof a === "string" || (!!a && typeof a === "object" && (a.condition !== undefined || ["and", "or", "not"].some((k) => k in a)));

/** The entities a target names: by themselves, by room, floor, label or device. A template is not guessed at. ids: Home Assistant's own number of an entity -> its name. */
function aimed(hass, domain, a, ids = {}) {
  const t = { ...(a.data && typeof a.data === "object" ? a.data : {}), ...(a.target && typeof a.target === "object" ? a.target : {}), ...(a.entity_id ? { entity_id: a.entity_id } : {}), ...(a.type && a.device_id ? { device_id: undefined } : {}) };
  const reg = hass.entities || {}, out = new Set(), fits = (e) => (domain === "homeassistant" ? THINGS.has(e.split(".")[0]) : e.startsWith(`${domain}.`));
  const add = (test) => { for (const e of Object.keys(hass.states || {})) if (fits(e) && !reg[e]?.hidden && !reg[e]?.entity_category && test(reg[e] || {}, hass.devices?.[reg[e]?.device_id] || {})) out.add(e); };
  for (const x of list(t.entity_id)) { const e = ids[x] || x; if (e === "all") add(() => true); else if (isId(e) && fits(e)) out.add(e); }
  const room = (r, d) => r.area_id || d.area_id;
  for (const x of list(t.area_id)) add((r, d) => room(r, d) === x);
  for (const x of list(t.floor_id)) add((r, d) => hass.areas?.[room(r, d)]?.floor_id === x);
  for (const x of list(t.device_id)) add((r) => r.device_id === x);
  for (const x of list(t.label_id)) add((r, d) => [...(r.labels || []), ...(d.labels || []), ...(hass.areas?.[room(r, d)]?.labels || [])].includes(x));
  return [...out];
}

/**
 * What a rule would do to the things of the house: [{ how: on | off | lock | close, ents, scene, path, gates }].
 * gates: the conditions on the way there, in order, each as { path, c } (path: where a run keeps what came of it).
 * A rule that keeps how things are to put them back afterwards only blinks with them: nothing of it is missed.
 * scripts: { entity: config } of the scripts it may call, one deep; one that is not among them is told as { how: "script", script }.
 */
export function effects(hass, config, { root = "action", ids = {}, scripts = {} } = {}) {
  const out = [], all = config?.[`${root}s`] ?? config?.[root];
  if (!all || /"(?:action|service)":"scene\.create"/.test(JSON.stringify(all))) return out;
  const scene = (e, path, gates) => { if (isId(e) && !/(?:^|_)off(?:_|$)/.test(e.split(".")[1]) && !/\boff\b/i.test(hass.states?.[e]?.attributes?.friendly_name || "")) out.push({ how: "on", ents: [], scene: e, path, gates }); };
  const script = (e, path, gates) => { if (!scripts[e]) { if (isId(e)) out.push({ how: "script", ents: [], script: e, path, gates }); return; } for (const x of effects(hass, scripts[e], { root: "sequence", ids })) if (!x.gates.length) out.push({ ...x, script: e, path, gates }); };
  const walk = (seq, at, before) => {
    const gates = before.slice();
    (Array.isArray(seq) ? seq : [seq]).forEach((a, i) => {
      const path = `${at}/${i}`, here = gates.slice();
      if (!a || a.enabled === false) return;
      if (conditional(a)) { gates.push({ path, c: a }); return; }
      if (typeof a !== "object") return;
      const conds = (v, p) => (Array.isArray(v) ? v : [v]).filter((c) => c !== undefined).map((c, k) => ({ path: `${p}/${k}`, c }));
      if (a.if !== undefined) { walk(a.then || [], `${path}/then`, [...here, ...conds(a.if, `${path}/if/condition`)]); if (a.else) walk(a.else, `${path}/else`, [...here, { path: `${path}/else`, other: true }]); return; }
      if (a.choose !== undefined) { list(a.choose).forEach((o, k) => walk(o?.sequence || [], `${path}/choose/${k}/sequence`, [...here, ...conds(o?.conditions, `${path}/choose/${k}/conditions`)])); if (a.default) walk(a.default, `${path}/default`, [...here, { path: `${path}/default`, other: true }]); return; }
      if (a.repeat?.sequence) return walk(a.repeat.sequence, `${path}/repeat/sequence`, here);
      if (a.parallel) return list(a.parallel).forEach((p, k) => walk(p?.sequence || [p], `${path}/parallel/${k}/sequence`, here));
      if (a.sequence) return walk(a.sequence, `${path}/sequence`, here);
      if (a.scene) return scene(a.scene, path, here);
      const act = a.action ?? a.service ?? (a.device_id && a.domain && a.type ? `${a.domain}.${a.type}` : null);
      if (typeof act !== "string") return;
      const [d, s] = act.split(".");
      if (d === "scene" && s === "turn_on") return list(a.target?.entity_id ?? a.entity_id ?? a.data?.entity_id).forEach((e) => scene(ids[e] || e, path, here));
      if (d === "script") return (s === "turn_on" ? list(a.target?.entity_id ?? a.entity_id ?? a.data?.entity_id) : [act]).forEach((e) => script(e, path, here));
      if (!VERB[s] || !THINGS.has(d) || (s === "turn_on" && [a.data?.brightness, a.data?.brightness_pct].some((v) => v === 0))) return; // (at no brightness a lamp goes off)
      const ents = aimed(hass, d, a, ids);
      if (ents.length) out.push({ how: VERB[s], ents, path, gates: here });
    });
  };
  walk(all, root, []);
  return out;
}

// ---- why it stopped ---------------------------------------------------------------------------------------------------
const last = (trace, path) => { const l = trace?.[path]; return Array.isArray(l) ? l[l.length - 1] : null; };
/** The parts of a condition that made it what it was: [{ c, r }] (r: what came of it), down to single ones. no: inside a "not" (there it is what was so that stopped the rule). */
function leaves(trace, c0, path, no = false) {
  const c = condition(c0), kind = c?.condition, el = last(trace, path);
  if (!c || c.enabled === false) return [];
  if (kind === "and" || kind === "or" || kind === "not") {
    const inner = no !== (kind === "not"), found = list(c.conditions).map((x, i) => [x, `${path}/conditions/${i}`]).filter(([, p]) => last(trace, p)?.result?.result === inner);
    const l = (kind === "and" && !no ? found.slice(0, 1) : found).flatMap(([x, p]) => leaves(trace, x, p, inner));
    return l.length ? l : c.alias ? [{ c: { alias: c.alias }, r: {}, no }] : [];
  }
  const each = list(c.entity_id).map((e, i) => ({ c: { ...c, entity_id: e }, r: last(trace, `${path}/entity_id/${i}`)?.result || (i ? null : el?.result), no })).filter((x) => x.r && x.r.result === no);
  return each.length ? each : [{ c, r: el?.result || {}, no }];
}
/**
 * What kept a run from doing this: [{ c, r, no }] | "error" | "busy" | "told" (it did ask for it) | null: nothing that can be said.
 */
export function stopped(run, fx, root = "action") {
  const how = run.script_execution, trace = run.trace || {};
  if (/^failed_(?:single|max_runs)$/.test(how)) return "busy";
  const own = list(run.config?.conditions ?? run.config?.condition).map((c, i) => ({ path: `condition/${i}`, c }));
  const at = last(trace, fx.path);
  if (at) return at.error ? "error" : "told";
  for (const g of [...(root === "action" ? own : []), ...fx.gates]) { if (g.other) return null; if (last(trace, g.path)?.result?.result === false) { const l = leaves(trace, g.c, g.path); return l.length ? l : null; } if (last(trace, g.path)?.error) return "error"; }
  return how === "error" ? "error" : null;
}

// ---- in words ---------------------------------------------------------------------------------------------------------
const OPEN = ["open", "closed"], CLASS = { door: OPEN, garage_door: OPEN, window: OPEN, opening: OPEN, lock: ["unlocked", "locked"], moisture: ["wet", "dry"], battery: ["low", "not low"], plug: ["plugged in", "unplugged"], connectivity: ["connected", "not connected"] };
const SEES = new Set(["motion", "occupancy", "presence"]);
/** What a thing is called inside a sentence: the card's own word for it, else its name as it is written. */
function called(x, e) {
  const u = x.w.unitOf?.get(e), n = String(x.hass.states?.[e]?.attributes?.friendly_name || e).trim();
  return u && u.ents.length === 1 && u.kind !== "person" && /^the /.test(u.label || "") ? u.label : /:/.test(n) ? `“${n}”` : n; // (a name with a colon of its own, after the line's)
}
/** What an entity said at a moment, as far as that can be told. */
function then(x, e, t) {
  const s = x.hass.states?.[e];
  if (!s) return null;
  if (Date.parse(s.last_changed) / 1000 <= t + 1) return s.state;
  return x.w.raw?.get(e)?.length ? x.w.stateAt(e, t)[0] : null;
}
const number = (n) => (Number.isInteger(n) ? n : Math.abs(n) >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
/** "the back door was open", "House mode was Evening, not Night". want: the one state that was asked for, if it was one. */
function fact(x, e, state, want, attribute) {
  const d = e.split(".")[0], n = called(x, e), cls = x.hass.states?.[e]?.attributes?.device_class, be = plural(n) ? "were" : "was", plain = (s) => String(s).replace(/_/g, " ");
  if (state === undefined || state === null) return "";
  if (attribute) return typeof state === "object" ? "" : `the ${plain(attribute)} of ${n} ${be === "were" ? "was" : be} ${plain(state)}`;
  if (!known(state)) return `${n} ${be} not answering`;
  if (d === "zone" && /^\d+(\.0+)?$/.test(String(state))) { const k = +state, where = e === "zone.home" ? "home" : `at ${n}`; return k === 0 ? `nobody was ${where}` : k === 1 ? `someone was ${where}` : `${k} people were ${where}`; }
  if (d === "person" || d === "device_tracker") return `${n} was ${state === "home" ? "home" : state === "not_home" ? "out" : `at ${state}`}`;
  if (e === "sun.sun") return `the sun was ${state === "above_horizon" ? "up" : "down"}`;
  if (d === "binary_sensor" && SEES.has(cls)) return `${n} saw ${state === "on" ? "someone" : "nobody"}`;
  if (d === "binary_sensor" && CLASS[cls]) return `${n} ${be} ${CLASS[cls][state === "on" ? 0 : 1]}`;
  const two = ["on", "off"].includes(state) || ["lock", "cover"].includes(d);
  return `${n} ${be} ${plain(state)}${!two && typeof want === "string" && known(want) && want !== state && !isId(want) ? `, not ${plain(want)}` : ""}`;
}
function measured(x, e, value, r, attribute) {
  const v = Number(value), unit = attribute ? "" : x.hass.states?.[e]?.attributes?.unit_of_measurement || "", u = /^°/.test(unit) ? "°" : unit === "%" ? " %" : unit ? ` ${unit}` : "";
  if (e.startsWith("zone.")) return fact(x, e, value);
  if (!Number.isFinite(v)) return known(value) ? "" : fact(x, e, value ?? "unavailable");
  const low = r.wanted_state_above, high = r.wanted_state_below, want = low ?? high, w = Number(want), near = Number.isFinite(w) && number(w) === number(v), say = (n) => `${near ? Math.round(n * 100) / 100 : number(n)}${u}`;
  const n = called(x, e);
  return `${attribute ? `the ${String(attribute).replace(/_/g, " ")} of ${n}` : n} was ${say(v)}${want !== undefined && want !== null && Number.isFinite(w) ? `, not ${low !== undefined && low !== null ? "over" : "under"} ${say(w)}` : ""}`;
}
/** "21:30:00" -> "9:30 PM". */
function hour(v, h12) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? ""));
  if (!m) return "";
  const h = +m[1], mi = m[2];
  return h12 ? `${h % 12 || 12}${mi === "00" ? "" : `:${mi}`} ${h < 12 ? "AM" : "PM"}` : `${String(h).padStart(2, "0")}:${mi}`;
}
const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"], DAY = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
const ONLY = "the automation runs only ";
function onTime(x, c, r, no) {
  const min = (v) => { const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? "")); return m ? +m[1] * 60 + +m[2] : null; };
  let a = min(r.after ?? c.after), b = min(r.before ?? c.before); const now = min(r.now_time), A = hour(r.after ?? c.after, x.h12), B = hour(r.before ?? c.before, x.h12);
  if (a === 0) a = null;
  if (b !== null && b >= 1439) b = null;
  const inside = now === null || ((a === null || b === null || a < b) ? (a === null || now >= a) && (b === null || now < b) : now >= a || now < b), days = list(r.weekday ?? c.weekday);
  if ((no ? inside : !inside) && (a !== null || b !== null)) return a !== null && b !== null ? `${ONLY}${no ? `from ${B} to ${A}` : `from ${A} to ${B}`}` : `${ONLY}${(a !== null) !== no ? "after" : "before"} ${a !== null ? A : B}`;
  if (!days.length || days.length > 6) return "";
  const on = WEEK.filter((d) => days.includes(d) !== no), key = on.join();
  return `${ONLY}${key === "mon,tue,wed,thu,fri" ? "on weekdays" : key === "sat,sun" ? "on weekends" : `on ${words(on.map((d) => `${DAY[d]}s`))}`}`;
}
/** Sunrise and sunset: "only before sunset", "only from sunset to sunrise". An offset is part of it: "only from 30 min before sunset". */
function bySun(c, no) {
  const off = (v) => { if (v === undefined || v === null || v === "") return 0; if (typeof v === "number") return v; if (typeof v === "object") return (v.hours || 0) * 3600 + (v.minutes || 0) * 60 + (v.seconds || 0); const m = /^([-+]?)(\d+):(\d{2})(?::(\d{2}))?$/.exec(String(v).trim()); return m ? (m[1] === "-" ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60 + +(m[4] || 0)) : NaN; };
  const at = (what, o) => { const s = Math.round(Math.abs(o) / 60); return !s ? what : `${s % 60 === 0 ? `${s / 60} h` : `${s} min`} ${o < 0 ? "before" : "after"} ${what}`; };
  let { after, before } = c; const oa = off(c.after_offset), ob = off(c.before_offset);
  if ((!after && !before) || !Number.isFinite(oa) || !Number.isFinite(ob)) return "";
  let a = after && at(after, oa), b = before && at(before, ob);
  if (no) [a, b] = [b, a];
  const edge = (t, w) => (/^\d/.test(t) ? (w === "after" ? `from ${t}` : `until ${t}`) : `${w} ${t}`);
  return `${ONLY}${a && b ? `from ${a} to ${b}` : a ? edge(a, "after") : edge(b, "before")}`;
}

// A template is a little program. What is read of one is what people write most: comparisons of states, joined by and / or.
const ENTITY = "'([a-z_]+\\.[a-z0-9_]+)'", STR = "'([^']*)'", LIST = "\\[((?:\\s*'[^']*'\\s*,?)+)\\]", CAST = "(?:\\s*\\|\\s*(?:int|float|round)(?:\\([^()]*\\))?)*", NUM = "(-?\\d+(?:\\.\\d+)?)";
const FORMS = [
  [new RegExp(`^is_state\\(\\s*${ENTITY}\\s*,\\s*(?:${STR}|${LIST})\\s*\\)$`), (m) => ({ e: m[1], want: m[2] !== undefined ? [m[2]] : strings(m[3]) })],
  [new RegExp(`^states\\(\\s*${ENTITY}\\s*\\)\\s*(==|!=)\\s*${STR}$`), (m) => ({ e: m[1], want: [m[3]], not: m[2] === "!=" })],
  [new RegExp(`^states\\(\\s*${ENTITY}\\s*\\)\\s*(not )?\\s*in\\s*${LIST}$`), (m) => ({ e: m[1], want: strings(m[3]), not: !!m[2] })],
  [new RegExp(`^states\\.([a-z_]+\\.[a-z0-9_]+)\\.state\\s*(==|!=)\\s*${STR}$`), (m) => ({ e: m[1], want: [m[3]], not: m[2] === "!=" })],
  [new RegExp(`^\\(*states\\(\\s*${ENTITY}\\s*\\)${CAST}\\)*${CAST}\\s*(<=|>=|==|<|>)\\s*${NUM}$`), (m) => ({ e: m[1], op: m[2], n: +m[3] })],
];
const strings = (s) => [...String(s).matchAll(/'([^']*)'/g)].map((m) => m[1]);
/** Split at a word that stands outside all brackets and quotes. */
function split(s, word) {
  const out = []; let deep = 0, quote = false, from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "'") quote = !quote; else if (quote) continue; else if ("([{".includes(s[i])) deep++; else if (")]}".includes(s[i])) deep--;
    else if (!deep && s.startsWith(` ${word} `, i)) { out.push(s.slice(from, i)); from = i + word.length + 2; i = from - 1; }
  }
  return [...out, s.slice(from)].map((p) => p.trim());
}
/** A template, in the facts that made it false: [words]. entities: what it looked at. */
function template(x, src, entities, t) {
  let s = String(src || "").replace(/"/g, "'").replace(/\s+/g, " ").trim();
  if (/\btrigger\b/.test(s)) return []; // (about what set the rule off, not about the house)
  const m = /^\{\{-? ?([^{}]*?) ?-?\}\}$/.exec(s), timed = /\b(?:now|utcnow|today_at|as_timestamp|last_changed|last_updated|last_triggered)\b/.test(s);
  const bare = (p) => { let y = p.trim(); while (y.startsWith("(") && y.endsWith(")")) { let d = 0, whole = true; for (let i = 0; i < y.length - 1; i++) { d += y[i] === "(" ? 1 : y[i] === ")" ? -1 : 0; if (!d) { whole = false; break; } } if (!whole) break; y = y.slice(1, -1).trim(); } return y; };
  /** -> { ok: true | false | null (it cannot be told), say: [facts] } */
  const read = (p0) => {
    let p = bare(p0);
    const or = split(p, "or"); if (or.length > 1) { const l = or.map(read); return { ok: l.some((i) => i.ok) ? true : l.some((i) => i.ok === null) ? null : false, say: l.flatMap((i) => i.say) }; }
    const and = split(p, "and"); if (and.length > 1) { const l = and.map(read), bad = l.filter((i) => i.ok === false); return { ok: bad.length ? false : l.some((i) => i.ok === null) ? null : true, say: (bad.length ? bad : l).flatMap((i) => i.say) }; }
    let not = false; while (/^not\b/.test(p)) { not = !not; p = bare(p.slice(3)); }
    if (not && (split(p, "or").length > 1 || split(p, "and").length > 1)) { const r = read(p); return { ok: r.ok === null ? null : !r.ok, say: r.say }; }
    for (const [rx, make] of FORMS) {
      const f = rx.exec(p); if (!f) continue;
      const g = make(f), state = then(x, g.e, t); if (state === null) return { ok: null, say: [] };
      if (g.op) { const v = Number(state), ok = !Number.isFinite(v) ? null : g.op === "<" ? v < g.n : g.op === ">" ? v > g.n : g.op === "<=" ? v <= g.n : g.op === ">=" ? v >= g.n : v === g.n; return { ok: ok === null ? null : ok !== not, say: [measured(x, g.e, state, not || g.op === "==" ? {} : g.op[0] === "<" ? { wanted_state_below: g.n } : { wanted_state_above: g.n })].filter(Boolean) }; }
      return { ok: g.want.includes(state) !== (!!g.not !== not), say: [fact(x, g.e, state, g.want.length === 1 && !g.not && !not ? g.want[0] : undefined)].filter(Boolean) };
    }
    return { ok: null, say: [] };
  };
  const r = m ? read(m[1]) : { ok: null, say: [] };
  if (r.ok === false && r.say.length) return r.say;
  // Not one that can be read. If it looked at one thing only, and at no clock, that thing is the reason.
  const seen = [...new Set(list(entities))].filter((e) => isId(e) && x.hass.states?.[e]);
  if (seen.length === 1 && !timed) { const state = then(x, seen[0], t), f = state === null || String(state).length > 24 ? "" : fact(x, seen[0], state); if (f) return [f]; }
  return [];
}

/** One condition, in the words of the house: what was so, or when the automation runs. [] : it cannot be said. */
export function because(x, leaf, t) {
  const c = { ...(leaf.c?.options && typeof leaf.c.options === "object" ? leaf.c.options : {}), ...leaf.c }, r = leaf.r || {}, e = x.ids?.[c.entity_id] || c.entity_id, kind = c.condition, one = (s) => (s ? [s] : []);
  let out = [];
  if (kind === "state" && isId(e)) out = one(r.duration && r.state !== undefined && !leaf.no ? `${called(x, e)} had not been ${String(fact(x, e, r.state)).split(/ (?:was|were) /)[1] || r.state} for long enough` : fact(x, e, r.state ?? (c.attribute ? null : then(x, e, t)), r.wanted_state, c.attribute));
  else if (kind === "numeric_state" && isId(e)) out = one(c.value_template ? "" : measured(x, e, r.state ?? then(x, e, t), leaf.no ? {} : r, c.attribute));
  else if (kind === "time") out = one(onTime(x, c, r, leaf.no));
  else if (kind === "sun") out = one(bySun(c, leaf.no));
  else if (kind === "zone" && isId(e)) out = one(fact(x, e, then(x, e, t)));
  else if (kind === "template") out = leaf.no ? [] : template(x, c.value_template ?? c.template, r.entities, t);
  else if (kind === "trigger") return []; // (this rule was set off by something else: it was never meant)
  else if (typeof kind === "string" && (kind === "device" ? /^is_/.test(c.type || "") : /^[a-z_]+\.is_/.test(kind))) { // ("light.is_on", or a condition of a device)
    const at = kind === "device" ? [e].filter(isId) : aimed(x.hass, kind.split(".")[0], { target: c.target }, x.ids).concat(list(c.target?.entity_id).map((i) => x.ids?.[i] || i).filter(isId));
    const l = [...new Set(at)]; out = l.length === 1 ? one(fact(x, l[0], then(x, l[0], t))) : [];
  }
  return out.length ? out : c.alias ? [`“${String(c.alias).trim()}” was not so`] : [];
}
/** A reason that comes back every day: the hour, the sun, or how bright it is. By day, for a lamp that is never on at that hour, nobody wonders. */
const daily = (x, l) => { const c = l.c || {}, lit = (e) => e === "sun.sun" || x.hass.states?.[e]?.attributes?.device_class === "illuminance" || /^lx$/i.test(x.hass.states?.[e]?.attributes?.unit_of_measurement || ""), seen = list(l.r?.entities); return ["time", "sun"].includes(c.condition) || (["numeric_state", "state"].includes(c.condition) && lit(c.entity_id)) || (c.condition === "template" && seen.length > 0 && seen.every(lit)); };
/** "the automation runs only before sunset, and House mode was Evening" (two of them at the most). */
function joined(l) {
  const some = [...new Set(l)].slice(0, 2);
  return some.map((s, i) => (i && s.startsWith(ONLY) && some[0].startsWith(ONLY) ? `another only ${s.slice(ONLY.length)}` : s)).join(", and ");
}

// ---- which things -----------------------------------------------------------------------------------------------------
/** The units a deed is about: a lamp's room, the room of a group or a scene, the members of a group. */
function about(x, fx) {
  const { w, hass } = x, out = new Map(), st = hass.states || {}, put = (u) => { if (u) out.set(u.key, u); }, room = (a) => a && w.byKey.get(`lights:${a}`);
  const one = (e) => {
    const u = w.unitOf.get(e); if (u) return put(u);
    const d = e.split(".")[0], m = Array.isArray(st[e]?.attributes?.entity_id) ? st[e].attributes.entity_id : [];
    if (d === "light") { const own = m.map((i) => w.unitOf.get(i)).filter(Boolean); return own.length ? own.forEach(put) : put(room(w.areaOf(e))); }
    const r = hass.entities?.[e];
    if (["switch", "fan", "humidifier"].includes(d) && st[e] && !r?.hidden && !r?.entity_category && !w.excluded(e) && !w.quiet(e)) put({ key: e, kind: "thing", name: st[e].attributes?.friendly_name || e, label: the(norm(st[e].attributes?.friendly_name || e)), area: w.areaOf(e), ents: [e] });
  };
  for (const e of fx.ents) one(e);
  if (fx.scene && !w.excluded(fx.scene)) { const m = list(st[fx.scene]?.attributes?.entity_id); if (m.length) m.filter((e) => e.startsWith("light.")).forEach(one); else put(room(w.areaOf(fx.scene))); }
  return [...out.values()].filter((u) => !u.quiet && ({ on: ["lights", "light", "tv", "speaker", "thing"], off: ["lights", "light", "tv", "speaker", "thing"], lock: ["lock"], close: ["door"] }[fx.how] || []).includes(u.kind));
}
/** How a thing stands: { on, since }. */
function stands(x, u) {
  if (u.kind !== "thing") return x.w.active(u, x.now);
  const s = x.hass.states[u.key]; return { on: !known(s?.state) ? null : s.state !== "off", since: Date.parse(s?.last_changed) / 1000 };
}
/**
 * The lights that are usually on at this hour and have not been on since they usually are: on at least nine in ten of the
 * known days, now and half an hour ago, and dark since an hour before that begins. What was switched off meanwhile is no
 * riddle. -> [{ u, from: since when they usually are, start: whether that is when they come on (not only as far back as was looked) }]
 */
export function missed(w, T) {
  const usual = (u, t) => { const d = daysLike(w, u, t); return d.days >= ENOUGH && d.on >= 0.9 * d.days; }, out = [];
  for (const u of w.units) {
    if ((u.kind !== "lights" && u.kind !== "light") || u.quiet) continue;
    const a = w.active(u, T);
    if (a.on !== false || a.since > T - 3600 || !usual(u, T) || !usual(u, T - 1800)) continue;
    let from = T - 1800; while (T - from < 6 * 3600 && a.since <= from - 3600 && usual(u, from - 1800)) from -= 1800;
    if (a.since <= from - 3600) out.push({ u, from, start: T - from < 6 * 3600 });
  }
  return out;
}

// ---- asking -----------------------------------------------------------------------------------------------------------
/** What was read of this home's rules stays for a while: { entity: { at, config } }. */
const rules = new WeakMap();
const RANK = { told: 0, error: 1, off: 2, silent: 3, busy: 4, why: 5, idle: 6 }, FAULT = new Set([RANK.told, RANK.error, RANK.off, RANK.silent]); // (a fault is told in the colour of one; a rule that did what it was told is none)

/**
 * -> [{ key, units, how, what: "Kitchen lights", text: " stayed off", why, no (something failed, or is switched off), t, rule: { entity, name, did: "stopped at 6:02 PM" } | null,
 * call: what switches it on by hand, or null }]
 * loose: what the sentence names as left on, unlocked or open. home: somebody is. guarded: the rooms nothing is switched in just now.
 */
export async function didnt(hass, w, { now, loose = [], home = true, guarded = new Set(), h12 = true } = {}) {
  const x = { hass, w, now, h12, ids: {} }, st = hass.states || {}, ask = (m) => Promise.resolve().then(() => hass.callWS(m)).catch(() => null);
  const found = new Map(); // thing and deed (and whether it is what usually is) -> { u, how, usual, whys: [{ rank, text, rule, t, fx }] }
  const put = (u, how, usual = false) => { const k = `${how}|${u.key}|${usual}`; if (!found.has(k)) found.set(k, { u, how, usual, whys: [] }); return found.get(k); };
  const miss = home ? missed(w, now) : [], guards = (a) => (w.opts.protect || []).filter((p) => p.areas.includes(a) && st[p.entity]?.state === "on").map((p) => p.entity);
  const want = []; // what needs a reason, and since when: { u, how, from, at }
  for (const { u, from, start } of miss) {
    const at = put(u, "on", true), g = u.area ? guards(u.area) : [];
    if (g.length) at.whys.push({ rank: RANK.why, text: fact(x, g[0], "on").replace(/ was /, " is ").replace(/ were /, " are "), rule: null, t: now }); else want.push({ u, how: "on", from: from - 1800, at, start: start ? from : null });
  }
  for (const f of loose) { const u = w.byKey.get(f.key), how = { lit: "off", tv: "off", speaker: "off", unlocked: "lock", open: "close" }[f.group]; if (u && how && f.held === undefined) want.push({ u, how, from: f.since, at: null }); }

  const lists = await Promise.all(["automation", "script"].map((domain) => ask({ type: "trace/list", domain }))), may = lists.some(Array.isArray); // (may: this person may read the automations)
  const traces = lists.flatMap((l, i) => list(Array.isArray(l) ? l : null).map((r) => ({ ...r, domain: ["automation", "script"][i] })))
    .filter((r) => r && r.state === "stopped" && !r.not_triggered && Number.isFinite(Date.parse(r.timestamp?.start))).map((r) => ({ ...r, t: Date.parse(r.timestamp.start) / 1000 })).sort((a, b) => b.t - a.t);
  const byItem = new Map(); for (const [e, s] of Object.entries(st)) if (e.startsWith("automation.") && s.attributes?.id) byItem.set(`automation|${s.attributes.id}`, e);
  const ruleOf = (r) => { const e = r.domain === "script" ? `script.${r.item_id}` : byItem.get(`automation|${r.item_id}`); return e && st[e] && !w.excluded(e) ? { entity: e, name: String(st[e].attributes?.friendly_name || e), script: r.domain === "script" } : null; };
  const runs = new Map(), full = (r) => { if (!runs.has(r.run_id)) runs.set(r.run_id, ask({ type: "trace/get", domain: r.domain, item_id: r.item_id, run_id: r.run_id })); return runs.get(r.run_id); };
  // A device action names an entity by its number in the registry: that list is asked for only where one is met.
  const numbered = (config) => { if (/"entity_id":(?:\[)?"[0-9a-f]{32}"/.test(JSON.stringify(config || {}))) x.asked ||= ask({ type: "config/entity_registry/list" }).then((l) => { for (const e of list(l)) if (e?.id) x.ids[e.id] = e.entity_id; }); return x.asked; };
  const kept = rules.get(w) || rules.set(w, new Map()).get(w), config = async (e) => { const k = kept.get(e); if (k && now - k.at < AGAIN) return k.config; const r = await ask({ type: `${e.split(".")[0]}/config`, entity_id: e }); kept.set(e, { at: now, config: r?.config || null }); return r?.config || null; };
  /** What a rule would do, with what the scripts it calls would. */
  const would = async (c, root = "action") => {
    await numbered(c);
    const need = [...new Set(effects(hass, c, { root, ids: x.ids }).filter((f) => f.how === "script" && st[f.script]).map((f) => f.script))].slice(0, CALLS);
    const scripts = Object.fromEntries((await Promise.all(need.map(async (s) => [s, await config(s)]))).filter(([, v]) => v));
    for (const v of Object.values(scripts)) await numbered(v);
    return effects(hass, c, { root, ids: x.ids, scripts });
  };
  /** What this run did not do, and why: into what was found, for each thing that is still as it was. only: the things that are asked about. */
  const tell = (r, run, fxs, only = null) => {
    const root = r.domain === "script" ? "sequence" : "action", rule = ruleOf(r); if (!rule) return;
    const by = /^(?:numeric )?state of ([a-z_]+\.[a-z0-9_]+)/.exec(r.trigger || "")?.[1]; // (a rule that was set off by the thing itself answers what was just done with it)
    for (const fx of fxs) {
      const us = about(x, fx).filter((u) => !(by && (u.ents.includes(by) || (u.about || []).includes(by))) && (!only || (only.u.key === u.key && only.how === fx.how))); if (!us.length) continue;
      const s = stopped(run, fx, root); if (!s) continue;
      if (s === "told" && (r.script_execution !== "finished" || now - r.t < 20 || fx.scene || fx.script)) continue; // (a scene may leave a lamp off on purpose)
      const what = rule.script ? "script" : "automation";
      for (const u of us) {
        const a = stands(x, u), at0 = only?.at || found.get(`${fx.how}|${u.key}|false`); if (a.on !== (fx.how !== "on") || a.since > (s === "told" ? r.t - 1 : r.t + 2) || (s === "told" && !["lights", "light", "thing"].includes(u.kind) && fx.how === "on") || at0?.whys.some((i) => i.rule?.entity === rule.entity)) continue;
        // (Told, and it changed since: it did answer, if only for a moment, as a relay that opens a gate does. And a speaker that was told to play may have had nothing to play.)
        // (That the lamps themselves were on, and so nothing was done, is no reason for their being off.)
        const own = (e) => typeof e === "string" && (u.ents.includes(e) || ((u.about || []).includes(e) && e.split(".")[0] === u.ents[0]?.split(".")[0]) || (e.startsWith("light.") && !!u.area && w.areaOf(e) === u.area));
        const why = (Array.isArray(s) ? s.filter((l) => !own(l.c?.entity_id) && !list(l.r?.entities).some(own)).flatMap((l) => because(x, l, r.t)) : [s === "error" ? `the ${what} stopped with an error` : s === "busy" ? `the ${what} was still busy` : `told to at ${clock(r.t, w.tz, { h12 })}, without an answer`]).slice(0, 2);
        if (!why.length) continue;
        if (!only && Array.isArray(s) && st["sun.sun"]?.state === "above_horizon" && s.every((l) => daily(x, l))) { const d = u.kind === "thing" ? { days: ENOUGH, on: 0 } : daysLike(w, u, now); if (d.days >= ENOUGH && !d.on) continue; }
        const at = only?.at || put(u, fx.how);
        at.whys.push({ rank: Array.isArray(s) ? RANK.why : RANK[s], text: joined(why), rule: { ...rule, did: `${s === "told" ? "ran" : "stopped"} at ${clock(r.t, w.tz, { h12 })}` }, t: r.t, fx });
      }
    }
  };
  // Just now: what would have come on. (What would have gone off is asked about only where it was left on.)
  if (home) {
    const late = [], had = new Set(); for (const r of traces) { if (r.t < now - JUST) break; const k = `${r.domain}|${r.item_id}`; if (had.has(k) || PLUMBING.test(r.trigger || "") || r.script_execution === "cancelled") continue; had.add(k); late.push(r); }
    await Promise.all(late.slice(0, LOOKS).map(async (r) => { const run = await full(r); if (!run?.config) return; tell(r, run, (await would(run.config, r.domain === "script" ? "sequence" : "action")).filter((f) => f.how === "on")); }));
  }
  // What is missed or left on: the rules that would have seen to it, and what became of them.
  if (want.length && may) {
    const related = async (type, id) => (id ? (await ask({ type: "search/related", item_type: type, item_id: id })) || {} : {});
    await Promise.all(want.map(async (q) => {
      const near = await Promise.all([related("area", q.u.area), ...q.u.ents.slice(0, 8).map((e) => related("entity", e))]), scripts = [...new Set(near.flatMap((r) => list(r.script)))].slice(0, 12);
      const over = await Promise.all(scripts.map((s) => related("script", s))), autos = [...new Set([...near, ...over].flatMap((r) => list(r.automation)))].filter((e) => st[e] && !w.excluded(e)).slice(0, RULES);
      const mine = (await Promise.all(autos.map(async (e) => { const c = await config(e); if (!c) return null; const fxs = (await would(c)).filter((f) => f.how === q.how && about(x, f).some((u) => u.key === q.u.key)); return fxs.length ? { e, c, fxs } : null; }))).filter(Boolean);
      // What is usually on by now has one that usually sees to it: its last runs did just that, at about the hour the lamps come on. Any other that could is no reason.
      const usually = async (m) => {
        const id = st[m.e].attributes?.id, near = (t) => q.start === null || Math.abs(((((t - q.start) % 86400) + 129600) % 86400) - 43200) < 7200;
        for (const r of traces.filter((i) => i.domain === "automation" && i.item_id === id && i.t < q.from && i.t > now - LATELY && near(i.t))) { const run = await full(r); if (run?.trace && m.fxs.some((f) => stopped({ ...run, config: run.config || m.c }, f) === "told")) return true; }
        return false;
      };
      if (q.at) { const l = await Promise.all(mine.map(usually)); mine.splice(0, mine.length, ...mine.filter((_, i) => l[i])); }
      if (!mine.length) return;
      const at = q.at || { u: q.u, how: q.how, usual: false, whys: [] }, rule = (e, did) => ({ entity: e, name: String(st[e].attributes?.friendly_name || e), did });
      // One that is switched off is the reason only if it was on lately: one that has been off for weeks never saw to it.
      const off = mine.filter((m) => st[m.e].state === "off");
      if (off.length) { const rows = q.at ? null : (await ask({ type: "history/history_during_period", start_time: new Date((now - LATELY) * 1000).toISOString(), end_time: new Date(now * 1000).toISOString(), entity_ids: off.map((m) => m.e), minimal_response: true, no_attributes: true, significant_changes_only: false })) || {}; for (const m of off) if (!rows || list(rows[m.e]).some((r) => r?.s === "on")) at.whys.push({ rank: RANK.off, text: "the automation is switched off", rule: rule(m.e, "is switched off"), t: now, fx: m.fxs[0] }); }
      await Promise.all(mine.filter((m) => st[m.e].state !== "off").map(async (m) => {
        const r = traces.find((i) => i.domain === "automation" && i.item_id === st[m.e].attributes?.id && i.t >= q.from && !PLUMBING.test(i.trigger || "")), had = at.whys.length;
        if (r) { const run = await full(r); if (run?.trace) tell(r, { ...run, config: run.config || m.c }, m.fxs, { ...q, at }); }
        if (at.whys.length > had || r) return;
        const mute = list(m.c.triggers ?? m.c.trigger).flatMap((i) => [...list(i?.entity_id), ...list(i?.target?.entity_id)]).map((e) => x.ids[e] || e).filter((e) => isId(e) && st[e]?.state === "unavailable");
        if (mute.length) at.whys.push({ rank: RANK.silent, text: fact(x, mute[0], "unavailable").replace(/ was /, " is ").replace(/ were /, " are "), rule: rule(m.e, "waits for its sensor"), t: now, fx: m.fxs[0] });
        else if (q.at && !(Date.parse(st[m.e].attributes?.last_triggered) / 1000 >= midnight(now, w.tz))) at.whys.push({ rank: RANK.idle, text: "the automation has not run today", rule: rule(m.e, "has not run today"), t: now, fx: m.fxs[0] });
      }));
      if (!q.at && at.whys.length) found.set(`${q.how}|${q.u.key}|false`, at);
    }));
  }

  // In lines: what failed first, then what is usual and is not so, then the rest; what one rule left undone in several rooms is one line.
  const out = new Map(), rows = [...found.values()].map((f) => {
    const whys = f.whys.sort((a, b) => a.rank - b.rank || b.t - a.t), best = whys.filter((i) => i.rank === whys[0].rank);
    return { ...f, best: best[0], why: joined(best.map((i) => i.text)), no: !!best[0] && FAULT.has(best[0].rank) };
  });
  for (const f of rows.sort((a, b) => b.no - a.no || b.usual - a.usual || (a.u.kind === "thing") - (b.u.kind === "thing") || (b.best?.t || 0) - (a.best?.t || 0))) {
    const other = rows.find((o) => o !== f && o.u === f.u && o.how === f.how); // (one line for one thing: what is usual, with its reason; else what stopped just now)
    if (f.usual ? !f.why && other?.why : !f.why || (other && other.why)) continue;
    const k = `${f.how}|${f.usual}|${f.why}`; // (without a reason too: a dark house is one line, not one for each room)
    if (!out.has(k)) out.set(k, { how: f.how, no: f.no, usual: f.usual, why: f.why, units: [], rule: f.best?.rule || null, t: f.best?.t ?? now, fx: f.best?.fx || null });
    out.get(k).units.push(f.u);
  }
  return [...out.values()].slice(0, MOST).map((r) => {
    const us = r.units, name = (u) => (u.label || u.name).replace(/^the /, ""), many = us.length > 2, what = many ? (us.every((u) => u.kind === "lights") ? `lights in ${us.length} rooms` : `${us.length} things`) : words(us.map(name)), be = many || us.length > 1 || plural(what) ? "are" : "is";
    // (By hand, the same that the automation would have done in this room: its scene, or its lamps. Nothing in a room that is guarded.)
    const u = us.length === 1 && r.how === "on" && (us[0].kind === "lights" || us[0].kind === "light") && !guarded.has(us[0].area) ? us[0] : null;
    const only = (fx) => { const l = about(x, { how: "on", ents: [], ...fx }); return l.length === 1 && l[0] === u; }, lamps = u ? (r.fx?.ents || []).filter((e) => e.startsWith("light.") && st[e] && only({ ents: [e] })) : [];
    return { key: `didnt:${r.how}:${us[0].key}`, how: r.how, no: r.no, units: us, what: sentence(what), text: r.usual ? ` ${be} usually on by now` : ` stayed ${DID[r.how]}`, why: r.why, t: r.t, usual: r.usual, rule: r.rule,
      call: u ? { how: "on", key: u.key, entity: u.key, ask: false, name: u.label || u.name, ...(r.fx?.scene && st[r.fx.scene] && only({ scene: r.fx.scene }) ? { scene: r.fx.scene } : { lamps: (lamps.length ? lamps : u.ents).filter((e) => known(st[e]?.state)) }) } : null };
  });
}
/** Is it still so? (The line goes as soon as the lamp is on.) */
export const still = (w, r, now, states = w.states) => r.units.every((u) => (u.kind === "thing" ? states[u.key]?.state === (r.how === "on" ? "off" : "on") : w.active(u, now).on === (r.how !== "on")));
