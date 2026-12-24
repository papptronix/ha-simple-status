// An empty house is asked something else. Not "is all well?" but "what happened since we left?". This finds the trip
// (from the last one leaving until now, or until somebody came back) and what the home saw in it: someone at a camera
// or the bell, a package, a door that opened, movement inside, a leak that came and went, and when nothing was watching. Few words: the pictures and their place on the line say the rest.
import { clock, local, midnight, nextDay, span } from "./clock.js";
import { homeBand } from "./day.js";
import { cap, DANGER } from "./say.js";
import { ALARM } from "./world.js";

const LEFT = 300;      // out for less than this is the bin, not a trip
const WORTH = 900;     // a trip shorter than this is not told about afterwards
const TOLD = 3600;     // how long "while you were out" stands after somebody is back
const GOING = 120, COMING = 300; // the household itself, walking out and coming home, is no event
const SAME = 300;      // seen again within this: the same visit
const PARCEL = 600;    // a visit this close to a package brought it
const STILL = 900;     // movement again within this: the same stretch
const SETTLE = 300;    // a robot has parked, a hall has emptied: a sensor may lag this long
const AGAIN = 3600;    // the same leak sensor again within this: the same leak

/** -> { from, to, out: still out, open: when they left is not known } or null. */
export function trip(w, now) {
  if (!w.units.some((u) => u.kind === "person")) return null;
  const bands = homeBand(w, w.start, now), last = bands[bands.length - 1], before = bands[bands.length - 2];
  if (!last) return null;
  if (last.out) return now - last.from >= LEFT ? { from: last.from, to: now, out: true, open: last.from <= w.start + 1 } : null;
  const back = w.units.some((u) => u.kind === "person" && w.active(u, now).on === true); // (a phone that stopped answering is nobody coming home)
  return back && before?.out && now - last.from < TOLD && last.from - before.from >= WORTH ? { from: before.from, to: last.from, out: false, open: before.from <= w.start + 1 } : null;
}

const NOBODY = /^(?:no ?(?:one|body)|nothing|no person|empty)\b/i; // a camera that was wrong, by its own caption
const list = (v) => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []);
const str = (v) => (typeof v === "string" ? v.trim() : "");
/**
 * What a timeline sensor lists in its `entries`: [{ t (seconds), k: ["person" | "ring" | "open" | "unlock"], n: camera, c: caption,
 * picture, path, entity_id }]. Best Nest Camera names its files instead of a picture; the rest is the same.
 */
function noted(entries) {
  const out = [];
  for (const e of list(entries)) {
    if (!e || typeof e !== "object" || !Number.isFinite(e.t)) continue;
    const k = list(e.k), kind = k.includes("ring") ? "ring" : k.includes("person") ? "seen" : k.includes("open") || k.includes("unlock") ? "door" : null;
    if (!kind) continue;
    const c = str(e.c), wrong = NOBODY.test(c);
    if (wrong && kind === "seen") continue;
    const file = (n) => /^[\w.,-]+$/.test(str(n)), pics = [];
    if (str(e.picture)) pics.push(str(e.picture));
    if (file(e.look)) pics.push(`/media/local/bestnest/.looks/${e.look}.webp`);
    if (file(e.d) && file(e.b)) pics.push(...(e.m ? [`/media/local/bestnest/${e.d}/${e.b}.webp`] : []), `/media/local/bestnest/${e.d}/${e.b}.jpg`);
    const path = str(e.path) || (str(e.s) && "look" in e ? `/best-nest?camera=${encodeURIComponent(e.s)}${file(e.d) && file(e.b) ? `&day=${e.d}&event=${encodeURIComponent(e.b)}` : ""}` : "");
    out.push({ t: e.t, kind, place: str(e.n), words: wrong ? "" : c, pics, path, entity: str(e.entity_id) });
  }
  return out;
}

/**
 * Movement inside while nobody is home: [{ t, end, places }]. Not a robot at work. A home where something moves all the time
 * has a cat (or a guest): then it is no news, and nothing is said of it.
 */
