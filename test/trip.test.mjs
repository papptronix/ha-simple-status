// A house left alone: when it is a trip, what happened in it, and how few words tell it.
import test from "node:test";
import assert from "node:assert/strict";
import { ends, gather, happened, label, moment, outSince, place, slide, spread, told, trip } from "../src/trip.js";
import { eyes, keepUp, load, lookBack, watched } from "../src/data.js";
import { clean } from "../src/options.js";
import { units } from "../src/world.js";
import { at, DAY, NOW, tiny } from "./helpers.mjs";
/** How long they have been out, as the line over the sentence says it. */
const gone = (tr) => outSince(tr, "America/Chicago", { h12: true }, NOW);

const PEOPLE = { "person.a": ["Ana", null, {}, "not_home"], "person.b": ["Ben", null, {}, "not_home"] };
/** A home whose people left at these times (hours ago) and, if given, came back. */
function home({ left = [3, 2.5], back = [], entries = [], things = {}, history = {}, options = {}, areas = {} } = {}) {
  const h = NOW - DAY * 5, hist = { ...history }, th = { ...things };
  ["person.a", "person.b"].forEach((p, i) => {
    const rows = [[h, "home"]];
    if (left[i] !== null) rows.push([NOW - left[i] * 3600, "not_home"]);
    if (back[i] !== undefined) rows.push([NOW - back[i] * 3600, "home"]);
    const last = rows[rows.length - 1];
    hist[p] = rows; th[p] = [...PEOPLE[p].slice(0, 3), last[1], last[0]];
  });
  th["sensor.seen"] = ["Seen", null, { entries }, "1"];
  const m = tiny({ things: th, history: hist, options: { timeline: "sensor.seen", ...options }, areas, days: 5 });
  m.world.timeline = "sensor.seen";
  const tr = trip(m.world, NOW);
  return { ...m, tr, events: tr ? happened(m.world, tr) : null };
}
const ago = (h) => NOW - h * 3600, person = (h, more) => ({ t: ago(h), k: ["person"], n: "Front door", c: null, ...more });

test("a trip begins when the last one leaves, and not before five minutes have passed", () => {
  assert.equal(home().tr.from, ago(2.5));
  assert.equal(home({ left: [3, null] }).tr, null);
  assert.equal(home({ left: [3, 0.05] }).tr, null, "three minutes: the bin");
  assert.equal(home({ left: [3, 0.1] }).tr.out, true);
});

test("back home: told for an hour, and only a trip worth telling", () => {
  const m = home({ left: [6, 5], back: [0.5] });
  assert.deepEqual([m.tr.out, m.tr.from, m.tr.to], [false, ago(5), ago(0.5)]);
  assert.equal(home({ left: [6, 5], back: [1.2] }).tr, null);
  assert.equal(home({ left: [6, 0.6], back: [0.5] }).tr, null, "six minutes away");
});

test("a phone that stops answering is not somebody coming home", () => {
  const m = home({ left: [6, 5], things: {}, history: {} });
  m.world.push("person.a", "unavailable", ago(0.9), NOW);
  assert.equal(trip(m.world, NOW), null, "who is home cannot be told: neither away nor back");
});

test("what the cameras saw: the household leaving, a wrong caption, mere motion and other days are no events", () => {
  const m = home({ entries: [person(2.49), person(2, { c: "No one visible" }), person(1.8, { c: "Nobody in the picture" }), { ...person(1.7), k: ["motion"] }, person(9), person(1, { c: "Neighbour with a letter" }), null, { t: "x" }] });
  assert.deepEqual(m.events.map((e) => [e.t, e.words]), [[ago(1), "Neighbour with a letter"]]);
  assert.equal(told(m.events), "Neighbour with a letter.");
  // The household coming home is on camera too.
  const b = home({ left: [6, 5], back: [0.5], entries: [person(0.52), person(3)] });
  assert.deepEqual(b.events.map((e) => e.t), [ago(3)]);
});

