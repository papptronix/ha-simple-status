// The day line keeps who came by, whoever was home, and what each time out told: where that is read from, who is
// left out as the household itself, and what it costs to read.
import test from "node:test";
import assert from "node:assert/strict";
import { local, midnight } from "../src/clock.js";
import { load, lookBack, recordings } from "../src/data.js";
import { dayStart } from "../src/day.js";
import { clean } from "../src/options.js";
import { happened, told, trip, trips } from "../src/trip.js";
import { caption, marks, recorded } from "../src/visits.js";
import { makeHome, OPTIONS } from "../demo/home.js";
import { DAY, NOW, tiny } from "./helpers.mjs";

const TZ = "America/Chicago", ago = (h) => NOW - Math.round(h * 3600), START = dayStart(NOW, TZ); // Tuesday 11:30 PM: the line began at 6 AM, 17.5 h ago
const DAY0 = midnight(NOW, TZ), NAME = "2026-02-17", two = (n) => String(n).padStart(2, "0");
/** A file as Best Nest Camera names it, for a recording that began h hours ago. */
const file = (h, cam, kinds, zones = "-", ext = "jpg") => { const l = local(ago(h), TZ); return `${two(l.h)}${two(l.mi)}${two(l.s)}.${cam}.${kinds}.${zones}.0.12.m0.${ext}`; };
const base = (...a) => file(...a).replace(/\.jpg$/, "");
const rec = (files, said = {}) => recorded(files, NAME, DAY0, TZ, Object.fromEntries(Object.entries(said).map(([k, v]) => [`${NAME}/${k}`, v])));

/**
 * A home of two. out: when nobody was home, as [from, to] in hours ago (no `to`: still out). rec: what Best Nest
 * recorded (then it is a Best Nest home); entries: what a timeline sensor lists; sightings: what the cameras' own entities told.
 */
function house({ out = [], things = {}, history = {}, areas = {}, options = {}, rec = null, entries = null, sightings = [], gaps = [] } = {}) {
  const hist = {}, th = { ...things };
  ["person.a", "person.b"].forEach((p, i) => {
    const rows = [[NOW - 5 * DAY, "home"]];
    for (const [from, to] of out) { rows.push([ago(from) + i, "not_home"]); if (to !== undefined) rows.push([ago(to) - i, "home"]); }
    hist[p] = rows; th[p] = [i ? "Ben" : "Ana", null, {}, rows.at(-1)[1], rows.at(-1)[0]];
  });
  Object.assign(hist, history);
  if (entries) th["sensor.seen"] = ["Seen", null, { entries }, "1"];
  const m = tiny({ things: th, history: hist, areas, options: { ...(entries ? { timeline: "sensor.seen" } : {}), ...options }, days: 5 });
  Object.assign(m.world, { timeline: entries ? "sensor.seen" : "", nest: !!rec, recorded: rec || [], sightings, gaps });
  return { ...m, marks: () => marks(m.world, START, NOW), list: () => marks(m.world, START, NOW).map((e) => [e.t, e.kind, e.place]) };
}
const lock = (name, rows) => [name, "hall", {}, "locked", rows.at(-1)?.[0]], used = (...hours) => [[ago(100), "locked"], ...hours.flatMap((h) => [[ago(h), "unlocked"], [ago(h) + 60, "locked"]])];

test("Best Nest's folder: a name says when, which camera, what was seen and where; its still and its moving picture are one recording", () => {
  const door = base(3, "front_door", "ring,person", "D-Front-Steps");
  const l = rec([file(2, "garage", "person", "Garage-Inside"), `${door}.jpg`, `${door}.webp`, `${door}.mp4`, file(1, "yard", "motion"), "notes.txt", "256199.yard.person.-.0.9.m0.jpg", null], { [door]: "Courier with a parcel · 24 sec" });
  assert.deepEqual(l.map((r) => [r.t, r.cam, r.kinds, r.zones]), [[ago(3), "front_door", ["ring", "person"], ["Front Steps"]], [ago(2), "garage", ["person"], ["Garage Inside"]], [ago(1), "yard", ["motion"], []]]);
  assert.deepEqual(l[0].pics, [`/media/local/bestnest/${NAME}/${door}.webp`, `/media/local/bestnest/${NAME}/${door}.jpg`]);
  assert.equal(l[0].path, `/best-nest?camera=front_door&day=${NAME}&event=${encodeURIComponent(door)}`);
  assert.deepEqual([l[0].words, l[1].words], ["Courier with a parcel", ""]);
});

