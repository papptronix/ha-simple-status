// The engine's rules on small made-up homes: what a danger, a person, a gap or a name does to the words.
import test from "node:test";
import assert from "node:assert/strict";
import { DAY, NOW, tiny } from "./helpers.mjs";
import { text } from "../src/say.js";
import { norm } from "../src/world.js";

const H = 3600, LONG = NOW - 30 * DAY, MID = NOW - 23.5 * H; // NOW: Tuesday 11:30 PM; MID: its local midnight
const row = (s, name) => s.checked.find((r) => r.name === name);
const label = (m, key) => m.world.byKey.get(key).label;
const sam = (state = "home", at) => ({ "person.sam": ["Sam", null, {}, state, at] });

// T1
test("dangers are ranked: smoke before water, both named, and the water button only under a headline that names the water", () => {
  const things = { ...sam(), "valve.main": ["Main water", null, {}, "open"],
    "binary_sensor.basement_leak": ["Basement leak", "basement", { device_class: "moisture" }, "on", NOW - 600],
    "binary_sensor.kitchen_smoke": ["Kitchen smoke", "kitchen", { device_class: "smoke" }, "on", NOW - 120] };
  const areas = { basement: "Basement", kitchen: "Kitchen", hall: "Hall" }, options = { water_valve: "valve.main" };
  const s = tiny({ areas, options, things }).tell();
  assert.equal(text(s.hero), "Smoke in the kitchen, and water in the basement.");
  assert.equal(s.go.label, "Shut off the water");
  assert.deepEqual(s.alarm.map((a) => a.group), ["smoke", "moisture"]);
  // Carbon monoxide, smoke and water: the first two kinds are named, and the water is not, so no water button under them.
  const three = tiny({ areas, options, things: { ...things, "binary_sensor.hall_co": ["Hall CO detector", "hall", { device_class: "carbon_monoxide" }, "on", NOW - 30] } }).tell();
  assert.equal(text(three.hero), "Carbon monoxide in the hall, smoke in the kitchen, and 1 more.");
  assert.equal(three.go, null);
  // Two of one kind: the one that began first leads.
  const two = tiny({ areas, options, things: { ...sam(), "valve.main": ["Main water", null, {}, "open"],
    "binary_sensor.a": ["Sink leak", "kitchen", { device_class: "moisture" }, "on", NOW - 60], "binary_sensor.b": ["Basement leak", "basement", { device_class: "moisture" }, "on", NOW - 900] } }).tell();
  assert.equal(text(two.hero), "Water in the basement, and 1 more.");
});

// T2
test("an alarm always says where, and names keep their letters", () => {
  const leak = (name, area, state = "off") => [name, area, { device_class: "moisture" }, state, NOW - 120];
  const areas = { kitchen: "Kitchen", up: "Upstairs Bathroom", garage: "Garage", hall: "Hallway", mom: "Mom's Office", kids: "Kids' Room", cafe: "Café" };
  const m = tiny({ areas, things: { ...sam(),
    "binary_sensor.l1": leak("Water Leak Sensor", "kitchen"), "binary_sensor.l2": leak("Water Leak Sensor", "up", "on"),
    "binary_sensor.wh": leak("Water Heater Leak", "garage"), "binary_sensor.co": ["Hallway CO", "hall", { device_class: "carbon_monoxide" }, "off"],
    "binary_sensor.s1": leak("Sink leak", "kitchen"), "binary_sensor.s2": leak("Sink leak", "up"),
    "lock.sam": ["Sam's Door", null, {}, "locked"], "lock.smart": ["Smart Lock", null, {}, "locked"], "lock.back": ["Back", null, {}, "locked"],
    "lock.f1": ["Front door", "kitchen", {}, "locked"], "lock.f2": ["Front door", "garage", {}, "locked"],
    "light.mom": ["Desk", "mom", {}, "off"], "light.kids": ["Lamp", "kids", {}, "off"], "light.cafe": ["Pendant", "cafe", {}, "off"] } });
  assert.equal(text(m.tell().hero), "Water in the upstairs bathroom.", "a stock name says nothing: the room does");
  assert.equal(label(m, "binary_sensor.wh"), "the garage water heater", "the room is always said");
  assert.equal(label(m, "binary_sensor.co"), "the hallway");
  assert.deepEqual([label(m, "binary_sensor.s1"), label(m, "binary_sensor.s2")], ["the kitchen sink", "the upstairs bathroom sink"], "one name in two rooms: told apart by the room");
  assert.equal(label(m, "lock.sam"), "Sam’s door", "someone's own door takes no “the”");
  assert.equal(label(m, "lock.smart"), "the smart lock");
  assert.equal(label(m, "lock.back"), "the back door");
  assert.deepEqual([label(m, "lock.f1"), label(m, "lock.f2")], ["the kitchen front door", "the garage front door"]);
  assert.deepEqual([label(m, "lights:mom"), m.world.byKey.get("lights:mom").place], ["Mom’s office lights", "Mom’s office"]);
  assert.equal(label(m, "lights:kids"), "the kids’ room lights");
  assert.equal(label(m, "lights:cafe"), "the café lights");
  assert.equal(norm("Zoë’s Room"), "zoë’s room");
});