function movement(w, from, to) {
  const robots = w.units.filter((u) => u.kind === "vacuum").map((u) => w.line(u)), out = [], hits = [];
  const robot = (t) => robots.some((l) => l.some(([a, on], i) => on && t >= a - 60 && t < (l[i + 1]?.[0] ?? Infinity) + SETTLE));
  for (const [e, place] of w.inside || []) w.series(e).forEach(([t, s], i, l) => { if (s === "on" && i && l[i - 1][1] === "off" && t >= from && t <= to && !robot(t)) hits.push({ t, end: l[i + 1]?.[0] ?? t, place }); });
  for (const h of hits.sort((a, b) => a.t - b.t)) {
    const last = out[out.length - 1];
    if (last && h.t - last.end < STILL) { last.end = Math.max(last.end, h.end); if (!last.places.includes(h.place)) last.places.push(h.place); } else out.push({ t: h.t, end: h.end, places: [h.place] });
  }
  return out.length > 3 && out.length > (to - from) / 10800 ? [] : out;
}
/** Water, smoke or gas that a sensor told of: [{ t, place, cls, over: gone again }]. */
function dangers(w, from, to) {
  const out = [];
  for (const u of w.units) if (u.kind === "bad" && ALARM.has(u.cls)) {
    let last = null;
    w.line(u).forEach(([t, on], i, l) => {
      if (!on || !i || t < from || t > to) return;
      const before = l[i - 1][1] === null ? l[i - 2]?.[1] : l[i - 1][1];
      if (before !== false) return;
      const over = l[i + 1]?.[1] === false && l.at(-1)[1] === false;
      if (last && t - last.end < AGAIN) { last.end = l[i + 1]?.[0] ?? to; last.over = over; return; }
      out.push((last = { t, end: l[i + 1]?.[0] ?? to, place: u.label === u.place ? `in ${u.place}` : `at ${u.label || u.name}`, cls: u.cls, over }));
    });
  }
  return out;
}

/** What happened in the trip, oldest first: [{ t, kind, place, words, pics, path, key }]. */
export function happened(w, tr) {
  const from = tr.from + GOING, to = tr.out ? tr.to : tr.to - COMING, within = (t, end = to) => t >= from && t <= end;
  const all = noted(w.states[w.timeline]?.attributes?.entries), seen = w.timeline ? all : w.sightings || [], out = [];
  for (const e of seen.filter((x) => x.kind !== "door" && within(x.t, x.kind === "ring" ? tr.to : to)).sort((a, b) => a.t - b.t)) {
    const last = out[out.length - 1];
    if (last && e.t - last.end < SAME) { // the same person, seen by the next camera or a moment later
      last.end = e.t; last.pics.push(...(e.pics || []));
      if (e.kind === "ring") last.kind = "ring";
      if (!last.words && e.words) { last.words = e.words; last.place = e.place; last.path = e.path; last.pics = [...(e.pics || []), ...last.pics]; }
    } else out.push({ ...e, pics: [...(e.pics || [])], end: e.t });
  }
  const p = w.opts.package, came = p?.entity ? w.series(p.entity).filter(([t, s], i, l) => s === "on" && i > 0 && l[i - 1][1] === "off" && t >= from && t <= tr.to).pop() : null;
  if (came) {
    const by = out.filter((e) => came[0] - e.t <= PARCEL && e.t - came[0] <= 120).pop();
    if (by) { by.kind = "package"; by.path ||= p.path; if (!by.pics.length && p.camera) by.pics.push(p.camera); }
    else out.push({ t: came[0], kind: "package", place: p.where || "", words: "", pics: p.camera ? [p.camera] : [], path: p.path });
  }
  const doors = [];
  for (const u of w.units) {
    if (u.kind !== "lock" && u.kind !== "door") continue;
    w.line(u).forEach(([t, on], i, l) => {
      if (!on || !i || l[i - 1][1] !== false || !within(t)) return;
      const name = u.label || u.name, shot = all.find((e) => e.kind === "door" && u.ents.includes(e.entity) && Math.abs(e.t - t) < 60);
      const twin = doors.find((d) => d.place === name && Math.abs(d.t - t) < PARCEL); // its lock and its contact are one door
      if (twin) { twin.t = Math.min(twin.t, t); if (u.kind === "door") twin.how = "opened"; if (shot) { twin.pics = [...twin.pics, ...shot.pics]; twin.path ||= shot.path; } return; }
      doors.push({ t, kind: "door", place: name, words: "", how: u.kind === "door" ? "opened" : "unlocked", pics: shot?.pics || [], path: shot?.path || "" });
    });
  }
  const moved = movement(w, tr.from + SETTLE, to).map((m) => ({ ...m, kind: "motion", place: m.places.length > 1 ? `in ${m.places.length} rooms` : `${/(?:stairs|stairway|staircase|landing|bridge)$/.test(m.places[0]) ? "on" : "in"} ${m.places[0]}`, words: "", pics: [], path: "" }));
  const bad = dangers(w, tr.from, tr.to).map((d) => ({ ...d, kind: "danger", words: "", pics: [], path: "" }));
  const blind = (w.gaps || []).filter((g) => g.to > tr.from && g.from < tr.to).map((g) => ({ t: Math.max(g.from, tr.from), end: Math.min(g.to, tr.to), kind: "offline", place: "", words: "", pics: [], path: "" }));
  return [...out, ...doors, ...moved, ...bad, ...blind].sort((a, b) => a.t - b.t).map((e) => ({ ...e, key: `${e.kind}:${Math.round(e.t)}` }));
}

