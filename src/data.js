// Between Home Assistant and the engine: read the last days once, then keep up with every change.
import { local, midnight } from "./clock.js";
import { dayStart, homeBand } from "./day.js";
import { begun, moves } from "./next.js";
import { movement, switches, tales, trip, trips } from "./trip.js";
import { recorded } from "./visits.js";
import { followed, known, reading, units, World } from "./world.js";

export const DAYS = 10;
const iso = (t) => new Date(t * 1000).toISOString();

/** The home as the card is handed it. */
export const homeOf = (hass) => ({ states: hass.states || {}, entities: hass.entities || {}, devices: hass.devices || {}, areas: hass.areas || {} });

/**
 * Cameras and doorbells that tell a person from a leaf: { entity: { kind: "seen" | "ring", place, types } }. Event entities
 * say what happened (Nest, Ring, Reolink...), sensors are named after it (UniFi Protect, Frigate...).
 */
export function eyes(hass, found) {
  const out = {};
  for (const [e, s] of Object.entries(hass.states || {})) {
    const a = s.attributes || {}, r = hass.entities?.[e], d = e.split(".")[0];
    if ((d !== "event" && d !== "binary_sensor") || r?.hidden || r?.entity_category || found.excluded(e)) continue;
    const dev = hass.devices?.[r?.device_id], full = String(a.friendly_name || e), short = full.replace(/\b(?:camera|doorbell|chime|ringing|motion|person|visitor|occupancy|detected|detection)\b/gi, "").replace(/\s+/g, " ").trim();
    const place = short || dev?.name_by_user || dev?.name || full;
    if (d === "event") {
      const types = (Array.isArray(a.event_types) ? a.event_types : []).filter((t) => /person|ring|visitor/i.test(t));
      if (a.device_class === "doorbell") out[e] = { kind: "ring", place, types: null };
      else if (types.length) out[e] = { kind: "seen", place, types };
    } else if (/_(?:visitor|ringing|doorbell)$/.test(e) && [undefined, "occupancy", "sound"].includes(a.device_class)) out[e] = { kind: "ring", place, types: null };
    else if (/_person(?:_detected|_detection|_occupancy|_motion)?(?:_\d+)?$/.test(e) && ["motion", "occupancy"].includes(a.device_class)) out[e] = { kind: "seen", place, types: null };
    // What to open for it: the camera of the same device, where there is one.
    if (out[e]) out[e].open = (r?.device_id && Object.keys(hass.states).find((c) => c.startsWith("camera.") && hass.entities?.[c]?.device_id === r.device_id && !hass.entities[c].hidden)) || e;
  }
  return out;
}
/** One state of such an entity as something that was seen, or null. */
function sighting(e, eye, state, attributes, t) {
  if (!known(state)) return null;
  if (e.startsWith("binary_sensor.")) return state === "on" ? { t, kind: eye.kind, place: eye.place, words: "", pics: [], path: "", e, open: eye.open } : null;
  const type = attributes?.event_type, at = Date.parse(state) / 1000;
  if (!Number.isFinite(at) || (eye.types && !eye.types.includes(type))) return null;
  return { t: at, kind: /ring/i.test(type || "") ? "ring" : eye.kind, place: eye.place, words: "", pics: [], path: "", e, open: eye.open };
}

/** The recorder's rows of these entities. (A call that throws instead of answering has failed like any other.) */
const past = (hass, entity_ids, from, to, more) => (entity_ids.length && to > from
  ? Promise.resolve().then(() => hass.callWS({ type: "history/history_during_period", start_time: iso(from), end_time: iso(to), entity_ids, minimal_response: true, no_attributes: true, significant_changes_only: false, ...more }))
  : Promise.resolve({}));
// A reading that failed is null: it is asked again. One that this Home Assistant cannot give at all (it does not know
// the question: there is no recorder) is NONE: there is nothing to wait for.
const NONE = Object.freeze({});
const quiet = (p) => p.then((r) => r || {}, (e) => (e?.code === "unknown_command" ? NONE : null));
const MOVED = 2 * 86400, CAUGHT = 3 * 86400; // how far back movement and cameras are read on an ordinary day
/** What cameras' own entities tell in these rows of the past, into the world. */
function caughtBy(world, rows) {
  for (const [e, list] of Object.entries(rows || {})) if (Array.isArray(list)) list.forEach((r, i) => {
    if (!r || !i || r.s === list[i - 1]?.s || (e.startsWith("binary_sensor.") && !known(list[i - 1]?.s))) return; // (the first row is how it stood already)
    const x = sighting(e, world.eyes[e], r.s, r.a, r.lc ?? r.lu); if (x) world.sightings.push(x);
  });
}

