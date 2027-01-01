// Who came by, by the day a person would say it was: the day's line goes back over midnight, "today" does not.
import test from "node:test";
import assert from "node:assert/strict";
import { byDay, local, midnight } from "../src/clock.js";
import { dayStart } from "../src/day.js";
import { TZ } from "../demo/home.js";

const H = 3600, MID = midnight(Date.parse("2026-02-11T18:00:00Z") / 1000, TZ), at = (...h) => h.map((x) => ({ on: MID + x * H }));
const said = (now, ...h) => byDay(at(...h), MID + now * H, TZ).map((d) => [d.day, d.list.map((m) => (m.on - MID) / H)]);

test("in the morning what came the evening before, or in the night, was last night", () => {
  assert.deepEqual(said(9, -3.5, -1.75), [["last night", [-3.5, -1.75]]], "8:30 and 10:15 PM, read at 9 AM");
  assert.deepEqual(said(9, -3.5, 2.7, 8.5), [["today", [8.5]], ["last night", [-3.5, 2.7]]], "the latest first; 2:40 AM is the night");
  assert.deepEqual(said(11.9, 8.5, 10), [["today", [8.5, 10]]]);
});

test("after midnight the day before is over: yesterday, or last night where all of it was in the evening", () => {
  assert.deepEqual(said(2.2, -10.5, -3.5), [["yesterday", [-10.5, -3.5]]]);
  assert.deepEqual(said(2.2, -3.5), [["last night", [-3.5]]]);
  assert.deepEqual(said(2.2, -3.5, 0.5), [["tonight", [0.5]], ["last night", [-3.5]]]);
});

test("during the day, and until midnight, it is today", () => {
  assert.deepEqual(said(20, 6.5, 13, 19.9), [["today", [6.5, 13, 19.9]]]);
  assert.deepEqual(said(23.9, 6.5), [["today", [6.5]]]);
  assert.deepEqual(byDay([], MID + 9 * H, TZ), []);
});

test("nothing on the line is called today that is of another date, at any hour, also where the clocks change", () => {
  for (const day of ["2026-02-11", "2026-03-08", "2026-11-01"]) for (let h = 0; h < 24; h += 0.25) {
    const now = midnight(Date.parse(`${day}T18:00:00Z`) / 1000, TZ) + h * H + 1, list = []; for (let t = dayStart(now, TZ); t <= now; t += 1800) list.push({ on: t });
    const days = byDay(list, now, TZ), today = local(now, TZ).d; assert.equal(days.reduce((n, d) => n + d.list.length, 0), list.length, "each thing once");
    for (const d of days) for (const m of d.list) { const of = local(m.on, TZ).d === today; if (/today|tonight/.test(d.day)) assert.ok(of, `${day} ${h}: ${d.day}`); if (d.day === "yesterday") assert.ok(!of); }
  }
});
