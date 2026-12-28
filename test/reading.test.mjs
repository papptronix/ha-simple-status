// Reading the house again: without a connection the card stops at the last moment it heard from the house, and after
// a wake, a restart, a late sensor or a history that failed it reads before it speaks.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, button, buttons, card, clock, connect, disconnect, flush, frame, heading, sentence, saw, press, sleep, tap, top, when } from "./helpers-card.mjs";
import { act, makeHome, OPTIONS } from "../demo/home.js";

const HIST = "history/history_during_period", H = 3600 * 1000, MIN = 60 * 1000, B = "The back door is still unlocked, and the garage lights are still on. For 1 h 20 min and 40 min.";
const iso = (t) => new Date(t * 1000).toISOString();
/**
 * One of the made-up moments on a card. recorder(msg, go): how the home's history answers (go: as the made-up home
 * does, with what happened in the test since); it can be changed later (c.recorder). c.asked: every question put to it.
 */
async function open(key, { options = OPTIONS, change, recorder = (m, go) => go() } = {}) {
  localStorage.clear(); document.hidden = false;
  const made = makeHome(key), c = { made, asked: [], calls: [], recorder, log: {} };
  if (change) change(made);
  clock.now = made.now; clock.perf = 100000;
  c.el = card(options);
  const real = made.hass.callWS;
  // The recorder knows what the test did to the home, also while the screen slept.
  const wrote = async (m) => { const out = await real(m), from = Date.parse(m.start_time) / 1000, to = Date.parse(m.end_time) / 1000; for (const e of m.entity_ids) for (const [t, s] of c.log[e] || []) if (out[e] && t > from && t <= to) out[e].push({ s, lu: t }); return out; };
  made.hass.callWS = (m) => { if (m.type !== HIST) return real(m); c.asked.push({ at: clock.now, from: Date.parse(m.start_time) / 1000 }); return c.recorder(m, () => wrote(m)); };
  made.hass.callService = async (d, s, data) => { c.calls.push([d, s, data.entity_id]); c.hand({ ...made.hass, states: act(made.hass.states, d, s, data, clock.now) }); };
  c.hand = (h) => { made.hass = h; c.el.hass = h; frame(); };
  /** A thing changed state where no screen saw it: only the recorder knows. */
  c.happened = (e, state, t) => { (c.log[e] ||= []).push([t, state]); };
  /** A thing changes state (changed: when Home Assistant says it did; now, unless given). */
  c.set = (e, state, changed = clock.now) => { c.happened(e, state, changed); c.hand({ ...made.hass, states: { ...made.hass.states, [e]: { ...made.hass.states[e], state, last_changed: iso(changed), last_updated: iso(changed) } } }); };
  c.done = () => disconnect(c.el);
  c.hand(made.hass);
  await flush();
  return c;
}
/** How often the whole home was read: the questions that reach back ten days. */
const reads = (c) => c.asked.filter((a) => a.at - a.from > 9 * 86400).length;
const aloud = (c) => c.el.shadowRoot.parts[".aloud"].innerHTML;
const look = (c) => c.el.shadowRoot.parts["ha-card"].className.split(" ");
const faded = (c) => look(c).includes("then");
const list = (c) => { tap(c.el, "proof"); frame(); const t = top(c.el).replace(/<[^>]+>/g, " ").replace(/\s+/g, " "); tap(c.el, "proof"); frame(); return t; };
const words = (c) => top(c.el).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ");
const lost = () => Promise.reject({ code: 3, message: "Connection lost" });
const fail = () => Promise.reject(new Error("timeout"));
const LEAK = "binary_sensor.kitchen_sink_leak", LOCK = "lock.back_door";

// ---- Not connected -------------------------------------------------------------------------------------------------