// T3
test("a hush given while someone was home does not cover the house left empty later", () => {
  const m = tiny({ things: { ...sam("not_home", NOW - H), "lock.back": ["Back door", null, {}, "unlocked", NOW - 2.5 * H] }, history: { "lock.back": [[LONG, "locked"]], "person.sam": [[LONG, "home"]] } });
  const said = (at) => m.tell(NOW, { hush: { "lock.back": { at, until: NOW + 6 * H } } });
  assert.equal(text(said(NOW - 1.5 * H).hero), "The back door is still unlocked, and nobody’s home.", "hushed at home, then everyone left");
  assert.equal(said(NOW - 0.5 * H).tone, "calm", "hushed with nobody home: it holds");
});

// T4
test("back from a silence in the state it had: the same stretch, for more than; a longer silence is a new stretch", () => {
  const hist = (gap) => ({ "lock.back": [[LONG, "locked"], [NOW - 4 * H, "unlocked"], [NOW - 2 * 60 - gap, "unavailable"]], "person.sam": [[LONG, "home"], [NOW - 5 * H, "not_home"]] });
  const m = tiny({ things: { ...sam("not_home", NOW - 5 * H), "lock.back": ["Back door", null, {}, "unlocked", NOW - 120] }, history: hist(40 * 60) });
  const s = m.tell();
  assert.equal(text(s.hero), "The back door is still unlocked, and nobody’s home.");
  assert.equal(s.loose[0].reason, "Unlocked for more than 4 h; nobody is home.");
  const u = m.world.byKey.get("lock.back");
  assert.deepEqual(m.world.overlap(u, NOW - 50 * 60, NOW), { known: 600, on: 600 }, "the silence is still unknown time for the habits");
  const a = tiny({ things: { ...sam("not_home", NOW - 20 * H), "lock.back": ["Back door", null, {}, "unlocked", NOW - 120] },
    history: { "lock.back": [[LONG, "locked"], [NOW - 20 * H, "unlocked"], [NOW - 13 * H, "unavailable"]], "person.sam": [[LONG, "not_home"]] } }).world;
  assert.equal(a.active(a.byKey.get("lock.back"), NOW).since, NOW - 120, "a silence of 13 h: a new stretch");
});

// T5
test("a change stamped by a clock ahead of this one is seen at once", () => {
  const m = tiny({ areas: { kitchen: "Kitchen" }, things: { ...sam(), "binary_sensor.sink": ["Kitchen sink", "kitchen", { device_class: "moisture" }, "off"] } });
  m.world.push("binary_sensor.sink", "on", NOW + 90);
  assert.equal(text(m.tell().hero), "Water at the kitchen sink.");
  m.world.push("binary_sensor.sink", "off", NOW + 95); // and the next change, in the same moment
  assert.equal(m.tell().tone, "calm");
  const ahead = tiny({ things: { ...sam(), "binary_sensor.sink": ["Sink", null, { device_class: "moisture" }, "on", NOW + 60] }, history: { "binary_sensor.sink": [[LONG, "off"], [NOW + 60, "on"]] } });
  assert.equal(ahead.tell().tone, "alarm");
  // Told when it arrived (as keepUp knows): taken from then on.
  const w = tiny({ things: { ...sam(), "lock.back": ["Back door", null, {}, "locked"] } }).world;
  w.push("lock.back", "unlocked", NOW + 90, NOW + 5);
  w.tick(NOW + 60);
  assert.equal(w.active(w.byKey.get("lock.back"), NOW + 60).since, NOW + 5);
});

