// "Someone came in": while nobody is home, a door that opens, the person seen at it and the movement after it are one
// thing with a length, and no more than the sensors know: a door, then movement within ten minutes.
import test from "node:test";
import assert from "node:assert/strict";
import { lookBack } from "../src/data.js";
import { say, text } from "../src/say.js";
import { happened, label, movement, told, trip } from "../src/trip.js";
import { at, DAY, NOW, tiny } from "./helpers.mjs";

const H = 3600, ago = (h) => NOW - h * H, LONG = NOW - 12 * DAY, TZ = "America/Chicago", MIN = 1 / 60; // (hours)
/** An hour of the day (0 to 24) on the day `k` days ago, in hours ago. (Now is 11:30 PM.) */
const day = (k, hour) => 23.5 + k * 24 - hour;
const AREAS = { hall: "Hall", kit: "Kitchen", liv: "Living room" };
const REST = { lock: "locked", binary_sensor: "off", vacuum: "docked" };
/** On for a minute at each of these hours ago / every ten minutes between two of them / unlocked for a minute at each. */
const moved = (...hours) => hours.flatMap((h) => [[ago(h), "on"], [ago(h) + 60, "off"]]);
const busy = (from, to) => { const l = []; for (let h = from; h > to; h -= 10 * MIN) l.push(h); return moved(...l); };
const used = (...hours) => hours.flatMap((h) => [[ago(h), "unlocked"], [ago(h) + 60, "locked"]]);
/**
 * Sam, out since `left` hours ago (back: home again that many hours ago; sam: his rows instead), a front door with a
 * lock, and a motion sensor in each room. rows: { entity: [[t, state], ...] } after a quiet start. seen: what a camera
 * timeline lists. now: the same house looked at later. -> tiny(), with the trip, what happened in it and how it is told.
 */
function house({ left = 9, back, sam, rows = {}, things = {}, seen, now = NOW } = {}) {
  const all = { "person.sam": ["Sam"], "lock.front": ["Front door", "hall"], ...Object.fromEntries(Object.entries(AREAS).map(([a, n]) => [`binary_sensor.${a}`, [`${n} motion`, a, { device_class: "motion" }]])), ...things };
  const given = { "person.sam": sam || [[ago(left), "not_home"], ...(back !== undefined ? [[ago(back), "home"]] : [])], ...rows }, history = {}, th = {};
  for (const [e, [name, area, attrs]] of Object.entries(all)) {
    const l = [[LONG, e === "person.sam" ? "home" : REST[e.split(".")[0]]], ...(given[e] || []).slice().sort((a, b) => a[0] - b[0]).filter((r) => r[0] <= now)];
    history[e] = l; th[e] = [name, area || null, attrs || {}, l.at(-1)[1], l.at(-1)[0]];
  }
  if (seen) th["sensor.seen"] = ["Seen", null, { entries: seen }, "1"];
  const m = tiny({ areas: AREAS, things: th, history, now, options: seen ? { timeline: "sensor.seen" } : {} });
  if (seen) m.world.timeline = "sensor.seen";
  const tr = trip(m.world, now), mv = tr ? movement(m.world, tr) : null, events = tr ? happened(m.world, tr) : [], o = { h12: true, now };
  return { ...m, tr, notes: mv?.notes, events, o, kinds: events.map((e) => e.kind), said: told(events, true, TZ, o), under: (i, alone = events.length === 1) => label(events[i], alone, TZ, o) };
}
const FRONT = "lock.front", HALL = "binary_sensor.hall", KIT = "binary_sensor.kit", LIV = "binary_sensor.liv";
/** A cleaner: in by the front door six hours ago, about in the living room for two hours, and out by it again. */
const CLEANER = { [FRONT]: used(6, 4), [LIV]: busy(6 - MIN, 4) };

test("a cleaner, once: the door, the movement and the door again are one thing, and it has a length", () => {
  const m = house({ rows: CLEANER });
  assert.deepEqual(m.events.map((e) => [e.kind, e.t, e.end, e.place]), [["entry", ago(6), ago(4), "the front door"]]);
  assert.equal(m.said, "Someone came in for 2 h.");
  assert.deepEqual(m.under(0), ["5:30", "Front door"], "the headline has said how long");
  assert.deepEqual(m.under(0, false), ["5:30 · 2 h", "Front door"], "among other things: when, how long, and by which door");
  assert.equal(m.events[0].key, `entry:${ago(6)}`);
  // In and out again within the minute: no length worth a word.
  assert.equal(house({ rows: { [FRONT]: used(6), [HALL]: [[ago(6) + 10, "on"], [ago(6) + 40, "off"]] } }).said, "Someone came in.");
});

