// Which doors are the house's, and what is open every night: a fridge door is no way in, and a window that is open
// every night is no news. Locks, garage doors and gates are never let off.
import test from "node:test";
import assert from "node:assert/strict";
import { at, daily, DAY, NOW, tiny } from "./helpers.mjs";
import { say, text } from "../src/say.js";
import { touch } from "../src/touch.js";
import { happened, told, trip } from "../src/trip.js";
import { emptyLike, mostly } from "../src/usual.js";

const H = 3600, NIGHT = NOW + 2 * H, DAYTIME = NOW - 9.5 * H; // Wednesday 1:30 AM, and Tuesday 2:00 PM
const AREAS = { hall: "Hall", kitchen: "Kitchen", bedroom: "Bedroom", bath: "Bathroom", garage: "Garage", laundry: "Laundry" };
const row = (s, name) => s.checked.find((r) => r.name === name);
const LOCK = { "lock.front_door": ["Front door", "hall", { supported_features: 0 }, "locked"] };
/** Open from 10 PM to 7 AM every night (but those `skip` names, counted back from today), and so now, at 1:30 AM. */
const nightly = (now, skip = () => false) => [[now - 30 * DAY, "off"], ...daily(now, 22, 31, "on", "off", { skip })];
/** A home at 1:30 AM with somebody in it, and one thing that has been open since 10 PM. */
const atNight = (e, thing, { skip, more = {}, options = {} } = {}) => tiny({ now: NIGHT, areas: AREAS, options,
  things: { "person.sam": ["Sam", null, {}, "home"], ...LOCK, ...more, [e]: [...thing, e.startsWith("lock.") ? "unlocked" : e.startsWith("cover.") ? "open" : "on", NIGHT - 3.5 * H] },
  history: { [e]: nightly(NIGHT, skip).map(([t, s]) => [t, e.startsWith("lock.") ? (s === "on" ? "unlocked" : "locked") : e.startsWith("cover.") ? (s === "on" ? "open" : "closed") : s]) } });
const WINDOW = ["Bedroom window", "bedroom", { device_class: "window" }];

test("a window that is open at this hour on most nights is said quietly, as usual at this hour", () => {
  const s = atNight("binary_sensor.bedroom_window", WINDOW).tell();
  assert.equal(s.tone, "calm");
  assert.equal(text(s.hero), "All is well.");
  assert.equal(text(s.body), "The bedroom window is open, as usual at this hour.");
  assert.equal(s.go, null);
  assert.deepEqual([row(s, "Secure").ok, row(s, "Secure").text], [true, "front door locked · bedroom window open"], "still shown open where the house is checked");
  assert.equal(s.proof.includes("Closed"), false, "CLOSED is not claimed while it is open");
  // Seven nights of the last ten are enough, six are not: then the night speaks, as it did.
  const seven = atNight("binary_sensor.bedroom_window", WINDOW, { skip: (k) => [3, 6, 9].includes(k) }).tell();
  assert.equal(text(seven.body), "The bedroom window is open, as usual at this hour.");
  const six = atNight("binary_sensor.bedroom_window", WINDOW, { skip: (k) => [2, 4, 6, 8].includes(k) }).tell();
  assert.deepEqual([text(six.hero), six.why], ["The bedroom window is still open.", "For 3 h 30 min."]);
  assert.deepEqual([six.tone, six.loose[0].why, six.odd], ["note", "night", "Open at this hour on 6 of the last 10 nights."]);
});

test("a door that was closed on the nights before is still the night's loose end, and can still be taught", () => {
  const m = atNight("binary_sensor.side_door", ["Side door", "kitchen", { device_class: "door" }], { skip: (k) => k > 0 }), s = m.tell();
  assert.equal(text(s.hero), "The side door is still open.");
  assert.equal(s.odd, "Usually closed at this hour.");
  assert.equal(s.because, "Closed at this hour on 10 of the last 10 nights.", "the count is one touch away");
  const one = touch(m.world, s, "binary_sensor.side_door", NIGHT, { states: m.states });
  assert.deepEqual(one.keys.map((k) => [k.label, k.always]), [["Snooze until 6 AM", "Always snooze at night"]]);
  const taught = m.tell(NIGHT, { normal: { "binary_sensor.side_door": "n" } });
  assert.deepEqual([text(taught.hero), text(taught.body)], ["All is well.", "The side door is open."]);
});

