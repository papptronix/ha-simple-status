// What the review of 0.9.4 found: each of these fails on 0.9.4.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, card, clock, disconnect, flush, frame, heading, sentence, saw, marks, scrub, slot, tap, when } from "./helpers-card.mjs";
import { makeHome, OPTIONS } from "../demo/home.js";
import { ends, label } from "../src/trip.js";

async function open(key, change) {
  localStorage.clear(); const made = makeHome(key); if (change) change(made);
  clock.now = made.now; clock.perf = 100000; const el = card(OPTIONS), ws = made.hass.callWS;
  made.hass.callWS = (m) => (made.ws || ws)(m); made.hass.callService = async () => {};
  el.hass = made.hass; frame(); await flush(); advance(1000); await flush();
  /** Things change now (or at t). */
  const set = async (patch) => {
    const states = { ...made.hass.states };
    for (const [e, p] of Object.entries(patch)) { const iso = new Date((p.t ?? clock.now) * 1000).toISOString(), s = states[e]; states[e] = { ...s, state: p.state ?? s.state, attributes: { ...s.attributes, ...p.attributes }, last_changed: iso, last_updated: iso }; }
    made.hass = { ...made.hass, states }; el.hass = made.hass; frame(); await flush(); advance(1000); await flush();
  };
  const seen = (e) => set({ "sensor.camera_timeline": { attributes: { entries: [e, ...made.hass.states["sensor.camera_timeline"].attributes.entries] } } });
  const key_ = (k) => { el.shadowRoot.parts[".line"].on.keydown({ key: k, preventDefault() {} }); frame(); };
  return { el, made, set, seen, key: key_, clear: async () => { tap(el, "seen"); frame(); await flush(); advance(1000); }, done: () => disconnect(el) };
}
const under = (el) => slot(el).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

test("what comes after “Clear” is news, however soon: the bell, a package, movement in another room", async () => {
  const c = await open("F");
  await c.seen({ t: clock.now, k: ["person"], n: "Driveway", c: "Van in the driveway" });
  assert.equal(heading(c.el), "Van in the driveway.");
  advance(60000); await c.clear();
  assert.equal(heading(c.el), "All quiet.");
  advance(120000); await c.seen({ t: clock.now, k: ["ring", "person"], n: "Front door", c: "Man ringing the bell" });
  assert.equal(heading(c.el), "Man ringing the bell.", "three minutes after the van, two after “Clear”");
  await c.clear(); advance(120000); await c.set({ "binary_sensor.package": { state: "on" } });
  assert.equal(heading(c.el), "A package came.");
  await c.clear();
  for (const e of ["binary_sensor.garage_motion", "binary_sensor.kitchen_motion"]) { await c.set({ [e]: { state: "on" } }); advance(60000); await c.set({ [e]: { state: "off" } }); if (e.includes("garage")) { assert.equal(heading(c.el), "Motion in the garage."); await c.clear(); assert.equal(heading(c.el), "All quiet."); advance(8 * 60000); } }
  assert.equal(heading(c.el), "Motion in the kitchen.");
  advance(61000); await c.clear(); advance(3600000); await flush(); assert.equal(heading(c.el), "All quiet.", "and put away it stays");
  c.done();
});
test("“Clear” puts away what stands on the screen: not what rang just before and is listed only after it", async () => {
  const c = await open("F");
  await c.seen({ t: clock.now, k: ["person"], n: "Garden", c: "Gardener raking" });
  advance(10 * 60000); const rang = clock.now; advance(5000); await c.clear(); assert.equal(heading(c.el), "All quiet.");
  advance(20000); await c.seen({ t: rang, k: ["ring"], n: "Front door", c: "Man ringing the bell" });
  assert.equal(heading(c.el), "Man ringing the bell.");
  c.done();
});
test("three rooms that light up in one second are three things: each is found", async () => {
  const c = await open("F"), T = clock.now; c.made.ws = async (m) => (m.type === "logbook/get_events" ? [] : {});
  await c.set({ "light.hall": { state: "on", t: T }, "light.kitchen": { state: "on", t: T + 0.1 }, "light.office": { state: "on", t: T + 0.2 } });
  for (let i = 0; i < 5; i++) { advance(61000); await flush(); } advance(3600000); await flush();
  const said = c.el._spots.map((s) => s.x).map((x) => { scrub(c.el, x); return under(c.el); });
  assert.deepEqual(said.map((s) => (s.match(/in the \w+/) || [])[0]), ["in the hall", "in the kitchen", "in the office"]);
  c.done();
});
test("a weekday names a day of the last six; before that it is a date", () => {
  const TZ = "America/Chicago", now = Date.parse("2026-02-11T22:05:00Z") / 1000, o = { h12: true, now }, at = (d) => label({ t: now - d * 86400 - 3600, kind: "seen", place: "Garden", words: "" }, false, TZ, o)[0];
  assert.deepEqual([0, 1, 6, 7, 8].map(at), ["3:05", "Tue 3:05 PM", "Thu 3:05 PM", "Feb 4 3:05 PM", "Feb 3 3:05 PM"]);
  const l = ends({ from: now - 10 * 86400, to: now, out: true, open: true, far: true }, TZ, o).map((e) => e.text);
  assert.equal(new Set(l.map((t) => t.replace(/^since /, ""))).size, l.length, `no day twice: ${l}`);
});
test("the keys come back to now, and go on from where they are", async () => {
  const a = await open("A"); a.key("ArrowRight"); assert.match(when(a.el), / \| Back$/); a.key("ArrowLeft"); assert.match(when(a.el), /^Everyone/); a.key("ArrowLeft"); assert.match(when(a.el), / \| Back$/); a.key("ArrowRight"); assert.match(when(a.el), /^Everyone/); a.done();
  const i = await open("I"); i.key("Home"); i.key("ArrowRight"); assert.match(when(i.el), /^Fri 12:41 PM/, "from the beginning to the first thing"); assert.equal(heading(i.el), "Driver leaving a box."); i.key("End"); assert.match(when(i.el), /^Out 6 days/); i.done();
});
test("one visit that left a package: the sentence says that a package came, and its caption, which does not, is the line under it", async () => {
  const c = await open("F");
  await c.seen({ t: clock.now, k: ["ring", "person"], n: "Front door", c: "Man ringing the bell", picture: "/demo/driver.svg" });
  assert.equal(heading(c.el), "Man ringing the bell.");
  advance(90000); await c.set({ "binary_sensor.package": { state: "on" } });
  assert.equal(heading(c.el), "A package came.");
  assert.equal(saw(c.el), "Man ringing the bell");
  c.done();
});
test("each thing that is set to come is felt once as the finger passes it, not at every pixel", async () => {
  const c = await open("A"), line = c.el.shadowRoot.parts[".line"], ticks = () => c.el.events.filter((e) => e.type === "haptic" && e.detail === "medium").length;
  let t = clock.perf; line.on.pointerdown({ pointerId: 1, clientX: 226, button: 0, timeStamp: t }); frame(); const from = ticks();
  for (let x = 226; x >= 172; x--) { t += 16.7; advance(16.7); line.on.pointermove({ pointerId: 1, clientX: x, timeStamp: t }); frame(); }
  assert.equal(c.el._next.soon.length, 3, "good night, the lights dim, lights out");
  assert.equal(ticks() - from, 3);
  c.done();
});
