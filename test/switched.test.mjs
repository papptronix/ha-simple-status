// What switched in the empty house: a light, a TV or a speaker that went on (or lights that went off) while nobody
// was home is told on the trip's line, unless Home Assistant did it (an automation, a script, a scene) or a person in
// its app. The states do not say whose doing a change was; the logbook does, and it is asked once for each.
import test from "node:test";
import assert from "node:assert/strict";
import { causes } from "../src/data.js";
import { happened, label, switched, switches, told, trip } from "../src/trip.js";
import { DAY, NOW, tiny } from "./helpers.mjs";

const H = 3600, MIN = 60, ago = (h) => NOW - h * H, LONG = NOW - 12 * DAY, TZ = "America/Chicago";
const AREAS = { hall: "Hall", den: "Den", kit: "Kitchen" };
const THINGS = {
  "person.sam": ["Sam"], "lock.front": ["Front door", "hall"],
  "binary_sensor.hall": ["Hall motion", "hall", { device_class: "motion" }],
  "light.hall_1": ["Hall lamp", "hall"], "light.hall_2": ["Hall ceiling", "hall"],
  "light.kitchen": ["Kitchen light", "kit"],
  "media_player.den_tv": ["Den TV", "den", { device_class: "tv" }],
  "media_player.den": ["Den", "den", { device_class: "speaker" }],
};
const REST = { person: "home", lock: "locked", binary_sensor: "off", light: "off", media_player: "off" };
/**
 * Sam, out since nine hours ago (left: or so many), and what happened since: rows { entity: [[t, state], ...] } after a
 * quiet start. log: what the logbook holds, [{ when, entity_id, ... }] (null: it cannot be read). things: more of them.
 * -> the trip, what happened in it and how it is said, once the logbook was asked (asked: the questions).
 */
async function house({ left = 9, back, rows = {}, log = [], things = {}, now = NOW } = {}) {
  const all = { ...THINGS, ...things }, given = { "person.sam": [[ago(left), "not_home"], ...(back !== undefined ? [[ago(back), "home"]] : [])], ...rows }, history = {}, th = {};
  for (const [e, [name, area, attrs]] of Object.entries(all)) {
    const l = [[LONG, REST[e.split(".")[0]]], ...(given[e] || []).slice().sort((a, b) => a[0] - b[0]).filter((r) => r[0] <= now)];
    history[e] = l; th[e] = [name, area || null, attrs || {}, l.at(-1)[1], l.at(-1)[0]];
  }
  const m = tiny({ areas: AREAS, things: th, history, now }), asked = [];
  const hass = { states: m.states, callWS: async (q) => { if (q.type !== "logbook/get_events") return {}; asked.push(q); if (!log) throw new Error("no logbook"); const a = Date.parse(q.start_time) / 1000, b = Date.parse(q.end_time) / 1000; return log.filter((r) => r.when >= a && r.when <= b); } };
  const read = async () => causes(hass, m.world, now), learned = await read();
  const tr = trip(m.world, now), events = tr ? happened(m.world, tr) : [], o = { h12: true, now };
  return { ...m, hass, asked, learned, read, tr, events, o, kinds: events.map((e) => e.kind), said: told(events, true, TZ, o), under: (i, alone = events.length === 1) => label(events[i], alone, TZ, o), notes: tr ? switched(m.world, tr).notes : [] };
}
const TV = "media_player.den_tv", SPEAKER = "media_player.den", L1 = "light.hall_1", L2 = "light.hall_2";
const on = (h, min) => [[ago(h), "on"], [ago(h) + min * MIN, "off"]];

test("a TV that comes on in the empty house, by nobody's asking, is told with its length", async () => {
  const r = await house({ rows: { [TV]: on(4, 30) } });
  assert.deepEqual(r.kinds, ["switch"]);
  assert.equal(r.said, "The TV was on in the den for 30 min, until 8:00.");
  // (Until when, so that "was on" is not read as "is on"; told on a later day, with the day.)
  assert.match(told(r.events, true, TZ, { ...r.o, now: NOW + 2 * DAY }), /^The TV was on in the den for 30 min, until [A-Z][a-z]{2} 8:00 [AP]M\.$/);
  assert.deepEqual(r.under(0), ["7:30", ""], "the line above says it: under the mark stands when");
  assert.equal(r.asked.length, 1, "one short question");
  assert.ok(Date.parse(r.asked[0].end_time) - Date.parse(r.asked[0].start_time) <= 60000 && !r.asked[0].entity_ids);
});