test("locks, garage doors, gates and what the house can move are never let off, however many nights", () => {
  const amber = (e, thing, more) => { const s = atNight(e, thing, more).tell(); return [s.tone, s.loose[0]?.why]; };
  assert.deepEqual(amber("lock.back_door", ["Back door", "kitchen", { supported_features: 0 }]), ["note", "night"], "a lock");
  assert.deepEqual(amber("cover.garage_door", ["Garage door", "garage", { device_class: "garage", supported_features: 3 }]), ["note", "night"], "a garage door");
  assert.deepEqual(amber("binary_sensor.garage_door", ["Garage door", "garage", { device_class: "garage_door" }]), ["note", "night"], "a garage door that only a sensor sees");
  assert.deepEqual(amber("binary_sensor.garage_contact", ["Garage door contact", "garage", { device_class: "door" }]), ["note", "night"], "a garage door by its name");
  assert.deepEqual(amber("binary_sensor.garden_gate", ["Garden gate", null, { device_class: "door" }]), ["note", "night"], "a gate by its name");
  assert.deepEqual(amber("binary_sensor.patio", ["Patio door", "kitchen", { device_class: "door" }], { more: { "cover.patio": ["Patio slider", "kitchen", { device_class: "door", supported_features: 3 }, "open"] }, options: { covers: { "binary_sensor.patio": "cover.patio" } } }), ["note", "night"], "a door the house can close");
  // A contact on a door that has a lock is that door: the way in, not an inside door.
  const s = atNight("binary_sensor.front_contact", ["Front door", "hall", { device_class: "door" }]).tell();
  assert.deepEqual([s.tone, text(s.hero)], ["note", "The front door is still open."]);
});

test("a fridge, a dishwasher or a mailbox has a door, but it is no door of the house", () => {
  const kinds = (names) => { const things = {}; names.forEach(([n, c], i) => { things[`binary_sensor.d${i}`] = [n, null, { device_class: c || "door" }, "off"]; }); return tiny({ areas: AREAS, things }).world.units.map((u) => u.kind); };
  assert.deepEqual(kinds([["Dishwasher Door"], ["Kitchen Fridge door"], ["Washer Door"], ["Freezer door 2"], ["Mailbox"], ["Gun safe"], ["Fridge", "opening"], ["Liquor cabinet door sensor"], ["Kühlschrank Tür"]]), Array(9).fill("lid"));
  // Whole words, and the thing itself: a room called after one, or a door that stands by one, is a door.
  assert.deepEqual(kinds([["Safe room door"], ["Door by the fridge"], ["Dryer room door"], ["Washerwoman's door"], ["Oven window", "window"], ["Garage door"], ["Back door"]]), Array(7).fill("door"));
  const moved = tiny({ areas: AREAS, options: { covers: { "binary_sensor.c": "cover.c" } }, things: { "binary_sensor.c": ["Cabinet door", null, { device_class: "door" }, "off"], "cover.c": ["Cabinet lift", null, { device_class: "door", supported_features: 3 }, "closed"] } });
  assert.deepEqual(moved.world.units.map((u) => [u.key, u.kind]), [["binary_sensor.c", "door"]], "one the options give a motor is taken at its word");
  assert.equal(tiny({ areas: AREAS, things: { "binary_sensor.dw": ["Kitchen Dishwasher Door", "kitchen", { device_class: "door" }, "off"] } }).world.units[0].label, "the dishwasher door");
});

test("a dishwasher door ajar at night is not the night's loose end, and is not counted with the doors", () => {
  const m = atNight("binary_sensor.dishwasher", ["Dishwasher Door", "kitchen", { device_class: "door" }], { skip: (k) => k > 0 }), s = m.tell();
  assert.deepEqual([s.tone, text(s.hero), text(s.body)], ["calm", "All is well.", ""]);
  assert.deepEqual([row(s, "Secure").ok, row(s, "Secure").text], [true, "front door locked"]);
  assert.equal(row(s, "Seen").text, "the one door sensor is connected");
  assert.deepEqual(s.proof, ["Locked"]);
});

