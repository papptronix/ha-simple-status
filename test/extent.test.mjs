// A trip told truly: movement judged room by room and by the days nobody was home, and the trip's real extent (a phone
// that blinks, a recorder shorter than the trip, more than ten days, a bounce after the return, how long it stays told).
import test from "node:test";
import assert from "node:assert/strict";
import { daysBefore, load, lookBack } from "../src/data.js";
import { homeBand } from "../src/day.js";
import { clean } from "../src/options.js";
import { ends, happened, label, movement, outSince, told, trip } from "../src/trip.js";
import { DAY, NOW, tiny } from "./helpers.mjs";
/** How long they have been out, as the line over the sentence says it. */
const gone = (tr) => outSince(tr, "America/Chicago", { h12: true }, NOW);

const H = 3600, ago = (h) => NOW - h * H, LONG = NOW - 12 * DAY, TZ = "America/Chicago";
/** An hour of the day (0 to 24) on the day `k` days ago, in hours ago. (Now is 11:30 PM.) */
const day = (k, hour) => 23.5 + k * 24 - hour;
const AREAS = { kit: "Kitchen", off: "Office", hall: "Hall", liv: "Living room" };
const pulse = (...hours) => [[LONG, "off"], ...hours.sort((a, b) => b - a).flatMap((h) => [[ago(h), "on"], [ago(h) + 60, "off"]])];
/**
 * Sam, out from `from` to `to` o'clock on each of the last `days` days, and today since `left` hours ago (back: home
 * again that many hours ago). sam: his rows instead. moved: { room: [hours ago] }. -> tiny(), with the trip and what it tells.
 */
function house({ days = 6, from = 9, to = 17, left = 14.5, back, sam, moved = {}, things = {}, history = {}, options = {} } = {}) {
  const rows = sam || [[LONG, "home"]];
  if (!sam) {
    for (let k = days; k >= 1; k--) rows.push([ago(day(k, from)), "not_home"], [ago(day(k, to)), "home"]);
    rows.push([ago(left), "not_home"]);
    if (back !== undefined) rows.push([ago(back), "home"]);
  }
  const sensors = Object.fromEntries(Object.keys(AREAS).map((a) => [`binary_sensor.${a}`, [`${AREAS[a]} motion`, a, { device_class: "motion" }, "off", ago(0.01)]]));
  const all = { "person.sam": rows, ...Object.fromEntries(Object.keys(AREAS).map((a) => [`binary_sensor.${a}`, pulse(...(moved[a] || []))])), ...history };
  const m = tiny({ areas: AREAS, options, things: { "person.sam": ["Sam", null, {}, rows.at(-1)[1], rows.at(-1)[0]], ...sensors, ...things }, history: all });
  const tr = trip(m.world, NOW), seen = tr ? movement(m.world, tr) : null;
  return { ...m, rows: all, tr, seen, events: tr ? happened(m.world, tr) : [] };
}
const CAT = [1, 2, 3, 4, 5, 6].flatMap((k) => [day(k, 11), day(k, 14)]), TODAY = [day(0, 10), day(0, 12), day(0, 15), day(0, 20)];

// ---- Movement, room by room ----------------------------------------------------------------------------------------

test("a room where it moves on most days nobody is home is the pet's: never news, said once; any other room is always told", () => {
  const m = house({ moved: { kit: [...CAT, ...TODAY], off: [day(0, 16)] } });
  assert.deepEqual(m.events.map((e) => [e.kind, e.place, e.t]), [["motion", "in the office", ago(day(0, 16))]]);
  assert.equal(told(m.events), "Motion in the office.");
  assert.deepEqual(m.seen.notes, ["Movement in the kitchen is usual while nobody is home."]);
  const quiet = house({ moved: { kit: [...CAT, ...TODAY] } });
  assert.equal(told(quiet.events), "All quiet.");
  assert.deepEqual(quiet.seen.notes, ["Movement in the kitchen is usual while nobody is home."]);
  assert.deepEqual(house({ moved: { kit: CAT } }).seen.notes, [], "it has not moved on this trip: nothing to say of it");
  // On half of the days is usual, on fewer is not: then every one of them is told.
  const half = house({ moved: { kit: [day(1, 11), day(3, 11), day(5, 11), ...TODAY] } }), less = house({ moved: { kit: [day(1, 11), day(3, 11), ...TODAY] } });
  assert.equal(told(half.events), "All quiet.");
  assert.equal(told(less.events), "Motion inside 4 times.");
  assert.deepEqual(less.seen.notes, []);
});

