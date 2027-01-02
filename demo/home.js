// A made-up home for the demo page and the tests: Sam and Alex, six rooms, ten ordinary days, and the moments worth a look.
// Nothing in here comes from a real house. It runs in a browser and in node.
import { local, midnight } from "../src/clock.js";

export const TZ = "America/Chicago";
const H = 3600, DAY = 86400;
const at = (iso) => Date.parse(iso) / 1000;
/** The moments: of the day at home, and of a house left alone. */
export const MOMENTS = {
  A: { now: at("2026-02-11T01:40:00Z"), title: "A calm evening", dark: true },            // Tuesday 7:40 PM
  B: { now: at("2026-02-11T04:50:00Z"), title: "Two loose ends at bedtime", dark: true }, // Tuesday 10:50 PM
  C: { now: at("2026-02-11T20:10:00Z"), title: "A package, nobody home", dark: false },   // Wednesday 2:10 PM
  D: { now: at("2026-02-11T09:12:00Z"), title: "Water at night", dark: true },            // Wednesday 3:12 AM
  E: { now: at("2026-02-11T20:50:00Z"), title: "Out: what happened", dark: false },       // Wednesday 2:50 PM
  F: { now: at("2026-02-11T17:20:00Z"), title: "Out: a quiet morning", dark: false },     // Wednesday 11:20 AM
  G: { now: at("2026-02-11T23:58:00Z"), title: "Back home", dark: true },                 // Wednesday 5:58 PM
  H: { now: at("2026-02-11T20:50:00Z"), title: "Out: a door left unlocked", dark: false }, // Wednesday 2:50 PM
  I: { now: at("2026-02-11T22:05:00Z"), title: "Out: a week away", dark: true },           // Wednesday 4:05 PM
  J: { now: at("2026-02-11T20:50:00Z"), title: "Out: a lock that fell silent", dark: false }, // Wednesday 2:50 PM
  K: { now: at("2026-02-11T07:30:00Z"), title: "A window open every night", dark: true },  // Wednesday 1:30 AM
  L: { now: at("2026-02-11T22:05:00Z"), title: "Out: more than ten days", dark: false },   // Wednesday 4:05 PM
  M: { now: at("2026-02-12T03:10:00Z"), title: "Home again: who came by today", dark: true }, // Wednesday 9:10 PM
  N: { now: at("2026-02-11T05:20:00Z"), title: "In bed", dark: true },                         // Tuesday 11:20 PM
  O: { now: at("2026-02-11T12:41:00Z"), title: "A weekday morning", dark: false },             // Wednesday 6:41 AM
  P: { now: at("2026-02-11T12:41:00Z"), title: "The morning after: somebody rang at 2:40", dark: false },
  Q: { now: at("2026-02-12T03:10:00Z"), title: "Home: a package at the door", dark: true },    // Wednesday 9:10 PM
  R: { now: at("2026-02-12T03:10:00Z"), title: "Home: a room without power", dark: true },     // Wednesday 9:10 PM
  S: { now: at("2026-02-11T17:20:00Z"), title: "Out: the heating failed", dark: false },
  T: { now: at("2026-02-11T20:50:00Z"), title: "Out: a door open since 1 PM", dark: false },
  U: { now: at("2026-02-11T01:40:00Z"), title: "Home: two lights that did not come on", dark: true }, // Tuesday 7:40 PM
  V: { now: at("2026-02-11T04:50:00Z"), title: "Two loose ends, and why", dark: true },    // Tuesday 10:50 PM
  W: { now: at("2026-02-12T03:00:00Z"), title: "Out: lights, and a camera offline", dark: true },
  X: { now: at("2026-02-11T20:50:00Z"), title: "Out: small things", dark: false },
  Y: { now: at("2026-02-12T03:10:00Z"), title: "A home with much in it", dark: true },         // Wednesday 9:10 PM
  Z: { now: at("2026-02-12T04:50:00Z"), title: "The same, with two loose ends and a silent sensor", dark: true },
};

