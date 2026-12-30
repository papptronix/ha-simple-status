// More printed names are words: each lit room, a thing that does not answer, and what can wait. No new words on the
// screen: the same sentence, more of it under a finger.
import test from "node:test";
import assert from "node:assert/strict";
import { daily, DAY, NOW, tiny } from "./helpers.mjs";
import { advance, buttons, caption, card, clock, disconnect, flush, frame, press, slot, tap, top } from "./helpers-card.mjs";
import { act, makeHome, OPTIONS } from "../demo/home.js";
import { text } from "../src/say.js";
import { touch } from "../src/touch.js";

const H = 3600, MIN = 60, LONG = NOW - 30 * DAY; // NOW: Tuesday 11:30 PM
const on = (n, r) => [n, r, {}, "on"];
/** On every evening from this hour (and so tonight): lights as usual. */
const evenings = (...from) => Object.fromEntries(from.map(([e, h]) => [e, [[LONG, "off"], ...daily(NOW, h, 24, "on", "off")]]));
const words = (parts) => parts.filter((p) => p.k).map((p) => [p.t, p.k]);
const amiss = (parts) => parts.filter((p) => p.no).map((p) => p.t).join(""); // what a row of what was checked says is not as it should be
const row = (s, name) => s.checked.find((r) => r.name === name);
const ROOMS = { a: "Bedroom", b: "Garage", c: "Hall", d: "Kitchen", e: "Den", f: "Office" };

// ---- Each lit room ---------------------------------------------------------------------------------------------

test("lights on in one or two rooms: each room is a word, and touching it is that room's own “Turn off”, in one tap", () => {
  const m = tiny({ areas: ROOMS, things: { "light.a": on("Bedroom", "a"), "light.b": on("Garage", "b") }, history: evenings(["light.a", 22.5], ["light.b", 22 + 1 / 6]) }), s = m.tell(), hass = { states: m.states };
  assert.equal(text(s.body), "Lights are on in the bedroom and the garage.", "not a word more or less than before");
  assert.deepEqual(words(s.body), [["bedroom", "lights:a"], ["garage", "lights:b"]], "the name is the part a finger can reach");
  const one = touch(m.world, s, "lights:b", NOW, hass);
  assert.deepEqual([one.title, one.text, one.open], ["Garage lights", "on since 10:10", null]);
  assert.deepEqual(one.keys.map((k) => [k.label, k.ask, k.quiet, k.calls]), [["Turn off", false, true, [{ how: "off", key: "lights:b", entity: "lights:b", ask: false, name: "the garage lights" }]]]);
  assert.deepEqual(touch(m.world, s, "lit", NOW, hass).keys.map((k) => [k.label, k.calls.length]), [["Turn all off", 2]], "both together is still there for the row that counts them");

  const alone = tiny({ areas: ROOMS, things: { "light.d": on("Kitchen", "d") } }), t = alone.tell();
  assert.equal(text(t.body), "Lights are on in the kitchen.");
  assert.deepEqual(words(t.body), [["kitchen", "lights:d"]]);
  assert.deepEqual(touch(alone.world, t, "lights:d", NOW, { states: alone.states }).keys.map((k) => k.label), ["Turn off"]);
  // A room that is somebody's own takes no "the": all of its name is the word.
  const own = tiny({ areas: { a: "Sam’s room" }, things: { "light.a": on("Lamp", "a") } }).tell();
  assert.deepEqual([text(own.body), words(own.body)], ["Lights are on in Sam’s room.", [["Sam’s room", "lights:a"]]]);
});