/** What there is to read in this home: its units, and where what the cameras saw comes from. */
export function look(hass, opts) {
  const found = units(homeOf(hass), opts);
  // What the cameras saw: from a timeline that says more (captions, pictures), else from their own entities.
  // Best Nest Camera also keeps every recording of the day, at home too: the day line's visits are read there (see recordings).
  const nest = Object.keys(hass.states || {}).find((e) => hass.entities?.[e]?.platform === "best_nest" && Array.isArray(hass.states[e].attributes?.entries)) || "";
  found.timeline = opts.timeline || nest;
  found.nest = !!nest;
  found.eyes = found.timeline ? {} : eyes(hass, found);
  return found;
}
/** What a reading found, as one string: while it stays the same there is nothing new to read (a registry handed anew, a sensor the card does not read). */
export const shape = (found) => JSON.stringify([found.units.map((u) => [u.key, u.kind, u.name, u.label, u.area, u.place, u.ents, u.act, u.cls, u.quiet, u.plain, u.play, u.progress]), [...found.motion].map(([a, es]) => [a, [...es]]), [...found.inside], found.timeline, found.eyes, found.nest]);
/**
 * What a package sensor says beside "there is one": when the newest was seen and what it is (`seen_at`, `what`: Best Nest
 * Camera's). So a second one beside the first is known too, and what each was once it is taken in. -> whether it is a new one
 */
function parcel(world, state, attributes) {
  const t = state === "on" ? Date.parse(attributes?.seen_at) / 1000 : NaN, what = typeof attributes?.what === "string" ? attributes.what.trim() : "";
  if (!Number.isFinite(t) || (world.parcels ||= []).some((p) => Math.abs(p.t - t) < 5)) return false;
  world.parcels.push({ t, what }); return true;
}
/** The home as the engine takes it, with what was read of its past (nothing: the present alone). */
function build(hass, opts, now, found, { main, seen, warm, caught } = {}) {
  const history = {}, climate = {}, box = opts.package?.entity;
  for (const part of [main, seen]) for (const [e, rows] of Object.entries(part || {})) if (Array.isArray(rows)) history[e] = rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lc ?? r.lu, r.s]);
  for (const [e, rows] of Object.entries(warm || {})) if (Array.isArray(rows) && e !== box) climate[e] = rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lu, reading(r.a)]);
  const world = new World(found, { history, states: hass.states, now, start: now - DAYS * 86400, tz: hass.config?.time_zone, opts, climate, unit: hass.config?.unit_system?.temperature, me: hass.user?.id || null });
  world.sightings = []; world.gaps = []; world.recorded = []; world.parcels = [];
  if (box) for (const r of [...(Array.isArray(warm?.[box]) ? warm[box] : []), { s: hass.states?.[box]?.state, a: hass.states?.[box]?.attributes }]) parcel(world, r?.s, r?.a);
  caughtBy(world, caught);
  return world;
}
/** The home from the present alone, for while its history is not read: what is open, on or wet now, and the plain rules. */
export function present(hass, opts, now) {
  const found = look(hass, opts);
  return { world: build(hass, opts, now, found), found, past: false, none: false };
}

/**
 * Read the home and its last ten days. -> { world, found, past: the history was read, none: there is none to read }
 * It never throws for a history that cannot be read: the engine then speaks from the present alone. Without a
 * recorder that is how it stays (none); a reading that only failed is asked again by the card.
 */
