// What a second reading of 0.5.0 found, pinned: a trip's own first days, a pet after a visitor, a draught, a robot out
// of reach, an errand after a week away, a tale that stays closed, a TV that drops out, a lock back from a long
// silence, and the day line's own words and reach.
import test from "node:test";
import assert from "node:assert/strict";
import { DAY, NOW, tiny } from "./helpers.mjs";
import { advance, card, clock, disconnect, flush, frame, heading, sentence, saw, scrub, sleep, slot, tap, when } from "./helpers-card.mjs";
import { makeHome, OPTIONS } from "../demo/home.js";
import { text } from "../src/say.js";
import { happened, movement, outSince, tales, told, trip } from "../src/trip.js";
import { caption } from "../src/visits.js";
/** How long they have been out, as the line over the sentence says it. */
const gone = (tr) => outSince(tr, "America/Chicago", { h12: true }, NOW);

const H = 3600, MIN = 60, LONG = NOW - 30 * DAY, TZ = "America/Chicago"; // NOW: Tuesday 11:30 PM
const upTo = (rows, now) => Object.fromEntries(Object.entries(rows).map(([e, l]) => [e, l.filter((r) => r[0] <= now)]));
const tells = (m, now) => { const tr = trip(m.world, now), mv = movement(m.world, tr); return [told(happened(m.world, tr, mv), true, TZ, { h12: true, now }), mv.notes.join(" ")]; };
const pulse = (...ts) => ts.flatMap((t) => [[t, "on"], [t + 90, "off"]]);

test("a trip's first days do not vouch for themselves: what was told stays told, and a room is a pet's only after three days of it", () => {
  // Sam leaves on Friday at 9 AM for a week; nobody was out in the ten days before.
  const left = NOW - 4 * DAY - 14.5 * H, at = (day, hour) => left - 9 * H + day * DAY + hour * H; // a local hour on the n-th day of the trip (0: Friday)
  const look = (now, hall) => {
    const history = upTo({ "person.sam": [[LONG, "home"], [left, "not_home"]], "binary_sensor.hall": [[LONG, "off"], ...pulse(...hall)], "lock.front": [[LONG, "locked"]] }, now), last = history["binary_sensor.hall"].at(-1);
    return tells(tiny({ areas: { hall: "Hall" }, now, history, things: { "person.sam": ["Sam", null, {}, "not_home", left], "binary_sensor.hall": ["Hall motion", "hall", { device_class: "motion" }, last[1], last[0]], "lock.front": ["Front door", "hall", {}, "locked", LONG] } }), now);
  };
  const twice = [at(0, 15), at(1, 11)]; // the hall, on Friday at 3 PM and on Saturday at 11 AM, and never again
  for (const now of [at(1, 18), at(2, 18), at(3, 9), NOW]) assert.deepEqual(look(now, twice), ["Motion inside 2 times.", ""], "from Saturday to Tuesday, the same");
  const thrice = [...twice, at(3, 14)];
  assert.deepEqual(look(at(3, 14.17), thrice), ["Motion inside 3 times.", ""], "a third day is told as it happens");
  assert.deepEqual(look(NOW, thrice), ["All quiet.", "Movement in the hall is usual while nobody is home."], "three days of it, and at least half of those known: a pet's room");
});

test("a dog that is about for hours after the walker has left does not make her a visitor all afternoon", () => {
  // Out 8 AM to 6 PM every day. A dog walker lets herself in at noon and leaves at 12:30; the dog is about in the living room until 4 PM.
  const t = (k, h) => NOW - 23.5 * H - k * DAY + h * H, sam = [[LONG, "home"]], lock = [[LONG, "locked"]], liv = [[LONG, "off"]];
  for (let k = 9; k >= 0; k--) {
    sam.push([t(k, 8), "not_home"], [t(k, 18), "home"]);
    for (const h of [12, 12.5]) lock.push([t(k, h), "unlocked"], [t(k, h) + 30, "locked"]);
    for (let h = 12.02; h < 16; h += 1 / 6) liv.push([t(k, h), "on"], [t(k, h) + 60, "off"]);
  }
  const look = (now) => { const history = upTo({ "person.sam": sam, "lock.front": lock, "binary_sensor.liv": liv }, now), last = (e) => history[e].at(-1); return tells(tiny({ areas: { hall: "Hall", liv: "Living room" }, now, history, things: { "person.sam": ["Sam", null, {}, last("person.sam")[1], last("person.sam")[0]], "lock.front": ["Front door", "hall", {}, last("lock.front")[1], last("lock.front")[0]], "binary_sensor.liv": ["Living room motion", "liv", { device_class: "motion" }, last("binary_sensor.liv")[1], last("binary_sensor.liv")[0]] } }), now); };
  assert.deepEqual(look(t(0, 14.75)), ["Front door unlocked 2 times.", "Movement in the living room is usual while nobody is home."], "at 2:45 PM nobody “is inside”");
  assert.equal(look(t(0, 17))[0], "Front door unlocked 2 times.");
});