test("one visit seen by two cameras, and rung for, is one visit; the caption and picture that say something lead", () => {
  const m = home({ entries: [person(1, { picture: "/local/a.jpg" }), { ...person(0.98), k: ["ring", "person"], c: "Courier with an envelope", picture: "/local/b.jpg", n: "Door" }, person(0.4)] });
  assert.equal(m.events.length, 2);
  assert.deepEqual([m.events[0].kind, m.events[0].words, m.events[0].pics[0], m.events[0].place], ["ring", "Courier with an envelope", "/local/b.jpg", "Door"]);
  assert.equal(told(m.events), "2 visits.");
});

test("a package belongs to the visit that brought it, and the one that lay there before is no event", () => {
  const opts = { package: { entity: "binary_sensor.parcel", where: "at the door", path: "/x" } }, things = { "binary_sensor.parcel": ["Parcel", null, {}, "on", ago(0.95)] };
  const m = home({ entries: [person(1), person(2)], options: opts, things, history: { "binary_sensor.parcel": [[ago(48), "off"], [ago(0.95), "on"]] } });
  assert.deepEqual(m.events.map((e) => e.kind), ["seen", "package"]);
  assert.equal(told(m.events), "A visit, a package.");
  const old = home({ options: opts, things: { "binary_sensor.parcel": ["Parcel", null, {}, "on", ago(4)] }, history: { "binary_sensor.parcel": [[ago(48), "off"], [ago(4), "on"]] } });
  assert.equal(told(old.events), "All quiet.");
});

test("a door opened while nobody was home is told; its lock and its contact are one door", () => {
  const areas = { hall: "Hall" }, things = { "lock.side": ["Side door", "hall", {}, "locked", ago(0.9)], "binary_sensor.side": ["Side door", "hall", { device_class: "door" }, "off", ago(0.9)] };
  const history = { "lock.side": [[ago(48), "locked"], [ago(1), "unlocked"], [ago(0.9), "locked"]], "binary_sensor.side": [[ago(48), "off"], [ago(0.99), "on"], [ago(0.9), "off"]] };
  const m = home({ areas, things, history, entries: [{ t: ago(0.99), k: ["open"], entity_id: "binary_sensor.side", picture: "/local/s.jpg" }] });
  assert.equal(told(m.events), "Side door opened.");
  assert.deepEqual(m.events[0].pics, ["/local/s.jpg"]);
  // Back from a silence as open: nobody saw it open.
  const s = home({ areas, things: { "binary_sensor.side": things["binary_sensor.side"] }, history: { "binary_sensor.side": [[ago(48), "off"], [ago(2), "unavailable"], [ago(1), "on"], [ago(0.9), "off"]] } });
  assert.equal(told(s.events), "All quiet.");
});

test("few words: one thing says itself, several are counted, and what cannot be told for sure only seems quiet", () => {
  const e = (kind, more) => ({ kind, place: "the side door", words: "", how: "opened", t: NOW, ...more });
  assert.equal(told([], false), "All seems quiet.");
  assert.equal(told([e("ring")]), "Someone rang.");
  assert.equal(told([e("seen", { words: "x".repeat(60) })]), "Person at the side door.", "a long caption is for the picture");
  assert.equal(told([e("ring"), e("seen"), e("seen"), e("package")]), "3 visits, a package.");
  assert.equal(told([e("seen"), e("door"), e("door")]), "A visit, side door opened 2 times.");
  assert.equal(told([e("door"), e("door", { place: "the garage door" })]), "2 doors opened.");
  assert.deepEqual(label(e("seen", { place: "Garden" }), false, "America/Chicago", { h12: true }), ["11:30", "Garden"]);
  assert.deepEqual(label(e("seen", { place: "Garden", words: "a cat" }), false, "America/Chicago", { h12: true }), ["11:30", "A cat"]);
  assert.deepEqual(label(e("package", { place: "at the front door" }), true, "America/Chicago", { h12: true }), ["11:30", "Front door"]);
});