test("what Home Assistant did is not told: an automation, a script, or a scene that ran just before", async () => {
  // The TV itself carries who asked.
  let r = await house({ rows: { [TV]: on(4, 30) }, log: [{ when: ago(4), entity_id: TV, state: "on", context_event_type: "automation_triggered", context_entity_id: "automation.film_night" }] });
  assert.deepEqual(r.kinds, []); assert.equal(r.said, "All quiet.");
  // A scene on a bridge: the bulbs report by themselves, three seconds after the automation ran.
  const out = { when: ago(4) + 45 * MIN - 1, entity_id: "scene.hall_off", state: "2026-02-18T02:14:59+00:00" };
  r = await house({ rows: { [L1]: on(4, 45), [L2]: on(4, 45) }, log: [{ when: ago(4) - 3, entity_id: "automation.evening_lights", message: "triggered by sunset" }, { when: ago(4), entity_id: L1, state: "on" }, out] });
  assert.deepEqual(r.kinds, []);
  // The same lights, and an automation that ran a minute earlier: not its doing.
  r = await house({ rows: { [L1]: on(4, 45), [L2]: on(4, 45) }, log: [{ when: ago(4) - 60, entity_id: "automation.evening_lights", message: "triggered by sunset" }, out] });
  assert.deepEqual(r.kinds, ["switch"]);
  assert.equal(r.said, "Lights were on in the hall for 45 min, until 8:15.");
  // A script that ended just before did nothing.
  r = await house({ rows: { [TV]: on(4, 30) }, log: [{ when: ago(4) - 2, entity_id: "script.goodnight", state: "off" }] });
  assert.deepEqual(r.kinds, ["switch"]);
});

test("a rule that answers the TV coming on did not turn it on, and a TV that only follows its speaker was not asked", async () => {
  // The box wakes by itself, the soundbar starts, the TV (made of the two) follows it; two automations answer that.
  const box = { "media_player.den_box": ["Den TV box", "den", { device_class: "receiver" }] }, t = ago(4);
  const log = [
    { when: t - 6, entity_id: "media_player.den_box", state: "on" },
    { when: t, entity_id: SPEAKER, state: "playing" },
    { when: t + 0.001, entity_id: "automation.tv_backlight", context_entity_id: SPEAKER },
    { when: t + 0.002, entity_id: "automation.note_it", context_entity_id: SPEAKER },
    { when: t + 0.003, entity_id: TV, state: "on", context_entity_id: SPEAKER },
  ];
  let r = await house({ rows: { [TV]: [[t + 0.003, "on"], [t + 30 * MIN, "off"]], [SPEAKER]: [[t, "playing"], [t + 30 * MIN, "idle"]] }, things: box, log });
  assert.deepEqual(r.kinds, ["switch"], "one thing, told once");
  assert.equal(r.said, "The TV was on in the den for 30 min, until 8:00.");
  // An automation that ran a moment AFTER the TV came on, set off by something else (a sensor that saw its power): an answer too.
  r = await house({ rows: { [TV]: on(4, 30) }, log: [{ when: t + 1, entity_id: "automation.tv_backlight", context_entity_id: "binary_sensor.den_tv_power" }] });
  assert.deepEqual(r.kinds, ["switch"]);
  // The same automation a moment BEFORE it: its doing.
  r = await house({ rows: { [TV]: on(4, 30) }, log: [{ when: t - 1, entity_id: "automation.film_night", context_entity_id: "binary_sensor.hall" }] });
  assert.deepEqual(r.kinds, []);
});