test("not connected: the card stops at the last moment it heard from the house, in faded ink, and says so", async () => {
  const c = await open("B");
  advance(5000);
  assert.equal(sentence(c.el), B);
  assert.equal(button(c.el), "Lock up, lights off");
  c.hand({ ...c.made.hass, connected: false });
  advance(1000);
  assert.doesNotMatch(when(c.el), /Not connected/, "a blink of the connection flashes no warning");
  assert.deepEqual(buttons(c.el), [], "and nothing can be sent");
  assert.ok(faded(c));
  advance(2500);
  assert.equal(when(c.el), "Not connected · last heard 10:50 PM");
  assert.equal(aloud(c), "Not connected. Last heard from the house at 10:50 PM.");
  advance(H);
  assert.equal(sentence(c.el), B, "no minute is counted that was not heard");
  assert.equal(when(c.el), "Not connected · last heard 10:50 PM");
  advance(H); // past midnight
  assert.equal(sentence(c.el), B);
  assert.equal(when(c.el), "Not connected · last heard yesterday 10:50 PM");
  assert.equal(aloud(c), "Not connected. Last heard from the house yesterday at 10:50 PM.");
  assert.ok(faded(c));
  assert.doesNotMatch(top(c.el), /lost its connection/, "the paragraph is gone");
  assert.doesNotMatch(top(c.el), /data-act="word"/, "a word is no control while nothing can be sent");
  assert.deepEqual(buttons(c.el), []);
  tap(c.el, "do", "0"); await flush();
  assert.deepEqual(c.calls, []);
  c.done();
});

test("a calm home without a connection is not “All is well.” at full ink, and a quiet home counts its own clock as a sign of life", async () => {
  const c = await open("A");
  advance(20 * MIN); // nothing changes in this home for twenty minutes: it is connected all the same
  assert.equal(heading(c.el), "All is well.");
  assert.ok(!faded(c));
  c.hand({ ...c.made.hass, connected: false });
  advance(10 * MIN);
  assert.equal(heading(c.el), "All is well.");
  assert.ok(faded(c), "faded means not live");
  assert.equal(when(c.el), "Not connected · last heard 8:00 PM");
  assert.equal(aloud(c), "Not connected. Last heard from the house at 8:00 PM.");
  c.done();
});

test("a danger that was on when the connection dropped stays red", async () => {
  const c = await open("D");
  advance(5000);
  assert.equal(button(c.el), "Shut off the water");
  c.hand({ ...c.made.hass, connected: false });
  advance(20 * MIN);
  assert.equal(heading(c.el), "Water at the kitchen sink.");
  assert.ok(look(c).includes("alarm") && !faded(c), "red and loud, not faded");
  assert.equal(when(c.el), "Not connected · last heard 3:12 AM");
  assert.match(words(c), /40\sseconds ago\./, "as it stood when it was last heard: no minute of it is made up");
  assert.deepEqual(buttons(c.el), []);
  // Back: read again, and the button is there again.
  c.hand({ ...c.made.hass, connected: true });
  await flush(); advance(500);
  assert.equal(heading(c.el), "Water at the kitchen sink.");
  assert.equal(button(c.el), "Shut off the water");
  assert.equal(when(c.el), "Everyone home");
  c.done();
});

test("connected again: the house is read at once and once, and nothing new is said before", async () => {
  const c = await open("B");
  advance(5000);
  c.hand({ ...c.made.hass, connected: false });
  advance(30 * MIN);
  const n = reads(c);
  const waiting = []; c.recorder = (m, go) => new Promise((ok) => waiting.push(() => ok(go()))); // the recorder takes a moment
  // Connected: every state comes anew. The garage lights went off meanwhile.
  c.hand({ ...c.made.hass, connected: true, entities: { ...c.made.hass.entities }, areas: { ...c.made.hass.areas }, devices: {} });
  c.set("light.garage", "off", clock.now - 600);
  await flush(); advance(1000);
  assert.equal(reads(c), n + 1, "asked at once, not after ten seconds");
  assert.equal(sentence(c.el), B, "as it stood, until the house has been read");
  assert.ok(faded(c));
  assert.equal(when(c.el), "Reading the house");
  assert.deepEqual(buttons(c.el), []);
  c.recorder = (m, go) => go(); for (const go of waiting) go(); await flush(); advance(500);
  assert.equal(sentence(c.el), "The back door is still unlocked. For 1 h 50 min.");
  assert.ok(!faded(c));
  assert.equal(button(c.el), "Lock the back door");
  advance(MIN); await flush();
  assert.equal(reads(c), n + 1, "the registries handed anew with the connection are no reason to read twice");
  c.done();
});

