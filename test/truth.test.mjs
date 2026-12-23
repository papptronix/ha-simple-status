// The card never says more than the sensors know, and never cries wolf over an ordinary evening.
import test from "node:test";
import assert from "node:assert/strict";
import { daily, DAY, NOW, tiny } from "./helpers.mjs";
import { text } from "../src/say.js";

const H = 3600, LONG = NOW - 30 * DAY;
const AREAS = { hall: "Hall", kitchen: "Kitchen", living_room: "Living Room", garage: "Garage", den: "Den" };
const base = (more = {}) => ({
  "person.sam": ["Sam", null, {}, "home"],
  "lock.front_door": ["Front door", "hall", {}, "locked"],
  "binary_sensor.sink_leak": ["Kitchen sink leak sensor", "kitchen", { device_class: "moisture" }, "off"],
  ...more,
});
const row = (s, name) => s.checked.find((r) => r.name === name);

test("a watched lock that stopped answering: all SEEMS well, and the proof says which one", () => {
  const m = tiny({ areas: AREAS, things: base({ "lock.front_door": ["Front door", "hall", {}, "unavailable", NOW - 2 * H] }), history: { "lock.front_door": [[LONG, "locked"]] } });
  const s = m.tell();
  assert.equal(text(s.hero), "All seems well.");
  assert.equal(s.blind, true);
  assert.deepEqual([row(s, "Seen").ok, row(s, "Seen").text], [false, "1 of 2 door and safety sensors connected"]);
  assert.equal(row(s, "Secure").text, "front door not answering");
  assert.match(text(s.body), /The front door has not answered since 9:30 PM\./);
  assert.deepEqual(s.proof, ["Dry"], "no LOCKED in the proof when a lock cannot be told");
});

test("a short silence is no news, but it is not called locked either: all SEEMS well", () => {
  const m = tiny({ areas: AREAS, things: base({ "lock.front_door": ["Front door", "hall", {}, "unavailable", NOW - 600] }), history: { "lock.front_door": [[LONG, "locked"]] } });
  const s = m.tell();
  assert.equal(text(s.hero), "All seems well."); assert.deepEqual(s.proof, ["Dry"]); assert.equal(row(s, "Seen").text, "1 of 2 door and safety sensors connected");
  const blink = tiny({ areas: AREAS, things: base({ "lock.front_door": ["Front door", "hall", {}, "unavailable", NOW - 60] }), history: { "lock.front_door": [[LONG, "locked"]] } });
  assert.equal(blink.said(), "All is well.", "a restart of Home Assistant is not");
  m.world.tick(NOW + 1500);
  assert.equal(text(m.tell(NOW + 1500).hero), "All seems well.");
});

test("a thing labelled as offline on purpose is never news, and is not counted as connected either", () => {
  const m = tiny({ areas: AREAS, options: { may_be_offline: ["sometimes_offline"] }, labels: { "lock.shed": ["sometimes_offline"] },
    things: base({ "lock.shed": ["Shed door", null, {}, "unavailable", NOW - 5 * DAY] }), history: { "lock.shed": [[LONG, "locked"]] } });
  const s = m.tell();
  assert.equal(text(s.hero), "All is well.");
  assert.equal(row(s, "Seen").text, "both door and safety sensors connected");
  assert.doesNotMatch(text(s.body), /shed/i);
});

test("a wet leak sensor is danger whatever else is true, and two of them are counted", () => {
  const m = tiny({ areas: AREAS, things: base({ "binary_sensor.sink_leak": ["Kitchen sink leak sensor", "kitchen", { device_class: "moisture" }, "on", NOW - 90], "binary_sensor.bath_leak": ["Bathroom leak sensor", null, { device_class: "moisture" }, "on", NOW - 30] }) });
  const s = m.tell();
  assert.equal(s.tone, "alarm");
  assert.equal(text(s.hero), "Water at the kitchen sink, and 1 more.");
  assert.equal(s.go, null, "no valve named: nothing the house can shut");
  assert.equal(row(s, "Safe").ok, false);
});

test("a door someone is walking through is not a loose end, and not a failed check", () => {
  const m = tiny({ areas: AREAS, things: base({ "binary_sensor.front_contact": ["Front door", "hall", { device_class: "door" }, "on", NOW - 120] }), history: { "binary_sensor.front_contact": [[LONG, "off"]] } });
  const s = m.tell();
  assert.equal(text(s.hero), "All is well.");
  assert.equal(row(s, "Secure").ok, true);
  assert.match(row(s, "Secure").text, /front door open/);
  assert.equal(s.proof.includes("Closed"), false, "CLOSED is not claimed while a door is open");
});