test("the person seen at the door just before is the one who came in: their picture and caption lead", () => {
  const cam = (h, c, more) => ({ t: ago(h), k: ["person"], n: "Front door", c, picture: `/local/${c.split(" ")[0].toLowerCase()}.jpg`, path: "/cameras", ...more });
  const m = house({ rows: CLEANER, seen: [cam(6 + MIN, "Cleaner with a bucket"), cam(4 - MIN, "Person walking to the street")] });
  assert.deepEqual(m.kinds, ["entry"], "seen on the way in and on the way out: still one coming");
  assert.deepEqual([m.events[0].words, m.events[0].pics, m.events[0].path, m.events[0].t], ["Cleaner with a bucket", ["/local/cleaner.jpg", "/local/person.jpg"], "/cameras", ago(6)]);
  assert.equal(m.said, "Someone came in for 2 h.", "the caption is for the picture: what is known is that someone came in");
  assert.deepEqual(m.under(0), ["5:30", "Cleaner with a bucket"]);
  // Seen six minutes before, or at the bell in the middle of it: somebody else, with a mark of their own.
  assert.deepEqual(house({ rows: CLEANER, seen: [cam(6 + 6 * MIN, "Neighbour passing")] }).kinds, ["seen", "entry"]);
  const bell = house({ rows: CLEANER, seen: [cam(6 + MIN, "Cleaner with a bucket"), cam(5, "Courier at the door", { k: ["ring", "person"] })] });
  assert.deepEqual(bell.kinds, ["entry", "ring"]);
  assert.equal(bell.said, "Someone came in, a visit.");
  // Seen in the middle of it by a camera in the kitchen: the one who is inside. By the one in the garden: somebody else.
  const inside = house({ rows: CLEANER, seen: [cam(5.5, "Person at the sink", { n: "Kitchen" }), cam(5, "Person with a mop", { n: "Kitchen camera" }), cam(4.5, "Gardener raking", { n: "Garden" })] });
  assert.deepEqual(inside.events.map((e) => [e.kind, e.words, e.pics.length]), [["entry", "Person at the sink", 2], ["seen", "Gardener raking", 1]]);
  assert.deepEqual(house({ rows: CLEANER, seen: [cam(5, "Courier looking in", { n: "Hall door" })] }).kinds, ["entry", "seen"], "a camera at a door may look out");
  // No door on the way out (it was not locked behind them), seen two minutes after the house fell still: the same one, leaving.
  const out = { [FRONT]: used(6), [LIV]: busy(6 - MIN, 4.1) }, gone = house({ rows: out, seen: [cam(4.1, "Person walking to the street")] }); // (the last movement: 4 h 9 min ago, for a minute)
  assert.deepEqual([gone.kinds, gone.events[0].words], [["entry"], "Person walking to the street"]);
  assert.deepEqual(house({ rows: out, seen: [cam(3.95, "Neighbour passing")] }).kinds, ["entry", "seen"], "ten minutes after: somebody else");
  // Rang, and then came in by the door: the same one.
  assert.deepEqual(house({ rows: CLEANER, seen: [cam(6 + MIN, "Cleaner ringing", { k: ["ring", "person"] })] }).kinds, ["entry"]);
  // The picture of the door itself, when no camera saw who it was.
  const shot = house({ rows: CLEANER, seen: [{ t: ago(6), k: ["unlock"], entity_id: FRONT, picture: "/local/door.jpg" }] });
  assert.deepEqual([shot.kinds, shot.events[0].pics], [["entry"], ["/local/door.jpg"]]);
  // A box that was left a minute before keeps its own mark.
  const parcel = house({ rows: { ...CLEANER, "binary_sensor.parcel": [[ago(6 + MIN) + 20, "on"]] }, things: { "binary_sensor.parcel": ["Parcel"] }, seen: [cam(6 + MIN, "Driver leaving a box")] });
  parcel.world.opts.package = { entity: "binary_sensor.parcel" };
  assert.deepEqual(happened(parcel.world, parcel.tr).map((e) => e.kind), ["package", "entry"]);
});

