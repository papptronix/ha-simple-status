// What the card cannot know, it does not say: a stretch it did not see from end to end, sensors that all fell silent at
// once, a Home Assistant that is still starting, a history that has not been read.
import test from "node:test";
import assert from "node:assert/strict";
import { DAY, NOW, tiny } from "./helpers.mjs";
import { makeHome, OPTIONS } from "../demo/home.js";
import { keepUp, load, look, present, shape, watched } from "../src/data.js";
import { clean } from "../src/options.js";
import { say, text } from "../src/say.js";

const H = 3600, MIN = 60, LONG = NOW - 30 * DAY; // NOW: Tuesday 11:30 PM
const AREAS = { hall: "Hall", kitchen: "Kitchen", garage: "Garage" };
const row = (s, name) => s.checked.find((r) => r.name === name);
const iso = (t) => new Date(t * 1000).toISOString();
/** A lock, a back door, a leak sensor and a smoke alarm, all in order, and Sam at home. */
const four = (more = {}) => ({
  "person.sam": ["Sam", null, {}, "home"],
  "lock.front": ["Front door", "hall", {}, "locked"], "binary_sensor.back": ["Back door", "kitchen", { device_class: "door" }, "off"],
  "binary_sensor.leak": ["Sink leak", "kitchen", { device_class: "moisture" }, "off"], "binary_sensor.smoke": ["Hall smoke", "hall", { device_class: "smoke" }, "off"],
  ...more,
});
const WATCHED = ["lock.front", "binary_sensor.back", "binary_sensor.leak", "binary_sensor.smoke"];

// ---- A stretch that was not seen from end to end ------------------------------------------------------------------

/** The garage lights on since 10:30 AM, as this screen saw them at `now`. */
const garage = (now = NOW) => tiny({ now, areas: AREAS, things: { "person.sam": ["Sam", null, {}, "home"], "light.garage": ["Garage", "garage", {}, "on", NOW - 13 * H] }, history: { "light.garage": [[LONG, "off"], [NOW - 13 * H, "on"]] } });

test("the same state with a later stamp: it went and came back unseen, and is no 13-hour stretch", () => {
  const m = garage(NOW - 3 * H), u = m.world.byKey.get("lights:garage"); // the screen last looked at 8:30 PM
  assert.deepEqual([text(m.tell(NOW - 3 * H).hero), m.tell(NOW - 3 * H).why], ["The garage lights are still on.", "For 10 h."]);
  // It slept. Meanwhile the lights went off and, two minutes ago, on again: all it is handed is "on", changed two minutes ago.
  assert.equal(m.world.push("light.garage", "on", NOW - 2 * MIN, NOW, true), true);
  m.world.tick(NOW);
  assert.deepEqual(m.world.active(u, NOW), { on: true, since: NOW - 2 * MIN, open: false, atLeast: false });
  assert.equal(text(m.tell(NOW).hero), "All is well.", "two minutes of light are no loose end");
  assert.equal(m.world.active(u, NOW - 5 * MIN).on, null, "what it was while nobody looked is not known");
  assert.equal(m.world.active(u, NOW - 4 * H).on, true, "and what it was before is");
  assert.deepEqual(m.world.overlap(u, NOW - H, NOW), { known: 2 * MIN, on: 2 * MIN });
  // Handed the same once more (an attribute changed, or every state came anew after a reconnect): nothing new.
  assert.equal(m.world.push("light.garage", "on", NOW - 2 * MIN, NOW + 5, true), false);
  assert.equal(m.world.active(u, NOW).since, NOW - 2 * MIN);
});

test("a thing that says the same again and again while this screen listens is one stretch", () => {
  // A sensor that reports on a schedule gets a new stamp from Home Assistant with every report. Heard one after the other, that is no going and coming back.
  const m = garage(), u = m.world.byKey.get("lights:garage");
  for (const ago of [90, 60, 30]) assert.equal(m.world.push("light.garage", "on", NOW - ago, NOW - ago), false);
  assert.equal(m.world.active(u, NOW).since, NOW - 13 * H);
  assert.deepEqual([text(m.tell().hero), m.tell().why], ["The garage lights are still on.", "For 13 h."]);
  // Nor is the report that the recorder has not written down yet, when the home is read.
  const lag = tiny({ areas: AREAS, things: { "person.sam": ["Sam", null, {}, "home"], "light.garage": ["Garage", "garage", {}, "on", NOW - 3] }, history: { "light.garage": [[LONG, "off"], [NOW - 13 * H, "on"]] } });
  assert.equal(lag.world.active(lag.world.byKey.get("lights:garage"), NOW).since, NOW - 13 * H);
  // After a sleep its last report is all that is known for sure, until the history has been read.
  assert.equal(m.world.push("light.garage", "on", NOW + 3 * H - 20, NOW + 3 * H, true), true);
  m.world.tick(NOW + 3 * H);
  assert.equal(m.world.active(u, NOW + 3 * H).since, NOW + 3 * H - 20);
});

