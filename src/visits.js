// Who came by, the whole day. The day line keeps a mark for every visit in its 24 hours, whoever was home, and for
// what each time out told (a door, movement, a package, a leak, the hours offline), long after "while you were out"
// is closed. Where the visits are read, in this order: Best Nest Camera's recordings (every event of the day, with
// the zone of the picture it was in), another timeline sensor's entries, or the cameras' and doorbells' own entities.
// The household itself is left out as far as that can be told: no name is known, only doors and phones.
import { wall } from "./clock.js";
import { bare, brought, COMING, GOING, happened, headline, label, NOBODY, noted, PARCEL, told, trips, way, words } from "./trip.js";
import { cap } from "./say.js";
import { inside, norm } from "./world.js";

const NEAR = 180;  // seen this soon after a door of the house opened or one of them went, or this close to one of them coming: the household
const ENTER = 45;  // seen this soon before a door opened: one of them, walking in. Later than that the door was opened to whoever stood there, or to fetch what they left
const AGAIN = 600; // one camera, again within this: the same visit
const TWIN = 120;  // a timeline's entry and a recording of one camera this close: one mark
// A zone of a camera's picture that is not the home's own ground, by its name: who walks there is passing by.
const STREET = /(?:^| )(?:street|side ?walk|pavement|road|neighbou?r)/;

const FILE = /^(\d{2})(\d{2})(\d{2})\.([a-z0-9_]+)\.([a-z,]+)\.([A-Za-z0-9,_-]+)\.\d+\.\d+\.m[01]\.(jpg|webp|mp4)$/;
/**
 * Best Nest Camera's recordings of one day, from the names in that day's folder:
 * <HHMMSS>.<camera>.<what was seen>.<zones>.<late>.<seconds>.<m1|m0>, as .jpg (a still), .webp (a moving one), .mp4.
 * What was seen: person, ring, motion, sound, open, unlock, joined by commas; zones the same, "-" for none.
 * day: "2026-02-11", t0: that day's midnight, told: what was written about them, { "<day>/<name>": caption }.
 * -> [{ t, cam, kinds, zones, day, base, words, pics, path }] oldest first
 */
export function recorded(titles, day, t0, tz, told = {}) {
  const by = new Map();
  for (const title of titles || []) {
    const m = typeof title === "string" ? FILE.exec(title) : null;
    if (!m || +m[1] > 23 || +m[2] > 59 || +m[3] > 59) continue;
    const base = title.slice(0, title.lastIndexOf(".")), said = told?.[`${day}/${base}`];
    if (!by.has(base)) by.set(base, { t: wall(t0, +m[1] * 3600 + +m[2] * 60 + +m[3], tz), cam: m[4], kinds: m[5].split(","), zones: m[6].split(",").map((z) => z.replace(/^D-/, "").replace(/[-_]+/g, " ").trim()).filter((z) => /[A-Za-z]/.test(z)), day, base, words: typeof said === "string" ? said.split(" · ")[0].trim() : "", has: new Set() });
    by.get(base).has.add(m[7]);
  }
  return [...by.values()].map(({ has, ...r }) => ({ ...r, pics: ["webp", "jpg"].filter((x) => has.has(x)).map((x) => `/media/local/bestnest/${day}/${r.base}.${x}`), path: `/best-nest?camera=${r.cam}&day=${day}&event=${encodeURIComponent(r.base)}` })).sort((a, b) => a.t - b.t);
}

/**
 * What a camera outside saw, one for each time: { t, kind, cam: which camera, place, words, pics, path, mine: of the
 * household, by what was seen }. A person or a ring: not in the street, not indoors, and not what the camera itself
 * called nobody. free: from a sensor that lists what counts already.
 */
