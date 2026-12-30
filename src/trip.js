// An empty house is asked something else. Not "is all well?" but "what happened since we left?". This finds the trip
// (from the last one leaving until now, or until somebody came back) and what the home saw in it: someone at a camera
// or the bell, a package, a door that opened, movement inside, someone who came in (a door, then movement), a leak that
// came and went, and when nothing was watching. Few words: the pictures and their place on the line say the rest.
import { dayOf, clock, local, midnight, nextDay, span } from "./clock.js";
import { homeBand } from "./day.js";
import { cap, DANGER } from "./say.js";
import { ALARM, GRACE, norm, SWITCHED, the } from "./world.js";

const LEFT = 300;      // out for less than this is the bin, not a trip
const WORTH = 900;     // a trip shorter than this is not told about afterwards
const TOLD = 3600, LONGEST = 12 * 3600; // how long "while you were out" stands after somebody is back, at least and at most
export const GOING = 120, COMING = 300; // the household itself, walking out and coming home, is no event
const SAME = 300;      // seen again within this: the same visit
export const PARCEL = 600;    // a visit this close to a package brought it
const STILL = 900;     // movement again within this: the same stretch
const SETTLE = 300;    // a robot has parked, a hall has emptied: a sensor may lag this long
const AGAIN = 3600;    // the same leak sensor again within this: the same leak
const ENTER = 600;     // movement inside this soon after a door opened: someone came in by it
const LAG = 60;        // a lock may tell a moment after the hall has seen them
const SEEN = 300;      // seen at a camera this long before the door: the one who came in
const LED = 1800;      // what moves this long after the last door of a visit is no longer the visitor's doing
const BLIP = 60;       // on for less than this: a soundbar that reconnected, a bulb that blinked
const ECHO = 300;      // a room's lights on again this soon after they were put out: the same switching, still fading
export const FLAP = /(?:^| )(?:flap|(?:cat|dog|pet)s? door)(?: |$)/; // a door of the pet's own, by its name: nobody comes in by it
// A room's own door, by its name: no way into the house. (The list is never complete: what it misses is taken for a way in.)
const INNER = /(?:^| )(?:bed ?room|bath ?room|toilet|wc|shower|nursery|pantry)(?: door)?$/;
/** A way into the house: a lock, or a door that is no window, no flap of the pet's and no room's own door. */
export const way = (u) => u.kind === "lock" || (u.kind === "door" && u.cls !== "window" && !FLAP.test(u.label || u.name) && !(u.plain && INNER.test(norm(u.label || u.name))));
const EMPTY = 3 * 3600; // nobody home for this long of a day: a day the house stood empty

/** The people of the home, the stretches of somebody home and nobody home as far as they are known, and one of the latter as a trip. null: nobody to tell of. */
function away(w, now) {
  const people = w.units.filter((u) => u.kind === "person");
  if (!people.length) return null;
  // When they left is not known where the record begins with them out: at the ten days that are read, or at the first
  // that a recorder which keeps fewer knows of the one who was last to be out (as the corner of the screen takes it:
  // see facts). The trip is then told from where anything at all is known, as "more than". (read: the home's past is
  // in the world; without it nothing is claimed.)
  const read = w.since < w.now;
  const of = (b, out) => {
    const last = people.map((u) => w.active(u, b.from)).reduce((x, y) => (y.since > x.since ? y : x)), open = b.from <= w.start + 1 || last.open;
    const to = out ? now : b.to, from = open && read ? Math.min(to, Math.max(b.from, w.start, w.since)) : b.from;
    return { from, to, out, open, least: open && read, far: open && read && from <= w.start + 1 };
  };
  return { people, bands: homeBand(w, w.start, now), of };
}
/**
 * -> { from, to, out: still out, open: when they left is not known, least: ...and how long it has been at least is,
 * far: ...and it is longer than the days that are read } or null.
 * Nobody home for five minutes: that is the trip, whatever came before it. Back home, the newest time out of a
 * quarter of an hour or more is told for an hour for each day it lasted: one after a workday, about seven after a
 * week, twelve at most (and when how long it was is not known). tells(trip): whether this one has anything to tell
 * and was not closed (see the card); one that has not leaves the screen to the one before it, so an errand after a
 * week away does not take the week's place.
 */
export function trip(w, now, tells = () => true) {
  const all = away(w, now), bands = all?.bands || [], last = bands[bands.length - 1];
  if (!last) return null;
  const { people, of } = all;
  if (last.out && now - last.from >= LEFT) return of(last, true);
  // (Out for a moment is the bin: what was told stays. And a phone that stopped answering is nobody coming home.)
  if (!last.out && !people.some((u) => w.active(u, now).on === true)) return null;
  for (let i = bands.length - (last.out ? 3 : 2); i >= 0 && now - bands[i].to < LONGEST; i -= 2) {
    if (bands[i].to - bands[i].from < WORTH) continue;
    const was = of(bands[i], false);
    if (now - was.to < (was.far ? LONGEST : Math.min(LONGEST, Math.max(TOLD, (was.to - was.from) / 24))) && tells(was)) return was;
  }
  return null;
}
/** Every time out that may still be told as "while you were out", the newest first (see trip). None while nobody is home. */
export function tales(w, now) { const out = []; trip(w, now, (t) => { out.push(t); return false; }); return out; }
/**
 * Every time out that reaches into [from, now], oldest first, each as trip() gives one. The day line keeps what
 * happened in all of them, long after "while you were out" is closed or over. (Out for minutes is the bin.)
 */
