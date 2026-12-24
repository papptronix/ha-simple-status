// An empty house is asked something else. Not "is all well?" but "what happened since we left?". This finds the trip
// (from the last one leaving until now, or until somebody came back) and what the home saw in it: someone at a camera
// or the bell, a package, a door that opened. Few words: the pictures and their place on the line say the rest.
import { clock, local, midnight, nextDay, span } from "./clock.js";
import { homeBand } from "./day.js";
import { cap } from "./say.js";

const LEFT = 300;      // out for less than this is the bin, not a trip
const WORTH = 900;     // a trip shorter than this is not told about afterwards
const TOLD = 3600;     // how long "while you were out" stands after somebody is back
const GOING = 120, COMING = 300; // the household itself, walking out and coming home, is no event
const SAME = 300;      // seen again within this: the same visit
const PARCEL = 600;    // a visit this close to a package brought it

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
  return [...out, ...doors].sort((a, b) => a.t - b.t).map((e) => ({ ...e, key: `${e.kind}:${Math.round(e.t)}` }));
}

const bare = (n) => cap(String(n).replace(/^(?:the|at the|at) /, ""));
const LONG = 48; // a caption longer than this is no headline
export const words = (e) => (e.words && e.words.length <= LONG ? cap(e.words.replace(/[.\s]+$/, "")) : e.kind === "ring" ? "Someone rang" : e.kind === "package" ? "A package came" : e.kind === "door" ? `${bare(e.place)} ${e.how}` : "Someone was seen");
/** The trip in one line: "All quiet." / "Someone rang." / "3 visits, a package." */
export function told(events, sure = true) {
  if (!events.length) return sure ? "All quiet." : "All seems quiet.";
  if (events.length === 1) return `${words(events[0])}.`;
  const n = (...k) => events.filter((e) => k.includes(e.kind)), visits = n("seen", "ring").length, parcels = n("package").length, doors = n("door"), names = new Set(doors.map((d) => d.place)), bits = [];
  if (visits) bits.push(visits === 1 ? "a visit" : `${visits} visits`);
  if (parcels) bits.push("a package");
  if (doors.length) { const how = doors.some((d) => d.how === "opened") ? "opened" : "unlocked"; bits.push(names.size > 1 ? `${names.size} doors ${how}` : `${bare(doors[0].place).toLowerCase()} ${how}${doors.length > 1 ? ` ${doors.length} times` : ""}`); }
  return `${cap(bits.join(", "))}.`;
}
/** Under a picture: when, and what the headline has not said already. */
export function label(e, alone, tz, o) {
  const at = clock(e.t, tz, { ...o, ampm: false }), place = e.kind === "door" ? "" : bare(e.place);
  return [at, alone ? place : (e.words && cap(e.words)) || (e.kind === "seen" && place) || words(e)];
}

/** What stands at the ends of the line, and the days between on a longer trip: [{ at (0 to 1), text }]. */
export function ends(tr, tz, o) {
  const long = tr.to - tr.from > 20 * 3600, day = (t) => local(t, tz).weekday.slice(0, 3), at = (t) => `${long ? `${day(t)} ` : ""}${clock(t, tz, { ...o, ampm: false })}`;
  const out = [{ at: 0, text: tr.open ? "" : at(tr.from) }, { at: 1, text: tr.out ? "now" : at(tr.to) }], days = (tr.to - tr.from) / 86400;
  if (days >= 1.5) for (let m = nextDay(midnight(tr.from, tz), tz), i = 0; m < tr.to && i < 40; m = nextDay(m, tz), i++) { const x = (m - tr.from) / (tr.to - tr.from); if (x > 0.24 && x < 0.86 && (days <= 5 || i % Math.ceil(days / 4) === 0)) out.push({ at: x, text: day(m + 3600) }); }
  return out;
}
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