// ---- A wake --------------------------------------------------------------------------------------------------------

/**
 * Moment A with the back door unlocked a moment ago; the phone sleeps for `hours`. Meanwhile the door was locked, and
 * unlocked again twenty minutes before it wakes. reported: the app says that the connection was lost, and that it is back.
 */
async function wake(hours, { reported, recorder = (m, go) => go() }) {
  const c = await open("A");
  advance(5000);
  c.set(LOCK, "unlocked"); advance(MIN);
  assert.equal(heading(c.el), "All is well.");
  assert.match(words(c), /The back door is unlocked/);
  const n = reads(c);
  document.hidden = true; c.recorder = lost; // the socket dies with the screen
  sleep(hours * H);
  document.hidden = false;
  c.el._vis(); advance(1);
  if (reported) { c.hand({ ...c.made.hass, connected: false }); advance(300); c.recorder = recorder; c.hand({ ...c.made.hass, connected: true }); } else c.recorder = recorder;
  c.happened(LOCK, "locked", c.made.now + 20 * 60);
  c.set(LOCK, "unlocked", clock.now - 20 * 60);
  return { c, n };
}

for (const [hours, reported, name] of [[3, true, "three hours"], [12.5, true, "a night, past the six-hourly reading"], [3, false, "three hours, and no lost connection is reported"]]) {
  test(`a wake after ${name}: no stale stretch is said, the house is read at once, and once`, async () => {
    const { c, n } = await wake(hours, { reported });
    advance(200);
    // Until the house has been read: as it stood, and nothing made of "unlocked since before the sleep".
    assert.equal(heading(c.el), "All is well.");
    assert.ok(faded(c));
    assert.equal(when(c.el), "Reading the house", "opening the app flashes no warning");
    assert.deepEqual(buttons(c.el), [], "no button built from what was so before the sleep");
    assert.doesNotMatch(aloud(c), /back door|Not connected/);
    await flush(); advance(500);
    assert.ok(!faded(c));
    assert.doesNotMatch(words(c), /back door is still|back door[^.]*\.For/, "unlocked for twenty minutes, not since before the sleep");
    assert.match(words(c), /The back door is unlocked/);
    assert.doesNotMatch(aloud(c), /back door/);
    advance(MIN); await flush();
    assert.equal(reads(c) - n, reported ? 2 : 1, "one reading that reached the house"); // (with a lost connection: one more that died with the socket)
    c.done();
  });
}

test("a wake with a recorder that does not answer: the card speaks from the present after a few seconds, and does not stay faded", async () => {
  const { c } = await wake(3, { reported: false, recorder: () => new Promise(() => {}) });
  advance(3500);
  assert.ok(faded(c));
  assert.equal(when(c.el), "Reading the house", "connected: no warning");
  assert.equal(heading(c.el), "All is well.");
  advance(5000);
  assert.ok(!faded(c), "not faded for good");
  assert.match(when(c.el), /^Everyone home/);
  // From the present: Home Assistant's own stamp says since when the door is unlocked, and that is all that is said of it.
  assert.doesNotMatch(words(c), /back door is still|back door[^.]*\.For/);
  assert.match(words(c), /The back door is unlocked/);
  assert.match(list(c), /The home’s history is still being read\./);
  c.done();
});

test("a wake in a home without a recorder: the present, and Home Assistant's own stamp for since when", async () => {
  const { c } = await wake(5, { reported: false, recorder: () => Promise.reject({ code: "unknown_command", message: "Unknown command." }) }); // into the night
  await flush(); advance(500);
  assert.ok(!faded(c));
  assert.match(sentence(c.el), /^The back door is unlocked\. For 20 min/, "not for five hours");
  assert.doesNotMatch(list(c), /history/, "a home that keeps none has nothing to wait for, and no row about it");
  c.done();
});