test("a recording is a visit when a person was seen or the bell rang, not in the street and not indoors", () => {
  const empty = base(3, "porch", "person");
  const m = house({ areas: { garage: "Garage", kitchen: "Kitchen" }, rec: rec([
    file(10, "front_door", "person", "D-Front-Steps"),
    file(9, "driveway", "person", "Street"), file(8.8, "driveway", "person", "D-Side-Walk"), file(8.6, "lawn", "person", "Neighbors-Drive,Road"),
    file(8, "driveway", "person", "Sidewalk,D-Drive"), // up from the sidewalk onto the drive
    file(7, "garage", "person", "Garage-Inside"), file(6.5, "kitchen", "person"), file(6.3, "hall_inside", "person"),
    file(6, "back_yard", "motion,sound"),
    file(5, "doorbell", "ring"), file(4, "side", "person,sound"), `${empty}.jpg`,
  ], { [empty]: "No one visible" }) });
  assert.deepEqual(m.list(), [[ago(10), "seen", "Front door"], [ago(8), "seen", "Driveway"], [ago(5), "ring", "Doorbell"], [ago(4), "seen", "Side"]]);
});

test("while somebody is home the household itself is left out: a door of the house, coming and going; a ring always counts", () => {
  const things = {
    "lock.front": lock("Front door", used(10, 1.01)), "cover.garage": ["Garage door", "garage", { device_class: "garage" }, "closed", ago(7.9)],
    "binary_sensor.bedroom_door": ["Bedroom door", "bed", { device_class: "door" }, "off", ago(5.9)], "binary_sensor.den_window": ["Den window", "den", { device_class: "window" }, "off", ago(4.9)],
  };
  const history = {
    "lock.front": used(10, 1.01), "cover.garage": [[ago(100), "closed"], [ago(8), "open"], [ago(7.9), "closed"]],
    "binary_sensor.bedroom_door": [[ago(100), "off"], [ago(6), "on"], [ago(5.9), "off"]], "binary_sensor.den_window": [[ago(100), "off"], [ago(5), "on"], [ago(4.9), "off"]],
    "person.b": [[NOW - 5 * DAY, "home"], [ago(4), "not_home"], [ago(3), "home"]], // Ben goes out for an hour: Ana is home
  };
  const m = house({ areas: { hall: "Hall", garage: "Garage", bed: "Bedroom", den: "Den" }, things, history, rec: rec([
    file(10.01, "front_door", "person"),            // half a minute before the front door is unlocked: one of them, walking in
    file(9.5, "front_door", "person"),              // half an hour later: someone else
    file(7.97, "driveway", "person"),               // the garage door has just opened
    file(7, "driveway", "person,open"),             // recorded because a door opened
    file(6.01, "side", "person"),                   // a bedroom's door is no way out of the house
    file(5.01, "yard", "person"),                   // nor is a window
    file(3.98, "driveway", "person"), file(3.01, "driveway", "person"), // Ben leaving, and coming back
    file(2, "doorbell", "ring,person,unlock"),      // rung: whoever opens
    file(1, "front_door", "ring"),
  ]) });
  assert.deepEqual(m.list(), [[ago(9.5), "seen", "Front door"], [ago(6.01), "seen", "Side"], [ago(5.01), "seen", "Yard"], [ago(2), "ring", "Doorbell"], [ago(1), "ring", "Front door"]]);
});

