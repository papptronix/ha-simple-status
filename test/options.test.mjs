// The card's options as people write them: a wrong type is ignored, never a crash.
import test from "node:test";
import assert from "node:assert/strict";
import { clean } from "../src/options.js";
import { matcher } from "../src/world.js";

test("nothing at all is a valid setup", () => {
  const o = clean({});
  assert.deepEqual([o.exclude, o.night, o.schedule, o.store, o.package, o.water_valve, o.low_battery, o.theme, o.learn_moves], [[], [0, 6], [], null, null, "", 15, "auto", true]);
});

test("wrong types are dropped, right ones kept", () => {
  const o = clean({
    exclude: "light.*", may_be_offline: ["a", 3, null], night: [22, "6"], locks: { "binary_sensor.a": "lock.a", "binary_sensor.b": 7 }, motion: { hall: ["binary_sensor.m", 5], den: "x" },
    protect: [{ entity: "input_boolean.baby", areas: ["nursery", 2] }, { areas: ["x"] }, null], package: { entity: "binary_sensor.p", path: 5 },
    schedule: [{ at: "21:30", say: "the lights dim", days: ["Monday", "tue"] }, { sun: "sunset", offset: "-900", say: "the porch light comes on" }, { say: "no time" }, { at: "07:00" }, { sun: "noon", say: "x" }, null],
    moves: { "script.a": "good night", "script.b": { say: "movie time", does: "dims the room" }, "script.c": 3, "script.d": {} },
    store: { hush: "input_text.h" }, water_valve: "light.kitchen", low_battery: "20", h24: "yes", theme: "pink", height: 500, learn_moves: false,
  });
  assert.deepEqual(o.exclude, ["light.*"], "one alone needs no list");
  assert.deepEqual(o.may_be_offline, ["a"]);
  assert.deepEqual(o.night, [22, 6]);
  assert.deepEqual(o.locks, { "binary_sensor.a": "lock.a" });
  assert.deepEqual(o.motion, { hall: ["binary_sensor.m"], den: ["x"] });
  assert.deepEqual(o.protect, [{ entity: "input_boolean.baby", areas: ["nursery"] }]);
  assert.deepEqual(o.package, { entity: "binary_sensor.p", camera: "", path: "", where: "" });
  assert.deepEqual(o.schedule, [{ say: "the lights dim", at: "21:30", days: ["mon", "tue"] }, { say: "the porch light comes on", sun: "sunset", offset: -900 }]);
  assert.deepEqual(Object.keys(o.moves), ["script.a", "script.b"]);
  assert.deepEqual([o.store, o.water_valve, o.low_battery, o.h24, o.theme, o.height, o.learn_moves], [null, "", 20, undefined, "auto", "500px", false]);
});

test("exclude patterns: a star stands for anything, the rest is taken literally", () => {
  const no = matcher(["light.*_segment_*", "camera.x", "*_restore", "sensor.a+b"]);
  assert.deepEqual(["light.lamp_segment_3", "light.lamp", "camera.x", "camera.xy", "scene.tv_restore", "sensor.a+b", "sensor.aab"].map(no), [true, false, true, false, true, true, false]);
});

test("N7: schedule times in Home Assistant's own formats are read right, and what cannot be read is dropped with a word", () => {
  const warned = [], warn = console.warn;
  console.warn = (m) => warned.push(m);
  try {
    const o = clean({ schedule: [
      { at: "9:30 PM", say: "the lights dim" }, { at: "6:45am", say: "the den lights come on" }, { at: "12:00 AM", say: "lights out" }, { at: "21:30:00", say: "the hall dims" },
      { at: 1290, say: "an unquoted 21:30 in YAML" }, { sun: "sunset", offset: "-01:00:00", say: "the porch light comes on" }, { sun: "sunrise", offset: "00:30", say: "the blinds open" },
      { sun: "sunset", offset: 600, say: "seconds" }, { sun: "sunset", say: "no offset" },
      { at: "9 PM", say: "no minutes" }, { at: "25:00", say: "no such hour" }, { at: "13:00 PM", say: "13 PM" }, { at: 90000, say: "past the day" }, { sun: "sunset", offset: "1 hour", say: "a word offset" }, { at: 77400, say: "an unquoted 21:30:00 in YAML" }, { at: 77445, say: "with seconds" },
    ] });
    assert.deepEqual(o.schedule.map((s) => [s.say, s.at ?? s.offset]), [
      ["the lights dim", "21:30"], ["the den lights come on", "06:45"], ["lights out", "00:00"], ["the hall dims", "21:30"], ["an unquoted 21:30 in YAML", "21:30"],
      ["the porch light comes on", -3600], ["the blinds open", 1800], ["seconds", 600], ["no offset", 0], ["an unquoted 21:30:00 in YAML", "21:30"], ["with seconds", "21:30:45"],
    ]);
    assert.equal(warned.length, 5, "one word for each entry left out");
    for (const [i, say] of ["no minutes", "no such hour", "13 PM", "past the day", "a word offset"].entries()) assert.match(warned[i], new RegExp(`"${say}"`));
  } finally { console.warn = warn; }
});
