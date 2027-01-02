// The card with what did not happen: asked when what was checked is opened, and never before.
import assert from "node:assert/strict";
import test from "node:test";
import { advance, buttons, caption, card, clock, disconnect, flush, frame, press, sentence, slot, tap, top } from "./helpers-card.mjs";
import { act, makeHome, OPTIONS } from "../demo/home.js";

async function open(key, { refuse = false } = {}) {
  localStorage.clear();
  const made = makeHome(key), asked = [], sent = [], ws = made.hass.callWS;
  clock.now = made.now; clock.perf = 100000;
  made.hass.callWS = (m) => { if (/^(trace|automation|script|search|config\/entity)/.test(m.type)) { asked.push(m.type); if (refuse) return Promise.reject(new Error("unauthorized")); } return ws(m); };
  const el = card(OPTIONS), hand = (h) => { made.hass = h; el.hass = h; frame(); };
  made.hass.callService = async (d, s, data) => { sent.push([d, s, data.entity_id]); hand({ ...made.hass, states: act(made.hass.states, d, s, data, clock.now) }); };
  hand(made.hass); await flush(); advance(2000);
  const set = (e, state) => hand({ ...made.hass, states: { ...made.hass.states, [e]: { ...made.hass.states[e], state, last_changed: new Date(clock.now * 1000).toISOString() } } });
  return { el, asked, sent, set, rows: () => [...top(el).matchAll(/<li class="(.*?)"><em>(.)<\/em><span>(.*?)<\/span><\/li>/g)].map((m) => `${m[2]} ${m[3].replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ")}`), done: () => disconnect(el) };
}
const LIT = "! Living room lights are usually on by now: the automation is switched off", DARK = "· Office lights stayed off: Guest mode was on";

test("nothing is asked at rest; opened, the lines lead what was checked, and the sentence is as it was", async () => {
  const c = await open("U"), was = sentence(c.el);
  advance(120000); await flush();
  assert.deepEqual(c.asked, []);
  tap(c.el, "proof"); frame(); const before = c.rows(); await flush();
  assert.deepEqual(c.rows(), [LIT, DARK, ...before]);
  assert.equal(sentence(c.el), was); const n = c.asked.length;
  advance(20000); await flush(); assert.equal(c.asked.length, n, "asked once"); advance(31000); await flush(); assert.ok(c.asked.length > n, "and anew while it stays open");
  c.done();
});
test("touched and switched on by hand: the lamp, its answer, and the line is gone", async () => {
  const c = await open("U"); tap(c.el, "proof"); frame(); await flush(); advance(1500);
  tap(c.el, "word", "didnt:on:lights:office"); frame(); advance(1500);
  assert.equal(caption(c.el), "Office lights on motion automation stopped at 7:37 PM"); assert.deepEqual(buttons(c.el), ["Turn the office lights on"]);
  press(c.el, "Turn the office lights on"); await flush(); advance(1500);
  assert.deepEqual(c.sent, [["light", "turn_on", ["light.office"]]]); assert.match(top(c.el) + slot(c.el), /Office lights on, 7:40/);
  assert.ok(!c.rows().includes(DARK)); assert.ok(c.rows().includes(LIT));
  c.done();
});
test("a lamp that comes on by itself takes its line along at once; closed and opened again, it is asked anew", async () => {
  const c = await open("U"); tap(c.el, "proof"); frame(); await flush();
  c.set("light.office", "on"); assert.ok(!c.rows().includes(DARK));
  c.set("light.office", "off"); advance(1500); tap(c.el, "proof"); frame(); advance(1500); tap(c.el, "proof"); frame(); await flush(); assert.ok(c.rows().includes(DARK));
  c.done();
});
test("somebody who may not read automations: what is usual, without a reason", async () => {
  const c = await open("U", { refuse: true }); tap(c.el, "proof"); frame(); await flush();
  assert.deepEqual(c.rows().slice(0, 1), ["· Living room lights are usually on by now"]); c.done();
});
test("two loose ends with their reasons, and nothing to switch on", async () => {
  const c = await open("V"); tap(c.el, "proof"); frame(); await flush();
  assert.deepEqual(c.rows().slice(0, 2), ["! Garage lights stayed on: Garage motion is not answering", "· Back door stayed unlocked: Movie night was on"]);
  advance(1500); tap(c.el, "word", "didnt:lock:lock.back_door"); frame(); assert.deepEqual(buttons(c.el), []); assert.match(caption(c.el), /^Lock up at 10:30 PM automation stopped at 10:30 PM$/);
  c.done();
});
test("in an alarm nothing else is asked", async () => {
  const c = await open("D"); tap(c.el, "proof"); frame(); await flush(); assert.deepEqual(c.asked, []); c.done();
});
