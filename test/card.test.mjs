// The card itself, driven in node: what a tap does, and when it does nothing because the screen just changed.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, button, card, clock, connect, disconnect, flush, frame, heading, pushed, scrub, tap, top, when } from "./helpers-card.mjs";
import { act, makeHome, OPTIONS } from "../demo/home.js";

/** One of the made-up moments on a card. Service calls are noted and done to the made-up home. */
async function open(key, { options = OPTIONS, refuse = () => false, change } = {}) {
  localStorage.clear();
  const made = makeHome(key), calls = [], logbook = [];
  if (change) change(made);
  clock.now = made.now; clock.perf = 100000;
  const el = card(options);
  const hand = (h) => { made.hass = h; el.hass = h; frame(); };
  const ws = made.hass.callWS;
  made.hass.callWS = (m) => { if (m.type === "logbook/get_events") logbook.push(m); return ws(m); };
  made.hass.callService = async (d, s, data) => {
    if (refuse(d, s, data)) throw new Error("refused");
    calls.push([d, s, data.entity_id]);
    hand({ ...made.hass, states: act(made.hass.states, d, s, data, clock.now) });
  };
  hand(made.hass);
  await flush();
  /** A thing changes state now. */
  const set = (e, state, attrs) => hand({ ...made.hass, states: { ...made.hass.states, [e]: { ...made.hass.states[e], state, attributes: { ...made.hass.states[e].attributes, ...(attrs || {}) }, last_changed: new Date(clock.now * 1000).toISOString(), last_updated: new Date(clock.now * 1000).toISOString() } } });
  return { el, made, calls, logbook, set, done: () => disconnect(el) };
}

test("S2: leaving the view after a scrub, or with the button armed, comes back to now with nothing armed", async () => {
  const c = await open("B"), live = heading(c.el);
  advance(5000);
  scrub(c.el, 12);
  assert.match(when(c.el), /^Earlier/);
  advance(1000); disconnect(c.el); advance(60 * 1000); connect(c.el); advance(1000);
  assert.doesNotMatch(when(c.el), /^Earlier/, "back on the view: now, not the past");
  assert.equal(heading(c.el), live);
  // A leak that starts later shows, live.
  c.set("binary_sensor.kitchen_sink_leak", "on"); advance(1000);
  assert.match(heading(c.el), /^Water at the kitchen sink/);
  assert.match(c.el.shadowRoot.parts["ha-card"].className, /alarm/);
  c.done();

  const d = await open("B");
  advance(5000);
  tap(d.el, "go"); frame();
  assert.match(button(d.el), /^Tap again/);
  advance(1000); disconnect(d.el); advance(10 * 60 * 1000); connect(d.el); frame();
  assert.equal(button(d.el), "Lock up, lights off", "not armed any more");
  advance(2000); tap(d.el, "go"); await flush();
  assert.deepEqual(d.calls, [], "one tap only asks again");
  d.done();
});

test("S3: “It’s handled” and “Silence” do not count when an alarm has just taken over a calm screen", async () => {
  const c = await open("A");
  advance(5000);
  assert.equal(heading(c.el), "All is well.");
  c.set("binary_sensor.hall_smoke", "on");
  assert.match(heading(c.el), /^Smoke in the hall/);
  advance(50); tap(c.el, "handled"); tap(c.el, "silence"); await flush();
  assert.deepEqual(c.calls, [], "a tap meant for the calm screen");
  advance(400); tap(c.el, "handled"); await flush();
  assert.deepEqual(c.calls.map((x) => x[2]), ["input_text.simple_status_hush"], "once the alarm has been on the screen a moment");
  c.done();
});

