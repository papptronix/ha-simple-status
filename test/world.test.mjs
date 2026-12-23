// The world under the words: what was on when, what can be told, and time as a wall clock shows it.
import test from "node:test";
import assert from "node:assert/strict";
import { DAY, NOW, tiny } from "./helpers.mjs";
import { clock, clockWord, dayBefore, hourOf, local, midnight, nextDay, partOfDay, secondOfDay, since, span, wall } from "../src/clock.js";
import { planned } from "../src/next.js";
import { text } from "../src/say.js";
import { daysLike, rare, uncommon, usualRun } from "../src/usual.js";
import { isOn } from "../src/world.js";

const H = 3600, TZ = "America/Chicago", at = (iso) => Date.parse(iso) / 1000;

test("on, as a person means it", () => {
  const on = (e, s, c) => isOn(e, s, c);
  // truth-MISSED-1: "locking" and "closing" are not locked or closed yet
  assert.deepEqual(["unlocked", "unlocking", "jammed", "open", "locked", "locking"].map((s) => on("lock.x", s)), [true, true, true, true, false, true]);
  assert.deepEqual(["open", "opening", "closing", "closed"].map((s) => on("cover.x", s)), [true, true, true, false]);
  assert.deepEqual(["cleaning", "returning", "docked", "idle", "paused", "error"].map((s) => on("vacuum.x", s)), [true, true, false, false, false, false]);
  assert.deepEqual(["playing", "paused", "idle", "on", "off"].map((s) => on("media_player.x", s, "speaker")), [true, false, false, false, false], "a speaker left paused is not playing");
  // N3: a TV on its home screen says "idle"; a receiver or box says so whether or not its screen is on
  assert.deepEqual(["playing", "paused", "idle", "on", "off", "standby"].map((s) => on("media_player.x", s, "tv")), [true, true, true, true, false, false], "a TV on its home screen is on");
  assert.deepEqual(["playing", "paused", "idle", "on", "off", "standby"].map((s) => on("media_player.x", s, "receiver")), [true, true, false, true, false, false]);
  assert.deepEqual(["home", "not_home", "Work"].map((s) => on("person.x", s)), [true, false, false]);
});

test("time on the wall: the days the clocks change have 23 and 25 hours", () => {
  const spring = at("2026-03-08T06:00:00Z"), fall = at("2026-11-01T05:00:00Z"); // local midnights of the two days in Chicago
  assert.equal(midnight(spring + 10 * H, TZ), spring);
  assert.equal(nextDay(spring, TZ) - spring, 23 * H);
  assert.equal(nextDay(fall, TZ) - fall, 25 * H);
  assert.equal(dayBefore(nextDay(fall, TZ), TZ), fall);
  assert.equal(clock(wall(spring, 21.5 * H, TZ), TZ), "9:30 PM");
  assert.equal(clock(wall(fall, 21.5 * H, TZ), TZ), "9:30 PM");
  assert.equal(clock(wall(spring, 25.5 * H, TZ), TZ), "1:30 AM", "past midnight belongs to the evening before");
  assert.equal(wall(spring - DAY, 9 * H, TZ), spring - DAY + 9 * H, "an ordinary day is left alone");
  const sched = [{ at: "21:30", say: "the lights dim" }, { at: "06:45", say: "morning" }];
  assert.deepEqual(planned(sched, {}, spring + 12 * H, TZ).map((x) => clock(x.t, TZ)), ["9:30 PM", "6:45 AM"]);
  assert.deepEqual(planned(sched, {}, fall - 3 * H, TZ).map((x) => clock(x.t, TZ)), ["9:30 PM", "6:45 AM"], "9 PM the evening before the 25-hour day");
  assert.deepEqual(planned(sched, {}, fall + 8 * H, TZ).map((x) => clock(x.t, TZ)), ["9:30 PM", "6:45 AM"], "7 AM on the 25-hour day itself");
});

test("words for time", () => {
  const t = at("2026-02-18T05:30:00Z"); // Tuesday 11:30 PM
  assert.deepEqual([local(t, TZ).weekday, hourOf(t, TZ), secondOfDay(t, TZ), partOfDay(t, TZ)], ["Tuesday", 23, 23.5 * H, "night"]);
  assert.deepEqual([clock(t, TZ), clock(t, TZ, { ampm: false }), clock(t, TZ, { h12: false }), clockWord(t + 0.5 * H, TZ), clockWord(t - 11.5 * H, TZ)], ["11:30 PM", "11:30", "23:30", "midnight", "noon"]);
  assert.deepEqual([40, 300, 4800, 3 * H, 5 * H + 58 * 60, 2 * DAY].map(span), ["40 sec", "5 min", "1 h 20 min", "3 h", "6 h", "2 days"]);
  assert.deepEqual([since(t - H, t, TZ), since(t - DAY, t, TZ), since(t - 3 * DAY, t, TZ), since(t - 8 * DAY, t, TZ)], ["10:30 PM", "yesterday 11:30 PM", "Saturday", "8 days ago"]);
});

