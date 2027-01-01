// A package is told also when it is not the first, and when nobody was seen bringing it.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, card, clock, disconnect, flush, frame, heading, marks, saw, scrub, slot, tap, when } from "./helpers-card.mjs";
import { brought, noted } from "../src/trip.js";
import { makeHome, OPTIONS } from "../demo/home.js";

/** Moment F: nobody home since 9:06, 11:20 now, all quiet. seen: one more entry of the cameras' timeline. */
async function open(key = "F", list = []) {
  localStorage.clear();
  const made = makeHome(key);
  clock.now = made.now; clock.perf = 100000;
  const el = card(OPTIONS), line = Object.keys(made.hass.states).find((k) => Array.isArray(made.hass.states[k].attributes?.entries));
  const put = async (states) => { const iso = new Date(clock.now * 1000).toISOString(), st = { ...made.hass.states }; for (const [e, x] of Object.entries(states)) st[e] = { ...st[e], ...x, attributes: { ...st[e].attributes, ...x.attributes }, last_updated: iso, ...(x.state !== undefined && x.state !== st[e].state ? { last_changed: iso } : {}) }; made.hass = { ...made.hass, states: st }; el.hass = made.hass; frame(); await flush(); advance(1000); await flush(); };
  const seen = (...e) => put({ [line]: { attributes: { entries: [...e.map((x) => ({ s: "doorbell", n: "Front door", d: null, b: null, ...x })), ...(made.hass.states[line].attributes.entries || [])] } } });
  el.hass = made.hass; frame(); await flush(); advance(1000); await flush();
  if (list.length) await seen(...list.map((x) => ({ ...x, t: made.now - x.ago })));
  return { el, made, put, seen, done: () => disconnect(el) };
}
const kinds = (c) => c.el._events.map((e) => e.kind);

test("a caption that tells a delivery is a package; one that only names a box, or that takes one away, is a visit", () => {
  for (const w of ["Delivery driver dropping off packages at door", "Driver leaving a box", "Courier places two parcels on the step", "Man putting an envelope by the door", "Package left by the door", "Woman sets a box down"]) assert.equal(brought("seen", w), "package", w);
  for (const w of ["Man holding a box", "Man leaving with a box", "Delivery driver picking up packages", "Someone takes a package away", "Driver carrying a parcel", "Kid leaving on a scooter", "Van in the driveway", "", undefined]) assert.equal(brought("seen", w), "seen", String(w));
  assert.equal(brought("ring", "Driver leaving a box"), "package"); assert.equal(brought("door", "Driver leaving a box"), "door");
});

test("the second delivery of a time out is a package too, though one lies there already", async () => {
  const c = await open("F", [{ ago: 3600, k: ["person"], c: "Driver leaving a box" }]);
  assert.deepEqual(kinds(c), ["package"]); assert.equal(heading(c.el), "Driver leaving a box.");
  await c.seen({ t: clock.now, k: ["person", "package"], c: null, package: "A small box by the pillar" });
  assert.deepEqual(kinds(c), ["package", "package"]);
  assert.equal(heading(c.el), "2 packages."); assert.equal(saw(c.el), "", "no picture of it yet, and what it is stands over the line");
  assert.match(slot(c.el), /A small box by the pillar/);
  c.done();
});

test("a package that nobody was seen bringing: what it is, between which two looks, and the picture it was found in", async () => {
  const c = await open(), T = clock.now;
  await c.seen({ t: T, after: T - 1800, k: ["package"], c: "A large box by the pillar", look: "aw12" });
  assert.deepEqual(kinds(c), ["package"]); assert.equal(heading(c.el), "A large box by the pillar.");
  assert.deepEqual(c.el._events[0].pics, ["/media/local/bestnest/.looks/aw12.webp"]);
  assert.match(marks(c.el), />by 11:20</, "under its mark: by then");
  advance(3600000); await flush();
  scrub(c.el, c.el._spots[0].x);
  assert.match(when(c.el), /^10:50 – 11:20 AM/); assert.equal(heading(c.el), "A large box by the pillar.");
  c.done();
});

test("it does not become part of the visit before it, and the sensor that turns on with it makes no second one", async () => {
  const c = await open(), T = clock.now;
  await c.seen({ t: T, k: ["person"], n: "Garden", s: "garden", c: "Neighbour at the gate" });
  advance(4 * 60000); await flush();
  await c.seen({ t: clock.now, after: clock.now - 1800, k: ["package"], c: "A large box by the pillar" });
  await c.put({ "binary_sensor.package": { state: "on" } });
  assert.deepEqual(kinds(c), ["seen", "package"]); assert.equal(heading(c.el), "A visit, a package.");
  c.done();
});