test("a wake in a calm home whose history cannot be had: “All seems well.” from the present", async () => {
  const c = await open("A");
  advance(5000);
  document.hidden = true; sleep(20 * MIN); document.hidden = false;
  c.recorder = fail;
  c.el._vis(); advance(1);
  await flush(); advance(500);
  assert.ok(!faded(c));
  assert.equal(heading(c.el), "All seems well.", "what the home was told before the sleep is not “is”");
  assert.match(list(c), /The home’s history could not be read\. Read it again/);
  c.recorder = (m, go) => go();
  advance(31000); await flush(); advance(500);
  assert.equal(heading(c.el), "All is well.");
  c.done();
});

test("a danger does not wait for the reading: fresh states that show one turn the screen red at once", async () => {
  const c = await open("A");
  advance(5000);
  c.hand({ ...c.made.hass, connected: false });
  advance(10 * MIN);
  c.recorder = () => new Promise(() => {});
  c.hand({ ...c.made.hass, connected: true });
  advance(500);
  assert.ok(faded(c));
  c.set("binary_sensor.hall_smoke", "on", clock.now - 180);
  assert.match(heading(c.el), /^Smoke in the hall/);
  assert.ok(look(c).includes("alarm") && !faded(c));
  c.done();
});

test("back on the page after minutes away from it: read again before anything is said; a short look elsewhere is not", async () => {
  const c = await open("B");
  advance(5000);
  const n = reads(c);
  disconnect(c.el); advance(MIN); connect(c.el); advance(1000); await flush();
  assert.equal(reads(c), n);
  assert.equal(sentence(c.el), "The back door is still unlocked, and the garage lights are still on. For 1 h 20 min and 41 min.");
  assert.ok(!faded(c));
  assert.equal(button(c.el), "Lock up, lights off");
  disconnect(c.el); advance(20 * MIN); // (no state is handed to a card that is not on the page)
  connect(c.el); frame();
  assert.ok(faded(c));
  assert.deepEqual(buttons(c.el), []);
  await flush(); advance(500);
  assert.equal(reads(c), n + 1);
  assert.equal(sentence(c.el), "The back door is still unlocked, and the garage lights are still on. For 1 h 40 min and 1 h.");
  assert.ok(!faded(c));
  c.done();
});

// ---- A restart, and a late sensor -------------------------------------------------------------------------------------

test("Home Assistant still starting: “All seems well.” with no proof, and the home is read again when it has started", async () => {
  const c = await open("A", { change: (m) => { m.hass.config = { ...m.hass.config, state: "STARTING" }; } });
  advance(5000);
  assert.equal(heading(c.el), "All seems well.");
  assert.doesNotMatch(top(c.el), /Locked|Closed|Dry|No smoke/);
  assert.match(list(c), /Home Assistant is still starting\./, "why it only seems is written where what was checked is");
  const n = reads(c);
  c.hand({ ...c.made.hass, config: { ...c.made.hass.config, state: "RUNNING" } });
  assert.equal(heading(c.el), "All is well.");
  assert.doesNotMatch(list(c), /still starting/);
  advance(9000); await flush();
  assert.equal(reads(c), n, "its integrations get ten seconds");
  advance(2000); await flush();
  assert.equal(reads(c), n + 1);
  // One that is shutting down is not starting: it still says what is so, until the connection goes.
  c.hand({ ...c.made.hass, config: { ...c.made.hass.config, state: "STOPPING" } });
  assert.equal(heading(c.el), "All is well.");
  advance(15000); await flush();
  assert.equal(reads(c), n + 1);
  c.done();
});

test("connected again to a Home Assistant that is starting: it gets its ten seconds, the card is not faded meanwhile, and reads again when it has started", async () => {
  const c = await open("B");
  advance(5000);
  c.hand({ ...c.made.hass, connected: false });
  advance(2 * MIN);
  const n = reads(c);
  c.hand({ ...c.made.hass, connected: true, config: { ...c.made.hass.config, state: "NOT_RUNNING" } });
  advance(1000);
  assert.ok(faded(c));
  assert.equal(reads(c), n, "what it holds while it starts may be from before: its ten seconds first");
  advance(8000);
  assert.ok(!faded(c), "not faded for as long as a start takes");
  assert.equal(sentence(c.el), "The back door is still unlocked, and the garage lights are still on. For 1 h 20 min and 42 min.");
  advance(2000); await flush();
  assert.equal(reads(c), n + 1, "ten seconds after the connection");
  advance(30000); await flush();
  assert.equal(reads(c), n + 1);
  c.hand({ ...c.made.hass, config: { ...c.made.hass.config, state: "RUNNING" } });
  advance(9000); await flush();
  assert.equal(reads(c), n + 1);
  advance(2000); await flush(); advance(500);
  assert.equal(reads(c), n + 2, "and once more, ten seconds after it has started: what its integrations brought");
  assert.equal(sentence(c.el), "The back door is still unlocked, and the garage lights are still on. For 1 h 25 min and 43 min.");
  c.done();
});

