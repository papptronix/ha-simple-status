// What a silent thing still means, by kind. What is watched for safety (a smoke or leak sensor, a lock, a door) keeps
// what it last said: a danger stays a danger, an unlocked door is still said, as what it was. What is there for
// comfort (a light, a TV, a speaker, a robot) is let go.
import test from "node:test";
import assert from "node:assert/strict";
import { at, DAY, NOW, tiny } from "./helpers.mjs";
import { text } from "../src/say.js";
import { happened, told, trip } from "../src/trip.js";
import { touch } from "../src/touch.js";

const H = 3600, MIN = 60, LONG = NOW - 30 * DAY; // NOW: Tuesday 11:30 PM
const row = (s, name) => s.checked.find((r) => r.name === name);
const sam = (state = "home", at) => ({ "person.sam": ["Sam", null, {}, state, at] });
const AREAS = { hall: "Hall", kitchen: "Kitchen", den: "Den" };

// ---- Safety: what it last said is kept ---------------------------------------------------------------------------

/** Smoke in the hall since `on` minutes ago; the sensor stopped answering `silent` minutes ago (null: it answers). */
const smoke = (on, silent) => tiny({ areas: AREAS, things: { ...sam(), "lock.front": ["Front door", "hall", {}, "locked"],
  "binary_sensor.smoke": ["Hall smoke alarm", "hall", { device_class: "smoke" }, silent === null ? "on" : "unavailable", NOW - (silent ?? on) * MIN] },
history: { "binary_sensor.smoke": [[LONG, "off"], [NOW - on * MIN, "on"]] } });

test("a danger that falls silent stays a danger, for as long as the sensor says nothing (and the days that are read still hold what it said)", () => {
  for (const [on, silent, since] of [[41, 31, "10:59 PM"], [130, 120, "9:30 PM"], [3 * 24 * 60 + 10, 3 * 24 * 60, "Saturday"]]) {
    const s = smoke(on, silent).tell();
    assert.equal(s.tone, "alarm", `silent for ${silent} min`);
    assert.equal(text(s.hero), "Smoke in the hall.");
    assert.match(text(s.body), new RegExp(`^Detected .* ago\\. The sensor has not answered since ${since}\\.$`));
    assert.deepEqual(s.proof, []);
    assert.equal(row(s, "Safe").ok, false);
  }
  assert.equal(text(smoke(41, 31).tell().body), "Detected 41 min ago. The sensor has not answered since 10:59 PM.");
  // In the first two minutes nothing is said of the sensor (a restart); from then on it is, though the alarm was never in doubt.
  assert.equal(text(smoke(12, 1).tell().body), "Detected 12 min ago.");
  assert.equal(text(smoke(12, 3).tell().body), "Detected 12 min ago. The sensor has not answered since 11:27 PM.");
  assert.equal(text(smoke(12, null).tell().body), "Detected 12 min ago.");
});

test("it ends when the sensor answers clear, or with “It’s handled”", () => {
  const m = smoke(41, 31);
  const handled = m.tell(NOW, { hush: { "binary_sensor.smoke": { at: NOW - 60, until: 0 } } });
  assert.deepEqual([handled.tone, text(handled.hero)], ["note", "Smoke in the hall, silenced."]);
  assert.equal(handled.why, "Marked as handled. The sensor has not answered since 10:59 PM.");
  const quiet = m.tell(NOW, { hush: { "binary_sensor.smoke": { at: NOW - 60, until: NOW + 540 } } });
  assert.equal(quiet.why, "Silenced until 11:39 PM. The sensor has not answered since 10:59 PM.", "not “still reports it”: it reports nothing");
  // Back, and still smoke: the same alarm. Back, and clear: over.
  m.world.push("binary_sensor.smoke", "on", NOW);
  assert.equal(text(m.tell().body), "Detected more than 41 min ago.", "it may have cleared and come again unseen");
  m.world.push("binary_sensor.smoke", "off", NOW + 1);
  assert.equal(text(m.tell().hero), "All is well.");
  // One that was quiet when it fell silent is as before: not called quiet, and no alarm.
  const dry = tiny({ areas: AREAS, things: { ...sam(), "lock.front": ["Front door", "hall", {}, "locked"], "binary_sensor.smoke": ["Hall smoke alarm", "hall", { device_class: "smoke" }, "unavailable", NOW - 40 * MIN] }, history: { "binary_sensor.smoke": [[LONG, "off"]] } }).tell();
  assert.deepEqual([dry.tone, text(dry.hero), text(dry.body)], ["calm", "All seems well.", "The hall sensor has not answered since 10:50 PM."]);
});