test("a washer door left open in an empty house says nothing, and its opening is no event of the trip", () => {
  const now = DAYTIME, m = tiny({ now, areas: AREAS, things: { "person.sam": ["Sam", null, {}, "not_home", now - 3 * H], ...LOCK,
    "binary_sensor.washer": ["Washer Door", "laundry", { device_class: "door" }, "on", now - H], "binary_sensor.back": ["Back door", "kitchen", { device_class: "door" }, "off", now - 2 * H + 60] },
  history: { "person.sam": [[now - 30 * DAY, "home"]], "binary_sensor.washer": [[now - 30 * DAY, "off"]], "binary_sensor.back": [[now - 30 * DAY, "off"], [now - 2 * H, "on"]] } });
  const s = m.tell();
  assert.deepEqual([s.tone, text(s.hero)], ["calm", "All is well."]);
  const tr = trip(m.world, now), events = happened(m.world, tr);
  assert.deepEqual(events.map((e) => [e.kind, e.place]), [["door", "the back door"]], "the back door is one, the washer's is not");
  assert.equal(told(events), "Back door opened.");
});

test("a fridge door open much longer than it ever is: that is still said, and can be called fine", () => {
  const now = NOW - 3 * H, quick = []; // 8:30 PM; opened for a minute at breakfast and at supper, every day
  for (let k = 9; k >= 1; k--) for (const h of [7.5, 18.5]) quick.push([now - 20.5 * H - k * DAY + h * H, "on"], [now - 20.5 * H - k * DAY + h * H + 60, "off"]);
  const m = tiny({ now, areas: AREAS, things: { "person.sam": ["Sam", null, {}, "home"], ...LOCK, "binary_sensor.fridge": ["Fridge door", "kitchen", { device_class: "door" }, "on", now - 25 * 60] }, history: { "binary_sensor.fridge": [[now - 30 * DAY, "off"], ...quick] } });
  const s = m.tell();
  assert.deepEqual([text(s.hero), s.why], ["The fridge door is open.", "For 25 min."]);
  assert.deepEqual([s.loose[0].why, s.odd, s.go, s.does], ["long", "Usually open for under 1 min.", null, ""]);
  assert.equal(row(s, "Secure").text, "front door locked");
  const one = touch(m.world, s, "binary_sensor.fridge", now, { states: m.states });
  assert.deepEqual(one.keys.map((k) => [k.label, k.always]), [["Snooze until 6 AM", "Always snooze in the evening"]]);
  assert.equal(text(m.tell(now, { normal: { "binary_sensor.fridge": "e" } }).hero), "All is well.");
  // Open for five minutes while supper is put away: nothing.
  const brief = tiny({ now, areas: AREAS, things: { "person.sam": ["Sam", null, {}, "home"], "binary_sensor.fridge": ["Fridge door", "kitchen", { device_class: "door" }, "on", now - 6 * 60] }, history: { "binary_sensor.fridge": [[now - 30 * DAY, "off"], ...quick] } }).tell();
  assert.deepEqual([text(brief.hero), text(brief.body)], ["All is well.", ""]);
});

test("a fridge door whose sensor died open is not kept as a door's would be: nothing is watched through it", () => {
  const m = tiny({ areas: AREAS, things: { "person.sam": ["Sam", null, {}, "home"], ...LOCK, "binary_sensor.fridge": ["Fridge door", "kitchen", { device_class: "door" }, "unavailable", NOW - 2 * H] }, history: { "binary_sensor.fridge": [[NOW - 30 * DAY, "off"], [NOW - 3 * H, "on"]] } });
  const s = m.tell();
  assert.deepEqual([text(s.hero), text(s.body), s.blind], ["All is well.", "", false]);
});

// Sam is out from 8:30 to 5:30 on each of the days named (counted back from today; today always).
const out = (now, days = () => true) => [[now - 30 * DAY, "home"], ...daily(now, 8.5, 17.5, "not_home", "home", { skip: (k) => k > 0 && !days(k) })];
const empty = (things, history, days) => tiny({ now: DAYTIME, areas: AREAS, things: { "person.sam": ["Sam", null, {}, "not_home", DAYTIME - 5.5 * H], ...LOCK, ...things }, history: { "person.sam": out(DAYTIME, days), ...history } });
const INSIDE = { "binary_sensor.bedroom_door": ["Bedroom door", "bedroom", { device_class: "door" }, "on"], "binary_sensor.bath_door": ["Bathroom door", "bath", { device_class: "door" }, "on"] };
const OPEN = { "binary_sensor.bedroom_door": [[DAYTIME - 30 * DAY, "on"]], "binary_sensor.bath_door": [[DAYTIME - 30 * DAY, "on"]] };