test("who stood outside a while before a door opened, or before one of them left, is a visitor: what they brought is fetched a minute later", () => {
  const m = house({ areas: { hall: "Hall" }, things: { "lock.front": lock("Front door", used(6, 5.9)) }, history: { "lock.front": used(6, 5.9), "person.b": [[NOW - 5 * DAY, "home"], [ago(3), "not_home"], [ago(1), "home"]] }, rec: rec([
    file(6.02, "front_door", "person"),  // 72 s before the door is unlocked
    file(5.96, "front_yard", "person"),  // two minutes after it: one of them, come out
    file(3.04, "front_door", "person"),  // Ben's phone goes two and a half minutes later
    file(2.97, "driveway", "person"),    // and this is Ben
  ]) });
  assert.deepEqual(m.list(), [[ago(6.02), "seen", "Front door"], [ago(3.04), "seen", "Front door"]]);
});

test("one camera, again within ten minutes, is one visit: the caption that says something leads, and a ring makes it a ring", () => {
  const rang = base(4.9, "front_door", "ring,person");
  const [a, b, c] = house({ rec: rec([file(5, "front_door", "person"), `${rang}.jpg`, file(4.8, "front_door", "person"), file(4.85, "driveway", "person"), file(4.5, "front_door", "person")], { [rang]: "Courier with an envelope" }) }).marks();
  assert.deepEqual([a.t, a.end, a.kind, a.words, a.pics[0]], [ago(5), ago(4.8), "ring", "Courier with an envelope", `/media/local/bestnest/${NAME}/${rang}.jpg`]);
  assert.deepEqual([[b.t, b.place], [c.t, c.place, c.kind]], [[ago(4.85), "Driveway"], [ago(4.5), "Front door", "seen"]], "another camera is another mark, and so is the same one 18 minutes later");
});

test("an entry of the timeline and a recording of the same camera within two minutes are one mark: its caption, the recording's picture and page", () => {
  const front = base(5.01, "front_door", "person"), yard = base(6.1, "yard", "person");
  const entries = [
    { t: ago(5), k: ["person"], n: "Front door", c: "Gardener with a rake", s: "front_door", look: "abc" },
    { t: ago(4), k: ["person"], n: "Drive", c: "No one visible", s: "driveway", look: null },
    { t: ago(6), k: ["person"], n: "Yard", c: "A cat", s: "yard", d: NAME, b: yard, look: null }, // named by its recording: the same one, whatever the minutes
  ];
  const m = house({ out: [[8, 2]], entries, rec: rec([`${yard}.jpg`, `${front}.jpg`, file(4.005, "driveway", "person"), file(3, "side", "person"), file(7.99, "driveway", "person"), file(2.05, "driveway", "person"), file(1.5, "front_door", "person")]) });
  const l = m.marks();
  assert.deepEqual(l.map((e) => [e.t, e.kind, e.words]), [[ago(6), "seen", "A cat"], [ago(5), "seen", "Gardener with a rake"], [ago(3), "seen", ""], [ago(1.5), "seen", ""]], "the household leaving and coming back, and what the camera itself called nobody, are no marks");
  assert.deepEqual([l[1].pics[0], l[1].path], [`/media/local/bestnest/${NAME}/${front}.jpg`, `/best-nest?camera=front_door&day=${NAME}&event=${encodeURIComponent(front)}`]);
  assert.equal(l.filter((e) => e.t === ago(6)).length, 1);
  // An entry that names neither its recording nor its camera's own id is the camera it is called after.
  const side = base(3, "side", "person"), loose = house({ out: [[8, 2]], entries: [{ t: ago(3) - 30, k: ["person"], n: "Side", c: "A courier" }], rec: rec([`${side}.jpg`]) }).marks();
  assert.deepEqual(loose.map((e) => [e.t, e.words, e.pics[0]]), [[ago(3) - 30, "A courier", `/media/local/bestnest/${NAME}/${side}.jpg`]]);
  // While they are out the trip is told from the entries, as it always was.
  const away = house({ out: [[8]], entries, rec: rec([`${front}.jpg`, file(3, "side", "person")]) });
  assert.equal(told(happened(away.world, trip(away.world, NOW))), "2 visits.");
});