export async function load(hass, opts, now) {
  const found = look(hass, opts), { ids, motion } = followed(found), start = now - DAYS * 86400;
  const heat = found.units.filter((u) => u.kind === "climate").map((u) => u.key);
  const ask = (entity_ids, from, more) => past(hass, entity_ids, from, now, more);
  if (opts.package?.entity && hass.states?.[opts.package.entity]) { ids.push(opts.package.entity); heat.push(opts.package.entity); } // since when it has been there; and of the last two days what each was (asked with the thermostats: no question more)
  const [main, seen, warm, caught] = await Promise.all([quiet(ask(ids, start)), quiet(ask(motion.filter((e) => !ids.includes(e)), now - MOVED)), quiet(ask(heat, now - 2 * 86400, { minimal_response: false, no_attributes: false })), quiet(ask(Object.keys(found.eyes), now - CAUGHT, { minimal_response: false, no_attributes: false }))]);
  return { world: build(hass, opts, now, found, { main, seen, warm, caught }), found, past: main !== null && main !== NONE, none: main === NONE };
}

const NEST = "media-source://media_source/local/bestnest";
/**
 * A home with Best Nest Camera: what its cameras recorded in the 24 hours of the day line, into world.recorded (see
 * visits). Its timeline lists only what happened while nobody was home or at night; its folders, one a day, hold every
 * recording. One folder is listed, two when the line runs over midnight, and what was written about them is asked
 * once (an older Best Nest has no such answer: they are read without). No picture is asked for here.
 * -> whether a folder was read. One that cannot be listed (or is not there yet) leaves what was known of its day.
 */
export async function recordings(hass, world, now, from = null) {
  if (!world.nest) return false;
  const tz = world.tz, ask = (m) => Promise.resolve().then(() => hass.callWS(m)), name = (t) => { const l = local(t, tz); return `${l.y}-${String(l.mo).padStart(2, "0")}-${String(l.d).padStart(2, "0")}`; };
  const days = [...new Set([from ?? dayStart(now, tz), now].map((t) => midnight(t, tz)))].map((t0) => [name(t0 + 43200), t0]);
  const [told, ...lists] = await Promise.all([ask({ type: "best_nest/captions" }).then((r) => r?.captions || {}, () => ({})), ...days.map(([day]) => ask({ type: "media_source/browse_media", media_content_id: `${NEST}/${day}` }).then((r) => (Array.isArray(r?.children) ? r.children.map((c) => c?.title) : null), () => null))]);
  if (lists.every((l) => !l)) return false;
  const other = (world.recorded || []).filter((r) => r.t > Date.now() / 1000 - 12 * 86400 && !days.some(([day]) => day === r.day)); // (days of the line that were read before)
  world.recorded = [...other, ...days.flatMap(([day, t0], i) => (lists[i] ? recorded(lists[i], day, t0, tz, told) : (world.recorded || []).filter((r) => r.day === day)))].sort((a, b) => a.t - b.t);
  return true;
}

const BOOT = 600;
const DOWN = 600; // Home Assistant away for less than this (a restart, an update) is not worth a word
const FAR = [1, 2, 4, 8, 16].map((d) => d * 86400), STARTS = 30; // see silences
const stamped = (rows) => rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lc ?? r.lu, r.s]);
/**
 * The times out that are told: the trip, and every other one the day line still holds (see trips) or that may still
 * be told as "while you were out" (see tales). far: where the oldest that is told whole begins.
 */
const outings = (world, now) => {
  const tr = trip(world, now), held = tales(world, now);
  const day = [...trips(world, dayStart(now, world.tz), now), ...held].filter((t, i, l) => t.from !== tr?.from && l.findIndex((x) => x.from === t.from) === i);
  return { tr, day, far: Math.min(tr?.from ?? Infinity, ...held.map((t) => t.from)) };
};
/**
 * What only a time out needs: movement and cameras since the trip began, when that is longer ago than an ordinary
 * day's reading, the earlier days of the rooms that moved, and the times Home Assistant itself was not running:
 * world.gaps = [{ from, to, more: longer than that }]. -> whether anything was added.
 * The day line keeps the earlier times out of its 24 hours too. They lie within an ordinary day's reading, so for them
 * only the rooms that moved are asked about (one question, and none where nothing moved), and the outages: those
 * within the trip's own question when there is a trip, and with no trip only if Home Assistant has started since (see started).
 * seen: called once what the cameras and the rooms saw is in the world (the search for outages, which can only add, goes on).
 */
