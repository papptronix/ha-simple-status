// The card itself, driven in node: what a tap does, and when it does nothing because the screen just changed.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, button, buttons, caption, card, clock, connect, disconnect, flush, frame, heading, marks, press, pushed, scrub, slot, tap, top, when } from "./helpers-card.mjs";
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

const said = (c) => c.el.shadowRoot.parts[".aloud"].innerHTML;

test("S2: leaving the view after a scrub, or with the button armed, comes back to now with nothing armed", async () => {
  const c = await open("B"), live = said(c);
  advance(5000);
  scrub(c.el, 12);
  assert.match(when(c.el), /^Earlier/);
  advance(1000); disconnect(c.el); advance(60 * 1000); connect(c.el); advance(1000);
  assert.doesNotMatch(when(c.el), /^Earlier/, "back on the view: now, not the past");
  assert.equal(said(c), live);
  // A leak that starts later shows, live.
  c.set("binary_sensor.kitchen_sink_leak", "on"); advance(1000);
  assert.match(heading(c.el), /^Water at the kitchen sink/);
  assert.match(c.el.shadowRoot.parts["ha-card"].className, /alarm/);
  c.done();

  const d = await open("B");
  advance(5000);
  press(d.el, "Lock up, lights off"); frame();
  assert.match(button(d.el), /^Tap again/);
  advance(1000); disconnect(d.el); advance(10 * 60 * 1000); connect(d.el); frame();
  assert.equal(button(d.el), "Lock up, lights off", "not armed any more");
  advance(2000); press(d.el, "Lock up, lights off"); await flush();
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
  tap(a.el, "now"); advance(1); assert.equal(button(a.el), "Turn off the garage lights");
  advance(40); tap(a.el, "do", "0"); await flush();
  assert.deepEqual(a.calls, []);
  advance(400); tap(a.el, "do", "0"); await flush();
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
  advance(40); tap(b.el, "do", "0"); await flush();
  assert.deepEqual(b.calls, [], "the other TV's button has only just come");
  advance(400); tap(b.el, "do", "0"); await flush();
  assert.deepEqual(b.calls, [["media_player", "turn_off", "media_player.office_tv"]]);
  b.done();

  // (c) A double tap on the amber words lands on nothing: the button that takes their shape waits.
  const c = await open("B");
  advance(5000);
  tap(c.el, "word", "lights:garage"); frame();
  assert.deepEqual(buttons(c.el), ["Turn off", "Fine tonight"]);
  assert.match(caption(c.el), /^Garage lights on since 10:10$/);
  advance(60); press(c.el, "Turn off"); press(c.el, "Fine tonight"); await flush();
  assert.deepEqual(c.calls, [], "neither from the same double tap");
  advance(400); press(c.el, "Turn off"); await flush();
  assert.deepEqual(c.calls, [["light", "turn_off", ["light.garage"]]]);
  assert.match(caption(c.el), /^Garage lights off, 10:50\.$/, "what the lights themselves say, not that it was sent");
  c.done();
});

test("a move of the household asks once more, and not in the moment the screen changed under it", async () => {
  const c = await open("B");
  advance(5000);
  c.set("lock.back_door", "locked"); c.set("light.garage", "off");
  assert.deepEqual(buttons(c.el), ["Good night"], "with nothing left to put right: what is usually done about now");
  assert.match(caption(c.el), /^Around 10:40 on \d of the last \d+ nightsNot tonight$/);
  advance(50); press(c.el, "Good night"); frame();
  assert.deepEqual(buttons(c.el), ["Good night"], "too soon: not even asked");
  advance(400); press(c.el, "Good night"); frame();
  assert.deepEqual(buttons(c.el), ["Tap again to start"]);
  assert.match(caption(c.el), /^Everything off except the bedroom/, "what it does, before it is done");
  advance(100); tap(c.el, "do", "0"); await flush();
  assert.deepEqual(c.calls, [], "a double tap counts once");
  advance(600); tap(c.el, "do", "0"); await flush();
  assert.deepEqual(c.calls, [["script", "turn_on", "script.good_night"]]);
  c.done();
});

test("time passing changes the words and nothing else: an armed button stays armed, nothing is read aloud again", async () => {
  const c = await open("B");
  advance(28000);
  press(c.el, "Lock up, lights off"); frame();
  const before = heading(c.el), aloud = said(c);
  advance(4000); // the 30-second tick: a minute more on the garage lights
  assert.notEqual(heading(c.el), before); assert.equal(said(c), aloud);
  assert.match(button(c.el), /^Tap again/);
  c.done();
});

test("S7: a word the house could not keep is said, and the thing is still there to touch", async () => {
  const c = await open("B", { refuse: (d) => d === "input_text" });
  advance(5000);
  tap(c.el, "word", "lights:garage"); frame(); advance(1000);
  press(c.el, "Fine tonight"); await flush();
  assert.match(caption(c.el), /^That could not be saved\./);
  assert.deepEqual(buttons(c.el), ["Turn off", "Fine tonight"], "to try once more");
  assert.match(heading(c.el), /garage lights/, "and nothing is hidden");
  c.done();
});

