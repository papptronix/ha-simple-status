// Homes set up in other ways: groups, hidden bulbs, twins, a first week, things that only sound like a door or a leak.
import test from "node:test";
import assert from "node:assert/strict";
import { clean, inRooms } from "../src/options.js";
import { text } from "../src/say.js";
import { daily, DAY, NOW, tiny } from "./helpers.mjs";

const H = 3600, LONG = NOW - 30 * DAY, AREAS = { hall: "Hall", kitchen: "Kitchen", den: "Den", garage: "Garage", bath: "Bath", nursery: "Nursery" };
const home = (things, more = {}) => tiny({ areas: AREAS, things: { "person.sam": ["Sam", null, {}, more.out ? "not_home" : "home", NOW - 3 * H], ...things }, ...more });
const row = (s, name) => s.checked.find((r) => r.name === name);

test("the home's own groups of locks, leak sensors and players are not one more of them", () => {
  const leak = (state) => ({ "binary_sensor.sink": ["Kitchen sink leak", "kitchen", { device_class: "moisture" }, state, NOW - 60], "binary_sensor.bath": ["Bath leak", "bath", { device_class: "moisture" }, "off"], "binary_sensor.all": ["Water leaks", null, { device_class: "moisture", entity_id: ["binary_sensor.sink", "binary_sensor.bath"] }, state, NOW - 60] });
  assert.equal(home(leak("on")).said(), "Water at the kitchen sink.");
  assert.equal(row(home(leak("off")).tell(), "Safe").text, "2 leak sensors dry");
  const s = home({ "lock.a": ["Front door", "hall", {}, "unlocked", NOW - 5 * H], "lock.b": ["Back door", "kitchen", {}, "locked"], "lock.all": ["All locks", null, { entity_id: ["lock.a", "lock.b"] }, "unlocked", NOW - 5 * H] }, { out: true }).tell();
  assert.equal(text(s.hero), "The front door is still unlocked, and nobody’s home.");
  assert.deepEqual(s.go.calls.map((c) => c.entity), ["lock.a"]);
});

test("a light group whose bulbs are hidden stands for them; one that spans rooms does not", () => {
  const make = (rooms) => {
    const things = { "light.g": ["Reading corner", null, { entity_id: ["light.x", "light.y"] }, "on", NOW - 5 * H], "light.x": ["X", rooms[0], {}, "on", NOW - 5 * H], "light.y": ["Y", rooms[1], {}, "on", NOW - 5 * H] };
    return things;
  };
  const hide = (things, options = {}) => { // (what "Hide members" does)
    const m = home(things, { out: true, options }), ents = m.home.entities; ents["light.x"].hidden = ents["light.y"].hidden = true; return m;
  };
  return import("../src/world.js").then(({ units }) => {
    const one = hide(make(["den", "den"])), found = units(one.home, one.opts), two = hide(make(["den", "nursery"]));
    assert.deepEqual(found.units.filter((u) => u.kind === "lights").map((u) => [u.key, u.ents]), [["lights:den", ["light.g"]]]);
    assert.deepEqual(units(two.home, two.opts).units.filter((u) => u.kind.startsWith("light")), [], "it would switch the nursery too");
  });
});

test("one door known twice is one door, open when either says so, and moved by the one that can", () => {
  const twice = home({ "cover.g": ["Garage door", "garage", { device_class: "garage", supported_features: 3 }, "open", NOW - 2 * H], "binary_sensor.g": ["Garage door", "garage", { device_class: "garage_door" }, "on", NOW - 2 * H] }, { out: true }).tell();
  assert.equal(text(twice.hero), "The garage door is still open, and nobody’s home."); assert.equal(twice.go.count, 1);
  const s = home({ "binary_sensor.side": ["Side door lock", "garage", { device_class: "lock" }, "on", NOW - 2 * H], "lock.side": ["Side door", "garage", {}, "unlocked", NOW - 2 * H] }, { out: true, options: { locks: { "binary_sensor.side": "lock.side" } } }).tell();
  assert.equal(text(s.hero), "The side door is still unlocked, and nobody’s home."); assert.deepEqual(s.go.calls.map((c) => c.entity), ["lock.side"]);
});

test("the first week: an empty house is worth a word, a habit is not claimed", () => {
  const things = { "media_player.tv": ["TV", "den", { device_class: "tv", supported_features: 256 }, "on", NOW - 5 * H], "light.k": ["Lamp", "kitchen", {}, "on", NOW - 5 * H] }, history = { "media_player.tv": [[NOW - 2 * DAY, "off"]], "light.k": [[NOW - 2 * DAY, "off"]] };
  assert.equal(home(things, { out: true, days: 2, history }).said(), "The kitchen lights are still on, and the TV is still on in the den, and nobody’s home.");
  const s = home(things, { days: 2, history }).tell();
  assert.equal(text(s.hero), "All is well."); assert.doesNotMatch(s.usual, /as usual/);
  const short = []; for (let i = 0; i < 6; i++) short.push([NOW - 30 * H + i * 1800, "on"], [NOW - 30 * H + i * 1800 + 240, "off"]);
  assert.equal(home({ "light.h": ["Lamp", "hall", {}, "on", NOW - 2400] }, { days: 2, history: { "light.h": [[NOW - 2 * DAY, "off"], ...short] } }).said(), "All is well.", "six short stretches in a day are no habit");
});