test("a sitter twice a day for six days: “Someone came in 11 times.”, eleven marks, and their rooms do not become a pet's", () => {
  // In by the front door, the hall, the kitchen, the hall again and out, in twenty minutes: on the evening they left, then mornings and evenings.
  const visits = [day(6, 18), ...[5, 4, 3, 2, 1].flatMap((k) => [day(k, 8), day(k, 18)])];
  const rows = { [FRONT]: used(...visits.flatMap((h) => [h, h - 21 * MIN])), [HALL]: moved(...visits.flatMap((h) => [h - MIN / 2, h - 20 * MIN])), [KIT]: moved(...visits.flatMap((h) => [h - 3 * MIN, h - 12 * MIN])) };
  const m = house({ left: day(6, 9), rows });
  assert.equal(m.events.length, 11);
  assert.ok(m.events.every((e) => e.kind === "entry" && Math.abs(e.end - e.t - 21 * 60) < 1));
  assert.equal(m.said, "Someone came in 11 times.");
  assert.deepEqual(m.notes, [], "movement that a door led to is nobody's habit");
  assert.deepEqual(m.under(10), ["Mon 6:00 PM · 21 min", "Front door"]);
  // With a cat in the kitchen all the while: the kitchen is the cat's, said once, and the comings are told by the hall.
  const cat = house({ left: day(6, 9), rows: { ...rows, [KIT]: moved(...visits.flatMap((h) => [h - 3 * MIN, h - 12 * MIN]), ...[5, 4, 3, 2, 1, 0].flatMap((k) => [day(k, 11), day(k, 14)])) } });
  assert.deepEqual(cat.notes, ["Movement in the kitchen is usual while nobody is home."]);
  assert.equal(cat.events.filter((e) => e.kind === "entry").length, 11);
  assert.ok(!cat.events.some((e) => e.kind === "motion" && /kitchen/.test(e.place)));
});

test("still going on: “Someone is inside, since 11:27.”, until the house has been still for a quarter of an hour", () => {
  const rows = { [FRONT]: used(3 * MIN), [HALL]: moved(2 * MIN) }, later = (min, more) => house({ rows: { ...rows, ...more }, now: NOW + min * 60 });
  const m = house({ rows });
  assert.deepEqual([m.kinds, m.events[0].going], [["entry"], true]);
  assert.equal(m.said, "Someone is inside, since 11:27.");
  assert.deepEqual(m.under(0), ["11:27", "Front door"]);
  assert.equal(later(13).said, "Someone is inside, since 11:27.", "still for 14 minutes: not yet");
  assert.equal(later(16).said, "Someone came in for 2 min.");
  assert.equal(later(16).events[0].going, false);
  // Movement again and again: one coming, as long as it lasts. With other things on the line it is still the sentence.
  const on = later(28, { [HALL]: moved(2 * MIN, -10 * MIN, -22 * MIN), [KIT]: moved(-26 * MIN) });
  assert.deepEqual([on.kinds, on.said], [["entry"], "Someone is inside, since 11:27."]);
  const more = house({ rows: { ...rows, [KIT]: moved(5) } });
  assert.deepEqual([more.kinds, more.said], [["motion", "entry"], "Someone is inside, since 11:27."]);
  assert.deepEqual(more.under(1), ["11:27", "Front door"], "no length yet");
  // A sensor that stays on while someone is in the room: inside for as long as it says so, and on another day it says which.
  const stays = { [FRONT]: used(3 * MIN), [LIV]: [[ago(2 * MIN), "on"]] };
  assert.equal(house({ rows: stays, now: NOW + 3 * H }).said, "Someone is inside, since Tue 11:27 PM.");
  const left = house({ rows: { ...stays, [LIV]: [[ago(2 * MIN), "on"], [NOW + 3 * H - 180, "off"]] }, now: NOW + 3 * H + 20 * 60 });
  assert.equal(left.said, "Someone came in for 3 h.");
  assert.deepEqual(left.under(0, false), ["Tue 11:27 PM · 3 h", "Front door"]);
});