test("a window or a room's own door that opens before the cat crosses the hall is no way in: a door, and movement", () => {
  const t = (k, h) => NOW - 23.5 * H - k * DAY + h * H, now = t(0, 15.5);
  const look = (e, name, cls) => {
    const sam = [[LONG, "home"]], hall = [[LONG, "off"]];
    for (let k = 9; k >= 0; k--) { sam.push([t(k, 8), "not_home"]); if (k) sam.push([t(k, 18), "home"]); }
    hall.push([t(0, 14.05), "on"], [t(0, 14.05) + 60, "off"]);
    const history = { "person.sam": sam, "binary_sensor.hall": hall, "lock.front": [[LONG, "locked"]], [e]: [[LONG, "off"], [t(0, 14), "on"]] };
    const m = tiny({ areas: { hall: "Hall", bed: "Bedroom" }, now, history, things: { "person.sam": ["Sam", null, {}, "not_home", t(0, 8)], "lock.front": ["Front door", "hall", {}, "locked", LONG], "binary_sensor.hall": ["Hall motion", "hall", { device_class: "motion" }, "off", t(0, 14.05) + 60], [e]: [name, "bed", { device_class: cls }, "on", t(0, 14)] } });
    return happened(m.world, trip(m.world, now)).map((x) => x.kind);
  };
  assert.deepEqual(look("binary_sensor.bed_door", "Bedroom door", "door"), ["door", "motion"]);
  assert.deepEqual(look("binary_sensor.bed_window", "Bedroom window", "window"), ["door", "motion"]);
  assert.deepEqual(look("binary_sensor.side_door", "Side door", "door"), ["entry"], "a way into the house, as ever: someone came in");
});

test("a robot that stops answering in the middle of its work still explains what moves, and that is not taken back when it answers", () => {
  const ago = (m) => NOW - m * 60, hall = [26, 22, 18, 14, 10, 6].flatMap((m) => [[ago(m), "on"], [ago(m) + 30, "off"]]);
  const look = (robot) => {
    const history = { "person.sam": [[LONG, "home"], [ago(180), "not_home"]], "vacuum.r": [[LONG, "docked"], ...robot], "binary_sensor.hall": [[LONG, "off"], ...hall], "lock.front": [[LONG, "locked"]] }, last = (e) => history[e].at(-1);
    const m = tiny({ areas: { hall: "Hall" }, history, things: { "person.sam": ["Sam", null, {}, "not_home", ago(180)], "vacuum.r": ["Robot", "hall", {}, last("vacuum.r")[1], last("vacuum.r")[0]], "binary_sensor.hall": ["Hall motion", "hall", { device_class: "motion" }, "off", ago(6) + 30], "lock.front": ["Front door", "hall", {}, "locked", LONG] } });
    return told(happened(m.world, trip(m.world, NOW)));
  };
  assert.equal(look([[ago(40), "cleaning"]]), "All quiet.");
  assert.equal(look([[ago(40), "cleaning"], [ago(20), "unavailable"]]), "All quiet.", "out of reach in a far room for twenty minutes");
  assert.equal(look([[ago(40), "cleaning"], [ago(20), "unavailable"], [ago(2), "docked"]]), "All quiet.", "and back on its dock");
  assert.equal(look([[ago(90), "cleaning"], [ago(80), "unavailable"]]), "Motion in the hall.", "silent for more than half an hour before anything moved: no longer its doing");
});