export function trips(w, from, now) {
  const all = away(w, now), l = all?.bands || [];
  return l.filter((b, i) => b.out && b.to > from && (i < l.length - 1 || now - b.from >= LEFT)).map((b) => all.of(b, b === l[l.length - 1]));
}

export const NOBODY = /^(?:no ?(?:one|body)|nothing|no person|empty)\b/i; // a camera that was wrong, by its own caption
const list = (v) => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []);
const str = (v) => (typeof v === "string" ? v.trim() : "");
// A caption that tells a delivery: something was left, put down, dropped off. ("Man holding a box", "leaving with a box", "driver picking up a package" are visits.)
const DELIVERED = /^(?!.*\b(?:with|pick\w*|tak\w*|carry\w*|hold\w*)\b).*(?:\b(?:leaving|leaves|left|drop\w*|plac\w*|put\w*|sets|setting|deliver\w*)\b.*\b(?:packages?|parcels?|box(?:es)?|envelopes?)\b|\b(?:package|parcel|box|envelope) (?:left|delivered|dropped)\b)/i;
/** What kind of visit it was: one that left a package is that, by the camera's caption or by what the porch looked like after it. */
export const brought = (kind, words) => ((kind === "seen" || kind === "ring") && DELIVERED.test(words || "") ? "package" : kind);
/**
 * What a timeline sensor lists in its `entries`: [{ t (seconds), k: ["person" | "ring" | "package" | "open" | "unlock"], n: camera,
 * c: caption, picture, path, entity_id }]. after: a package nobody was seen bringing came between then and t. Best Nest Camera names its files instead of a picture; the rest is the same.
 * cam, file: which camera it was and which recording, where the entry says (see visits). wrong: also what the camera
 * itself called nobody, marked `no`.
 */
export function noted(entries, wrong = false) {
  const out = [];
  for (const e of list(entries)) {
    if (!e || typeof e !== "object" || !Number.isFinite(e.t)) continue;
    const k = list(e.k), kind = k.includes("package") ? "package" : k.includes("ring") ? "ring" : k.includes("person") ? "seen" : k.includes("open") || k.includes("unlock") ? "door" : null;
    if (!kind) continue;
    const c = str(e.c), no = NOBODY.test(c), file = (n) => /^[\w.,-]+$/.test(str(n)), pics = [], which = { cam: str(e.s), file: file(e.d) && file(e.b) ? `${e.d}/${e.b}` : "" };
    if (no && kind === "seen") { if (wrong) out.push({ t: e.t, kind, no, ...which }); continue; }
    if (str(e.picture)) pics.push(str(e.picture));
    if (file(e.look)) pics.push(`/media/local/bestnest/.looks/${e.look}.webp`);
    if (file(e.d) && file(e.b)) pics.push(...(e.m ? [`/media/local/bestnest/${e.d}/${e.b}.webp`] : []), `/media/local/bestnest/${e.d}/${e.b}.jpg`);
    const say = no ? "" : c || str(e.package); // (a visit whose caption did not come: what was left)
    const path = str(e.path) || (str(e.s) && "look" in e ? `/best-nest?camera=${encodeURIComponent(e.s)}${file(e.d) && file(e.b) ? `&day=${e.d}&event=${encodeURIComponent(e.b)}` : ""}` : "");
    out.push({ t: e.t, kind: brought(kind, say), place: str(e.n), words: say, pics, path, entity: str(e.entity_id), ...(Number.isFinite(e.after) && e.after < e.t ? { after: e.after } : {}), ...which });
  }
  return out;
}

const at = (place) => `${/(?:stairs|stairway|staircase|landing|bridge)$/.test(place) ? "on" : "in"} ${place}`;
/** Hits that follow each other closely are one stretch. */
const stretches = (l, cut = 0) => l.slice().sort((a, b) => a.t - b.t).reduce((out, h) => {
  const last = out[out.length - 1];
  if (last && h.t - last.end < STILL && !(last.t <= cut && h.t > cut)) { last.end = Math.max(last.end, h.end); if (!last.places.includes(h.place)) last.places.push(h.place); } else out.push({ t: h.t, end: h.end, places: [h.place] });
  return out;
}, []);
/**
 * Someone came in: a door that opened, and movement inside in the ten minutes after it. No more is known than that,
 * and no less is asked: movement before the door is nobody coming in by it. It lasts until the house has been still
 * for a quarter of an hour, and takes every door that opens meanwhile, and the movement of the minute before the door
 * (see LAG). doors: [{ t }], hits: [{ t, end, on }], both in order; till: no movement is known of after this.
 * -> [{ t, end, doors, hits }]
 */
function comings(doors, hits, till) {
  const out = [], end = (h) => (h.on ? till : Math.min(till, h.end)); let cur = null, i = 0;
  const grow = () => { for (; i < hits.length && hits[i].t - cur.end < STILL; i++) { cur.hits.push(hits[i]); cur.end = Math.max(cur.end, end(hits[i])); } };
  for (const d of doors) {
    if (cur && d.t - cur.end < STILL) { cur.doors.push(d); cur.end = Math.max(cur.end, d.t); grow(); continue; }
    while (i < hits.length && hits[i].t < d.t - LAG) i++; // (what moved before it stays movement)
    let j = i; while (j < hits.length && hits[j].t < d.t) j++;
    if (j === hits.length || hits[j].t - d.t > ENTER) continue;
    out.push((cur = { t: d.t, end: d.t, doors: [d], hits: [] })); grow();
  }
  return out;
}
const and = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
/**
 * Movement inside while nobody is home, judged room by room. Not a robot at work. And not in a room that is a pet's:
 * one that moved on three of the days the house stood empty, and on at least half of them, counted day by day from the
 * oldest (the earlier days of this trip and earlier outings, the household's own going and coming left out, and never
 * today: what is judged is no evidence for itself). Once that has been so the room stays a pet's for as long as those
 * days are read, however quiet it is later: what was left out is not told after all. It is said once under what was
 * checked. Until three such days are known a room that moves all the time is taken for one, each room by itself.
 * Movement in any other room is always told. What a door led to on those days (see comings) is not the room's own, up
 * to half an hour after the last door of that visit: a sitter who comes every day makes no room a pet's, and a dog
 * that is about for hours after the walker has left still does.
 * -> { hits: [{ t, end, place, on: not over yet }] in order, notes: what was left out and why, ask: the sensors of the rooms that moved (their earlier days are worth reading: see data) }
 */