// T6
test("once worth a word, it stays so while it is still uncommon for the hour (not only in the minutes after each hour)", () => {
  const hist = [[NOW - 12 * DAY, "off"]];
  for (const k of [6, 3]) hist.push([MID - k * DAY + 21.43 * H, "on"], [MID - k * DAY + 23 * H, "off"]); // on from 9:26 PM on 2 of the days
  const m = tiny({ areas: { office: "Office" }, things: { ...sam(), "light.office": ["Office", "office", {}, "on", MID + 20.5 * H] }, history: { "light.office": hist, "person.sam": [[LONG, "home"]] } });
  const heroes = [];
  for (let t = MID + 21 * H; t <= MID + 22.5 * H; t += 600) heroes.push(text(m.tell(t).hero));
  assert.deepEqual([...new Set(heroes)], ["The office lights are still on."]);
});

// T7
test("the nobody-home wait counts from the last one leaving, not from when the door opened", () => {
  const m = (left) => tiny({ options: { night: [2, 3] }, areas: { garage: "Garage" }, things: { ...sam("not_home", NOW - left),
    "cover.garage": ["Garage Door", "garage", { device_class: "garage", supported_features: 3 }, "open", NOW - 600] }, history: { "cover.garage": [[LONG, "closed"]], "person.sam": [[LONG, "home"]] } }).tell();
  assert.equal(m(30).tone, "calm", "left 30 s ago while the door closes behind the car");
  assert.equal(text(m(360).hero), "The garage door is open, and nobody’s home.");
  const tv = (left) => tiny({ options: { night: [2, 3] }, areas: { den: "Den" }, things: { ...sam("not_home", NOW - left), "media_player.tv": ["Den TV", "den", { device_class: "tv", supported_features: 256 }, "on", NOW - 2 * H] }, history: { "media_player.tv": [[LONG, "off"]], "person.sam": [[LONG, "home"]] } }).tell();
  assert.equal(tv(60).tone, "calm");
  assert.equal(text(tv(600).hero), "The TV is still on in the den, and nobody’s home.");
});

// T8
test("people are home, out, or cannot be told", () => {
  const who = (a, b) => (tiny({ things: { "person.alex": ["Alex", null, {}, a, NOW - 3 * H], "person.sam": ["Sam", null, {}, b, NOW - 3 * H] } }).tell()).people;
  assert.equal(who("unknown", "home"), "Sam is home; where Alex is cannot be told.");
  assert.equal(who("unknown", "unavailable"), "Who is home cannot be told.");
  assert.equal(who("not_home", "unknown"), "Alex is out; where Sam is cannot be told.");
  assert.equal(who("not_home", "home"), "Sam is home, Alex is out.");
});

// T9
test("nobody home for days says the day, and before the history begins says no time at all", () => {
  const away = (rows) => (tiny({ things: sam("not_home", rows[rows.length - 1][0]), history: { "person.sam": rows } }).tell()).people;
  assert.equal(away([[LONG, "home"], [NOW - 3 * DAY - H, "not_home"]]), "Nobody’s been home since Saturday.");
  assert.equal(away([[LONG, "home"], [NOW - DAY - H, "not_home"]]), "Nobody’s been home since yesterday 10:30 PM.");
  assert.equal(away([[LONG, "home"], [NOW - H, "not_home"]]), "Nobody’s been home since 10:30.");
  assert.equal(away([[NOW - 10 * DAY, "not_home"]]), "Nobody’s been home for more than 10 days.");
});

