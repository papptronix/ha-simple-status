// What the day line draws, and what a touched word offers.
import test from "node:test";
import assert from "node:assert/strict";
import { fit, homeBand } from "../src/day.js";
import { stepper, touch } from "../src/touch.js";
import { text } from "../src/say.js";
import { at, DAY, NOW, tiny } from "./helpers.mjs";
const H = 3600, LONG = NOW - 10 * DAY;
const person = (n) => [n, null, {}, "home", NOW - H];

test("somebody home, nobody home: one of two out is not an empty house, and a person who cannot be told is not out", () => {
  const w = tiny({ things: { "person.a": person("A"), "person.b": person("B") }, history: { "person.a": [[LONG, "home"], [NOW - 10 * H, "not_home"], [NOW - 4 * H, "home"]], "person.b": [[LONG, "home"], [NOW - 8 * H, "not_home"], [NOW - 6 * H, "home"]] } }).world;
  assert.deepEqual(homeBand(w, NOW - 12 * H, NOW).map((s) => [(NOW - s.from) / H, s.out]), [[12, false], [8, true], [6, false]]);
  const lost = tiny({ things: { "person.a": person("A") }, history: { "person.a": [[LONG, "home"], [NOW - 8 * H, "unavailable"], [NOW - 2 * H, "home"]] } }).world;
  assert.deepEqual(homeBand(lost, NOW - 12 * H, NOW).map((s) => s.out), [false]);
  const bin = tiny({ things: { "person.a": person("A") }, history: { "person.a": [[LONG, "home"], [NOW - 8 * H, "not_home"], [NOW - 8 * H + 120, "home"]] } }).world;
  assert.equal(homeBand(bin, NOW - 12 * H, NOW).length, 1, "two minutes out is the bin");
  assert.deepEqual(homeBand(tiny({ things: {} }).world, 0, 10), [{ from: 0, to: 10, out: false }], "nobody is known: no empty house is claimed");
});

test("names over the marks: as many as fit, never over each other or off the edge", () => {
  assert.deepEqual(fit([{ x: 250, width: 120 }, { x: 270, width: 100 }], 0, 338), [{ i: 0, left: 190 }]);
  assert.deepEqual(fit([{ x: 300, width: 120 }], 80, 338), [{ i: 0, left: 218 }]);
  assert.deepEqual(fit([{ x: 200, width: 120 }, { x: 500, width: 100 }], 0, 870).map((s) => s.i), [0, 1]);
});

test("a touched word: several speakers together, a guarded room not at all, and only what the thing can do", () => {
  const sp = (n, a) => [n, a, { device_class: "speaker", supported_features: 1 }, "playing", NOW - H];
  const m = tiny({ areas: { a: "Den", b: "Loft", c: "Hall" }, things: { "person.s": person("Sam"), "media_player.a": sp("Den", "a"), "media_player.b": sp("Loft", "b"), "media_player.c": sp("Hall", "c") } });
  const s = m.tell(), hass = { states: m.home.states };
  assert.equal(text(s.body), "Music is playing in 3 rooms.");
  const all = touch(m.world, s, "group:speaker", NOW, hass);
  assert.deepEqual([all.title, all.text, all.keys[0].label, all.keys[0].calls.length], ["Music", "den, loft, hall", "Pause all", 3]);

  const baby = tiny({ areas: { a: "Nursery" }, options: { protect: [{ entity: "input_boolean.nap", areas: ["a"] }] }, things: { "person.s": person("Sam"), "input_boolean.nap": ["Nap", null, {}, "on"], "media_player.a": sp("Speaker", "a"), "climate.a": ["Heater", "a", { supported_features: 1, temperature: 70, current_temperature: 67, hvac_action: "heating" }, "heat"] } });
  const b = baby.tell(), h = { states: baby.home.states };
  assert.deepEqual(touch(baby.world, b, "media_player.a", NOW, h).keys, []);
  assert.equal(touch(baby.world, b, "climate.a", NOW, h).step, null, "nor its temperature");
  assert.equal(touch(baby.world, b, "lock.none", NOW, h), null);
});

test("the thermostat steps as the home counts, and only where it can be set", () => {
  const c = (attributes, state = "heat", unit = "°F") => stepper({ states: { "climate.a": { state, attributes } }, config: { unit_system: { temperature: unit } } }, "climate.a");
  assert.equal(c({ supported_features: 1, temperature: 70 }).step, 1);
  assert.equal(c({ supported_features: 1, temperature: 20 }, "heat", "°C").step, 0.5);
  assert.equal(c({ supported_features: 1, temperature: 20, target_temp_step: 0.1 }).step, 0.1);
  const two = c({ supported_features: 2, target_temp_low: 66, target_temp_high: 74, temperature: null });
  assert.deepEqual([two.value, two.side], [66, "low"], "in Auto it has two targets, and one of them is stepped (thermostat.test.mjs)");
  assert.equal(c({ supported_features: 1, target_temp_low: 66, target_temp_high: 74, temperature: null }), null, "two targets it does not take");
  assert.equal(c({ supported_features: 1, temperature: 70 }, "off"), null);
});

test("a word offers its own answers: the robot, and the loose door", async () => {
  const c = await at("C"), hass = c.hass;
  assert.deepEqual(touch(c.world, c.tell(), "vacuum.robot", c.now, hass).keys.map((k) => k.label), ["Pause", "Send home"]);
  const b = await at("B"), t = touch(b.world, b.tell(), "lock.back_door", b.now, b.hass);
  assert.deepEqual([t.title, t.text, t.keys.map((k) => [k.label, !!k.ask])], ["Back door", "unlocked since 9:30", [["Lock", true], ["Snooze until 6 AM", false]]]);
  assert.equal(t.keys[1].always, "Always snooze at night");
});

test("the lights that are on: named, and off together only after a second tap, never in a guarded room", async () => {
  const a = await at("A"), t = touch(a.world, a.tell(), "lit", a.now, a.hass);
  assert.deepEqual([t.title, t.text, t.keys[0].label, t.keys[0].ask, t.keys[0].calls.length], ["Lights", "hall, kitchen, living room", "Turn all off", true, 3]);
  const on = (n, r) => [n, r, {}, "on", NOW - H];
  const m = tiny({ areas: { a: "Nursery", b: "Den" }, options: { protect: [{ entity: "input_boolean.nap", areas: ["a"] }] }, things: { "input_boolean.nap": ["Nap", null, {}, "on"], "light.a": on("Nursery", "a"), "light.b": on("Den", "b") } });
  const s = m.tell();
  assert.equal(text(s.body), "Lights are on in the nursery and the den.");
  assert.deepEqual(touch(m.world, s, "lit", NOW, { states: m.home.states }).keys[0].calls.map((c) => c.entity), ["lights:b"]);
});

test("how far along: nothing is claimed without a beginning, and a reached target is no progress", () => {
  const heat = (rows, attrs) => { const m = tiny({ things: { "climate.a": ["Heat", null, { hvac_action: "heating", ...attrs }, "heat"] } }); m.world.climate["climate.a"] = rows; return m.world.progress(m.world.units[0], NOW); };
  const r = (t, action, current, target) => [NOW - t, { action, current, target }];
  assert.equal(heat([r(H, "idle", 66, 66), r(1800, "heating", 66, 70), r(60, "heating", 68, 70)]), 0.5);
  assert.equal(heat([r(1800, "heating", 70, 70)]), null);
  assert.equal(heat([]), null);
  assert.equal(heat([r(1800, "heating", 68, 70), r(60, "heating", 67, 70)]), null, "colder than where it began");
});