test("the ends of the line: hours for an afternoon, days for a holiday", () => {
  const o = { h12: true }, tz = "America/Chicago", out = (h, more) => ({ from: ago(h), to: NOW, out: true, ...more });
  assert.deepEqual(ends(out(3), tz, o).map((x) => x.text), ["8:30", "now"]);
  const week = ends(out(24 * 6), tz, o);
  assert.match(week[0].text, /^Wed 11:30$/);
  assert.ok(week.length >= 4 && week.length <= 7 && week.slice(2).every((x) => /^[A-Z][a-z]{2}$/.test(x.text) && x.at > 0.2 && x.at < 0.9));
  assert.equal(ends(out(3, { open: true }), tz, o)[0].text, "");
  assert.equal(gone(out(3)), "Out since 8:30");
  assert.equal(gone(out(3, { open: true })), "Nobody home");
});

test("pictures on the line never cover each other or leave it, and none is lost", () => {
  for (const xs of [[], [0], [0, 300], [10, 20, 30, 200], [299, 300, 300], Array.from({ length: 40 }, (_, i) => i * 7.5)]) {
    const g = gather(xs, 300, 34);
    assert.deepEqual(g.flatMap((x) => x.of), xs.map((_, i) => i));
    g.forEach((x, i) => { assert.ok(x.x >= 17 && x.x <= 283); if (i) assert.ok(x.x - g[i - 1].x >= 34); });
  }
});

test("without a timeline, the cameras' and doorbells' own entities are read, then followed", async () => {
  const iso = (t) => new Date(t * 1000).toISOString(), types = ["camera_motion", "camera_person"];
  const st = (e, state, attributes, t = ago(1)) => ({ entity_id: e, state, attributes, last_changed: iso(t) });
  const states = {
    "person.a": st("person.a", "not_home", { friendly_name: "Ana" }, ago(5)),
    "event.yard_motion": st("event.yard_motion", iso(ago(1)), { friendly_name: "Yard camera motion", device_class: "motion", event_types: types, event_type: "camera_motion" }),
    "event.bell": st("event.bell", iso(ago(2)), { friendly_name: "Front doorbell", device_class: "doorbell", event_types: ["ring"], event_type: "ring" }),
    "binary_sensor.drive_person": st("binary_sensor.drive_person", "off", { friendly_name: "Drive person", device_class: "occupancy" }),
    "event.remote": st("event.remote", iso(ago(1)), { friendly_name: "Remote", device_class: "button", event_types: ["press"] }),
    "binary_sensor.salesperson_door": st("binary_sensor.salesperson_door", "off", { friendly_name: "x", device_class: "door" }),
  };
  const rows = {
    "person.a": [{ s: "home", lu: ago(90) }, { s: "not_home", lu: ago(5) }],
    "event.yard_motion": [{ s: iso(ago(9)), a: { event_type: "camera_person" }, lu: ago(9) }, { s: iso(ago(3)), a: { event_type: "camera_person" }, lu: ago(3) }, { s: "unavailable", a: {}, lu: ago(2.9) }, { s: iso(ago(1)), a: { event_type: "camera_motion" }, lu: ago(1) }],
    "event.bell": [{ s: "unknown", a: {}, lu: ago(70) }, { s: iso(ago(2)), a: { event_type: "ring" }, lu: ago(2) }],
    "binary_sensor.drive_person": [{ s: "unavailable", a: {}, lu: ago(70) }, { s: "on", a: {}, lu: ago(4) }, { s: "off", a: {}, lu: ago(3.9) }],
  };
  const hass = { states, entities: {}, devices: {}, areas: {}, config: { time_zone: "America/Chicago" }, callWS: async (m) => Object.fromEntries(m.entity_ids.map((e) => [e, rows[e] || []])) };
  const opts = { ...clean({}), h24: false }, found = units(hass, opts);
  assert.deepEqual(Object.keys(eyes(hass, found)).sort(), ["binary_sensor.drive_person", "event.bell", "event.yard_motion"]);
  const { world, found: f } = await load(hass, opts, NOW), what = () => happened(world, trip(world, NOW)).map((e) => [e.kind, e.place]);
  assert.deepEqual(what(), [["seen", "Yard"], ["ring", "Front"]]);
  const next = { ...hass, states: { ...states, "binary_sensor.drive_person": st("binary_sensor.drive_person", "on", states["binary_sensor.drive_person"].attributes) } };
  const real = Date.now; Date.now = () => NOW * 1000;
  try { assert.equal(keepUp(world, next, states, watched(f, opts)), true); } finally { Date.now = real; }
  assert.deepEqual(what().map((x) => x[1]), ["Yard", "Front", "Drive"]);
});