test("a room a guard protects is named and never gets a button", () => {
  const m = tiny({ areas: { a: "Nursery", b: "Den" }, options: { protect: [{ entity: "input_boolean.nap", areas: ["a"] }] }, things: { "input_boolean.nap": ["Nap", null, {}, "on"], "light.a": on("Nursery", "a"), "light.b": on("Den", "b") }, history: evenings(["light.a", 22.5], ["light.b", 22.5]) });
  const s = m.tell(), hass = { states: m.states }, baby = touch(m.world, s, "lights:a", NOW, hass);
  assert.deepEqual(words(s.body), [["nursery", "lights:a"], ["den", "lights:b"]]);
  assert.deepEqual([baby.title, baby.text, baby.keys], ["Nursery lights", "on since 10:30; not switched from here just now", []]);
  assert.deepEqual(touch(m.world, s, "lights:b", NOW, hass).keys.map((k) => k.calls.map((c) => c.entity)), [["lights:b"]]);
});

test("three rooms or more: “3 rooms” is one word as before, and each name in its line is that room's own", () => {
  const m = tiny({ areas: ROOMS, things: { "light.c": on("Hall", "c"), "light.d": on("Kitchen", "d"), "light.e": on("Den", "e") }, history: evenings(["light.c", 22.5], ["light.d", 21.5], ["light.e", 22.5]) }), s = m.tell(), hass = { states: m.states };
  assert.equal(text(s.body), "Lights are on in 3 rooms.");
  assert.deepEqual(words(s.body), [["3 rooms", "lit"]]);
  const all = touch(m.world, s, "lit", NOW, hass);
  assert.deepEqual([all.title, all.text, all.keys[0].label, all.keys[0].ask, all.keys[0].calls.length], ["Lights", "hall, kitchen, den", "Turn all off", true, 3]);
  assert.deepEqual(all.words, [{ t: "hall", k: "lights:c" }, ", ", { t: "kitchen", k: "lights:d" }, ", ", { t: "den", k: "lights:e" }]);
  const one = touch(m.world, s, "lights:d", NOW, hass);
  assert.deepEqual([one.title, one.text, one.keys.map((k) => [k.label, k.ask, k.calls.map((c) => c.entity)])], ["Kitchen lights", "on since 9:30", [["Turn off", false, ["lights:d"]]]]);

  // More than four: the fifth is still only reached by "Turn all off", and "and 2 more" is no word.
  const many = tiny({ areas: ROOMS, things: Object.fromEntries(Object.entries(ROOMS).map(([id, n]) => [`light.${id}`, on(n, id)])) }), t = many.tell();
  const six = touch(many.world, t, "lit", NOW, { states: many.states });
  assert.equal(six.text, "bedroom, garage, hall, kitchen and 2 more");
  assert.deepEqual([words(six.words).length, six.words[six.words.length - 1]], [4, " and 2 more"]);
  // A lamp in no room is a place of its own, and its line opens its own page.
  const lamps = tiny({ areas: ROOMS, things: { "light.desk": on("Desk lamp", null), "light.c": on("Hall", "c"), "light.d": on("Kitchen", "d") }, history: evenings(["light.desk", 22.5], ["light.c", 22.5], ["light.d", 22.5]) }), l = lamps.tell();
  assert.equal(text(l.body), "Lights are on in 3 places.");
  const desk = touch(lamps.world, l, "light.desk", NOW, { states: lamps.states });
  assert.deepEqual([desk.title, desk.text, desk.open, desk.keys.map((k) => k.label)], ["Desk lamp", "on since 10:30", "light.desk", ["Turn off"]]);
  assert.equal(touch(lamps.world, l, "lights:a", NOW, { states: lamps.states }), null, "a room that is dark has nothing to touch");
});

// ---- A thing that does not answer --------------------------------------------------------------------------------

/** Sam is home; the front door's lock said `state` (from `since` seconds ago) and stopped answering `silent` seconds ago. */
const lock = (silent, { state = "locked", since = 5 * H, options, labels } = {}) => tiny({ areas: { hall: "Hall", kitchen: "Kitchen" }, options, labels, things: { "person.sam": ["Sam", null, {}, "home"],
  "lock.back": ["Back door", "kitchen", {}, "locked"],
  "lock.front": ["Front door", "hall", {}, "unavailable", NOW - silent] },
history: { "lock.front": [[LONG, "locked"], [NOW - since, state]], "person.sam": [[LONG, "home"]] } });