test("another timeline sensor, and no Best Nest: its entries at any hour of the day, each once", () => {
  const person = (h, more) => ({ t: ago(h), k: ["person"], n: "Front door", c: null, ...more });
  const m = house({ out: [[8, 2]], entries: [person(10, { picture: "/local/a.jpg", path: "/cams" }), { ...person(9, { n: "Bell" }), k: ["ring"] }, person(8.5, { c: "Nobody there" }), { ...person(8.4), k: ["motion"] }, person(40), person(5, { c: "A neighbour" }), person(1, { n: "Yard" })] });
  assert.deepEqual(m.list(), [[ago(10), "seen", "Front door"], [ago(9), "ring", "Bell"], [ago(5), "seen", "Front door"], [ago(1), "seen", "Yard"]]);
  assert.deepEqual([m.marks()[0].pics, m.marks()[0].path], [["/local/a.jpg"], "/cams"]);
});

test("neither: the cameras' and doorbells' own entities; a ring, a person at a camera outside, and never the household", () => {
  const seen = (h, place, kind = "seen") => ({ t: ago(h), kind, place, words: "", pics: [], path: "", e: `event.${place.toLowerCase()}` });
  const m = house({ out: [[8, 2]], areas: { hall: "Hall", kitchen: "Kitchen" }, things: { "lock.front": lock("Front door", used(10)) }, history: { "lock.front": used(10) },
    sightings: [seen(12, "Yard"), seen(11.9, "Yard"), seen(11, "Kitchen"), seen(10.01, "Drive"), seen(10, "Front", "ring"), seen(5, "Yard"), seen(1.99, "Drive"), seen(1, "Yard")] });
  const l = m.marks();
  assert.deepEqual(l.map((e) => [e.t, e.kind, e.place]), [[ago(12), "seen", "Yard"], [ago(10), "ring", "Front"], [ago(5), "seen", "Yard"], [ago(1), "seen", "Yard"]]);
  assert.equal(l[0].end, ago(11.9), "seen again within ten minutes: the same visit");
  assert.deepEqual(caption(l[0], TZ, { h12: true }), ["11:30 AM", "Person in the yard"]);
  assert.deepEqual(caption(l[1], TZ, { h12: true }), ["1:30 PM", "Someone rang"]);
  assert.deepEqual(caption({ ...l[0], words: "a courier with a parcel" }, TZ, { h12: false }), ["11:30", "A courier with a parcel"]);
});

test("every time out within the line's 24 hours is a trip of its own, and what happened in each stays on the line", () => {
  const things = {
    "lock.side": lock("Side door", used(20, 16.5, 11)), "binary_sensor.sink": ["Sink leak sensor", "kit", { device_class: "moisture" }, "off", ago(5.8)],
    "binary_sensor.parcel": ["Parcel", null, {}, "on", ago(4)],
  };
  const history = { "lock.side": used(20, 16.5, 11), "binary_sensor.sink": [[ago(100), "off"], [ago(6), "on"], [ago(5.8), "off"]], "binary_sensor.parcel": [[ago(100), "off"], [ago(4), "on"]] };
  const m = house({ out: [[30, 16], [12, 10], [8, 2]], areas: { hall: "Hall", kit: "Kitchen" }, things, history, options: { package: { entity: "binary_sensor.parcel", where: "at the door", path: "/parcel" } }, gaps: [{ from: ago(7.5), to: ago(7) }] });
  assert.equal(trip(m.world, NOW), null, "two hours after coming home nothing is told any more");
  assert.deepEqual(trips(m.world, START, NOW).map((t) => [Math.round((NOW - t.from) / 360) / 10, Math.round((NOW - t.to) / 360) / 10, t.out]), [[30, 16, false], [12, 10, false], [8, 2, false]]);
  // Monday's unlocking at 3:30 AM is before the line; the one at 7 AM is on it.
  assert.deepEqual(m.list(), [[ago(16.5), "door", "the side door"], [ago(11), "door", "the side door"], [ago(7.5), "offline", ""], [ago(6), "danger", "at the kitchen sink"], [ago(4), "package", "at the door"]]);
  assert.deepEqual(m.marks().map((e) => caption(e, TZ, { h12: true }).join(" · ")), ["7:00 AM · Side door unlocked", "12:30 PM · Side door unlocked", "4:00 PM · The house was offline for 30 min", "5:30 PM · Water at the kitchen sink, now dry", "7:30 PM · A package came"]);
  // Still out: that stretch is the last of them. Out for three minutes is the bin.
  assert.deepEqual(trips(house({ out: [[12, 10], [0.5]] }).world, START, NOW).map((t) => t.out), [false, true]);
  assert.deepEqual(trips(house({ out: [[12, 10], [0.05]] }).world, START, NOW).map((t) => t.out), [false]);
  assert.deepEqual(trips(house({ out: [[40, 30]] }).world, START, NOW), [], "yesterday's is not on today's line");
});