test("the demo's trip: a dog walker, a driver with a box, a gardener", async () => {
  const m = await at("E", { options: { timeline: "sensor.camera_timeline" } }), tr = trip(m.world, m.now), l = happened(m.world, tr);
  assert.deepEqual(l.map((e) => e.kind), ["seen", "package", "seen"]);
  assert.equal(told(l), "2 visits, a package.");
  assert.equal(l[1].words, "Driver leaving a box");
});

const motion = (name, area, more) => [name, area, { device_class: "motion", ...more }, "off", ago(0.1)];
const pulse = (...hours) => [[ago(100), "off"], ...hours.flatMap((h) => [[ago(h), "on"], [ago(h) + 60, "off"]])];
const AREAS = { hall: "Hall", kit: "Kitchen", yard: "Back yard" };
test("movement inside is told once per stretch; the garden, the leaving itself and a robot at work are not", () => {
  const things = { "binary_sensor.hall": motion("Hall motion", "hall"), "binary_sensor.kit": motion("Kitchen motion", "kit"), "binary_sensor.yard": motion("Yard motion", "yard"), "binary_sensor.porch": motion("Porch light motion", "hall") };
  const run = (hist, more = {}) => home({ left: [9, 8], areas: AREAS, things: { ...things, ...more.things }, history: { ...Object.fromEntries(Object.keys(things).map((e) => [e, pulse()])), ...hist } });
  assert.equal(told(run({ "binary_sensor.yard": pulse(5), "binary_sensor.porch": pulse(4), "binary_sensor.hall": pulse(7.95) }).events), "All quiet.");
  const m = run({ "binary_sensor.hall": pulse(5), "binary_sensor.kit": pulse(4.9, 4.8) });
  assert.deepEqual(m.events.map((e) => [e.kind, e.place, e.t]), [["motion", "in 2 rooms", ago(5)]]);
  assert.equal(told(m.events), "Motion in 2 rooms.");
  assert.equal(told(run({ "binary_sensor.kit": pulse(5) }).events), "Motion in the kitchen.");
  assert.equal(told(run({ "binary_sensor.kit": pulse(5, 2) }).events), "Motion inside 2 times.");
  const robot = { things: { "vacuum.r": ["Robot", "hall", {}, "docked", ago(4)] } };
  assert.equal(told(run({ "binary_sensor.kit": pulse(4.5, 3.95), "vacuum.r": [[ago(100), "docked"], [ago(5), "cleaning"], [ago(4), "docked"]] }, robot).events), "All quiet.");
  assert.equal(told(run({ "binary_sensor.kit": pulse(3), "vacuum.r": [[ago(100), "docked"], [ago(5), "cleaning"], [ago(4), "docked"]] }, robot).events), "Motion in the kitchen.");
  assert.equal(told(run({ "binary_sensor.kit": pulse(7, 6, 5, 4, 3, 2) }).events), "All quiet.", "a cat lives here");
});