test("a thing that does not answer is a word: when it went silent, and its own page behind its name", () => {
  const m = lock(40 * MIN), s = m.tell(), hass = { states: m.states };
  assert.deepEqual([text(s.hero), text(s.body)], ["All seems well.", "The front door has not answered since 10:50 PM."]);
  assert.deepEqual(words(s.body), [["front door", "lock.front"]]);
  const one = touch(m.world, s, "lock.front", NOW, hass);
  assert.deepEqual(one, { title: "Front door", text: "not answering since 10:50 PM", open: "lock.front", keys: [] }, "nothing is offered: there is nothing the house can do");
  // In what was checked the same name is the same word; the row's words are as they were.
  assert.equal(row(s, "Secure").text, "back door locked, front door not answering");
  assert.deepEqual(words(row(s, "Secure").parts), [["front door", "lock.front"]]);
  assert.equal(text(row(s, "Secure").parts), row(s, "Secure").text);
  assert.equal(amiss(row(s, "Secure").parts), "front door not answering", "only that much of the row is a warning, not “back door locked”");
  assert.equal(touch(m.world, s, "lock.back", NOW, hass), null, "a lock that answers and is locked is no word");

  // Silent for ten minutes: not in the sentence yet, but said under what was checked, and a word there.
  const short = lock(10 * MIN), t = short.tell();
  assert.deepEqual([text(t.body), words(row(t, "Secure").parts)], ["", [["front door", "lock.front"]]]);
  assert.equal(touch(short.world, t, "lock.front", NOW, { states: short.states }).text, "not answering since 11:20 PM");
  // Days ago, as the sentence says it.
  const old = lock(2 * DAY + H, { since: 3 * DAY }), o = old.tell();
  assert.equal(text(o.body), "The front door has not answered since Sunday.");
  assert.equal(touch(old.world, o, "lock.front", NOW, { states: old.states }).text, "not answering since Sunday");
  // One that may be offline is never said not to answer, and is no word.
  const quiet = lock(40 * MIN, { options: { may_be_offline: ["sleepy"] }, labels: { "lock.front": ["sleepy"] } }), q = quiet.tell();
  assert.deepEqual([text(q.body), touch(quiet.world, q, "lock.front", NOW, { states: quiet.states })], ["", null]);
});

test("unlocked when it fell silent: the name in what was checked leads to the same line as the sentence's", () => {
  const m = lock(40 * MIN, { state: "unlocked" }), s = m.tell();
  assert.equal(text(s.hero), "The front door was unlocked when it stopped answering at 10:50 PM.");
  assert.deepEqual(words(row(s, "Secure").parts), [["front door", "lock.front"]]);
  const one = touch(m.world, s, "lock.front", NOW, { states: m.states });
  assert.deepEqual([one.text, one.keys.map((k) => k.label)], ["not answering since 10:50 PM; unlocked then", ["Snooze until 6 AM"]], "never “is unlocked”, and no “Lock”");
});

test("a leak sensor that does not answer is a word too, and two silent things are two words", () => {
  const m = tiny({ areas: { hall: "Hall", kitchen: "Kitchen" }, things: { "person.sam": ["Sam", null, {}, "home"],
    "binary_sensor.leak": ["Hall leak sensor", "hall", { device_class: "moisture" }, "unavailable", NOW - 40 * MIN],
    "binary_sensor.door": ["Kitchen door", "kitchen", { device_class: "door" }, "unavailable", NOW - 50 * MIN],
    "lock.front": ["Front door", "hall", {}, "locked"] },
  history: { "binary_sensor.leak": [[LONG, "off"]], "binary_sensor.door": [[LONG, "off"]] } }), s = m.tell(), hass = { states: m.states };
  assert.equal(text(s.body), "The kitchen door has not answered since 10:40 PM. The hall sensor has not answered since 10:50 PM.");
  assert.deepEqual(words(s.body), [["kitchen door", "binary_sensor.door"], ["hall sensor", "binary_sensor.leak"]]);
  assert.deepEqual(touch(m.world, s, "binary_sensor.leak", NOW, hass), { title: "Hall sensor", text: "not answering since 10:50 PM", open: "binary_sensor.leak", keys: [] });
  assert.deepEqual(words(row(s, "Safe").parts), [["hall", "binary_sensor.leak"]]);
  assert.deepEqual(words(row(s, "Secure").parts), [["kitchen door", "binary_sensor.door"]]);
});