export async function lookBack(hass, world, now, seen = () => {}) {
  try {
    const { tr, day, far } = outings(world, now);
    if (!tr && !day.length) return false;
    let more = false;
    const older = async (entities, days, how) => (far < now - days ? (await quiet(past(hass, entities, far, now - days, how))) || {} : {});
    const [moved, caught] = await Promise.all([older([...world.inside.keys()].filter((e) => world.states[e]), MOVED), older(Object.keys(world.eyes || {}), CAUGHT, { minimal_response: false, no_attributes: false })]);
    for (const [e, rows] of Object.entries(moved)) if (Array.isArray(rows) && rows.length) { world.before(e, stamped(rows)); more = true; }
    if (Object.keys(caught).length) { caughtBy(world, caught); world.sightings.sort((a, b) => a.t - b.t); more = true; }
    if (await daysBefore(hass, world, now)) more = true;
    seen();
    // How warm it was on the days before the last two: the line says it for every moment of the trip.
    const warm = await older(world.units.filter((u) => u.kind === "climate").map((u) => u.key), MOVED, { minimal_response: false, no_attributes: false });
    for (const [e, rows] of Object.entries(warm)) if (Array.isArray(rows)) { const had = world.climate[e] || [], t = had[0]?.[0] ?? Infinity; world.climate[e] = [...rows.filter((r) => r && r.lu < t).map((r) => [r.lu, reading(r.a)]), ...had]; more = true; }
    const from = Math.min(far, ...day.map((t) => Math.max(t.from, dayStart(now, world.tz))));
    // (Only a start within a time out can end an outage that is told: one after everybody was home again is not asked about.)
    if (await causes(hass, world, now)) more = true;
    world.gaps = tr || started(hass, from) ? await silences(hass, world, from, now, [...(tr ? [tr] : []), ...day].map((t) => [t.from, t.to])) : [];
    return more || world.gaps.length > 0;
  } catch (_) { return false; } finally { seen(); } // the trip is told without it
}
const WHOSE = "simple-status-causes", KEPT = 12 * 86400;
const SOON = 20;   // the logbook writes a little after the change: what switched this short a while ago is asked about later
const AROUND = 15; // what stands in the logbook this close to a change may tell whose doing it was
const ACTED = 10;  // an automation, script or scene that ran this short a while before: its doing (a scene on a bridge switches the bulbs without a word of who asked)
const ASKS = 40;   // moments asked about in one reading, the newest
const ACT = /^(?:automation|script|scene)\./;
/** Whose doing the changes of the last days were, as this device already learned it. */
function stored(now) {
  const m = new Map();
  try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(WHOSE) || "{}"))) if (typeof v === "string" && +k.split("|").pop() > now - KEPT) m.set(k, v); } catch (_) { /* asked again */ }
  return m;
}
/**
 * Whose doing it was when something switched in the empty house (see trip.switches), into world.causes. The states do
 * not tell it; the logbook does: who or what asked for a change stands with it there. One short question for each
 * moment something switched (what switched together is asked about together), and each is asked once: the answer
 * does not change, and is kept on this device. A change the logbook cannot be asked about stays without an answer,
 * and is not told.
 * -> whether anything was learned.
 */