const bare = (n) => cap(String(n).replace(/^(?:the|at the|at) /, ""));
const LONG = 48; // a caption longer than this is no headline
export const words = (e) => (e.words && e.words.length <= LONG ? cap(e.words.replace(/[.\s]+$/, "")) : e.kind === "ring" ? "Someone rang" : e.kind === "package" ? "A package came" : e.kind === "door" ? `${bare(e.place)} ${e.how}` : e.kind === "motion" ? `Motion ${e.place}` : e.kind === "danger" ? `${DANGER[e.cls]} ${e.place}${e.over ? `, now ${e.cls === "moisture" ? "dry" : "clear"}` : ""}` : e.kind === "offline" ? `The house was offline for ${span(e.end - e.t)}` : "Someone was seen");
/** The trip in one line: "All quiet." / "Someone rang." / "3 visits, a package." */
export function told(events, sure = true) {
  if (!events.length) return sure ? "All quiet." : "All seems quiet.";
  if (events.length === 1) return `${words(events[0])}.`;
  const of = (...k) => events.filter((e) => k.includes(e.kind)), bits = [], times = (l) => (l.length > 1 ? ` ${l.length} times` : "");
  const bit = (list, rank, text) => { if (list.length) bits.push({ n: list.length, rank, text: text(list) }); }; // rank: what matters most, when not all can be said
  bit(of("danger"), 0, (l) => (l.length > 1 ? `${l.length} alarms` : `${DANGER[l[0].cls].toLowerCase()} ${l[0].place}`));
  bit(of("motion"), 1, (l) => `motion inside${times(l)}`);
  bit(of("seen", "ring"), 3, (l) => (l.length === 1 ? "a visit" : `${l.length} visits`));
  bit(of("package"), 4, () => "a package");
  bit(of("door"), 2, (l) => { const how = l.some((d) => d.how === "opened") ? "opened" : "unlocked", names = new Set(l.map((d) => d.place)); return names.size > 1 ? `${names.size} doors ${how}` : `${bare(l[0].place).toLowerCase()} ${how}${times(l)}`; });
  bit(of("offline"), 5, (l) => `offline for ${span(l.reduce((sum, g) => sum + g.end - g.t, 0))}`);
  const say = (l) => cap(l.map((b) => b.text).join(", "));
  if (bits.length <= 3) return `${say(bits)}.`;
  const first = [...bits].sort((a, b) => a.rank - b.rank).slice(0, 2); // the line shows them all
  return `${say(first)}, ${events.length - first[0].n - first[1].n} more.`;
}
/** Under a picture: when (on a longer trip also the day: o.now), and what the headline has not said already. */
export function label(e, alone, tz, o) {
  const day = o?.now && midnight(Math.floor(e.t), tz) !== midnight(Math.floor(o.now), tz) ? `${local(e.t, tz).weekday.slice(0, 3)} ` : "";
  const at = day + clock(e.t, tz, { ...o, ampm: false }), place = ["door", "motion", "danger", "offline"].includes(e.kind) ? "" : bare(e.place);
  return [at, alone ? place : (e.words && cap(e.words)) || (e.kind === "seen" && place) || words(e)];
}

/** What stands at the ends of the line, and the days between on a longer trip: [{ at (0 to 1), text }]. */
export function ends(tr, tz, o) {
  const long = tr.to - tr.from > 20 * 3600, day = (t) => local(t, tz).weekday.slice(0, 3), at = (t) => `${long ? `${day(t)} ` : ""}${clock(t, tz, { ...o, ampm: false })}`;
  const out = [{ at: 0, text: tr.open ? "" : at(tr.from) }, { at: 1, text: tr.out ? "now" : at(tr.to) }], days = (tr.to - tr.from) / 86400;
  if (days >= 1.5) for (let m = nextDay(midnight(tr.from, tz), tz), i = 0; m < tr.to && i < 40; m = nextDay(m, tz), i++) { const x = (m - tr.from) / (tr.to - tr.from); if (x > 0.24 && x < 0.86 && (days <= 5 || i % Math.ceil(days / 4) === 0)) out.push({ at: x, text: day(m + 3600) }); }
  return out;
}
/** The hour they are usually back is a guess for an ordinary day: once it has passed with nobody there, or on a longer trip, it says nothing. */
export const usualDay = (tr, back, now) => now - tr.from < 20 * 3600 && back - 86400 <= tr.from;
export const gone = (tr) => (tr.open ? "Away" : `Away · ${span(tr.to - tr.from)}`);

/**
 * Pictures on the line that would cover each other stand as one with a count.
 * xs: where each event is, in px, in order. -> [{ x, of: [indices] }]
 */
export function gather(xs, width, size) {
  const lo = size / 2, hi = Math.max(lo, width - size / 2);
  let l = xs.map((x, i) => ({ x: Math.min(hi, Math.max(lo, x)), of: [i] }));
  for (let again = true; again;) {
    again = false;
    for (let i = 1; i < l.length; i++) if (l[i].x - l[i - 1].x < size + 4) { const a = l[i - 1], b = l[i], n = a.of.length + b.of.length; l.splice(i - 1, 2, { x: (a.x * a.of.length + b.x * b.of.length) / n, of: [...a.of, ...b.of] }); again = true; break; }
  }
  return l;
}