test("a leak whose sensor died wet keeps “Shut off the water”", () => {
  const leak = (state, changed) => tiny({ areas: AREAS, options: { water_valve: "valve.main" }, things: { ...sam(), "valve.main": ["Main water", null, {}, "open"],
    "binary_sensor.sink": ["Kitchen sink leak", "kitchen", { device_class: "moisture" }, state, changed] }, history: { "binary_sensor.sink": [[LONG, "off"], [NOW - 100 * MIN, "on"]] } }).tell();
  const s = leak("unavailable", NOW - 40 * MIN);
  assert.deepEqual([s.tone, text(s.hero), s.go?.label], ["alarm", "Water at the kitchen sink.", "Shut off the water"]);
  assert.equal(text(s.body), "Detected 1 h 40 min ago. The sensor has not answered since 10:50 PM.");
  assert.equal(leak("on", NOW - 100 * MIN).go.label, "Shut off the water");
});

/** Nobody home for five hours, the front door unlocked before they left; its lock stopped answering `silent` seconds ago. */
const lock = (silent, { state = "unlocked", since = 5.2 * H, kind = "lock.front" } = {}) => tiny({ areas: AREAS, things: { ...sam("not_home", NOW - 5 * H),
  "binary_sensor.sink": ["Kitchen sink leak", "kitchen", { device_class: "moisture" }, "off"],
  [kind]: ["Front door", "hall", kind.startsWith("lock.") ? {} : { device_class: "door" }, silent === null ? state : "unavailable", NOW - (silent ?? since)] },
history: { [kind]: [[LONG, kind.startsWith("lock.") ? "locked" : "off"], [NOW - since, state]], "person.sam": [[LONG, "home"]] } });

test("a lock that was unlocked when it fell silent is still said, as what it was, in amber and with no button", () => {
  const s = lock(40 * MIN).tell();
  assert.equal(s.tone, "note");
  assert.equal(text(s.hero), "The front door was unlocked when it stopped answering at 10:50 PM, and nobody’s home.");
  assert.equal(text(s.title), text(s.hero), "how long it has been unlocked is not known, and not said");
  assert.equal(s.hero.find((p) => p.k === "lock.front").m, true, "the name is amber, and can be touched");
  assert.equal(s.go, null);
  assert.equal(s.does, "This one needs a hand: the house cannot do it.");
  assert.equal(s.loose[0].reason, "Unlocked when it stopped answering at 10:50 PM; nobody is home.");
  assert.equal(s.blind, true);
  assert.equal(row(s, "Secure").text, "front door not answering", "never “unlocked” as of now");
  assert.equal(row(s, "Seen").text, "1 of 2 door and safety sensors connected");
  assert.doesNotMatch(text(s.body), /has not answered/, "said once, in the sentence");
  // The same from two minutes on (before that it is a restart, as ever), and days later.
  assert.equal(text(lock(60).tell().hero), "The front door is still unlocked, and nobody’s home.");
  assert.equal(text(lock(10 * MIN).tell().hero), "The front door was unlocked when it stopped answering at 11:20 PM, and nobody’s home.");
  assert.equal(row(lock(10 * MIN).tell(), "Secure").text, "front door not answering");
  assert.equal(text(lock(DAY, { since: 2 * DAY }).tell().hero), "The front door was unlocked when it stopped answering yesterday at 11:30 PM, and nobody’s home.");
  assert.equal(text(lock(2 * DAY + H, { since: 3 * DAY }).tell().hero), "The front door was unlocked when it stopped answering on Sunday, and nobody’s home.");
  // A door, and a lock that was stuck.
  assert.equal(text(lock(40 * MIN, { kind: "binary_sensor.front", state: "on" }).tell().hero), "The front door was open when it stopped answering at 10:50 PM, and nobody’s home.");
  assert.equal(text(lock(40 * MIN, { state: "jammed" }).tell().hero), "The front door lock was jammed when it stopped answering at 10:50 PM, and nobody’s home.");
  assert.equal(text(lock(40 * MIN, { state: "locking" }).tell().hero), "The front door was not locked when it stopped answering at 10:50 PM, and nobody’s home.");
  // The day line dragged back: inside the silence the same words, before it the door as it was.
  const m = lock(40 * MIN);
  assert.equal(text(m.tell(NOW - 20 * MIN).hero), "The front door was unlocked when it stopped answering at 10:50 PM, and nobody’s home.");
  assert.equal(text(m.tell(NOW - 50 * MIN).title), "The front door has been unlocked for 4 h 20 min, and nobody’s home.");
  // One that was locked is as before.
  const locked = lock(40 * MIN, { state: "locked" }).tell();
  assert.deepEqual([text(locked.hero), text(locked.body)], ["All seems well.", "The front door has not answered since 10:50 PM."]);
});

