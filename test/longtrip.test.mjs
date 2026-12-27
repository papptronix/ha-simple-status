// A long time out, looked back at: Home Assistant keeps ten days, so the first days of a trip soon have less than a
// week before them. That is no first week of a home, and what the home does every evening is not left on.
import assert from "node:assert/strict";
import { test } from "node:test";
import { daily, DAY, NOW, tiny } from "./helpers.mjs";
import { daysLike } from "../src/usual.js";

const H = 3600, person = { "person.sam": ["Sam", null, {}, "not_home"] }, areas = { den: "Den", hall: "Hall" };
/** Sam left `days` days ago at noon; the lights of the den come on at 2 PM and go off at 1 AM (25), every day. */
const LEFT = (days) => NOW - (days + 0.48) * DAY;
const away = (days, more = {}, extra = {}) => tiny({
  areas, things: { ...person, "light.den": ["Den light", "den", {}, "on"], ...extra },
  history: { "person.sam": [[NOW - 30 * DAY, "home"], [LEFT(days), "not_home"]], "light.den": daily(NOW, 14, 25, "on", "off", { n: 12 }), ...more },
});
const amber = (h, from, step = 1800) => { const l = []; for (let T = Math.ceil(from / step) * step; T <= NOW; T += step) { const s = h.tell(T); if (s.loose.length) l.push([Math.round((T - NOW) / H), s.loose.map((f) => f.key).join()]); } return l; };

test("a trip of three to nine days: lights that come on every afternoon are nowhere left on, however short the record before that day is", () => {
  for (const days of [3, 5, 7, 9]) assert.deepEqual(amber(away(days), LEFT(days)), [], `${days} days away`);
});
test("a light that was left on for the whole trip is still told on its first day, and is not usual because of the trip", () => {
  const on = LEFT(6) - 2 * H, h = away(6, { "light.hall": [[NOW - 30 * DAY, "off"], [on, "on"]] }, { "light.hall": ["Hall light", "hall", {}, "on"] });
  const first = h.tell(LEFT(6) + 3 * H); assert.deepEqual(first.loose.map((f) => f.key), ["lights:hall"]);
});
test("a light that came on once, on a day with four days before it: rare by the days around it, and the words do not call those the last", () => {
  const t = NOW - 5.5 * DAY, h = away(6, { "light.hall": [[NOW - 30 * DAY, "off"], [t, "on"], [t + 3 * H, "off"]] }, { "light.hall": ["Hall light", "hall", {}, "off"] });
  const s = h.tell(t + 2 * H), d = daysLike(h.world, h.world.byKey.get("lights:hall"), t + 2 * H);
  assert.deepEqual(s.loose.map((f) => f.key), ["lights:hall"]);
  assert.ok(d.near && d.days > 7 && d.on === 0, JSON.stringify(d));
  assert.match(s.loose[0].reason, / on \d+ of \d+ (nights|days)\.$/); assert.doesNotMatch(s.why, /of the last/);
});
test("now, and a home's real first week, are read as before: only the days that were", () => {
  const h = away(3), u = h.world.byKey.get("lights:den");
  assert.deepEqual([daysLike(h.world, u, NOW).near, daysLike(h.world, u, NOW).days], [false, 10]);
  assert.equal(daysLike(h.world, u, NOW - 2 * DAY).near, false, "a week and more before it");
  const young = tiny({ days: 4, areas, things: { ...person, "light.den": ["Den light", "den", {}, "on"] }, history: { "person.sam": [[NOW - 30 * DAY, "home"], [NOW - 3 * H, "not_home"]], "light.den": [[NOW - 30 * DAY, "off"], [NOW - 5 * H, "on"]] } });
  assert.deepEqual(young.tell().loose.map((f) => f.why), ["away"]);
});