test("more movement is never told as none: four times in a room that is still on other days", () => {
  assert.equal(told(house({ left: 5.75, moved: { liv: [5, 4, 3] } }).events), "Motion inside 3 times.");
  assert.equal(told(house({ left: 5.75, moved: { liv: [5, 4, 3, 2] } }).events), "Motion inside 4 times.");
  assert.equal(told(house({ left: 5.75, moved: { liv: [5, 4, 3, 2, 1.5, 1, 0.5] } }).events), "Motion inside 7 times.");
});

test("until three empty days are known, a room that moves all the time is taken for a pet's, by itself: the other rooms are told", () => {
  const m = house({ days: 0, left: 8, moved: { kit: [7, 6, 5, 4, 3, 2], hall: [1] } });
  assert.equal(told(m.events), "Motion in the hall.");
  assert.deepEqual(m.seen.notes, ["Movement in the kitchen 6 times: taken for a pet."]);
  assert.equal(told(house({ days: 0, left: 8, moved: { kit: [7, 6, 5] } }).events), "Motion inside 3 times.");
  const two = house({ days: 2, left: 8, moved: { kit: [day(1, 11), day(2, 11), 7, 6, 5, 4, 3, 2], liv: [6.9, 5.9, 4.9, 3.9] } });
  assert.equal(told(two.events), "All quiet.", "two days are not enough to call the kitchen usual, nor the living room unusual");
  assert.deepEqual(two.seen.notes, ["Movement in the kitchen 6 times and in the living room 4 times: taken for a pet."]);
  assert.deepEqual(movement(two.world, trip(two.world, NOW + 0.4)).notes, two.seen.notes, "today is no third day, whatever fraction of a second it is");
});

test("a week away with a cat: its room goes quiet once three days are known, and the one movement in the office is told", () => {
  const cat = []; for (let h = 6 * 24 + 14; h > 0; h -= 5) cat.push(h);
  const m = house({ days: 0, left: 6 * 24 + 14.5, moved: { kit: cat, off: [day(0, 16)] } });
  assert.equal(told(m.events), "Motion in the office.");
  assert.deepEqual(m.seen.notes, ["Movement in the kitchen is usual while nobody is home."]);
  // The office on one earlier day of the trip: not usual, and still on the line.
  const o = house({ days: 0, left: 6 * 24 + 14.5, moved: { kit: cat, off: [day(4, 16)] } });
  assert.deepEqual(o.events.map((e) => [e.place, e.t]), [["in the office", ago(day(4, 16))]]);
});

test("the household's own going and coming on other days, and a robot at work then, do not make a room usual", () => {
  const own = [1, 2, 3, 4, 5, 6].flatMap((k) => [day(k, 9) - 2 / 60, day(k, 17) + 2 / 60]);
  assert.equal(told(house({ moved: { hall: [...own, day(0, 13)] } }).events), "Motion in the hall.");
  const robot = { things: { "vacuum.r": ["Robot", "hall", {}, "docked", ago(30)] }, history: { "vacuum.r": [[LONG, "docked"], ...[6, 5, 4, 3, 2, 1].flatMap((k) => [[ago(day(k, 10)), "cleaning"], [ago(day(k, 11)), "docked"]])] } };
  assert.equal(told(house({ ...robot, moved: { kit: [...[1, 2, 3, 4, 5, 6].map((k) => day(k, 10.5)), day(0, 13)] } }).events), "Motion in the kitchen.");
  // A day counts when the house was empty for three hours of it: an errand of an hour is no such day.
  const errands = house({ from: 12, to: 13, moved: { kit: [...[1, 2, 3, 4, 5, 6].map((k) => day(k, 12.5)), day(0, 13)] } });
  assert.equal(told(errands.events), "Motion in the kitchen.");
});