const AREAS = { kitchen: "Kitchen", living_room: "Living room", hall: "Hall", garage: "Garage", bedroom: "Bedroom", office: "Office" };
// entity: [name, area, attributes, state before the ten days]
const THINGS = {
  "person.sam": ["Sam", null, { user_id: "u-sam" }, "home"], "person.alex": ["Alex", null, { user_id: "u-alex" }, "home"],
  "lock.front_door": ["Front door", "hall", { supported_features: 0 }, "locked"],
  "lock.back_door": ["Back door", "kitchen", { supported_features: 0 }, "locked"],
  "cover.garage_door": ["Garage door", "garage", { device_class: "garage", supported_features: 3 }, "closed"],
  "binary_sensor.kitchen_sink_leak": ["Kitchen sink leak sensor", "kitchen", { device_class: "moisture" }, "off"],
  "binary_sensor.washing_machine_leak": ["Washing machine leak sensor", "hall", { device_class: "moisture" }, "off"],
  "binary_sensor.hall_smoke": ["Hall smoke alarm", "hall", { device_class: "smoke" }, "off"],
  "light.kitchen": ["Kitchen", "kitchen", {}, "off"], "light.living_room": ["Living room", "living_room", {}, "off"], "light.hall": ["Hall", "hall", {}, "off"],
  "light.garage": ["Garage", "garage", {}, "off"], "light.bedroom": ["Bedroom", "bedroom", {}, "off"], "light.office": ["Office", "office", {}, "off"],
  "media_player.living_room_tv": ["Living room TV", "living_room", { device_class: "tv", supported_features: 152461 }, "off"],
  "media_player.kitchen_speaker": ["Kitchen speaker", "kitchen", { device_class: "speaker", supported_features: 21437 }, "idle"],
  "climate.home": ["Thermostat", "hall", { supported_features: 385, hvac_action: "idle", current_temperature: 68, temperature: 68 }, "heat"],
  "vacuum.robot": ["Robot", "hall", { supported_features: 12316 }, "docked"],
  "sensor.robot_progress": ["Robot cleaning progress", "hall", { unit_of_measurement: "%" }, "0"],
  "valve.main_water": ["Main water", "garage", { device_class: "water", supported_features: 3 }, "open"],
  "binary_sensor.kitchen_motion": ["Kitchen motion", "kitchen", { device_class: "motion" }, "off"],
  "binary_sensor.living_room_motion": ["Living room motion", "living_room", { device_class: "motion" }, "off"],
  "binary_sensor.garage_motion": ["Garage motion", "garage", { device_class: "motion" }, "off"],
  "binary_sensor.package": ["Package at the door", null, {}, "off"],
  "camera.front_door": ["Front door", "hall", { entity_picture: "/demo/porch.svg" }, "idle"],
  "camera.side": ["Side", null, {}, "idle"],
  "sensor.camera_timeline": ["Camera timeline", null, { entries: [] }, "0"],
  "sensor.back_door_battery": ["Back door battery", "kitchen", { device_class: "battery", unit_of_measurement: "%" }, "64"],
  "script.good_night": ["Good night", null, { last_triggered: null }, "off"],
  "switch.coffee_maker": ["Coffee maker", "kitchen", {}, "off"], // Sam switches it on in the app every weekday morning
  "input_text.simple_status_hush": ["Simple Status: left as it is", null, { max: 255 }, ""],
  "input_text.simple_status_normal": ["Simple Status: normal here", null, { max: 255 }, ""],
  "sensor.house_power": ["House power", null, { unit_of_measurement: "W", device_class: "power" }, "412"],
  "sun.sun": ["Sun", null, {}, "above_horizon"],
};
// What only one moment has: a window that only a sensor sees, and a dishwasher that tells of its door.
const BED = { supported_features: 409, hvac_modes: ["off", "heat", "cool", "dry"], fan_modes: Array.from({ length: 20 }, (_, i) => `${5 * i + 5}%`), fan_mode: "40%", temperature: 88, current_temperature: 72, min_temp: 66, max_temp: 104, target_temp_step: 1 };
// A garage of things that came by three integrations, and a fan of its own: what each device is known by.
const KIT = { "media_player.garage_radio": "sonos", "switch.garage_bench": "matter", "light.garage": "hue", "fan.bedroom": "esphome" };
const EXTRA = { R: { "media_player.garage_radio": ["Garage radio", "garage", { device_class: "speaker" }, "idle"], "switch.garage_bench": ["Workbench outlet", "garage", {}, "on"], "fan.bedroom": ["Bedroom fan", "bedroom", {}, "off"] }, N: { "climate.sams_bed": ["Sam’s bed", "bedroom", BED, "off"], "climate.alexs_bed": ["Alex’s bed", "bedroom", { ...BED, temperature: 84 }, "off"] }, K: { "binary_sensor.bedroom_window": ["Bedroom window", "bedroom", { device_class: "window" }, "off"], "binary_sensor.dishwasher_door": ["Dishwasher door", "kitchen", { device_class: "door" }, "off"] } };
// A home with much more in it: what one sentence has to hold.
const MORE_AREAS = { dining_room: "Dining room", nursery: "Nursery", bathroom: "Bathroom", basement: "Basement" };
const sensors = (cls, kind, list) => Object.fromEntries(list.map(([id, name, area]) => [`binary_sensor.${id}_${kind}`, [name, area, { device_class: cls }, "off"]]));
const FULL = {
  "lock.side_door": ["Side door", "garage", { supported_features: 0 }, "locked"],
  ...sensors("door", "door", [["patio", "Patio door", "living_room"], ["basement", "Basement door", "basement"]]),
  ...sensors("window", "window", [["kitchen", "Kitchen window", "kitchen"], ["living_room", "Living room window", "living_room"], ["dining_room", "Dining room window", "dining_room"], ["bedroom", "Bedroom window", "bedroom"], ["nursery", "Nursery window", "nursery"], ["bathroom", "Bathroom window", "bathroom"], ["office", "Office window", "office"], ["basement", "Basement window", "basement"]]),
  ...sensors("moisture", "leak", [["dishwasher", "Dishwasher leak sensor", "kitchen"], ["bathroom", "Bathroom leak sensor", "bathroom"], ["laundry", "Laundry leak sensor", "basement"], ["sump", "Sump leak sensor", "basement"]]),
  ...sensors("smoke", "smoke", [["bedroom", "Bedroom smoke alarm", "bedroom"], ["nursery", "Nursery smoke alarm", "nursery"], ["basement", "Basement smoke alarm", "basement"]]),
  ...sensors("carbon_monoxide", "co", [["hall", "Hall carbon monoxide alarm", "hall"]]),
  "light.dining_room": ["Dining room", "dining_room", {}, "off"], "light.nursery": ["Nursery", "nursery", {}, "off"], "light.basement": ["Basement", "basement", {}, "off"],
};
// Automations, for the moments where one of them did not do what it usually does. runs: what Home Assistant keeps of its last ones: [minutes ago, what set it off, what its conditions came to].
const state = (entity_id, state, more) => ({ condition: "state", entity_id, state, ...more });
const RULES = {
  U: {
    "automation.office_lights": { name: "Office lights on motion", near: ["light.office", "office"], config: { triggers: [{ trigger: "state", entity_id: "binary_sensor.office_motion", to: "on" }], conditions: [state("input_boolean.guest_mode", "off")], actions: [{ action: "light.turn_on", target: { area_id: "office" } }] },
      runs: [[3, "state of binary_sensor.office_motion", { "condition/0": { result: false }, "condition/0/entity_id/0": { result: false, state: "on", wanted_state: "off" } }]] },
    "automation.evening_lights": { name: "Evening lights", near: ["light.living_room", "living_room"], off: 20, config: { triggers: [{ trigger: "sun", event: "sunset" }], actions: [{ action: "light.turn_on", target: { entity_id: ["light.living_room"] }, data: { brightness_pct: 60 } }] }, runs: [1, 2, 3].map((d) => [d * 1440 + 124 + d, "sunset", { "action/0": undefined }, "finished"]) }, // on each of the last days it did
  },
  V: {
    "automation.lock_up": { name: "Lock up at 10:30 PM", near: ["lock.back_door", "lock.front_door"], config: { triggers: [{ trigger: "time", at: "22:30:00" }], conditions: [{ condition: "template", value_template: "{{ is_state('input_boolean.movie_night', 'off') }}" }], actions: [{ action: "lock.lock", target: { entity_id: ["lock.front_door", "lock.back_door"] } }] },
      runs: [[20, "time", { "condition/0": { result: false, entities: ["input_boolean.movie_night"] } }]] },
    "automation.garage_lights_off": { name: "Garage lights off when empty", near: ["light.garage", "garage"], config: { triggers: [{ trigger: "state", entity_id: "binary_sensor.garage_motion", to: "off", for: "00:10:00" }], actions: [{ action: "light.turn_off", target: { area_id: "garage" } }] }, runs: [] },
  },
};
const HELPERS = {
  U: { "binary_sensor.office_motion": ["Office motion", "office", { device_class: "motion" }, "off"], "input_boolean.guest_mode": ["Guest mode", null, {}, "on"] },
  V: { "input_boolean.movie_night": ["Movie night", null, {}, "on"] },
};
/** What Home Assistant answers an administrator who asks about these. */
function asked(key, now, msg) {
  const all = Object.entries(RULES[key] || {}), iso = (t) => new Date(t * 1000).toISOString(), named = (e) => RULES[key]?.[e];
  const runs = all.flatMap(([e, r]) => r.runs.map(([ago, trigger, found, how = "failed_conditions"], i) => ({ domain: "automation", item_id: e.split(".")[1], run_id: `${e}-${i}`, state: "stopped", script_execution: how, trigger, last_step: Object.keys(found).pop(), timestamp: { start: iso(now - ago * 60), finish: iso(now - ago * 60) }, found, config: r.config })));
  if (msg.type === "trace/list") return runs.filter((r) => r.domain === msg.domain).map(({ found, config, ...r }) => r);
  if (msg.type === "trace/get") { const { found, ...r } = runs.find((x) => x.run_id === msg.run_id); return { ...r, trace: Object.fromEntries(Object.entries(found).map(([path, result]) => [path, [{ path, timestamp: r.timestamp.start, result }]])) }; }
  if (msg.type === "automation/config") return { config: named(msg.entity_id).config };
  if (msg.type === "search/related") { const l = all.filter(([, r]) => r.near.includes(msg.item_id)).map(([e]) => e); return l.length ? { automation: l } : {}; }
  return null;
}
/** The card's options for this home. */
export const OPTIONS = {
  type: "custom:simple-status-card",
  exclude: ["binary_sensor.package", "camera.front_door"],
  water_valve: "valve.main_water",
  package: { entity: "binary_sensor.package", camera: "camera.front_door", path: "/demo/?clip=1", where: "at the front door" },
  timeline: "sensor.camera_timeline",
  schedule: [{ at: "21:30", say: "the lights dim" }, { at: "00:00", say: "lights out" }],
  moves: { "script.good_night": { say: "good night", does: "everything off except the bedroom, and the doors lock" } },
  store: { hush: "input_text.simple_status_hush", normal: "input_text.simple_status_normal" },
};