test("a leak that came and went is told after it is over; one that began before is not of the trip", () => {
  const leak = (rows, state = "off") => home({ left: [9, 8], areas: AREAS, things: { "binary_sensor.leak": ["Sink leak sensor", "kit", { device_class: "moisture" }, state, rows.at(-1)[0]] }, history: { "binary_sensor.leak": rows } });
  const m = leak([[ago(100), "off"], [ago(5), "on"], [ago(4.8), "off"], [ago(4.5), "on"], [ago(4.4), "off"]]);
  assert.equal(told(m.events), "Water at the kitchen sink, now dry.");
  assert.equal(told([...m.events, { t: NOW, kind: "seen", place: "x", words: "" }]), "Water at the kitchen sink, a visit.");
  assert.equal(told(leak([[ago(100), "off"], [ago(5), "on"]], "on").events), "Water at the kitchen sink.");
  assert.equal(told(leak([[ago(100), "on"], [ago(5), "off"]]).events), "All quiet.");
  assert.equal(told(leak([[ago(100), "off"], [ago(5), "unavailable"], [ago(4), "off"]]).events), "All quiet.");
});

test("on a longer trip a time says its day too", () => {
  const e = { kind: "seen", t: ago(30), place: "Garden", words: "" }, o = { h12: true };
  assert.equal(label(e, true, "America/Chicago", { ...o, now: NOW })[0], "Mon 5:30 PM");
  assert.equal(label({ ...e, t: ago(2) + 0.37 }, true, "America/Chicago", { ...o, now: NOW + 0.81 })[0], "9:30");
});

