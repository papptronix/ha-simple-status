// A bed that warms or cools whoever lies in it: a word of the sentence while it is on, with its number to step.
import test from "node:test";
import assert from "node:assert/strict";
import { bedStep, did, outcome, touch } from "../src/touch.js";
import { text } from "../src/say.js";
import { clean } from "../src/options.js";
import { at, NOW, tiny } from "./helpers.mjs";

const H = 3600;
const fans = Array.from({ length: 20 }, (_, i) => `${5 * i + 5}%`);
/** A bed with a blower, as Home Assistant hands it: degrees while it heats, air in percent steps while it only blows. */
const bed = (more = {}) => ({ supported_features: 409, hvac_modes: ["off", "heat", "cool", "dry"], fan_modes: fans, fan_mode: "40%", temperature: 88, current_temperature: 72, min_temp: 66, max_temp: 104, target_temp_step: 1, ...more });
const sam = ["Sam", null, { user_id: "u-sam" }, "home", NOW - 6 * H], alex = ["Alex", null, { user_id: "u-alex" }, "home", NOW - 6 * H];
const therm = ["Thermostat", "hall", { supported_features: 385, hvac_action: "idle", current_temperature: 68, temperature: 68 }, "heat"];
const home = (things, more = {}) => { const m = tiny({ areas: { hall: "Hall", bedroom: "Bedroom", spare: "Spare room" }, things: { "person.sam": sam, "person.alex": alex, ...things }, ...more }); return { ...m, hass: { states: m.home.states, config: { unit_system: { temperature: "°F" } } } }; };
const kinds = (m) => Object.fromEntries(m.found.units.filter((u) => u.key.startsWith("climate.")).map((u) => [u.key, u.kind]));
const body = (m, T) => text(m.tell(T).body);
const since = (e, state, ago = 40 * 60) => ({ [e]: [[NOW - 9 * 24 * H, "off"], [NOW - ago, state]] }); // off for days, then on

test("a bed is told from a thermostat by where it comes from, by its name, or by the options", () => {
  const things = {
    "climate.a": ["Sleep system", "bedroom", bed(), "off"],              // by its integration
    "climate.b": ["Spare bed", "spare", bed(), "off"], "climate.c": ["Heizdecke", "spare", bed(), "off"], "climate.d": ["Mattress pad left", "bedroom", bed(), "off"],
    "climate.e": ["Bedroom", "bedroom", bed(), "off"], "climate.f": ["Bed room AC", "bedroom", bed(), "off"], "climate.g": ["Master bed thermostat", "bedroom", bed(), "off"], // rooms
    "climate.h": ["Cocoon", "spare", bed(), "off"],
  };
  const found = (options) => kinds(home(things, { platform: { "climate.a": "bedjet" }, options }));
  assert.deepEqual(found(), { "climate.a": "bed", "climate.b": "bed", "climate.c": "bed", "climate.d": "bed", "climate.e": "climate", "climate.f": "climate", "climate.g": "climate", "climate.h": "climate" });
  assert.equal(found({ beds: ["climate.h"] })["climate.h"], "bed", "one the options name");
  assert.equal(found({ beds: "climate.h" })["climate.a"], "bed", "and those found by themselves stay");
  assert.ok(Object.values(found({ beds: false })).every((k) => k === "climate"), "beds: false: none is one");
  assert.deepEqual([clean({}).beds, clean({ beds: false }).beds, clean({ beds: 7 }).beds], [[], false, []]);
});

test("a bed that is on is said with the number it is set to, yours by “your”; one that is off is not said", () => {
  const things = { "climate.home": therm, "climate.sams_bed": ["Sam's BedJet", "bedroom", bed(), "heat", NOW - 40 * 60], "climate.alexs_bed": ["Alex’s bed", "bedroom", bed({ temperature: 84 }), "off"] };
  assert.equal(body(home(things, { me: "u-sam" })), "Your bed is at 88°. It’s 68° inside.");
  assert.equal(body(home(things, { me: "u-alex" })), "Sam’s bed is at 88°. It’s 68° inside.");
  assert.equal(body(home(things)), "Sam’s bed is at 88°. It’s 68° inside.", "a screen of nobody's (the sensor)");
  const both = { ...things, "climate.alexs_bed": ["Alex’s bed", "bedroom", bed({ temperature: 84 }), "heat", NOW - 20 * 60] };
  assert.equal(body(home(both, { me: "u-alex" })), "Your bed is at 84°, Sam’s at 88°. It’s 68° inside.", "one's own first, the other short");
  assert.equal(body(home({ ...things, "climate.sams_bed": ["Sam's BedJet", "bedroom", bed(), "off"] })), "It’s 68° inside.");
  // The word is the number: touched, it is that bed's.
  const s = home(things, { me: "u-sam" }).tell();
  assert.deepEqual(s.body.filter((p) => p.k), [{ t: "88°", k: "climate.sams_bed", m: false }, { t: "68°", k: "climate.home" }]);
  assert.equal(s.tone, "calm"); assert.equal(text(s.hero), "All is well.");
});