test("the same state with the same stamp is the same stretch, also when Home Assistant's clock runs ahead of this screen's", () => {
  const m = garage(), u = m.world.byKey.get("lights:garage");
  assert.equal(m.world.push("light.garage", "on", NOW - 13 * H, NOW), false);
  assert.equal(m.world.active(u, NOW).since, NOW - 13 * H);
  // A change stamped 20 s after it arrived (the home's clock is ahead) is taken as the arrival; handed again with that same stamp, it is no new change.
  assert.equal(m.world.push("light.garage", "off", NOW + 20, NOW), true);
  assert.equal(m.world.push("light.garage", "off", NOW + 20, NOW + 30), false);
  assert.deepEqual(m.world.line(u).map((r) => r[1]), [false, true, false]);
  // A state without a stamp of its own says nothing about when.
  assert.equal(m.world.push("light.garage", "off", NaN, NOW + 40), false);
});

test("a door unlocked again while the screen slept is unlocked since then, and a silence in between is not bridged over", () => {
  const m = tiny({ areas: AREAS, things: four({ "lock.front": ["Front door", "hall", { supported_features: 0 }, "unlocked", NOW - 9 * H] }), history: { "lock.front": [[LONG, "locked"], [NOW - 9 * H, "unlocked"]] } });
  const u = m.world.byKey.get("lock.front");
  m.world.push("lock.front", "unlocked", NOW - 10 * MIN, NOW, true);
  assert.deepEqual(m.world.active(u, NOW), { on: true, since: NOW - 10 * MIN, open: false, atLeast: false }, "not “for more than 9 h”: it was locked in between");
});

test("a motion sensor that went on and off unseen has seen someone: the lights there are in use", () => {
  const m = tiny({ areas: AREAS, things: { "person.sam": ["Sam", null, {}, "home"], "light.garage": ["Garage", "garage", {}, "on", NOW - 40 * MIN], "binary_sensor.garage_motion": ["Garage motion", "garage", { device_class: "motion" }, "off", NOW - 6 * H] },
    history: { "light.garage": [[LONG, "off"], [NOW - 40 * MIN, "on"]], "binary_sensor.garage_motion": [[LONG, "off"], [NOW - 6 * H - 60, "on"], [NOW - 6 * H, "off"]] } });
  assert.equal(text(m.tell().hero), "The garage lights are still on.");
  m.world.push("binary_sensor.garage_motion", "off", NOW - 5 * MIN, NOW, true); // after a sleep "off" again, changed five minutes ago: it was on just before
  assert.equal(m.world.sinceSeen("garage", NOW), 5 * MIN);
  assert.equal(text(m.tell().hero), "All is well.");
});

test("keeping up after a sleep: a state handed with a later stamp and the same word is a new stretch; one without a stamp is not, nor is any while it listens", () => {
  const m = garage(), u = m.world.byKey.get("lights:garage"), ids = watched(m.found, m.opts);
  const next = (changed) => ({ ...m.states, "light.garage": { ...m.states["light.garage"], ...(changed === null ? { last_changed: undefined } : { last_changed: iso(changed) }) } });
  const real = Date.now; Date.now = () => NOW * 1000;
  try {
    assert.equal(keepUp(m.world, { states: next(null) }, m.states, ids, true), false);
    assert.equal(keepUp(m.world, { states: next(NOW - 4 * MIN) }, m.states, ids), false, "listening: the same again");
    assert.equal(m.world.active(u, NOW).since, NOW - 13 * H);
    assert.equal(keepUp(m.world, { states: next(NOW - 2 * MIN) }, m.states, ids, true), true);
    assert.equal(m.world.active(u, NOW).since, NOW - 2 * MIN);
  } finally { Date.now = real; }
});

// ---- Silence is counted from when a thing first stopped answering ---------------------------------------------------