test("after “Clear” another package is news, and what is not a time between two looks is not said to be one", async () => {
  const c = await open("F", [{ ago: 3600, k: ["person"], c: "Driver leaving a box" }]);
  tap(c.el, "seen"); frame(); await flush(); advance(1000); assert.equal(heading(c.el), "All quiet.");
  advance(60000); await c.seen({ t: clock.now, after: clock.now - 1800, k: ["package"], c: "A tube by the door" });
  assert.equal(heading(c.el), "A package came."); assert.match(slot(c.el), /A tube by the door/);
  assert.equal(noted([{ t: 100, after: 200, k: ["package"], n: "Door", c: "A box" }])[0].after, undefined);
  c.done();
});

test("at home, in the night: a package found by a look stands on the day line", async () => {
  const c = await open("M"), T = clock.now, n = (marks(c.el).match(/class="dot was came"/g) || []).length;
  advance(20 * 60000); await c.seen({ t: T + 60, after: T - 1740, k: ["package"], c: "A large box by the pillar" });
  advance(31000); await flush();
  assert.equal(c.el._marks.filter((m) => m.kind === "package" && m.words === "A large box by the pillar").length, 1);
  assert.ok((marks(c.el).match(/class="dot was came"/g) || []).length >= n);
  c.done();
});

/** Moment Q: home, 9:10 PM, a package since 8:56 and the back door opened for it at 8:57. */
const shot = (c) => (slot(c.el).match(/<button class="shot" data-act="(\w+)".*?<img src="([^"]*)"/) || []).slice(1);

test("at home: a package at the door is its picture, where the button was that led to it; a touch opens its page", async () => {
  const c = await open("Q");
  assert.equal(heading(c.el), "All is well."); assert.deepEqual(shot(c), ["package", "/demo/porch.svg"]); assert.doesNotMatch(slot(c.el), /See the package/);
  const gone = []; globalThis.history.pushState = (...a) => gone.push(a[2]);
  tap(c.el, "package"); assert.deepEqual(gone, [OPTIONS.package.path]);
  // What was checked is open: the list has the room, and the button leads there.
  tap(c.el, "proof"); frame(); assert.deepEqual(shot(c), []); assert.match(slot(c.el), /See the package/); tap(c.el, "proof"); frame(); assert.equal(shot(c).length, 2);
  // The word: the same picture, and nothing twice.
  tap(c.el, "word", "package"); frame(); assert.equal(shot(c).length, 2); assert.doesNotMatch(slot(c.el), /class="cap"/);
  await c.put({ "camera.front_door": { attributes: { entity_picture: null } } }); advance(31000); await flush(); advance(1000); await flush();
  assert.deepEqual(shot(c)[0], "package", "the porch cannot be shown: the picture of its delivery"); assert.match(shot(c)[1], /driver/);
  await c.put({ "binary_sensor.package": { state: "off", attributes: { seen_at: null, what: null } } });
  assert.equal(slot(c.el), "", "taken in: the screen is empty again");
  assert.equal(c.el._marks.filter((m) => m.kind === "package").length, 1, "and the line keeps it");
  c.done();
});

test("at home: the line stops at who brought it, and beside it the picture stays", async () => {
  const c = await open("Q"), m = c.el._marks.find((x) => x.kind === "package"), d = c.el._dots.find((x) => x.key === m.key);
  assert.equal(m.words, "two brown boxes by the door");
  scrub(c.el, d.x); await flush();
  assert.equal(c.el._held, m.key); assert.match(when(c.el), /^8:55 PM/); assert.equal(heading(c.el), "Two brown boxes by the door."); assert.equal(shot(c)[0], "event"); assert.match(shot(c)[1], /driver/);
  c.el._held = null; c.el._scrub = m.box + 240; c.el._refresh(); frame();
  assert.equal(heading(c.el), "All was well."); assert.equal(shot(c)[0], "event"); assert.match(shot(c)[1], /driver/, "four minutes after it: the same picture");
  c.el._scrub = m.box - 600; c.el._refresh(); frame(); assert.deepEqual(shot(c), [], "and none before it came");
  c.done();
});

test("a package that comes while the screen is on: told at once, and what its camera recorded is asked for then", async () => {
  const c = await open("M"), asked = []; const ws = c.made.hass.callWS; c.made.hass = { ...c.made.hass, callWS: (m) => { asked.push(m.type); return ws(m); } }; c.el.hass = c.made.hass; await flush();
  const at = new Date(clock.now * 1000).toISOString(); asked.length = 0;
  await c.put({ "binary_sensor.package": { state: "on", attributes: { seen_at: at, what: "a tube" } } });
  assert.equal(asked.filter((t) => t === "media_source/browse_media").length, 1); assert.deepEqual(shot(c), ["package", "/demo/porch.svg"]);
  await c.put({ "binary_sensor.package": { attributes: { note: 1 } } }); assert.equal(asked.filter((t) => t === "media_source/browse_media").length, 1, "once");
  c.done();
});