// ---- reading it -----------------------------------------------------------------------------------------------------

/** Home Assistant with Best Nest Camera: a folder of names for each day, and what it wrote about them. asked: every question. */
function nest(folders, said) {
  const asked = [], iso = new Date((NOW - 30 * DAY) * 1000).toISOString();
  const st = (e, state, attributes = {}) => ({ entity_id: e, state, attributes, last_changed: iso, last_updated: iso });
  const states = { "person.a": st("person.a", "home", { friendly_name: "Ana" }), "sensor.cams": st("sensor.cams", "0", { entries: [] }) };
  const hass = { states, entities: { "sensor.cams": { platform: "best_nest" } }, devices: {}, areas: {}, config: { time_zone: TZ }, callWS: async (m) => {
    asked.push(m);
    if (m.type === "history/history_during_period") return Object.fromEntries(m.entity_ids.map((e) => [e, [{ s: states[e].state, lu: NOW - 30 * DAY }]]));
    if (m.type === "best_nest/captions") { if (!said) throw Object.assign(new Error("Unknown command."), { code: "unknown_command" }); return { captions: said }; }
    if (m.type === "media_source/browse_media") { const l = folders[m.media_content_id.split("/").pop()]; if (!l) throw new Error("Media directory does not exist."); return { children: l.map((title) => ({ title })) }; }
    throw new Error(`unknown command ${m.type}`);
  } };
  return { hass, asked, types: () => asked.map((m) => m.type.split("/")[0]).sort().join() };
}
const opts = { ...clean({}), h24: false };

test("a Best Nest home: the day's folder and the captions are asked for, two folders once the line runs over midnight, and no picture's address", async () => {
  const door = base(3, "front_door", "person"), r = nest({ [NAME]: [`${door}.jpg`, file(2, "yard", "ring")] }, { [`${NAME}/${door}`]: "A courier" });
  const { world } = await load(r.hass, opts, NOW), n = r.asked.length;
  assert.equal(world.nest, true);
  assert.equal(await recordings(r.hass, world, NOW), true);
  assert.deepEqual(r.asked.slice(n).map((m) => m.media_content_id || m.type).sort(), ["best_nest/captions", `media-source://media_source/local/bestnest/${NAME}`]);
  assert.deepEqual(marks(world, START, NOW).map((e) => [e.t, e.kind, e.words]), [[ago(3), "seen", "A courier"], [ago(2), "ring", ""]]);
  // At 1:30 AM the line still began at 6 AM yesterday: yesterday's folder and today's.
  const late = NOW + 2 * 3600, two = nest({ [NAME]: [`${door}.jpg`], "2026-02-18": ["003000.yard.person.-.0.9.m0.jpg"] }, {}), had = await load(two.hass, opts, late), k = two.asked.length;
  await recordings(two.hass, had.world, late);
  assert.deepEqual(two.asked.slice(k).map((m) => m.type).sort(), ["best_nest/captions", "media_source/browse_media", "media_source/browse_media"]);
  assert.deepEqual(had.world.recorded.map((x) => [x.t, x.cam]), [[ago(3), "front_door"], [NOW + 3600, "yard"]]);
  // A home without it asks nothing.
  const plain = nest({}, {}); delete plain.hass.entities["sensor.cams"];
  const p = await load(plain.hass, opts, NOW), q = plain.asked.length;
  assert.deepEqual([p.world.nest, await recordings(plain.hass, p.world, NOW), plain.asked.length - q], [false, false, 0]);
});