/** A recorder that answers from rows, for a home that was off from `down` to `up` (hours ago), and restarted at each of `again`. */
function recorder({ down, up, every = 300, more = {}, again = [] }) {
  const iso = (t) => new Date(t * 1000).toISOString(), H = 3600;
  const things = { "lock.a": "locked", "lock.b": "locked", "binary_sensor.door": "off", "light.x": "off", "binary_sensor.kit": "off", "person.a": "not_home", "sensor.power": "4" };
  const attrs = { "binary_sensor.door": { device_class: "door" }, "binary_sensor.kit": { device_class: "motion" }, "sensor.power": { unit_of_measurement: "W" } };
  const states = Object.fromEntries(Object.entries(things).map(([e, s]) => [e, { entity_id: e, state: s, attributes: { friendly_name: e, ...attrs[e] }, last_changed: iso(ago(up ?? 100)), last_updated: iso(NOW - 5) }]));
  const rows = Object.fromEntries(Object.entries(things).map(([e, s]) => [e, [{ s, lu: ago(200) }, ...[...(up ? [up] : []), ...again].flatMap((h) => [{ s: "unavailable", lu: ago(h) - 20 }, { s, lu: ago(h) }])]]));
  rows["person.a"] = [{ s: "home", lu: ago(200) }, { s: "not_home", lu: ago(190) }, ...[...(up ? [up] : []), ...again].map((h) => ({ s: "not_home", lu: ago(h) }))];
  rows["sensor.power"] = []; for (let t = ago(239); t < NOW; t += every) if (!up || t < ago(down) || t > ago(up)) rows["sensor.power"].push({ s: "4", lu: t });
  if (up) { rows["sensor.power"].push({ s: "5", lu: ago(up) - 40 }, { s: "6", lu: ago(up) - 10 }); rows["sensor.power"].sort((a, b) => a.lu - b.lu); } // it speaks before the rest
  Object.assign(rows, more);
  const asked = [];
  return { asked, hass: { states, entities: { "binary_sensor.kit": { area_id: "kit" } }, devices: {}, areas: { kit: { area_id: "kit", name: "Kitchen" } }, config: { time_zone: "America/Chicago" }, callWS: async (m) => {
    asked.push(m); const a = Date.parse(m.start_time) / 1000, b = Date.parse(m.end_time) / 1000;
    return Object.fromEntries(m.entity_ids.map((e) => { const l = rows[e] || [], first = m.include_start_time_state === false ? null : l.filter((r) => r.lu <= a).pop(); return [e, [...(first ? [{ ...first, lu: a }] : []), ...l.filter((r) => r.lu > a && r.lu <= b)]]; }));
  } } };
}
async function away(r) {
  const opts = { ...clean({}), h24: false }, { world } = await load(r.hass, opts, NOW), more = await lookBack(r.hass, world, NOW);
  return { world, more, said: told(happened(world, trip(world, NOW))) };
}
test("the hours Home Assistant was not running are told, a restart is not", async () => {
  const long = await away(recorder({ down: 23, up: 20 }));
  assert.match(long.said, /^The house was offline for 3 h( 5 min)?\.$/);
  assert.ok(Math.abs(long.world.gaps[0].to - ago(20)) < 60 && Math.abs(long.world.gaps[0].from - ago(23)) <= 300);
  assert.equal((await away(recorder({ down: 20.1, up: 20 }))).said, "All quiet.");
  // A door that was used just before does not shorten it.
  const l = (await away(recorder({ down: 20.5, up: 20, more: { "binary_sensor.door": [{ s: "off", lu: ago(200) }, { s: "on", lu: ago(20.52) }, { s: "off", lu: ago(20.51) }, { s: "off", lu: ago(20) }] } }))).world.gaps;
  assert.ok(l.length === 1 && Math.abs(l[0].to - ago(20)) < 60);
  assert.equal((await away(recorder({}))).said, "All quiet.");
  assert.equal((await away(recorder({ down: 23, up: 20, every: 7200 }))).said, "All quiet.", "a home that rarely speaks tells nothing by its silence");
});
test("an outage that began within the days that are read is told at any length: past a day as “more than”, for it is looked for at a few distances only", async () => {
  const day = await away(recorder({ down: 44.5, up: 20 }));
  assert.equal(day.said, "The house was offline for 1 day.", "half an hour past the day: its beginning is still found");
  assert.ok(Math.abs(day.world.gaps[0].from - ago(44.5)) <= 300 && !day.world.gaps[0].more);
  for (const [down, said] of [[45.5, "more than 1 day"], [60, "more than 1 day"], [92, "more than 2 days"], [150, "more than 4 days"]]) {
    const r = recorder({ down, up: 20 }), m = await away(r);
    assert.equal(m.said, `The house was offline for ${said}.`, `${down - 20} h`);
    assert.deepEqual([m.world.gaps[0].more, Math.abs(m.world.gaps[0].to - ago(20)) < 60], [true, true]);
    assert.ok(r.asked.filter((q) => q.entity_ids.includes("sensor.power")).length <= 7, "a handful of small questions, however long it was");
  }
  // With other things that happened it is one of them: "offline for more than".
  const e = (await away(recorder({ down: 92, up: 20, more: { "binary_sensor.kit": [{ s: "off", lu: ago(200) }, { s: "on", lu: ago(10) }, { s: "off", lu: ago(9.9) }] } }))).said;
  assert.equal(e, "Motion inside, offline for more than 2 days.");
  // An outage that ended before they left is not known of (starts are looked for in the trip only): an hour that was
  // silent then does not make the one after it longer. Here: off for 20 h, on for 14 h in which they left, off for 26 h.
  const power = []; for (let t = ago(239); t < NOW; t += 300) if ((t < ago(80) || t > ago(60)) && (t < ago(46) || t > ago(20))) power.push({ s: "4", lu: t });
  const two = await away(recorder({ down: 46, up: 20, more: { "sensor.power": power, "person.a": [{ s: "home", lu: ago(200) }, { s: "not_home", lu: ago(50) }, { s: "not_home", lu: ago(20) }] } }));
  assert.equal(two.said, "The house was offline for more than 1 day.");
  assert.ok(Math.abs(two.world.gaps[0].from - ago(44)) < 60, "a day is known, and the hour before it; no more");
  // A home that rarely speaks tells nothing by a long silence either, and nothing is claimed of the time before the ten days that are read.
  assert.equal((await away(recorder({ down: 92, up: 20, every: 7200 }))).said, "All quiet.");
  assert.equal((await away(recorder({ down: 239, up: 20 }))).said, "All quiet.");
});
test("an early outage is told however often Home Assistant restarted after it, and a restart costs one small question", async () => {
  const later = [18, 16, 14, 12, 10, 8, 6, 4];
  for (const n of [5, 6, 8]) assert.match((await away(recorder({ down: 23, up: 20, again: later.slice(0, n) }))).said, /^The house was offline for 3 h( 5 min)?\.$/, `${n} restarts after it`);
  const r = recorder({ again: later }), m = await away(r), power = r.asked.filter((q) => q.entity_ids.includes("sensor.power"));
  assert.equal(m.said, "All quiet.");
  assert.equal(power.length, 8);
  assert.ok(power.every((q) => Date.parse(q.end_time) - Date.parse(q.start_time) <= 30 * 60 * 1000), "half an hour before each, not two");
  // A long outage, then one that restarted twice in five minutes: the second start is no outage of its own.
  const twice = await away(recorder({ down: 92, up: 20, again: [19.95, 10] }));
  assert.equal(twice.said, "The house was offline for more than 2 days.");
});
test("on a trip of days the movement of the first ones is read too, and an ordinary day reads no more than before", async () => {
  const kit = [{ s: "off", lu: ago(200) }, { s: "on", lu: ago(80) }, { s: "off", lu: ago(79.9) }];
  assert.equal((await away(recorder({ more: { "binary_sensor.kit": kit } }))).said, "Motion in the kitchen.");
  const r = recorder({ more: { "person.a": [{ s: "not_home", lu: ago(200) }, { s: "home", lu: ago(90) }] } }); r.hass.states["person.a"] = { ...r.hass.states["person.a"], state: "home" };
  const { world } = await load(r.hass, { ...clean({}), h24: false }, NOW), n = r.asked.length;
  assert.equal(await lookBack(r.hass, world, NOW), false);
  assert.equal(r.asked.length, n);
  const gone = recorder({ down: 23, up: 20 }), o = { ...clean({}), h24: false }, had = await load(gone.hass, o, NOW);
  gone.hass.callWS = async () => { throw new Error("gone"); };
  assert.equal(await lookBack(gone.hass, had.world, NOW), false);
});

