// Between Home Assistant and the engine: read the last days once, then keep up with every change.
import { moves } from "./next.js";
import { followed, known, units, World } from "./world.js";

export const DAYS = 10;
const iso = (t) => new Date(t * 1000).toISOString();
const reading = (a) => ({ action: a?.hvac_action, current: a?.current_temperature, target: a?.temperature ?? (a?.hvac_action === "cooling" ? a?.target_temp_high : a?.target_temp_low) });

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
  }
  return out;
}
/** One state of such an entity as something that was seen, or null. */
function sighting(e, eye, state, attributes, t) {
  if (!known(state)) return null;
  if (e.startsWith("binary_sensor.")) return state === "on" ? { t, kind: eye.kind, place: eye.place, words: "", pics: [], path: "", e } : null;
  const type = attributes?.event_type, at = Date.parse(state) / 1000;
  if (!Number.isFinite(at) || (eye.types && !eye.types.includes(type))) return null;
  return { t: at, kind: /ring/i.test(type || "") ? "ring" : eye.kind, place: eye.place, words: "", pics: [], path: "", e };
}

/**
 * Read the home and its last ten days. -> { world, found, past: true | false (the history could be read) }
 * It never throws for a home without a recorder: the engine then speaks from the present alone.
 */
export async function load(hass, opts, now) {
  const found = units(homeOf(hass), opts), { ids, motion } = followed(found), start = now - DAYS * 86400;
  const heat = found.units.filter((u) => u.kind === "climate").map((u) => u.key);
  const ask = (entity_ids, from, more) => (entity_ids.length
    ? hass.callWS({ type: "history/history_during_period", start_time: iso(from), end_time: iso(now), entity_ids, minimal_response: true, no_attributes: true, significant_changes_only: false, ...more })
    : Promise.resolve({}));
  if (opts.package?.entity && hass.states?.[opts.package.entity]) ids.push(opts.package.entity); // since when it has been there
  const quiet = (p) => p.then((r) => r || {}, () => null);
  // What the cameras saw: from a timeline that says more (captions, pictures), else from their own entities.
  found.timeline = opts.timeline || Object.keys(hass.states || {}).find((e) => hass.entities?.[e]?.platform === "best_nest" && Array.isArray(hass.states[e].attributes?.entries)) || "";
  found.eyes = found.timeline ? {} : eyes(hass, found);
  const [main, seen, warm, caught] = await Promise.all([quiet(ask(ids, start)), quiet(ask(motion.filter((e) => !ids.includes(e)), now - 2 * 86400)), quiet(ask(heat, now - 2 * 86400, { minimal_response: false, no_attributes: false })), quiet(ask(Object.keys(found.eyes), now - 3 * 86400, { minimal_response: false, no_attributes: false }))]);
  const history = {}, climate = {};
  for (const part of [main, seen]) for (const [e, rows] of Object.entries(part || {})) if (Array.isArray(rows)) history[e] = rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lc ?? r.lu, r.s]);
  for (const [e, rows] of Object.entries(warm || {})) if (Array.isArray(rows)) climate[e] = rows.filter((r) => r && Number.isFinite(r.lu)).map((r) => [r.lu, reading(r.a)]);
  const world = new World(found, { history, states: hass.states, now, start, tz: hass.config?.time_zone, opts, climate });
  world.sightings = [];
  for (const [e, rows] of Object.entries(caught || {})) if (Array.isArray(rows)) rows.forEach((r, i) => {
    if (!r || !i || r.s === rows[i - 1]?.s || (e.startsWith("binary_sensor.") && !known(rows[i - 1]?.s))) return; // (the first row is how it stood already)
    const x = sighting(e, found.eyes[e], r.s, r.a, r.lc ?? r.lu); if (x) world.sightings.push(x);
  });
  return { world, found, past: main !== null };
}

/** The changes since the last look, into the world. -> whether anything the sentence could depend on changed. */
export function keepUp(world, hass, before, watch) {
  const was = before || {}, now = hass.states || {}, stamp = Date.now() / 1000;
  let changed = false;
  for (const e of watch.ids) {
    const s = now[e];
    if (s === was[e]) continue;
    const t = s ? Date.parse(s.last_changed) / 1000 || stamp : stamp;
    if (world.push(e, s ? s.state : "unavailable", t, stamp)) changed = true; // (stamped ahead of this clock: it arrived now)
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

const CACHE = "simple-status-moves", FRESH = 6 * 3600;
/**
 * The household's own moves, learned from the activity log (scripts, scenes and what the options name).
 * The log is large, so what was learned is kept in this browser for six hours.
 * since: the oldest moment the home's history reaches (world.since). The recorder may keep fewer than ten days, and
 * "on 4 of the last 10 nights" must count only the nights the log still holds.
 */
export async function learnMoves(hass, opts, found, now, since = null) {
  const named = opts.moves && typeof opts.moves === "object" ? opts.moves : {};
  const ids = Object.keys(hass.states || {}).filter((e) => (/^(script|scene)\./.test(e) || e in named) && !found.excluded(e) && !hass.entities?.[e]?.hidden);
  if (opts.learn_moves === false || !ids.length) return [];
  const sig = `${ids.length}|${JSON.stringify(named)}|${hass.config?.time_zone}`;
  try { const c = JSON.parse(localStorage.getItem(CACHE) || "null"); if (c && c.sig === sig && now >= c.at && now - c.at < FRESH && Array.isArray(c.found)) return made(c.found, hass); } catch (_) { /* read it again */ }
  // A log that cannot be read is an error, not "no moves": the card then keeps what it learned before and asks again later.
  const rows = await hass.callWS({ type: "logbook/get_events", start_time: iso(now - DAYS * 86400), end_time: iso(now), entity_ids: ids });
  const from = Math.max(now - DAYS * 86400, Number.isFinite(since) && since < now ? since : -Infinity);
  const nameOf = (e) => { const n = hass.states?.[e]?.attributes?.friendly_name; return typeof n === "string" && n.trim() ? n.trim() : null; }; // the log's rows for scenes and switches carry no name
  const out = moves(Array.isArray(rows) ? rows : [], hass.config?.time_zone, named, (e) => found.excluded(e), { from, to: now }, nameOf);
  try { localStorage.setItem(CACHE, JSON.stringify({ sig, at: now, found: out.map((m) => ({ ...m, runs: m.runs.filter((t) => t > now - 2 * 86400) })) })); } catch (_) { /* not kept */ }
  return made(out, hass);
}

/** When a thing was last started, as its own state tells it: seconds, or null. */
function lastRun(s, entity) {
  if (!s) return null;
  const d = entity.split(".")[0];
  const iso = d === "script" ? s.attributes?.last_triggered : d === "scene" || d === "button" || d === "input_button" ? s.state : s.state === "on" ? s.last_changed : null;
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
