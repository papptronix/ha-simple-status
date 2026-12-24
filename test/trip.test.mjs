// A house left alone: when it is a trip, what happened in it, and how few words tell it.
import test from "node:test";
import assert from "node:assert/strict";
import { ends, gather, gone, happened, label, told, trip } from "../src/trip.js";
import { eyes, keepUp, load, watched } from "../src/data.js";
import { clean } from "../src/options.js";
import { units } from "../src/world.js";
import { at, DAY, NOW, tiny } from "./helpers.mjs";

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
  assert.equal(told([e("seen", { words: "x".repeat(60) })]), "Someone was seen.", "a long caption is for the picture");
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
  assert.equal(gone(out(3)), "Away · 3 h");
  assert.equal(gone(out(3, { open: true })), "Away");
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