const without = (e) => (m) => { m.kept = m.hass.states[e]; delete m.hass.states[e]; };
const appear = (c, e, state) => c.hand({ ...c.made.hass, states: { ...c.made.hass.states, [e]: { ...c.made.kept, state, last_changed: iso(clock.now), last_updated: iso(clock.now) } } });

test("a leak sensor that Home Assistant has a state for only later, and it is wet: red at once", async () => {
  const c = await open("A", { change: without(LEAK) });
  advance(5000);
  assert.equal(heading(c.el), "All is well.");
  appear(c, LEAK, "on");
  await flush(); advance(500);
  assert.equal(heading(c.el), "Water at the kitchen sink.");
  assert.equal(button(c.el), "Shut off the water");
  c.done();
});

test("a lock that appears later is read ten seconds after the last newcomer; a thing the card does not read costs nothing", async () => {
  const c = await open("A", { change: without(LOCK) });
  advance(5000);
  const n = reads(c);
  assert.doesNotMatch(list(c), /back door/);
  appear(c, LOCK, "unlocked");
  advance(9000); await flush();
  assert.equal(reads(c), n);
  advance(2000); await flush(); advance(500);
  assert.equal(reads(c), n + 1);
  assert.match(words(c), /The back door is unlocked/);
  c.hand({ ...c.made.hass, states: { ...c.made.hass.states, "sensor.outside": { entity_id: "sensor.outside", state: "4", attributes: { friendly_name: "Outside", unit_of_measurement: "°C" }, last_changed: iso(clock.now), last_updated: iso(clock.now) } } });
  advance(15000); await flush();
  assert.equal(reads(c), n + 1);
  c.done();
});

// ---- A history that fails, is slow, or is not there ---------------------------------------------------------------------

test("a history that could not be read: “All seems well.”, asked again after 30 s, 2 min and 10 min", async () => {
  const c = await open("B", { recorder: fail });
  advance(1000);
  assert.equal(heading(c.el), "All seems well.", "not “All is well.”: what is unusual here could not be told");
  const shown = list(c);
  assert.match(shown, /The home’s history could not be read\. Read it again/);
  assert.doesNotMatch(shown, /0 of 7 days/);
  assert.equal(reads(c), 1);
  advance(28000); await flush(); assert.equal(reads(c), 1);
  advance(2000); await flush(); assert.equal(reads(c), 2, "after 30 s");
  advance(118000); await flush(); assert.equal(reads(c), 2);
  advance(3000); await flush(); assert.equal(reads(c), 3, "after 2 min more");
  c.recorder = (m, go) => go();
  advance(9 * MIN + 50000); await flush(); assert.equal(reads(c), 3);
  advance(12000); await flush(); advance(500);
  assert.equal(reads(c), 4, "after 10 min more");
  assert.equal(sentence(c.el), "The back door is still unlocked, and the garage lights are still on. For 1 h 35 min and 53 min.");
  assert.doesNotMatch(list(c), /could not be read/);
  advance(15 * MIN); await flush();
  assert.equal(reads(c), 4, "read: no more asking");
  c.done();
});

test("“Read it again” reads at once", async () => {
  const c = await open("B", { recorder: fail });
  advance(1000);
  tap(c.el, "proof"); frame();
  assert.match(top(c.el), /data-act="again"[^>]*>Read it again</);
  c.recorder = (m, go) => go();
  tap(c.el, "again"); await flush(); advance(500);
  assert.equal(reads(c), 2);
  assert.ok(sentence(c.el).startsWith(B)); assert.match(sentence(c.el), / Locked and off at this hour on 10 of the last 10 nights\.$/, "with what was checked open: also what makes it worth a word");
  c.done();
});