test("what was checked: only what is not as it should be is a warning, and nothing is while all is as usual", () => {
  const home = (change) => tiny({ things: { "person.sam": ["Sam", null, {}, "home"], "lock.back": ["Back door", null, {}, "locked"], "lock.front": ["Front door", null, {}, "locked"],
    "binary_sensor.sink": ["Sink", null, { device_class: "moisture" }, "off"], "binary_sensor.tub": ["Tub", null, { device_class: "moisture" }, "off"], ...change } }).tell();
  assert.deepEqual(home({}).checked.map((r) => amiss(r.parts || [])), home({}).checked.map(() => ""));
  const open = home({ "lock.back": ["Back door", null, {}, "unlocked", NOW - 3 * H], "person.sam": ["Sam", null, {}, "not_home", NOW - 2 * H] }); // left unlocked, nobody home
  assert.equal(open.tone, "note");
  assert.deepEqual([row(open, "Secure").ok, amiss(row(open, "Secure").parts), amiss(row(open, "Safe").parts)], [false, "1 of 2 doors locked", ""]);
  const now = home({ "lock.back": ["Back door", null, {}, "unlocked", NOW - 60] }); // just unlocked, somebody home: nothing to worry about
  assert.deepEqual([row(now, "Secure").text, row(now, "Secure").ok, amiss(row(now, "Secure").parts)], ["1 of 2 doors locked", true, ""]);
});

// ---- What can wait -----------------------------------------------------------------------------------------------

test("for later: a low battery and a camera that is offline are words, each with its own page", () => {
  const m = tiny({ things: { "person.sam": ["Sam", null, {}, "home"], "lock.front": ["Front door", null, {}, "locked"],
    "sensor.remote_battery": ["Remote battery", null, { device_class: "battery", unit_of_measurement: "%" }, "8"],
    "camera.yard": ["Yard", null, {}, "unavailable", NOW - 3 * H] } }), s = m.tell(), hass = { states: m.states };
  assert.equal(s.later, "Remote battery 8 % · Yard camera offline since 8:30 PM");
  assert.deepEqual(words(s.wait), [["Remote battery", "sensor.remote_battery"], ["Yard camera", "camera.yard"]]);
  assert.equal(text(s.wait), s.later, "the row's words are as they were");
  assert.deepEqual(touch(m.world, s, "sensor.remote_battery", NOW, hass), { title: "Remote battery", text: "8 %", open: "sensor.remote_battery", keys: [] });
  assert.deepEqual(touch(m.world, s, "camera.yard", NOW, hass), { title: "Yard camera", text: "offline since 8:30 PM", open: "camera.yard", keys: [] });
  assert.equal(touch(m.world, s, "sensor.other_battery", NOW, hass), null);
  assert.equal(m.tell(NOW - H).wait.length, 0, "the past has no upkeep of the present");
});

// ---- On the card -------------------------------------------------------------------------------------------------