test("inside doors that stood open on the earlier days the house was empty do not take the trip's place", () => {
  const m = empty(INSIDE, OPEN), s = say(m.world, DAYTIME, { live: true, alone: true });
  assert.deepEqual([s.tone, text(s.hero)], ["calm", "All is well."]);
  assert.equal(text(s.busy), "The bathroom door and the bedroom door are open, as usual at this hour.", "said under the trip, in grey");
  assert.equal(row(s, "Secure").ok, true);
  assert.equal(told(happened(m.world, trip(m.world, DAYTIME))), "All quiet.");
  const u = m.world.byKey.get("binary_sensor.bedroom_door"), d = emptyLike(m.world, u, DAYTIME, DAYTIME - 5.5 * H);
  assert.deepEqual([d.days, d.on, mostly(d, 3)], [10, 10, true]);
});

test("a window that is open while someone is home and shut when they leave is not usual in an empty house", () => {
  // Sam was out on the last three days, and shut it at 8:24 on each (opened again at 5:36). Not today.
  const win = { "binary_sensor.bedroom_window": [...WINDOW, "on", DAYTIME - 20.4 * H] }, hist = { "binary_sensor.bedroom_window": [[DAYTIME - 30 * DAY, "on"], ...daily(DAYTIME, 8.4, 17.6, "off", "on", { skip: (k) => k === 0 || k > 3 })] };
  const m = empty(win, hist, (k) => k <= 3), s = m.tell(), u = m.world.byKey.get("binary_sensor.bedroom_window");
  assert.equal(text(s.hero), "The bedroom window is still open, and nobody’s home.");
  assert.deepEqual([s.loose[0].why, s.loose[0].reason], ["away", "Open for 20 h 25 min; nobody is home."]);
  assert.deepEqual([s.loose[0].usual.days, s.loose[0].usual.on], [10, 7], "open at this hour on seven days of ten, all of them with Sam home");
  const d = emptyLike(m.world, u, DAYTIME, DAYTIME - 5.5 * H);
  assert.deepEqual([d.days, d.on], [3, 0], "on the three days the house was empty at this hour it was shut");
});

test("fewer than three earlier days with the house empty at this hour: nothing is called usual there yet", () => {
  const s = empty(INSIDE, OPEN, (k) => k <= 2).tell();
  assert.equal(text(s.hero), "The bathroom door and the bedroom door are still open, and nobody’s home.");
  assert.equal(text(empty(INSIDE, OPEN, (k) => k <= 3).tell().hero), "All is well.", "three are enough");
});

test("a door that opens while nobody is home is said, however usual it is to find it open", () => {
  // Shut at 8 this morning, before Sam left at 8:30, and open again since 1 PM.
  const hist = { "binary_sensor.bedroom_door": [[DAYTIME - 30 * DAY, "on"], [DAYTIME - 6 * H, "off"], [DAYTIME - H, "on"]] };
  const m = empty({ "binary_sensor.bedroom_door": [...INSIDE["binary_sensor.bedroom_door"], DAYTIME - H] }, hist), s = m.tell();
  assert.equal(text(s.hero), "The bedroom door is still open, and nobody’s home.");
  assert.deepEqual(happened(m.world, trip(m.world, DAYTIME)).map((e) => [e.kind, e.how]), [["door", "opened"]]);
  // Opened in the minute of leaving (a phone is "away" a little before its owner is out of the door): left open, as ever.
  const going = { "binary_sensor.bedroom_door": [[DAYTIME - 30 * DAY, "on"], [DAYTIME - 6 * H, "off"], [DAYTIME - 5.5 * H + 120, "on"]] };
  assert.equal(text(empty({ "binary_sensor.bedroom_door": [...INSIDE["binary_sensor.bedroom_door"], DAYTIME - 5.5 * H + 120] }, going).tell().hero), "All is well.");
});

test("a window left open on the way out of a long trip does not become usual by the trip itself", () => {
  // Sam was always home at this hour, left four days ago at 9 AM, and the window has been open since 8 that morning.
  const now = DAYTIME, left = now - 4 * DAY - 5 * H;
  const m = tiny({ now, areas: AREAS, things: { "person.sam": ["Sam", null, {}, "not_home", left], ...LOCK, "binary_sensor.bedroom_window": [...WINDOW, "on", left - H] },
    history: { "person.sam": [[now - 30 * DAY, "home"]], "binary_sensor.bedroom_window": [[now - 30 * DAY, "off"]] } });
  const s = m.tell();
  assert.equal(text(s.hero), "The bedroom window is still open, and nobody’s home.");
  const u = m.world.byKey.get("binary_sensor.bedroom_window");
  assert.deepEqual([emptyLike(m.world, u, now, left).days, emptyLike(m.world, u, now).days], [0, 4], "the four days of this trip are no evidence for it");
});

