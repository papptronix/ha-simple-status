// What does not answer: a room whose power may be gone, and single things that are off the network.
import assert from "node:assert/strict";
import { test } from "node:test";
import { alone, outKey, quietNow } from "../src/quiet.js";
import { text } from "../src/say.js";
import { touch } from "../src/touch.js";
import { DAY, NOW, tiny } from "./helpers.mjs";

const ALL = { "media_player.set": ["Set", "tv", "roku"], "switch.bench": ["Bench outlet", "outlet", "matter"], "media_player.box": ["Box speaker", "speaker", "sonos"], "light.strip": ["Strip", "strip", "hue"], "light.lamp": ["Lamp", "lamp", "hue"] };
/** gone: { entity: minutes ago it fell silent }. */
function shop(gone, { room = {}, platform = {}, labels = {}, options = {}, more = {} } = {}) {
  const things = { "lock.front": ["Front door", "hall", {}, "locked"] }, device = {}, plat = {}, devices = {};
  for (const [e, [name, dev, p]] of Object.entries({ ...ALL, ...more })) {
    things[e] = [name, room[e] || "workshop", {}, e in gone ? "unavailable" : "off", e in gone ? NOW - gone[e] * 60 : undefined];
    device[e] = dev; plat[e] = platform[e] || p; devices[dev] = { id: dev, name };
  }
  const h = tiny({ things, device, devices, labels, options, platform: plat, areas: { workshop: "Workshop", hall: "Hall", den: "Den", attic: "Attic" } });
  h.world.quiets = quietNow(h.home, h.world);
  return h;
}
const row = (s) => s.checked.find((r) => r.name === "Silent");

test("several things in one room that fall silent together: the room may have lost power", () => {
  const h = shop({ "media_player.set": 30, "switch.bench": 28, "media_player.box": 25, "light.strip": 13 }), s = h.tell();
  assert.equal(text(s.hero), "The workshop may have lost power.");
  assert.equal(s.tone, "note"); assert.equal(s.why, "4 things there stopped answering at 11:00 PM."); assert.equal(s.go, null);
  assert.equal(s.loose[0].reason, "4 things there stopped answering at 11:00 PM: Set, Bench outlet, Box speaker and Strip.");
  assert.equal(row(s), undefined, "what the sentence tells is not told again");
  const t = touch(h.world, s, "power:workshop", NOW, { states: h.states });
  assert.equal(t.text, "Set, Bench outlet, Box speaker, Strip"); assert.equal(t.keys[0].act, "fine");
  assert.equal(touch(h.world, s, "switch.bench", NOW, { states: h.states }).text, "not answering since 11:02 PM");
});
test("an earlier moment reads it from when it could be told, not before", () => {
  const h = shop({ "media_player.set": 60, "switch.bench": 58, "media_player.box": 55 });
  assert.equal(h.said(NOW - 54 * 60), "All is well."); assert.equal(h.said(NOW - 50 * 60), "The workshop may have lost power.");
});
test("no power cut: a wall switch, one integration, too few, too far apart, or a restart", () => {
  const calm = (h) => assert.equal(h.said(), "All is well.");
  calm(shop({ "light.strip": 30, "light.lamp": 30, "media_player.box": 30 })); // lamps, and one thing beside them
  calm(shop({ "media_player.set": 30, "switch.bench": 30, "media_player.box": 30 }, { platform: { "media_player.set": "x", "switch.bench": "x", "media_player.box": "x" } }));
  calm(shop({ "media_player.set": 30, "switch.bench": 30 }));
  calm(shop({ "media_player.set": 90, "switch.bench": 60, "media_player.box": 30 }));
  calm(shop({ "media_player.set": 1, "switch.bench": 1, "media_player.box": 1 })); // (not two minutes yet)
  const all = 30 * 24 * 60; calm(shop({ "media_player.set": all, "switch.bench": all, "media_player.box": all })); // silent since Home Assistant started
});
test("one thing alone stands under what was checked, after half an hour", () => {
  const s = shop({ "media_player.box": 45 }).tell();
  assert.equal(text(s.hero), "All is well."); assert.equal(s.tone, "calm"); assert.equal(text(row(s).parts), "Not answering: Box speaker");
  assert.equal(row(shop({ "media_player.box": 20 }).tell()), undefined);
  const many = shop({ "media_player.set": 900, "switch.bench": 700, "media_player.box": 500, "light.strip": 300, "light.lamp": 100 }), m = many.tell();
  assert.equal(text(row(m).parts), "Not answering: Lamp, Strip, Box speaker and 2 more");
  assert.equal(touch(many.world, m, "silent", NOW, { states: many.states }).text, "Lamp, Strip, Box speaker, Bench outlet, Set");
});
test("off on purpose, left out, or a device that still answers in part: never said", () => {
  assert.equal(row(shop({ "media_player.box": 45 }, { labels: { "media_player.box": ["seasonal"] }, options: { may_be_offline: ["seasonal"] } }).tell()), undefined);
  assert.equal(row(shop({ "media_player.box": 45 }, { options: { exclude: ["media_player.box"] } }).tell()), undefined);
  assert.equal(row(shop({ "media_player.box": 45 }, { more: { "sensor.box": ["Box volume", "speaker", "sonos"] } }).tell()), undefined);
});
test("three rooms at once: much of the house, not one breaker", () => {
  const more = {}, gone = {}, room = {};
  for (const r of ["workshop", "den", "attic"]) for (const p of ["roku", "matter", "sonos"]) { const e = `switch.${r}_${p}`; more[e] = [`${r} ${p}`, e, p]; gone[e] = 10; room[e] = r; }
  const s = shop(gone, { more, room }).tell();
  assert.equal(text(s.hero), "Much of the house is not answering."); assert.equal(s.why, "9 things stopped answering at 11:20 PM.");
});
test("snoozed for tonight, and always at night", () => {
  const h = shop({ "media_player.set": 30, "switch.bench": 28, "media_player.box": 25 }), key = outKey(h.world.quiets.out[0]);
  assert.equal(h.said(NOW, { hush: { [key]: { at: NOW - 60, until: NOW + DAY / 4 } } }), "All is well.");
  assert.equal(h.said(NOW, { normal: { [key]: "n" } }), "All is well.");
  assert.deepEqual(alone(h.world.quiets, NOW), []);
});
