// The thermostat: its minus and plus in Auto (heat/cool), and numbers that agree with each other.
import test from "node:test";
import assert from "node:assert/strict";
import { doing, side, stepper, touch } from "../src/touch.js";
import { text } from "../src/say.js";
import { NOW, tiny } from "./helpers.mjs";

const H = 3600, F = "°F", C = "°C";
const person = ["Sam", null, {}, "home", NOW - H];
const row = (s, name) => s.checked.find((r) => r.name === name);
/** A thermostat in Auto: two targets and no single one, as Home Assistant hands it. */
const auto = (more = {}) => ({ supported_features: 386, hvac_action: "heating", current_temperature: 66, temperature: null, target_temp_low: 68, target_temp_high: 75, min_temp: 45, max_temp: 95, ...more });
const one = (attributes, state = "heat_cool", unit = F) => stepper({ states: { "climate.a": { state, attributes } }, config: { unit_system: { temperature: unit } } }, "climate.a");
const home = (things, unit = F) => { const m = tiny({ areas: { hall: "Hall", den: "Den", attic: "Attic" }, unit, things: { "person.sam": person, ...things } }); return { ...m, hass: { states: m.home.states, config: { unit_system: { temperature: unit } } } }; };

test("in Auto the minus and plus move the side the thermostat is working on, and never past the other one", () => {
  assert.deepEqual(one(auto()), { entity: "climate.a", value: 68, step: 1, min: 45, max: 75, side: "low", low: 68, high: 75 });
  assert.deepEqual(one(auto({ hvac_action: "cooling", current_temperature: 78 })), { entity: "climate.a", value: 75, step: 1, min: 68, max: 95, side: "high", low: 68, high: 75 });
  // Idle: the nearer of the two (the lower one when it cannot be told).
  assert.equal(one(auto({ hvac_action: "idle", current_temperature: 70 })).side, "low");
  assert.equal(one(auto({ hvac_action: "idle", current_temperature: 73 })).side, "high");
  assert.equal(one(auto({ hvac_action: "idle", current_temperature: undefined })).side, "low");
  assert.equal(one(auto({ hvac_action: "idle", current_temperature: 20.5, target_temp_low: 19, target_temp_high: 24 }), "heat_cool", C).step, 0.5);
  // A side that was asked for (the one a number is on its way to) is kept.
  assert.equal(stepper({ states: { "climate.a": { state: "heat_cool", attributes: auto({ hvac_action: "idle", current_temperature: 73 }) } } }, "climate.a", "low").value, 68);
  assert.equal(one(auto(), "off"), null);
  assert.equal(one(auto({ supported_features: 384 })), null, "it does not take a range");
  assert.equal(one(auto({ target_temp_high: null })), null);
  // The caption says which of the two.
  assert.equal(side(one(auto())), "heat to 68°");
  assert.equal(side(one(auto({ hvac_action: "cooling" })), 74), "cool to 74°");
  assert.equal(side(one({ supported_features: 1, temperature: 70 }, "heat")), "", "with one target there is nothing to tell apart");
});

test("“warming to 68°” in Auto can be touched, and gives the same minus and plus", () => {
  const m = home({ "climate.a": ["Hallway thermostat", "hall", auto(), "heat_cool"] }), s = m.tell();
  assert.equal(text(s.body), "The house is warming to 68°.");
  const t = touch(m.world, s, "climate.a", NOW, m.hass);
  assert.deepEqual([t.title, t.text, t.step?.value, t.step?.side], ["Hallway thermostat", "66° now", 68, "low"]);
  assert.equal(touch(m.world, s, "climate.a", NOW, m.hass, "high").step.value, 75);
});

test("a thermostat in Auto that has been steady for hours still says what it is warming to", () => {
  const m = home({ "climate.a": ["Thermostat", "hall", auto(), "heat_cool"] });
  m.world.climate["climate.a"] = [[NOW - 7 * H, { action: "heating", current: 66, target: 68 }]]; // its last change is older than a reading is trusted
  assert.equal(text(m.tell().body), "The house is warming to 68°.");
  assert.equal(row(m.tell(), "Inside").text, "66° and warming to 68°");
  const cool = home({ "climate.a": ["Thermostat", "hall", auto({ hvac_action: "cooling", current_temperature: 79 }), "heat_cool"] });
  assert.equal(text(cool.tell().body), "The house is cooling to 75°.");
});

test("where the home counts in °C, half a degree counts: a small gap is said, and the reading is the same wherever it stands", () => {
  const heat = (current_temperature, temperature, hvac_action = "heating") => ({ "climate.a": ["Thermostat", "hall", { supported_features: 1, hvac_action, current_temperature, temperature }, "heat"] });
  assert.equal(text(home(heat(19.8, 20.5), C).tell().body), "The house is warming to 20.5°.");
  assert.equal(text(home(heat(67.3, 68), F).tell().body), "It’s 67° inside.", "in °F it takes a whole degree, as before");
  assert.equal(text(home(heat(20.2, 20.5), C).tell().body), "It’s 20° inside.", "under half a degree is no news");
  const m = home(heat(21.5, 21.5, "idle"), C), s = m.tell();
  assert.equal(text(s.body), "It’s 21.5° inside.");
  assert.equal(row(s, "Inside").text, "21.5°");
  assert.equal(touch(m.world, s, "climate.a", NOW, m.hass).text, "21.5° now");
  const f = home(heat(68.4, 68, "idle"), F), fs = f.tell();
  assert.deepEqual([text(fs.body), touch(f.world, fs, "climate.a", NOW, f.hass).text], ["It’s 68° inside.", "68° now"], "one number, not 68° here and 68.4° there");
});

test("with several thermostats, what is checked pairs a reading with its own target", () => {
  const t = (current_temperature, temperature, hvac_action = "idle") => ({ supported_features: 1, hvac_action, current_temperature, temperature });
  const s = home({ "climate.up": ["Upstairs", "attic", t(64, 68), "heat"], "climate.down": ["Downstairs", "den", t(66, 70, "heating"), "heat"] }).tell();
  assert.deepEqual([row(s, "Inside").text, row(s, "Inside").key], ["66° and warming to 70°", "climate.down"], "not 64° from one and 70° from the other");
  assert.deepEqual([s.look.heat.key, s.look.heat.to], ["climate.down", 70]);
  const calm = home({ "climate.up": ["Upstairs", "attic", t(64, 64), "heat"], "climate.mid": ["Hall", "hall", t(67, 67), "heat"], "climate.down": ["Downstairs", "den", t(70, 70), "heat"] }).tell();
  assert.deepEqual([row(calm, "Inside").text, calm.look.heat.to], ["67°", undefined], "nothing at work: the middle one");
});

test("the button's word for what it is doing", () => {
  const c = (how) => ({ how, entity: `x.${how}` });
  assert.deepEqual(["lock", "close", "off", "pause", "play", "stop", "dock", "shut"].map((h) => doing([c(h)])), ["Locking…", "Closing…", "Turning off…", "Pausing…", "Starting…", "Stopping…", "Sending home…", "Shutting off…"]);
  assert.equal(doing([c("off"), c("off")]), "Turning off…");
  assert.equal(doing([c("lock"), c("off")]), "Putting it right…");
});