test("the demo's week away: everything the line can hold", async () => {
  const m = await at("I", { options: { timeline: "sensor.camera_timeline" } }); await lookBack(m.hass, m.world, m.now);
  const tr = trip(m.world, m.now), l = happened(m.world, tr);
  assert.deepEqual(l.map((e) => e.kind), ["package", "danger", "offline", "entry", "seen", "motion"]);
  assert.equal(told(l), "Water at the kitchen sink, someone came in, 4 more.");
});

test("places on a line move apart by as little as can be, and what is pinned stays where it is put", () => {
  const r = (l) => l.map((x) => Math.round(x * 10) / 10), G = (n, lead = 17, tail = 17) => [lead, ...Array(n - 1).fill(38), tail];
  // Nothing too close: nothing moves. Too close: the least move that parts them, about where they stood.
  assert.deepEqual(r(spread([40, 120, 200], G(3), 300)), [40, 120, 200]);
  assert.deepEqual(r(spread([100, 104, 108], G(3), 300)), [66, 104, 142]);
  assert.deepEqual(r(spread([100, 104, 108, 150], G(4), 300)), [58.5, 96.5, 134.5, 172.5], "one more is pushed along, and shares the move");
  // The line's ends are kept free, and nothing changes places.
  assert.deepEqual(r(spread([2, 4, 6, 200], G(4), 300)), [17, 55, 93, 200]);
  assert.deepEqual(r(spread([296, 297, 299], G(3, 17, 41), 300)), [183, 221, 259]);
  assert.deepEqual(r(spread([30, 20, 10], G(3), 300)), [17, 55, 93], "given out of order, they stand in the order given");
  // More than the line holds: all of them nearer by the same share.
  const many = spread([5, 6, 7, 8, 9, 10], G(6), 120);
  assert.deepEqual(r(many.slice(1).map((x, i) => x - many[i])), Array(5).fill(r([(38 * 120) / 224])[0]));
  // Pinned: that one stands where it is put, the others make room on either side.
  assert.deepEqual(r(spread([100, 104, 108], G(3), 300, { i: 0, x: 104 })), [104, 142, 180]);
  assert.deepEqual(r(spread([100, 104, 108], G(3), 300, { i: 2, x: 104 })), [28, 66, 104]);
  // No room on one side: by default the pinned one gives way; told how tight the others may stand, they move closer first.
  assert.deepEqual(r(spread([40, 44, 48, 52], G(4), 300, { i: 3, x: 100 })), [17, 55, 93, 131]);
  assert.deepEqual(r(spread([40, 44, 48, 52], G(4), 300, { i: 3, x: 100, tight: 0.6 })), [17, 44.7, 72.3, 100]);
  assert.deepEqual(r(spread([40, 44, 48, 52], G(4), 300, { i: 3, x: 60, tight: 0.6 })), [17, 39.8, 62.6, 85.4], "and only then the pinned one");
  assert.deepEqual(spread([], [0], 300), []);
});