test("nor what a person did in the app, also when only the room's group or one bulb says so", async () => {
  // Lights left on, put out from afar: each bulb in one call.
  const lit = { [L1]: [[ago(12), "on"], [ago(3), "off"]], [L2]: [[ago(12), "on"], [ago(3), "off"]] };
  let r = await house({ rows: lit, log: [{ when: ago(3), entity_id: L1, state: "off", context_user_id: "abc", context_service: "turn_off" }] });
  assert.deepEqual(r.kinds, [], "the hall's lights are one thing: one bulb says who asked");
  // The room's group was asked (it is not one of the lights that are counted), the bulbs report without a word.
  const group = { "light.hall": ["Hall", "hall", { entity_id: [L1, L2] }] };
  r = await house({ rows: lit, things: group, log: [{ when: ago(3) - 1, entity_id: "light.hall", state: "off", context_user_id: "abc" }] });
  assert.deepEqual(r.kinds, []);
  // Nobody asked: somebody at the switch, the lamp's own app, a timer of its own. It is told as what is known.
  r = await house({ rows: lit, things: group, log: [] });
  assert.equal(r.said, "Lights went off in the hall.");
  // A person in the app in another room at that moment says nothing about the hall.
  r = await house({ rows: lit, log: [{ when: ago(3), entity_id: "light.kitchen", state: "off", context_user_id: "abc" }] });
  assert.deepEqual(r.kinds, ["switch"]);
});

test("lights that fade out say “on” again for a moment: an echo of Home Assistant's own doing, not news", async () => {
  // Midnight: the automation puts the hall out with a long fade; the bulbs report on again a minute later, until it is dark.
  const rows = { [L1]: [[ago(12), "on"], [ago(5), "off"], [ago(5) + 70, "on"], [ago(5) + 30 * MIN, "off"]] };
  const log = [{ when: ago(5), entity_id: "automation.lights_out", message: "triggered by time" }, { when: ago(5) + 30 * MIN, entity_id: "automation.lights_out_finish", message: "triggered by time" }];
  const r = await house({ rows, log });
  assert.deepEqual(r.kinds, []);
  // The same an hour after the lights went out: that is somebody, or something.
  const late = await house({ rows: { [L1]: [[ago(12), "on"], [ago(5), "off"], [ago(4), "on"], [ago(4) + 20 * MIN, "off"]] }, log: [log[0]] });
  assert.equal(late.said, "Lights were on in the hall for 20 min, until 7:50.");
});

test("a logbook that cannot be read tells nothing, and is asked again", async () => {
  const r = await house({ rows: { [TV]: on(4, 30) }, log: null });
  assert.equal(r.learned, false); assert.deepEqual(r.kinds, []); assert.equal(r.said, "All quiet.");
  assert.equal(switches(r.world, r.tr).length, 1, "it is known that it switched, not whose doing it was");
  assert.equal(await r.read(), false); assert.equal(r.asked.length, 2);
});

test("each change is asked about once", async () => {
  const r = await house({ rows: { [TV]: [...on(6, 30), ...on(3, 10)] } });
  assert.equal(r.asked.length, 2);
  assert.equal(await r.read(), false, "nothing new to learn");
  assert.equal(r.asked.length, 2);
  assert.equal(r.said, "TV on in the den 2 times.");
});

test("asked from two places at once, the logbook hears one question and both get the answer", async () => {
  const r = await house({ rows: { [TV]: on(4, 30) }, log: null });
  assert.equal(r.asked.length, 1); // (that one failed)
  r.hass.callWS = async (q) => { r.asked.push(q); return []; };
  assert.deepEqual(await Promise.all([r.read(), r.read()]), [true, true]);
  assert.equal(r.asked.length, 2);
  assert.equal(await r.read(), false, "and afterwards there is nothing left to ask");
  assert.equal(r.asked.length, 2);
});

test("a blink is nothing: a soundbar that reconnects, a bulb that flickers", async () => {
  const r = await house({ rows: { [TV]: on(4, 0.4), [L1]: on(3, 0.5) } });
  assert.deepEqual(r.kinds, []); assert.equal(r.asked.length, 0, "and nothing is asked about it");
});