test("a bed is no thermostat of the house: it is never how warm it is inside", () => {
  const m = home({ "climate.sams_bed": ["Sam’s bed", "bedroom", bed({ hvac_action: "heating" }), "heat", NOW - 40 * 60] }, { me: "u-sam" }), s = m.tell();
  assert.equal(text(s.body), "Your bed is at 88°.");
  assert.equal(s.checked.find((r) => r.name === "Inside"), undefined);
  assert.equal(s.look.heat, undefined);
});

test("in a mode that only moves air a bed says what it does, and nobody's bed is “the bed”", () => {
  const one = (state, more) => body(home({ "climate.pad": ["Mattress pad", "bedroom", bed(more), state, NOW - 40 * 60] }));
  assert.equal(one("cool"), "The bed is cooling.");
  assert.equal(one("dry"), "The bed is drying.");
  assert.equal(one("heat"), "The bed is at 88°.");
  assert.equal(one("cool", { fan_modes: ["low", "high"], temperature: 64 }), "The bed is at 64°.", "one that cools to a number says the number");
  assert.equal(one("heat_cool", { temperature: undefined }), "The bed is on.");
  // Two of nobody's by their own names, three or more counted.
  const two = { "climate.a": ["Spare bed", "spare", bed({ temperature: 80 }), "heat", NOW - 600], "climate.b": ["Mattress pad", "bedroom", bed(), "heat", NOW - 900] };
  assert.equal(body(home(two)), "The mattress pad is at 88° and the spare bed is at 80°.");
  const three = home({ ...two, "climate.c": ["Sam’s bed", "bedroom", bed(), "cool", NOW - 300] });
  assert.equal(body(three), "3 beds are on.");
  const t = touch(three.world, three.tell(), "group:bed", NOW, three.hass);
  assert.deepEqual([t.title, t.words.filter((p) => p.k).map((p) => [p.t, p.k]), t.keys], ["Beds", [["spare bed", "climate.a"], ["mattress pad", "climate.b"], ["Sam’s bed", "climate.c"]], []]);
});

test("touched, a bed gives its number to step and a quiet way to switch it off", () => {
  const m = home({ "climate.sams_bed": ["Sam’s BedJet", "bedroom", bed(), "heat", NOW - 40 * 60] }, { me: "u-sam", history: since("climate.sams_bed", "heat") }), s = m.tell();
  const t = touch(m.world, s, "climate.sams_bed", NOW, m.hass);
  assert.deepEqual([t.title, t.text, t.open], ["Your bed", "warming since 10:50", "climate.sams_bed"]);
  assert.deepEqual(t.step, { entity: "climate.sams_bed", value: 88, step: 1, min: 66, max: 104 });
  assert.deepEqual(t.keys, [{ label: "Turn off", calls: [{ how: "off", key: "climate.sams_bed", entity: "climate.sams_bed", ask: false, name: "your bed" }], ask: false, quiet: true, link: true }]);
  assert.equal(outcome(t.keys[0].calls, true), "Your bed off");
  assert.equal(did(t.keys[0].calls[0], m.world, { "climate.sams_bed": { state: "off" } }), true);
  assert.equal(did(t.keys[0].calls[0], m.world, { "climate.sams_bed": { state: "heat" } }), false);
  assert.equal(did(t.keys[0].calls[0], m.world, { "climate.sams_bed": { state: "unavailable" } }), false, "one that stopped answering is not known to be off");
  // Somebody else's, by their name.
  const o = home({ "climate.sams_bed": ["Sam’s BedJet", "bedroom", bed(), "heat", NOW - 40 * 60] }, { me: "u-alex" });
  assert.equal(touch(o.world, o.tell(), "climate.sams_bed", NOW, o.hass).title, "Sam’s bed");
});

test("while a bed only moves air, the minus and plus move the air, by the steps the bed has", () => {
  const one = (state, more) => bedStep({ states: { "climate.a": { state, attributes: bed(more) } } }, "climate.a");
  assert.deepEqual(one("cool"), { entity: "climate.a", value: 40, step: 5, min: 5, max: 100, air: true });
  assert.deepEqual(one("dry", { fan_mode: "100%" }).value, 100);
  assert.equal(one("heat").air, undefined, "heating: its degrees");
  assert.equal(one("heat").value, 88);
  assert.equal(one("cool", { fan_mode: "auto" }), null, "an amount that is no number cannot be stepped");
  assert.equal(one("cool", { supported_features: 401 }), null, "nor one the bed does not let be set");
  assert.equal(one("off"), null); assert.equal(one("unavailable"), null);
  assert.equal(one("cool", { fan_modes: ["low", "high"], temperature: 64 }).value, 64, "a bed that cools to a number: that number");
  const m = home({ "climate.pad": ["Mattress pad", "bedroom", bed(), "cool", NOW - 40 * 60] }, { history: since("climate.pad", "cool") });
  const t = touch(m.world, m.tell(), "climate.pad", NOW, m.hass);
  assert.deepEqual([t.title, t.text, t.step.air, t.step.value], ["Bed", "cooling since 10:50", true, 40]);
});