test("a lock left unlocked on every earlier empty day is still said when nobody is home", () => {
  const s = empty({ "lock.back_door": ["Back door", "kitchen", { supported_features: 0 }, "unlocked"] }, { "lock.back_door": [[DAYTIME - 30 * DAY, "unlocked"]] }).tell();
  assert.equal(text(s.hero), "The back door is still unlocked, and nobody’s home.");
});

test("K, the made-up home with a window open every night and the dishwasher left ajar, read as the card reads a real one", async () => {
  const m = await at("K"), s = m.tell();
  assert.deepEqual([s.tone, m.text(s.hero), m.text(s.body)], ["calm", "All is well.", "The bedroom window is open, as usual at this hour. It’s 69° inside."]);
  assert.deepEqual(s.checked.map((r) => [r.name, r.ok]), [["Secure", true], ["Safe", true], ["Inside", true], ["In order", true], ["Seen", true]]);
  assert.equal(s.checked[0].text, "2 doors locked · 1 of 2 doors and windows closed", "which one is said in the sentence");
  assert.equal(s.checked[4].text, "all 7 door, window and safety sensors connected", "the dishwasher's is not one of them");
  assert.deepEqual(s.proof, ["Locked", "Dry", "No smoke"]);
  assert.equal(m.world.byKey.get("binary_sensor.dishwasher_door").kind, "lid");
});

// ---- The thresholds themselves ------------------------------------------------------------------------------------

test("three nights are not “every night”: seven must be known before a window is let off", () => {
  const e = "binary_sensor.bedroom_window", three = [[NIGHT - 3.5 * DAY, "off"], ...daily(NIGHT, 22, 31, "on", "off", { n: 4 })]; // known since Saturday afternoon
  const m = tiny({ now: NIGHT, areas: AREAS, things: { "person.sam": ["Sam", null, {}, "home"], ...LOCK, [e]: [...WINDOW, "on", NIGHT - 3.5 * H] }, history: { [e]: three } }), s = m.tell();
  assert.deepEqual([s.tone, text(s.hero), s.because], ["note", "The bedroom window is still open.", "Open at this hour on 3 of the last 3 nights."]);
});

test("a garage door by its class alone, whatever it is called, is never let off", () => {
  const s = atNight("binary_sensor.workshop", ["Workshop door", "garage", { device_class: "garage_door" }]).tell();
  assert.deepEqual([s.tone, text(s.hero)], ["note", "The workshop door is still open."]);
});

test("in an empty house, open on six of the ten earlier days is not “as usual”: seven in ten", () => {
  const door = { "binary_sensor.bedroom_door": INSIDE["binary_sensor.bedroom_door"] }, days = [1, 2, 3, 4, 5, 6]; // open on those, shut on the other four
  const rows = [[DAYTIME - 30 * DAY, "off"], ...daily(DAYTIME, 6, 30, "on", "off", { skip: (k) => k > 0 && !days.includes(k) })];
  const m = empty(door, { "binary_sensor.bedroom_door": rows }), u = m.world.byKey.get("binary_sensor.bedroom_door"), d = emptyLike(m.world, u, DAYTIME, DAYTIME - 5.5 * H);
  assert.deepEqual([d.days, d.on, mostly(d, 3)], [10, 6, false]);
  assert.equal(text(m.tell().hero), "The bedroom door is still open, and nobody’s home.");
});

test("a fridge door that is only ever open for two minutes, and whose sensor died open, is still not kept as a house door's would be", () => {
  const quick = Array.from({ length: 9 }, (_, i) => NOW - (9 - i) * DAY - 5 * H).flatMap((t) => [[t, "on"], [t + 120, "off"]]);
  const m = tiny({ areas: AREAS, things: { "person.sam": ["Sam", null, {}, "home"], ...LOCK, "binary_sensor.fridge": ["Fridge door", "kitchen", { device_class: "door" }, "unavailable", NOW - 2 * H] }, history: { "binary_sensor.fridge": [[NOW - 30 * DAY, "off"], ...quick, [NOW - 3 * H, "on"]] } });
  const s = m.tell();
  assert.deepEqual([s.tone, text(s.hero), s.blind], ["calm", "All is well.", false]);
});
