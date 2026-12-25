// The made-up home, read the way the card reads a real one.
import { makeHome, OPTIONS } from "../demo/home.js";
import { load, homeOf } from "../src/data.js";
import { upkeep } from "../src/facts.js";
import { moves, next } from "../src/next.js";
import { clean } from "../src/options.js";
import { say, text } from "../src/say.js";

export async function at(key, { options = {}, change, teach = {} } = {}) {
  const made = makeHome(key), opts = { ...clean({ ...OPTIONS, ...options }), h24: false };
  if (change) change(made);
  const { world, found, past } = await load(made.hass, opts, made.now);
  const learned = moves(made.log, world.tz, opts.moves, found.excluded, { from: made.now - 10 * 86400, to: made.now });
  const tell = (T = made.now, t = teach) => say(world, T, { live: T === made.now, teach: t, upkeep: T === made.now ? upkeep(homeOf(made.hass), found, opts) : [] });
  const after = (T = made.now, skip) => next(world, T, { schedule: opts.schedule, found: learned, skip, h12: true });
  return { ...made, opts, world, found, past, learned, tell, after, text };
}

import { units, World } from "../src/world.js";
export const DAY = 86400, NOW = Date.parse("2026-02-18T05:30:00Z") / 1000; // Tuesday 11:30 PM in Chicago, winter time (UTC-6)

/**
 * A small home of one's own. things: { entity: [name, area, attributes, state, changed (seconds; long ago by default)] },
 * history: { entity: [[t, state], ...] } oldest first (the live state is added by the world itself). unit: "°C" where the home counts so.
 */
export function tiny({ things, areas = {}, history = {}, now = NOW, options = {}, days = 10, tz = "America/Chicago", labels = {}, devices = {}, device = {}, unit, platform = {}, me = null }) {
  const states = {}, entities = {};
  for (const [e, [name, area, attrs = {}, state, changed]] of Object.entries(things)) {
    const iso = new Date((changed ?? now - 30 * DAY) * 1000).toISOString();
    states[e] = { entity_id: e, state, attributes: { friendly_name: name, ...attrs }, last_changed: iso, last_updated: iso };
    entities[e] = { entity_id: e, area_id: area || null, device_id: device[e] || null, labels: labels[e] || [], hidden: false, entity_category: null, platform: platform[e] || "demo" };
  }
  const opts = { ...clean(options), h24: false };
  const home = { states, entities, devices, areas: Object.fromEntries(Object.entries(areas).map(([id, name]) => [id, { area_id: id, name }])) };
  const found = units(home, opts);
  const world = new World(found, { history, states, now, start: now - days * DAY, tz, opts, unit, me });
  const tell = (T = now, teach = {}) => say(world, T, { live: T === now, teach, upkeep: T === now ? upkeep(home, found, opts) : [] });
  return { home, states, found, world, opts, now, tell, said: (T, teach) => text(tell(T, teach).hero) };
}
/** On / off every day at the same local hours (winter Chicago time) for the last `n` days: [[t, on], [t, off], ...]. */
export function daily(now, from, to, on, off, { n = 12, skip = () => false } = {}) {
  const rows = [], mid0 = now - ((((now - 6 * 3600) % DAY) + DAY) % DAY); // today's local midnight
  for (let k = n; k >= 0; k--) {
    if (skip(k)) continue;
    const a = mid0 - k * DAY + from * 3600, b = mid0 - k * DAY + to * 3600;
    if (a < now) rows.push([a, on]);
    if (b < now) rows.push([b, off]);
  }
  return rows;
}