export function movement(w, tr) {
  const from = tr.from + SETTLE, to = tr.out ? tr.to : tr.to - COMING, robots = w.units.filter((u) => u.kind === "vacuum").map((u) => w.line(u));
  // (A robot that stops answering in the middle of its work, out of reach in a far room, is at it for half an hour more.)
  const robot = (t) => robots.some((l) => l.some(([a, on], i) => { const n = l[i + 1]; return on && t >= a - 60 && t < (!n ? Infinity : n[1] === null ? n[0] + GRACE : n[0]) + SETTLE; }));
  /** When a sensor went on within these stretches ([from, to, ...], in order): [{ t, end, k: in which of them, on: and it has not gone off since }]. */
  const hits = (l, spans) => {
    const out = []; let k = 0;
    l.forEach(([t, s], i) => { if (s !== "on" || !i || l[i - 1][1] !== "off") return; while (k < spans.length && spans[k][1] < t) k++; if (k < spans.length && t >= spans[k][0] && !robot(t)) out.push({ t, end: l[i + 1]?.[0] ?? t, k, on: i + 1 === l.length }); });
    return out;
  };
  // When the house stood empty, as far as it is known, without the household's own going and coming.
  const today = midnight(Math.floor(to), w.tz), empty = homeBand(w, w.start, to).filter((s) => s.out).map((s) => [s.from + SETTLE, s.to >= to ? to : s.to - COMING]);
  const rooms = new Map(), tell = [], usual = [], often = [], ask = [];
  for (const [e, place] of w.inside || []) rooms.set(place, [...(rooms.get(place) || []), e]);
  // The comings of all the time the house stood empty (looked for once a room is judged): what moved in one of them
  // is no movement of that room's own.
  const opened = () => w.units.filter(way).flatMap((u) => w.line(u).filter(([t, on], i, l) => on && i && l[i - 1][1] === false && empty.some(([a, b]) => t >= a && t <= b)).map(([t]) => ({ t }))).sort((a, b) => a.t - b.t);
  const all = () => [...rooms.values()].flat().flatMap((e) => hits(w.series(e), empty)).sort((a, b) => a.t - b.t);
  let led = null;
  const own = (h) => !(led ||= comings(opened(), all(), to)).some((c) => h.t >= c.t - LAG && h.t <= Math.min(c.end, c.doors[c.doors.length - 1].t + LED));
  for (const [place, ents] of rooms) {
    const lists = ents.map((e) => w.series(e)), mine = lists.flatMap((l) => hits(l, [[from, to]])).map((h) => ({ ...h, place }));
    if (!mine.length) continue;
    ask.push(...ents);
    // The days before today on which it stood empty for three hours or more of what is known of this room, oldest first, and whether the room moved on each.
    const since = Math.max(w.start, Math.min(...lists.map((l) => l[0]?.[0] ?? Infinity))), spans = [], days = [];
    for (let d = midnight(Math.floor(since), w.tz), i = 0; d < today && i < 40; i++) {
      const next = nextDay(d, w.tz), parts = empty.map(([a, b]) => [Math.max(a, d, since), Math.min(b, next), days.length]).filter(([a, b]) => b > a);
      if (parts.reduce((sum, [a, b]) => sum + b - a, 0) >= EMPTY) { spans.push(...parts); days.push(false); }
      d = next;
    }
    for (const h of lists.flatMap((l) => hits(l, spans)).filter(own)) days[spans[h.k][2]] = true;
    let on = 0; const pets = days.some((moved, i) => { if (moved) on++; return on >= 3 && on * 2 >= i + 1; }), n = days.length < 3 ? stretches(mine).length : 0;
    if (pets) usual.push(at(place)); else if (n > 3 && n > (to - from) / 10800) often.push(`${at(place)} ${n} times`); else tell.push(...mine);
  }
  const notes = [usual.length && `Movement ${and(usual)} is usual while nobody is home.`, often.length && `Movement ${and(often)}: taken for a pet.`].filter(Boolean);
  return { hits: tell.sort((a, b) => a.t - b.t), notes, ask };
}
/**
 * What switched while the house stood empty: the lights of a room going on or off, a TV or a speaker starting.
 * [{ t, end: when it went back (null: not yet), on, u, key }] in order. Whose doing each was is not known from the
 * states: see data.causes, which fills w.causes (key -> "own": the thing itself, by a switch on the wall, its own
 * app or timer, a remote; "ha": an automation, script or scene; "app": a person in Home Assistant; "echo").
 * A light put out with a long fade is "off" at once, and each bulb then says "on" again until it is dark: lights on
 * within five minutes of going off by Home Assistant's or a person's doing are that (echo), not news.
 */