test("S4: the button that comes back after a scrub, a TV button for another TV, and a panel's own button all wait", async () => {
  // (a) Back from the day line, the button reappears under the finger.
  const a = await open("B");
  advance(3000); a.set("lock.back_door", "locked"); advance(3000);
  assert.equal(button(a.el), "Turn off the garage lights");
  scrub(a.el, 30); assert.equal(button(a.el), null);
  advance(1800); assert.equal(button(a.el), "Turn off the garage lights");
  advance(40); tap(a.el, "go"); await flush();
  assert.deepEqual(a.calls, []);
  advance(400); tap(a.el, "go"); await flush();
  assert.deepEqual(a.calls, [["light", "turn_off", ["light.garage"]]]);
  a.done();

  // (b) "Turn off the TV" for another TV is a new button, though its words are the same.
  const old = (m) => new Date((m.now - 9 * 86400) * 1000).toISOString(), iso = (t) => new Date(t * 1000).toISOString();
  const b = await open("C", { options: { ...OPTIONS, package: undefined }, change: (m) => {
    m.hass.states["media_player.office_tv"] = { entity_id: "media_player.office_tv", state: "off", attributes: { friendly_name: "Office TV", device_class: "tv", supported_features: 152461 }, last_changed: old(m), last_updated: old(m) };
    m.hass.entities["media_player.office_tv"] = { entity_id: "media_player.office_tv", area_id: "office", device_id: null, labels: [], hidden: false, entity_category: null };
  } });
  b.set("media_player.living_room_tv", "on"); advance(30 * 60 * 1000);
  assert.equal(button(b.el), "Turn off the TV");
  // In one change the living room TV goes off and the office one shows as on for half an hour.
  const st = { ...b.made.hass.states };
  st["media_player.living_room_tv"] = { ...st["media_player.living_room_tv"], state: "off", last_changed: iso(clock.now), last_updated: iso(clock.now) };
  st["media_player.office_tv"] = { ...st["media_player.office_tv"], state: "on", last_changed: iso(clock.now - 1800), last_updated: iso(clock.now - 1800) };
  b.el.hass = b.made.hass = { ...b.made.hass, states: st }; frame();
  assert.equal(button(b.el), "Turn off the TV");
  advance(40); tap(b.el, "go"); await flush();
  assert.deepEqual(b.calls, [], "the other TV's button has only just come");
  advance(400); tap(b.el, "go"); await flush();
  assert.deepEqual(b.calls, [["media_player", "turn_off", "media_player.office_tv"]]);
  b.done();

  // (c) A double tap on the amber words lands on the panel's "Turn them off".
  const c = await open("B");
  advance(5000);
  tap(c.el, "word", "lights:garage"); frame();
  assert.match(top(c.el), /data-act="fix1"/);
  advance(60); tap(c.el, "fix1", "lights:garage"); tap(c.el, "hush30", "lights:garage"); await flush();
  assert.deepEqual(c.calls, [], "neither the fix nor “Not now” from the same double tap");
  advance(400); tap(c.el, "fix1", "lights:garage"); await flush();
  assert.deepEqual(c.calls, [["light", "turn_off", ["light.garage"]]]);
  c.done();
});

test("S4: “Do it now” waits when the screen changed under it", async () => {
  const c = await open("B");
  advance(5000);
  tap(c.el, "offer", "script.good_night"); frame(); advance(2000);
  assert.match(top(c.el), /data-act="offer-do"/);
  // The loose ends are put right elsewhere: the button above goes and the offer moves up under the finger.
  c.set("lock.back_door", "locked"); c.set("light.garage", "off");
  assert.equal(button(c.el), null);
  advance(50); tap(c.el, "offer-do", "script.good_night"); await flush();
  assert.deepEqual(c.calls, []);
  advance(400); tap(c.el, "offer-do", "script.good_night"); await flush();
  assert.deepEqual(c.calls, [["script", "turn_on", "script.good_night"]]);
  c.done();
});

test("S7: a word the house could not keep is said, and the panel comes back", async () => {
  const c = await open("B", { refuse: (d) => d === "input_text" });
  advance(5000);
  tap(c.el, "word", "lights:garage"); frame(); advance(1000);
  tap(c.el, "hush30", "lights:garage"); await flush();
  assert.match(top(c.el), /That could not be saved\./);
  assert.match(top(c.el), /class="panel"/, "the panel is open again, to try once more");
  assert.match(heading(c.el), /garage lights/, "and nothing is hidden");
  c.done();
});

test("S10: only a picture or a page of this Home Assistant: not “/\\host”", async () => {
  const away = { ...OPTIONS, package: { ...OPTIONS.package, path: "/\\evil.example/x" } };
  const c = await open("C", { options: away, change: (m) => { m.hass.states["camera.front_door"].attributes.entity_picture = "/\\evil.example/p.jpg"; } });
  advance(5000);
  assert.doesNotMatch(top(c.el), /<img/);
  tap(c.el, "open", "package");
  assert.equal(pushed.length, 0);
  c.done();
  const d = await open("C");
  advance(5000);
  assert.match(top(d.el), /<img src="\/demo\/porch.svg"/);
  tap(d.el, "open", "package");
  assert.deepEqual(pushed.pop()?.[2], "/demo/?clip=1");
  d.done();
});

test("N6: a card left open learns the moves again with each 6-hour reload, and keeps the starts noted since", async () => {
  const c = await open("B");
  advance(5000);
  assert.equal(c.logbook.length, 1);
  const t = clock.now;
  c.set("script.good_night", "off", { last_triggered: new Date(t * 1000).toISOString() }); // started from the wall just now
  advance(6 * 3600 * 1000 + 60 * 1000); await flush(); advance(1000);
  assert.equal(c.logbook.length, 2, "the log was read again");
  assert.ok(c.el._moves.find((m) => m.entity === "script.good_night").runs.some((r) => Math.abs(r - t) < 5), "the start from the wall still counts");
  // The log cannot be read at the next reload: what was learned stays.
  const ws = c.made.hass.callWS;
  c.el.hass = c.made.hass = { ...c.made.hass, callWS: (m) => (m.type === "logbook/get_events" ? Promise.reject(new Error("busy")) : ws(m)) };
  advance(6 * 3600 * 1000 + 60 * 1000); await flush(); advance(1000);
  assert.deepEqual(c.el._moves.map((m) => m.entity), ["script.good_night"]);
  c.done();
});
