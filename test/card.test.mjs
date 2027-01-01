// The card itself, driven in node: what a tap does, and when it does nothing because the screen just changed.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, button, buttons, caption, card, clock, connect, disconnect, drag, flush, frame, heading, sentence, saw, lift, marks, press, pushed, scrub, slot, tap, top, when } from "./helpers-card.mjs";
import { act, makeHome, OPTIONS } from "../demo/home.js";
import { inPast, text } from "../src/say.js";

/**
 * One of the made-up moments on a card. Service calls are noted (sent: with all they carried) and done to the made-up home.
 * slow: how long a call takes to answer, in ms (a lock that turns for six seconds); Infinity: it never answers, and does nothing.
 */
async function open(key, { options = OPTIONS, refuse = () => false, slow = () => 0, change } = {}) {
  localStorage.clear();
  const made = makeHome(key), calls = [], sent = [], logbook = [];
  if (change) change(made);
  clock.now = made.now; clock.perf = 100000;
  const el = card(options);
  const hand = (h) => { made.hass = h; el.hass = h; frame(); };
  const ws = made.hass.callWS;
  made.hass.callWS = (m) => { if (m.type === "logbook/get_events") logbook.push(m); return ws(m); };
  made.hass.callService = (d, s, data) => new Promise((ok, no) => {
    if (refuse(d, s, data)) return no(new Error("refused"));
    calls.push([d, s, data.entity_id]); sent.push([d, s, data]);
    const ms = slow(d, s, data), go = () => { hand({ ...made.hass, states: act(made.hass.states, d, s, data, clock.now) }); ok(); };
    if (ms === Infinity) return;
    if (ms) setTimeout(go, ms); else go();
  });
  hand(made.hass);
  await flush();
  /** A thing changes state now. */
  const set = (e, state, attrs) => hand({ ...made.hass, states: { ...made.hass.states, [e]: { ...made.hass.states[e], state, attributes: { ...made.hass.states[e].attributes, ...(attrs || {}) }, last_changed: new Date(clock.now * 1000).toISOString(), last_updated: new Date(clock.now * 1000).toISOString() } } });
  return { el, made, calls, sent, logbook, set, done: () => disconnect(el) };
}

const said = (c) => c.el.shadowRoot.parts[".aloud"].innerHTML;