export function causes(hass, world, now) {
  // (Asked from two places at once, the reading of the house and the card on its own: one asking, one answer for both.)
  return (world.causing ||= whose(hass, world, now).finally(() => { world.causing = null; }));
}
async function whose(hass, world, now) {
  try {
    const { tr, day } = outings(world, now), known = (world.causes ||= stored(now));
    const need = [...(tr ? [tr] : []), ...day].flatMap((t) => switches(world, t)).filter((c, i, l) => !known.has(c.key) && c.t <= now - SOON && l.findIndex((x) => x.key === c.key) === i).sort((a, b) => a.t - b.t);
    if (!need.length) return false;
    const groups = [];
    for (const c of need) { const g = groups[groups.length - 1]; if (g && c.t - g[0].t <= 20) g.push(c); else groups.push([c]); }
    let learned = false;
    await Promise.all(groups.slice(-ASKS).map(async (g) => {
      const rows = await Promise.resolve().then(() => hass.callWS({ type: "logbook/get_events", start_time: iso(g[0].t - AROUND), end_time: iso(g[g.length - 1].t + AROUND) })).catch(() => null);
      if (!Array.isArray(rows)) return;
      for (const c of g) {
        const near = rows.filter((r) => r && Number.isFinite(r.when) && Math.abs(r.when - c.t) <= AROUND), about = new Set(c.u.about || c.u.ents), mine = near.filter((r) => about.has(r.entity_id));
        // Asked for: the row names a call, an automation, a script or a scene. A thing that only follows another (a TV made
        // of its box and its speaker) names that other thing, which asks for nothing.
        const asked = (r) => !!r.context_domain || (!!r.context_event_type && r.context_event_type !== "state_changed") || ACT.test(r.context_entity_id || "");
        // Its doing: it ran shortly BEFORE the change, and was not itself set off by the thing (a rule that answers a TV coming on did not turn it on).
        const acted = (r) => ACT.test(r.entity_id || "") && !(r.entity_id.startsWith("script.") && r.state === "off") && r.when >= c.t - ACTED && r.when <= c.t && !about.has(r.context_entity_id);
        known.set(c.key, mine.some((r) => r.context_user_id) ? "app" : mine.some(asked) || near.some(acted) ? "ha" : "own");
        learned = true;
      }
    }));
    if (learned) try { localStorage.setItem(WHOSE, JSON.stringify(Object.fromEntries([...known].filter(([k]) => +k.split("|").pop() > now - KEPT)))); } catch (_) { /* not kept */ }
    return learned;
  } catch (_) { return false; }
}
/**
 * Has Home Assistant started since `from`? At a start it writes every state anew, so one that was last written
 * before `from` says it has run ever since: then there is no outage to look for, and nothing is asked.
 */
const started = (hass, from) => !Object.values(hass.states || {}).some((s) => Date.parse(s?.last_updated) / 1000 <= from);
/**
 * Movement on a trip is judged by the earlier days nobody was home (see trip.movement), and of an ordinary day only two
 * are read. So for the rooms that moved on this trip, and for those only, their sensors' on and off since the first
 * such day: one question a reading, asked once of each sensor, of rows without attributes. Ten days of a sensor in a
 * busy room are a few hundred kilobytes; where nothing moved, or nobody was out before, nothing is asked.
 * -> whether anything was added. (Asked again by the card when another room moves later.)
 */
export async function daysBefore(hass, world, now) {
  try {
    const { tr, day } = outings(world, now), asked = (world.asked ||= new Set()), need = [...new Set([...(tr ? [tr] : []), ...day].flatMap((t) => movement(world, t).ask))].filter((e) => !asked.has(e) && world.states[e]);
    if (!need.length) return false;
    for (const e of need) asked.add(e);
    const outs = homeBand(world, world.start, Math.min(...need.map((e) => world.series(e)[0]?.[0] ?? now))).filter((s) => s.out); // up to where their record begins
    const rows = outs.length ? (await quiet(past(hass, need, outs[0].from, outs[outs.length - 1].to))) || {} : {};
    let more = false;
    for (const [e, l] of Object.entries(rows)) if (Array.isArray(l) && l.length) { world.before(e, stamped(l)); more = true; }
    return more;
  } catch (_) { return false; }
}
/**
 * When Home Assistant was not running. It keeps no record of that, but it leaves a trace: at a start everything reports anew
 * at once, in the state it already had. When the busy sensors last spoke before is when it went away.
 * Every start within a time out is looked at (the last thirty), so an outage is told however many restarts followed it. What
 * that costs: a restart, one question of 25 minutes of the busy sensors; an outage, two or three; one of more than a
 * day, up to five more of an hour each.
 */