// T10
test("lights in more than two rooms: the reason only when it is true of every one", () => {
  const rows = (from, to) => { const r = [[LONG, "off"]]; for (let k = 11; k >= 1; k--) r.push([MID - k * DAY + from * H, "on"], [MID - k * DAY + to * H, "off"]); return r; };
  const at = MID + 19.2 * H, things = { ...sam() }, history = {};
  for (const r of ["den", "hall", "loft"]) { things[`light.${r}`] = [r, r, {}, "on", MID + 16.5 * H]; history[`light.${r}`] = rows(18, 19); }
  const areas = { den: "Den", hall: "Hall", loft: "Loft", attic: "Attic" };
  assert.equal(text(tiny({ areas, things, history }).tell(at).hero), "Lights are on in 3 rooms longer than usual.");
  const mixed = tiny({ areas, things: { ...things, "light.attic": ["attic", "attic", {}, "on", MID + 16.5 * H] }, history: { ...history, "light.attic": [[LONG, "off"]] } }).tell(at);
  assert.equal(text(mixed.hero), "Lights are on in 4 more rooms than usual.", "a count of some never reads as all that are on");
});

// T11
test("windows are windows", () => {
  const things = { ...sam("not_home", NOW - 5 * H), "binary_sensor.front": ["Front door", null, { device_class: "door" }, "off"] };
  for (const r of ["bedroom", "den", "loft", "kitchen"]) things[`binary_sensor.${r}`] = [`${r} window`, null, { device_class: "window" }, "on", NOW - 3 * H];
  const s = tiny({ things }).tell();
  assert.equal(text(s.hero), "4 windows are still open, and nobody’s home.");
  assert.match(row(s, "Secure").text, /^1 of 5 doors and windows closed/);
  assert.equal(row(s, "Seen").text, "all 5 door and window sensors connected");
  const mixed = tiny({ things: { ...things, "binary_sensor.kitchen": ["kitchen door", null, { device_class: "door" }, "on", NOW - 3 * H] } }).tell();
  assert.equal(text(mixed.hero), "3 windows and a door are still open, and nobody’s home.");
  const two = tiny({ things: { ...sam(), "binary_sensor.a": ["Bedroom window", null, { device_class: "window" }, "off"], "binary_sensor.b": ["Den window", null, { device_class: "window" }, "off"] } }).tell();
  assert.equal(row(two, "Secure").text, "2 windows closed");
});

// T12, N3
test("a receiver by a TV is said while the TV is off; a TV on its home screen is on; a robot going home is not cleaning", () => {
  const room = (tv, avr) => tiny({ areas: { living: "Living Room" }, things: { ...sam("not_home", NOW - 5 * H),
    "media_player.tv": ["Living TV", "living", { device_class: "tv", supported_features: 256 }, tv, NOW - 2 * H],
    "media_player.avr": ["Denon AVR", "living", { device_class: "receiver", supported_features: 256 }, avr, NOW - 2 * H] },
  history: { "media_player.avr": [[LONG, "off"]], "media_player.tv": [[LONG, "off"]], "person.sam": [[LONG, "home"]] } }).tell();
  assert.equal(text(room("off", "playing").hero), "Music is still playing in the living room, and nobody’s home.");
  assert.equal(text(room("on", "playing").hero), "The TV is still on in the living room, and nobody’s home.", "with the TV on it is the TV's sound");
  assert.equal(text(room("idle", "off").hero), "The TV is still on in the living room, and nobody’s home.");
  assert.equal(room("standby", "idle").tone, "calm", "a box on its home screen does not tell whether the screen is on");
  const robot = tiny({ things: { ...sam(), "vacuum.r": ["Robo", null, { supported_features: 16 }, "returning", NOW - 60] } }).tell();
  assert.equal(text(robot.body), "The robot is heading back.");
});