test("a folder that cannot be listed leaves the line as it was, and an older Best Nest without captions is read without them", async () => {
  const door = base(3, "front_door", "person"), r = nest({ [NAME]: [`${door}.jpg`] }, null), { world } = await load(r.hass, opts, NOW);
  assert.equal(await recordings(r.hass, world, NOW), true);
  assert.deepEqual(marks(world, START, NOW).map((e) => [e.t, e.words]), [[ago(3), ""]], "no captions: the picture and the hour");
  r.hass.callWS = async () => { throw new Error("gone"); };
  assert.equal(await recordings(r.hass, world, NOW), false);
  assert.equal(marks(world, START, NOW).length, 1, "what was known stays");
  const none = nest({}, {}), n = await load(none.hass, opts, NOW);
  assert.equal(await recordings(none.hass, n.world, NOW), false, "no folder for today yet: nobody was recorded");
  assert.deepEqual(marks(n.world, START, NOW), []);
});

test("what a reload costs: at home after a day out no more questions to the recorder, one when a room moved while it was empty, and two folders at most", async () => {
  const count = async (key, change) => {
    const made = makeHome(key), o = { ...clean(OPTIONS), h24: false }, asked = {};
    if (change) change(made);
    const ws = made.hass.callWS; made.hass.callWS = (m) => { asked[m.type] = (asked[m.type] || 0) + 1; return ws(m); };
    const r = await load(made.hass, o, made.now); await lookBack(made.hass, r.world, made.now); await recordings(made.hass, r.world, made.now);
    return { asked, world: r.world, now: made.now };
  };
  // Before the line kept the day's trips: A, B, D and K asked the recorder 3 times, G (just back) 4 times.
  for (const [key, n] of [["A", 3], ["B", 3], ["D", 3], ["K", 3], ["G", 4]]) assert.deepEqual((await count(key)).asked, { "history/history_during_period": n }, key);
  const m = await count("M");
  assert.deepEqual(m.asked, { "history/history_during_period": 3, "best_nest/captions": 1, "media_source/browse_media": 1 });
  // The kitchen moved at 11 while everybody was at work: that room's earlier days are read, to tell a pet from news. One question.
  const moved = await count("A", (h) => { const t = midnight(h.now, "America/Chicago") + 11 * 3600; h.ev["binary_sensor.kitchen_motion"].push([t, "on"], [t + 60, "off"]); h.ev["binary_sensor.kitchen_motion"].sort((a, b) => a[0] - b[0]); });
  assert.deepEqual(moved.asked, { "history/history_during_period": 4 });
  assert.deepEqual(marks(moved.world, dayStart(moved.now, "America/Chicago"), moved.now).map((e) => e.kind), ["motion"]);
});