test("back from the silence it is said as it is again; touched, it says what is known and offers no lock", () => {
  const m = lock(40 * MIN), s = m.tell();
  const one = touch(m.world, s, "lock.front", NOW, { states: m.states });
  assert.deepEqual([one.title, one.text, one.keys.map((k) => k.label)], ["Front door", "not answering since 10:50 PM; unlocked then", ["Fine tonight"]]);
  const fine = m.tell(NOW, { hush: { "lock.front": { at: NOW - 60, until: NOW + 6 * H } } });
  assert.deepEqual([fine.tone, text(fine.hero), text(fine.body)], ["calm", "All seems well.", "The front door was unlocked when it stopped answering at 10:50 PM."]);
  m.world.push("lock.front", "unlocked", NOW);
  assert.equal(text(m.tell().hero), "The front door is still unlocked, and nobody’s home.");
  m.world.push("lock.front", "locked", NOW + 1);
  assert.equal(text(m.tell().hero), "All is well.");
});

test("a door that was open as usual when its sensor died is told in passing, and at night it is a loose end", () => {
  const patio = (now) => tiny({ now, days: 3, areas: AREAS, things: { ...sam(), "lock.front": ["Front door", "hall", {}, "locked"], "binary_sensor.patio": ["Patio door", "den", { device_class: "door" }, "unavailable", NOW - H] },
    history: { "binary_sensor.patio": [[LONG, "off"], [NOW - 1.5 * H, "on"]] } }).tell();
  const evening = patio(NOW);
  assert.deepEqual([evening.tone, text(evening.hero), text(evening.body)], ["calm", "All seems well.", "The patio door was open when it stopped answering at 10:30 PM."]);
  const night = patio(NOW + 3.5 * H); // 3 AM
  assert.deepEqual([night.tone, text(night.hero)], ["note", "The patio door was open when it stopped answering yesterday at 10:30 PM."]);
});

test("a door that may be offline on purpose is never said not to answer; a danger outranks that", () => {
  const labelled = (e, name, cls, on, off) => tiny({ areas: AREAS, options: { may_be_offline: ["sometimes_offline"] }, labels: { [e]: ["sometimes_offline"] },
    things: { ...sam("not_home", NOW - 5 * H), "lock.front": ["Front door", "hall", {}, "locked"], [e]: [name, null, cls, "unavailable", NOW - 40 * MIN] }, history: { [e]: [[LONG, off], [NOW - 6 * H, on]], "person.sam": [[LONG, "home"]] } }).tell();
  const shed = labelled("lock.shed", "Shed door", {}, "unlocked", "locked");
  assert.deepEqual([shed.tone, text(shed.hero), text(shed.body)], ["calm", "All is well.", ""]);
  const tank = labelled("binary_sensor.tank", "Tank leak", { device_class: "moisture" }, "on", "off");
  assert.deepEqual([tank.tone, text(tank.hero)], ["alarm", "Water at the tank."]);
});