test("a door with nothing moving after it stays a door, and a home without motion sensors is told as before", () => {
  assert.equal(house({ rows: { [FRONT]: used(6) } }).said, "Front door unlocked.");
  assert.equal(house({ rows: { [FRONT]: used(6), [KIT]: moved(6 - 11 * MIN) } }).said, "Motion inside, front door unlocked.", "eleven minutes later: nothing ties them");
  assert.equal(house({ rows: { [FRONT]: used(6), [KIT]: moved(6 - 9 * MIN) } }).said, "Someone came in for 10 min.");
  assert.equal(house({ rows: { [FRONT]: used(6), [KIT]: moved(6 + 5 * MIN) } }).said, "Motion inside, front door unlocked.", "movement before a door is nobody coming in by it");
  const bare = tiny({ things: { "person.sam": ["Sam", null, {}, "not_home", ago(9)], "lock.front": ["Front door", null, {}, "locked", ago(4) + 60] }, history: { "person.sam": [[LONG, "home"], [ago(9), "not_home"]], "lock.front": [[LONG, "locked"], ...used(6, 4)] } });
  assert.equal(told(happened(bare.world, trip(bare.world, NOW))), "Front door unlocked 2 times.");
  // What moved before the door is told as it was, and is not of the coming.
  const before = house({ rows: { ...CLEANER, [KIT]: moved(7) } });
  assert.deepEqual(before.events.map((e) => [e.kind, e.t]), [["motion", ago(7)], ["entry", ago(6)]]);
  assert.equal(before.said, "Someone came in, motion inside.");
  // A lock that tells a moment after the hall has seen them: the hall is of the coming.
  const late = house({ rows: { [FRONT]: used(6), [HALL]: moved(6 + MIN / 2), [KIT]: moved(6 - 2 * MIN) } });
  assert.deepEqual([late.kinds, late.said], [["entry"], "Someone came in for 3 min."]);
  // The cat's own door is nobody's way in.
  const flap = house({ things: { "binary_sensor.flap": ["Cat flap", "kit", { device_class: "opening" }] }, rows: { "binary_sensor.flap": [[ago(6), "on"], [ago(6) + 5, "off"]], [LIV]: moved(6 - 2 * MIN) } });
  assert.deepEqual([flap.kinds, flap.said], [["door", "motion"], "Motion inside, cat flap door opened."]);
  // The first minutes after leaving are the household's own: a door then is no coming.
  assert.equal(house({ left: 6 + 4 * MIN, rows: { [FRONT]: used(6), [HALL]: busy(6 - 2 * MIN, 5.5) } }).said, "Motion inside, front door unlocked.");
});

test("never the robot, and never a room where something moves on most days nobody is home", () => {
  const robot = { things: { "vacuum.r": ["Robot", "hall"] }, rows: { "vacuum.r": [[ago(6.5), "cleaning"], [ago(5), "docked"]], [FRONT]: used(6), [KIT]: busy(6 - MIN, 5.2) } };
  assert.equal(house(robot).said, "Front door unlocked.");
  // The wind at the back door and the cat in the kitchen: a door that opened, no more.
  const cat = [1, 2, 3, 4, 5, 6].flatMap((k) => [day(k, 11), day(k, 14)]), out = [[LONG, "home"]];
  for (let k = 6; k >= 1; k--) out.push([ago(day(k, 9)), "not_home"], [ago(day(k, 17)), "home"]);
  const m = house({ sam: [...out.slice(1), [ago(14.5), "not_home"]], things: { "binary_sensor.back": ["Back door", "kit", { device_class: "door" }] }, rows: { "binary_sensor.back": [[ago(6), "on"], [ago(5.9), "off"]], [KIT]: moved(...cat, 6 - 5 * MIN, 4) } });
  assert.deepEqual([m.kinds, m.said], [["door"], "Back door opened."]);
  assert.deepEqual(m.notes, ["Movement in the kitchen is usual while nobody is home."]);
  // In a room that is still on those days, the same door and the same movement are someone coming in.
  const still = house({ sam: [...out.slice(1), [ago(14.5), "not_home"]], things: { "binary_sensor.back": ["Back door", "kit", { device_class: "door" }] }, rows: { "binary_sensor.back": [[ago(6), "on"], [ago(5.9), "off"]], [KIT]: moved(...cat), [LIV]: moved(6 - 5 * MIN) } });
  assert.deepEqual([still.kinds, still.said, still.under(0)], [["entry"], "Someone came in for 6 min.", ["5:30", "Back door"]]);
});