test("the hours Home Assistant was off during an earlier time out today are found, and asked about only when it started since", async () => {
  // A home of trip.test's kind: out from 9 h to 3 h ago, Home Assistant off from 7 h to 5 h ago.
  const iso = (t) => new Date(t * 1000).toISOString(), things = { "lock.a": "locked", "lock.b": "locked", "binary_sensor.door": "off", "light.x": "off", "person.a": "home", "sensor.power": "4" };
  const attrs = { "binary_sensor.door": { device_class: "door" }, "sensor.power": { unit_of_measurement: "W" } };
  const make = (down, up) => {
    const states = Object.fromEntries(Object.entries(things).map(([e, s]) => [e, { entity_id: e, state: s, attributes: { friendly_name: e, ...attrs[e] }, last_changed: iso(up ? ago(up) : ago(200)), last_updated: iso(up ? ago(up) : ago(200)) }]));
    states["sensor.power"].last_updated = iso(NOW - 5);
    const rows = Object.fromEntries(Object.entries(things).map(([e, s]) => [e, [{ s, lu: ago(200) }, ...(up ? [{ s: "unavailable", lu: ago(up) - 20 }, { s, lu: ago(up) }] : [])]]));
    rows["person.a"] = [{ s: "home", lu: ago(200) }, { s: "not_home", lu: ago(9) }, ...(up ? [{ s: "not_home", lu: ago(up) }] : []), { s: "home", lu: ago(3) }];
    rows["sensor.power"] = []; for (let t = ago(239); t < NOW; t += 300) if (!up || t < ago(down) || t > ago(up)) rows["sensor.power"].push({ s: "4", lu: t });
    const asked = [];
    return { asked, hass: { states, entities: {}, devices: {}, areas: {}, config: { time_zone: TZ }, callWS: async (m) => {
      asked.push(m); const a = Date.parse(m.start_time) / 1000, b = Date.parse(m.end_time) / 1000;
      return Object.fromEntries(m.entity_ids.map((e) => { const l = rows[e] || [], first = m.include_start_time_state === false ? null : l.filter((r) => r.lu <= a).pop(); return [e, [...(first ? [{ ...first, lu: a }] : []), ...l.filter((r) => r.lu > a && r.lu <= b)]]; }));
    } } };
  };
  const off = make(7, 5), a = await load(off.hass, opts, NOW);
  assert.equal(trip(a.world, NOW), null);
  assert.equal(await lookBack(off.hass, a.world, NOW), true);
  const l = marks(a.world, START, NOW);
  assert.deepEqual(l.map((e) => e.kind), ["offline"]);
  assert.match(caption(l[0], TZ, { h12: true }).join(" · "), /^4:\d\d PM · The house was offline for 2 h( 5 min)?$/);
  // It has run since before they left (something in it has not been written anew since): nothing to look for.
  const on = make(), b = await load(on.hass, opts, NOW), n = on.asked.length;
  assert.equal(await lookBack(on.hass, b.world, NOW), false);
  assert.equal(on.asked.length, n);
});

const BOX = "binary_sensor.parcel", OPT = { package: { entity: BOX, where: "at the door", camera: "camera.porch", path: "/cams?camera=porch" } };
/** Somebody home all day; the parcel sensor says there is one from h hours ago (until `till`), and what each was. */
const parcel = ({ h = 2, till = null, said = [], files = [], opened = [], words = {}, options = OPT } = {}) => {
  const rows = [[ago(100), "off"], [ago(h), "on"], ...(till !== null ? [[ago(till), "off"]] : [])], l = used(...opened);
  const m = house({ areas: { hall: "Hall" }, things: { [BOX]: ["Parcel", null, {}, rows.at(-1)[1], rows.at(-1)[0]], "lock.front": lock("Front door", l) }, history: { [BOX]: rows, "lock.front": l }, options, rec: rec(files, words) });
  m.world.parcels = said.map(([t, what]) => ({ t: ago(t), what }));
  return m;
};
const pic = (...a) => `/media/local/bestnest/${NAME}/${file(...a)}`, brief = (m) => m.marks().map((e) => [e.t, e.kind, e.words]);