test("a TV and the speaker under it are one thing; a speaker alone is music", async () => {
  let r = await house({ rows: { [TV]: on(4, 30), [SPEAKER]: [[ago(4) + 5, "playing"], [ago(4) + 30 * MIN, "idle"]] } });
  assert.deepEqual(r.kinds, ["switch"]); assert.equal(r.said, "The TV was on in the den for 30 min, until 8:00.");
  r = await house({ rows: { [SPEAKER]: [[ago(4), "playing"], [ago(3), "idle"]] } });
  assert.equal(r.said, "Music played in the den for 1 h, until 8:30.");
  r = await house({ rows: { [SPEAKER]: [[ago(1), "playing"]] } });
  assert.match(r.events.map((e) => label(e, false, TZ, r.o).join(" ")).join("|"), /Music started in the den/);
});

test("what switches by itself day after day has a timer of its own: said once, under what was checked", async () => {
  // A lamp on a timer of its own app: on at 7 PM and off at 11 PM on each of the four days they are away.
  const rows = { [L1]: [0, 1, 2, 3].flatMap((d) => [[ago(4.5 + d * 24), "on"], [ago(0.5 + d * 24), "off"]]), [L2]: [] };
  const r = await house({ left: 100, rows });
  assert.deepEqual(r.kinds, []);
  assert.deepEqual(r.notes, ["The lights in the hall switch by themselves while nobody is home."]);
  // A TV that wakes four times in one evening is no habit yet: all of it is told.
  const tv = await house({ rows: { [TV]: [8, 6, 4, 2].flatMap((h) => on(h, 20)) } });
  assert.equal(tv.said, "TV on in the den 4 times."); assert.deepEqual(tv.notes, []);
  // Twice in four days is still told.
  const few = await house({ left: 100, rows: { [L1]: [0, 2].flatMap((d) => [[ago(4.5 + d * 24), "on"], [ago(0.5 + d * 24), "off"]]) } });
  assert.equal(few.said, "Lights switched in the hall 2 times."); assert.deepEqual(few.notes, []);
});

test("while someone who came in is about, the lights are theirs", async () => {
  // The front door, movement in the hall for an hour, and the hall lights on meanwhile.
  const moved = []; for (let t = ago(4) + 30; t < ago(3); t += 5 * MIN) moved.push([t, "on"], [t + 60, "off"]);
  const r = await house({ rows: { "lock.front": [[ago(4), "unlocked"], [ago(4) + 60, "locked"], [ago(3), "unlocked"], [ago(3) + 60, "locked"]], "binary_sensor.hall": moved, [L1]: [[ago(4) + 40, "on"], [ago(3) - 30, "off"]] } });
  assert.deepEqual(r.kinds, ["entry"]);
  assert.match(r.said, /^Someone came in for /);
});

test("with other things it is one of them, and several things are counted", async () => {
  const r = await house({ rows: { [TV]: on(6, 30), [L1]: on(4, 20), "light.kitchen": [[ago(12), "on"], [ago(2), "off"]] } });
  assert.deepEqual(r.kinds, ["switch", "switch", "switch"]);
  assert.equal(r.said, "3 things switched.");
  assert.deepEqual(r.events.map((e) => label(e, false, TZ, r.o)[1]), ["The TV was on in the den for 30 min", "Lights were on in the hall for 20 min", "Lights went off in the kitchen"]);
});

test("not the household's own going and coming, and nothing while somebody is home", async () => {
  // Lights out two minutes after leaving (their own hand on the way out), and on again as they come home.
  let r = await house({ left: 9, back: 1, rows: { [L1]: [[ago(12), "on"], [ago(9) + 2 * MIN, "off"], [ago(1) - 2 * MIN, "on"]] } });
  assert.deepEqual(r.kinds, []);
  // At home all evening: the TV is theirs.
  r = await house({ left: 30, back: 20, rows: { [TV]: on(4, 30) } });
  assert.equal(r.tr, null); assert.equal(r.asked.length, 0);
});