function outdoors(w) {
  const indoors = (name) => inside(name) ?? w.indoors(name), title = (cam) => cam.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  if (w.nest) {
    const seen = (w.recorded || []).filter((r) => (r.kinds.includes("person") || r.kinds.includes("ring")) && !(r.zones.length && r.zones.every((z) => STREET.test(norm(z)))) && !(indoors(r.cam) || (r.zones.length && r.zones.every((z) => inside(z)))) && !(NOBODY.test(r.words) && !r.kinds.includes("ring")))
      .map((r) => ({ ...r, kind: r.kinds.includes("ring") ? "ring" : "seen", place: title(r.cam), mine: r.kinds.includes("open") || r.kinds.includes("unlock") }));
    return { seen, free: false };
  }
  if (w.timeline) return { seen: noted(w.states[w.timeline]?.attributes?.entries).filter((e) => e.kind !== "door").map((e) => ({ ...e, cam: e.cam || e.place })), free: true }; // (its entries, as they are)
  return { seen: (w.sightings || []).filter((x) => x.kind === "ring" || !indoors(x.place)).map((x) => ({ ...x, cam: x.place })), free: false };
}

/** When the household itself was at a door: { opened: one of the house, or a lock, came: one of them got home, went }. */
function household(w) {
  const ways = w.units.filter(way); // (a room's own door is no way out: who opens it is not on the way to a camera outside)
  const moves = w.units.filter((u) => u.kind === "person").flatMap((u) => w.line(u).filter((r) => r[1] !== null).filter((r, i, l) => i && l[i - 1][1] !== r[1]));
  return { opened: ways.flatMap((u) => w.line(u).filter(([, on], i, l) => on && i && l[i - 1][1] === false)).map((r) => r[0]), came: moves.filter((r) => r[1]).map((r) => r[0]), went: moves.filter((r) => !r[1]).map((r) => r[0]) };
}
/** Whether someone seen outside at t was one of them, as far as their doors and phones tell: come out, gone, or on the way in. */
const theirs = ({ opened, came, went }, t) => opened.some((x) => t - x <= NEAR && x - t <= ENTER) || went.some((x) => t >= x && t - x <= NEAR) || came.some((x) => Math.abs(x - t) <= NEAR);

/**
 * Who came by between `from` and now, beside what the trips tell (trs: trips()):
 * [{ t, end, kind: "seen" | "ring", place, words, pics, path, open: a camera to open, of: what it was put together from }].
 * A person at a camera outside, or a ring (see outdoors). One camera again within ten minutes is the same visit. While
 * somebody is home the household is left out: a visit that began in the three minutes after a door of the house, a lock or
 * the garage opened or one of them went, just before a door opened (they walk in), or within three minutes of one of them
 * coming home, and a recording made because a door opened. Who stood there a while before a door opened, or before one of
 * them left, is a visitor: a courier's box is fetched a minute later. A ring always counts, and so does who brought a
 * package (see parcels).
 */
export function visits(w, from, now, trs = trips(w, from, now), { seen, free } = outdoors(w)) {
  // The house stood empty ("out"), the household was just leaving it or about to be back (as a trip takes it), or somebody was home.
  const part = (t) => { const tr = trs.find((x) => t >= x.from && t <= x.to); return !tr ? "home" : t < tr.from + GOING ? "going" : !tr.out && t > tr.to - COMING ? "coming" : "out"; };
  const own = household(w), ours = (t) => theirs(own, t);
  const groups = [], last = new Map();
  for (const x of seen.filter((s) => s.t >= from && s.t <= now).sort((a, b) => a.t - b.t)) {
    const g = last.get(x.cam);
    if (g && x.t - g.end < AGAIN) { g.end = x.t; g.of.push(x); } else { groups.push({ t: x.t, end: x.t, of: [x] }); last.set(x.cam, groups[groups.length - 1]); }
  }
  const out = [];
  for (const g of groups) {
    const ring = g.of.some((x) => x.kind === "ring"), where = part(g.t);
    // Without Best Nest the trip tells its own visits (see happened), a ring as they come home among them.
    if (!w.nest && (where === "out" || where === "coming")) continue;
    if (where !== "out" && !ring && (where !== "home" || (!free && (g.of[0].mine || ours(g.t))))) continue;
    const lead = g.of.find((x) => x.words) || g.of.find((x) => x.kind === "ring") || g.of[0], rest = g.of.filter((x) => x !== lead);
    out.push({ t: g.t, end: g.end, kind: ring ? "ring" : "seen", place: lead.place, words: lead.words || "", pics: [lead, ...rest].flatMap((x) => x.pics || []), path: lead.path || rest.find((x) => x.path)?.path || "", open: lead.open || "", of: g.of });
  }
  return out;
}