async function open(key, { change } = {}) {
  localStorage.clear();
  const made = makeHome(key), calls = [];
  if (change) change(made);
  clock.now = made.now; clock.perf = 100000;
  const el = card(OPTIONS);
  const hand = (h) => { made.hass = h; el.hass = h; frame(); };
  made.hass.callService = async (d, s, data) => { calls.push([d, s, data.entity_id]); hand({ ...made.hass, states: act(made.hass.states, d, s, data, clock.now) }); };
  hand(made.hass);
  await flush();
  const set = (e, state) => hand({ ...made.hass, states: { ...made.hass.states, [e]: { ...made.hass.states[e], state, last_changed: new Date(clock.now * 1000).toISOString(), last_updated: new Date(clock.now * 1000).toISOString() } } });
  return { el, made, calls, set, done: () => disconnect(el) };
}
const body = (c) => (top(c.el).match(/<p class="body">(.*?)<\/p>/) || [])[1] || "";
const plain = (html) => html.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n));
const wordsIn = (html) => [...html.matchAll(/data-act="word" data-k="([^"]+)"[^>]*>(.*?)<\/button>/g)].map((x) => [x[2], x[1]]);

test("on the card: one of two lit rooms is turned off by touching its name, and the other stays on", async () => {
  const c = await open("A");
  advance(5000);
  c.set("light.hall", "off"); advance(1000);
  assert.match(plain(body(c)), /Lights are on in the kitchen and the living room\.$/);
  assert.deepEqual(wordsIn(body(c)).slice(-2), [["kitchen", "lights:kitchen"], ["living room", "lights:living_room"]]);
  tap(c.el, "word", "lights:kitchen"); frame(); advance(1000);
  assert.match(caption(c.el), /^Kitchen lights on since \d+:\d\d$/);
  assert.deepEqual(buttons(c.el), ["Turn off"]);
  press(c.el, "Turn off"); await flush();
  assert.deepEqual(c.calls, [["light", "turn_off", ["light.kitchen"]]], "one tap, and only that room");
  assert.equal(caption(c.el), "Kitchen lights off, 7:40.");
  assert.match(plain(body(c)), /Lights are on in the living room\.$/);
  c.done();
});

test("on the card: under “3 rooms” each name in the line over the button is touched for its own “Turn off”", async () => {
  const c = await open("A");
  advance(5000);
  tap(c.el, "word", "lit"); frame(); advance(1000);
  assert.equal(caption(c.el), "Lights hall, kitchen, living room");
  assert.deepEqual(wordsIn(slot(c.el)), [["hall", "lights:hall"], ["kitchen", "lights:kitchen"], ["living room", "lights:living_room"]]);
  assert.deepEqual(buttons(c.el), ["Turn all off"]);
  tap(c.el, "word", "lights:hall"); frame(); advance(1000);
  assert.match(caption(c.el), /^Hall lights on since \d+:\d\d$/);
  assert.deepEqual(buttons(c.el), ["Turn off"]);
  press(c.el, "Turn off"); await flush();
  assert.deepEqual(c.calls, [["light", "turn_off", ["light.hall"]]]);
  assert.match(plain(body(c)), /Lights are on in the kitchen and the living room\.$/);
  // Back at "3 rooms" from one room: the word in the sentence is the way back to all of them.
  const d = await open("A");
  advance(5000);
  tap(d.el, "word", "lit"); frame(); tap(d.el, "word", "lights:kitchen"); frame(); advance(1000);
  assert.deepEqual(buttons(d.el), ["Turn off"]);
  tap(d.el, "word", "lit"); frame(); advance(1000);
  assert.deepEqual(buttons(d.el), ["Turn all off"]);
  assert.deepEqual(d.calls, []);
  d.done(); c.done();
});

/** The back door's lock stopped answering three hours ago, locked. */
const dead = (m) => {
  const t = m.now - 3 * H, iso = new Date(t * 1000).toISOString();
  m.ev["lock.back_door"].push([t, "unavailable"]);
  m.hass.states["lock.back_door"] = { ...m.hass.states["lock.back_door"], state: "unavailable", last_changed: iso, last_updated: iso };
};

