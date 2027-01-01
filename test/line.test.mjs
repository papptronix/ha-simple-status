// The day line at home, driven in node: the dots of who came by and of what a time out told, the finger drawn to
// them, the picture and its line where the buttons are, and the way back to now.
import test from "node:test";
import assert from "node:assert/strict";
import { advance, buttons, caption, card, clock, disconnect, drag, flush, frame, heading, lift, sentence, saw, marks, pushed, scrub, slot, tap, top, when } from "./helpers-card.mjs";
import { makeHome, OPTIONS } from "../demo/home.js";

const H = 3600, HIST = "history/history_during_period";
/** One of the made-up moments on a card. asked: every question put to Home Assistant; signed: the pictures whose address was asked for. */
async function open(key, { options = OPTIONS, change } = {}) {
  localStorage.clear(); pushed.length = 0;
  const made = makeHome(key), asked = [];
  if (change) change(made);
  clock.now = made.now; clock.perf = 100000;
  const el = card(options), ws = made.hass.callWS;
  made.hass.callWS = (m) => { asked.push(m); return (made.ws || ws)(m); };
  made.hass.callService = async () => {};
  el.hass = made.hass; frame();
  await flush(); advance(1000); await flush();
  const of = (type) => asked.filter((m) => m.type === type);
  return { el, made, asked, of, signed: () => of("auth/sign_path").map((m) => m.path), done: () => disconnect(el) };
}
/** Where an hour of today stands on the line of the test page (288 px from 6 AM to 6 AM). */
const x = (hour) => (288 * (hour - 6)) / 24;
const dots = (el) => (marks(el).match(/class="(?:dot was came|ev face[^"]*)"/g) || []).length; // (who came by: a dot, and a face once the line is looked at)
/** The picture on the screen: its address, and what the camera saw where the sentence is not that itself, with its hour where the sentence tells several. */
const shot = (el) => { const m = slot(el).match(/<button class="shot" data-act="event"[^>]*><img src="([^"]*)"[^>]*><\/button>/), t = saw(el).match(/^(\d+:\d+ [AP]M)? ?(.*)$/); return m ? [m[1], t[1] || "", t[2]] : null; };
const hold = async (el, hour) => { scrub(el, x(hour)); await flush(); };