test("“unavailable”, then “unknown”: the same silence, and “All seems well.” does not flip back", () => {
  const m = tiny({ areas: AREAS, things: four() }), w = m.world;
  w.push("lock.front", "unavailable", NOW, NOW);
  w.tick(NOW + 25 * MIN);
  assert.equal(m.said(NOW + 25 * MIN), "All seems well.");
  w.push("lock.front", "unknown", NOW + 25 * MIN, NOW + 25 * MIN); // as a Z-Wave or MQTT lock does after a restart
  for (const sec of [10, 60, 110, 130, 600]) {
    const T = NOW + 25 * MIN + sec; w.tick(T);
    const s = m.tell(T);
    assert.equal(text(s.hero), "All seems well.", `${sec} s after it said “unknown”`);
    assert.equal(s.proof.includes("Locked"), false);
    assert.equal(row(s, "Secure").text, "front door not answering · back door closed");
  }
  assert.equal(w.silence(w.byKey.get("lock.front"), NOW + 25 * MIN + 600), 25 * MIN + 600, "counted from the first of the two");
  // One that was unlocked: "when it stopped answering" is when it first did.
  const open = tiny({ areas: AREAS, things: four({ "person.sam": ["Sam", null, {}, "not_home", NOW - 5 * H], "lock.front": ["Front door", "hall", {}, "unlocked", NOW - 6 * H] }), history: { "lock.front": [[LONG, "locked"], [NOW - 6 * H, "unlocked"]], "person.sam": [[LONG, "home"]] } });
  open.world.push("lock.front", "unavailable", NOW - 40 * MIN, NOW - 40 * MIN); open.world.push("lock.front", "unknown", NOW - 60, NOW - 60);
  assert.equal(open.said(), "The front door was unlocked when it stopped answering at 10:50 PM, and nobody’s home.");
});

// ---- Every watched sensor silent at once ---------------------------------------------------------------------------

test("every watched sensor silent at once: “All seems well.” at once, and nothing is called locked, closed or dry", () => {
  const m = tiny({ areas: AREAS, things: four() }), w = m.world;
  assert.deepEqual([m.said(), m.tell().proof], ["All is well.", ["Locked", "Closed", "Dry", "No smoke"]]);
  for (const e of WATCHED) w.push(e, "unavailable", NOW, NOW);
  for (const sec of [1, 30, 110, 130, 20 * MIN]) {
    w.tick(NOW + sec);
    const s = m.tell(NOW + sec);
    assert.equal(text(s.hero), "All seems well.", `${sec} s after they fell silent`);
    assert.deepEqual(s.proof, []);
    assert.equal(s.blind, true);
    assert.equal(row(s, "Seen").text, "0 of 4 door and safety sensors connected");
  }
  w.tick(NOW + 40 * MIN);
  assert.equal(m.said(NOW + 40 * MIN), "Nothing here answers.", "after half an hour, as ever");
  // One of them answers again: the others keep the two minutes of a restart.
  const n = tiny({ areas: AREAS, things: four() });
  for (const e of WATCHED) n.world.push(e, "unavailable", NOW, NOW);
  n.world.push("binary_sensor.smoke", "off", NOW + 20, NOW + 20); n.world.tick(NOW + 30);
  assert.deepEqual([n.said(NOW + 30), n.tell(NOW + 30).proof], ["All is well.", ["Locked", "Closed", "Dry", "No smoke"]]);
});

test("one lock that blinks keeps its two minutes, and so does a home with one watched thing", () => {
  const m = tiny({ areas: AREAS, things: four() });
  m.world.push("lock.front", "unavailable", NOW, NOW);
  m.world.tick(NOW + 30); assert.equal(m.said(NOW + 30), "All is well.");
  m.world.tick(NOW + 130); assert.equal(m.said(NOW + 130), "All seems well.");
  const one = tiny({ things: { "person.sam": ["Sam", null, {}, "home"], "lock.front": ["Front door", null, {}, "locked"] } });
  one.world.push("lock.front", "unavailable", NOW, NOW);
  one.world.tick(NOW + 30); assert.equal(one.said(NOW + 30), "All is well.");
  // What may be offline on purpose is not waited for: the rest of the house silent at once is the house silent.
  const shed = tiny({ areas: AREAS, options: { may_be_offline: ["sometimes_offline"] }, labels: { "lock.shed": ["sometimes_offline"] }, things: four({ "lock.shed": ["Shed door", null, {}, "locked"] }) });
  for (const e of WATCHED) shed.world.push(e, "unavailable", NOW, NOW);
  shed.world.tick(NOW + 30); assert.equal(shed.said(NOW + 30), "All seems well.");
});

test("a loose end keeps its words through a blink of every sensor: only the calm sentence loses its grace", () => {
  const m = tiny({ areas: AREAS, things: four({ "person.sam": ["Sam", null, {}, "not_home", NOW - 5 * H], "lock.front": ["Front door", "hall", {}, "unlocked", NOW - 6 * H] }), history: { "lock.front": [[LONG, "locked"], [NOW - 6 * H, "unlocked"]], "person.sam": [[LONG, "home"]] } });
  for (const e of WATCHED) m.world.push(e, "unavailable", NOW, NOW);
  m.world.tick(NOW + 30);
  assert.equal(m.said(NOW + 30), "The front door is still unlocked, and nobody’s home.");
  m.world.tick(NOW + 130);
  assert.equal(m.said(NOW + 130), "The front door was unlocked when it stopped answering at 11:30 PM, and nobody’s home.");
});