/** The ten days before `now`, as each thing's changes: { entity: [[t, state, attributes?]] }, and the log of what was started by hand. */
export function history(now) {
  const ev = {}, log = [], start = now - 10 * DAY;
  const put = (e, t, s, a) => { (ev[e] ||= []).push([t, s, a]); };
  const span = (e, from, to, on, off) => { put(e, from, on); put(e, to, off); };
  const first = midnight(start, TZ) - DAY;
  for (let d = 0, m = first; m <= now; d++, m = midnight(m + DAY + 2 * H, TZ)) {
    const wd = new Date((m + 12 * H) * 1000).getUTCDay(), work = wd >= 1 && wd <= 5, j = (k) => (((d * 31 + k * 17) % 11) - 5) * 60; // a few minutes either way
    const t = (h, k = 0) => m + h * H + j(k);
    if (work) {
      span("person.sam", t(8.5, 1), t(17.5, 2), "not_home", "home"); span("person.alex", t(9.08, 3), t(18.17, 4), "not_home", "home");
      span("cover.garage_door", t(8.47, 1), t(8.47, 1) + 300, "open", "closed"); span("cover.garage_door", t(17.47, 2), t(17.47, 2) + 300, "open", "closed");
      span("light.garage", t(8.42, 1), t(8.42, 1) + 600, "on", "off"); span("light.garage", t(17.47, 2), t(17.47, 2) + 720, "on", "off");
      span("binary_sensor.garage_motion", t(8.42, 1), t(8.42, 1) + 420, "on", "off"); span("binary_sensor.garage_motion", t(17.47, 2), t(17.47, 2) + 480, "on", "off");
      span("lock.front_door", t(9.05, 3), t(9.05, 3) + 200, "unlocked", "locked"); span("lock.front_door", t(18.17, 4), t(18.17, 4) + 180, "unlocked", "locked");
      span("media_player.kitchen_speaker", t(7, 5), t(8, 5), "playing", "idle");
      if (wd === 3) span("vacuum.robot", t(13.75, 6), t(14.6, 6), "cleaning", "docked");
    } else {
      span("lock.back_door", t(16, 7), t(16.35, 7), "unlocked", "locked");
      span("light.office", t(10, 8), t(12, 8), "on", "off");
      if (wd === 6) { span("person.sam", t(11, 1), t(13, 2), "not_home", "home"); span("person.alex", t(11, 1) + 60, t(13, 2) + 60, "not_home", "home"); span("vacuum.robot", t(11.2, 6), t(12.05, 6), "cleaning", "docked"); }
    }
    span("light.bedroom", t(6.5, 9), t(7, 9), "on", "off"); span("light.kitchen", t(6.67, 10), t(8.33, 10), "on", "off");
    span("light.kitchen", t(17.67, 11), t(21.83, 11), "on", "off"); span("light.hall", t(17.75, 12), t(22.58, 12), "on", "off");
    span("light.living_room", t(17.83, 13), t(22.67, 13), "on", "off"); span("light.bedroom", t(21.75, 14), t(23.08, 14), "on", "off");
    span("media_player.living_room_tv", t(19.17, 15), t(22.5, 15), "on", "off");
    for (const [from, to] of [[6.7, 8.3], [17.7, 21.8]]) for (let h = from; h < to; h += 0.2) span("binary_sensor.kitchen_motion", t(h, 16), t(h, 16) + 90, "on", "off");
    for (let h = 19.2; h < 22.5; h += 0.25) span("binary_sensor.living_room_motion", t(h, 17), t(h, 17) + 120, "on", "off");
    put("climate.home", t(6, 18), "heat", { hvac_action: "heating", current_temperature: 66, temperature: 70 }); put("climate.home", t(7, 18), "heat", { hvac_action: "idle", current_temperature: 70, temperature: 70 });
    put("climate.home", t(9.5, 18), "heat", { hvac_action: "idle", current_temperature: 69, temperature: 66 }); put("climate.home", t(17, 18), "heat", { hvac_action: "heating", current_temperature: 67, temperature: 70 });
    put("climate.home", t(18.6, 18), "heat", { hvac_action: "heating", current_temperature: 68, temperature: 70 }); put("climate.home", t(19.95, 18), "heat", { hvac_action: "idle", current_temperature: 70, temperature: 70 });
    put("climate.home", t(23, 18), "heat", { hvac_action: "idle", current_temperature: 69, temperature: 66 });
    if (work) { // the coffee maker, by Sam's own tap: a habit of a thing, not of a script
      span("switch.coffee_maker", t(6.75, 20), t(7.5, 20), "on", "off");
      log.push({ when: t(6.75, 20), entity_id: "switch.coffee_maker", state: "on", context_id: `k${d}`, context_user_id: "u-sam", context_event_type: "call_service", context_domain: "switch", context_service: "turn_on" });
      log.push({ when: t(7.5, 20), entity_id: "switch.coffee_maker", state: "off", context_id: `l${d}`, context_user_id: "u-sam", context_event_type: "call_service", context_domain: "switch", context_service: "turn_off" });
    }
    if (d % 5 !== 2) log.push({ when: t(22.65, 19), name: "Good night", message: "started", entity_id: "script.good_night", domain: "script", context_id: `c${d}`, context_user_id: "u1", context_event_type: "call_service", context_domain: "script", context_service: "turn_on" });
  }
  for (const rows of Object.values(ev)) rows.sort((a, b) => a[0] - b[0]);
  return { ev, log, start };
}