/**
 * Everything the day line marks behind now, oldest first: [{ t, end, kind, place, words, pics, path, key }]. What each
 * time out told (see happened), and who came by (see visits). In a Best Nest home the trips are told from the
 * timeline's entries, as ever, and an entry and a recording of the same camera within two minutes are one mark: the
 * entry's caption, the recording's picture and its place to open.
 */
export function marks(w, from, now) {
  const trs = trips(w, from, now), told = trs.flatMap((tr) => happened(w, tr)).filter((e) => (e.end ?? e.t) >= from), saw = outdoors(w), seen = visits(w, from, now, trs, saw), rest = [];
  const entries = w.nest ? noted(w.states[w.timeline]?.attributes?.entries, true) : [];
  // (An entry names its recording, or its camera; one of another sensor may name neither: then the camera it is called after.)
  const twin = (v, e) => v.of.some((r) => (e.file ? e.file === `${r.day}/${r.base}` : (e.cam ? e.cam === r.cam : !!e.place && norm(e.place) === norm(r.cam)) && Math.abs(e.t - r.t) < TWIN));
  for (const v of seen) {
    const m = w.nest ? told.find((e) => (e.of || []).some((x) => twin(v, x))) : null, e = m ? null : entries.find((x) => twin(v, x));
    if (m) { m.pics = [...new Set([...v.pics, ...m.pics])]; m.path = v.path || m.path; if (!m.words && m.kind !== "door") { m.words = v.words; m.kind = brought(m.kind, v.words); } continue; }
    if (e?.no && v.kind !== "ring") continue; // the camera was wrong, by the entry's own caption
    const say = e && !e.no && !v.words ? { words: e.words, place: e.place || v.place } : {}, kind = e?.kind === "package" ? "package" : brought(v.kind, say.words || v.words);
    rest.push({ ...v, ...say, kind, key: `${v.kind}:${Math.round(v.t)}:${v.of[0].cam}` });
  }
  // A package nobody was seen bringing, found while people were home (at night): it has no recording to stand for it.
  for (const e of entries) if (e.kind === "package" && e.after && e.t >= from && e.t <= now && !told.some((m) => m.kind === "package" && Math.abs(m.t - e.t) < TWIN)) rest.push({ ...e, end: e.t, of: [e], key: `package:${Math.round(e.t)}:${e.cam}` });
  parcels(w, from, now, told, rest, saw.seen);
  return [...told, ...rest].sort((a, b) => a.t - b.t);
}

/**
 * Every package has its mark, also one that came while somebody was home, when no trip tells it: who brought it, with
 * their picture, or (nobody was seen) the package itself. A courier is gone in a minute and the household opens a door to
 * fetch what they left: so whoever was at the door's camera just before the package lay there is not left out as one of
 * the household, unless a door had opened before them (then it is one of them, come out). And one more beside a package
 * that lies there already is not told where they were just at a door: a box that is moved looks like a new one. The
 * camera that looks at the packages is the one the card's `package` opens (`path`: ?camera=...), where it says so.
 * box: when the package was found; it is what joins the mark to the package that lies there now.
 */
