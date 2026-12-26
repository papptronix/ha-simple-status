// What the house knows and now shows: the night in the morning, the house as it is, the cold, and which half of the day.
import test from "node:test";
import assert from "node:assert/strict";
import { clock, local } from "../src/clock.js";
import { dayStart } from "../src/day.js";
import { lookBack } from "../src/data.js";
import { standing } from "../src/report.js";
import { say, text } from "../src/say.js";
import { label, trip } from "../src/trip.js";
import { marks } from "../src/visits.js";
import { at } from "./helpers.mjs";
const TZ = "America/Chicago", T = (iso) => Date.parse(iso) / 1000;

test("the line begins at 6 AM, and in the morning at 6 PM of the evening before", () => {
  const s = (iso) => { const l = local(dayStart(T(iso), TZ), TZ); return `${l.d} ${l.h}`; };
  assert.deepEqual(["2026-02-11T09:59:00Z", "2026-02-11T10:00:00Z", "2026-02-11T12:41:00Z", "2026-02-11T17:59:00Z", "2026-02-11T18:00:00Z", "2026-02-12T05:00:00Z", "2026-02-12T07:30:00Z"].map(s), ["10 6", "10 18", "10 18", "10 18", "11 6", "11 6", "11 6"]);
  assert.equal(s("2026-03-08T15:00:00Z"), "7 18", "the morning the clocks change");
});
test("somebody rang at 2:40 AM: at breakfast the line has it", async () => {
  const m = await at("P"), l = marks(m.world, dayStart(m.now, TZ), m.now);
  assert.deepEqual(l.map((e) => [e.kind, clock(e.t, TZ)]), [["ring", "2:40 AM"]]);
});
test("the heating failed: that is the sentence, amber, and not while the house gets warmer", async () => {
  const m = await at("S"), s = say(m.world, m.now, { live: true, alone: true });
  assert.deepEqual([s.tone, text(s.title), s.why, s.go], ["note", "It’s only 39° inside.", "Set to 62°, and under 50° for 14 h 20 min.", null]);
  assert.equal(say(m.world, m.now - 86400, {}).tone, "calm", "the day before it was not");
  const back = await at("S", { change: (x) => { x.ev["climate.home"].push([x.now - 1800, "heat", { hvac_action: "heating", current_temperature: 44, temperature: 68 }]); Object.assign(x.hass.states["climate.home"].attributes, { current_temperature: 44, temperature: 68 }); } });
  assert.equal(back.tell().tone, "calm", "getting warmer");
  const low = await at("S", { change: (x) => { for (const r of x.ev["climate.home"]) if (r[2]) r[2].temperature = 40; Object.assign(x.hass.states["climate.home"].attributes, { temperature: 40 }); } });
  assert.equal(low.tell().tone, "calm", "as cold as it is set to");
});
test("a week away: how warm it was is known for every day of it, and an hour of another day says which half", async () => {
  const m = await at("I"); await lookBack(m.hass, m.world, m.now);
  const tr = trip(m.world, m.now), days = [];
  for (let t = tr.from + 8 * 3600; t < m.now; t += 86400) days.push(!!standing(say(m.world, t, {}), m.world).heat);
  assert.deepEqual(days, [true, true, true, true, true, true]);
  const e = { kind: "seen", place: "Front door", words: "", pics: [], path: "" };
  assert.deepEqual([label({ ...e, t: T("2026-02-09T09:12:00Z") }, false, TZ, { h12: true, now: m.now })[0], label({ ...e, t: m.now - 3600 }, false, TZ, { h12: true, now: m.now })[0], label({ ...e, t: T("2026-02-09T09:12:00Z") }, false, TZ, { h12: false, now: m.now })[0]], ["Mon 3:12 AM", "3:05", "Mon 03:12"]);
});