// truth-MISSED-1
test("a lock stuck locking or a door stuck closing is not locked or closed", () => {
  const s = tiny({ areas: { garage: "Garage" }, things: { ...sam("not_home", NOW - 5 * H),
    "lock.back": ["Back door", null, {}, "locking", NOW - 2 * H], "cover.garage": ["Garage door", "garage", { device_class: "garage" }, "closing", NOW - 2 * H] },
  history: { "lock.back": [[LONG, "locked"], [NOW - 3 * H, "unlocked"]], "cover.garage": [[LONG, "closed"], [NOW - 3 * H, "open"]], "person.sam": [[LONG, "home"]] } }).tell();
  assert.equal(s.tone, "note");
  assert.deepEqual(s.loose.map((l) => l.key).sort(), ["cover.garage", "lock.back"]);
  assert.deepEqual(s.proof, []);
});

// S1, safety-MISSED-1
test("a guarded room: no group switches it from another room, a guard that does not answer still guards, and music is not paused there", () => {
  const T0 = NOW - 10 * DAY;
  const home = (guard, more = {}) => tiny({ areas: { hall: "Hall", nursery: "Nursery" }, options: { protect: [{ entity: "input_boolean.baby", areas: ["nursery"] }] },
    things: { ...sam(), "input_boolean.baby": ["Baby asleep", null, {}, guard], "light.hall": ["Hall light", "hall", {}, "off", T0], "light.nursery": ["Nursery light", "nursery", {}, "on", NOW - H],
      "light.upstairs": ["Upstairs", "hall", { entity_id: ["light.hall", "light.nursery"] }, "on", NOW - H], ...more },
    history: { "light.hall": [[T0, "off"]], "light.nursery": [[T0, "off"], [NOW - H, "on"]], "light.upstairs": [[T0, "off"], [NOW - H, "on"]] } });
  const m = home("on");
  assert.deepEqual(m.world.byKey.get("lights:hall").ents, ["light.hall"], "the group holds a light the card keeps: it is left out");
  assert.equal(text(m.tell().hero), "The nursery lights are still on.");
  assert.equal(m.tell().go, null);
  assert.equal(home("unavailable").tell().go, null, "a guard that does not answer may be on");
  assert.equal(home("off").tell().go.label, "Turn off the nursery lights");
  const zone = home("off", { "light.zone": ["Upstairs zone", "hall", { entity_id: [], is_hue_group: true, hue_type: "zone" }, "on", NOW - H] });
  assert.equal(zone.world.byKey.get("lights:hall").ents.includes("light.zone"), false);
  const night = NOW + 2.5 * H, speaker = { "media_player.nursery": ["Nursery speaker", "nursery", { device_class: "speaker", supported_features: 1 }, "playing", night - 1800] };
  const sp = tiny({ now: night, areas: { nursery: "Nursery" }, options: { protect: [{ entity: "input_boolean.baby", areas: ["nursery"] }] },
    things: { ...sam(), "input_boolean.baby": ["Baby asleep", null, {}, "on"], ...speaker }, history: { "media_player.nursery": [[night - 12 * DAY, "idle"]] } }).tell();
  assert.equal(text(sp.hero), "Music is still playing in the nursery.");
  assert.equal(sp.go, null);
});

// S5
test("a silenced leak keeps its shut-off while the valve can still be shut", () => {
  const m = tiny({ areas: { kitchen: "Kitchen" }, options: { water_valve: "valve.main" }, things: { ...sam(), "valve.main": ["Main water", null, {}, "open"],
    "binary_sensor.sink": ["Kitchen sink leak", "kitchen", { device_class: "moisture" }, "on", NOW - 300] }, history: { "binary_sensor.sink": [[LONG, "off"]] } });
  for (const until of [NOW + 540, 0]) {
    const s = m.tell(NOW, { hush: { "binary_sensor.sink": { at: NOW - 60, until } } });
    assert.equal(text(s.hero), "Water at the kitchen sink, silenced.");
    assert.equal(s.go?.label, "Shut off the water");
  }
});

// ---- What the second look found ----------------------------------------------------------------------------------