test("a bed left on is never a loose end, and is not guarded with its room", () => {
  const gone = ["Sam", null, { user_id: "u-sam" }, "not_home", NOW - 5 * H];
  const m = home({ "person.sam": gone, "person.alex": ["Alex", null, {}, "not_home", NOW - 5 * H], "climate.sams_bed": ["Sam’s bed", "bedroom", bed(), "heat", NOW - 9 * H] });
  assert.equal(m.tell().tone, "calm"); assert.equal(m.tell().go, null);
  // A room where nothing is switched (a sleeping baby): the bed is still its sleeper's own.
  const g = home({ "input_boolean.nap": ["Nap", null, {}, "on"], "light.bedroom": ["Bedroom", "bedroom", {}, "on", NOW - 600], "climate.sams_bed": ["Sam’s bed", "bedroom", bed(), "heat", NOW - 40 * 60] }, { me: "u-sam", options: { protect: [{ entity: "input_boolean.nap", areas: ["bedroom"] }] } });
  const s = g.tell(), t = touch(g.world, s, "climate.sams_bed", NOW, g.hass);
  assert.ok(s.guarded.has("bedroom"));
  assert.equal(t.step.value, 88); assert.equal(t.keys.length, 1);
  assert.deepEqual(touch(g.world, s, "lights:bedroom", NOW, g.hass).keys, [], "its lights are");
});

test("the past keeps what a bed was doing, not the number; one that does not answer is not said to be anything", () => {
  const m = home({ "climate.sams_bed": ["Sam’s bed", "bedroom", bed(), "heat", NOW - 40 * 60] }, { me: "u-sam", history: { "climate.sams_bed": [[NOW - 9 * 24 * H, "off"], [NOW - 3 * H, "cool"], [NOW - 2 * H, "off"], [NOW - 40 * 60, "heat"]] } });
  assert.equal(body(m, NOW - 2.5 * H), "Your bed is cooling.");
  assert.equal(body(m, NOW - 30 * 60), "Your bed is warming.", "half an hour ago: what it was set to then is not known");
  assert.equal(body(m, NOW - 1.5 * H), "");
  const silent = home({ "lock.front": ["Front door", "hall", {}, "locked"], "climate.sams_bed": ["Sam’s bed", "bedroom", bed(), "unavailable", NOW - 5 * H] }, { me: "u-sam", history: { "climate.sams_bed": [[NOW - 9 * 24 * H, "off"], [NOW - 6 * H, "heat"], [NOW - 5 * H, "unavailable"]] } });
  assert.equal(body(silent), ""); assert.equal(text(silent.tell().hero), "All is well.");
  assert.equal(touch(silent.world, silent.tell(), "climate.sams_bed", NOW, silent.hass), null);
});

test("whose bed: the one person of the house its name names", () => {
  const label = (name, more = {}) => home({ "climate.x": [name, "bedroom", bed(), "heat", NOW - 600], ...more }, { platform: { "climate.x": "bedjet", "climate.y": "bedjet" } }).found.units.filter((u) => u.kind === "bed").map((u) => [u.label, u.person]);
  assert.deepEqual(label("Sam’s BedJet"), [["Sam’s bed", "person.sam"]]);
  assert.deepEqual(label("Sams side"), [["Sam’s bed", "person.sam"]]);
  assert.deepEqual(label("BedJet Alex"), [["Alex’s bed", "person.alex"]]);
  assert.deepEqual(label("Samantha’s bed"), [["the bed", null]], "whole words only");
  assert.deepEqual(label("Sam and Alex"), [["the bed", null]], "two names: nobody's in particular");
  assert.deepEqual(label("Sam’s BedJet", { "climate.y": ["Sam’s foot warmer", "bedroom", bed(), "off"] }), [["Sam’s bedjet", "person.sam"], ["Sam’s foot warmer", "person.sam"]], "two of one person's keep their own names");
});

test("the made-up home in bed: one bed on, the other side off", async () => {
  const m = await at("N"), s = m.tell();
  assert.equal(text(s.hero), "All is well.");
  assert.match(text(s.body), /^Your bed is at 88°\. /);
  assert.ok(!/Alex/.test(text(s.body)));
});