async function silences(hass, world, from, now, outs = [[from, now]]) {
  const KINDS = ["lock", "door", "bad", "lights", "light", "speaker"], live = (e) => known(world.states[e]?.state);
  const still = KINDS.flatMap((k) => world.units.filter((u) => u.kind === k).map((u) => u.ents[0])).filter(live).slice(0, 12);
  if (still.length < 3) return [];
  const rows = (await quiet(past(hass, still, from, now, { minimal_response: false }))) || {}, anew = [], mute = [];
  for (const [e, l] of Object.entries(rows)) if (Array.isArray(l)) {
    let was = null;
    for (const r of l) {
      if (!r || !Number.isFinite(r.lu)) continue;
      if (!known(r.s)) mute.push(r.lu);
      if (known(r.s)) { if (r.s === was && (r.lc === undefined || r.lc === r.lu)) anew.push([r.lu, e]); was = r.s; }
    }
  }
  anew.sort((a, b) => a[0] - b[0]);
  const starts = [];
  for (let i = 0; i < anew.length; i++) {
    const t = anew[i][0], group = anew.filter(([x]) => x >= t && x < t + 300);
    if (new Set(group.map((x) => x[1])).size < Math.max(3, still.length / 2)) continue;
    starts.push(Math.min(t, ...mute.filter((x) => x > t - 120 && x < t))); // (a thing says "unavailable" first)
    i += group.length - 1;
  }
  if (!starts.length) return [];
  const busy = Object.values(world.states).filter((s) => s.entity_id?.startsWith("sensor.") && s.attributes?.unit_of_measurement && !world.excluded(s.entity_id) && live(s.entity_id))
    .map((s) => [Date.parse(s.last_updated) || 0, s.entity_id]).sort((a, b) => b[0] - a[0]).slice(0, 12).map((x) => x[1]);
  /** When the busy sensors spoke within [a, b), as far as that is before this start. */
  const spoke = async (a, b, start) => Object.values((await quiet(past(hass, busy, a, b, { include_start_time_state: false }))) || {})
    .flatMap((l) => (Array.isArray(l) ? l.map((r) => r.lc ?? r.lu) : [])).filter((t) => Number.isFinite(t) && t < start).sort((x, y) => x - y);
  // Starting up takes a while, and some speak long before the rest: the silence is the longest one that ended in it.
  const hole = (ts, start) => [...ts, start].map((t, i, l) => [l[i - 1], t]).filter(([, t], i) => i && t >= start - BOOT).sort((a, b) => b[1] - b[0] - a[1] + a[0])[0];
  /** The outage that ended in this start, if it was one. lo: nothing is looked for before it (the start before this one: it ran then; or where the ten days begin). */
  const gap = async (start, lo) => {
    // Speaking a quarter of an hour before, and not silent for long after: a restart. Nothing more is asked about it.
    let ts = await spoke(start - BOOT - DOWN - 300, start - 1, start), silent = 0, sure = true;
    if (ts.length && ts[0] < start - BOOT && ((h) => h[1] - h[0])(hole(ts, start)) < DOWN) return null;
    const before = (l) => l.length && l[0] < start - BOOT; // (what speaks within the start itself is the start)
    for (const back of [7200, 86400]) { ts = await spoke(start - back, start - 1, start); if (before(ts)) break; ts = []; }
    // Silent for all of the day before. One hour is asked at doubling distances until the home speaks in one. Only
    // the first follows on that day and gives the beginning; after it there is unread time between the looks, so the
    // outage is "more than" the last distance that was silent. That holds because no start lies between the looks, or
    // lo would be there; before the trip began starts are not known, so a silent hour there proves nothing longer.
    if (!ts.length) for (const d of FAR) {
      const a = Math.max(start - d - 3600, lo);
      ts = await spoke(a, a + 3600, start);
      if (ts.length) { sure = d === FAR[0]; break; }
      if (d === FAR[0] || a >= from) silent = d;
      if (a === lo) break;
    }
    if (!ts.length) return null; // nothing spoke as far as is kept: it cannot be told from a home that is silent
    const [last, to] = hole(ts, start);
    // A home that is often silent for that long tells nothing by being silent.
    const hour = ts.filter((t) => t >= last - 3600 && t <= last), pause = Math.max(0, ...hour.slice(1).map((t, i) => t - hour[i]));
    if (!(to - last >= DOWN && hour.length >= 5 && to - last > 3 * pause)) return null;
    return sure ? { from: last, to } : { from: to - silent, to, more: true };
  };
  // (One that follows the start before it within minutes is the same start, twice.)
  const each = starts.map((s, i) => [s, starts[i - 1] ?? world.start]).filter(([s, lo]) => s - lo >= DOWN && outs.some(([a, b]) => s > a && s <= b + BOOT)).slice(-STARTS);
  return (await Promise.all(each.map(([s, lo]) => gap(s, lo)))).filter(Boolean);
}