function parcels(w, from, now, told, rest, seen) {
  const p = w.opts.package; if (!p?.entity) return;
  const said = w.parcels || [], came = w.series(p.entity).filter(([, s], i, l) => s === "on" && i > 0 && l[i - 1][1] === "off").map(([t]) => ({ t, what: "" }));
  const all = [...said, ...came.filter((c) => !said.some((x) => Math.abs(x.t - c.t) < TWIN))].sort((a, b) => a.t - b.t), newest = all[all.length - 1], own = Object.values(household(w)).flat(), about = (a, b) => own.some((x) => x >= a && x <= b), door = /[?&]camera=([a-z0-9_]+)/i.exec(p.path || "")?.[1] || "";
  for (const c of all) {
    if (c.t < from || c.t > now) continue;
    const near = (m) => c.t - (m.end ?? m.t) <= PARCEL && m.t - c.t <= TWIN, list = [...told, ...rest].filter(near), had = list.find((m) => m.kind === "package");
    const shows = p.camera && c === newest && w.stateAt(p.entity, w.now)[0] === "on" ? [p.camera] : []; // (that camera shows the porch as it was last looked at: it is this package's picture only while it lies there)
    if (had) { had.box ||= c.t; continue; }
    const cam = (x) => (x.of?.[0] || x).cam, at = (x) => cam(x) === door, on = (x) => list.some((m) => m.of?.includes(x) || (cam(m) === x.cam && Math.abs((m.end ?? m.t) - x.t) < TWIN)), who = list.filter((m) => m.kind === "seen" || m.kind === "ring"), by = door ? who.filter(at).pop() : who.pop(); // (somebody in the garden ten minutes before brought nothing to the door)
    const left = seen.filter((x) => !x.mine && x.t <= c.t && c.t - x.t <= PARCEL && x.t >= from && (!door || at(x)) && !about(x.t - NEAR, x.t) && !on(x)).sort((a, b) => a.t - b.t).pop();
    if (by && !(left && left.t > (by.end ?? by.t))) { by.kind = "package"; by.box = c.t; by.end = Math.max(by.end ?? by.t, c.t); by.words ||= c.what; by.path ||= p.path; by.pics = [...by.pics, ...shows]; }
    else if (left) rest.push({ t: left.t, end: c.t, box: c.t, kind: "package", place: left.place, words: left.words || c.what, pics: [...(left.pics || []), ...shows], path: left.path || p.path, open: left.open || "", of: [left], key: `package:${Math.round(left.t)}:${left.cam}` });
    else if (came.some((x) => Math.abs(x.t - c.t) < TWIN) || !about(c.t - PARCEL, c.t)) rest.push({ t: c.t, end: c.t, box: c.t, kind: "package", place: p.where || "", words: c.what, pics: shows, path: p.path, open: "", of: [], key: `package:${Math.round(c.t)}` });
  }
}

/**
 * A mark in a line of words, for under its picture or in its place: ["2:12 PM", "Person at the front door"]. A camera's
 * own caption comes first. That someone came in is said here: on the day line no headline has said it.
 */
export function caption(e, tz, o) {
  const [at, what] = label(e, false, tz, { ...o, now: undefined, full: true });
  if (e.kind === "entry") return [at.split(" · ")[0], words(e, tz, o)];
  return [at, e.kind === "seen" && !e.words ? words(e) : what];
}
/**
 * What a place on the line holds, as the sentence of the screen: all that stands behind one dot, so the small things
 * are told too ("The TV was on in the den 2 times." would else be three blinks under a finger), and one thing in its
 * own words: a camera's caption, where that says it all. Each thing is said once. shown: its picture is on the screen,
 * so where it was needs no word. -> [the sentence, what is left to say under it].
 */
export function here(events, shown, tz, o) {
  const e = events[0], dot = (s) => `${s.replace(/[.\s]+$/, "")}.`;
  if (events.length > 1) return [told(events, true, tz, { ...o, each: true }), ""];
  // (That somebody rang or came in, and a caption too long for a headline: the caption is the line under it.)
  return [told([e], true, tz, o), e.words && !headline(e) ? cap(e.words) : shown || !e.place || ["door", "motion", "danger", "offline", "switch"].includes(e.kind) || (e.kind === "seen" && !e.words) || e.old ? "" : bare(e.place)];
}