test("nobody home for five minutes is the trip; back home, an errand with nothing to tell leaves a week away its place", () => {
  const ago = (h) => NOW - h * H, the = (tr) => tr && [tr.from, tr.to, tr.out];
  // Back from a week away three hours ago (the front door was unlocked once on Saturday), out for twenty minutes, home again for ten.
  const week = [[LONG, "home"], [ago(171), "not_home"], [ago(3), "home"]], door = [[LONG, "locked"], [ago(80), "unlocked"], [ago(80) + 60, "locked"]];
  const house = (sam) => tiny({ history: { "person.sam": sam, "lock.front": door }, things: { "person.sam": ["Sam", null, {}, sam.at(-1)[1], sam.at(-1)[0]], "lock.front": ["Front door", null, {}, "locked", ago(80) + 60] } });
  const errand = house([...week, [ago(0.5), "not_home"], [ago(1 / 6), "home"]]), has = (t) => happened(errand.world, t).length > 0;
  assert.deepEqual(tales(errand.world, NOW).map(the), [[ago(0.5), ago(1 / 6), false], [ago(171), ago(3), false]], "both may still be told, the newest first");
  assert.deepEqual(the(trip(errand.world, NOW, has)), [ago(171), ago(3), false], "the week has something to tell");
  assert.equal(told(happened(errand.world, trip(errand.world, NOW, has))), "Front door unlocked.");
  assert.equal(trip(errand.world, NOW, () => false), null, "and with nothing to tell at all there is no “while you were out”");
  // Out again for fourteen minutes: that is the trip, and somebody who comes in now is on the screen.
  const out = house([...week, [NOW - 14 * MIN, "not_home"]]);
  assert.deepEqual([the(trip(out.world, NOW)), gone(trip(out.world, NOW)), tales(out.world, NOW)], [[NOW - 14 * MIN, NOW, true], "Out since 11:16", []]);
});

/** One of the made-up moments on a card. */
async function open(key, change) {
  localStorage.clear();
  const made = makeHome(key);
  if (change) change(made);
  clock.now = made.now; clock.perf = 100000;
  const el = card(OPTIONS);
  made.hass.callService = async () => {};
  const hand = (h) => { made.hass = h; el.hass = h; frame(); };
  hand(made.hass); await flush(); advance(1000); await flush();
  return { el, made, hand, done: () => disconnect(el) };
}
const iso = (t) => new Date(t * 1000).toISOString();

test("“Close” on a trip longer than the days that are read stays closed when the house is read again", async () => {
  // Three weeks away, both back an hour ago. Where such a trip begins moves with every reading: it is kept by when they came back.
  const home = (m, who, t) => { m.ev[who].push([t, "home"]); m.hass.states[who] = { ...m.hass.states[who], state: "home", last_changed: iso(t), last_updated: iso(t) }; };
  const c = await open("L", (m) => { home(m, "person.sam", m.now - 3600); home(m, "person.alex", m.now - 3500); });
  assert.equal(when(c.el), "While you were out | Close", "since when they were out is not known");
  advance(1000); tap(c.el, "seen"); frame(); advance(1000);
  assert.equal(heading(c.el), "All is well.");
  sleep(10 * 60 * 1000); c.hand({ ...c.made.hass, states: { ...c.made.hass.states } }); await flush(); advance(1000); await flush(); // the phone slept: the house is read again
  assert.doesNotMatch(when(c.el), /^While|^Out /);
  assert.equal(heading(c.el), "All is well.");
  c.done();
});

test("on the day line, amber under the finger is read where it stands, also right beside a visit's dot", async () => {
  // Moment M, 9:10 PM: the neighbour rang at 6:34 PM. Water at the kitchen sink from 6:10 to 6:20 PM, five pixels before her dot.
  const c = await open("M", (m) => { const e = "binary_sensor.kitchen_sink_leak", t = m.now - 3 * H; m.ev[e] = [...(m.ev[e] || []), [t, "on"], [t + 600, "off"]]; m.hass.states[e] = { ...m.hass.states[e], state: "off", last_changed: iso(t + 600), last_updated: iso(t + 600) }; });
  const x = (hour) => (288 * (hour - 6)) / 24;
  scrub(c.el, x(18.25)); await flush();
  assert.match(when(c.el), /^6:15 PM/);
  assert.equal(heading(c.el), "Water at the kitchen sink.", "not the visit of twenty minutes later");
  scrub(c.el, x(18.55)); await flush();
  assert.match(when(c.el), /^6:34 PM/);
  assert.match(slot(c.el), /Neighbour with a watering can/);
  c.done();
});