const t0 = (now) => midnight(now, TZ), full = (key) => key === "Y" || key === "Z";
/** What makes each moment what it is: the changes of its last hours. */
function moment(key, now, ev, log) {
  const put = (e, t, s, a) => { ev[e] = (ev[e] || []).filter((r) => r[0] < t); ev[e].push([t, s, a]); };
  for (const [e, rows] of Object.entries(ev)) ev[e] = rows.filter((r) => r[0] <= now);
  const cut = log.filter((r) => r.when <= now); log.length = 0; log.push(...cut);
  for (const [e, r] of Object.entries(RULES[key] || {})) if (r.off) put(e, now - r.off * H, "off"); // somebody switched this rule off
  if (key === "U") { // the living room, dark since last night
    ev["light.living_room"] = ev["light.living_room"].filter((r) => r[0] < t0(now)); ev["binary_sensor.office_motion"] = [[now - 180, "on"], [now - 60, "off"]];
  }
  if (key === "B" || key === "V") {
    put("lock.back_door", now - 80 * 60, "unlocked");
    ev["binary_sensor.garage_motion"].push([now - 41 * 60, "on"], [now - 39 * 60, "off"]);
    put("light.garage", now - 40 * 60, "on");
    if (key === "B") { put("camera.side", midnight(now, TZ) + 15 * H, "unavailable"); put("sensor.back_door_battery", now - 5 * H, "8"); }
    else ev["binary_sensor.garage_motion"] = [...ev["binary_sensor.garage_motion"].slice(0, -1), [now - 40 * 60 + 20, "unavailable"]]; // seen once more, then silent
    while (log.length && log[log.length - 1].when > now - 6 * H) log.pop(); // nobody has said good night yet
  }
  if (key === "C") { put("binary_sensor.package", now - 20 * 60, "on"); put("sensor.robot_progress", now - 60, "62"); }
  if (key === "E" || key === "G" || key === "H" || key === "J" || key === "T") {
    const t = (h) => midnight(now, TZ) + h * H;
    put("binary_sensor.package", t(12.7), "on");
    ev["sensor.camera_timeline"] = [[t(14.2), "4", { entries: [
      { t: t(14.2), k: ["person"], n: "Garden", c: "Gardener raking by the fence", picture: "/demo/garden.svg", path: "/demo/?clip=4" },
      { t: t(12.69), k: ["ring", "person"], n: "Front door", c: "Driver leaving a box", picture: "/demo/driver.svg", path: "/demo/?clip=3" },
      { t: t(10.4), k: ["person"], n: "Driveway", c: "Someone walking a dog past", picture: "/demo/drive.svg", path: "/demo/?clip=2" },
      { t: t(10.1), k: ["person"], n: "Garden", c: "No one visible", picture: "/demo/garden.svg" },
    ] }]];
  }
  if (key === "I" || key === "W") { // six days out: a delivery, a leak that dried, a night without power, a neighbour who came in, and somebody (or something) in the garage
    const left = t0(now) - 6 * DAY + 9.6 * H, t = (day, h) => t0(now) - day * DAY + h * H, came = t(3, 15.25), min = (m) => came + m * 60;
    for (const [e, rows] of Object.entries(ev)) if (!e.startsWith("climate.")) ev[e] = rows.filter((r) => r[0] < left);
    put("binary_sensor.package", t(5, 12.7), "on");
    put("binary_sensor.kitchen_sink_leak", t(4, 15.2), "on"); put("binary_sensor.kitchen_sink_leak", t(4, 15.35), "off");
    ev["binary_sensor.garage_motion"].push([t(1, 11.3), "on"], [t(1, 11.35), "off"]);
    // On Sunday afternoon the neighbour lets herself in by the back door, waters the plants in the kitchen and the living room, and locks up twenty minutes later.
    for (const m of [0, 20]) { put("lock.back_door", min(m), "unlocked"); put("lock.back_door", min(m + 1), "locked"); }
    ev["binary_sensor.kitchen_motion"].push([min(0.5), "on"], [min(2), "off"], [min(16), "on"], [min(17.5), "off"]);
    ev["binary_sensor.living_room_motion"].push([min(4), "on"], [min(6), "off"], [min(11), "on"], [min(13), "off"]);
    ev["sensor.camera_timeline"] = [[t(2, 14.2), "4", { entries: [
      { t: t(2, 14.2), k: ["person"], n: "Garden", c: "Gardener raking by the fence", picture: "/demo/garden.svg", path: "/demo/?clip=4" },
      { t: min(-1), k: ["person"], n: "Garden", c: "Neighbour with a watering can", picture: "/demo/neighbour.svg", path: "/demo/?clip=5" },
      { t: t(5, 12.69), k: ["ring", "person"], n: "Front door", c: "Driver leaving a box", picture: "/demo/driver.svg", path: "/demo/?clip=3" },
    ] }]];
    ev.down = [t(3, 1.2), t(3, 4.6)];
  }
  if (key === "L") { // three weeks out, of which ten days are read: a parcel from before them, a cat in the kitchen, three days without power
    const left = now - 21 * DAY, t = (day, h) => t0(now) - day * DAY + h * H;
    for (const [e, rows] of Object.entries(ev)) if (!e.startsWith("climate.")) ev[e] = rows.filter((r) => r[0] < left);
    put("person.sam", left, "not_home"); put("person.alex", left + 60, "not_home");
    put("binary_sensor.package", now - 12 * DAY, "on");
    ev.down = [t(5, 1.2), t(2, 9)];
    for (let d = 11; d >= 0; d--) for (const h of [11, 15, 20]) if (t(d, h) < now && (t(d, h) < ev.down[0] || t(d, h) > ev.down[1])) ev["binary_sensor.kitchen_motion"].push([t(d, h), "on"], [t(d, h) + 90, "off"]);
    ev["sensor.camera_timeline"] = [[t(1, 14.2), "1", { entries: [{ t: t(1, 14.2), k: ["person"], n: "Garden", c: "Gardener raking by the fence", picture: "/demo/garden.svg", path: "/demo/?clip=4" }] }]];
  }
  if (full(key)) { // the other rooms are lit every evening like the first ones
    for (let d = 10; d >= 0; d--) {
      const t = (h) => t0(now) - d * DAY + h * H, span = (e, from, to) => { for (const [h, s] of [[from, "on"], [to, "off"]]) if (t(h) <= now) (ev[e] ||= []).push([t(h), s]); };
      span("light.dining_room", 17.9, 21.7); span("light.nursery", 19, 19.6);
    }
    if (key === "Z") { // at 10:50 PM
      put("lock.back_door", now - 80 * 60, "unlocked"); put("light.garage", now - 40 * 60, "on"); put("binary_sensor.washing_machine_leak", now - 3 * H, "unavailable");
      while (log.length && log[log.length - 1].when > now - 6 * H) log.pop(); // nobody has said good night yet
    }
  }
  if (key === "M" || key === "Q" || full(key)) { // a home with Best Nest Camera, after a workday: its recordings of the whole day, of which its timeline lists those made while nobody was home
    const t = (h) => t0(now) + h * H, back = (p) => ev[p].filter((r) => r[1] === "home").pop()[0], two = (n) => String(n).padStart(2, "0");
    // [when, camera, what was seen, the zones of its picture, seconds, what was written about it, its picture, the camera as the timeline names it]
    ev.seen = [
      [t(10.4), "driveway", "person", "Street", 14, "Someone walking a dog past", "drive"],           // in the street: nobody's visit
      [t(12.69), "front_door", "ring,person", "D-Porch", 24, "Courier ringing the bell", "driver", "Front door"],
      [t(14.2), "garden", "person", "D-Lawn", 18, "Gardener raking by the fence", "garden", "Garden"],
      [back("person.sam") - 100, "driveway", "person", "D-Drive", 20, "", "drive"],                      // Sam coming home
      [back("person.alex") - 60, "driveway", "person", "D-Drive", 16, "", "drive"],                      // and Alex
      [t(18.33), "garage_inside", "person", "-", 9, "", "drive"],                                        // indoors
      [t(18.58), "front_door", "ring,person", "D-Porch", 16, "Neighbour with a watering can", "neighbour"],
      ...(key !== "Q" ? [[t(20.1), "side_gate", "person", "-", 9, "", "drive"]] : [[t(20.92), "front_door", "person", "D-Porch", 19, "", "driver"]]), // nothing was written about it; and a courier, two minutes before the back door is opened
    ].map(([at, cam, kinds, zones, len, said, pic, name]) => {
      const l = local(at, TZ), day = `${l.y}-${two(l.mo)}-${two(l.d)}`;
      return { t: at, cam, kinds: kinds.split(","), day, base: `${two(l.h)}${two(l.mi)}${two(l.s)}.${cam}.${kinds}.${zones}.0.${len}.m0`, said, pic, name };
    });
    const entries = ev.seen.filter((x) => x.name).map((x) => ({ t: x.t, k: x.kinds, n: x.name, c: x.said, s: x.cam, d: x.day, b: x.base, m: 0, look: null }));
    ev["sensor.camera_timeline"] = [[t(14.2), String(entries.length), { entries }]];
  }
  if (key === "Q") {
    const t = (h) => t0(now) + h * H, came = t(20.945);
    put("binary_sensor.package", came, "on", { seen_at: new Date(came * 1000).toISOString(), what: "two brown boxes by the door" });
    put("lock.back_door", t(20.96), "unlocked"); put("lock.back_door", t(20.99), "locked");
  }
  if (key === "P") { const t = t0(now) + 2.68 * H; ev["sensor.camera_timeline"] = [[t, "1", { entries: [{ t, k: ["ring"], n: "Front door", c: "Someone at the front door", picture: "/demo/driver.svg", path: "/demo/?clip=9" }] }]]; for (const [a, b] of [[-1.35, 0.4]]) put("light.garage", t0(now) + a * H, "on"), put("light.garage", t0(now) + b * H, "off"); }
  if (key === "S") { const left = t0(now) - 5 * DAY + 9.6 * H; for (const [e, rows] of Object.entries(ev)) if (!e.startsWith("climate.")) ev[e] = rows.filter((r) => r[0] < left); }
  if (key === "S") { ev["climate.home"] = ev["climate.home"].filter((r) => r[0] < t0(now) - 20 * H); let c = 62; for (let h = -20; h <= 11; h++) ev["climate.home"].push([t0(now) + h * H, "heat", { hvac_action: "heating", current_temperature: Math.round((c -= 0.72)), temperature: 62 }]); }
  if (key === "X") { // three days out: a TV that wakes by itself, music, somebody at the gate while it was on, and movement in the garage
    const left = t0(now) - 3 * DAY + 14.4 * H, t = (day, h) => t0(now) - day * DAY + h * H, tv = "media_player.living_room_tv";
    for (const [e, rows] of Object.entries(ev)) if (!e.startsWith("climate.")) ev[e] = rows.filter((r) => r[0] < left);
    put("person.sam", left, "not_home"); put("person.alex", left + 60, "not_home");
    for (const [d, a, b] of [[3, 16, 16.4], [3, 18.2, 18.6], [3, 19.6, 20], [2, 16.5, 17.9]]) put(tv, t(d, a), "playing"), put(tv, t(d, b), "off");
    put("media_player.kitchen_speaker", t(2, 9.2), "playing"); put("media_player.kitchen_speaker", t(2, 9.6), "paused");
    ev["binary_sensor.garage_motion"].push([t(1, 11.3), "on"], [t(1, 11.35), "off"]);
    ev["sensor.camera_timeline"] = [[t(2, 15.9), "1", { entries: [{ t: t(2, 15.9), k: ["person"], n: "Garden", c: "Gardener raking by the fence", picture: "/demo/garden.svg", path: "/demo/?clip=4" }] }]];
  }
  if (key === "R") { put("media_player.garage_radio", now - 26 * 60, "unavailable"); put("switch.garage_bench", now - 24 * 60, "unavailable"); put("light.garage", now - 15 * 60, "unavailable"); put("fan.bedroom", now - 5 * H, "unavailable"); }
  if (key === "T") put("lock.back_door", t0(now) + 13.4 * H, "unlocked");
  if (key === "W") { put("light.kitchen", now - 11000, "on"); put("light.living_room", now - 11000, "on"); put("light.hall", now - 11000, "on"); put("camera.side", now - 7000, "unavailable"); }
  if (key === "H" || key === "J") put("lock.back_door", t0(now) + 8.9 * H, "unlocked");
  if (key === "J") put("lock.back_door", t0(now) + 13.2 * H, "unavailable"); // its battery died at 1:12 PM: what it last said still counts
  if (key === "D") put("binary_sensor.kitchen_sink_leak", now - 40, "on");
  if (key === "N") { put("climate.sams_bed", now - 35 * 60, "heat"); put("light.bedroom", now - 50 * 60, "on"); } // in bed, reading; the other side of the bed is off
  if (key === "K") { // the bedroom window is open from ten to seven every night, and tonight the dishwasher was left ajar
    ev["binary_sensor.bedroom_window"] = [];
    for (let k = 11; k >= 0; k--) ev["binary_sensor.bedroom_window"].push([t0(now) - k * DAY - 2 * H, "on"], [t0(now) - k * DAY + 7 * H, "off"]);
    ev["binary_sensor.bedroom_window"] = ev["binary_sensor.bedroom_window"].filter((r) => r[0] <= now);
    put("binary_sensor.dishwasher_door", now - 3 * H, "on");
  }
}