test("at home the line keeps who came by: quiet dots, the finger drawn to one, its picture and one line where the buttons are", async () => {
  const c = await open("M");
  assert.equal(heading(c.el), "All is well.");
  assert.deepEqual(buttons(c.el), []);
  assert.equal(dots(c.el), 4, "the courier and the gardener while they were out, the neighbour and someone at the side gate since");
  assert.doesNotMatch(marks(c.el), /class="ev|<img/, "no picture stands on the line");
  assert.deepEqual(c.signed(), [], "and none is asked for");
  await hold(c.el, 18.5); // 6:30 PM: the neighbour rang at 6:34
  assert.match(when(c.el), /^6:34 PM/);
  assert.equal(heading(c.el), "Someone rang.", "what stands there is the sentence");
  assert.deepEqual(shot(c.el), ["/demo/neighbour.svg?authSig=demo", "", "Neighbour with a watering can"], "when it was stands over the sentence, once");
  assert.match(top(c.el), /data-act="now"[^>]*>Back</);
  assert.equal(dots(c.el), 4); assert.equal((marks(c.el).match(/class="ev face[^>]*><img src="\/demo\/[a-z]+\.svg\?authSig=demo"[^>]*><\/div>/g) || []).length, 4, "each has its face now, and its own place");
  assert.deepEqual([...marks(c.el).matchAll(/class="ev face( sel held)?"[^>]*><img src="\/demo\/([a-z]+)/g)].map((m) => [m[2], !!m[1]]).filter((m) => m[1]), [["neighbour", true]], "the one that is shown is in front");
  assert.equal(c.signed().length, 4, "each picture is asked for once, the large one is the same");
  assert.match(c.signed().find((p) => /\/1834/.test(p)), /^\/media\/local\/bestnest\/2026-02-11\/1834\d\d\.front_door\.ring,person\.D-Porch\.0\.16\.m0\.jpg$/);
  // Its picture opens the recording, in Best Nest Camera.
  advance(500); tap(c.el, "event");
  assert.match(pushed.pop()[2], /^\/best-nest\?camera=front_door&day=2026-02-11&event=1834\d\d\.front_door\.ring%2Cperson\.D-Porch\.0\.16\.m0$/);
  // While they were out: the same marks the trip had, with the timeline's caption and the recording's picture.
  await hold(c.el, 14.25);
  assert.match(when(c.el), /^2:12 PM.*nobody home/);
  assert.deepEqual(shot(c.el), ["/demo/garden.svg?authSig=demo", "", ""]); assert.equal(heading(c.el), "Gardener raking by the fence.", "what the camera saw is the sentence, once");
  await hold(c.el, 10.4);
  assert.equal(shot(c.el), null, "someone in the street at 10:24 is nobody's visit");
  for (const h of [17.4, 17.9]) { await hold(c.el, h); assert.equal(shot(c.el), null, "nor are those who live here, coming home at 5:24 and 6:06 (nor in the garage at 6:19: see the four dots)"); }
  assert.equal(slot(c.el), "");
  // A finger on the dot is on its mark: the dot is 9 px wide on a line of 5 minutes to the pixel.
  await hold(c.el, 19.7);
  assert.match(when(c.el), /^8:06 PM/);
  assert.deepEqual([heading(c.el), shot(c.el)?.[2]], ["Person at the side gate.", ""]);
  await hold(c.el, 19.2); // between the neighbour's dot and the newest, which stands clear of the knob: 16 px before now
  assert.match(when(c.el), /^7:10 PM/);
  assert.equal(shot(c.el), null);
  c.done();
});

test("what was found on the line stays for a minute after the finger has left it, and then the card is back at now", async () => {
  const c = await open("M");
  await hold(c.el, 20.1);
  assert.ok(shot(c.el)); assert.equal(heading(c.el), "Person at the side gate.", "no caption was written: at which camera");
  advance(58000);
  assert.match(when(c.el), /^8:06 PM/, "time to look at it");
  advance(2500);
  assert.doesNotMatch(when(c.el), / \| Back$/);
  assert.equal(slot(c.el), "", "back at now, with nothing in the place for buttons");
  await hold(c.el, 16);
  assert.match(when(c.el), /^4:00 PM/);
  assert.equal(shot(c.el), null);
  advance(58000);
  assert.match(when(c.el), /^4:00 PM/, "a calm hour with no mark as well");
  // A new touch begins the minute anew.
  await hold(c.el, 15); advance(58000);
  assert.match(when(c.el), /^3:00 PM/);
  advance(2500);
  assert.doesNotMatch(when(c.el), / \| Back$/);
  // A phone in a pocket, whose timers stand still: taken out again, it shows now.
  await hold(c.el, 14.25); advance(5000);
  clock.now += 40; c.el._vis(); frame(); assert.match(when(c.el), /^2:12 PM/, "not a minute yet");
  clock.now += 40; c.el._vis(); frame(); assert.doesNotMatch(when(c.el), / \| Back$/);
  // "Back to now" needs no waiting.
  await hold(c.el, 12.7);
  assert.ok(shot(c.el)); assert.equal(heading(c.el), "Courier ringing the bell.", "it says itself that somebody rang");
  tap(c.el, "now"); advance(1);
  assert.doesNotMatch(when(c.el), / \| Back$/);
  c.done();
  // A past moment with a loose end: at 10:20 PM the back door had been unlocked for 50 minutes.
  const b = await open("B");
  scrub(b.el, x(22.33)); advance(58000);
  assert.match(when(b.el), /^10:20 PM/);
  assert.match(heading(b.el), /back door/);
  advance(2500);
  assert.doesNotMatch(when(b.el), / \| Back$/);
  b.done();
});

test("on a time out, a thing that was touched stays for a minute, also over a loose end, whose button is one touch away", async () => {
  const c = await open("H");
  advance(5000);
  assert.ok(c.el._events.length && c.el._said.tone !== "calm", "a loose end, and something that happened");
  scrub(c.el, c.el._spots[0].x); advance(58000);
  assert.notEqual(c.el._pick, null); assert.match(top(c.el), /data-act="now"[^>]*>Back</);
  tap(c.el, "now"); advance(1);
  assert.equal(c.el._pick, null); assert.match(slot(c.el), /data-act="do"/);
  scrub(c.el, c.el._spots[0].x); advance(60500);
  assert.equal(c.el._pick, null);
  c.done();
});

test("with the keys: a step along the line stops at a mark on its way", async () => {
  const c = await open("M"), key = (k) => { c.el.shadowRoot.parts[".line"].on.keydown({ key: k, preventDefault() {} }); frame(); };
  key("ArrowLeft"); await flush();
  assert.match(when(c.el), /^8:55 PM/, "a quarter of an hour back");
  for (let i = 0; i < 4; i++) key("ArrowLeft");
  await flush();
  assert.match(when(c.el), /^8:06 PM/);
  assert.deepEqual([heading(c.el), shot(c.el)?.[2]], ["Person at the side gate.", ""]);
  key("ArrowRight"); await flush();
  assert.match(when(c.el), /^8:21 PM/);
  assert.equal(shot(c.el), null);
  key("Escape"); advance(1);
  assert.doesNotMatch(when(c.el), / \| Back$/);
  c.done();
});

test("marks that would touch are one dot, and each of them can still be reached", async () => {
  // Three minutes after the neighbour rang, someone is on the drive.
  const c = await open("M", { change: (m) => { const n = m.ev.seen.find((r) => r.said.startsWith("Neighbour")), base = "183800.driveway.person.D-Drive.0.11.m0"; m.ev.seen.push({ ...n, t: n.t + 192, cam: "driveway", kinds: ["person"], base, said: "A child on a scooter", pic: "drive" }); } });
  assert.equal(dots(c.el), 4, "five marks, four dots");
  await hold(c.el, 18.5);
  assert.deepEqual([when(c.el).split(" · ")[0], heading(c.el)], ["6:34 – 6:38 PM", "2 visits."], "the sentence tells all that stands there");
  assert.deepEqual(shot(c.el)?.slice(1), ["6:34 PM", "Neighbour with a watering can"], "and the picture its own hour");
  await hold(c.el, 18.75);
  assert.equal(heading(c.el), "2 visits.");
  assert.deepEqual(shot(c.el)?.slice(1), ["6:38 PM", "A child on a scooter"]);
  c.done();
});

test("a picture that cannot be had leaves the line of words, and it still opens the recording", async () => {
  const c = await open("M", { change: (m) => { const ws = m.hass.callWS; m.ws = (q) => (q.type === "auth/sign_path" ? Promise.reject(new Error("no")) : ws(q)); } });
  await hold(c.el, 18.5);
  assert.equal(shot(c.el), null);
  assert.equal(heading(c.el), "Someone rang."); assert.equal(caption(c.el), "Neighbour with a watering can");
  assert.match(top(c.el), /<h1[^>]*><button data-act="event">Someone rang\.<\/button>/);
  advance(500); tap(c.el, "event");
  assert.match(pushed.pop()[2], /^\/best-nest\?camera=front_door/);
  c.done();
});

test("Best Nest's folder is listed with each reading and every ten minutes, and one that cannot be listed leaves the dots as they were", async () => {
  const c = await open("M"), listed = () => c.of("media_source/browse_media").length;
  assert.deepEqual([listed(), c.of("best_nest/captions").length, c.of(HIST).length], [1, 1, 3], "one reading: the recorder three times as before, one folder, the captions");
  // A visit that is recorded later shows without a reload.
  const n = c.made.ev.seen.find((r) => r.said.startsWith("Neighbour"));
  c.made.ev.seen.push({ ...n, t: c.made.now + 240, cam: "garden", kinds: ["person"], base: "211400.garden.person.D-Lawn.0.11.m0", said: "Someone by the fence", pic: "garden" });
  advance(10 * 60 * 1000 + 31000); await flush(); advance(1);
  assert.deepEqual([listed(), dots(c.el)], [2, 4], "it stands with the one of an hour ago, clear of the knob");
  await hold(c.el, 20.34);
  assert.deepEqual([heading(c.el), shot(c.el)?.[2]], ["2 visits.", "Someone by the fence"], "and is found there");
  advance(20000);
  c.made.ws = (q) => (q.type.startsWith("media_source/") || q.type.startsWith("best_nest/") ? Promise.reject(new Error("gone")) : makeHome("M").hass.callWS(q));
  advance(10 * 60 * 1000 + 31000); await flush(); advance(1);
  assert.deepEqual([listed(), dots(c.el)], [3, 4]);
  c.done();
});

test("when the house is read again the dots stay, also when the folder cannot be listed that time", async () => {
  const c = await open("M", { change: (m) => { m.first = m.hass.callWS; } }), h = c.el.hass;
  assert.equal(dots(c.el), 4);
  c.made.ws = (q) => (q.type.startsWith("media_source/") ? Promise.reject(new Error("gone")) : c.made.first(q));
  c.el.hass = { ...h, connected: false }; frame();
  c.el.hass = { ...h, connected: true }; frame(); // back: the house is read anew
  await flush(); advance(1000); await flush();
  assert.deepEqual([c.of(HIST).length, c.of("media_source/browse_media").length], [6, 2]);
  assert.equal(heading(c.el), "All is well.");
  assert.equal(dots(c.el), 4);
  await hold(c.el, 18.5);
  assert.equal(shot(c.el)?.[2], "Neighbour with a watering can");
  c.done();
});

test("back home, “Close” on “While you were out” loses nothing: what the trip told stays as dots on the thin stretch", async () => {
  const c = await open("G");
  assert.match(when(c.el), /^Out \d.* – \d/);
  assert.equal((marks(c.el).match(/class="ev/g) || []).length, 3, "the trip, in pictures");
  advance(500); tap(c.el, "seen"); frame();
  assert.doesNotMatch(when(c.el), /^Out /);
  assert.equal(heading(c.el), "All is well.");
  assert.equal(dots(c.el), 3);
  assert.equal((marks(c.el).match(/class="dot was"/g) || []).length, 0, "the package's dot is the trip's mark: not two of them");
  assert.doesNotMatch(marks(c.el), /class="ev/);
  await hold(c.el, 12.7);
  assert.match(when(c.el), /^12:41 PM.*nobody home/);
  assert.deepEqual(shot(c.el), ["/demo/driver.svg", "", ""]); assert.equal(heading(c.el), "Driver leaving a box.", "a caption that says itself what came");
  advance(500); tap(c.el, "event");
  assert.equal(pushed.pop()[2], "/demo/?clip=3");
  await hold(c.el, 14.2);
  assert.deepEqual(shot(c.el), ["/demo/garden.svg", "", ""]); assert.equal(heading(c.el), "Gardener raking by the fence.");
  c.done();
  // Not closed, and opened again two hours after coming home: the trip is no longer told, and the gardener is still found.
  const d = await open("G");
  advance(2 * H * 1000); await flush(); advance(1);
  assert.doesNotMatch(when(d.el), /^Out /);
  assert.equal(dots(d.el), 3);
  await hold(d.el, 14.2);
  assert.ok(shot(d.el)); assert.equal(heading(d.el), "Gardener raking by the fence.");
  d.done();
});

test("without a timeline: the cameras' own entities; a ring and a person outside are dots, each with its line and its camera to open", async () => {
  const iso = (t) => new Date(t * 1000).toISOString();
  const c = await open("A", { options: { ...OPTIONS, timeline: undefined }, change: (m) => {
    const noon = m.now - 7 * H - 40 * 60, add = (e, name, attrs, rows, device) => { // 12:00 on that Tuesday
      m.hass.states[e] = { entity_id: e, state: rows.length ? rows.at(-1)[1] : "idle", attributes: { friendly_name: name, ...attrs, ...(rows.at(-1)?.[2] || {}) }, last_changed: iso(m.now - 9 * 86400), last_updated: iso(m.now - 9 * 86400) };
      m.hass.entities[e] = { entity_id: e, area_id: null, device_id: device, labels: [], hidden: false, entity_category: null, platform: "demo" };
      m.ev[e] = rows;
    };
    add("event.porch_bell", "Porch doorbell", { device_class: "doorbell", event_types: ["ring"] }, [[noon - 86400, iso(noon - 86400), { event_type: "ring" }], [noon + 4.5 * H, iso(noon + 4.5 * H), { event_type: "ring" }]], "porch"); // 4:30 PM
    add("event.yard_seen", "Yard camera", { event_types: ["person", "motion"] }, [[noon - 86400, iso(noon - 86400), { event_type: "person" }], [noon + 7 * H, iso(noon + 7 * H), { event_type: "person" }]], "yard"); // 7:00 PM
    add("camera.yard", "Yard", {}, [], "yard");
  } });
  assert.equal(heading(c.el), "All is well.");
  assert.equal(dots(c.el), 2);
  await hold(c.el, 16.5);
  assert.deepEqual([heading(c.el), caption(c.el)], ["Someone rang.", "Porch"]);
  await hold(c.el, 18.35); // (40 minutes ago: its dot stands clear of the knob, where the finger finds it)
  assert.match(when(c.el), /^7:00 PM/);
  assert.equal(heading(c.el), "Person in the yard."); assert.equal(slot(c.el), "");
  assert.match(top(c.el), /<h1[^>]*><button data-act="open" data-k="camera.yard">/);
  tap(c.el, "open", "camera.yard");
  assert.equal(c.el.events.at(-1)?.detail?.entityId, "camera.yard");
  c.done();
});

test("back to now without aiming: a finger that comes back is drawn in, one that sets out is not held, and now can be seen meanwhile", async () => {
  // Moment A, 7:40 PM: now stands at 164 of 288 px; the lights dim at 9:30 (186).
  const c = await open("A"), here = () => (marks(c.el).match(/class="here"/g) || []).length, at = 164, shown = () => c.el._scrub;
  assert.equal(here(), 0, "at now the knob is there");
  drag(c.el, [[at, 0], [at + 5, 16]]); assert.notEqual(shown(), null, "a quarter of an hour on: read, not held back"); assert.equal(here(), 1);
  drag(c.el, [[at + 2.5, 100]], true); assert.notEqual(shown(), null, "nor on the way back, as long as it has not been away");
  drag(c.el, [[at + 60, 200], [at + 30, 300]], true); assert.notEqual(shown(), null);
  drag(c.el, [[at + 10, 400]], true); assert.equal(shown(), null, "ten pixels before it: now"); assert.equal(here(), 0); assert.equal(c.el._finger(288) !== null, true);
  drag(c.el, [[at + 13, 500]], true); assert.equal(shown(), null, "and it does not come and go at the edge");
  drag(c.el, [[at - 4, 600]], true); assert.equal(shown(), null); drag(c.el, [[at - 10, 700]], true); assert.notEqual(shown(), null, "on over it: the past, from close by"); drag(c.el, [[at - 9, 800]], true); assert.notEqual(shown(), null);
  drag(c.el, [[at - 60, 900], [at - 9, 1000]], true); assert.equal(shown(), null, "from the other side as well"); lift(c.el);
  assert.equal(shown(), null);
  // Let go at another moment: now can still be seen, and a tap on it is now.
  scrub(c.el, at + 60); assert.notEqual(shown(), null); assert.equal(here(), 1);
  scrub(c.el, at + 5); assert.equal(shown(), null);
  c.done();
});

test("while something that has happened is shown the day ends at now: all the way to the right is the way back", async () => {
  // Moment M, 9:10 PM: now stands at 182 of 288 px, and two things are set to come.
  const c = await open("M"), line = c.el.shadowRoot.querySelector(".line"), now = () => c.el._clock(), ahead = () => (marks(c.el).match(/class="dot"/g) || []).length, here = () => marks(c.el).match(/class="here" style="left:([\d.]+)%/)?.[1], beats = () => c.el.events.filter((e) => e.type === "haptic" && e.detail === "success").length;
  advance(5000); const all = ahead(); assert.ok(all >= 2);
  const gardener = c.el._dots[1], x0 = gardener.x;
  drag(c.el, [[182, 0], [x0 + 40, 300], [x0, 700]]); assert.equal(c.el._held, gardener.key);
  assert.equal(ahead(), all, "under the finger the line stays as it is"); assert.equal(c.el._dots.find((d) => d.key === gardener.key).x, x0); assert.ok(here() < 70);
  lift(c.el); assert.equal(c.el._dots.find((d) => d.key === gardener.key).x, x0, "it does not jump as the finger goes");
  for (let i = 0; i < 12; i++) advance(40);
  assert.equal(ahead(), 0, "nothing of what is to come"); assert.equal(here(), "100.00"); assert.equal(c.el._held, gardener.key, "what was found is still shown");
  const x1 = c.el._dots.find((d) => d.key === gardener.key).x; assert.ok(Math.abs(x1 / x0 - 86400 / (now() - c.el._dayStart(now()))) < 0.02, `${x0} -> ${x1}`);
  assert.match(c.el.shadowRoot.querySelector(".hours").innerHTML, /<span class="last" style="right:0">now<\/span>$/);
  // From there to the right: what happened since, and at the end, and past it, now.
  const b = beats(); drag(c.el, [[x1, clock.perf], [x1 + 60, clock.perf + 200]]); assert.equal(here(), "100.00", "nor does the line move as it is taken"); assert.notEqual(c.el._scrub, null);
  drag(c.el, [[288, clock.perf + 400]], true); assert.equal(c.el._scrub, null); assert.equal(beats(), b + 1, "two beats, once"); drag(c.el, [[330, clock.perf + 500]], true); assert.equal(c.el._scrub, null, "further right there is nothing else"); assert.equal(beats(), b + 1);
  lift(c.el); for (let i = 0; i < 12; i++) advance(40); assert.equal(ahead(), all, "at now the day is whole again");
  // A finger that sets out from now still finds what is to come, and stays there.
  const soon = c.el._next.soon.find((s) => s.t > now() + 240); drag(c.el, [[182, clock.perf], [182 + ((soon.t - now()) / 86400) * 288, clock.perf + 400]]); assert.equal(c.el._scrub, soon.t); lift(c.el); advance(400); assert.equal(c.el._scrub, soon.t); assert.equal(ahead(), all);
  // By the keys: the end of the line is now, and only from now it goes on.
  const key = (k) => { line.on.keydown({ key: k, preventDefault() {} }); frame(); advance(400); };
  key("Escape"); advance(400); key("Home"); assert.equal(here(), "100.00"); key("End"); assert.equal(c.el._scrub, null); key("End"); assert.ok(c.el._scrub > now());
  // And a day that was turned back comes forward to now.
  key("Escape"); advance(400); drag(c.el, [[60, clock.perf], [2, clock.perf + 300]]); advance(600); assert.equal(c.el._ago, 1); drag(c.el, [[150, clock.perf], [287, clock.perf + 300]], true); advance(600); assert.equal(c.el._ago, 0); assert.equal(c.el._scrub, null); lift(c.el);
  c.done();
});

test("what a word or a key opened is seen on the line: among others the line is stretched around it, and stays so until it is now", async () => {
  // Moment M, 9:10 PM, and somebody at the side gate again and again: one of them eight minutes after the dot that was there.
  const c = await open("M"), line = c.el.shadowRoot.querySelector(".line"), at = (k) => c.el._dots.find((d) => d.key === k), steps = (n = 20) => { for (let i = 0; i < n; i++) advance(40); };
  steps(); const [a, b, d, e] = c.el._marks, px = (m) => at(m.key)?.x, z = () => c.el._zoom;
  const open_ = (m) => { c.el._with = null; c.el._scrub = m.on; c.el._held = c.el._aim = m.key; c.el._letGo(); c.el._refresh(); advance(20); };
  // By itself on the line it is seen there: nothing moves.
  open_(b); steps(); assert.equal(z().on, false); assert.ok(Math.abs(px(b) - px(a)) > 16);
  c.el._toNow(); steps();
  // Right beside another: it stays where it stands, and the other moves away from it. (The line of a day so far is 288 px.)
  e.on = d.on + 480; e.t = e.on; const list = c.el._marks; c.el._dayMarks = () => list;
  open_(e); const x0 = ((e.on - c.el._dayStart(c.el._clock())) / (c.el._clock() - c.el._dayStart(c.el._clock()))) * 288; steps();
  assert.deepEqual([z().on, z().k], [true, 1]); assert.ok(Math.abs(px(e) - x0) < 6, `${px(e)}, it was at ${x0}`); assert.ok(px(e) - px(d) >= 28, `${px(e) - px(d)} px from the one before it`);
  assert.equal(at(e.key).dot, undefined, "each has a dot of its own"); assert.ok(z().b <= c.el._clock() + 1, "nothing of what is to come");
  // The one before it is on the stretch: only the ring goes there. One that is not: the line moves on, and is whole where it is by itself.
  const was = [z().a, z().b]; open_(d); steps(); assert.deepEqual([z().a, z().b], was); assert.equal(c.el._held, d.key);
  open_(a); steps(40); assert.deepEqual([z().on, z().k], [false, 0]); assert.ok(at(a.key));
  // A finger takes the line as it stands, and the end of the stretch is the way out: the whole line, and there it is now.
  open_(e); steps(40); const x1 = px(e); drag(c.el, [[x1, clock.perf]]); assert.equal(px(e), x1, "it does not move as it is taken");
  drag(c.el, [[x1 + 30, clock.perf + 100], [286, clock.perf + 300]], true); steps(); assert.equal(c.el._scrub, null); lift(c.el); steps(); assert.deepEqual([z().on, z().k], [false, 0]);
  // Also when it is off the line again before that stands whole.
  open_(e); steps(40); drag(c.el, [[px(e), clock.perf], [px(e) + 30, clock.perf + 30], [286, clock.perf + 60]]); assert.notEqual(c.el._scrub, null); lift(c.el); assert.equal(c.el._scrub, null); steps(); assert.deepEqual([z().on, z().k], [false, 0]);
  // And after its minute it is now, on the whole line.
  open_(e); steps(); assert.equal(z().on, true); advance(60000); steps(); assert.equal(c.el._scrub, null); assert.deepEqual([z().on, z().k], [false, 0]);
  // By the keys as well.
  const key = (k) => { line.on.keydown({ key: k, preventDefault() {} }); frame(); }; for (let i = 0; i < 12 && c.el._held !== e.key; i++) key("ArrowLeft"); assert.equal(c.el._held, e.key); steps(); assert.equal(z().on, true);
  c.done();
});