test("two that fell silent unlocked are one clause, without their times", () => {
  const s = tiny({ things: { ...sam("not_home", NOW - 5 * H), "lock.front": ["Front door", null, {}, "unavailable", NOW - 40 * MIN], "lock.back": ["Back door", null, {}, "unavailable", NOW - 30 * MIN] },
    history: { "lock.front": [[LONG, "locked"], [NOW - 6 * H, "unlocked"]], "lock.back": [[LONG, "locked"], [NOW - 5.5 * H, "unlocked"]], "person.sam": [[LONG, "home"]] } }).tell();
  assert.equal(text(s.hero), "The front door and the back door were unlocked when they stopped answering, and nobody’s home.");
  assert.equal(s.does, "These need a hand: the house cannot do them.");
});

// ---- Comfort: let go ---------------------------------------------------------------------------------------------

/** Nobody home, the TV on in the den for 3 h 15 min. */
const tv = (state = "on", changed = NOW - 3.25 * H) => tiny({ options: { night: [2, 3] }, areas: AREAS, things: { ...sam("not_home", NOW - 4 * H), "lock.front": ["Front door", "hall", {}, "locked"],
  "media_player.tv": ["Den TV", "den", { device_class: "tv", supported_features: 256 }, state, changed] }, history: { "media_player.tv": [[LONG, "off"], [NOW - 3.25 * H, "on"]], "person.sam": [[LONG, "home"]] } });

test("a TV that stops answering leaves the sentence after two minutes, and the screen is calm", () => {
  assert.deepEqual([text(tv().tell().hero), tv().tell().go.label], ["The TV is still on in the den, and nobody’s home.", "Turn off the TV"]);
  assert.equal(text(tv("unavailable", NOW - 60).tell().hero), "The TV is still on in the den, and nobody’s home.", "a blink is no news");
  for (const min of [3, 15, 29, 45]) {
    const s = tv("unavailable", NOW - min * MIN).tell();
    assert.deepEqual([s.tone, text(s.hero), s.go], ["calm", "All is well.", null], `silent for ${min} min`);
    assert.deepEqual(s.proof, ["Locked"], "a TV is not watched: nothing “seems”");
    assert.doesNotMatch(text(s.body), /TV|answered/);
  }
});

test("at once when the card’s own button was just pressed for it", () => {
  const m = tv(), u = m.world.byKey.get("media_player.tv");
  m.world.pressed(u, NOW);
  m.world.push("media_player.tv", "unavailable", NOW + 3, NOW + 3); m.world.tick(NOW + 5);
  assert.equal(text(m.tell(NOW + 5).hero), "All is well.", "“TV off” and “the TV is on” are never on one screen");
  // Not pressed: the two minutes.
  const n = tv();
  n.world.push("media_player.tv", "unavailable", NOW + 3, NOW + 3); n.world.tick(NOW + 5);
  assert.match(text(n.tell(NOW + 5).hero), /^The TV is still on/);
  // Already silent when the button is pressed (a bulb cut at the wall a minute ago): let go as well.
  const cut = tv("unavailable", NOW - 60);
  cut.world.pressed(cut.world.byKey.get("media_player.tv"), NOW);
  assert.equal(text(cut.tell().hero), "All is well.");
  // A press long before a silence says nothing about it, and a pressed lock is no comfort thing.
  const old = tv();
  old.world.pressed(old.world.byKey.get("media_player.tv"), NOW - H);
  old.world.push("media_player.tv", "unavailable", NOW + 3, NOW + 3); old.world.tick(NOW + 5);
  assert.match(text(old.tell(NOW + 5).hero), /^The TV is still on/);
  const l = lock(null);
  l.world.pressed(l.world.byKey.get("lock.front"), NOW);
  l.world.push("lock.front", "unavailable", NOW + 3, NOW + 3); l.world.tick(NOW + 5);
  assert.equal(text(l.tell(NOW + 5).hero), "The front door is still unlocked, and nobody’s home.");
});