/**
 * The changes since the last look, into the world. -> whether anything the sentence could depend on changed.
 * unseen: that look was a while ago, and this screen did not listen in between (see World.push).
 */
export function keepUp(world, hass, before, watch, unseen = false) {
  const was = before || {}, now = hass.states || {}, stamp = Date.now() / 1000;
  let changed = false;
  for (const e of watch.ids) {
    const s = now[e];
    if (s === was[e]) continue;
    const t = s ? Date.parse(s.last_changed) / 1000 : stamp; // (no stamp of its own: it arrived now, and says nothing about when it changed)
    if (world.push(e, s ? s.state : "unavailable", t, stamp, unseen)) changed = true; // (stamped ahead of this clock: it arrived now)
    if (s && e === world.opts.package?.entity && parcel(world, s.state, s.attributes)) changed = true;
    if (e.startsWith("climate.") && s) {
      const rows = (world.climate[e] ||= []), r = reading(s.attributes), last = rows[rows.length - 1]?.[1];
      if (!last || last.action !== r.action || last.current !== r.current || last.target !== r.target) { rows.push([Math.max(stamp, (rows[rows.length - 1]?.[0] || 0) + 0.001), r]); changed = true; }
    }
  }
  for (const e of watch.also) if (now[e] !== was[e]) changed = true;
  for (const e of Object.keys(world.eyes || {})) {
    const s = now[e];
    if (!s || !was[e] || s.state === was[e].state || (e.startsWith("binary_sensor.") && !known(was[e].state))) continue;
    const x = sighting(e, world.eyes[e], s.state, s.attributes, stamp);
    if (x && !world.sightings.some((y) => y.e === e && Math.abs(y.t - x.t) < 1)) { world.sightings.push(x); changed = true; }
  }
  world.states = now;
  return changed;
}

/** Everything whose change may change the words. */
export function watched(found, opts) {
  const { ids, motion } = followed(found), also = new Set(["sun.sun"]);
  for (const p of opts.protect || []) if (p?.entity) also.add(p.entity);
  if (opts.package?.entity) ids.push(opts.package.entity);
  for (const u of found.units) if (u.progress) also.add(u.progress);
  if (opts.water_valve) also.add(opts.water_valve);
  if (found.timeline) also.add(found.timeline);
  for (const s of Array.isArray(opts.schedule) ? opts.schedule : []) { if (s?.entity) also.add(s.entity); if (s?.when) also.add(s.when); }
  return { ids: [...new Set([...ids, ...motion])], also: [...also] };
}

const THINGS = new Set(["switch", "input_boolean", "fan", "humidifier", "media_player", "cover"]);
/**
 * What a person may switch on by hand besides scripts and scenes, for the card to learn habits from: switches, lights
 * (a room's own, and groups of them), fans, players, blinds. Never a way into the house (a lock, a garage door, a gate
 * or a door that moves, the main water valve), never a device's setting, nothing the card leaves out.
 */
export function startable(hass, opts, found) {
  const st = hass.states || {}, reg = hass.entities || {};
  const never = new Set([opts.water_valve, ...Object.values(opts.locks || {}), ...Object.values(opts.covers || {}), ...(found.units || []).filter((u) => u.kind === "door" || u.kind === "lock").flatMap((u) => [u.key, u.act])].filter(Boolean));
  const lights = new Set((found.units || []).filter((u) => u.kind === "lights" || u.kind === "light").flatMap((u) => u.ents));
  // A bed is never switched on from here: nor is any part of its device (a bed's blower is a fan of its own).
  const beds = new Set((found.units || []).filter((u) => u.kind === "bed").map((u) => reg[u.key]?.device_id).filter(Boolean));
  return Object.keys(st).filter((e) => {
    const d = e.split(".")[0], r = reg[e];
    if (r?.hidden || r?.entity_category || found.excluded(e) || never.has(e) || beds.has(r?.device_id)) return false;
    if (d === "light") return lights.has(e) || Array.isArray(st[e].attributes?.entity_id); // not a lamp's parts or a strip's segments
    if (!THINGS.has(d)) return false;
    if (d === "cover") return !["garage", "door", "gate"].includes(found.cls(e));
    return !(d === "media_player" && r?.platform === "spotify"); // it plays wherever its person is
  });
}