test("a package that came while somebody was home: whoever was at the door's camera just before it brought it, also when the household opens a door right after", () => {
  const m = parcel({ h: 2, said: [[2, "two boxes by the door"]], opened: [1.99], files: [file(2.03, "porch", "person"), file(2.02, "street_side", "person", "Street"), file(2, "garden", "person")] });
  const [a, ...rest] = m.marks();
  assert.deepEqual(rest, []);
  assert.deepEqual([a.t, a.end, a.box, a.kind, a.words, a.place], [ago(2.03), ago(2), ago(2), "package", "two boxes by the door", "Porch"]);
  assert.deepEqual(a.pics, [pic(2.03, "porch", "person"), "camera.porch"], "the delivery, and the porch as it is now");
  assert.equal(a.path, `/best-nest?camera=porch&day=${NAME}&event=${encodeURIComponent(base(2.03, "porch", "person"))}`);
  // Taken in: the mark stays, with the delivery's picture and not the empty porch.
  assert.deepEqual(parcel({ h: 2, till: 1, said: [[2, "two boxes by the door"]], opened: [1.99], files: [file(2.03, "porch", "person")] }).marks().map((e) => [e.kind, e.words, e.pics]), [["package", "two boxes by the door", [pic(2.03, "porch", "person")]]]);
  // What the camera wrote says more than what was found.
  assert.equal(parcel({ h: 2, said: [[2, "a box"]], opened: [1.99], files: [file(2.03, "porch", "person")], words: { [base(2.03, "porch", "person")]: "Courier with two boxes" } }).marks()[0].words, "Courier with two boxes");
});

test("nobody was seen bringing it: the package has a mark of its own, and nobody else is made its courier", () => {
  // One of the household, come out by the front door a minute before; and somebody in the garden, where no package was put.
  const m = parcel({ h: 2, said: [[2, "a box"]], opened: [2.04], files: [file(2.03, "porch", "person"), file(2.1, "garden", "person")] });
  assert.deepEqual(m.marks().map((e) => [e.t, e.kind, e.words, e.pics]), [[ago(2.1), "seen", "", [pic(2.1, "garden", "person")]], [ago(2), "package", "a box", ["camera.porch"]]]);
  // Another sensor says only that there is one; and with no camera named in its page, whoever was seen last before it.
  const plain = { package: { entity: BOX, where: "at the door", path: "/x" } };
  assert.deepEqual(parcel({ h: 2, options: plain }).marks().map((e) => [e.t, e.kind, e.words, e.place, e.pics, e.path]), [[ago(2), "package", "", "at the door", [], "/x"]]);
  assert.deepEqual(brief(parcel({ h: 2, options: plain, opened: [1.99], files: [file(2.05, "drive", "person"), file(2.02, "steps", "person")] })), [[ago(2.05), "seen", ""], [ago(2.02), "package", ""]]);
});

test("one more beside a package that lies there: told where somebody brought it, not where the household moves a box", () => {
  const seen = file(2.03, "porch", "person"), first = [6, "a box"];
  assert.deepEqual(brief(parcel({ h: 6, said: [first, [2, "a tube"]], opened: [1.99], files: [seen] })), [[ago(6), "package", "a box"], [ago(2.03), "package", "a tube"]]);
  assert.deepEqual(brief(parcel({ h: 6, said: [first, [2, "the same box, moved"]], opened: [2.05], files: [seen] })), [[ago(6), "package", "a box"]], "the front door had opened before: they are taking it in");
  assert.deepEqual(brief(parcel({ h: 6, said: [first, [2, "a tube"]] })), [[ago(6), "package", "a box"], [ago(2), "package", "a tube"]], "found by a look, and nobody was about");
});

test("a visit that is on the line already becomes the package it brought, once; and a day that was turned back to has them too", () => {
  const m = parcel({ h: 2, said: [[2, "a box"]], files: [file(2.03, "porch", "ring,person"), file(1.5, "porch", "person")] });
  assert.deepEqual(brief(m), [[ago(2.03), "package", "a box"], [ago(1.5), "seen", ""]]);
  assert.deepEqual(marks(m.world, START - DAY, START - 60), [], "not on the day before");
  const old = parcel({ h: 30, till: 26, said: [[30, "a box"]] });
  assert.deepEqual(marks(old.world, START - DAY, START - 60).map((e) => [e.t, e.kind, e.pics]), [[ago(30), "package", []]]);
  assert.deepEqual(brief(old), []);
});