// ---- Home Assistant still starting, and a history that is not read ---------------------------------------------------

test("while Home Assistant is starting: “All seems well.”, and the proof claims nothing", () => {
  const m = tiny({ areas: AREAS, things: four() });
  const s = say(m.world, NOW, { live: true, doubt: "starting" });
  assert.deepEqual([text(s.hero), s.proof, s.blind, s.tone], ["All seems well.", [], true, "calm"]);
  // A danger and a loose end are said as ever.
  const wet = tiny({ areas: AREAS, things: four({ "binary_sensor.leak": ["Sink leak", "kitchen", { device_class: "moisture" }, "on", NOW - 60] }) });
  assert.equal(text(say(wet.world, NOW, { live: true, doubt: "starting" }).hero), "Water at the kitchen sink.");
});

test("a history that is not read yet: “All seems well.” with what the present shows, and no “0 of 7 days”", () => {
  const m = tiny({ areas: AREAS, days: 0, things: four() });
  const s = say(m.world, NOW, { live: true, doubt: "unread", past: false });
  assert.deepEqual([text(s.hero), s.proof, s.blind], ["All seems well.", ["Locked", "Closed", "Dry", "No smoke"], true]);
  assert.equal(row(s, "In order").text, "nothing left open or on that should not be");
  // A home that keeps no history is not in doubt: the plain rules, for good.
  const none = say(m.world, NOW, { live: true, past: false });
  assert.deepEqual([text(none.hero), none.blind, row(none, "In order").text], ["All is well.", false, "nothing left open or on that should not be"]);
  // With a short history, as before.
  const young = tiny({ areas: AREAS, days: 3, things: four(), history: { "lock.front": [[NOW - 3 * DAY, "locked"]] } });
  assert.match(row(young.tell(), "In order").text, /still being learned \(3 of 7 days\)/);
});

// ---- Reading the home: a history that fails, and a home without one ---------------------------------------------------

const home = (callWS) => { const made = makeHome("B"), real = made.hass.callWS; made.hass.callWS = (m) => callWS(m, () => real(m)); return made; };
const opts = { ...clean(OPTIONS), h24: false };

test("load: a history that fails is “not read”, an unknown command is “no history here”, and a call that throws is caught", async () => {
  const ok = home((m, go) => go()), a = await load(ok.hass, opts, ok.now);
  assert.deepEqual([a.past, a.none], [true, false]);
  const failing = home((m, go) => (m.type === "history/history_during_period" ? Promise.reject(new Error("timeout")) : go())), b = await load(failing.hass, opts, failing.now);
  assert.deepEqual([b.past, b.none], [false, false]);
  const without = home((m, go) => (m.type === "history/history_during_period" ? Promise.reject({ code: "unknown_command", message: "Unknown command." }) : go())), c = await load(without.hass, opts, without.now);
  assert.deepEqual([c.past, c.none], [false, true]);
  const thrown = home((m, go) => { if (m.type === "history/history_during_period") throw new Error("boom"); return go(); }), d = await load(thrown.hass, opts, thrown.now);
  assert.deepEqual([d.past, d.none], [false, false]);
  assert.ok(d.world.byKey.get("lock.back_door"), "the home as it stands is there all the same");
});

test("the home from the present alone, and what a reading found as one string", async () => {
  const made = makeHome("B"), p = present(made.hass, opts, made.now);
  assert.deepEqual([p.past, p.none, p.world.active(p.world.byKey.get("lock.back_door"), made.now).on], [false, false, true]);
  const a = shape(look(made.hass, opts));
  assert.equal(shape(look({ ...made.hass, entities: { ...made.hass.entities }, areas: { ...made.hass.areas } }, opts)), a, "the same home handed anew reads the same");
  const sensor = { entity_id: "sensor.outside", state: "4", attributes: { friendly_name: "Outside", unit_of_measurement: "°C" }, last_changed: iso(made.now), last_updated: iso(made.now) };
  assert.equal(shape(look({ ...made.hass, states: { ...made.hass.states, "sensor.outside": sensor } }, opts)), a, "a thing the card does not read changes nothing");
  const lock = { entity_id: "lock.side_door", state: "locked", attributes: { friendly_name: "Side door" }, last_changed: iso(made.now), last_updated: iso(made.now) };
  assert.notEqual(shape(look({ ...made.hass, states: { ...made.hass.states, "lock.side_door": lock } }, opts)), a, "a lock it did not know does");
  const renamed = { ...made.hass.states["lock.back_door"], attributes: { ...made.hass.states["lock.back_door"].attributes, friendly_name: "Patio door" } };
  assert.notEqual(shape(look({ ...made.hass, states: { ...made.hass.states, "lock.back_door": renamed } }, opts)), a);
});
