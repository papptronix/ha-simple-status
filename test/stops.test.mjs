// What stands at one place of the line, as the finger finds it: all of it is told, also the small things that have no
// picture and stand behind another, and it stays until the finger has moved on.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, buttons, caption, card, clock, disconnect, drag, flush, frame, heading, sentence, saw, lift, marks, scrub, slot, tap, top, when } from "./helpers-card.mjs";
import { hoursOn } from "../src/clock.js";
import { here } from "../src/visits.js";
import { makeHome, OPTIONS } from "../demo/home.js";

const TZ = "America/Chicago", T = (iso) => Date.parse(iso) / 1000, o = { h12: true, now: T("2026-02-11T20:50:00Z") }; // Wednesday 2:50 PM
async function open(key) {
  localStorage.clear();
  const made = makeHome(key), calls = [];
  clock.now = made.now; clock.perf = 100000;
  const el = card(OPTIONS);
  made.hass.callService = async (d, s, data) => { calls.push([d, s, data.entity_id]); };
  el.hass = made.hass; frame(); await flush(); advance(6000); await flush();
  return { el, made, calls, done: () => disconnect(el) };
}
const thing = (kind, t, more = {}) => ({ kind, t, end: t, place: "", words: "", pics: [], path: "", ...more });
const tv = (t, m) => thing("switch", t, { end: t + m * 60, on: true, what: "tv", unit: "media_player.tv", place: "in the den" }), music = (t, m) => thing("switch", t, { end: t + m * 60, on: true, what: "music", unit: "media_player.box", place: "in the kitchen" });

test("one place on the line as one sentence: one thing in its own words, several all named", () => {
  const t = T("2026-02-11T16:00:00Z"), say = (l, shown = false) => here(l, shown, TZ, o);
  assert.deepEqual(say([tv(t, 85)]), ["The TV was on in the den for 1 h 25 min, until 11:25.", ""]);
  assert.deepEqual(say([tv(t, 30), tv(t + 7200, 30), tv(t + 9000, 30)]), ["The TV was on in the den 3 times.", ""]);
  assert.deepEqual(say([tv(t, 30), music(t + 3600, 20), thing("seen", t + 4000)]), ["A visit, TV in the den, music in the kitchen.", ""], "a small thing beside a visit is named, not counted");
  assert.deepEqual(say([thing("seen", t, { place: "Front gate", words: "Man with a ladder" })], true), ["Man with a ladder.", ""], "what the camera saw is the sentence, and the picture says where");
  assert.deepEqual(say([thing("seen", t, { place: "Front gate", words: "Man with a ladder" })]), ["Man with a ladder.", "Front gate"], "without one the sentence has them");
  assert.deepEqual(say([thing("seen", t, { place: "Front gate" })]), ["Person at the front gate.", ""]);
  assert.deepEqual(say([thing("seen", t, { place: "Front gate", words: "Man with a ladder and two buckets who stops to look at the roof" })], true), ["Person at the front gate.", "Man with a ladder and two buckets who stops to look at the roof"], "too long for a sentence: under it");
  assert.deepEqual(say([thing("package", t, { place: "Front door" })], true), ["A package came.", ""]);
  assert.deepEqual(say([thing("package", t, { place: "Front door", words: "Driver leaving a box" })], true), ["Driver leaving a box.", ""], "it says itself what came");
  assert.deepEqual(say([thing("package", t, { place: "Front door", words: "Man at the door" })], true), ["A package came.", "Man at the door"], "it does not: nothing that is known is left out");
  assert.deepEqual(say([thing("ring", t, { place: "Front door" })], true), ["Someone rang.", ""]);
  assert.deepEqual(say([thing("ring", t, { place: "Front door" })]), ["Someone rang.", "Front door"], "without a picture, also where");
  assert.deepEqual(say([thing("ring", t, { place: "Front door", words: "Man with a ladder" })], true), ["Someone rang.", "Man with a ladder"]);
  assert.deepEqual(say([thing("motion", t, { place: "in the garage" })]), ["Motion in the garage.", ""]);
});

test("from its first hour to its last", () => {
  const h = (a, b) => hoursOn(T(a), T(b), o.now, TZ, o);
  assert.equal(h("2026-02-11T16:00:00Z", "2026-02-11T16:00:20Z"), "10:00 AM", "one minute is one hour");
  assert.equal(h("2026-02-11T16:00:00Z", "2026-02-11T17:30:00Z"), "10:00 – 11:30 AM");
  assert.equal(h("2026-02-11T17:10:00Z", "2026-02-11T19:05:00Z"), "11:10 AM – 1:05 PM");
  assert.equal(h("2026-02-08T20:10:00Z", "2026-02-09T00:40:00Z"), "Sun 2:10 – 6:40 PM");
  assert.equal(h("2026-02-09T05:10:00Z", "2026-02-09T07:05:00Z"), "Sun 11:10 PM – Mon 1:05 AM");
  assert.equal(hoursOn(T("2026-02-08T20:10:00Z"), T("2026-02-09T00:40:00Z"), o.now, TZ, { h12: false }), "Sun 14:10 – 18:40");
});