test("“Fine tonight”, and then always: the second answer is offered only after the first", async () => {
  const c = await open("B");
  advance(5000);
  tap(c.el, "word", "lights:garage"); frame(); advance(1000);
  assert.doesNotMatch(slot(c.el), /Always/);
  press(c.el, "Fine tonight"); await flush(); advance(500);
  assert.equal(heading(c.el), "The back door has been unlocked for 1 h 20 min.");
  assert.match(caption(c.el), /^Left until morning\.Always fine at night$/);
  tap(c.el, "always", "lights:garage"); await flush();
  assert.ok(c.calls.every((x) => x[0] === "input_text"), "nothing is switched");
  assert.ok(c.made.hass.states["input_text.simple_status_normal"].state, "kept for every night");
  // What was called fine is found behind the reason, and can be flagged again.
  advance(10000); tap(c.el, "proof"); frame();
  assert.match(top(c.el), /data-act="word" data-k="lights:garage"/);
  tap(c.el, "word", "lights:garage"); frame(); advance(500);
  press(c.el, "Flag it again"); await flush();
  assert.equal(c.made.hass.states["input_text.simple_status_normal"].state, "");
  c.done();
});

test("a word becomes its control: the TV, and the thermostat, whose taps are sent once", async () => {
  const c = await open("A");
  advance(5000);
  assert.deepEqual(buttons(c.el), []);
  assert.match(top(c.el), /data-k="climate\.home"[^>]*style="--p:33%"/, "the underline is how far it is");
  tap(c.el, "word", "climate.home"); frame(); advance(1000);
  assert.match(caption(c.el), /^Thermostat 68° now$/);
  tap(c.el, "more"); tap(c.el, "more"); tap(c.el, "less"); frame();
  assert.match(slot(c.el), />71°</); assert.deepEqual(c.calls, []);
  advance(1000); await flush();
  assert.deepEqual(c.calls, [["climate", "set_temperature", "climate.home"]]);
  assert.equal(c.made.hass.states["climate.home"].attributes.temperature, 71);
  tap(c.el, "word", "media_player.living_room_tv"); frame(); advance(1000);
  assert.deepEqual(buttons(c.el), ["Turn off"], "on, but not playing: nothing to pause");
  c.set("media_player.living_room_tv", "playing"); advance(1000);
  assert.deepEqual(buttons(c.el), ["Pause", "Turn off"]);
  advance(61000);
  assert.deepEqual(buttons(c.el), [], "left alone for a minute, the card comes back to the home");
  c.done();
});

test("sent is not done: a lock that does not lock is said", async () => {
  const c = await open("B");
  c.made.hass.callService = async () => {};
  advance(5000);
  tap(c.el, "word", "lock.back_door"); frame(); advance(1000);
  press(c.el, "Lock"); advance(700); tap(c.el, "do", "0"); await flush();
  assert.equal(caption(c.el), "Sent to the house.");
  advance(21000);
  assert.equal(caption(c.el), "Back door did not lock.");
  c.done();
});

test("the day line: the finger is drawn to a mark, and a habit can be started early from there", async () => {
  const c = await open("A");
  advance(5000);
  assert.match(marks(c.el), /class="name"[^>]*><s>Next<\/s> lights dim <s>9:30<\/s>/);
  assert.match(marks(c.el), /seg out/, "the hours nobody was home");
  scrub(c.el, 288 * (15.6 / 24)); // 9:36 PM on a line from 6 AM
  assert.equal(heading(c.el), "At 9:30, the lights dim.");
  assert.deepEqual(buttons(c.el), [], "what the home does by itself is only told");
  scrub(c.el, 288 * (16.6 / 24)); advance(500);
  assert.match(heading(c.el), /^Around 10:40, usually good night\.$/);
  press(c.el, "Good night"); frame(); advance(700);
  assert.deepEqual(c.calls, []);
  tap(c.el, "do", "0"); await flush();
  assert.deepEqual(c.calls, [["script", "turn_on", "script.good_night"]]);
  assert.doesNotMatch(when(c.el), /^Later/, "and back to now");
  c.done();
});

test("the day line: what was left too long is drawn from when it began", async () => {
  const c = await open("B");
  advance(1000);
  const late = marks(c.el).match(/seg late" style="left:([\d.]+)%;width:([\d.]+)%/);
  assert.ok(Math.abs(+late[1] - (15.5 / 24) * 100) < 0.3 && Math.abs(+late[2] - (80 / 1440) * 100) < 0.3, late[0]);
  assert.match(marks(c.el), /name late"[^>]*>since 9:30</);
  c.done();
});

test("S10: only a picture or a page of this Home Assistant: not “/\\host”", async () => {
  const away = { ...OPTIONS, package: { ...OPTIONS.package, path: "/\\evil.example/x" } };
  const c = await open("C", { options: away, change: (m) => { m.hass.states["camera.front_door"].attributes.entity_picture = "/\\evil.example/p.jpg"; } });
  advance(5000); tap(c.el, "word", "package"); frame(); advance(500);
  assert.doesNotMatch(slot(c.el), /<img/);
  tap(c.el, "package");
  assert.equal(pushed.length, 0);
  c.done();
  const d = await open("C");
  advance(5000);
  assert.deepEqual(buttons(d.el), ["See the package"]);
  tap(d.el, "word", "package"); frame(); advance(500);
  assert.match(slot(d.el), /<img src="\/demo\/porch.svg"/);
  press(d.el, "See the package");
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