/** The home at one of the moments, as Home Assistant would hand it to a card. */
export function makeHome(key = "A") {
  const { now, dark } = MOMENTS[key] || MOMENTS.A, { ev, log, start } = history(now), things = { ...THINGS, ...(EXTRA[key] || (full(key) ? FULL : {})), ...HELPERS[key], ...Object.fromEntries(Object.entries(RULES[key] || {}).map(([e, r]) => [e, [r.name, null, { id: e.split(".")[1] }, "on"]])) };
  moment(key, now, ev, log);
  const states = {}, entities = {}, areas = {};
  for (const [id, name] of Object.entries({ ...AREAS, ...(full(key) ? MORE_AREAS : {}) })) areas[id] = { area_id: id, name };
  for (const [e, [name, area, attrs, before]] of Object.entries(things)) {
    const rows = ev[e] || [], last = rows[rows.length - 1];
    states[e] = { entity_id: e, state: last ? last[1] : before, attributes: { friendly_name: name, ...attrs, ...(last?.[2] || {}) }, last_changed: new Date((last ? last[0] : start - DAY) * 1000).toISOString(), last_updated: new Date((last ? last[0] : start - DAY) * 1000).toISOString() };
    entities[e] = { entity_id: e, area_id: area, device_id: /robot/.test(e) ? "robot" : key === "R" && KIT[e] ? e : null, labels: [], hidden: false, entity_category: null, name: null, platform: ev.seen && e === "sensor.camera_timeline" ? "best_nest" : (key === "R" && KIT[e]) || "demo" };
  }
  const noon = midnight(now, TZ) + 12 * H, rise = noon - 5.3 * H, set = noon + 5.4 * H;
  states["sun.sun"].attributes = { friendly_name: "Sun", next_rising: new Date((rise > now ? rise : rise + DAY) * 1000).toISOString(), next_setting: new Date((set > now ? set : set + DAY) * 1000).toISOString() };
  if (key === "C") states["binary_sensor.package"].attributes.seen_at = new Date((now - 20 * 60) * 1000).toISOString();

  const hass = {
    states, entities, devices: key === "R" ? Object.fromEntries(Object.keys(KIT).map((e) => [e, { id: e, name: things[e][0] }])) : {}, areas, connected: true, user: { id: "u-sam", name: "Sam" }, config: { time_zone: TZ }, locale: { language: "en", time_format: "12" }, themes: { darkMode: dark }, calls: [],
    async callWS(msg) {
      if (msg.type === "history/history_during_period") {
        const from = Date.parse(msg.start_time) / 1000, to = Date.parse(msg.end_time) / 1000, out = {};
        for (const e of msg.entity_ids) {
          const rows = ev[e] || [], before = rows.filter((r) => r[0] <= from).pop(), firstRow = msg.include_start_time_state === false ? null : before ? [from, before[1], before[2]] : things[e] ? [from, things[e][3], undefined] : null;
          if (e === "sensor.house_power") { // a meter that speaks every four minutes, while Home Assistant runs
            out[e] = [];
            for (let t = Math.ceil(from / 240) * 240; t <= to; t += 240) if (!ev.down || t < ev.down[0] || t > ev.down[1]) out[e].push({ s: String(380 + (t / 240) % 90), lu: t });
            continue;
          }
          if (ev.down && !msg.minimal_response && ev.down[1] > from && ev.down[1] <= to) { // at a start everything reports anew
            const at = ev.down[1], all = [firstRow, ...rows.filter((r) => r[0] > from && r[0] <= to)].filter(Boolean), was = all.filter((r) => r[0] < at).pop();
            if (was) all.push([at + 2, was[1], was[2]]);
            out[e] = all.sort((a, b) => a[0] - b[0]).map(([t, s, a]) => ({ s, a: { ...(things[e]?.[2] || {}), ...(a || {}) }, lu: t }));
            continue;
          }
          out[e] = [firstRow, ...rows.filter((r) => r[0] > from && r[0] <= to)].filter(Boolean).map(([t, s, a]) => (msg.no_attributes ? { s, lu: t } : { s, a: { ...(things[e]?.[2] || {}), ...(a || {}) }, lu: t }));
        }
        return out;
      }
      if (msg.type === "logbook/get_events") return log.filter((r) => (msg.entity_ids ? msg.entity_ids.includes(r.entity_id) : r.when >= Date.parse(msg.start_time) / 1000 && r.when <= Date.parse(msg.end_time) / 1000));
      // Best Nest Camera's part, made up: a folder of names for each day, what was written about them, and drawn pictures in place of the recordings.
      if (ev.seen && msg.type === "media_source/browse_media") {
        const l = ev.seen.filter((x) => msg.media_content_id.endsWith(`/bestnest/${x.day}`));
        if (!l.length) throw new Error("Media directory does not exist.");
        return { children: l.flatMap((x) => [`${x.base}.jpg`, `${x.base}.mp4`]).map((title) => ({ title })) };
      }
      if (ev.seen && msg.type === "best_nest/captions") return { captions: Object.fromEntries(ev.seen.filter((x) => x.said).map((x) => [`${x.day}/${x.base}`, x.said])) };
      if (ev.seen && msg.type === "auth/sign_path") { const x = ev.seen.find((r) => msg.path.includes(`/${r.base}.`)); if (!x) throw new Error("not found"); return { path: `/demo/${x.pic}.svg?authSig=demo` }; }
      const answer = asked(key, now, msg); if (answer) return answer;
      throw new Error(`unknown command ${msg.type}`);
    },
  };
  return { hass, now, ev, log };
}