/** Home Assistant for a home of house(): its states, and a recorder that answers from its rows. asked: every question put to it. */
function served(m) {
  const asked = [], iso = (t) => new Date(t * 1000).toISOString();
  const hass = { states: m.home.states, entities: m.home.entities, devices: {}, areas: m.home.areas, config: { time_zone: TZ }, callWS: async (q) => {
    asked.push(q); const a = Date.parse(q.start_time) / 1000, b = Date.parse(q.end_time) / 1000;
    return Object.fromEntries(q.entity_ids.map((e) => { const l = m.rows[e] || [], first = q.include_start_time_state === false ? null : l.filter((r) => r[0] <= a).pop(); return [e, [...(first ? [{ s: first[1], lu: a }] : []), ...l.filter((r) => r[0] > a && r[0] <= b).map(([t, s]) => ({ s, lu: t }))]]; }));
  } };
  return { hass, asked, iso };
}
test("the earlier days are read for the rooms that moved on this trip, and for those only: once, small, and nothing where nothing moved", async () => {
  const opts = { ...clean({}), h24: false }, r = served(house({ moved: { kit: [...CAT, ...TODAY], off: [...CAT] } }));
  const { world } = await load(r.hass, opts, NOW), n = r.asked.length, say = () => told(happened(world, trip(world, NOW)));
  assert.equal(say(), "Motion inside 4 times.", "of an ordinary day two days are read: too few to know the kitchen");
  assert.equal(await lookBack(r.hass, world, NOW), true);
  assert.equal(say(), "All quiet.");
  assert.deepEqual(movement(world, trip(world, NOW)).notes, ["Movement in the kitchen is usual while nobody is home."]);
  assert.equal(r.asked.length, n + 1);
  const q = r.asked[n];
  assert.deepEqual([q.entity_ids, q.no_attributes, q.minimal_response, q.start_time], [["binary_sensor.kit"], true, true, r.iso(ago(day(6, 9)))], "the kitchen's sensor alone, from the first day nobody was home, on and off without attributes");
  assert.ok(Date.parse(q.end_time) / 1000 <= ago(48) + 1, "up to where its record begins");
  await lookBack(r.hass, world, NOW); await daysBefore(r.hass, world, NOW);
  assert.equal(r.asked.length, n + 1, "once");
  // Another room moves later: its days are read then, and it is told (the office is still on other days... it is not: the cat is there too).
  world.push("binary_sensor.off", "on", NOW - 30, NOW);
  assert.equal(say(), "Motion in the office.");
  assert.equal(await daysBefore(r.hass, world, NOW), true);
  assert.deepEqual(r.asked.slice(n + 1).map((x) => x.entity_ids), [["binary_sensor.off"]]);
  assert.equal(say(), "All quiet.");
  // Nothing moved: nothing more is asked. Nobody was out before: there are no days to read.
  for (const m of [house({}), house({ days: 0, left: 8, moved: { kit: [5] } })]) {
    const s = served(m), had = await load(s.hass, opts, NOW), k = s.asked.length;
    await lookBack(s.hass, had.world, NOW);
    assert.equal(s.asked.length, k);
  }
  // A recorder that does not answer: the trip is told by what is known.
  const gone = served(house({ moved: { kit: [...CAT, ...TODAY] } })), had = await load(gone.hass, opts, NOW);
  gone.hass.callWS = async () => { throw new Error("gone"); };
  assert.equal(await lookBack(gone.hass, had.world, NOW), false);
  assert.equal(told(happened(had.world, trip(had.world, NOW))), "Motion inside 4 times.");
});

// ---- The trip's real extent ----------------------------------------------------------------------------------------