const CACHE = "simple-status-moves", FRESH = 6 * 3600;
/**
 * The household's own moves, learned from the activity log: scripts, scenes, what the options name, and whatever else
 * a person may switch on by hand (startable).
 * The log is large, so what was learned is kept in this browser for six hours.
 * since: the oldest moment the home's history reaches (world.since). The recorder may keep fewer than ten days, and
 * "on 4 of the last 10 nights" must count only the nights the log still holds.
 */
export async function learnMoves(hass, opts, found, now, since = null) {
  const named = opts.moves && typeof opts.moves === "object" ? opts.moves : {};
  const things = new Set(startable(hass, opts, found));
  const ids = Object.keys(hass.states || {}).filter((e) => (/^(script|scene)\./.test(e) || e in named || things.has(e)) && !found.excluded(e) && !hass.entities?.[e]?.hidden);
  if (opts.learn_moves === false || !ids.length) return [];
  const sig = `${ids.length}|${JSON.stringify(named)}|${hass.config?.time_zone}`;
  try { const c = JSON.parse(localStorage.getItem(CACHE) || "null"); if (c && c.sig === sig && now >= c.at && now - c.at < FRESH && Array.isArray(c.found)) return made(c.found, hass); } catch (_) { /* read it again */ }
  // A log that cannot be read is an error, not "no moves": the card then keeps what it learned before and asks again later.
  const rows = await hass.callWS({ type: "logbook/get_events", start_time: iso(now - DAYS * 86400), end_time: iso(now), entity_ids: ids });
  const from = Math.max(now - DAYS * 86400, Number.isFinite(since) && since < now ? since : -Infinity);
  // (The log's rows for scenes and switches carry no name. A light called after its room alone says what it is: "Kitchen lights".)
  const nameOf = (e) => {
    const s = hass.states?.[e], n = typeof s?.attributes?.friendly_name === "string" ? s.attributes.friendly_name.trim() : "";
    return !n ? null : e.startsWith("light.") && !/(?:^|\s)(?:lights?|lamps?|lanterns?|chandeliers?|sconces?|spots?|strips?|bulbs?)(?:\s|$)/i.test(n) ? `${n} ${Array.isArray(s.attributes.entity_id) ? "lights" : "light"}` : n;
  };
  const out = moves(Array.isArray(rows) ? rows : [], hass.config?.time_zone, named, (e) => found.excluded(e), { from, to: now }, nameOf);
  try { localStorage.setItem(CACHE, JSON.stringify({ sig, at: now, found: out.map((m) => ({ ...m, runs: m.runs.filter((t) => t > now - 2 * 86400) })) })); } catch (_) { /* not kept */ }
  return made(out, hass);
}

/** When a thing was last started, as its own state tells it: seconds, or null. */
function lastRun(s, entity) {
  if (!s) return null;
  const d = entity.split(".")[0];
  const iso = d === "script" ? s.attributes?.last_triggered : d === "scene" || d === "button" || d === "input_button" ? s.state : begun(d, s.state) ? s.last_changed : null;
  const t = typeof iso === "string" ? Date.parse(iso) / 1000 : NaN;
  return Number.isFinite(t) ? t : null;
}
/** A move made since the log was read (from the wall, by another phone, by the home itself) counts as made. */
function made(found, hass) {
  for (const m of found) { const t = lastRun(hass.states?.[m.entity], m.entity); if (t !== null && !m.runs.some((r) => Math.abs(r - t) < 5)) m.runs.push(t); }
  return found;
}

/** A move made just now (by anyone, anywhere) counts as made: read from the thing's own state. */
export function noteRuns(found, hass, before) {
  let changed = false;
  for (const m of found || []) {
    const s = hass.states?.[m.entity];
    if (!s || s === before?.[m.entity]) continue;
    const t = lastRun(s, m.entity);
    if (t !== null && !m.runs.some((r) => Math.abs(r - t) < 5)) { m.runs.push(t); changed = true; }
  }
  return changed;
}