/**
 * What a service call does to the made-up home: enough to try every button of the card.
 * -> the new states (a new object, as Home Assistant hands a new one on every change).
 */
export function act(states, domain, service, data, now) {
  const out = { ...states }, ids = [].concat(data?.entity_id || []), iso = new Date(now * 1000).toISOString();
  const set = (e, state, attrs) => { if (out[e]) out[e] = { ...out[e], state, attributes: { ...out[e].attributes, ...(attrs || {}) }, last_changed: out[e].state === state ? out[e].last_changed : iso, last_updated: iso }; };
  const to = { "lock.lock": "locked", "cover.close_cover": "closed", "valve.close_valve": "closed", "light.turn_off": "off", "media_player.turn_off": "off", "media_player.media_pause": "paused", "media_player.media_stop": "idle", "vacuum.return_to_base": "returning" }[`${domain}.${service}`];
  if (to) for (const e of ids) set(e, to);
  if (domain === "vacuum" && service === "pause") for (const e of ids) set(e, "paused");
  if (domain === "media_player" && service === "media_play") for (const e of ids) set(e, "playing");
  if (domain === "climate" && service === "set_temperature") for (const e of ids) set(e, out[e]?.state, Object.fromEntries(["temperature", "target_temp_low", "target_temp_high"].filter((k) => data[k] !== undefined).map((k) => [k, data[k]]))); // (in Auto: its two targets)
  if ((domain === "homeassistant" || domain === "light") && service === "turn_on") for (const e of ids) set(e, "on");
  if (domain === "climate" && service === "set_hvac_mode") for (const e of ids) set(e, data.hvac_mode);
  if (domain === "climate" && service === "set_fan_mode") for (const e of ids) set(e, out[e]?.state, { fan_mode: data.fan_mode });
  if (domain === "input_text" && service === "set_value") for (const e of ids) set(e, String(data.value));
  if (domain === "script" && service === "turn_on" && ids.includes("script.good_night")) {
    for (const e of Object.keys(out)) if (e.startsWith("light.") && e !== "light.bedroom") set(e, "off");
    set("lock.front_door", "locked"); set("lock.back_door", "locked"); set("media_player.living_room_tv", "off");
    set("script.good_night", "off", { last_triggered: iso });
  }
  return out;
}
