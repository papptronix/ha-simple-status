// Who came by, the whole day. The day line keeps a mark for every visit in its 24 hours, whoever was home, and for
// what each time out told (a door, movement, a package, a leak, the hours offline), long after "while you were out"
// is closed. Where the visits are read, in this order: Best Nest Camera's recordings (every event of the day, with
// the zone of the picture it was in), another timeline sensor's entries, or the cameras' and doorbells' own entities.
// The household itself is left out as far as that can be told: no name is known, only doors and phones.
import { wall } from "./clock.js";
import { bare, COMING, GOING, happened, label, NOBODY, noted, told, trips, way, words } from "./trip.js";
import { cap } from "./say.js";
import { inside, norm, the } from "./world.js";

const NEAR = 180;  // seen this close to a door of the house opening, or to one of them coming or going: the household
const AGAIN = 600; // one camera, again within this: the same visit
const TWIN = 120;  // a timeline's entry and a recording of one camera this close: one mark
// A zone of a camera's picture that is not the home's own ground, by its name: who walks there is passing by.
const STREET = /(?:^| )(?:street|side ?walk|pavement|road|neighbou?r)/;
// Where a person stands, by the last word of the place: "on the driveway", "in the yard", and "at" anything else.
const ON = /(?:drive ?way|porch|patio|deck|terrace|balcony|lawn|street|side ?walk|steps|stoop)$/, IN = /(?:yard|garden|garage|car ?port|court|shed|alley)$/;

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
 * Who came by between `from` and now, beside what the trips tell (trs: trips()):
 * [{ t, end, kind: "seen" | "ring", place, words, pics, path, open: a camera to open, of: what it was put together from }].
 * A person at a camera outside, or a ring: not in the street, not indoors, and not what the camera itself called nobody.
 * One camera again within ten minutes is the same visit. While somebody is home the household is left out: a visit
 * that began within three minutes of a door of the house, a lock or the garage opening, or of one of them coming or
 * going, and a recording made because a door opened. A ring always counts.
 */
export function visits(w, from, now, trs = trips(w, from, now)) {
  // The house stood empty ("out"), the household was just leaving it or about to be back (as a trip takes it), or somebody was home.
  const part = (t) => { const tr = trs.find((x) => t >= x.from && t <= x.to); return !tr ? "home" : t < tr.from + GOING ? "going" : !tr.out && t > tr.to - COMING ? "coming" : "out"; };
  const ways = w.units.filter(way); // (a room's own door is no way out: who opens it is not on the way to a camera outside)
  const own = [...ways.flatMap((u) => w.line(u).filter(([, on], i, l) => on && i && l[i - 1][1] === false)), ...w.units.filter((u) => u.kind === "person").flatMap((u) => w.line(u).filter((r) => r[1] !== null).filter((r, i, l) => i && l[i - 1][1] !== r[1]))].map((r) => r[0]);
  const ours = (t) => own.some((x) => Math.abs(x - t) <= NEAR);
  const indoors = (name) => inside(name) ?? w.indoors(name), title = (cam) => cam.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  // What a camera saw, one for each time: { t, kind, cam: which camera, place, words, pics, path, mine: of the household, by what was seen }.
  let seen, free = false;
  if (w.nest) {
    seen = (w.recorded || []).filter((r) => (r.kinds.includes("person") || r.kinds.includes("ring")) && !(r.zones.length && r.zones.every((z) => STREET.test(norm(z)))) && !(indoors(r.cam) || (r.zones.length && r.zones.every((z) => inside(z)))) && !(NOBODY.test(r.words) && !r.kinds.includes("ring")))
      .map((r) => ({ ...r, kind: r.kinds.includes("ring") ? "ring" : "seen", place: title(r.cam), mine: r.kinds.includes("open") || r.kinds.includes("unlock") }));
  } else if (w.timeline) { seen = noted(w.states[w.timeline]?.attributes?.entries).filter((e) => e.kind !== "door").map((e) => ({ ...e, cam: e.cam || e.place })); free = true; } // (its entries, as they are)
  else seen = (w.sightings || []).filter((x) => x.kind === "ring" || !indoors(x.place)).map((x) => ({ ...x, cam: x.place }));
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
  const trs = trips(w, from, now), told = trs.flatMap((tr) => happened(w, tr)).filter((e) => (e.end ?? e.t) >= from), seen = visits(w, from, now, trs), rest = [];
  const entries = w.nest ? noted(w.states[w.timeline]?.attributes?.entries, true) : [];
  // (An entry names its recording, or its camera; one of another sensor may name neither: then the camera it is called after.)
  const twin = (v, e) => v.of.some((r) => (e.file ? e.file === `${r.day}/${r.base}` : (e.cam ? e.cam === r.cam : !!e.place && norm(e.place) === norm(r.cam)) && Math.abs(e.t - r.t) < TWIN));
  for (const v of seen) {
    const m = w.nest ? told.find((e) => (e.of || []).some((x) => twin(v, x))) : null, e = m ? null : entries.find((x) => twin(v, x));
    if (m) { m.pics = [...new Set([...v.pics, ...m.pics])]; m.path = v.path || m.path; if (!m.words && m.kind !== "door") m.words = v.words; continue; }
    if (e?.no && v.kind !== "ring") continue; // the camera was wrong, by the entry's own caption
    rest.push({ ...v, ...(e && !e.no && !v.words ? { words: e.words, place: e.place || v.place } : {}), key: `${v.kind}:${Math.round(v.t)}:${v.of[0].cam}` });
  }
  return [...told, ...rest].sort((a, b) => a.t - b.t);
}

/**
 * A mark in a line of words, for under its picture or in its place: ["2:12 PM", "Person at the front door"]. A camera's
 * own caption comes first. That someone came in is said here: on the day line no headline has said it.
 */
export function caption(e, tz, o) {
  const [at, what] = label(e, false, tz, { ...o, now: undefined, full: true });
  if (e.kind === "entry") return [at.split(" · ")[0], words(e, tz, o)];
  const place = norm(e.place);
  return [at, e.kind === "seen" && !e.words ? (place ? `Person ${ON.test(place) ? "on" : IN.test(place) ? "in" : "at"} ${the(place)}` : "Someone was seen") : what];
}
/**
 * What a place on the line holds, as the sentence of the screen: all that stands behind one dot, so the small things
 * are told too ("The TV was on in the den 2 times." would else be three blinks under a finger), and one thing in its
 * own words. shown: its picture is on the screen, with the camera's caption on it: then only what kind of thing it was.
 * -> [the sentence, what is left to say under it].
 */
export function here(events, shown, tz, o) {
  const e = events[0], dot = (s) => `${s.replace(/[.\s]+$/, "")}.`;
  if (events.length > 1) return [told(events, true, tz, { ...o, each: true }), ""];
  const plain = e.kind === "seen" ? (shown ? "A visit." : dot(caption({ ...e, words: "" }, tz, o)[1])) : told([{ ...e, words: "" }], true, tz, o);
  if (!shown && e.words && (e.kind === "seen" || e.kind === "ring")) return [dot(cap(e.words)), bare(e.place)];
  const [, what] = label(e, false, tz, o), rest = dot(what) === plain || (!shown && e.kind === "seen") ? (shown || e.kind !== "seen" ? label({ ...e, words: "" }, true, tz, o)[1] : "") : what;
  return [plain, e.kind === "switch" || (e.old && !e.words) ? "" : rest];
}