test("lights, music and a robot are let go the same way", () => {
  const hall = (state, changed) => tiny({ areas: AREAS, things: { ...sam(), "light.hall": ["Hall", "hall", {}, state, changed] }, history: { "light.hall": [[LONG, "off"], [NOW - 4 * H, "on"]], "person.sam": [[LONG, "home"]] } }).tell();
  assert.equal(text(hall("on", NOW - 4 * H).hero), "The hall lights are still on.");
  assert.equal(text(hall("unavailable", NOW - 60).hero), "The hall lights are still on.");
  assert.equal(hall("unavailable", NOW - 3 * MIN).tone, "calm");
  const music = (state, changed) => tiny({ options: { night: [2, 3] }, areas: AREAS, things: { ...sam("not_home", NOW - 4 * H), "media_player.k": ["Kitchen speaker", "kitchen", { device_class: "speaker", supported_features: 1 }, state, changed] },
    history: { "media_player.k": [[LONG, "idle"], [NOW - 3 * H, "playing"]], "person.sam": [[LONG, "home"]] } }).tell();
  assert.equal(text(music("playing", NOW - 3 * H).hero), "Music is still playing in the kitchen, and nobody’s home.");
  assert.equal(music("unavailable", NOW - 3 * MIN).tone, "calm");
  const robot = (state, changed) => text(tiny({ things: { ...sam(), "lock.front": ["Front door", null, {}, "locked"], "vacuum.r": ["Robo", null, { supported_features: 16 }, state, changed] }, history: { "vacuum.r": [[LONG, "docked"], [NOW - 20 * MIN, "cleaning"]] } }).tell().body);
  assert.equal(robot("cleaning", NOW - 20 * MIN), "The robot is cleaning.");
  assert.equal(robot("unavailable", NOW - 3 * MIN), "");
});

test("the habits are read as before: only the silence that still lasts is cut short", () => {
  // A silence of ten minutes that ended, yesterday and a moment ago: bridged, as ever.
  const m = tiny({ areas: AREAS, things: { ...sam(), "media_player.tv": ["Den TV", "den", { device_class: "tv" }, "on", NOW - 60] },
    history: { "media_player.tv": [[LONG, "off"], [NOW - DAY - H, "on"], [NOW - DAY - 30 * MIN, "unavailable"], [NOW - DAY - 20 * MIN, "on"], [NOW - DAY, "off"], [NOW - H, "on"], [NOW - 11 * MIN, "unavailable"]] } });
  const u = m.world.byKey.get("media_player.tv");
  assert.deepEqual(m.world.series("media_player.tv").map((r) => r[1]), ["off", "on", "off", "on"]);
  assert.deepEqual(m.world.overlap(u, NOW - DAY - H, NOW - DAY), { known: H, on: H });
  assert.deepEqual(m.world.active(u, NOW), { on: true, since: NOW - H, open: false, atLeast: false });
  // Still silent after three minutes: unknown from when it fell silent, for the sentence and for the habits alike.
  const s = tv("unavailable", NOW - 3 * MIN).world;
  assert.deepEqual(s.series("media_player.tv").map((r) => r[1]), ["off", "on", null]);
  // A thing watched for safety, a person and a motion sensor keep the half hour.
  const w = lock(10 * MIN).world;
  assert.deepEqual(w.series("lock.front").map((r) => r[1]), ["locked", "unlocked"]);
});

// ---- The trip follows the same rule ------------------------------------------------------------------------------