export function switches(w, tr) {
  const from = tr.from + SETTLE, to = tr.out ? tr.to : tr.to - COMING, out = [];
  for (const u of w.units) {
    if (!SWITCHED.has(u.kind)) continue;
    const lit = u.kind === "lights" || u.kind === "light";
    w.line(u).forEach(([t, on], i, l) => {
      if (!i || on === null || l[i - 1][1] !== !on || t < from || t > to || (!lit && !on)) return;
      const end = on ? l[i + 1]?.[0] ?? null : null;
      if (on ? end !== null && end - t < BLIP : t - l[i - 1][0] < BLIP) return;
      out.push({ t, end, on, u, key: `${u.key}|${Math.round(t)}` });
    });
  }
  return out.sort((a, b) => a.t - b.t);
}
/** Of what switched, whose doing is known: w.causes with the echoes found. A change nobody was asked about yet has none. */
export function judged(w, list) {
  const out = new Map();
  for (const c of list) {
    let who = w.causes?.get(c.key);
    if (who === "own" && c.on && c.u.kind.startsWith("light")) { const before = list.filter((x) => x.u === c.u && x.t < c.t).pop(); if (before && !before.on && c.t - before.t <= ECHO && ["ha", "app", "echo"].includes(out.get(before.key))) who = "echo"; }
    if (who) out.set(c.key, who);
  }
  return out;
}
/**
 * Of that, what is told: what the thing did by itself, as far as Home Assistant knows (neither it nor a person in its
 * app did it). A TV and the speaker under it are one. Lights that came on and went off again are one, with a length.
 * A thing that switches by itself more than three times, on three or more days, has a timer or a mind of its own: it
 * is not told, and said once under what was checked.
 * -> { events: [{ t, end, kind: "switch", what: "tv" | "music" | "lights", on, place, key }], notes }
 */
export function switched(w, tr) {
  const list = switches(w, tr), who = judged(w, list), own = list.filter((c) => who.get(c.key) === "own");
  const events = [], often = [];
  for (const u of new Set(own.map((c) => c.u))) {
    const mine = own.filter((c) => c.u === u), lit = u.kind.startsWith("light"), ons = mine.filter((c) => c.on);
    // (An off that ends an on that is told is its end, not one more thing.)
    const tell = mine.filter((c) => c.on || !ons.some((o) => o.end !== null && Math.abs(o.end - c.t) < 2));
    const where = u.place || "", name = (u.label || u.name || "").replace(/^the /, "");
    const what = lit ? "lights" : u.kind === "tv" ? "tv" : "music";
    const place = lit ? (u.kind === "lights" && where ? `in ${where}` : `the ${name}`) : where ? `in ${where}` : `the ${name}`;
    if (tell.length > 3 && new Set(tell.map((c) => midnight(Math.floor(c.t), w.tz))).size >= 3) { often.push(lit ? (u.kind === "lights" && where ? `the lights in ${where}` : `the ${name}`) : what === "tv" ? (where ? `the TV in ${where}` : `the ${name}`) : where ? `music in ${where}` : `the ${name}`); continue; }
    for (const c of tell) events.push({ t: c.t, end: c.end, kind: "switch", what, on: c.on, lone: u.kind === "light" || (!lit && !where), place, area: u.area || null, words: "", pics: [], path: "", unit: u.key });
  }
  events.sort((a, b) => a.t - b.t);
  // A TV and what plays its sound, in one room at one time: the TV.
  const one = events.filter((e) => !(e.what === "music" && e.area && events.some((x) => x.what === "tv" && x.area === e.area && Math.abs(x.t - e.t) <= BLIP)));
  const many = often.length > 1 || /^the lights /.test(often[0] || "");
  const notes = often.length ? [`${cap(and(often))} ${many ? "switch" : often[0].startsWith("music") ? "starts" : /^the TV /.test(often[0]) ? "comes on" : "switches"} by ${many ? "themselves" : "itself"} while nobody is home.`] : [];
  return { events: one, notes };
}
/**
 * Water, smoke or gas that a sensor told of: [{ t, place, cls, over: gone again }]. Read from what the sensor said, its
 * silences left out: one that fell silent wet is not over, one that came back dry, or fell silent dry, is.
 */
function dangers(w, from, to, cut = 0) {
  const out = [];
  for (const u of w.units) if (u.kind === "bad" && ALARM.has(u.cls)) {
    let last = null;
    w.line(u).filter((r) => r[1] !== null).filter((r, i, l) => !i || l[i - 1][1] !== r[1]).forEach(([t, on], i, l) => {
      if (!on || !i || t < from || t > to) return; // (the first row: wet already, when is not known)
      const over = l[i + 1]?.[1] === false && l.at(-1)[1] === false;
      if (last && t - last.end < AGAIN && !(last.t <= cut && t > cut)) { last.end = l[i + 1]?.[0] ?? to; last.over = over; return; }
      out.push((last = { t, end: l[i + 1]?.[0] ?? to, place: u.label === u.place ? `in ${u.place}` : `at ${u.label || u.name}`, cls: u.cls, over }));
    });
  }
  return out;
}

/**
 * What happened in the trip, oldest first: [{ t, kind, place, words, pics, path, key }]. moved: movement(), if it is at hand.
 * kind "entry": someone came in, from t to end, by the door `place`; going: and the house has not been still since.
 * cut: up to when it was seen and put away ("Clear"). What comes after that is news of its own, however soon: it never
 * joins what was put away, or the bell that rings two minutes after "Clear" would be "All quiet."
 */