test("someone who came in keeps the words for it on the day line, where no headline has said so", () => {
  const t = NOW - 10 * H, entry = { t, end: t + 20 * MIN, kind: "entry", going: false, place: "the back door", words: "", pics: [], path: "" };
  assert.deepEqual(caption(entry, TZ, { h12: true }), ["1:30 PM", "Someone came in for 20 min"]);
  assert.deepEqual(caption({ ...entry, words: "Neighbour with a watering can" }, TZ, { h12: true }), ["1:30 PM", "Someone came in for 20 min"], "who it was is in the picture: that she went in is not");
  assert.deepEqual(caption({ t, end: t, kind: "seen", place: "Driveway", words: "", pics: [], path: "" }, TZ, { h12: true }), ["1:30 PM", "Person on the driveway"]);
  assert.deepEqual(caption({ t, end: t, kind: "seen", place: "Front yard", words: "", pics: [], path: "" }, TZ, { h12: true })[1], "Person in the front yard");
  assert.deepEqual(caption({ t, end: t, kind: "seen", place: "Side gate", words: "", pics: [], path: "" }, TZ, { h12: true })[1], "Person at the side gate");
});

test("a TV that drops off the network while it is watched does not make its room's lights a loose end", () => {
  // 11:30 PM, someone home: the living room TV on for three hours, the lights for five and a half. No motion sensor there.
  const look = (tv) => tiny({ areas: { liv: "Living room" }, things: { "person.sam": ["Sam", null, {}, "home"], "media_player.tv": ["Living room TV", "liv", { device_class: "tv", supported_features: 256 }, tv.at(-1)[1], tv.at(-1)[0]], "light.liv": ["Living room lamp", "liv", {}, "on", NOW - 5.5 * H] },
    history: { "media_player.tv": [[LONG, "off"], ...tv], "light.liv": [[LONG, "off"], [NOW - 5.5 * H, "on"]] } }).tell();
  const on = look([[NOW - 3 * H, "on"]]), silent = look([[NOW - 3 * H, "on"], [NOW - 5 * MIN, "unavailable"]]), long = look([[NOW - 3 * H, "on"], [NOW - 45 * MIN, "unavailable"]]);
  assert.deepEqual([on.tone, text(on.hero)], ["calm", "All is well."]);
  assert.deepEqual([silent.tone, text(silent.hero), silent.go], ["calm", "All is well.", null], "silent for five minutes: as with the TV answering, and no “Turn off the lights” under somebody watching");
  assert.deepEqual([long.tone, text(long.hero), long.why], ["note", "The living room lights are still on.", "For 5 h 30 min."], "silent for longer than half an hour, the TV explains nothing any more");
});

test("a lock back from a long silence, still unlocked in an empty house, is not five minutes of calm", () => {
  // Unlocked before everyone left 14 hours ago, silent for 13 hours, and answering again a minute ago: unlocked.
  const m = tiny({ things: { "person.sam": ["Sam", null, {}, "not_home", NOW - 14 * H], "lock.front": ["Front door", null, {}, "unlocked", NOW - MIN] },
    history: { "person.sam": [[LONG, "home"], [NOW - 14 * H, "not_home"]], "lock.front": [[LONG, "locked"], [NOW - 15 * H, "unlocked"], [NOW - 13 * H - MIN, "unavailable"], [NOW - MIN, "unlocked"]] } }), s = m.tell();
  assert.deepEqual([s.tone, text(s.hero)], ["note", "The front door is unlocked, and nobody’s home."]);
});

test("a sensor that has been silent for more than a week: “for 9 days”, not “since 9 days ago”", () => {
  const m = tiny({ areas: { hall: "Hall" }, things: { "person.sam": ["Sam", null, {}, "home"], "lock.front": ["Front door", "hall", {}, "locked"], "binary_sensor.smoke": ["Hall smoke alarm", "hall", { device_class: "smoke" }, "unavailable", NOW - 9 * DAY] },
    history: { "binary_sensor.smoke": [[LONG, "off"], [NOW - 9 * DAY - 10 * MIN, "on"]] } }), s = m.tell();
  assert.equal(s.tone, "alarm");
  assert.match(text(s.body) + " " + (s.does || "") + " " + (s.why || ""), /The sensor has not answered for 9 days\./);
});