test("a line drawn through the places that were set: where a moment stands on it, and which moment is where", () => {
  const ts = [0, 100, 110, 400], xs = [0, 50, 150, 200];
  assert.deepEqual([0, 50, 100, 105, 110, 255, 400, 500, -5].map((t) => place(ts, xs, t)), [0, 25, 50, 100, 150, 175, 200, 200, 0]);
  assert.deepEqual([0, 25, 50, 100, 150, 175, 200, 260, -3].map((x) => moment(ts, xs, x)), [0, 50, 100, 105, 110, 255, 400, 400, 0]);
  // To scale it is the straight line it was.
  assert.equal(moment([1000, 2000], [0, 288], 72), 1250); assert.equal(place([1000, 2000], [0, 288], 1250), 72);
  // Two things at one moment, moved apart: between them it is that moment.
  assert.equal(moment([0, 50, 50, 100], [0, 80, 120, 200], 100), 50);
});

test("a knob slides under the finger and comes to rest on each thing: it never stops short, never jumps, never goes back, and is never far", () => {
  const n = [40, 100, 138, 146].map((x) => ({ x, reach: 25 }));
  assert.equal(slide(70, n), 70, "between two far things: under the finger");
  assert.equal(slide(40, n), 40, "on a thing: on it"); for (const d of [-3, -1, 1, 3]) assert.ok(Math.abs(slide(40 + d, n) - 40) < 0.7, "and as good as on it for a few px");
  assert.ok(slide(50, n) > 40 && slide(50, n) < 50, "leaving it: on the way back to the finger");
  assert.equal(slide(119, n), 119, "half way between two near ones"); assert.equal(slide(142, n), 142);
  for (let x = -20, was = null, step = null; x <= 220; x += 0.25) {
    const k = slide(x, n); assert.ok(Math.abs(k - x) <= 0.15 * 25, `${k} at ${x}`);
    if (was !== null) { const s = k - was; assert.ok(s >= -1e-9 && s <= 0.34, `${was} to ${k} at ${x}`); if (step !== null) assert.ok(Math.abs(s - step) < 0.12, `no jerk: ${step} then ${s} at ${x}`); step = s; }
    was = k;
  }
  assert.equal(slide(12, []), 12); assert.ok(Math.abs(slide(41, [{ x: 40, reach: 25 }, { x: 40, reach: 25 }]) - 40) < 0.1, "two at one place are one");
});