export function happened(w, tr, moved = movement(w, tr), own = switched(w, tr), cut = 0) {
  const from = tr.from + GOING, to = tr.out ? tr.to : tr.to - COMING, within = (t, end = to) => t >= from && t <= end;
  const all = noted(w.states[w.timeline]?.attributes?.entries), seen = w.timeline ? all : w.sightings || [], out = [];
  for (const e of seen.filter((x) => x.kind !== "door" && within(x.t, x.kind === "ring" ? tr.to : to)).sort((a, b) => a.t - b.t)) {
    const last = out[out.length - 1];
    if (last && !e.after && e.t - last.end < SAME && !(last.end <= cut && e.t > cut)) { // the same person, seen by the next camera or a moment later
      last.end = e.t; last.pics.push(...(e.pics || [])); last.of.push(e);
      if (e.kind === "package" || (e.kind === "ring" && last.kind !== "package")) last.kind = e.kind;
      if (!last.words && e.words) { last.words = e.words; last.place = e.place; last.path = e.path; last.pics = [...(e.pics || []), ...last.pics]; }
    } else out.push({ ...e, pics: [...(e.pics || [])], end: e.t, of: [e] }); // (of: what it was put together from)
  }
  const p = w.opts.package, came = p?.entity ? w.series(p.entity).filter(([t, s], i, l) => s === "on" && i > 0 && l[i - 1][1] === "off" && t >= from && t <= tr.to).map(([t]) => t) : [];
  for (const t of came) {
    const near = out.filter((e) => t - e.t <= PARCEL && e.t - t <= 120 && !(e.end <= cut && t > cut)), by = near.filter((e) => e.kind === "package").pop() || near.pop();
    if (by) { by.kind = "package"; by.end = Math.max(by.end, t); by.path ||= p.path; if (!by.pics.length && p.camera) by.pics.push(p.camera); }
    else out.push({ t, kind: "package", place: p.where || "", words: "", pics: p.camera ? [p.camera] : [], path: p.path });
  }
  if (came.length) out.sort((a, b) => a.t - b.t);
  else if (tr.open && p?.entity) {
    // One that lay there already where the record begins, and still does: whether it came before they left is not
    // known either. It keeps its mark, at the line's left end, and is not said to have come then.
    const [state, since] = w.stateAt(p.entity, tr.from + 1);
    if (state === "on" && w.stateAt(p.entity, tr.to)[1] === since) out.push({ t: tr.from, kind: "package", old: true, place: p.where || "", words: "", pics: p.camera ? [p.camera] : [], path: p.path });
  }
  const doors = [];
  for (const u of w.units) {
    if (u.kind !== "lock" && u.kind !== "door") continue;
    w.line(u).forEach(([t, on], i, l) => {
      if (!on || !i || l[i - 1][1] !== false || !within(t)) return;
      const name = u.label || u.name, shot = all.find((e) => e.kind === "door" && u.ents.includes(e.entity) && Math.abs(e.t - t) < 60);
      const twin = doors.find((d) => d.place === name && Math.abs(d.t - t) < PARCEL && !(d.t <= cut && t > cut)); // its lock and its contact are one door
      if (twin) { twin.t = Math.min(twin.t, t); twin.way ||= way(u); if (u.kind === "door") twin.how = "opened"; if (shot) { twin.pics = [...twin.pics, ...shot.pics]; twin.path ||= shot.path; twin.of.push(shot); } return; }
      doors.push({ t, kind: "door", place: name, words: "", how: u.kind === "door" ? "opened" : "unlocked", way: way(u), pics: shot?.pics || [], path: shot?.path || "", of: shot ? [shot] : [] });
    });
  }
  doors.sort((a, b) => a.t - b.t);
  // Someone came in (see comings): the door, what moved after it and every door since are one thing, with a length.
  // By a way into the house only: a window that opens, or a room's own door, is told as itself (a draught, the cat).
  // Not in the first minutes after leaving. And not one that was still going on when somebody was home again and had
  // begun in the quarter of an hour before: most likely they themselves, with a phone that took its time. Those are
  // told as before, a door and movement.
  const part = new Set(), entries = [];
  for (const c of comings(doors.filter((d) => d.t >= tr.from + SETTLE && d.way), moved.hits, to)) {
    const lasts = to - c.end < STILL;
    if (!tr.out && lasts && to - c.t < STILL) continue;
    // Who it was. Seen at a camera, or at the bell, in the five minutes before the door: the one who came in, and
    // their picture and caption lead. Seen meanwhile by a camera in a room inside, at a door of it that opened later,
    // or just after the house fell still: the same one. Anyone else seen or ringing meanwhile is somebody else, and
    // a box that was left keeps its own mark.
    const by = (e, a) => e.end >= a - SEEN && e.t <= a + SEEN, later = (e) => (w.indoors(e.place) && e.t > c.t && e.t <= (lasts ? to : c.end + SEEN)) || c.doors.slice(1).some((d) => by(e, d.t)) || (!lasts && e.end >= c.end && e.t <= c.end + SEEN);
    const who = out.filter((e) => !part.has(e) && (e.kind === "seen" || e.kind === "ring") && ((e.end >= c.t - SEEN && e.t <= c.t + LAG) || (e.kind === "seen" && later(e))));
    const lead = who.find((e) => e.words) || who[0], shown = [...(lead ? [lead] : []), ...who.filter((e) => e !== lead), ...c.doors];
    for (const x of [...who, ...c.doors, ...c.hits]) part.add(x);
    entries.push({ t: c.t, end: c.end, kind: "entry", going: tr.out && lasts, place: c.doors[0].place, words: lead?.words || "", pics: shown.flatMap((x) => x.pics), path: shown.find((x) => x.path)?.path || "", of: shown.flatMap((x) => x.of || []) });
  }
  const rest = (l) => l.filter((x) => !part.has(x));
  const stir = stretches(rest(moved.hits), cut).map((m) => ({ ...m, kind: "motion", place: m.places.length > 1 ? `in ${m.places.length} rooms` : at(m.places[0]), words: "", pics: [], path: "" }));
  const bad = dangers(w, tr.from, tr.to, cut).map((d) => ({ ...d, kind: "danger", words: "", pics: [], path: "" }));
  const blind = (w.gaps || []).filter((g) => g.to > tr.from && g.from < tr.to).map((g) => ({ t: Math.max(g.from, tr.from), end: Math.min(g.to, tr.to), more: !!g.more, kind: "offline", place: "", words: "", pics: [], path: "" }));
  // What switched by itself: not while someone who came in was about (that is theirs, and told with them).
  const lit = own.events.filter((e) => !entries.some((c) => e.t >= c.t - LAG && e.t <= c.end + LED));
  return [...rest(out), ...rest(doors), ...entries, ...stir, ...lit, ...bad, ...blind].sort((a, b) => a.t - b.t).map((e) => ({ ...e, key: `${e.kind}:${Math.round(e.t)}${["switch", "danger", "door"].includes(e.kind) ? `:${e.unit || e.place}` : ""}` })); // (power that comes back lights three rooms in one second: three things)
}