test("a danger sensor named after its kind says the room, and one named after a thing says the room too", () => {
  const alarm = (name, area, cls = "moisture", state = "on") => [name, area, { device_class: cls }, state, NOW - 120];
  const areas = { kitchen: "Kitchen", hall: "Hallway", garage: "Garage", laundry: "Laundry" };
  const one = (name, area, cls) => text(tiny({ areas, things: { ...sam(), "binary_sensor.x": alarm(name, area, cls) } }).tell().hero);
  assert.equal(one("Smoke and CO Alarm", "hall", "smoke"), "Smoke in the hallway.");
  assert.equal(one("Smoke & CO Alarm 2", "hall", "smoke"), "Smoke in the hallway.");
  assert.equal(one("Water Sensor", "kitchen"), "Water in the kitchen.");
  assert.equal(one("Water Detector", "kitchen"), "Water in the kitchen.");
  assert.equal(one("Flood Sensor", "kitchen"), "Water in the kitchen.");
  assert.equal(one("Kitchen Leak Sensor Water leak detected", "kitchen"), "Water in the kitchen.");
  assert.equal(one("Smoke and Heat Alarm", "hall", "smoke"), "Smoke in the hallway.");
  assert.equal(one("Sink leak", "kitchen"), "Water at the kitchen sink.", "a thing in a room: the room is said with it");
  assert.equal(one("Water Heater Leak Sensor", "garage"), "Water at the garage water heater.", "the water of a water heater is not the kind word");
  assert.equal(one("Heat Pump Leak Sensor", "garage"), "Water at the garage heat pump.");
  assert.equal(one("Upstairs Smoke Alarm", "hall", "smoke"), "Smoke at the upstairs hallway.");
  assert.equal(one("Kitchen Sink Leak", "laundry"), "Water at the kitchen sink.", "a name that says a room of the home is left as it is");
  assert.equal(one("Sink leak", null), "Water at the sink.");
  assert.equal(one("Water Leak Sensor", null), "Water at the water leak sensor.", "nothing else is known of it");
  // The label also reads right where a sensor is named for itself.
  const quiet = tiny({ areas, things: { ...sam(), "binary_sensor.x": ["Sink leak", "kitchen", { device_class: "moisture" }, "unavailable", NOW - 2 * H] }, history: { "binary_sensor.x": [[LONG, "off"]] } }).tell();
  assert.match(text(quiet.body), /The kitchen sink sensor has not answered since/);
});

test("someone's own room takes no “the”; a room that is nobody's in particular keeps it; apostrophes do not hide a room", () => {
  const areas = { c: "Children's Room", m: "Master's Bedroom", s: "Sam's Room", k: "Kids' Room" };
  const m = tiny({ areas, things: { ...sam(), "light.c": ["Lamp", "c", {}, "off"], "light.m": ["Lamp", "m", {}, "off"], "light.s": ["Lamp", "s", {}, "off"],
    "media_player.k": ["Kids Room TV", null, { device_class: "tv" }, "off"] } });
  assert.deepEqual([label(m, "lights:c"), label(m, "lights:m"), label(m, "lights:s")], ["the children’s room lights", "the master’s bedroom lights", "Sam’s room lights"]);
  assert.equal(m.world.byKey.get("media_player.k").area, "k", "“Kids Room TV” is in the “Kids' Room”");
});

test("a lock and its contact by one name are one door: in no room, on one device; in two rooms they stay two", () => {
  const door = (lockArea, contactArea, device = {}) => tiny({ areas: { kitchen: "Kitchen", garage: "Garage" }, device, things: { ...sam("not_home", NOW - 5 * H),
    "lock.back": ["Back door", lockArea, {}, "unlocked", NOW - 2 * H], "binary_sensor.back": ["Back door", contactArea, { device_class: "door" }, "on", NOW - 2 * H] } }).tell();
  assert.equal(text(door("kitchen", null).hero), "The back door is still open, and nobody’s home.", "the contact is in no room: the same door");
  assert.equal(text(door(null, "garage").hero), "The back door is still open, and nobody’s home.");
  assert.equal(text(door("kitchen", "kitchen").hero), "The back door is still open, and nobody’s home.");
  assert.equal(text(door("kitchen", "garage", { "lock.back": "d1", "binary_sensor.back": "d1" }).hero), "The back door is still open, and nobody’s home.", "one device");
  assert.equal(text(door("kitchen", "garage").hero), "The kitchen back door is still unlocked, and the garage back door is still open, and nobody’s home.", "two rooms, two devices: both are said");
});