test("on the card: a lock that does not answer is a word in the sentence and in what was checked, and its name opens its page", async () => {
  const c = await open("A", { change: dead });
  advance(5000);
  assert.match(plain(body(c)), /The back door has not answered since 4:40 PM\.$/);
  assert.deepEqual(wordsIn(body(c)).pop(), ["back door", "lock.back_door"]);
  tap(c.el, "word", "lock.back_door"); frame(); advance(1000);
  assert.equal(caption(c.el), "Back door not answering since 4:40 PM");
  assert.deepEqual(buttons(c.el), []);
  assert.match(slot(c.el), /<button class="u" data-act="open" data-k="lock\.back_door">Back door<\/button>/);
  tap(c.el, "open", "lock.back_door");
  assert.deepEqual(c.el.events.filter((e) => e.type === "hass-more-info").map((e) => e.detail.entityId), ["lock.back_door"]);
  tap(c.el, "word", "lock.back_door"); frame(); advance(1000);
  tap(c.el, "proof"); frame();
  assert.match(top(c.el), /<em>\?<\/em><span>front door locked, <span class="amiss"><button class="u n" data-act="word" data-k="lock\.back_door">back door<\/button> not answering<\/span> · garage door closed<\/span>/);
  tap(c.el, "word", "lock.back_door"); frame(); advance(1000);
  assert.equal(caption(c.el), "Back door not answering since 4:40 PM");
  assert.deepEqual(c.calls, [], "nothing is sent");
  c.done();
});

test("on the card: under “For later” the battery and the camera are words, and each name opens its own page", async () => {
  const c = await open("B");
  advance(5000);
  tap(c.el, "proof"); frame();
  const later = (top(c.el).match(/<li><em>·<\/em><span>(<button[^>]*sensor\.back_door_battery.*?)<\/span>/) || [])[1] || "";
  assert.equal(plain(later), "Back door battery 8 % · Side camera offline since 3:00 PM");
  assert.deepEqual(wordsIn(later), [["Back door battery", "sensor.back_door_battery"], ["Side camera", "camera.side"]]);
  tap(c.el, "word", "camera.side"); frame(); advance(1000);
  assert.equal(caption(c.el), "Side camera offline since 3:00 PM");
  assert.match(slot(c.el), /data-act="open" data-k="camera\.side"/);
  assert.deepEqual(buttons(c.el), []);
  tap(c.el, "word", "sensor.back_door_battery"); frame(); advance(1000);
  assert.equal(caption(c.el), "Back door battery 8 %");
  tap(c.el, "open", "sensor.back_door_battery");
  assert.deepEqual(c.el.events.filter((e) => e.type === "hass-more-info").map((e) => e.detail.entityId), ["sensor.back_door_battery"]);
  c.done();
});

test("on a trip: the names under “2 rooms lit” are touched one by one, and a silent thing's name opens its page there too", async () => {
  const c = await open("F", { change: dead });
  advance(5000);
  c.set("light.hall", "on"); c.set("light.office", "on"); advance(1000);
  tap(c.el, "word", "lit"); frame(); advance(1000);
  assert.deepEqual(wordsIn(slot(c.el)), [["hall", "lights:hall"], ["office", "lights:office"]]);
  tap(c.el, "word", "lights:office"); frame(); advance(1000);
  assert.match(caption(c.el), /^Office lights on since \d+:\d\d$/);
  press(c.el, "Turn off"); await flush();
  assert.deepEqual(c.calls, [["light", "turn_off", ["light.office"]]]);
  advance(10000); tap(c.el, "proof"); frame();
  assert.match(top(c.el), /<button class="u n" data-act="word" data-k="lock\.back_door">back door<\/button> not answering/);
  tap(c.el, "word", "lock.back_door"); frame(); advance(1000);
  assert.match(caption(c.el), /^Back door not answering since \d+:\d\d AM$/);
  assert.match(slot(c.el), /data-act="open" data-k="lock\.back_door"/);
  c.done();
});
