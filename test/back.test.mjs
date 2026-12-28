// The line, further: the days before today at home, and the hours between two things of a long time out.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, card, clock, disconnect, drag, flush, frame, heading, lift, when } from "./helpers-card.mjs";
import { makeHome, OPTIONS } from "../demo/home.js";

async function open(key) {
  localStorage.clear();
  const made = makeHome(key), asked = [];
  clock.now = made.now; clock.perf = 100000;
  const el = card(OPTIONS), ws = made.hass.callWS;
  made.hass.callWS = (m) => { asked.push(m); return ws(m); };
  el.hass = made.hass; frame(); await flush(); advance(6000); await flush();
  return { el, made, asked, done: () => disconnect(el) };
}
const at = (el) => when(el).split(" · ")[0].replace(/ \|.*$/, "");

test("at home a finger that stays at the left end turns the line back a day at a time, and at the right end forward again", async () => {
  const c = await open("A"); // Tuesday evening
  drag(c.el, [[60, clock.perf]]); assert.match(at(c.el), /^\d+:\d\d AM$/, "today: the hour alone");
  drag(c.el, [[2, clock.perf]], true); advance(400); assert.equal(c.el._ago, 0, "not at once");
  advance(200); assert.equal(c.el._ago, 1); assert.match(at(c.el), /^Mon 6:\d\d AM$/, "the day before, by its name");
  drag(c.el, [[108, clock.perf]], true); assert.equal(at(c.el), "Mon 3:00 PM"); assert.match(heading(c.el), /^(All|The) /);
  advance(2000); assert.equal(c.el._ago, 1, "it goes on only while the finger stays at the end");
  drag(c.el, [[1, clock.perf]], true); advance(600 + 800 * 2); assert.equal(c.el._ago, 4);
  drag(c.el, [[108, clock.perf]], true); assert.equal(at(c.el), "Fri 3:00 PM", "last Friday at three");
  drag(c.el, [[287, clock.perf]], true); advance(600); assert.equal(c.el._ago, 3, "and forward");
  drag(c.el, [[150, clock.perf]], true); lift(c.el); assert.equal(c.el._ago, 3, "let go, it stays to be looked at");
  advance(5000); assert.equal(c.el._ago, 3);
  advance(61000); assert.equal(c.el._ago, 0); assert.equal(c.el._scrub, null, "and is today and now again after a minute");
  c.done();
});

test("no further back than the home's history, and not on a time out", async () => {
  const c = await open("A");
  drag(c.el, [[2, clock.perf]]); advance(30000);
  const { start } = c.el._range(clock.now); assert.ok(start >= c.el._world.start - 86400 && c.el._ago >= 8 && c.el._ago <= 10, `${c.el._ago} days`);
  lift(c.el); c.done();
  const t = await open("E"); drag(t.el, [[2, clock.perf]]); advance(3000); assert.equal(t.el._ago, 0); lift(t.el); t.done();
});

test("the keys go over the end of a day too, and Escape is now", async () => {
  const c = await open("A"), line = c.el.shadowRoot.querySelector(".line"), key = (k) => { line.on.keydown({ key: k, preventDefault() {} }); frame(); };
  key("Home"); key("ArrowLeft"); assert.equal(c.el._ago, 1); assert.match(at(c.el), /^5:45 AM$/);
  key("ArrowRight"); key("ArrowRight"); assert.equal(c.el._ago, 0); key("Escape"); advance(10); assert.equal(c.el._scrub, null);
  c.done();
});

test("on a week away the hours between two visits are read, as round times, and nothing passed at speed is lost", async () => {
  const c = await open("I"), l = c.el._spots, gaps = l.slice(1).map((s, i) => [l[i].x, s.x]).filter(([a, b]) => b - a > 40);
  assert.ok(gaps.length >= 3);
  for (const [a, b] of gaps) {
    drag(c.el, [[a, clock.perf], [(a + b) / 2, clock.perf + 900]]); advance(1000);
    assert.equal(c.el._pick, null, `between ${a} and ${b}`); assert.match(at(c.el), /^(By )?(\w{3} )?\d+:(00|30) [AP]M$/);
    lift(c.el); c.el._toNow(); advance(500);
  }
  const [a, b] = gaps[0]; drag(c.el, [[a - 30, clock.perf], [b - 2, clock.perf + 16]]); assert.ok(c.el._pick, "one look later it is past a visit: that is shown");
  lift(c.el); c.done();
});