const LOCK = { things: { "lock.back": ["Back door", "hall", {}, "locked", ago(95)] }, history: { "lock.back": [[LONG, "locked"], [ago(96), "unlocked"], [ago(95), "locked"]] } };
test("a phone that cannot be told of for an hour in the middle of a trip does not begin the trip anew", () => {
  const out = [[LONG, "home"], [ago(144), "not_home"]];
  const m = house({ ...LOCK, sam: [...out, [ago(3), "unavailable"], [ago(2), "not_home"]] });
  assert.deepEqual([m.tr.from, m.tr.out, gone(m.tr)], [ago(144), true, "Out 6 days"]);
  assert.equal(told(m.events), "Back door unlocked.", "what happened on day 2 is still of the trip");
  assert.deepEqual(homeBand(m.world, ago(12), NOW).map((s) => s.out), [true]);
  assert.deepEqual(homeBand(m.world, ago(2.8), ago(2.2)).map((s) => s.out), [true], "whatever part of it is asked for");
  // Still silent: neither away nor back. Silent and then home: back, and away until it fell silent.
  assert.equal(house({ ...LOCK, sam: [...out, [ago(3), "unavailable"]] }).tr, null);
  const back = house({ ...LOCK, sam: [...out, [ago(3), "unavailable"], [ago(2), "home"]] });
  assert.deepEqual([back.tr.from, back.tr.to, back.tr.out], [ago(144), ago(3), false]);
  // Silent for longer than half a day: that is no blink, and nothing is said of the time before.
  const long = house({ ...LOCK, sam: [...out, [ago(20), "unavailable"], [ago(2), "not_home"]] });
  assert.deepEqual([long.tr.from, gone(long.tr)], [ago(2), "Out since 9:30"]);
});

test("a recorder that keeps fewer days than the trip gives no leaving time", () => {
  const edge = NOW - 3 * DAY - 600, things = { "person.sam": ["Sam", null, {}, "not_home", NOW - 21 * DAY], "lock.a": ["Front door", null, {}, "locked", NOW - 21 * DAY] };
  // Its first row of Sam is stamped where what it keeps begins; or it has no row of him at all.
  for (const sam of [{ "person.sam": [[edge, "not_home"]] }, {}]) {
    const m = tiny({ things, history: { ...sam, "lock.a": [[edge, "locked"]] } }), tr = trip(m.world, NOW);
    assert.deepEqual([tr.from, tr.open, gone(tr)], [edge, true, "Out 3+ days"]);
    assert.equal(ends(tr, TZ, { h12: true })[0].text, "", "no hour at the left end, as if they had left then");
  }
  // Of two people, when the one who was last to be out is first known of: the same, and not as if she had left then.
  const two = tiny({ things: { ...things, "person.alex": ["Alex", null, {}, "not_home", NOW - 21 * DAY] }, history: { "person.sam": [[edge - DAY, "not_home"]], "person.alex": [[edge, "not_home"]] } }), t2 = trip(two.world, NOW);
  assert.deepEqual([t2.from, t2.open, gone(t2)], [edge, true, "Out 3+ days"]);
  // Leaving that it did see is told as ever.
  const m = tiny({ things, history: { "person.sam": [[edge, "home"], [NOW - 2 * DAY, "not_home"]], "lock.a": [[edge, "locked"]] } }), tr = trip(m.world, NOW);
  assert.deepEqual([tr.open, gone(tr), ends(tr, TZ, { h12: true })[0].text], [false, "Out 2 days", "Sun 11:30"]);
  // Before any history is read nothing is claimed about how long.
  assert.equal(gone(trip(tiny({ things }).world, NOW)), "Nobody home");
});