test("a state that drops out briefly is taken as it was; a longer silence is not known", () => {
  const m = tiny({ things: { "lock.a": ["Front door", null, {}, "locked", NOW - 100] }, history: { "lock.a": [[NOW - 5 * DAY, "locked"], [NOW - 4 * H, "unavailable"], [NOW - 4 * H + 600, "locked"], [NOW - 3 * H, "unavailable"], [NOW - 100, "locked"]] } });
  const u = m.world.byKey.get("lock.a");
  assert.deepEqual(m.world.line(u).map(([t, v]) => [NOW - t, v]), [[5 * DAY, false], [3 * H, null], [100, false]]);
  assert.deepEqual(m.world.overlap(u, NOW - 4 * H, NOW), { known: H + 100, on: 0 });
  assert.equal(m.world.active(u, NOW - 2 * H).on, null);
  assert.equal(m.world.active(u, NOW - 6 * DAY).since, null, "before anything is known of it");
});

test("a room is lit while any of its lights is on, and unknown only while none answers", () => {
  const m = tiny({ areas: { den: "Den" }, things: { "light.a": ["Lamp", "den", {}, "off"], "light.b": ["Ceiling", "den", {}, "off"] },
    history: { "light.a": [[NOW - 5 * DAY, "off"], [NOW - 5 * H, "on"], [NOW - 3 * H, "off"]], "light.b": [[NOW - 5 * DAY, "off"], [NOW - 4 * H, "on"], [NOW - 2 * H, "unavailable"], [NOW - H, "off"]] } });
  const u = m.world.byKey.get("lights:den");
  assert.deepEqual(m.world.line(u).map(([t, v]) => [(NOW - t) / H, v]), [[120, false], [5, true], [2, false]]);
  assert.equal(u.name, "Den");
});

test("when a person was last seen in a room", () => {
  const m = tiny({ areas: { den: "Den" }, things: { "binary_sensor.m": ["Den motion", "den", { device_class: "motion" }, "off"], "light.a": ["Lamp", "den", {}, "off"] },
    history: { "binary_sensor.m": [[NOW - 2 * DAY, "off"], [NOW - 3 * H, "on"], [NOW - 3 * H + 60, "off"]] } });
  assert.equal(m.world.sinceSeen("den", NOW), 3 * H - 60);
  assert.equal(m.world.sinceSeen("den", NOW - 3 * H + 30), 0);
  assert.equal(m.world.sinceSeen("den", NOW - 4 * H), 2 * DAY - 4 * H, "never seen yet: for as long as is known");
  assert.equal(m.world.sinceSeen("attic", NOW), null, "a room without eyes");
});

test("what is usual for the hour, and how long a thing usually stays on", () => {
  const rows = [[NOW - 30 * DAY, "locked"]];
  for (let k = 9; k >= 1; k--) rows.push([NOW - k * DAY - 600, "unlocked"], [NOW - k * DAY - 300, "locked"]); // five minutes each evening
  const m = tiny({ things: { "lock.a": ["Front door", null, {}, "unlocked", NOW - 1200] }, history: { "lock.a": rows } }), u = m.world.byKey.get("lock.a");
  const d = daysLike(m.world, u, NOW);
  assert.deepEqual([d.days, d.on, d.marks.length], [10, 0, 10], "five minutes in the hour is not “on at this hour”");
  assert.equal(rare(d), true);
  assert.equal(usualRun(m.world, u), 300);
  assert.equal(m.tell().loose[0].why, "long", "20 minutes where five are usual (not yet 30 min: not “unusual for the hour”)");
  assert.equal(m.tell().why, "Unlocked for 20 min; usually unlocked for under 5 min.");
  assert.deepEqual([rare({ days: 6, on: 0 }), rare({ days: 10, on: 1 }), rare({ days: 10, on: 2 }), uncommon({ days: 10, on: 3 }), uncommon({ days: 10, on: 4 })], [false, true, false, true, false]);
});

test("the days after the clocks change: evening lights by the clock are still the evening", () => {
  const now = at("2026-03-10T00:20:00Z"); // Monday 7:20 PM, the day after the spring change
  const rows = [[now - 30 * DAY, "off"]];
  for (let day = midnight(now, TZ), k = 0; k < 14; k++, day = dayBefore(day, TZ)) rows.unshift([wall(day, 18.75 * H, TZ), "on"], [wall(day, 23 * H, TZ), "off"]); // 6:45 PM to 11 PM on the wall, every day
  rows.sort((a, b) => a[0] - b[0]);
  const things = { "person.sam": ["Sam", null, {}, "home"], "light.a": ["Living room", "living", {}, "on", wall(midnight(now, TZ), 18.75 * H, TZ)] };
  const m = tiny({ now, areas: { living: "Living room" }, things, history: { "light.a": rows.filter((r) => r[0] < now) } });
  const d = daysLike(m.world, m.world.byKey.get("lights:living"), now);
  assert.deepEqual([d.days, d.on], [10, 10]);
  assert.equal(text(m.tell().hero), "All is well.");
});
