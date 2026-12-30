// What does not answer, by device: one that is off the network for a while, and several in one room that fell silent
// together, which is what a tripped breaker looks like from here. Read from the live states alone.
import { known, norm, SAFE, the } from "./world.js";

const SETTLE = 120; // a silence this short is a restart or a hiccup
const TOGETHER = 1200; // fell silent together: within twenty minutes (some are only missed when they are next asked)
const LEAST = 3; // so many things in a room, by two integrations or more: one that broke takes only its own things along
const WORTH = 1800; // one thing alone is worth a line under what was checked after half an hour
// What speaks for a device, the first there is of these. (A button, a scene or an update entry never does.)
const MAIN = ["media_player", "light", "switch", "climate", "cover", "lock", "vacuum", "fan", "humidifier", "valve", "siren", "alarm_control_panel", "camera", "water_heater", "lawn_mower", "remote", "event", "binary_sensor", "sensor"];

/**
 * -> { things: [{ key: its main entity, name, area, since, open, watched, light }], out: [{ area (null: much of the house), since, sure, things }] }
 * things: every device of which nothing answers, the newest silence first. open: silent since Home Assistant started,
 * so since when is not known. watched: said elsewhere already (a door, a lock, an alarm, a camera).
 * out: where the power may be gone. sure: from when that could be told (seconds).
 */
export function quietNow(home, w, now = w.now) {
  const { states = {}, entities = {}, devices = {}, areas = {} } = home, by = new Map();
  let boot = Infinity; // when Home Assistant started: no state is older
  for (const [e, s] of Object.entries(states)) {
    const t = Date.parse(s.last_changed) / 1000; if (t < boot) boot = t;
    const r = entities[e], d = r?.device_id, rank = MAIN.indexOf(e.split(".")[0]);
    if (!d || rank < 0 || r.hidden || r.entity_category || !devices[d] || devices[d].entry_type === "service" || w.excluded(e)) continue;
    if (!by.has(d)) by.set(d, []);
    by.get(d).push({ e, t, rank, gone: s.state === "unavailable", platform: r.platform });
  }
  const things = [], names = new Set();
  for (const [d, l] of by) {
    if (!l.every((x) => x.gone)) continue;
    l.sort((a, b) => a.rank - b.rank || (a.e < b.e ? -1 : 1));
    const main = l[0], since = Math.min(now, Math.max(...l.map((x) => x.t))), name = String(devices[d].name_by_user || devices[d].name || states[main.e].attributes?.friendly_name || main.e).trim();
    const area = w.areaOf(main.e), same = `${area}|${norm(name)}`; // (one thing by two integrations is one)
    if (l.some((x) => w.quiet(x.e)) || !(now - since >= SETTLE) || names.has(same)) continue;
    names.add(same);
    const u = w.unitOf.get(main.e);
    things.push({ key: main.e, name, area, since, open: since - boot < 300, watched: main.e.startsWith("camera.") || (!!u && SAFE(u)), light: main.e.startsWith("light."), platform: main.platform });
  }
  things.sort((a, b) => b.since - a.since || (a.name < b.name ? -1 : 1));
  const out = [], rooms = new Map();
  for (const x of things) if (x.area && areas[x.area] && !x.open) { if (!rooms.has(x.area)) rooms.set(x.area, []); rooms.get(x.area).unshift(x); } // the oldest first
  for (const [area, l] of rooms) {
    let best = null;
    for (let i = 0; i < l.length; i++) {
      const g = l.slice(i).filter((x) => x.since - l[i].since <= TOGETHER);
      // (Lamps alone are a switch on the wall.)
      if (g.length >= LEAST && new Set(g.map((x) => x.platform)).size > 1 && g.filter((x) => !x.light).length > 1 && (!best || g.length > best.length)) best = g;
    }
    if (best) out.push({ area, place: the(norm(areas[area].name)), since: best[0].since, sure: best[LEAST - 1].since + SETTLE, things: best });
  }
  // Three rooms at once is no breaker of one room: the whole supply, or only the network, and which cannot be told.
  if (out.length > 2) return { things, out: [{ area: null, place: "much of the house", since: Math.min(...out.map((o) => o.since)), sure: Math.min(...out.map((o) => o.sure)), things: out.flatMap((o) => o.things) }] };
  return { things, out };
}

/** The keys a person can say "fine tonight" of. */
export const outKey = (o) => `power:${o.area || "home"}`;
/** What stands under what was checked: what has been silent for a while, but for what is said elsewhere. */
export const alone = (q, now) => { const said = new Set((q?.out || []).flatMap((o) => o.things.map((x) => x.key))); return (q?.things || []).filter((x) => !x.watched && !said.has(x.key) && now - x.since >= WORTH); };