test("over ten days: the header and the left end say so, and a package that lay there before the record keeps its mark", () => {
  const start = NOW - 10 * DAY, parcel = { package: { entity: "binary_sensor.parcel", where: "at the front door", camera: "camera.porch", path: "/x" } };
  const things = { "person.sam": ["Sam", null, {}, "not_home", NOW - 21 * DAY], "lock.a": ["Front door", null, {}, "locked", NOW - 21 * DAY], "binary_sensor.parcel": ["Parcel", null, {}, "on", NOW - 12 * DAY] };
  const m = tiny({ things, options: parcel, history: { "person.sam": [[start, "not_home"]], "lock.a": [[start, "locked"]], "binary_sensor.parcel": [[start, "on"]] } }), tr = trip(m.world, NOW);
  assert.deepEqual([tr.from, tr.open, gone(tr)], [start, true, "Out 10+ days"]);
  assert.equal(ends(tr, TZ, { h12: true })[0].text, "since Feb 7", "the day the record begins, and no hour");
  const l = happened(m.world, tr);
  assert.deepEqual(l.map((e) => [e.kind, e.t, e.pics, e.path]), [["package", start, ["camera.porch"], "/x"]]);
  assert.equal(told(l), "A package at the front door.", "when it came is not known: not “came”");
  assert.deepEqual(label(l[0], true, TZ, { h12: true, now: NOW }), ["before Feb 7", "Front door"]);
  assert.equal(told([...l, { t: NOW, kind: "seen", place: "x", words: "" }]), "A visit, a package.");
  // One that was taken in meanwhile is no mark, and one that came on the trip is told as ever.
  const taken = tiny({ things: { ...things, "binary_sensor.parcel": ["Parcel", null, {}, "off", ago(30)] }, options: parcel, history: { "person.sam": [[start, "not_home"]], "binary_sensor.parcel": [[start, "on"], [ago(30), "off"]] } });
  assert.deepEqual(happened(taken.world, trip(taken.world, NOW)), []);
  const came = tiny({ things, options: parcel, history: { "person.sam": [[start, "not_home"]], "binary_sensor.parcel": [[start, "off"], [ago(30), "on"]] } });
  assert.equal(told(happened(came.world, trip(came.world, NOW))), "A package came.");
});

test("a phone that bounces out for a few minutes after the return does not take “while you were out” away", () => {
  const was = [[LONG, "home"], [ago(6), "not_home"], [ago(0.5), "home"]], the = (m) => m.tr && [m.tr.from, m.tr.to, m.tr.out];
  assert.deepEqual(the(house({ sam: was })), [ago(6), ago(0.5), false]);
  assert.deepEqual(the(house({ sam: [...was, [ago(0.1), "not_home"]] })), [ago(0.1), NOW, true], "out again for six minutes: nobody home is the trip, and what happens now is shown");
  assert.deepEqual(the(house({ sam: [...was, [ago(0.05), "not_home"]] })), [ago(6), ago(0.5), false], "in its first minutes: the bin");
  assert.deepEqual(the(house({ sam: [...was, [ago(0.2), "not_home"], [ago(0.1), "home"]] })), [ago(6), ago(0.5), false], "and back again");
  assert.deepEqual(the(house({ sam: [...was, [ago(0.3), "not_home"]] })), [ago(0.3), NOW, true], "a quarter of an hour: they have left again");
  // With nothing to go on telling, a few minutes out are a trip as before.
  assert.deepEqual(the(house({ sam: [[LONG, "home"], [ago(6), "not_home"], [ago(1.5), "home"], [ago(0.1), "not_home"]] })), [ago(0.1), NOW, true]);
});

test("how long “while you were out” stands follows the trip: an hour after a workday, about seven after a week, twelve at most", () => {
  const back = (len, since) => house({ sam: [[LONG, "home"], [ago(len + since), "not_home"], [ago(since), "home"]] }).tr;
  assert.ok(back(9, 0.9) && !back(9, 1.1), "a workday: one hour");
  assert.ok(back(24, 0.9) && !back(24, 1.1), "a day: still one");
  assert.ok(back(7 * 24, 6.5) && !back(7 * 24, 7.5), "a week: seven");
  assert.ok(back(3 * 24, 2.9) && !back(3 * 24, 3.1));
  // More than ten days, how long is not known: twelve hours.
  const far = (since) => trip(tiny({ things: { "person.sam": ["Sam", null, {}, "home", ago(since)] }, history: { "person.sam": [[NOW - 10 * DAY, "not_home"], [ago(since), "home"]] } }).world, NOW);
  assert.ok(far(11.5) && !far(12.5));
  assert.equal(far(11.5).out, false);
});