test("on a trip: no “All seems quiet.” over a door that was unlocked when its lock died, and a leak that began and died is danger", () => {
  const m = lock(40 * MIN), s = m.tell(), tr = trip(m.world, NOW);
  assert.equal(tr.out, true);
  assert.notEqual(s.tone, "calm", "the card tells the trip only under a calm sentence");
  const away = (rows, state, changed) => { const x = tiny({ areas: AREAS, options: { water_valve: "valve.main" }, things: { ...sam("not_home", NOW - 8 * H), "valve.main": ["Main water", null, {}, "open"], "lock.front": ["Front door", "hall", {}, "locked"],
    "binary_sensor.sink": ["Sink leak sensor", "kitchen", { device_class: "moisture" }, state, changed] }, history: { "binary_sensor.sink": rows, "person.sam": [[LONG, "home"]] } }); return { s: x.tell(), told: told(happened(x.world, trip(x.world, NOW))) }; };
  const died = away([[LONG, "off"], [NOW - 3 * H, "on"]], "unavailable", NOW - 2 * H);
  assert.deepEqual([died.s.tone, text(died.s.hero), died.s.go?.label, died.told], ["alarm", "Water at the kitchen sink.", "Shut off the water", "Water at the kitchen sink."]);
  // It came and went, and then the sensor died dry: what it last said is that it is over.
  const over = away([[LONG, "off"], [NOW - 3 * H, "on"], [NOW - 2.8 * H, "off"]], "unavailable", NOW - 2 * H);
  assert.deepEqual([over.s.tone, text(over.s.hero), over.told], ["calm", "All seems well.", "Water at the kitchen sink, now dry."]);
  // Wet, silent for an hour, then back and dry: over as well.
  const back = away([[LONG, "off"], [NOW - 3 * H, "on"], [NOW - 2.5 * H, "unavailable"]], "off", NOW - 1.5 * H);
  assert.deepEqual([back.s.tone, back.told], ["calm", "Water at the kitchen sink, now dry."]);
  const wetAgain = away([[LONG, "off"], [NOW - 3 * H, "on"], [NOW - 2.5 * H, "unavailable"], [NOW - 1.5 * H, "on"]], "off", NOW - H);
  assert.equal(wetAgain.told, "Water at the kitchen sink, now dry.", "back wet, then dry: one leak, and over");
});

test("the demo's lock that fell silent: the back door, unlocked before they left, its battery dead since 1:12 PM", async () => {
  const m = await at("J"), s = m.tell();
  assert.deepEqual([s.tone, m.text(s.hero), s.go], ["note", "The back door was unlocked when it stopped answering at 1:12 PM, and nobody’s home.", null]);
  assert.equal(s.checked.find((r) => r.name === "Secure").text, "front door locked, back door not answering · garage door closed");
  assert.equal(m.tell(m.now - 3 * H).loose[0].reason, "Unlocked for 2 h 55 min; nobody is home.", "before it fell silent, the past is told as it was");
});

test("a door that was open when its sensor fell silent gets no button, also when the house could still move it", () => {
  // A garage door seen by a contact and moved by an opener that still answers. The contact died 40 minutes ago, open.
  const m = tiny({ areas: { garage: "Garage" }, options: { covers: { "binary_sensor.garage": "cover.garage" } },
    things: { ...sam("not_home", NOW - 3 * H), "binary_sensor.garage": ["Garage door", "garage", { device_class: "garage_door" }, "unavailable", NOW - 40 * MIN], "cover.garage": ["Garage opener", "garage", { device_class: "garage", supported_features: 3 }, "open", NOW - 2 * H] },
    history: { "person.sam": [[LONG, "home"], [NOW - 3 * H, "not_home"]], "binary_sensor.garage": [[LONG, "off"], [NOW - 2 * H, "on"]] } }), s = m.tell();
  assert.match(text(s.hero), /^The garage door was open when it stopped answering at 10:50 PM, and nobody’s home\.$/);
  assert.equal(s.go, null, "what it cannot see it does not offer to close");
  const one = touch(m.world, s, "binary_sensor.garage", NOW, { states: m.states });
  assert.deepEqual(one.keys.map((k) => k.label), ["Fine tonight"]);
});