test("nobody home and a door unlocked: a loose end after five minutes, not in the minute of leaving", () => {
  const things = (min) => base({ "person.sam": ["Sam", null, {}, "not_home", NOW - 2 * H], "lock.front_door": ["Front door", "hall", {}, "unlocked", NOW - min * 60] });
  const hist = { "lock.front_door": [[LONG, "locked"]], "person.sam": [[LONG, "home"]] };
  const late = tiny({ areas: AREAS, things: things(6), history: hist }).tell();
  assert.equal(text(late.hero), "The front door is unlocked, and nobody’s home.");
  assert.equal(late.loose[0].why, "away");
  assert.equal(late.loose[0].reason, "Unlocked for 6 min; nobody is home.");
  const early = tiny({ areas: AREAS, things: things(2), history: hist }).tell();
  assert.equal(early.loose.length, 0);
  assert.equal(early.proof.includes("Locked"), false);
});

test("at night an unlocked door is a loose end whatever the habit, and says how the other nights were", () => {
  const now = NOW + 3.5 * H; // 3:00 AM
  const m = tiny({ now, areas: AREAS, things: base({ "lock.front_door": ["Front door", "hall", { supported_features: 0 }, "unlocked", now - 600] }), history: { "lock.front_door": [[now - 30 * DAY, "locked"]] } });
  const s = m.tell();
  assert.equal(text(s.hero), "The front door is unlocked.");
  assert.equal(s.loose[0].why, "night");
  assert.equal(s.why, "Unlocked for 10 min; at this hour it was locked on 10 of the last 10 nights.");
  assert.deepEqual(s.go.calls.map((c) => [c.how, c.entity, c.ask]), [["lock", "lock.front_door", true]]);
  assert.equal(s.go.label, "Lock the front door");
});

test("a lock the house cannot turn is said, but gets no button", () => {
  const now = NOW + 3.5 * H;
  const things = base({ "binary_sensor.front_lock": ["Front door lock", "hall", { device_class: "lock" }, "on", now - 600] }); delete things["lock.front_door"];
  const m = tiny({ now, areas: AREAS, things });
  const s = m.tell();
  assert.equal(text(s.hero), "The front door is unlocked.");
  assert.equal(s.go, null);
  assert.equal(s.does, "This one needs a hand: the house cannot do it.");
});

test("lights in a room someone is using are no loose end; once the room is empty they are", () => {
  const lights = { "light.garage": ["Garage", "garage", {}, "on", NOW - 40 * 60], "binary_sensor.garage_motion": ["Garage motion", "garage", { device_class: "motion" }, "off", NOW - 5 * 60] };
  const used = tiny({ areas: AREAS, things: base(lights), history: { "light.garage": [[LONG, "off"]], "binary_sensor.garage_motion": [[LONG, "off"], [NOW - 6 * 60, "on"]] } });
  assert.equal(used.said(), "All is well.");
  const empty = tiny({ areas: AREAS, things: base({ ...lights, "binary_sensor.garage_motion": ["Garage motion", "garage", { device_class: "motion" }, "off", NOW - 35 * 60] }), history: { "light.garage": [[LONG, "off"]], "binary_sensor.garage_motion": [[LONG, "off"], [NOW - 36 * 60, "on"]] } });
  const s = empty.tell();
  assert.equal(text(s.hero), "The garage lights are still on.");
  assert.equal(s.why, "On for 40 min; at this hour they were off on 10 of the last 10 nights.");
  assert.deepEqual(s.go.calls.map((c) => [c.how, c.key]), [["off", "lights:garage"]]);
});

test("lights that are on every evening are simply the evening", () => {
  const m = tiny({ areas: AREAS, things: base({ "light.living": ["Living room", "living_room", {}, "on", NOW - 5.5 * H] }), history: { "light.living": [[LONG, "off"], ...daily(NOW, 18, 23.75, "on", "off")] } });
  const s = m.tell();
  assert.equal(text(s.hero), "All is well.");
  assert.equal(s.usual, "1 room lit: as usual at this hour.");
});

test("a room a sleeping baby is in: its lights may be said, but the house offers no switch for them", () => {
  const things = base({ "light.nursery": ["Nursery", "den", {}, "on", NOW - 3 * H], "input_boolean.baby": ["Baby mode", null, {}, "on"] });
  const m = tiny({ areas: AREAS, options: { protect: [{ entity: "input_boolean.baby", areas: ["den"] }] }, things, history: { "light.nursery": [[LONG, "off"]] } });
  const s = m.tell();
  assert.equal(text(s.hero), "The den lights are still on.");
  assert.equal(s.loose[0].fix, null);
  assert.equal(s.go, null);
});