test("three days out: the small things behind one dot are told together, stay while the finger passes, and a short rest opens them", async () => {
  // Moment X: a TV that woke by itself three times on Sunday is one dot; on Monday music, a visit and the TV are one.
  const c = await open("X"), spots = c.el._spots, first = spots.slice(0, 3), second = spots.slice(3, 6);
  assert.equal(spots.length, 7);
  assert.ok(first.every((s) => s.dot?.length === 3) && second.every((s) => s.dot?.length === 3) && spots[6].dot === null);
  const face = () => [...marks(c.el).matchAll(/<div class="ev([^"]*)"[^>]*>(<img)?/g)].map((m) => `${m[1].includes("bare")}${!!m[2]}`), whole = face();
  // Over the second dot, thing by thing: one sentence, one span of hours, one picture; the dot keeps its own.
  for (const d of [-5, 0, 5]) { // (at its ends the amber is read: music and a TV in an empty house)
    advance(61000); drag(c.el, [[second[1].x + d, clock.perf]]); await flush();
    assert.equal(heading(c.el), "A visit, music in the kitchen, TV in the living room.");
    assert.match(when(c.el), /^Mon 9:12 AM – 4:30 PM · \d+° \| Back$/);
    assert.equal(saw(c.el), "3:54 PM Gardener raking by the fence");
    assert.deepEqual(face(), whole, "no mark changes its face under a finger");
    lift(c.el);
  }
  // The first: the sentence for all three, and under it the one the finger is on.
  advance(61000); drag(c.el, [[first[1].x, clock.perf]]);
  assert.equal(heading(c.el), "The TV was on in the living room 3 times.");
  assert.match(caption(c.el), /^6:12 PM · The TV was on in the living room for 24 min$/);
  // It rests there: opened after three tenths of a second, and each is by itself, in its own words.
  advance(280); assert.equal(c.el._zoom.on, false);
  advance(30); assert.equal(c.el._zoom.on, true); advance(400);
  assert.equal(heading(c.el), "The TV was on in the living room 3 times.", "the sentence does not change while the finger rests");
  const last = c.el._spots.find((s) => s.key === first[2].key);
  drag(c.el, [[last.x, clock.perf]], true);
  assert.match(heading(c.el), /^The TV was on in the living room for 24 min, until Sun 8:00 PM\.$/); assert.equal(slot(c.el), "");
  lift(c.el); advance(400);
  assert.match(heading(c.el), /^The TV was on in the living room for 24 min/, "what was found stays as it was found");
  assert.deepEqual(c.calls, []);
  c.done();
});

test("cleared or not, a small thing is the sentence where the finger finds it; between, the house is quiet", async () => {
  const c = await open("X");
  tap(c.el, "seen"); frame(); advance(1000);
  assert.equal(heading(c.el), "All quiet."); assert.equal(slot(c.el), "");
  const [garage] = c.el._spots.slice(6);
  drag(c.el, [[garage.x + 60, clock.perf]]);
  assert.equal(heading(c.el), "All quiet.");
  drag(c.el, [[garage.x + 24, clock.perf + 50]], true);
  assert.equal(heading(c.el), "Motion in the garage.");
  advance(900); drag(c.el, [[garage.x - 20, clock.perf], [garage.x + 40, clock.perf + 900]], true);
  assert.equal(heading(c.el), "Motion in the garage.", "it stays while the finger is near it, on either side");
  drag(c.el, [[garage.x + 60, clock.perf + 940]], true);
  assert.equal(heading(c.el), "All quiet.");
  assert.equal(top(c.el).match(/<h1 class="(\w*)"/)[1], "big", "as large as it is at rest");
  c.done();
});

test("“Clear” is not hit by a second tap on “Back”, which stood in the same corner", async () => {
  const c = await open("X");
  scrub(c.el, c.el._spots[6].x); advance(1000);
  assert.match(when(c.el), /\| Back$/);
  tap(c.el, "now"); advance(1); advance(600);
  assert.match(when(c.el), /\| Clear$/);
  tap(c.el, "seen"); frame();
  assert.notEqual(heading(c.el), "All quiet.", "too soon");
  advance(500); tap(c.el, "seen"); frame();
  assert.equal(heading(c.el), "All quiet.");
  c.done();
});

test("a cold house can be called fine for the day", async () => {
  const c = await open("S");
  assert.equal(heading(c.el), "It’s only 39° inside.");
  assert.doesNotMatch(when(c.el), /39°/, "the degrees stand once");
  tap(c.el, "word", "climate.home"); frame(); advance(1000);
  assert.deepEqual(buttons(c.el), ["Snooze until 5 PM"]); assert.match(slot(c.el), /data-act="more"/);
  tap(c.el, "do", "0"); await flush(); advance(1000);
  assert.notEqual(heading(c.el), "It’s only 39° inside.");
  assert.ok(c.calls.every(([d]) => d === "input_text"), "nothing in the house is touched");
  c.done();
});

test("away with lights on: how many rooms, and nothing the sentence has said", async () => {
  const c = await open("F"), on = (l) => { const iso = new Date(clock.now * 1000).toISOString(), st = { ...c.made.hass.states }; for (const e of l) st[e] = { ...st[e], state: "on", last_changed: iso, last_updated: iso }; c.el.hass = c.made.hass = { ...c.made.hass, states: st }; frame(); };
  assert.equal(when(c.el), "Out since 9:06 · 69°");
  assert.match(top(c.el), /<button class="more" data-act="proof"[^>]*><\/button>/, "what was checked is behind the small mark");
  on(["light.hall", "light.kitchen"]); advance(1000);
  assert.equal(when(c.el), "Out since 9:06 · 2 rooms lit · 69°", "that the house is secure is what “All quiet.” says; what was looked at is one tap away");
  tap(c.el, "proof"); frame(); assert.match(top(c.el), /locked/);
  c.done();
});