test("the household's own coming home, with a phone that took its time, is not “someone came in”", () => {
  // In by the door a quarter of an hour before the phone says so, and about the house since.
  const own = house({ left: 9, back: 0.5, rows: { [FRONT]: used(0.5 + 12 * MIN), [HALL]: busy(0.5 + 12 * MIN, 0.2) } });
  assert.ok(own.tr && !own.tr.out);
  assert.ok(!own.kinds.includes("entry"), own.said);
  assert.equal(own.said, "Motion inside, front door unlocked.", "as it was told before");
  // The cleaner who was still there when they came back, or who had left: told.
  assert.equal(house({ left: 9, back: 0.5, rows: { [FRONT]: used(3), [LIV]: busy(3 - MIN, 0.2) } }).said, "Someone came in for 2 h 20 min.");
  assert.equal(house({ left: 9, back: 0.5, rows: CLEANER }).said, "Someone came in for 2 h.");
});

test("a door left unlocked behind them still comes first, and its sentence says who is there", () => {
  const m = house({ rows: { [FRONT]: [[ago(8 * MIN), "unlocked"]], [HALL]: moved(8 * MIN - MIN / 2) } });
  assert.deepEqual([m.kinds, m.events[0].going], [["entry"], true]);
  const s = say(m.world, NOW, { live: true, alone: true, inside: true });
  assert.deepEqual([s.tone, text(s.hero), s.loose[0].reason], ["note", "The front door is unlocked, and someone is inside.", "Unlocked for 8 min; someone is inside."]);
  assert.deepEqual(s.go.calls.map((c) => [c.how, c.entity]), [["lock", "lock.front"]], "the one button is still the door's");
  // Without anyone inside: as it was, on a screen that says “Away” already and on one that does not.
  assert.equal(text(say(m.world, NOW, { live: true, alone: true }).hero), "The front door is unlocked.");
  assert.equal(text(say(m.world, NOW, { live: true }).hero), "The front door is unlocked, and nobody’s home.");
});

test("few words: comings are counted like the rest, come right after a danger, and one that lasts is the sentence", () => {
  const e = (kind, more) => ({ kind, place: "the side door", words: "", how: "opened", t: ago(3), end: ago(1), ...more }), o = { h12: true, now: NOW };
  assert.equal(told([e("entry")], true, TZ, o), "Someone came in for 2 h.");
  assert.equal(told([e("entry"), e("package")], true, TZ, o), "Someone came in, a package.");
  assert.equal(told([e("entry"), e("entry"), e("door")], true, TZ, o), "Someone came in 2 times, side door opened.");
  assert.equal(told([e("danger", { cls: "moisture", place: "at the kitchen sink", over: true }), e("entry"), e("motion"), e("seen"), e("package")], true, TZ, o), "Water at the kitchen sink, someone came in, 3 more.");
  assert.equal(told([e("seen"), e("entry"), e("entry", { t: ago(0.2), end: ago(0.1), going: true })], true, TZ, o), "Someone is inside, since 11:18.");
  assert.equal(told([e("entry", { words: "Cleaner with a bucket" })], true, TZ, o), "Someone came in for 2 h.");
});

test("the demo's week away: the neighbour who came in to water the plants is one mark, with her picture", async () => {
  const m = await at("I", { options: { timeline: "sensor.camera_timeline" } }), before = happened(m.world, trip(m.world, m.now)).map((e) => e.kind);
  assert.ok(!before.includes("entry") && before.includes("door"), "of an ordinary day's reading: the back door, and no movement known of that Sunday yet");
  await lookBack(m.hass, m.world, m.now);
  const tr = trip(m.world, m.now), l = happened(m.world, tr), o = { h12: true, now: m.now }, e = l.find((x) => x.kind === "entry");
  assert.equal(l.filter((x) => ["entry", "door", "motion"].includes(x.kind)).length, 2, "her coming, and whatever it was in the garage");
  assert.deepEqual(label(e, false, TZ, o), ["Sun 3:15 PM · 20 min", "Neighbour with a watering can"]);
  assert.deepEqual([e.place, e.pics, e.path], ["the back door", ["/demo/neighbour.svg"], "/demo/?clip=5"]);
  assert.deepEqual(movement(m.world, tr).notes, []);
});