export const bare = (n) => cap(String(n).replace(/^(?:the|at the|at) /, ""));
const LONG = 48; // a caption longer than this is no headline
const SAYS = { package: /\b(?:packages?|parcels?|box(?:es)?|envelopes?|deliver\w*)\b/i, ring: /\b(?:ring(?:s|ing)?|rang|(?:door ?)?bell)\b/i }; // a caption that says itself that something was brought, that somebody rang
/** What the camera saw, where that is all there is to say: a short caption that hides nothing else that is known (that somebody rang, that a package came). */
export const headline = (e) => (e.words && e.words.length <= LONG && (e.kind === "seen" || SAYS[e.kind]?.test(e.words)) ? cap(e.words.replace(/[.\s]+$/, "")) : "");
// Where a person stands, by the last word of the place: "on the driveway", "in the yard", and "at" anything else.
const ON = /(?:drive ?way|porch|patio|deck|terrace|balcony|lawn|street|side ?walk|steps|stoop)$/, IN = /(?:yard|garden|garage|car ?port|court|shed|alley)$/;
const person = (e) => { const p = norm(e.place).replace(/^the /, ""); return p ? `Person ${ON.test(p) ? "on" : IN.test(p) ? "in" : "at"} ${the(p)}` : "Someone was seen"; };
/** "10:02", and on another day than o.now which one: "Sat 10:02 PM", "Feb 4 10:02 PM". */
const hour = (t, tz, o) => `${o?.now && dayOf(t, tz, o.now) ? `${dayOf(t, tz, o.now)} ` : ""}${clock(t, tz, { ...o, ampm: !!o?.full || !!(o?.now && dayOf(t, tz, o.now)) })}`; // (with its half of the day: on another day, and with full, on a line that holds a whole day)
/** How long someone was inside, once it is over and worth a word: "2 h". */
const stay = (e) => (!e.going && e.end - e.t >= 60 ? span(e.end - e.t) : "");
/**
 * What switched by itself, as it is said under its mark and when it is all there is: "The TV was on in the living room
 * for 30 min", "Music played in the kitchen for 1 h", "Lights came on in the hall", "The porch light went off". brief:
 * in a line with other things, no length.
 */
const turned = (e, brief = false) => {
  const over = e.on && e.end !== null && e.end - e.t >= 60, run = over && !brief ? ` for ${span(e.end - e.t)}` : "";
  if (e.lone) return `${cap(e.place)} ${!e.on ? "went off" : over ? `was on${run}` : "came on"}`;
  if (e.what === "music") return `Music ${over ? "played" : "started"} ${e.place}${run}`;
  return `${e.what === "tv" ? "The TV" : "Lights"} ${!e.on ? "went off" : over ? `${e.what === "tv" ? "was" : "were"} on` : "came on"} ${e.place}${run}`;
};
/** One thing that happened, in its own words. That someone came in is what is known: a caption does not say it for them. */
export const words = (e, tz, o) => (e.kind === "entry" ? (e.going ? `Someone is inside, since ${hour(e.t, tz, o)}` : `Someone came in${stay(e) && ` for ${stay(e)}`}`) : headline(e) ? headline(e) : e.kind === "ring" ? "Someone rang" : e.kind === "package" ? (e.old ? `A package ${e.place || "at the door"}` : "A package came") : e.kind === "door" ? `${bare(e.place)} ${e.how}` : e.kind === "motion" ? `Motion ${e.place}` : e.kind === "switch" ? turned(e) : e.kind === "danger" ? `${DANGER[e.cls]} ${e.place}${e.over ? `, now ${e.cls === "moisture" ? "dry" : "clear"}` : ""}` : e.kind === "offline" ? `The house was offline for ${e.more ? "more than " : ""}${span(e.end - e.t)}` : person(e));
/**
 * The trip in one line: "All quiet." / "Someone rang." / "3 visits, a package." / "Someone came in for 2 h." / "The TV
 * was on in the office for 30 min, until 4:54." Someone inside now is the whole line, whatever else there was: "Someone
 * is inside, since 10:02." (tz, o: for those hours.)
 */
