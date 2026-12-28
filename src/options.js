// The card's options, as written in the dashboard.
const two = (n) => String(n).padStart(2, "0");
/**
 * A clock time as people and Home Assistant write it -> "HH:MM" or "HH:MM:SS" (24 h), or null.
 * "21:30", "21:30:00", "9:30 PM", "9:30pm", or a number: what YAML makes of an unquoted 21:30 (minutes after midnight:
 * 1290) or 21:30:00 (seconds: 77400). A number under 1440 is read as minutes.
 */
export function clockTime(v) {
  if (typeof v === "number") {
    if (!Number.isInteger(v) || v < 0 || v >= 86400) return null;
    if (v < 1440) return `${two(Math.floor(v / 60))}:${two(v % 60)}`;
    return `${two(Math.floor(v / 3600))}:${two(Math.floor(v / 60) % 60)}${v % 60 ? `:${two(v % 60)}` : ""}`;
  }
  const m = typeof v === "string" && /^\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(?:([AaPp])\.?\s*[Mm]\.?)?\s*$/.exec(v);
  if (!m) return null;
  let h = +m[1];
  const mi = +m[2], s = m[3] === undefined ? null : +m[3], half = m[4]?.toLowerCase();
  if (mi > 59 || (s !== null && s > 59)) return null;
  if (half) { if (h < 1 || h > 12) return null; h = (h % 12) + (half === "p" ? 12 : 0); } else if (h > 23) return null;
  return `${two(h)}:${two(mi)}${s ? `:${two(s)}` : ""}`;
}
/** A sun offset -> seconds, or null: seconds (900, "-900") or Home Assistant's "[-]HH:MM[:SS]" ("-01:00:00"). */
export function offsetOf(v) {
  if (v === undefined || v === null || v === "") return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  if (/^\s*[-+]?\d+(\.\d+)?\s*$/.test(v)) return +v;
  const m = /^\s*([-+]?)(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/.exec(v);
  if (!m || +m[3] > 59 || (m[4] !== undefined && +m[4] > 59)) return null;
  return (m[1] === "-" ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60 + +(m[4] || 0));
}
/** A schedule entry the card can read, or null (then said once in the console, never guessed). */
function entry(s, list) {
  if (!s || typeof s !== "object" || Array.isArray(s)) return null;
  const bad = (why) => { console.warn(`Simple Status: the schedule entry ${JSON.stringify(typeof s.say === "string" ? s.say : s).slice(0, 120)} is left out: ${why}.`); return null; };
  if (typeof s.say !== "string") return bad("it has no say");
  let when;
  if (s.at !== undefined) { const at = clockTime(s.at); if (at === null) return bad(`its time ${JSON.stringify(s.at)} is not a clock time such as 21:30 or 9:30 PM`); when = { at }; }
  else if (s.sun === "sunset" || s.sun === "sunrise") { const offset = offsetOf(s.offset); if (offset === null) return bad(`its offset ${JSON.stringify(s.offset)} is not seconds or -01:00:00`); when = { sun: s.sun, offset }; }
  else return bad(s.sun !== undefined ? `its sun ${JSON.stringify(s.sun)} is not sunset or sunrise` : "it has no at or sun");
  return { say: s.say, ...when, ...(typeof s.entity === "string" ? { entity: s.entity } : {}), ...(typeof s.when === "string" ? { when: s.when } : {}), ...(Array.isArray(s.days) ? { days: list(s.days).map((d) => d.slice(0, 3).toLowerCase()) } : {}) };
}
/** The looks to choose from (see looks.js), the first where none is named. */
export const LOOKS = ["one-line", "pages", "one-thing", "margin"];
const lookOf = (v) => { const n = typeof v === "string" ? v.trim().toLowerCase().replace(/[\s_]+/g, "-") : ""; return LOOKS.includes(n) || n === "timeline" ? n : LOOKS[0]; }; // (timeline: the card without any)
/** The card's options, made safe: a wrong type is ignored, never a crash. */
export function clean(c) {
  const list = (v) => (typeof v === "string" && v ? [v] : Array.isArray(v) ? v.filter((x) => typeof x === "string") : []); // one alone needs no list
  const map = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const strings = (v) => Object.fromEntries(Object.entries(map(v)).filter(([, x]) => typeof x === "string"));
  const night = Array.isArray(c.night) && c.night.length === 2 && c.night.every((n) => Number.isFinite(+n)) ? c.night.map((n) => ((Math.floor(+n) % 24) + 24) % 24) : [0, 6];
  const p = map(c.package);
  return {
    exclude: list(c.exclude), may_be_offline: list(c.may_be_offline), night, locks: strings(c.locks), covers: strings(c.covers),
    motion: Object.fromEntries(Object.entries(map(c.motion)).map(([a, v]) => [a, list(v)])),
    protect: (Array.isArray(c.protect) ? c.protect : []).filter((x) => x && typeof x.entity === "string").map((x) => ({ entity: x.entity, areas: list(x.areas) })),
    package: typeof p.entity === "string" ? { entity: p.entity, camera: typeof p.camera === "string" ? p.camera : "", path: typeof p.path === "string" ? p.path : "", where: typeof p.where === "string" ? p.where : "" } : null,
    timeline: typeof c.timeline === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(c.timeline) ? c.timeline : "",
    schedule: (Array.isArray(c.schedule) ? c.schedule : []).map((s) => entry(s, list)).filter(Boolean),
    moves: Object.fromEntries(Object.entries(map(c.moves)).filter(([, v]) => typeof v === "string" || (v && typeof v.say === "string"))), learn_moves: c.learn_moves !== false,
    store: typeof map(c.store).hush === "string" && typeof map(c.store).normal === "string" ? { hush: c.store.hush, normal: c.store.normal } : null,
    beds: c.beds === false ? false : list(c.beds), // more beds than are found by themselves; false: none is one
    water_valve: typeof c.water_valve === "string" && /^(valve|switch)\./.test(c.water_valve) ? c.water_valve : "",
    low_battery: Number.isFinite(+c.low_battery) && c.low_battery !== null && c.low_battery !== "" ? +c.low_battery : 15,
    look: lookOf(c.look), wide: c.wide === true,
    h24: c.h24 === true ? true : c.h24 === false ? false : undefined,
    theme: c.theme === "night" || c.theme === "paper" ? c.theme : "auto", height: /^\s*\d+(\.\d+)?\s*$/.test(c.height) ? `${parseFloat(c.height)}px` : typeof c.height === "string" ? c.height : "", // a bare number: pixels
  };
}
/** The rooms the options name, by id or by the name on the screen. -> { opts, missing: names no room has } */
export function inRooms(opts, areas = {}) {
  const same = (s) => String(s).trim().toLowerCase(), by = new Map(Object.values(areas).map((a) => [same(a.name), a.area_id])), missing = [];
  const id = (a) => { const x = areas[a] ? a : by.get(same(a)); if (!x) missing.push(a); return x || a; };
  const protect = opts.protect.map((p) => ({ ...p, areas: p.areas.map(id) })), motion = {};
  for (const [a, es] of Object.entries(opts.motion)) motion[id(a)] = [...(motion[id(a)] || []), ...es];
  return { opts: { ...opts, protect, motion }, missing: [...new Set(missing)] };
}