test("a new lamp in a known home goes with the other lights; alone in an empty house it was left on", () => {
  const DAYS3 = NOW - 3 * DAY, every = (to) => daily(NOW, 16, to, "on", "off"), person = [[LONG, "home"], [NOW - 3 * H, "not_home"]];
  const house = (to, more = {}) => home({ "light.den": ["Den light", "den", {}, to > 23.5 ? "on" : "off"], "light.reading": ["Reading lamp", null, {}, "on"], "light.shelf": ["Shelf light", null, {}, "on"], "light.corner": ["Corner lamp", null, {}, "on"], ...more.things },
    { out: true, history: { "person.sam": person, "light.den": every(to), ...Object.fromEntries(["reading", "shelf", "corner"].map((k) => [`light.${k}`, [[DAYS3, "off"], ...every(24).filter(([t]) => t > DAYS3)]])), ...more.history } });
  const lit = house(24); // the den's light is on as on every evening, and the three new ones came on with it
  assert.equal(lit.said(), "All is well."); assert.equal(lit.tell().lit.length, 4, "they count as lit like the rest");
  assert.equal(lit.said(NOW - DAY), "All is well.", "nor of a moment gone by");
  assert.equal(house(20).said(), "Lights are still on in 3 places, and nobody’s home.", "the den is dark since 8 PM: these were left on, and they are all there is");
  const rare = { things: { "light.attic": ["Attic light", "nursery", {}, "on"] }, history: { "light.attic": [[LONG, "off"], [NOW - 5 * H, "on"]] } };
  assert.equal(house(24, rare).said(), "The nursery lights are still on, and nobody’s home.", "what is known and unusual is told as ever, and alone");
});

test("'as usual' only of what is usual", () => {
  const s = home({ "media_player.tv": ["TV", "den", { device_class: "tv", supported_features: 256 }, "on", NOW - H] }, { history: { "media_player.tv": [[LONG, "off"]] } }).tell();
  assert.equal(s.usual, "The TV on in the den."); assert.equal(row(s, "In order").text, "nothing that needs you");
});

test("what only sounds like it: rain, a plant's soil, Spotify in the car, a person nobody tracks", () => {
  const wet = (name) => home({ "binary_sensor.w": [name, "garage", { device_class: "moisture" }, "on", NOW - 60] }).tell().tone;
  assert.deepEqual(["Rain sensor", "Ficus soil moisture", "Regensensor", "Plant room leak sensor", "Boiler leak"].map(wet), ["calm", "calm", "calm", "alarm", "alarm"]);
  const m = home({ "person.wall": ["Wall tablet", null, { device_trackers: [] }, "unknown"], "lock.a": ["Front door", "hall", {}, "unlocked", NOW - 5 * H] }, { out: true });
  assert.equal(m.said(), "The front door is still unlocked, and nobody’s home.");
  const play = home({ "media_player.phone": ["Sam’s music", null, { supported_features: 1 }, "playing", NOW - 2 * H] }, { out: true, history: { "media_player.phone": [[LONG, "idle"]] } }).tell();
  assert.equal(text(play.hero), "All is well."); assert.equal(play.go, null);
});

test("a garage door whose cover does not say what it is; half a degree; the middle thermostat", () => {
  assert.equal(home({ "cover.g": ["Garage door", "garage", { supported_features: 3 }, "open", NOW - 2 * H] }, { out: true }).said(), "The garage door is still open, and nobody’s home.");
  assert.equal(home({ "lock.a": ["Front door", "hall", {}, "locked"], "cover.b": ["Patio door blind", "kitchen", { supported_features: 3 }, "open", NOW - 2 * H] }, { out: true }).said(), "All is well.");
  const t = (current_temperature, temperature, hvac_action = "idle") => [{ hvac_action, current_temperature, temperature }, "heat"], c = (n, a, x) => [n, a, ...x];
  const s = home({ "climate.a": c("Bath", "bath", t(7, 7)), "climate.b": c("Den", "den", t(19.4, 20.5, "heating")), "climate.c": c("Hall", "hall", t(21, 21)) }).tell();
  assert.equal(row(s, "Inside").text, "19° and warming to 20.5°");
});

test("a lock off on purpose is not ticked; a home where nothing answers is not well", () => {
  const s = home({ "lock.shed": ["Shed door", null, {}, "unavailable", NOW - 5 * DAY] }, { options: { may_be_offline: "off_label" }, labels: { "lock.shed": ["off_label"] } }).tell();
  assert.equal(row(s, "Secure"), undefined);
  assert.equal(tiny({ areas: {}, things: {} }).said(), "Nothing to watch here yet.");
});

test("rooms in the options by name or id, one alone without a list; a bare height is pixels", () => {
  const o = clean({ protect: [{ entity: "input_boolean.baby", areas: "Nursery" }], motion: { Kitchen: "binary_sensor.m" }, height: 600 }), { opts, missing } = inRooms(o, { nursery: { area_id: "nursery", name: "Nursery" }, kitchen: { area_id: "kitchen", name: "Kitchen" } });
  assert.deepEqual([opts.protect[0].areas, opts.motion, missing, o.height, clean({ height: "600" }).height, clean({ height: "80vh" }).height], [["nursery"], { kitchen: ["binary_sensor.m"] }, [], "600px", "600px", "80vh"]);
  assert.deepEqual(inRooms(clean({ protect: [{ entity: "x.y", areas: ["Nurserry"] }] }), {}).missing, ["Nurserry"]);
});