test("S2: leaving the view after a scrub, or with the button armed, comes back to now with nothing armed", async () => {
  const c = await open("B"), live = said(c);
  advance(5000);
  scrub(c.el, 12);
  assert.match(when(c.el), / \| Back$/);
  advance(1000); disconnect(c.el); advance(60 * 1000); connect(c.el); advance(1000);
  assert.doesNotMatch(when(c.el), / \| Back$/, "back on the view: now, not the past");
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
  assert.equal(button(d.el), null, "ten minutes off the page: the house is read again before anything is offered");
  await flush(); advance(500);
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
  assert.deepEqual(buttons(c.el), ["Turn off", "Snooze until 6 AM"]);
  assert.match(caption(c.el), /^Garage lights on since 10:10$/);
  advance(60); press(c.el, "Turn off"); press(c.el, "Snooze until 6 AM"); await flush();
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
  assert.match(caption(c.el), /^Usually around 10:40Not tonight$/);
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

test("a thing a person switches on about now is offered like a move: the radio is set playing, somebody else's is not offered", async () => {
  // Sam (whose screen this is) has set the kitchen speaker playing around 7:45 PM on the last eight evenings.
  const habit = (who) => (made) => { for (let d = 1; d <= 8; d++) made.log.push({ when: made.now - d * 86400 + 300, entity_id: "media_player.kitchen_speaker", state: "playing", context_id: `p${d}`, context_user_id: who, context_domain: "media_player", context_service: "media_play" }); };
  const c = await open("A", { change: habit("u-sam") });
  advance(5000);
  assert.deepEqual(buttons(c.el), ["Kitchen speaker"]);
  assert.match(caption(c.el), /^Usually around 7:45Not tonight$/);
  advance(500); press(c.el, "Kitchen speaker"); frame();
  assert.deepEqual(buttons(c.el), ["Tap again to start"]);
  advance(600); tap(c.el, "do", "0"); await flush();
  assert.deepEqual(c.calls, [["media_player", "media_play", "media_player.kitchen_speaker"]]);
  advance(1000);
  assert.deepEqual(buttons(c.el), [], "playing: nothing left to offer");
  c.done();
  const o = await open("A", { change: habit("u-alex") });
  advance(5000);
  assert.deepEqual(buttons(o.el), [], "Alex's habit, on Sam's screen");
  o.done();
});

test("the made-up weekday morning: the coffee maker Sam switches on every workday is offered at its time, and started on the second tap", async () => {
  const c = await open("O");
  advance(5000);
  assert.deepEqual(buttons(c.el), ["Coffee maker"]);
  assert.match(caption(c.el), /^Usually around 6:45Not today$/);
  advance(500); press(c.el, "Coffee maker"); frame();
  assert.deepEqual(buttons(c.el), ["Tap again to start"]);
  advance(600); tap(c.el, "do", "0"); await flush();
  assert.deepEqual(c.calls, [["homeassistant", "turn_on", "switch.coffee_maker"]]);
  advance(1000);
  assert.deepEqual(buttons(c.el), [], "on: nothing left to offer");
  c.done();
});

test("time passing changes the words and nothing else: an armed button stays armed, nothing is read aloud again", async () => {
  const c = await open("B");
  advance(28000);
  press(c.el, "Lock up, lights off"); frame();
  const before = sentence(c.el), aloud = said(c);
  advance(4000); // the 30-second tick: a minute more on the garage lights
  assert.notEqual(sentence(c.el), before); assert.equal(said(c), aloud);
  assert.match(button(c.el), /^Tap again/);
  c.done();
});

test("S7: a word the house could not keep is said, and the thing is still there to touch", async () => {
  const c = await open("B", { refuse: (d) => d === "input_text" });
  advance(5000);
  tap(c.el, "word", "lights:garage"); frame(); advance(1000);
  press(c.el, "Snooze until 6 AM"); await flush();
  assert.match(caption(c.el), /^That could not be saved\./);
  assert.deepEqual(buttons(c.el), ["Turn off", "Snooze until 6 AM"], "to try once more");
  assert.match(heading(c.el), /garage lights/, "and nothing is hidden");
  c.done();
});

test("“Snooze”, and then always: the second answer is offered only after the first", async () => {
  const c = await open("B");
  advance(5000);
  tap(c.el, "word", "lights:garage"); frame(); advance(1000);
  assert.doesNotMatch(slot(c.el), /Always/);
  press(c.el, "Snooze until 6 AM"); await flush(); advance(500);
  assert.equal(sentence(c.el), "The back door is still unlocked. For 1 h 20 min.");
  assert.match(caption(c.el), /^Garage lights snoozed until 6 AM\.$/, "what, and until when");
  assert.match(slot(c.el), /<button class="go quiet" data-act="always" data-k="lights:garage">Always snooze at night<\/button>/, "a button like the first, not a word");
  tap(c.el, "always", "lights:garage"); await flush();
  assert.ok(!c.made.hass.states["input_text.simple_status_normal"].state, "a second tap right where “Snooze” stood does not make it last");
  advance(500); tap(c.el, "always", "lights:garage"); await flush();
  assert.match(caption(c.el), /^Garage lights always snoozed at night, while someone is home\.$/);
  assert.ok(c.calls.every((x) => x[0] === "input_text"), "nothing is switched");
  assert.ok(c.made.hass.states["input_text.simple_status_normal"].state, "kept for every night");
  // What was called fine is found behind the reason, and can be flagged again.
  advance(10000); tap(c.el, "proof"); frame();
  assert.match(top(c.el), /data-act="word" data-k="lights:garage"/);
  tap(c.el, "word", "lights:garage"); frame(); advance(500);
  press(c.el, "End snooze"); await flush();
  assert.equal(c.made.hass.states["input_text.simple_status_normal"].state, "");
  c.done();
});

test("a word becomes its control: the TV, and the thermostat, whose taps are sent once", async () => {
  const c = await open("A");
  advance(5000);
  assert.deepEqual(buttons(c.el), []);
  assert.match(top(c.el), /data-k="climate\.home"[^>]*style="--p:33%"/, "the underline is how far it is");
  tap(c.el, "word", "climate.home"); frame(); advance(1000);
  assert.equal(caption(c.el), "Thermostat", "how warm it is stands over the sentence");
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

test("a bed's number is its control: taps are sent once, its air while it only blows, and a quiet Turn off", async () => {
  const c = await open("N");
  advance(5000);
  assert.equal(heading(c.el), "All is well.");
  assert.match(top(c.el), /Your bed is at <span class="nb"><button class="o" data-act="word" data-k="climate\.sams_bed"[^>]*>88°<\/button>\.<\/span>/);
  assert.deepEqual(buttons(c.el), []);
  tap(c.el, "word", "climate.sams_bed"); frame(); advance(1000);
  assert.equal(caption(c.el), "Your bed warming since 10:45Turn off", "its way off is a quiet word at the end of the line");
  assert.deepEqual(buttons(c.el), ["Turn off"]);
  assert.equal((slot(c.el).match(/class="row"/g) || []).length, 1, "one row: the minus, the number, the plus");
  tap(c.el, "less"); tap(c.el, "less"); frame();
  assert.match(slot(c.el), /aria-label="Cooler">−<\/button><span[^>]*>86°</); assert.deepEqual(c.calls, []);
  advance(1000); await flush();
  assert.deepEqual(c.sent, [["climate", "set_temperature", { entity_id: "climate.sams_bed", temperature: 86 }]]);
  assert.match(top(c.el), /Your bed is at <span class="nb"><button class="o sel"[^>]*>86°</);
  // Switched to cooling (its remote, a program): the same word now steps the air, by the bed's own steps.
  c.set("climate.sams_bed", "cool"); advance(13000);
  assert.match(top(c.el), /Your bed is <span class="nb"><button class="o sel"[^>]*>cooling</);
  assert.match(slot(c.el), /aria-label="Less air">−<\/button><span[^>]*>40 %</);
  tap(c.el, "more"); frame(); advance(1000); await flush();
  assert.deepEqual(c.sent[1], ["climate", "set_fan_mode", { entity_id: "climate.sams_bed", fan_mode: "45%" }]);
  assert.match(slot(c.el), />45 %</);
  advance(13000);
  press(c.el, "Turn off"); await flush(); advance(1000);
  assert.deepEqual(c.sent[2], ["climate", "set_hvac_mode", { entity_id: "climate.sams_bed", hvac_mode: "off" }]);
  assert.equal(c.sent.length, 3);
  assert.ok(!/Your bed/.test(top(c.el)), "off: it is no longer said");
  assert.match(slot(c.el), /Your bed off/);
  c.done();
});

test("a bed that does not take the number says so, and one that went off under the finger is not sent to", async () => {
  const c = await open("N", { slow: (d, s) => (s === "set_temperature" ? Infinity : 0) });
  advance(5000);
  tap(c.el, "word", "climate.sams_bed"); frame(); advance(1000);
  tap(c.el, "more"); frame(); advance(1000); await flush();
  assert.match(slot(c.el), />89°</, "asked for, and on its way");
  advance(12000);
  assert.match(slot(c.el), /The bed stayed at 88°\./);
  advance(9000);
  tap(c.el, "more"); frame();
  c.set("climate.sams_bed", "off"); advance(1000); await flush();
  assert.equal(c.sent.length, 1, "nothing is sent to a bed that is off");
  c.done();
});

test("sent is not done: a lock that does not lock is said", async () => {
  const c = await open("B");
  c.made.hass.callService = async () => {};
  advance(5000);
  tap(c.el, "word", "lock.back_door"); frame(); advance(1000);
  press(c.el, "Lock"); advance(700); tap(c.el, "do", "0"); await flush();
  assert.deepEqual(buttons(c.el), ["Locking…", "Snooze until 6 AM"], "the button says it is at it");
  assert.equal(caption(c.el), "Back door unlocked since 9:30", "and no note says it for the button");
  advance(21000);
  assert.equal(caption(c.el), "Back door did not lock.");
  assert.deepEqual(buttons(c.el), ["Lock", "Snooze until 6 AM"]);
  c.done();
});

test("the day line: the finger is drawn to a mark, and a habit can be started early from there", async () => {
  const c = await open("A");
  advance(5000);
  assert.match(marks(c.el), /class="name[^>]*>lights dim <s>9:30<\/s>/);
  assert.match(marks(c.el), /seg out/, "the hours nobody was home");
  scrub(c.el, 288 * (15.6 / 24)); // 9:36 PM on a line from 6 AM
  assert.deepEqual([when(c.el), heading(c.el)], ["9:30 PM | Back", "The lights dim."]);
  assert.deepEqual(buttons(c.el), [], "what the home does by itself is only told");
  scrub(c.el, 288 * (16.6 / 24)); advance(500);
  assert.deepEqual([when(c.el), heading(c.el)], ["Around 10:40 PM | Back", "Usually good night."]);
  press(c.el, "Good night"); frame(); advance(700);
  assert.deepEqual(c.calls, []);
  tap(c.el, "do", "0"); await flush();
  assert.deepEqual(c.calls, [["script", "turn_on", "script.good_night"]]);
  assert.doesNotMatch(when(c.el), / \| Back$/, "and back to now");
  c.done();
});

test("the day line is amber where the screen was amber: from when a thing was left too long, not from when it began", async () => {
  // Moment B, 10:50 PM: the back door was unlocked at 9:30 and is too long so from 10:00, half an hour of an hour it is always locked at.
  const c = await open("B");
  advance(1000);
  const late = marks(c.el).match(/seg late" style="left:([\d.]+)%;width:([\d.]+)%/), x = (hour) => (288 * (hour - 6)) / 24;
  assert.ok(Math.abs(+late[1] - ((16 * 60 - 2.5) / 1440) * 100) < 0.3 && Math.abs(+late[2] - (52.5 / 1440) * 100) < 0.3, late[0]);
  assert.doesNotMatch(marks(c.el), /since/, "since when it is so is in the sentence: how long");
  scrub(c.el, x(21.67)); await flush();
  assert.match(when(c.el), /^9:40 PM/);
  assert.equal(heading(c.el), "All was well.", "where the line is not amber");
  assert.match(top(c.el), /The back door was unlocked/, "and what was so then is told, in passing");
  scrub(c.el, x(22.17)); await flush();
  assert.match(sentence(c.el), /^The back door was still unlocked\. For 40 min/, "where it is amber");
  c.done();
});

test("on a trip, the line is amber only where the screen was, and a quiet moment of it shows how the house stood", async () => {
  // Moment F, out since 9:06 AM, now 11:20: the home's own schedule lit the garage at 9:40 and put it out at 10:50
  // (no news of the time out: an automation did it). At that hour it is always dark, so the screen asked for a hand a while.
  const c = await open("F", { change: (m) => {
    const e = "light.garage", t = m.now - 100 * 60, by = (when, state) => ({ when, entity_id: e, state, context_event_type: "automation_triggered", context_entity_id: "automation.lights_by_the_clock" });
    m.ev[e] = [...(m.ev[e] || []), [t, "on"], [t + 70 * 60, "off"]]; m.log.push(by(t, "on"), by(t + 70 * 60, "off"));
  } });
  advance(5000);
  const all = [...marks(c.el).matchAll(/seg late" style="left:([\d.]+)%;width:([\d.]+)%/g)];
  assert.equal(all.length, 1, "one stretch");
  const left = (288 * +all[0][1]) / 100, width = (288 * +all[0][2]) / 100, plain = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  scrub(c.el, left + width / 2); await flush();
  assert.match(sentence(c.el), /^The garage lights were (?:still )?on\. For \d+ min\.$/, "in the amber: what was left too long");
  // Twenty pixels before it the lights were on already, and nobody was asked for anything yet.
  scrub(c.el, left - 20); await flush();
  assert.match(when(c.el), /^9:4\d AM/);
  assert.equal(heading(c.el), "All quiet.", "as the screen of an empty house said it");
  assert.match(when(c.el), /^9:4\d AM · 1 room lit · 69° \| Back$/, "and how the house stood then");
  assert.doesNotMatch(top(c.el), /data-act="(?:word|proof)"/, "the past is read, not touched");
  // After they went off.
  scrub(c.el, left + width + 20); await flush();
  assert.equal(heading(c.el), "All quiet.");
  assert.match(when(c.el), /AM · 69° \| Back$/);
  // A finger that lands a few pixels beside the amber finds it: on a week away an evening is a few pixels wide.
  scrub(c.el, left - 7); await flush();
  assert.match(sentence(c.el), /^The garage lights were (?:still )?on\. For 1\d min\.$/, "drawn in, to where it was first said");
  scrub(c.el, left + width + 7); await flush();
  assert.match(sentence(c.el), /^The garage lights were (?:still )?on\. For 1 h/, "and to where it was last said");
  assert.deepEqual(c.calls, []);
  c.done();
});

test("on a trip, amber under the finger is read where it stands, also right beside a picture", async () => {
  // Moment E, 2:50 PM: a driver left a box at 12:41. The home's schedule lit the garage at 12:40, where it is always dark
  // at that hour: too long from about 1 PM until it went off at 1:30. The amber begins a few pixels after the picture.
  const c = await open("E", { change: (m) => {
    const e = "light.garage", t = m.now - 130 * 60, by = (when, state) => ({ when, entity_id: e, state, context_event_type: "automation_triggered", context_entity_id: "automation.lights_by_the_clock" });
    m.ev[e] = [...(m.ev[e] || []), [t, "on"], [t + 50 * 60, "off"]]; m.log.push(by(t, "on"), by(t + 50 * 60, "off"));
  } });
  advance(5000);
  const late = marks(c.el).match(/seg late" style="left:([\d.]+)%;width:([\d.]+)%/), left = (288 * +late[1]) / 100;
  const pics = [...marks(c.el).matchAll(/class="ev[^"]*" style="left:([\d.]+)px/g)].map((m) => +m[1]), driver = pics.find((x) => Math.abs(x - (left + 1.5)) <= 34 * 0.75);
  assert.ok(driver !== undefined && driver < left, `a picture stands within reach of the amber's first pixels: ${pics} / ${left}`);
  scrub(c.el, left + 1.5); await flush();
  assert.match(sentence(c.el), /^The garage lights were (?:still )?on\. For \d+ min\.$/, "the amber, not the picture beside it");
  scrub(c.el, driver); await flush();
  assert.match(slot(c.el), /Driver leaving a box/, "on the picture itself: the picture");
  assert.deepEqual(c.calls, []);
  c.done();
});

const ticks = (c) => c.el.events.filter((e) => e.type === "haptic").map((e) => e.detail), caught = (c) => ticks(c).filter((k) => k === "medium").length;

test("the line is felt under the finger: one firm tick for each thing on it that the finger comes to or passes, two beats at now, and nothing else", async () => {
  // Moment A, 7:40 PM, on a line of 288 px: an hour is 12 px, now stands at 164, "the lights dim" at 186.
  const c = await open("A");
  advance(5000);
  drag(c.el, [[30, 0], [34, 100], [70, 200], [112, 216], [136, 232]]);
  assert.deepEqual(ticks(c), [], "ten hours in which nothing happened");
  drag(c.el, [[164, 1000]], true);
  assert.doesNotMatch(when(c.el), / \| Back$/); assert.deepEqual(ticks(c), ["success"], "now: two beats, not the tick of a thing");
  c.el.events.length = 0; drag(c.el, [[186, 2000]], true);
  assert.equal(heading(c.el), "The lights dim."); assert.deepEqual(ticks(c), ["medium"], "on what is set for 9:30");
  drag(c.el, [[187, 2100], [189, 2200], [190, 2300], [189, 2400], [190, 2500]], true);
  assert.deepEqual(ticks(c), ["medium"], "still on it, or at its edge: once");
  drag(c.el, [[165, 3000]], true); assert.deepEqual(ticks(c), ["medium", "success"], "back at now");
  drag(c.el, [[205, 3200]], true); assert.deepEqual(ticks(c), ["medium", "success", "medium"], "passed in one move: felt as well");
  c.done();
  // Moment B, 10:50 PM: amber from about 10 PM (191 px) to now (202).
  const d = await open("B");
  advance(5000);
  drag(d.el, [[150, 0], [195, 100]]);
  assert.deepEqual(ticks(d), ["success"], "into the amber that is now: now is what is felt");
  drag(d.el, [[197, 200], [199, 300]], true);
  assert.deepEqual(ticks(d), ["success"], "and along it: nothing more");
  assert.deepEqual(d.calls, []);
  d.done();
  // Moment M, home again: the dots of who came by, each felt once.
  const e = await open("M");
  advance(5000);
  const xs = e.el._dots.map((q) => q.x);
  drag(e.el, [[40, 0]]);
  for (let x = 41, t = 100; x <= xs[xs.length - 1]; x++) drag(e.el, [[x, (t += 60)]], true);
  assert.deepEqual(ticks(e), xs.map(() => "medium"));
  e.done();
});

test("now is felt as two beats, however fast the finger comes back to it, and only after it has been away", async () => {
  // Moment A: now stands at 164 of 288 px, "the lights dim" at 186.
  const c = await open("A"), felt = () => { const l = ticks(c); c.el.events.length = 0; return l; };
  advance(5000);
  drag(c.el, [[164, 0], [160, 16], [152, 32], [160, 48], [164, 64]]); assert.deepEqual(felt(), [], "it set out from now, and was never well away");
  drag(c.el, [[60, 200], [164, 216]], true); assert.deepEqual(felt(), ["success"], "back in one move");
  drag(c.el, [[167, 300], [163, 400], [164, 500]], true); assert.deepEqual(felt(), [], "resting there: once");
  drag(c.el, [[60, 700]], true); drag(c.el, [[230, 716]], true); assert.deepEqual(felt(), ["success"], "flown past, with a thing beside it: now alone is felt");
  drag(c.el, [[250, 900], [100, 916]], true); assert.deepEqual(felt(), ["success"], "and from the other side");
  drag(c.el, [[230, 1200]], true); felt(); drag(c.el, [[186, 1600]], true); assert.deepEqual(felt(), ["medium"], "a thing is one tick, as before");
  lift(c.el);
  drag(c.el, [[164, 9000]]); assert.deepEqual(felt(), [], "a finger that comes down there has come back from nowhere");
  c.done();
  // A time out ends at now.
  const e = await open("E"), w = 288; advance(5000);
  drag(e.el, [[w - 60, 0], [w - 1, 400]]); assert.equal(ticks(e).pop(), "success"); assert.equal(e.el._scrub, null);
  e.done();
});

test("a danger does not wait for the minute: the card is at now at once, and only for a new one", async () => {
  const c = await open("A");
  advance(5000);
  scrub(c.el, 120); advance(3000);
  assert.match(when(c.el), / \| Back$/);
  c.set("binary_sensor.kitchen_sink_leak", "on"); advance(1000);
  assert.match(heading(c.el), /^Water at the kitchen sink/); assert.doesNotMatch(when(c.el), / \| Back$/);
  // Whoever looks back while it lasts, may: it was on the screen.
  scrub(c.el, 120); advance(20000);
  assert.match(when(c.el), / \| Back$/);
  c.done();
});

test("a sentence has one size: the same words are as large on the line as they are now, and stand in the same place", async () => {
  const size = (c) => c.el.shadowRoot.parts[".top"].innerHTML.match(/<h1 class="([^"]*)"/)[1];
  // A time out in which nothing is left to tell: now, on a thing that was put away, and between.
  const c = await open("E");
  advance(5000); tap(c.el, "seen"); frame();
  assert.deepEqual([heading(c.el), size(c)], ["All quiet.", "big"]);
  scrub(c.el, c.el._spots[0].x); assert.notEqual(c.el._pick, null);
  assert.deepEqual([heading(c.el), size(c)], ["Someone walking a dog past.", ""], "on a thing: that thing, in the size of what is there to read");
  scrub(c.el, 120); assert.match(when(c.el), / \| Back$/);
  assert.deepEqual([heading(c.el), size(c)], ["All quiet.", "big"], "between two");
  assert.doesNotMatch(when(c.el), /home/i, "the line over it says no more than when, so that it stays one line");
  c.done();
  // The day at home.
  const d = await open("A");
  advance(5000);
  const now = [heading(d.el), size(d)];
  assert.deepEqual(now, ["All is well.", "big"]);
  scrub(d.el, 60);
  assert.match(when(d.el), / \| Back$/); assert.deepEqual([heading(d.el), size(d)], ["All was well.", "big"], "the same, of then");
  d.done();
});

test("on a trip, a thing the finger passes is caught, and stays until the finger moves on", async () => {
  // Moment E: three things on a line of 288 px, at 64.8, 180.1 and 247. A picture is found from 25 px.
  const c = await open("E");
  advance(5000);
  const key = () => c.el._pick, first = c.el._spots[0], box = c.el._spots[1];
  assert.ok(Math.abs(first.x - 64.8) < 1 && Math.abs(box.x - 180.1) < 1, "where the test thinks they are");
  drag(c.el, [[20, 0]]);
  assert.match(when(c.el), / \| Back$/); assert.equal(key(), null, "a quiet place");
  // One look at the finger later it is 55 px past the first thing, and was never seen near it.
  drag(c.el, [[120, 16]], true);
  assert.equal(key(), first.key, "passed, so caught");
  assert.match(when(c.el), /^10:24 AM/, "the thing itself and its hour, not the quiet place under the finger"); assert.equal(heading(c.el), "Someone walking a dog past.", "what the camera saw"); assert.match(slot(c.el), /<img /);
  drag(c.el, [[125, 400]], true);
  assert.equal(key(), first.key, "still there a moment later, the finger moving on");
  // The finger stops to look. However long it rests, what it caught stays.
  drag(c.el, [[126, 1000], [131, 3000], [121, 9000]], true);
  assert.equal(key(), first.key, "while the finger rests");
  // It moves on: the quiet place under it.
  drag(c.el, [[140, 9016]], true);
  assert.equal(key(), null); assert.match(when(c.el), / \| Back$/); const [, size] = top(c.el).match(/<h1 class="(\w*)"/);
  assert.equal(heading(c.el), "Someone walking a dog past at 10:24.", "the sentence holds until the next thing, and says when that was: the hour over it is another"); assert.match(when(c.el), /^By \d/); assert.doesNotMatch(slot(c.el), /<img /);
  // The next thing reached is there at once, and so is the one after it.
  drag(c.el, [[165, 9032]], true);
  assert.equal(key(), box.key, "the box, from as far as a picture is found");
  assert.equal(heading(c.el), "Driver leaving a box."); assert.equal(top(c.el).match(/<h1 class="(\w*)"/)[1], size, "in one size along the whole line");
  drag(c.el, [[250, 9048]], true);
  assert.equal(key(), c.el._spots[2].key, "one thing gives way to the next at once");
  assert.equal(caught(c), 3, "a firm tick under the finger for each thing caught");
  // At the line's end it is now again, whatever was held.
  drag(c.el, [[20, 9100], [130, 9116]], true);
  assert.equal(key(), first.key);
  drag(c.el, [[287, 9132]], true);
  assert.equal(key(), null); assert.doesNotMatch(when(c.el), / \| Back$/, "now, though two more things were passed on the way");
  lift(c.el);
  // A new touch holds nothing from the last one.
  drag(c.el, [[130, 20000]]);
  assert.equal(key(), null); assert.match(when(c.el), / \| Back$/);
  // A slow finger has looked at the thing for a while when it leaves it: it is let go a few pixels on, as it always was.
  drag(c.el, [[60, 30000], [70, 30500], [80, 31000]]);
  assert.equal(key(), first.key, "on it");
  drag(c.el, [[91, 31500]], true);
  assert.equal(key(), first.key, "a hair past where a picture is found: not yet");
  drag(c.el, [[104, 31600]], true);
  assert.equal(key(), first.key, "a small thing is not lost by a small move");
  drag(c.el, [[111, 31700]], true);
  assert.equal(key(), null, "and gone, with the finger still moving");
  // To and fro over it, and it is felt each time, also while it is still shown.
  drag(c.el, [[20, 35000]]); const n = caught(c);
  drag(c.el, [[120, 35016]], true); assert.equal(caught(c), n + 1);
  drag(c.el, [[20, 35200]], true); assert.equal(caught(c), n + 2); assert.equal(key(), first.key);
  for (let x = 24, t = 35216; x <= 66; x += 3) drag(c.el, [[x, (t += 10)]], true);
  assert.equal(caught(c), n + 3, "slowly as well, and once");
  // A flick over it and the finger is lifted: what was passed is there to be looked at.
  drag(c.el, [[20, 40000], [120, 40016]]); lift(c.el);
  assert.equal(key(), first.key); assert.match(when(c.el), /^10:24 AM/);
  // Lifted much further on than a flick goes, the knob is not called back across the line: it rests where it was let go.
  advance(61000); drag(c.el, [[20, 50000], [150, 50016]]); assert.equal(key(), first.key, "passed: shown while the finger is on its way");
  lift(c.el); assert.equal(key(), null); assert.ok(Math.abs(knob(c) - 150) <= 1, `${knob(c)}`);
  assert.deepEqual(c.calls, []);
  c.done();
});

test("on a trip, a quick pass does not skip the amber, and the finger at now is now", async () => {
  // Moment F with the garage lit by the schedule (as above): one stretch of amber, nothing else on the line.
  const c = await open("F", { change: (m) => {
    const e = "light.garage", t = m.now - 100 * 60, by = (when, state) => ({ when, entity_id: e, state, context_event_type: "automation_triggered", context_entity_id: "automation.lights_by_the_clock" });
    m.ev[e] = [...(m.ev[e] || []), [t, "on"], [t + 70 * 60, "off"]]; m.log.push(by(t, "on"), by(t + 70 * 60, "off"));
  } });
  advance(5000);
  const late = marks(c.el).match(/seg late" style="left:([\d.]+)%;width:([\d.]+)%/), left = (288 * +late[1]) / 100, width = (288 * +late[2]) / 100;
  drag(c.el, [[left - 40, 0]]);
  assert.equal(heading(c.el), "All quiet.");
  drag(c.el, [[left + width + 30, 16]], true);
  assert.match(sentence(c.el), /^The garage lights were (?:still )?on\. For 1 h/, "passed in one move: read where it was last said");
  drag(c.el, [[left + width + 31, 2000]], true);
  assert.match(sentence(c.el), /^The garage lights were (?:still )?on\. For 1 h/, "and kept while the finger rests");
  drag(c.el, [[left + width + 50, 2016]], true);
  assert.equal(heading(c.el), "All quiet.", "moved on");
  drag(c.el, [[left - 40, 2032], [288, 2048]], true);
  assert.doesNotMatch(when(c.el), / \| Back$/, "the finger at now: now, though the amber was passed on the way");
  assert.deepEqual(ticks(c), ["medium", "medium", "success"], "felt each time, and now as now");
  c.done();
});

/** The pictures and dots on a trip's line: [px, the count on it or ""], as drawn. */
const evs = (c) => [...marks(c.el).matchAll(/<div class="ev[^"]*" style="left:([\d.]+)px"[^>]*>(?:<img[^>]*>)?(?:<i>(\d+)<\/i>)?/g)].map((m) => [+m[1], m[2] || ""]);
/** The words under the line, in order. */
const hoursOf = (c) => [...c.el.shadowRoot.parts[".hours"].innerHTML.matchAll(/>([^<]+)<\/span>/g)].map((m) => m[1]);
/** The finger rests where it is: half a second at most (on a dot that holds several things 0.3 s), and the time the line takes to stretch. */
const rest = () => { advance(500); advance(300); };
/** Where the knob stands on the line of 288 px. */
const knob = (c) => Math.round(parseFloat(c.el.shadowRoot.parts[".knob"].style.left) * 2.88);

test("a finger that rests on the line of a time out stretches it: what it rests on stays under it, and a small move is a small step", async () => {
  // Moment I, a week away on a line of 288 px: six things, three of them one picture with a count.
  const c = await open("I");
  advance(5000);
  assert.deepEqual(marks(c.el).match(/class="name mid at"[^>]*>([^<]*)</)?.[1], "Mon 2:12 PM", "at rest only the hour of what is shown stands under the line");
  const whole = evs(c), words = hoursOf(c), [a, b, d] = c.el._spots.slice(1, 4), x = b.x + 3, at = (k) => c.el._spots.find((s) => s.key === k.key)?.x;
  assert.deepEqual(whole.map((e) => e[1]), ["", "3", "", ""]);
  drag(c.el, [[x, clock.perf]]);
  assert.equal(c.el._pick, b.key);
  // Three things in one dot: the sentence tells all of them, from its first hour to its last.
  assert.equal(heading(c.el), "Water at the kitchen sink, someone came in, offline for 3 h 30 min."); assert.match(when(c.el), /^Sat 3:12 PM – Sun 3:15 PM · /);
  advance(280);
  assert.deepEqual([evs(c).map((e) => e[0]), hoursOf(c)], [whole.map((e) => e[0]), words], "a touch alone moves nothing");
  advance(20); advance(60);
  const k = c.el._zoom.k;
  assert.ok(k > 0.05 && k < 0.2, `on its way, and softly off: ${k}`);
  drag(c.el, [[x + 2, clock.perf]], true); // (a finger never rests quite still)
  assert.equal(c.el._pick, b.key, "what it holds stays while the line moves");
  advance(300);
  assert.ok(Math.abs(at(b) - x) < 0.6, `the thing it holds stands under it: ${at(b)} at ${x}`);
  assert.ok(at(b) - at(a) > 60 && at(d) - at(b) > 60, `its neighbours, 17 px away before, both of them: ${at(a)}, ${at(d)}`);
  assert.equal(knob(c), Math.round(x), "and the knob stands on it");
  assert.ok(evs(c).every((e) => e[1] === ""), "each by itself");
  assert.notDeepEqual(hoursOf(c), words); assert.ok(hoursOf(c).includes("Sun") && hoursOf(c).includes("noon"), `finer hours: ${hoursOf(c)}`);
  assert.ok(c.el._zoom.b - c.el._zoom.a > 24 * 3600 && c.el._zoom.b - c.el._zoom.a < 28 * 3600, "a day of the week it is, and a little more: as much as those three take");
  // Between two of them, 10 px are about an hour (they were more than five).
  advance(1000);
  drag(c.el, [[x + 60, clock.perf], [x + 61, clock.perf + 900], [x + 80, clock.perf + 916]], true);
  const one = c.el._scrub; assert.match(when(c.el), /^By Sun \d+:\d\d AM/, "with its hour, on a day of last week too");
  drag(c.el, [[x + 90, clock.perf + 932]], true);
  assert.ok(c.el._scrub - one > 0 && c.el._scrub - one < 4000, `${c.el._scrub - one} s`);
  drag(c.el, [[at(d), clock.perf + 948]], true);
  assert.equal(c.el._pick, d.key, "and the next thing is found where it stands");
  // Lifted, what was found stays on the screen, and on the line: it is seen where it was found. With now the line is whole again.
  const open_ = evs(c).map((e) => e[0]);
  lift(c.el); advance(1000);
  assert.deepEqual([evs(c).map((e) => e[0]), c.el._zoom.k, c.el._pick], [open_, 1, d.key], "nothing moves as the finger leaves");
  c.el._toNow(); advance(20); assert.ok(c.el._zoom.k > 0.9 && c.el._zoom.k < 1, "it shrinks back");
  advance(300);
  assert.deepEqual([evs(c).map((e) => e[0]), hoursOf(c), c.el._zoom.k, c.el._pick], [whole.map((e) => e[0]), words, 0, null]);
  assert.ok(ticks(c).every((t) => t === "medium"), "the line that stretches is not felt, only what stands on it");
  assert.deepEqual(c.calls, []); c.done();
});

test("the line is stretched only where there is something to tell apart; moving off the stretch shrinks it again; a finger that keeps moving never stretches it", async () => {
  // A week away, with the back door twice in the last fourteen hours: 28 and 12 px before now.
  const c = await open("I", { change: (m) => { for (const h of [14, 6]) { const t = m.now - h * 3600; m.ev["lock.back_door"] = [...(m.ev["lock.back_door"] || []), [t, "unlocked"], [t + 60, "locked"]]; } } });
  advance(5000);
  // Slowly along the whole line, never at rest.
  drag(c.el, [[280, clock.perf]]);
  for (let x = 274; x > 60; x -= 6) { advance(120); drag(c.el, [[x, clock.perf]], true); assert.equal(c.el._zoom.on, false, `at ${x}`); }
  // At rest on a picture that stands by itself, and where nothing happened at all: whole.
  const n = ticks(c).length;
  rest();
  assert.equal(c.el._pick, c.el._events[0].key); assert.equal(c.el._zoom.on, false, "one thing alone");
  drag(c.el, [[12, clock.perf]], true); rest();
  assert.equal(c.el._zoom.on, false, "a quiet stretch"); assert.equal(ticks(c).length, n, "and nothing is felt");
  // At rest among three: stretched, with all three of them on it.
  drag(c.el, [[125, clock.perf]], true); rest();
  assert.ok(c.el._zoom.on && c.el._zoom.k === 1, "until it rests where it is crowded");
  assert.equal(c.el._spots.length, 3);
  // As far as the stretch goes it stays; at its end the whole line is back, with what is under the finger there.
  drag(c.el, [[20, clock.perf]], true); advance(300);
  assert.ok(c.el._zoom.on);
  drag(c.el, [[6, clock.perf]], true);
  assert.equal(c.el._zoom.on, false);
  advance(100);
  assert.ok(c.el._zoom.k > 0 && c.el._zoom.k < 1, "not at once");
  advance(200); advance(1);
  assert.equal(c.el._zoom.k, 0); assert.match(when(c.el), /^Thu 12:(00|30) PM/, "the first hours of the week, not the last end of the stretch");
  rest();
  assert.equal(c.el._zoom.on, false, "nothing to tell apart there");
  // On to now: now. Resting there: the last day, up to now, for the two of last night and this morning.
  drag(c.el, [[284, clock.perf]], true); advance(300);
  assert.equal(c.el._scrub, null); assert.equal(c.el._pick, null, "at the end of the line it is now, not what happened just before"); assert.doesNotMatch(when(c.el), / \| Back$/);
  rest();
  assert.ok(c.el._zoom.on && c.el._zoom.last); assert.equal(hoursOf(c).at(-1), "now");
  drag(c.el, [[274, clock.perf]], true);
  assert.match(when(c.el), /^By \d+:\d\d [AP]M/, "ten pixels back is this afternoon, not half a day ago");
  drag(c.el, [[286, clock.perf]], true);
  assert.ok(c.el._zoom.on, "and now is no end to leave by"); assert.equal(c.el._scrub, null);
  // The card taken off the page meanwhile: whole, and no timer left that would stretch it.
  disconnect(c.el); connect(c.el); advance(1000);
  assert.equal(c.el._zoom.on, false);
  c.done();
  // An afternoon out, with the back door twice around the gardener: a fast finger passes the three of them and rests far beyond.
  const e = await open("E", { change: (m) => { for (const s of [8600, 7000]) { const t = m.now - s; m.ev["lock.back_door"] = [...(m.ev["lock.back_door"] || []), [t, "unlocked"], [t + 60, "locked"]]; } } });
  advance(5000);
  drag(e.el, [[215, clock.perf], [122, clock.perf + 30]]);
  assert.ok(e.el._pick, "the last one passed is still shown");
  rest();
  assert.equal(e.el._zoom.on, false, "but it is not where the finger is: nothing to tell apart there");
  drag(e.el, [[172, clock.perf]], true); rest();
  assert.equal(e.el._zoom.on, true); assert.equal(e.el._spots.length, 3);
  e.done();
});

test("the knob goes where the finger goes, all along the line, and clicks into place at each thing; let go, it stands at what is shown", async () => {
  const c = await open("I");
  advance(5000);
  const how = () => c.el.shadowRoot.parts[".knob"].className, spots = c.el._spots.map((s) => s.x);
  assert.deepEqual([knob(c), how()], [288, "knob"], "at rest: at now");
  let was = 288;
  drag(c.el, [[284, clock.perf]]);
  for (let x = 284; x >= 4; x -= 2) {
    drag(c.el, [[x, clock.perf]], true); advance(16);
    const k = knob(c);
    assert.equal(how(), "knob lens"); assert.ok(Math.abs(k - x) <= 12, `never far from the finger: ${k} at ${x}`);
    assert.ok(k <= was && was - k <= 6, `it slides, and does not jump: ${was} to ${k} at ${x}`);
    if (spots.some((s) => Math.abs(s - x) <= 3)) assert.ok(spots.some((s) => Math.abs(s - k) <= 2.2), `on the thing: ${k} at ${x}`); // (px are whole here)
    was = k;
  }
  // Let go on a thing: the knob is the ring around it. Let go between: it stands at that moment, and is at now again after a while.
  drag(c.el, [[spots[4] - 6, clock.perf]], true); lift(c.el); advance(20);
  assert.deepEqual([knob(c), how(), c.el._pick], [Math.round(spots[4]), "knob lens", c.el._events[4].key]);
  assert.equal((marks(c.el).match(/ sel held/g) || []).length, 1, "one ring, not two");
  // The finger passes a thing and goes on while it is still told: it keeps its look, and has no ring of its own beside the knob's.
  drag(c.el, [[spots[0] + 2, clock.perf]]); advance(20);
  for (const x of [spots[0] + 10, spots[0] + 24, spots[0] + 28]) { drag(c.el, [[x, clock.perf]], true); advance(20); assert.equal(c.el._pick, c.el._events[0].key); assert.match(marks(c.el), / sel held"/, `at ${x - spots[0]} px`); assert.doesNotMatch(marks(c.el), / sel"/); }
  drag(c.el, [[spots[0] - 6, clock.perf]], true); lift(c.el); advance(20);
  advance(61 * 1000);
  assert.deepEqual([knob(c), how()], [288, "knob"]);
  drag(c.el, [[20, clock.perf]]); advance(2000); lift(c.el); advance(20);
  assert.deepEqual([knob(c), how()], [20, "knob away"]);
  c.done();
});

test("a stretched line: a narrow stretch of amber is wide enough to read; none for a few minutes out; no sliding for who wants no motion", async () => {
  // A week away, and the garage lit by the schedule for three hours of it, two days ago: 5 px of amber, beside a picture.
  const f = await open("I", { change: (m) => {
    const e = "light.garage", t = m.now - 50 * 3600, by = (at, state) => ({ when: at, entity_id: e, state, context_event_type: "automation_triggered", context_entity_id: "automation.lights_by_the_clock" });
    m.ev[e] = [...(m.ev[e] || []), [t, "on"], [t + 200 * 60, "off"]]; m.log.push(by(t, "on"), by(t + 200 * 60, "off"));
  } });
  advance(5000);
  const [left, width] = (() => { const m = marks(f.el).match(/seg late" style="left:([\d.]+)%;width:([\d.]+)%/); return [2.88 * m[1], 2.88 * m[2]]; })(), finger = left + width / 2;
  assert.ok(width < 6, `on the whole line it is a sliver: ${width}`);
  drag(f.el, [[finger, clock.perf]]); rest();
  const m = marks(f.el).match(/seg late" style="left:([-\d.]+)%;width:calc\(([-\d.]+)% - /), l2 = 2.88 * m[1], r2 = 2.88 * m[2];
  assert.ok(r2 - l2 > 4 * width && l2 < finger && r2 > finger, `${l2} to ${r2}, the finger at ${finger}`);
  assert.match(sentence(f.el), /^The garage lights were (?:still )?on\. For/);
  const first = sentence(f.el);
  drag(f.el, [[l2 + 2, clock.perf]], true);
  assert.match(sentence(f.el), /^The garage lights were (?:still )?on\. For/); assert.notEqual(sentence(f.el), first, "how long it was so, step by step");
  f.done();
  const g = await open("E");
  advance(5000);
  g.el._range = (now) => ({ start: now - 25 * 60, end: now }); // (25 minutes out)
  drag(g.el, [[120, clock.perf]]); rest();
  assert.equal(g.el._zoom.on, false, "the line shows all there is already");
  g.done();
  globalThis.matchMedia = () => ({ matches: true });
  try {
    const d = await open("I");
    advance(5000);
    drag(d.el, [[125, clock.perf]]); advance(500);
    assert.equal(d.el._zoom.k, 1, "there at once");
    lift(d.el); d.el._toNow(); frame();
    assert.equal(d.el._zoom.k, 0, "and back at once");
    d.done();
  } finally { delete globalThis.matchMedia; }
});

test("the day line is stretched the same way: who came by keeps its place, the hours are finer, and what is set to come is found", async () => {
  // Moment M, 9:10 PM: dots at 80.3, 98.4, 151 and 166 of 288 px; now is at 182, and more is set to come at 186 and 200.
  const c = await open("M");
  advance(5000);
  assert.deepEqual([hoursOf(c), marks(c.el).match(/class="name[^>]*>([^<]*)</)?.[1]], [["6 am", "noon"], "lights dim "], "what comes next takes the place of the hours it would cover");
  const [, gardener, , last] = c.el._dots, at = (k) => c.el._dots.find((s) => s.key === k.key)?.x, x = last.x - 1;
  drag(c.el, [[gardener.x - 1, clock.perf]]); rest();
  assert.equal(c.el._held, gardener.key); assert.equal(c.el._zoom.on, false, "two dots 18 px apart are told apart as they are");
  lift(c.el); c.el._toNow(); frame(); advance(10000);
  drag(c.el, [[x, clock.perf]]); rest();
  assert.equal(c.el._held, last.key); assert.ok(c.el._zoom.on, "four things in as many hours are not");
  assert.ok(Math.abs(at(last) - x) < 0.6, "under the finger"); assert.equal(knob(c), Math.round(x));
  assert.deepEqual(hoursOf(c), ["8 pm", "10 pm"]);
  assert.doesNotMatch(marks(c.el), /class="name/, "what comes next belongs to the whole line");
  advance(1000); drag(c.el, [[x - 11, clock.perf], [x - 12, clock.perf + 900], [x - 30, clock.perf + 916]], true);
  assert.match(when(c.el), /^7:[45]\d PM/, "30 px are some twenty minutes (they were two hours and a half)");
  assert.equal(knob(c), Math.round(x - 30), "and the knob is under the finger");
  // The clock runs on while the finger is down (the line of a day begins at the same second all day long).
  clock.now += 0.37;
  drag(c.el, [[x - 50, clock.perf + 932]], true);
  assert.match(when(c.el), /^7:[23]\d PM/); assert.ok(c.el._zoom.on);
  // Lifted it stays stretched, but what is still to come is not on it while a past moment is shown: its end is now.
  assert.ok(c.el._zoom.b > clock.now + 600, "the finger had what comes next on it");
  lift(c.el); advance(400); advance(20);
  assert.equal(c.el._zoom.k, 1); assert.ok(Math.abs(c.el._zoom.b - clock.now) < 2, `${c.el._zoom.b - clock.now} s from now`); assert.equal(hoursOf(c).at(-1), "now");
  assert.match(when(c.el), /^7:[23]\d PM/);
  c.el._toNow(); for (let i = 0; i < 20; i++) advance(40);
  assert.deepEqual([hoursOf(c), c.el._zoom.k], [["6 am", "noon"], 0], "as it was at rest");
  c.done();
  // Moment A, 7:40 PM: the evening ahead.
  const e = await open("A");
  advance(5000);
  const soon = e.el._next.soon.find((s) => s.t > clock.now + 3600), px = ((soon.t - e.el._dayStart(clock.now)) / 86400) * 288;
  drag(e.el, [[px, clock.perf]]);
  assert.equal(e.el._scrub, soon.t);
  rest();
  assert.equal(e.el._scrub, soon.t, "still that one");
  assert.match(when(e.el), / \| Back$/);
  e.done();
});

test("at home, a visit the finger passes on the day line is caught the same way", async () => {
  // Moment M, 9:10 PM: who came by stands at 80.3, 98.4, 151 and 166 of 288 px (a dot is found from 7 px); now is at 182.
  const c = await open("M");
  advance(5000);
  const last = c.el._dots[3];
  assert.ok(Math.abs(last.x - 166) < 1, "where the test thinks it is");
  drag(c.el, [[158.5, 0]]);
  assert.equal(c.el._held, null, "between two dots");
  drag(c.el, [[173.5, 16]], true);
  assert.equal(c.el._held, last.key, "passed, so caught");
  assert.equal(c.el._scrub, last.t, "and the line stands where it happened");
  assert.deepEqual([heading(c.el), saw(c.el)], ["Person at the side gate.", ""], "and says where");
  drag(c.el, [[173.6, 500], [173.7, 1500]], true);
  assert.equal(c.el._held, last.key, "while the finger rests");
  drag(c.el, [[160, 1516]], true);
  assert.equal(c.el._held, last.key, "back over it: still that one");
  drag(c.el, [[158, 4000], [140, 4016]], true);
  assert.equal(c.el._held, c.el._dots[2].key, "on the way back the one before it is passed: that one");
  drag(c.el, [[139, 6000], [125, 6016]], true);
  assert.equal(c.el._held, null, "moved on, with nothing more on the way");
  assert.match(when(c.el), /^4:2\d PM/, "the moment under the finger");
  assert.equal(caught(c), 2);
  c.done();
});

test("S10: only a picture or a page of this Home Assistant: not “/\\host”", async () => {
  const away = { ...OPTIONS, package: { ...OPTIONS.package, path: "/\\evil.example/x" } };
  const c = await open("C", { options: away, change: (m) => { m.hass.states["camera.front_door"].attributes.entity_picture = "/\\evil.example/p.jpg"; } });
  advance(5000);
  assert.doesNotMatch(slot(c.el), /<img/);
  tap(c.el, "event"); tap(c.el, "package");
  assert.equal(pushed.length, 0);
  c.done();
  const d = await open("C");
  advance(5000);
  assert.deepEqual(buttons(d.el), []);
  assert.match(slot(d.el), /<img src="\/demo\/porch.svg"/);
  tap(d.el, "event");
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
  assert.deepEqual(c.el._moves.map((m) => m.entity), ["switch.coffee_maker", "script.good_night"]);
  c.done();
});

// ---- What a silent thing still means -----------------------------------------------------------------------------

test("“Turn off the TV”, and the TV goes silent with it: the sentence lets go at once, and is never beside “TV off”", async () => {
  const away = { options: { ...OPTIONS, package: undefined } }, tv = "media_player.living_room_tv";
  const c = await open("C", away);
  c.set(tv, "on"); advance(30 * 60 * 1000); advance(1000);
  assert.equal(button(c.el), "Turn off the TV");
  c.made.hass.callService = async (d, s, data) => { c.calls.push([d, s, data.entity_id]); c.set(tv, "unavailable"); }; // a stick that is powered by the TV
  press(c.el, "Turn off the TV"); await flush(); advance(1000);
  assert.deepEqual(c.calls, [["media_player", "turn_off", tv]]);
  assert.match(caption(c.el), /^Living room TV off, \d+:\d\d\.$/);
  assert.equal(heading(c.el), "The TV was on in the living room for 30 min, until 2:40.", "what is left of it is what the trip tells: it came on by itself in the empty house");
  assert.deepEqual(buttons(c.el), []);
  c.done();
  // Silent by itself: said for two more minutes (a restart looks the same), then let go.
  const d = await open("C", away);
  d.set(tv, "on"); advance(30 * 60 * 1000);
  d.set(tv, "unavailable"); advance(60 * 1000);
  assert.match(heading(d.el), /^The TV is still on/);
  advance(90 * 1000); await flush(); advance(1000); // (the logbook has answered: nobody asked for it)
  assert.equal(heading(d.el), "The TV was on in the living room for 30 min, until 2:40.");
  assert.deepEqual(buttons(d.el), []);
  d.done();
});

test("on a trip, what switched by itself is one more mark on the line, said short beside the rest and in full under its mark", async () => {
  const c = await open("E"), tv = "media_player.living_room_tv", key = (k) => { c.el.shadowRoot.parts[".line"].on.keydown({ key: k, preventDefault() {} }); frame(); };
  const things = () => [...marks(c.el).matchAll(/class="ev[^>]*>(?:<img[^>]*>)?(?:<i>(\d+)<\/i>)?/g)].reduce((n, m) => n + (+m[1] || 1), 0);
  advance(5000);
  assert.equal(heading(c.el), "2 visits, a package.");
  const before = things(), asked = c.logbook.length;
  c.set(tv, "on"); advance(30 * 60 * 1000); c.set(tv, "off"); advance(60 * 1000); await flush(); advance(1000);
  assert.equal(heading(c.el), "2 visits, a package, the TV was on in the living room.");
  assert.equal(things(), before + 1);
  assert.equal(c.logbook.length, asked + 1, "the logbook was asked once whose doing it was");
  assert.ok(!c.logbook.at(-1).entity_ids && Date.parse(c.logbook.at(-1).end_time) - Date.parse(c.logbook.at(-1).start_time) <= 60000, "a short question");
  key("ArrowRight");
  assert.equal(heading(c.el), "The TV was on in the living room for 30 min, until 3:20.", "in full, as the sentence");
  assert.equal(slot(c.el), "", "and nothing beside it");
  advance(5 * 60 * 1000); await flush();
  assert.equal(c.logbook.length, asked + 1, "and not again");
  assert.deepEqual(c.calls, []);
  c.done();
});

test("on a trip, what an automation switched is no mark, and a logbook that cannot be read tells nothing and is asked less and less often", async () => {
  const tv = "media_player.living_room_tv";
  // An automation turned the TV on: the logbook says so beside the TV's own row.
  const c = await open("E");
  advance(5000);
  c.made.log.push({ when: clock.now, entity_id: tv, state: "on", context_event_type: "automation_triggered", context_entity_id: "automation.film_night" });
  c.set(tv, "on"); advance(30 * 60 * 1000); c.set(tv, "off"); advance(60 * 1000); await flush(); advance(1000);
  assert.equal(heading(c.el), "2 visits, a package.");
  c.done();
  // No logbook: nothing is told of it.
  const d = await open("E"), ws = d.made.hass.callWS; let failed = 0;
  d.made.hass.callWS = (m) => { if (m.type !== "logbook/get_events" || m.entity_ids) return ws(m); failed++; return Promise.reject(new Error("no logbook")); };
  d.el.hass = d.made.hass; frame();
  advance(5000);
  d.set(tv, "on"); advance(30 * 60 * 1000); d.set(tv, "off");
  for (let i = 0; i < 30; i++) { advance(60 * 1000); await flush(); }
  assert.equal(heading(d.el), "2 visits, a package.");
  assert.ok(failed >= 2 && failed <= 6, `asked again, and not every minute: ${failed} times in half an hour`);
  d.done();
});

test("away, “Clear” puts away what was seen: the sentence tells what is new, and the line keeps the rest as small dots", async () => {
  const c = await open("E"), back = "lock.back_door", kit = "binary_sensor.kitchen_motion", key = (k) => { c.el.shadowRoot.parts[".line"].on.keydown({ key: k, preventDefault() {} }); frame(); };
  const small = (el = c.el) => (marks(el).match(/class="ev bare old/g) || []).length, drawn = (el = c.el) => (marks(el).match(/class="ev/g) || []).length;
  advance(5000);
  assert.equal(heading(c.el), "2 visits, a package.");
  assert.match(when(c.el), /^Out since 9:06 · 69° \| Clear$/);
  const all = drawn();
  assert.ok(all >= 2 && small() === 0 && /<img/.test(marks(c.el)));
  tap(c.el, "seen"); frame(); advance(1000);
  assert.equal(heading(c.el), "All quiet.");
  assert.equal(said(c), "All quiet.", "and read aloud");
  assert.equal(when(c.el), "Out since 9:06 · 69°", "nothing left to clear");
  assert.equal(small(), drawn(), "every mark is a small dot now");
  assert.ok(drawn() >= 2 && !/<img/.test(marks(c.el)) && !/<i>/.test(marks(c.el)), "still there, without pictures or counts");
  assert.equal(slot(c.el).replace(/<[^>]+>/g, "").trim(), "", "nothing is shown by itself");
  // Another screen of this device knows it too.
  const el = card(OPTIONS); el.hass = c.made.hass; frame(); await flush(); advance(1000);
  assert.equal(heading(el), "All quiet.");
  assert.ok(drawn(el) >= 2 && small(el) === drawn(el));
  disconnect(el);
  // By hand it is all still there: the newest first.
  key("ArrowLeft");
  assert.deepEqual([heading(c.el), slot(c.el).replace(/<[^>]+>/g, "").trim()], ["Gardener raking by the fence.", ""], "with its picture, and no word on that");
  assert.match(slot(c.el), /<img /);
  assert.ok(small() === drawn() && /class="ev bare old sel held"/.test(marks(c.el)), "the one that is held is still a small dot, marked as the one shown (it is drawn larger)");
  advance(61 * 1000);
  assert.equal(heading(c.el), "All quiet.");
  assert.equal(slot(c.el).replace(/<[^>]+>/g, "").trim(), "", "and let go after a minute");
  // Something new: it is the whole sentence, and can be cleared in its turn.
  c.set(back, "unlocked"); advance(20 * 1000); c.set(back, "locked"); advance(1000);
  assert.equal(heading(c.el), "Back door unlocked.");
  assert.match(when(c.el), / \| Clear$/);
  assert.equal(drawn() - small(), 1);
  // Someone who is inside is never put away.
  c.set(back, "unlocked"); advance(20 * 1000); c.set(kit, "on"); await flush(); advance(1000);
  assert.match(heading(c.el), /^Someone is inside, since /);
  assert.doesNotMatch(when(c.el), /Clear/);
  assert.deepEqual(c.calls, [["input_text", "set_value", "input_text.simple_status_hush"]], "nothing in the house is touched: only the home's own note of what was seen");
  c.done();
});

test("“Clear” and “Close” hold on every device when the home has the two helpers, and on this one alone when it has not", async () => {
  // With helpers: another phone (nothing of its own kept) has it put away too, and so has a card that is opened later.
  const c = await open("E");
  advance(5000);
  const other = card(OPTIONS); other.hass = c.made.hass; frame(); await flush(); advance(1000);
  assert.equal(heading(other), "2 visits, a package.");
  tap(c.el, "seen"); frame(); await flush(); advance(1000);
  assert.match(c.made.hass.states["input_text.simple_status_hush"].state, /(?:^|,)~c\.[0-9a-z]+\.[0-9a-z]+(?:,|$)/, "written like a “leave it”, under a name no thing can have");
  localStorage.clear(); // (the other phone never had this one's own note)
  other.hass = c.made.hass; frame(); advance(1000);
  assert.equal(heading(other), "All quiet.");
  assert.equal(other.shadowRoot.parts[".aloud"].innerHTML, "All quiet.");
  const late = card(OPTIONS); late.hass = c.made.hass; frame(); await flush(); advance(1000);
  assert.equal(heading(late), "All quiet.");
  // What comes after is news on all of them.
  const each = () => { other.hass = c.made.hass; late.hass = c.made.hass; frame(); }; // (every screen hears every change, as in a home)
  c.set("lock.back_door", "unlocked"); each(); advance(20 * 1000); c.set("lock.back_door", "locked"); each(); advance(1000);
  assert.deepEqual([heading(c.el), heading(other), heading(late)], ["Back door unlocked.", "Back door unlocked.", "Back door unlocked."]);
  // Back home: closed on one, closed on all.
  advance(10 * 60 * 1000); c.set("person.sam", "home"); each(); advance(2 * 60 * 1000);
  assert.match(when(other), /^Out \d.* – \d/);
  advance(1000); // (a tap counts once the screen has settled)
  tap(c.el, "seen"); frame(); await flush(); advance(1000);
  assert.match(c.made.hass.states["input_text.simple_status_hush"].state, /(?:^|,)~s\./);
  localStorage.clear();
  other.hass = c.made.hass; frame(); advance(1000);
  assert.doesNotMatch(when(other), /^Out /);
  assert.ok(c.calls.every(([d, s]) => d === "input_text" && s === "set_value"), "only the helper was written");
  disconnect(other); disconnect(late); c.done();
  // Without helpers: this device alone, and nothing is sent.
  const { store, ...plain } = OPTIONS;
  const d = await open("E", { options: plain });
  advance(5000);
  tap(d.el, "seen"); frame(); await flush(); advance(1000);
  assert.equal(heading(d.el), "All quiet.");
  assert.deepEqual(d.calls, []);
  localStorage.clear();
  const fresh = card(plain); fresh.hass = d.made.hass; frame(); await flush(); advance(1000);
  assert.equal(heading(fresh), "2 visits, a package.", "another device still has it to tell");
  disconnect(fresh); d.done();
});

test("what one device put away before the home kept that for all is handed on, once, when that device shows the card again", async () => {
  // (A phone that had cleared the trip while that was kept per device said “All quiet.”; the other screens, and the sensor, still told it.)
  const c = await open("E");
  advance(5000);
  assert.equal(heading(c.el), "2 visits, a package.");
  localStorage.setItem("simple-status-cleared", String(clock.now)); // as the card left it on this phone before
  advance(61000); await flush(); advance(1000);
  assert.equal(heading(c.el), "All quiet.");
  assert.deepEqual(c.calls, [["input_text", "set_value", "input_text.simple_status_hush"]], "written to the home's helper");
  advance(10 * 60 * 1000); await flush();
  assert.equal(c.calls.length, 1, "and only once");
  localStorage.clear(); // another phone, with nothing of its own kept
  const other = card(OPTIONS); other.hass = c.made.hass; frame(); await flush(); advance(1000);
  assert.equal(heading(other), "All quiet.");
  assert.equal(c.calls.length, 1, "the other one has nothing to hand on");
  disconnect(other); c.done();
});

test("what the screen says is also told as an event, once each time it changes: for a sensor, a widget, a voice", async () => {
  const told = (c) => c.el.events.filter((e) => e.type === "simple-status-report").map((e) => e.detail);
  // A calm evening: the sentence, who is home, the proof, and what comes next.
  const a = await open("A");
  advance(5000);
  assert.equal(told(a).length, 1, "said once");
  assert.deepEqual(Object.keys(told(a)[0]), ["state", "tone", "people", "detail", "next"]);
  assert.deepEqual([told(a)[0].state, told(a)[0].tone, told(a)[0].people], ["All is well.", "calm", "Everyone home"]);
  assert.equal(told(a)[0].state, said(a), "the sentence that is read aloud");
  assert.match(told(a)[0].detail, /^Locked · Closed/);
  assert.ok(told(a)[0].next.length > 0 && /^[A-Z]/.test(told(a)[0].next) && / (?:at|around) /.test(told(a)[0].next), told(a)[0].next);
  advance(3 * 60 * 1000);
  assert.equal(told(a).length, 1, "not again with every minute");
  a.done();
  // A loose end: without how long, with its reason; and when it is put right, the calm sentence follows.
  const b = await open("B");
  advance(5000);
  const first = told(b)[0];
  assert.equal(first.tone, "note");
  assert.equal(first.state, said(b));
  assert.doesNotMatch(first.state, /\d+ (?:h|min)\b/, "no minutes in it");
  assert.ok(first.detail.length > 0, "why it is worth a word");
  advance(10 * 60 * 1000);
  assert.ok(told(b).every((r) => r.state === first.state), "the minutes pass, the sentence stays");
  b.done();
  // Danger.
  const d = await open("D");
  advance(5000);
  assert.deepEqual([told(d)[0].tone, told(d)[0].state], ["alarm", said(d)]);
  assert.match(told(d)[0].state, /^Water /);
  d.done();
  // Nobody home: what happened, who is out, how the house stands; cleared, it is quiet.
  const e = await open("E");
  advance(5000);
  const out = told(e).at(-1);
  assert.deepEqual([out.state, out.tone], ["2 visits, a package.", "calm"]);
  assert.match(out.people, /^Out since /);
  assert.match(out.detail, /^Secure · Safe/);
  assert.doesNotMatch(JSON.stringify(out), /\d+ h \d+ min/, "how long they are out is not in it: it would change every minute");
  tap(e.el, "seen"); frame(); await flush(); advance(1000);
  assert.equal(told(e).at(-1).state, "All quiet.");
  // Back home: said as what it is, the past.
  e.set("lock.back_door", "unlocked"); advance(20 * 1000); e.set("lock.back_door", "locked"); advance(10 * 60 * 1000);
  e.set("person.sam", "home"); advance(2 * 60 * 1000);
  assert.equal(told(e).at(-1).state, "While you were out: Back door unlocked.");
  assert.doesNotMatch(told(e).at(-1).people, /^Out/);
  e.done();
  // The past under a finger is not what the house says now: nothing is told of it.
  const s = await open("B");
  advance(5000);
  const n = told(s).length;
  scrub(s.el, 12);
  assert.match(when(s.el), / \| Back$/);
  assert.equal(told(s).length, n);
  s.done();
});

test("back home after “Clear”: only what came after it is told, and nothing new is no “While you were out”", async () => {
  const back = "lock.back_door";
  const c = await open("E");
  advance(5000);
  tap(c.el, "seen"); frame(); advance(1000);
  c.set("person.sam", "home"); advance(2 * 60 * 1000);
  assert.doesNotMatch(when(c.el), /^Out /);
  c.done();
  const d = await open("E");
  advance(5000);
  tap(d.el, "seen"); frame(); advance(1000);
  d.set(back, "unlocked"); advance(20 * 1000); d.set(back, "locked"); advance(10 * 60 * 1000);
  d.set("person.sam", "home"); advance(2 * 60 * 1000);
  assert.match(when(d.el), /^Out \d.* – \d.* \| Close$/);
  assert.equal(heading(d.el), "Back door unlocked.");
  assert.ok((marks(d.el).match(/class="ev bare old/g) || []).length >= 2, "what was cleared on the way is still on the line");
  advance(1000); tap(d.el, "seen"); frame(); advance(1000);
  assert.doesNotMatch(when(d.el), /^Out /);
  d.done();
});

test("on a trip, a lock that dies unlocked is still said, as what it was, and has no button", async () => {
  const c = await open("H");
  advance(5000);
  assert.equal(button(c.el), "Lock the back door");
  c.set("lock.back_door", "unavailable"); advance(3 * 60 * 1000);
  assert.equal(heading(c.el), "The back door was unlocked when it stopped answering at 2:50 PM.");
  assert.match(when(c.el), /^Out since /);
  assert.deepEqual(buttons(c.el), []);
  assert.equal(slot(c.el), "", "no button, and no word about it");
  tap(c.el, "word", "lock.back_door"); frame(); advance(1000);
  assert.equal(caption(c.el), "Back door not answering since 2:50 PM; unlocked then");
  assert.deepEqual(buttons(c.el), ["Snooze until 5 PM"]);
  c.done();
});

test("on a trip, a leak whose sensor dies wet stays red with “Shut off the water” until the sensor answers dry", async () => {
  const c = await open("F"), leak = "binary_sensor.kitchen_sink_leak";
  advance(5000);
  assert.equal(heading(c.el), "All quiet.");
  c.set(leak, "on"); advance(1000);
  c.set(leak, "unavailable"); advance(45 * 60 * 1000);
  assert.equal(heading(c.el), "Water at the kitchen sink.");
  assert.match(c.el.shadowRoot.parts["ha-card"].className, /alarm/);
  assert.equal(button(c.el), "Shut off the water");
  assert.match(top(c.el), /45&nbsp;min ago\. The sensor has not answered since 11:20&nbsp;AM\./);
  c.set(leak, "off"); advance(1000);
  assert.equal(heading(c.el), "Water at the kitchen sink, now dry.");
  assert.doesNotMatch(c.el.shadowRoot.parts["ha-card"].className, /alarm/);
  c.done();
});

test("a card taken off the page while its reading fails asks nothing more, and reads when it is back", async () => {
  // (Else a card that is gone keeps asking a home for its days for as long as the page is open.)
  const asked = [];
  let down = false;
  const breaks = (h) => { const ws = h.hass.callWS; h.hass.callWS = (m) => { if (m.type !== "history/history_during_period") return ws(m); asked.push(m); return down ? Promise.reject(new Error("The connection closed")) : ws(m); }; };
  const c = await open("A", { change: breaks });
  advance(1000);
  assert.equal(heading(c.el), "All is well.");
  // On the page a reading that fails is asked again, later and later.
  down = true;
  c.el._read(); await flush();
  const first = asked.length;
  advance(31000); await flush();
  assert.ok(asked.length > first, "asked again after half a minute");
  // Off the page while one more fails: nothing is asked for an hour.
  c.el._read();
  disconnect(c.el); await flush();
  const gone = asked.length;
  advance(3600 * 1000); await flush();
  assert.equal(asked.length, gone, "a card that is off the page keeps no timer running");
  // Back: the reading that is owed is made.
  down = false;
  connect(c.el); await flush();
  assert.ok(asked.length > gone);
  assert.equal(heading(c.el), "All is well.");
  c.done();
});

// ---- A trip told truly ---------------------------------------------------------------------------------------------

/** Every question to the recorder is noted, and one that `hold` picks is never answered. */
const spy = (asked, hold = () => false) => (h) => { const ws = h.hass.callWS; h.hass.callWS = (m) => { if (m.type !== "history/history_during_period") return ws(m); asked.push(m); return hold(m) ? new Promise(() => {}) : ws(m); }; };
const checked = (c) => { tap(c.el, "proof"); frame(); const t = top(c.el).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " "); tap(c.el, "proof"); frame(); return t; };

test("more than ten days out: the header and the left end say so, the old parcel keeps its mark, and the cat's kitchen is said once", async () => {
  const c = await open("L");
  advance(1000);
  assert.equal(when(c.el), "Out 10+ days · 69° | Clear", "and what happened can be put away");
  assert.equal(heading(c.el), "A visit, a package, offline for more than 2 days.");
  assert.match(c.el.shadowRoot.parts[".hours"].innerHTML, /<span class="first"[^>]*>since Feb 1<\/span>/);
  assert.equal((marks(c.el).match(/class="ev/g) || []).length, 3, "the parcel at the left end, the outage, the gardener");
  assert.match(marks(c.el), /class="seg gap"/);
  assert.match(checked(c), /≈ Movement in the kitchen is usual while nobody is home\./);
  c.done();
  // With a recorder that takes a moment for each answer: nothing it says on the way there has movement in it that the
  // kitchen's own days then take away again. The outage follows.
  const C = customElements.get("simple-status-card"), draw = C.prototype._render, shown = [];
  const slowly = (h) => { const ws = h.hass.callWS; h.hass.callWS = (m) => (m.type === "history/history_during_period" ? new Promise((ok) => setTimeout(() => ok(ws(m)), 100)) : ws(m)); };
  C.prototype._render = function () { draw.call(this); const h = heading(this); if (h && h !== shown[shown.length - 1]) shown.push(h); };
  try { const d = await open("L", { change: slowly }); for (let i = 0; i < 20; i++) { advance(100); await flush(); } d.done(); } finally { C.prototype._render = draw; }
  assert.deepEqual(shown, ["A visit, a package.", "A visit, a package, offline for more than 2 days."]);
});

test("back from a trip, a phone that bounces out for a few minutes does not take “While you were out” away", async () => {
  const c = await open("G");
  advance(5000);
  assert.match(when(c.el), /^Out \d.* – \d/);
  c.set("person.sam", "not_home"); advance(4 * 60 * 1000);
  assert.match(when(c.el), /^Out \d.* – \d/, "out for four minutes: the bin");
  assert.equal(heading(c.el), "2 visits, a package.");
  advance(2 * 60 * 1000);
  assert.match(when(c.el), /^Out since \d/, "nobody home for five minutes is a trip, whatever came before: what happens now is shown");
  c.set("person.sam", "home"); advance(2 * 60 * 1000);
  assert.match(when(c.el), /^Out \d.* – \d/, "and back: six minutes out take nothing away");
  assert.equal(heading(c.el), "2 visits, a package.");
  assert.match(marks(c.el), /class="ev/);
  c.set("person.sam", "not_home"); advance(16 * 60 * 1000);
  assert.match(when(c.el), /^Out since \d/, "a quarter of an hour: they have left again");
  c.done();
});

test("on a trip, a room that moves for the first time has its earlier days read: once, and that sensor alone", async () => {
  const asked = [], c = await open("E", { change: spy(asked) }), kit = "binary_sensor.kitchen_motion", of = () => asked.filter((m) => m.entity_ids.join() === kit);
  advance(5000);
  assert.equal(heading(c.el), "2 visits, a package.");
  assert.equal(of().length, 0, "nothing moved: nothing was asked");
  c.set(kit, "on"); await flush(); advance(1000);
  assert.equal(heading(c.el), "Motion inside, 2 visits, a package.", "the kitchen is still on the other days nobody is home");
  assert.equal(of().length, 1);
  assert.ok(c.made.now - Date.parse(of()[0].start_time) / 1000 > 8 * 86400 && of()[0].no_attributes === true);
  c.set(kit, "off"); advance(20 * 60 * 1000); c.set(kit, "on"); await flush(); advance(1000);
  assert.equal(heading(c.el), "Motion inside 2 times, 2 visits, a package.");
  assert.equal(of().length, 1);
  c.done();
});

// ---- Someone came in -----------------------------------------------------------------------------------------------

test("a door, then movement inside: “Someone is inside”, and by which door; once the house is still again it has a length", async () => {
  const c = await open("E"), back = "lock.back_door", kit = "binary_sensor.kitchen_motion", key = (k) => { c.el.shadowRoot.parts[".line"].on.keydown({ key: k, preventDefault() {} }); frame(); };
  advance(5000);
  c.set(back, "unlocked"); advance(20 * 1000); c.set(back, "locked"); advance(1000);
  assert.equal(heading(c.el), "2 visits, a package, back door unlocked.", "a door alone is a door");
  c.set(kit, "on"); await flush(); advance(1000);
  assert.equal(heading(c.el), "Someone is inside, since 2:50.");
  assert.equal(said(c), "Someone is inside, since 2:50.", "and read aloud");
  assert.equal(caption(c.el), "Back door", "what stands under the sentence is of it, not an older picture");
  assert.equal(when(c.el), "Out since 9:06 · 69°", "how the doors stand is under what was checked: here nobody calls the house secure");
  const things = () => [...marks(c.el).matchAll(/class="ev[^>]*>(?:<img[^>]*>)?(?:<i>(\d+)<\/i>)?/g)].reduce((n, m) => n + (+m[1] || 1), 0); // (marks that stand together show how many they are)
  assert.equal(things(), 4, "the two visits, the package, and one coming: the door and the movement are one thing");
  advance(3 * 60 * 1000); c.set(kit, "off"); advance(14 * 60 * 1000);
  assert.equal(heading(c.el), "Someone is inside, since 2:50.", "still for fourteen minutes");
  advance(2 * 60 * 1000);
  assert.equal(heading(c.el), "Someone came in, 2 visits, a package.");
  key("ArrowRight");
  assert.match(when(c.el), /^2:50 PM/); assert.deepEqual([heading(c.el), caption(c.el)], ["Someone came in for 3 min.", "Back door"], "how long, and by which door");
  assert.deepEqual(c.calls, []);
  c.done();
});

test("someone inside with the door left unlocked behind them: the door comes first, and says so", async () => {
  const c = await open("E"), back = "lock.back_door", kit = "binary_sensor.kitchen_motion";
  advance(5000);
  c.set(back, "unlocked"); advance(20 * 1000); c.set(kit, "on"); await flush(); advance(1000);
  assert.equal(heading(c.el), "Someone is inside, since 2:50.", "in the first minutes a door is someone walking through it");
  advance(6 * 60 * 1000);
  assert.equal(sentence(c.el), "The back door is unlocked, and someone is inside. For 6 min.");
  assert.equal(when(c.el), "Out since 9:06 · 69°");
  assert.equal(button(c.el), "Lock the back door");
  c.set(kit, "off"); advance(16 * 60 * 1000);
  assert.equal(sentence(c.el), "The back door is unlocked. For 22 min.", "the house is still again: an unlocked door in an empty house, as before");
  assert.deepEqual(c.calls, []);
  c.done();
});

// ---- The button answers at once, and the thermostat in Auto --------------------------------------------------------

const dead = (c) => /data-act="do"[^>]*disabled/.test(slot(c.el));
/** Tap the one button, and once more when it asks. */
const twice = (c, label) => { press(c.el, label); frame(); advance(700); tap(c.el, "do", "0"); frame(); };

test("the button says what it is doing, and all of it goes out at once: the lights are off while the lock still turns", async () => {
  const c = await open("B", { slow: (d) => (d === "lock" ? 6000 : 0) });
  advance(5000);
  twice(c, "Lock up, lights off");
  assert.equal(button(c.el), "Putting it right…", "at once, before anything has answered");
  assert.ok(dead(c), "and it cannot be pressed twice");
  await flush();
  assert.deepEqual(c.calls, [["lock", "lock", "lock.back_door"], ["light", "turn_off", ["light.garage"]]], "the lights do not wait for the lock");
  assert.equal(sentence(c.el), "The back door is still unlocked. For 1 h 20 min.");
  assert.equal(button(c.el), "Locking…", "what is left of it");
  tap(c.el, "do", "0"); await flush();
  assert.equal(c.calls.length, 2, "what is under way is not sent again");
  assert.doesNotMatch(slot(c.el), /Sent to the house/);
  advance(6000); await flush();
  assert.equal(heading(c.el), "All is well.");
  assert.equal(caption(c.el), "Back door locked and garage lights off, 10:50.");
  assert.ok(!dead(c));
  c.done();
});

test("a lock whose call never returns does not hold the card: its patience over, that is said and the button is back", async () => {
  const hang = { slow: (d) => (d === "lock" ? Infinity : 0) };
  const c = await open("B", hang);
  advance(5000);
  twice(c, "Lock up, lights off"); await flush();
  assert.deepEqual(c.calls.map((x) => x[1]), ["lock", "turn_off"], "the lights were switched all the same");
  advance(19000);
  assert.equal(button(c.el), "Locking…");
  advance(2000);
  assert.equal(caption(c.el), "Back door did not lock.");
  assert.equal(button(c.el), "Lock the back door");
  assert.ok(!dead(c), "to try once more");
  advance(1000); twice(c, "Lock the back door"); await flush();
  assert.equal(c.calls.length, 3);
  c.done();

  // It locks after all: the lock's own state says so, whatever became of the call.
  const d = await open("B", hang);
  advance(5000);
  tap(d.el, "word", "lock.back_door"); frame(); advance(1000);
  twice(d, "Lock"); await flush();
  assert.deepEqual(buttons(d.el), ["Locking…", "Snooze until 6 AM"]);
  advance(8000); d.set("lock.back_door", "locked"); advance(100);
  assert.equal(caption(d.el), "Back door locked, 10:50.");
  assert.equal(button(d.el), "Turn off the garage lights");
  assert.ok(!dead(d));
  d.done();

  // Leaving the view and coming back: nothing is left greyed out.
  const e = await open("B", hang);
  advance(5000);
  twice(e, "Lock up, lights off"); await flush();
  advance(1000); disconnect(e.el); advance(60 * 1000); connect(e.el); advance(1000);
  assert.equal(button(e.el), "Lock the back door");
  assert.ok(!dead(e));
  e.done();
});

test("water: one tap, “Shutting off…”, and what happened is said once", async () => {
  const c = await open("D", { slow: () => 3000 });
  advance(5000);
  press(c.el, "Shut off the water"); frame();
  assert.deepEqual(buttons(c.el), ["Shutting off…"]);
  await flush(); advance(3100); await flush(); advance(500);
  assert.deepEqual(c.calls, [["valve", "close_valve", "valve.main_water"]]);
  assert.equal(slot(c.el).split("Water shut off, 3:12.").length - 1, 1, slot(c.el));
  assert.match(slot(c.el), /The main water valve is closed\./);
  c.done();
});

test("what is under way holds up its own button only: the lights go off while the TV does not answer", async () => {
  const c = await open("A", { slow: (d) => (d === "media_player" ? Infinity : 0) });
  advance(5000);
  tap(c.el, "word", "media_player.living_room_tv"); frame(); advance(1000);
  press(c.el, "Turn off"); await flush();
  assert.deepEqual(buttons(c.el), ["Turning off…"]);
  tap(c.el, "word", "lit"); frame(); advance(1000);
  twice(c, "Turn all off"); await flush();
  assert.deepEqual(c.calls.map((x) => x[0]), ["media_player", "light", "light", "light"]);
  assert.equal(caption(c.el), "Lights off in 3 rooms, 7:40.");
  advance(1000); tap(c.el, "word", "media_player.living_room_tv"); frame();
  assert.deepEqual(buttons(c.el), ["Turning off…"], "still at it");
  advance(10000);
  assert.equal(caption(c.el), "Living room TV did not turn off.");
  assert.deepEqual(buttons(c.el), ["Turn off"]);
  assert.ok(!dead(c));
  c.done();
});

test("a lock that asks for its code still opens Home Assistant's own dialog, while the lights go off", async () => {
  const c = await open("B", { refuse: (d) => d === "lock", change: (m) => { m.hass.states["lock.back_door"].attributes.code_format = "^\\d{4}$"; } });
  advance(5000);
  twice(c, "Lock up, lights off"); await flush();
  assert.deepEqual(c.el.events.filter((e) => e.type === "hass-more-info").map((e) => e.detail.entityId), ["lock.back_door"]);
  assert.deepEqual(c.calls, [["light", "turn_off", ["light.garage"]]]);
  assert.equal(caption(c.el), "Back door asks for its code.");
  assert.equal(button(c.el), "Lock the back door");
  assert.ok(!dead(c));
  c.done();
  // Refused, and no code to ask for: that is said, and the button is there again.
  const d = await open("B", { refuse: (dm) => dm === "lock" });
  advance(5000);
  twice(d, "Lock up, lights off"); await flush();
  assert.equal(d.el.events.filter((e) => e.type === "hass-more-info").length, 0);
  assert.equal(caption(d.el), "Back door did not lock.");
  assert.ok(!dead(d));
  d.done();
});

test("a move of the household that never answers: “Starting…”, and after a while the button is back", async () => {
  const c = await open("B");
  advance(5000);
  c.set("lock.back_door", "locked"); c.set("light.garage", "off"); advance(1000);
  c.made.hass.callService = () => new Promise(() => {});
  twice(c, "Good night");
  assert.deepEqual(buttons(c.el), ["Starting…"]);
  assert.ok(dead(c));
  await flush(); advance(11000);
  assert.deepEqual(buttons(c.el), ["Starting…"]);
  advance(1500);
  assert.equal(caption(c.el), "Good night did not start.");
  assert.deepEqual(buttons(c.el), ["Good night"]);
  assert.ok(!dead(c));
  // The call hangs again, but the script's own state says it ran.
  advance(1000); twice(c, "Good night"); await flush();
  advance(2000); c.set("script.good_night", "off", { last_triggered: new Date(clock.now * 1000).toISOString() }); advance(100);
  assert.equal(caption(c.el), "Good night: started.");
  assert.ok(!dead(c));
  c.done();
});

test("a thermostat that takes the number and stays where it was: said, not slid back without a word", async () => {
  const c = await open("A");
  advance(5000);
  c.made.hass.callService = async (d, s, data) => { c.calls.push([d, s, data.entity_id]); }; // accepted, and nothing changes
  tap(c.el, "word", "climate.home"); frame(); advance(1000);
  tap(c.el, "more"); tap(c.el, "more"); frame();
  assert.match(slot(c.el), />72°</);
  advance(1000); await flush();
  assert.equal(c.calls.length, 1);
  advance(8000);
  assert.match(slot(c.el), />72°</, "on its way for all the card knows");
  assert.doesNotMatch(slot(c.el), /stayed/);
  advance(3500); // twelve seconds after the last tap
  assert.match(slot(c.el), />70°</);
  assert.equal(caption(c.el), "The thermostat stayed at 70°.");
  // One that never answers at all is told the same way, and the minus and plus go on working.
  c.made.hass.callService = () => new Promise(() => {});
  advance(10000); tap(c.el, "less"); frame();
  assert.match(slot(c.el), />69°</);
  advance(12500);
  assert.equal(caption(c.el), "The thermostat stayed at 70°.");
  c.done();
});

test("a number taken back while the first is still on its way is sent as well", async () => {
  const c = await open("A", { slow: () => 5000 }); // a thermostat that shows what it was told five seconds later
  advance(5000);
  tap(c.el, "word", "climate.home"); frame(); advance(1000);
  tap(c.el, "more"); frame(); advance(1000); await flush();
  assert.deepEqual(c.sent.map((x) => x[2].temperature), [71]);
  advance(2000); tap(c.el, "less"); frame();
  assert.match(slot(c.el), />70°</);
  advance(1000); await flush();
  assert.deepEqual(c.sent.map((x) => x[2].temperature), [71, 70], "it still reads 70°, but 71° is on its way to it");
  advance(6000); await flush(); advance(8000);
  assert.equal(c.made.hass.states["climate.home"].attributes.temperature, 70);
  assert.match(slot(c.el), />70°</);
  assert.doesNotMatch(slot(c.el), /stayed/, "it is where it was asked to be");
  c.done();
});

/** Moment A with its thermostat in Auto: heating to 70°, and cooling from 76°. */
const inAuto = (m) => {
  const two = (a) => ({ ...a, temperature: null, target_temp_low: a.temperature, target_temp_high: 76 });
  for (const r of m.ev["climate.home"]) { r[1] = "heat_cool"; r[2] = two(r[2]); }
  const s = m.hass.states["climate.home"];
  s.state = "heat_cool"; s.attributes = { ...two(s.attributes), supported_features: 386 };
};

test("a thermostat in Auto: “warming to 70°” gives the minus and plus, the line says which side, and both targets go together", async () => {
  const c = await open("A", { change: inAuto });
  advance(5000);
  assert.match(top(c.el), /data-k="climate\.home"[^>]*>68° → 70°</);
  tap(c.el, "word", "climate.home"); frame(); advance(1000);
  assert.equal(caption(c.el), "Thermostat 68° now, heat to 70°");
  tap(c.el, "more"); tap(c.el, "more"); frame();
  assert.match(slot(c.el), />72°</);
  assert.equal(caption(c.el), "Thermostat 68° now, heat to 72°", "the line follows the taps");
  advance(1000); await flush();
  assert.deepEqual(c.sent, [["climate", "set_temperature", { entity_id: "climate.home", target_temp_low: 72, target_temp_high: 76 }]]);
  assert.match(top(c.el), />68° → 72°</);
  c.done();
});

test("a thermostat in Auto and idle: the nearer side, and it stays on the side being moved while the number is on its way", async () => {
  const c = await open("A", { change: inAuto });
  advance(5000);
  c.set("climate.home", "heat_cool", { hvac_action: "idle", current_temperature: 71, target_temp_low: 68, target_temp_high: 75 }); advance(1000);
  tap(c.el, "word", "climate.home"); frame(); advance(1000);
  assert.equal(caption(c.el), "Thermostat 71° now, heat to 68°");
  tap(c.el, "less"); tap(c.el, "less"); tap(c.el, "less"); frame();
  advance(1000); await flush();
  assert.deepEqual(c.sent.at(-1)[2], { entity_id: "climate.home", target_temp_low: 65, target_temp_high: 75 });
  // 71° is now nearer to 75° than to 65°: a fourth tap in the same go must not land on the cooling side.
  assert.equal(caption(c.el), "Thermostat 71° now, heat to 65°");
  tap(c.el, "less"); frame(); advance(1000); await flush();
  assert.deepEqual(c.sent.at(-1)[2], { entity_id: "climate.home", target_temp_low: 64, target_temp_high: 75 });
  advance(13000);
  assert.equal(caption(c.el), "Thermostat 71° now, cool to 75°", "left alone, it says which side it would move now");
  // The cooling side does not go under the heating one.
  for (let i = 0; i < 14; i++) tap(c.el, "less");
  frame();
  assert.match(slot(c.el), />64°</);
  c.done();
});

test("home again: the right end of the trip's line is now, and nobody reads that nobody is home", async () => {
  const c = await open("G");
  advance(5000);
  const now = [heading(c.el), when(c.el)], width = 288;
  assert.match(now[1], /^Out \d.* – \d/);
  scrub(c.el, 30); assert.notEqual(c.el._scrub ?? c.el._pick, null); assert.match(when(c.el), / \| Back$/);
  for (const x of [width - 2, width + 40]) { // at the end, and past it
    scrub(c.el, 30); scrub(c.el, x);
    assert.deepEqual([c.el._scrub, c.el._pick, heading(c.el), when(c.el)], [null, null, ...now]);
  }
  c.done();
});

test("a moment that has gone by is told in the past, and a name stays as it is", () => {
  const said = (...parts) => text(inPast(parts));
  assert.equal(said("The ", { t: "back door", k: "x" }, " is still unlocked, and ", { t: "what is left" }, " are still on, and nobody’s home."), "The back door was still unlocked, and what is left were still on, and nobody was home.");
  assert.equal(said("All is well."), "All was well."); assert.equal(said("All seems well."), "All seemed well."); assert.equal(said("Nothing here answers."), "Nothing here answered.");
  assert.equal(said("Your bed is at ", { t: "88°" }, ", Sam’s at ", { t: "84°" }, "."), "Your bed was at 88°, Sam’s at 84°.");
  assert.equal(said("Nobody’s been home for more than 2 days."), "Nobody had been home for more than 2 days."); assert.equal(said("Everyone’s home."), "Everyone was home.");
  assert.equal(said("The garage may have lost power."), "The garage may have lost power.");
  assert.equal(said("The ", { t: "robot is 45 % done" }, "."), "The robot was 45 % done.");
  assert.equal(said("A package has been at the door since 6:10."), "A package had been at the door since 6:10.");
});