test("lights left on all night stay a loose end for as long as they are uncommon for the hour", () => {
  const hist = [[NOW - 12 * DAY, "off"]];
  for (const k of [6, 3]) hist.push([MID - k * DAY + 21.43 * H, "on"], [MID - k * DAY + 30 * H, "off"]); // on 2 of the days, from 9:26 PM until 6 the next morning
  const now = MID + 30 * H; // 6 AM the next morning
  const m = tiny({ now, areas: { office: "Office" }, things: { ...sam("home", LONG), "light.office": ["Office", "office", {}, "on", MID + 20.5 * H] }, history: { "light.office": hist, "person.sam": [[LONG, "home"]] } });
  const tones = [];
  for (let t = MID + 21 * H; t <= MID + 29.5 * H; t += 900) tones.push(m.tell(t).tone);
  assert.deepEqual([...new Set(tones)], ["note"], "from 9 PM to 5:30 AM, not only for six hours");
  assert.equal(m.tell(MID + 20.75 * H).tone, "calm", "and not before it was worth a word");
});

test("a lock on its way or jammed is “not locked”, never “unlocked” by someone", () => {
  const lock = (state, name = "Back door") => tiny({ things: { ...sam("not_home", NOW - 5 * H), "lock.back": [name, null, {}, state, NOW - 2 * H] }, history: { "lock.back": [[LONG, "locked"]], "person.sam": [[LONG, "home"]] } }).tell();
  const stuck = lock("locking");
  assert.equal(text(stuck.hero), "The back door is still not locked, and nobody’s home.");
  assert.deepEqual([text(stuck.hero), stuck.why], ["The back door is still not locked, and nobody’s home.", "For 2 h."]);
  assert.match(row(stuck, "Secure").text, /back door not locked/);
  assert.equal(text(lock("jammed").hero), "The back door lock is still jammed, and nobody’s home.");
  assert.equal(text(lock("jammed", "Smart Lock").hero), "The smart lock is still jammed, and nobody’s home.");
  assert.equal(text(lock("jammed").hero), "The back door lock is still jammed, and nobody’s home.");
  assert.equal(text(lock("unlocked").hero), "The back door is still unlocked, and nobody’s home.");
});

test("gates are gates, and the sensors are called what they are", () => {
  const things = { ...sam("not_home", NOW - 5 * H) };
  for (const r of ["north", "south", "east", "west"]) things[`cover.${r}`] = [`${r} gate`, null, { device_class: "gate" }, "open", NOW - 3 * H];
  assert.equal(text(tiny({ things }).tell().hero), "4 gates are still open, and nobody’s home.");
  const one = tiny({ things: { ...sam(), "binary_sensor.w": ["Bedroom window", null, { device_class: "window" }, "off"] } }).tell();
  assert.equal(row(one, "Seen").text, "the one window sensor is connected");
  const safe = tiny({ things: { ...sam(), "binary_sensor.s": ["Hall smoke", null, { device_class: "smoke" }, "off"], "binary_sensor.t": ["Den smoke", null, { device_class: "smoke" }, "off"] } }).tell();
  assert.equal(row(safe, "Seen").text, "both safety sensors connected");
});

test("a danger back from a silence says “more than”, and one from before the history says no time", () => {
  const leak = (history, changed) => tiny({ things: { ...sam(), "binary_sensor.sink": ["Sink", null, { device_class: "moisture" }, "on", changed] }, history: { "binary_sensor.sink": history } }).tell();
  assert.equal(text(leak([[LONG, "off"], [NOW - 3 * H, "on"], [NOW - 2 * H, "unavailable"]], NOW - 60).body).split(".")[0], "More than 3 h ago");
  assert.equal(text(leak([], NOW - 40 * DAY).body).split(".")[0], "Some time ago");
  assert.equal(text(leak([[LONG, "off"]], NOW - 300).body).split(".")[0], "5 min ago");
});