test("with only three days of history the home's habits do not speak yet, and the proof says so", () => {
  const now = NOW - 3.5 * H; // 8:00 PM
  const m = tiny({ now, days: 3, areas: AREAS, things: base({ "lock.front_door": ["Front door", "hall", {}, "unlocked", now - 2 * H] }), history: { "lock.front_door": [[now - 3 * DAY, "locked"]] } });
  const s = m.tell();
  assert.equal(s.tone, "calm");
  assert.equal(text(s.body), "Sam is home. The front door is unlocked.");
  assert.match(row(s, "In order").text, /still being learned \(3 of 7 days\)/);
  assert.equal(s.proof.includes("Locked"), false);
});

test("an open door is not also called unlocked", () => {
  const things = base({ "person.sam": ["Sam", null, {}, "not_home", NOW - 2 * H], "lock.front_door": ["Front door", "hall", {}, "unlocked", NOW - 20 * 60], "binary_sensor.front_contact": ["Front door", "hall", { device_class: "door" }, "on", NOW - 20 * 60] });
  const s = tiny({ areas: AREAS, things }).tell();
  assert.equal(text(s.hero), "The front door is open, and nobody’s home.");
});

test("names as people say them: the room is dropped only while the name stays the only one", () => {
  const lock = (name, area) => [name, area, { device_class: "lock" }, "off"];
  const m = tiny({ areas: AREAS, things: {
    "binary_sensor.a": lock("Hall Main Door Lock Door", "hall"), "binary_sensor.b": lock("Kitchen Patio Door Lock Door", "kitchen"),
    "binary_sensor.c": lock("Hall Cellar Door Lock Door", "hall"), "binary_sensor.d": lock("Garage Cellar Door Lock Door", "garage"),
    "binary_sensor.e": ["Garage Garage Door Door", "garage", { device_class: "garage_door" }, "off"], "binary_sensor.f": ["Garage Garage Cellar Door Door", "garage", { device_class: "door" }, "off"],
    "binary_sensor.g": ["Kitchen sink leak sensor", "kitchen", { device_class: "moisture" }, "off"], "binary_sensor.h": ["Laundry Leak Sensor 2 Water leak", null, { device_class: "moisture" }, "off"],
    "light.x": ["Desk lamp", null, {}, "off"], "light.y": ["Porch", null, {}, "off"],
  } });
  const label = Object.fromEntries(m.world.units.map((u) => [u.key, u.label]));
  assert.equal(label["binary_sensor.a"], "the main door");
  assert.equal(label["binary_sensor.b"], "the patio door");
  assert.equal(label["binary_sensor.c"], "the hall cellar door");
  assert.equal(label["binary_sensor.d"], "the garage cellar door");
  assert.equal(label["binary_sensor.e"], "the garage door");
  assert.equal(label["binary_sensor.f"], "the garage cellar door");
  assert.equal(label["binary_sensor.g"], "the kitchen sink");
  assert.equal(label["binary_sensor.h"], "the laundry");
  assert.equal(label["light.x"], "the desk lamp");
  assert.equal(label["light.y"], "the porch light");
  assert.equal(m.tell().checked[0].text, "4 doors locked · 2 doors closed");
});

test("the box that plays on a TV is that TV, and the TV's own sound is not music", () => {
  const m = tiny({ areas: AREAS, things: base({
    "media_player.tv": ["Den TV", "den", { device_class: "tv", supported_features: 256 }, "on", NOW - H],
    "media_player.box": ["Den Roku", "den", { device_class: "receiver" }, "playing", NOW - H],
    "media_player.bar": ["Den", "den", { device_class: "speaker", supported_features: 1 }, "playing", NOW - H],
    "media_player.kitchen": ["Kitchen", "kitchen", { device_class: "speaker", supported_features: 1 }, "playing", NOW - H],
  }) });
  // T12: the box is kept, and is not said while the TV is on
  assert.equal(m.world.byKey.get("media_player.box").kind, "speaker");
  assert.equal(text(m.tell().body), "Sam is home. The TV is on in the den, and music is playing in the kitchen.");
});

test("a silenced danger is never well: it stays on the screen as a note until the sensor is clear", () => {
  const things = base({ "binary_sensor.sink_leak": ["Kitchen sink leak sensor", "kitchen", { device_class: "moisture" }, "on", NOW - 300] });
  const m = tiny({ areas: AREAS, things, history: { "binary_sensor.sink_leak": [[LONG, "off"]] } });
  const hush = { hush: { "binary_sensor.sink_leak": { at: NOW - 60, until: NOW + 540 } } };
  const s = m.tell(NOW, hush);
  assert.equal(s.tone, "note");
  assert.equal(text(s.hero), "Water at the kitchen sink, silenced.");
  assert.equal(s.why, "Silenced until 11:39 PM. The sensor still reports it.");
  assert.equal(s.proof.length, 0);
  assert.equal(m.tell(NOW, { hush: { "binary_sensor.sink_leak": { at: NOW - 900, until: 0 } } }).tone, "alarm", "a silence said before this leak began does not cover it");
});