export function told(events, sure = true, tz, o) {
  if (!events.length) return sure ? "All quiet." : "All seems quiet.";
  const one = events.length === 1 ? events[0] : events.find((e) => e.going);
  // One thing that switched and is over: also until when, so that "was on" is not read as "is on" ("... for 1 h 25 min, until 4:54.").
  if (one) return `${words(one, tz, o)}${one.kind === "switch" && one.on && one.end !== null && one.end - one.t >= 60 ? `, until ${hour(one.end, tz, o)}` : ""}.`;
  const bits = kinds(events, o), say = (l) => cap(l.map((b) => b.text).join(", "));
  if (bits.length <= 3) return `${say(bits)}.`;
  const first = foremost(bits); // the line shows them all
  return `${say(first)}, ${events.length - first[0].n - first[1].n} more.`;
}
/** The two kinds that matter most, when not all can be said. */
export const foremost = (bits) => [...bits].sort((a, b) => a.rank - b.rank).slice(0, 2);
/** Several things by their kind, each kind counted in a few words: [{ text: "3 packages", list: those things, n, rank }]. */
export function kinds(events, o) {
  const of = (...k) => events.filter((e) => k.includes(e.kind)), bits = [], times = (l) => (l.length > 1 ? ` ${l.length} times` : "");
  const bit = (list, rank, text) => { if (list.length) bits.push({ n: list.length, rank, text: text(list), list }); }; // rank: what matters most, when not all can be said
  bit(of("danger"), 0, (l) => (l.length > 1 ? `${l.length} alarms` : `${DANGER[l[0].cls].toLowerCase()} ${l[0].place}`));
  bit(of("entry"), 1, (l) => `someone came in${times(l)}`); // (how long: under its mark)
  bit(of("motion"), 2, (l) => `motion inside${times(l)}`);
  bit(of("seen", "ring"), 4, (l) => (l.length === 1 ? "a visit" : `${l.length} visits`));
  bit(of("package"), 5, (l) => (l.length > 1 ? `${l.length} packages` : "a package"));
  bit(of("door"), 3, (l) => { const how = l.some((d) => d.how === "opened") ? "opened" : "unlocked", names = new Set(l.map((d) => d.place)); return names.size > 1 ? `${names.size} doors ${how}` : `${bare(l[0].place).toLowerCase()} ${how}${times(l)}`; });
  const own = new Map(); for (const e of of("switch")) own.set(e.unit, [...(own.get(e.unit) || []), e]);
  // (o.each: all that stands behind one dot of the line. Two things that switched are both named there: "music in the kitchen, TV in the den 2 times".)
  if (o?.each && own.size && (own.size > 1 || bits.length) && own.size + bits.length <= 3) for (const l of own.values()) bit(l, 3.5, () => `${l[0].lone ? l[0].place : `${l[0].what === "tv" ? "TV" : l[0].what === "music" ? "music" : "lights"} ${l[0].place}`}${times(l)}`);
  else bit(of("switch"), 3.5, (l) => { // how long stands under its mark
    if (own.size > 1) return `${l.length} things switched`;
    const e = l[0];
    if (o?.each && e.what === "tv" && !e.lone && l.every((x) => x.on)) return `the TV was on ${e.place}${times(l)}`;
    // One: in the past, so that it is not read as how things are ("the TV was on in the office"). Several: counted.
    if (l.length === 1) return ((x) => x[0].toLowerCase() + x.slice(1))(turned(e, true));
    return `${e.lone ? `${e.place} ${e.what === "lights" ? "switched" : "on"}` : e.what === "music" ? `music ${e.place}` : `${e.what === "tv" ? "TV on" : "lights switched"} ${e.place}`}${times(l)}`;
  });
  bit(of("offline"), 6, (l) => `offline for ${l.some((g) => g.more) ? "more than " : ""}${span(l.reduce((sum, g) => sum + g.end - g.t, 0))}`);
  return bits;
}
/**
 * Under a picture: when (on a longer trip also the day: o.now; "before", for what was there already), and what the
 * headline has not said already. Someone who came in: when, for how long, and who (by the camera's caption) or by which
 * door: "Sat 10:00 · 2 h", "Front door".
 */
export function label(e, alone, tz, o) {
  // (What lay there already where the record begins: the day it begins, never its hour, which is only when the house was last read.)
  const other = o?.now && dayOf(e.t, tz, o.now), at = e.old ? `before ${other || hour(e.t, tz, o)}` : `${e.after ? "by " : ""}${hour(e.t, tz, o)}`, place = ["door", "motion", "danger", "offline", "switch"].includes(e.kind) ? "" : bare(e.place);
  if (e.kind === "entry") return [at + (!alone && stay(e) ? ` · ${stay(e)}` : ""), (e.words && cap(e.words)) || place];
  return [at, alone && !(e.kind === "package" && e.words) ? place : (e.words && cap(e.words)) || (e.kind === "seen" && place) || words(e)];
}

/**
 * What stands at the ends of the line, and the days between on a longer trip: [{ at (0 to 1), text }]. When they left
 * is not known: nothing at the left end, or the day the ten days that are read begin ("since Sun"), and never an hour.
 */