test("a home without a recorder is not stuck on “seems”: the plain rules, and no asking again", async () => {
  const c = await open("B", { recorder: () => Promise.reject({ code: "unknown_command", message: "Unknown command." }) });
  advance(1000);
  assert.equal(heading(c.el), "All is well.");
  const shown = list(c);
  assert.doesNotMatch(shown, /history|Read it again|0 of 7 days/, "and no row that would stand there for good");
  advance(15 * MIN); await flush();
  assert.equal(reads(c), 1);
  c.done();
});

test("a reading that threw is asked again, instead of “This home could not be read” until someone reloads", async () => {
  const c = await open("A", { recorder: () => { throw new Error("boom"); } });
  advance(1000);
  assert.doesNotMatch(top(c.el), /could not be read: boom/);
  assert.equal(heading(c.el), "All seems well.");
  c.recorder = (m, go) => go();
  advance(31000); await flush(); advance(500);
  assert.equal(heading(c.el), "All is well.");
  c.done();
});

test("a home that cannot be read at all is tried again too", async () => {
  let bad = true;
  const c = await open("A", { change: (m) => { const entities = m.hass.entities; Object.defineProperty(m.hass, "entities", { get: () => { if (bad) throw new Error("boom"); return entities; }, enumerable: true }); } });
  advance(1000);
  assert.match(top(c.el), /This home could not be read: boom/);
  bad = false;
  advance(31000); await flush(); advance(500);
  assert.equal(heading(c.el), "All is well.");
  c.done();
});

test("a recorder that takes its time: after eight seconds the card speaks from the present, and swaps when the history arrives", async () => {
  const waiting = [];
  const c = await open("B", { recorder: (m, go) => new Promise((ok) => waiting.push(() => ok(go()))) });
  advance(7000);
  assert.equal(when(c.el), "Reading the house");
  assert.equal(heading(c.el), "");
  advance(1500);
  assert.equal(heading(c.el), "All seems well.");
  assert.match(words(c), /The back door is unlocked/, "the present is said");
  assert.match(list(c), /The home’s history is still being read\./);
  assert.deepEqual(buttons(c.el), []);
  advance(20000);
  for (const go of waiting) go();
  await flush();
  assert.equal(sentence(c.el), "The back door is still unlocked, and the garage lights are still on. For 1 h 20 min and 40 min.");
  assert.equal(button(c.el), "Lock up, lights off");
  // The sentence that came with the history is a new screen: a tap meant for the old one does not count.
  advance(50); press(c.el, "Lock up, lights off"); frame();
  assert.equal(button(c.el), "Lock up, lights off", "too soon: not even asked");
  advance(400); press(c.el, "Lock up, lights off"); frame();
  assert.match(button(c.el), /^Tap again/);
  assert.equal(reads(c), 1);
  c.done();
});

test("a danger at a slow recorder is said from the present, with its button", async () => {
  const c = await open("D", { recorder: () => new Promise(() => {}) });
  advance(8500);
  assert.equal(heading(c.el), "Water at the kitchen sink.");
  assert.equal(button(c.el), "Shut off the water");
  c.done();
});

test("a reading that fails later keeps the home that was read, and a slow one is not started twice", async () => {
  const c = await open("B");
  advance(5000);
  c.recorder = fail;
  advance(6 * H + MIN); await flush(); advance(500);
  assert.equal(reads(c), 2, "the six-hourly reading, once");
  assert.match(sentence(c.el), /^The back door is still unlocked, .* Usually locked and off at this hour\.$/, "the habits it had are not thrown away");
  assert.ok(!faded(c));
  // Asked again after 30 s, and now the recorder needs 40 s: the clock that ticks meanwhile does not ask once more.
  c.recorder = (m, go) => new Promise((ok) => setTimeout(() => ok(go()), 40000));
  advance(31000); await flush();
  assert.equal(reads(c), 3);
  for (let i = 0; i < 12; i++) { advance(15000); await flush(); }
  assert.equal(reads(c), 3, "one reading, not two");
  assert.doesNotMatch(list(c), /history/, "and it is read");
  c.done();
});