export function ends(tr, tz, o) {
  const long = tr.to - tr.from > 20 * 3600, now = o?.now ?? tr.to, day = (t) => dayOf(t, tz, now) || local(t, tz).weekday.slice(0, 3), week = /\d/.test(day(tr.from)), at = (t) => `${long ? `${day(t)} ` : ""}${clock(t, tz, { ...o, ampm: false })}`;
  const out = [{ at: 0, text: !tr.open ? at(tr.from) : tr.far ? `since ${day(tr.from)}` : "" }, { at: 1, text: tr.out ? "now" : at(tr.to) }], days = (tr.to - tr.from) / 86400;
  if (days >= 1.5) for (let m = nextDay(midnight(tr.from, tz), tz), i = 0; m < tr.to && i < 40; m = nextDay(m, tz), i++) { const x = (m - tr.from) / (tr.to - tr.from); if (x > (week ? 0.4 : 0.24) && x < 0.86 && (days <= 5 || i % Math.ceil(days / 4) === 0)) out.push({ at: x, text: day(m + 3600) }); }
  return out;
}
/** "Out since 9:06", "Out since Sat", "Out 6 days"; when they left is not known: "Out 10+ days", or "Nobody home". Back home: "Out 9:06 – 5:26". It is where the line begins, so the line need not say it. */
export const outSince = (tr, tz, o, now) => {
  if (!tr.out) { const [a, b] = ends(tr, tz, o); return a.text && !tr.open ? `Out ${a.text} – ${b.text}` : "While you were out"; }
  if (tr.open) return tr.least && tr.to - tr.from >= 86400 ? `Out ${Math.floor((tr.to - tr.from) / 86400)}+ days` : "Nobody home";
  const days = Math.round((midnight(now, tz) - midnight(tr.from, tz)) / 86400);
  return days <= 0 ? `Out since ${clock(tr.from, tz, { ...o, ampm: false })}` : days === 1 ? `Out since ${dayOf(tr.from, tz, now)}` : `Out ${days} days`;
};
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

/**
 * Places on a line moved apart: each at least gaps[i] from the one before it (gaps[0]: from where the line begins, the
 * last of the gaps: to its end at `width`), and all of them moved as little as can be (least squares: neighbours that
 * would stand too close share one move). xs: where each is, in px, in order; gaps: one more than xs. Gaps that do not
 * fit the line are all cut by the same share. pin { i, x, tight }: this one stands at x. Where the others on one side
 * of it have no room for that, their gaps are cut, to `tight` of what was asked at most (1: not at all); only then does
 * the pinned one give way.
 */
export function spread(xs, gaps, width, pin = null) {
  const n = xs.length, sum = (l) => l.reduce((a, b) => a + b, 0), need = sum(gaps), all = need > width ? gaps.map((x) => (x * width) / need) : gaps;
  const fit = (g, from, to, lo, hi) => { // xs[from .. to) between lo and hi
    const off = [], pools = [], out = [];
    for (let i = from, s = 0; i < to; i++) { s += g[i]; off.push(s); }
    const room = Math.max(0, hi - lo - (off[off.length - 1] || 0) - g[to]);
    for (let i = from; i < to; i++) {
      pools.push({ sum: xs[i] - lo - off[i - from], n: 1 });
      for (let p = pools.length - 1; p > 0 && pools[p - 1].sum / pools[p - 1].n > pools[p].sum / pools[p].n; p--) { pools[p - 1].sum += pools[p].sum; pools[p - 1].n += pools[p].n; pools.pop(); }
    }
    for (const p of pools) for (let k = 0; k < p.n; k++) out.push(lo + Math.min(room, Math.max(0, p.sum / p.n)) + off[out.length]);
    return out;
  };
  if (!pin || !(pin.i >= 0 && pin.i < n)) return fit(all, 0, n, 0, width);
  // (What is kept free at the line's two ends is not cut: only what stands between two things.)
  const first = all[0], end = all[n], before = sum(all.slice(0, pin.i + 1)) - first, after = sum(all.slice(pin.i + 1)) - end, tight = Math.min(1, Math.max(0, pin.tight ?? 1));
  const x = Math.max(first + before * tight, Math.min(width - end - after * tight, pin.x)), l = before > x - first ? (x - first) / before : 1, r = after > width - end - x ? (width - end - x) / after : 1;
  const g = all.map((v, i) => (i === 0 || i === n ? v : v * (i <= pin.i ? l : r)));
  return [...fit(g, 0, pin.i, 0, x), x, ...fit(g, pin.i + 1, n, x, width)];
}
/** A line as it is drawn, straight between the places that were set (ts: moments, xs: their px, both in order): the px of a moment. */
export function place(ts, xs, t) {
  const n = ts.length - 1;
  if (!(t > ts[0])) return xs[0];
  if (t >= ts[n]) return xs[n];
  let i = 0;
  while (i < n - 1 && ts[i + 1] <= t) i++;
  return xs[i] + ((t - ts[i]) / Math.max(1e-9, ts[i + 1] - ts[i])) * (xs[i + 1] - xs[i]);
}
/** And back: the moment at a px of that line. */
export function moment(ts, xs, x) {
  const n = xs.length - 1;
  if (!(x > xs[0])) return ts[0];
  if (x >= xs[n]) return ts[n];
  let i = 0;
  while (i < n - 1 && xs[i + 1] <= x) i++;
  return ts[i] + ((x - xs[i]) / Math.max(1e-9, xs[i + 1] - xs[i])) * (ts[i + 1] - ts[i]);
}
/**
 * Where a knob stands for a finger at x: under it, wherever it goes, and drawn in by each thing on the way, as a dial is
 * by its notches. notches: [{ x, reach }]: within `reach` px it comes to rest on the thing and leaves it again without a
 * jump and without a stop: never faster than 4/3 of the finger, and never further from it than 0.15 of reach. Between two
 * near things each reaches half way.
 */
export function slide(x, notches) {
  const n = notches.reduce((a, b) => (a && Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b), null);
  if (!n) return x;
  const d = x - n.x, beside = notches.reduce((a, m) => ((m.x - n.x) * d > 0 ? Math.min(a, Math.abs(m.x - n.x)) : a), Infinity), u = Math.abs(d) / Math.min(n.reach, beside / 2);
  return u < 1 ? n.x + d * u * (2 - u) : x;
}
