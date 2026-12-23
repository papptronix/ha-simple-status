// The four moments of the design on the made-up home: what the screen says, word for word where it matters.
import test from "node:test";
import assert from "node:assert/strict";
import { at } from "./helpers.mjs";

test("A calm evening: all is well, with its proof and what runs", async () => {
  const m = await at("A"), s = m.tell();
  assert.equal(s.tone, "calm");
  assert.equal(m.text(s.hero), "All is well.");
  assert.deepEqual(s.proof, ["Locked", "Closed", "Dry", "No smoke"]);
  assert.equal(m.text(s.body), "Everyone’s home. The TV is on in the living room, and the house is warming to 70°.");
  assert.equal(s.go, null);
  assert.equal(s.stamp, "Tuesday evening · 7:40");
  assert.deepEqual(s.checked.map((r) => [r.name, r.ok]), [["Secure", true], ["Safe", true], ["Inside", true], ["In order", true], ["Seen", true]]);
  assert.equal(s.checked[0].text, "2 doors locked · garage door closed");
  assert.equal(s.checked[4].text, "all 6 door and safety sensors connected");
  assert.equal(s.usual, "3 rooms lit, the TV on in the living room, the heating on: as usual at this hour.");
  assert.equal(m.text(m.after().parts), "Next, the lights dim at 9:30. Then good night, usually around 10:40.");
  assert.equal(m.after().offer, null);
});

test("B two loose ends: one sentence, the reasons as counts, one button that asks before it locks", async () => {
  const m = await at("B"), s = m.tell();
  assert.equal(s.tone, "note");
  assert.equal(m.text(s.hero), "The back door is still unlocked, and the garage lights are still on.");
  assert.equal(s.why, "Back door: unlocked for 1 h 20 min; at this hour it was locked on 10 of the last 10 nights. Garage lights: on for 40 min; at this hour they were off on 10 of the last 10 nights.");
  assert.deepEqual(s.proof, [], "no proof line under a loose end");
  assert.equal(s.go.label, "Lock up, lights off");
  assert.deepEqual(s.go.calls.map((c) => [c.how, c.entity, c.ask]), [["lock", "lock.back_door", true], ["off", "lights:garage", false]]);
  assert.equal(s.later, "Back door battery 8 % · Side camera offline since 3:00 PM");
  assert.equal(s.checked.find((r) => r.name === "Secure").ok, false);
  assert.equal(s.checked.find((r) => r.name === "Secure").text, "1 of 2 doors locked, back door unlocked · garage door closed");
  const n = m.after();
  assert.equal(n.offer.entity, "script.good_night");
  assert.ok(n.offer.days <= n.offer.of && n.offer.days >= 3, "the offer's count is of the nights it could have happened");
  assert.equal(m.text(n.parts), "Next, lights out at midnight.");
});

test("C a package and nobody home: the package is the sentence, the button opens the camera", async () => {
  const m = await at("C"), s = m.tell();
  assert.equal(m.text(s.hero), "Someone left a package at the front door.");
  assert.equal(m.text(s.body), "Nobody’s been home since 9:06. The robot is cleaning.");
  assert.deepEqual([s.go.label, s.go.path, s.go.calls.length], ["Watch", "/demo/?clip=1", 0]);
  assert.equal(s.clip.camera, "camera.front_door");
  assert.equal(s.away, true);
  assert.equal(m.text(m.after().parts), "Sam is usually back around 5:30. Next, the lights dim at 9:30.");
});

test("D water at night: danger first, and the button is only for the danger", async () => {
  const m = await at("D"), s = m.tell();
  assert.equal(s.tone, "alarm");
  assert.equal(m.text(s.hero), "Water at the kitchen sink.");
  assert.equal(s.stamp, "Right now · 3:12 AM");
  assert.equal(m.text(s.body), "Detected 40 seconds ago. Everyone’s home.");
  assert.deepEqual(s.go.calls.map((c) => [c.how, c.entity, c.ask]), [["shut", "valve.main_water", false]]);
  assert.equal(s.go.label, "Shut off the water");
  assert.equal(s.checked.find((r) => r.name === "Safe").text, "1 of 2 leak sensors dry, kitchen sink wet · smoke alarm quiet");
});

test("D with a loose end too: the button still does only what the danger needs", async () => {
  const m = await at("D", { change: (h) => { h.ev["lock.back_door"].push([h.now - 3 * 3600, "unlocked"]); h.hass.states["lock.back_door"] = { ...h.hass.states["lock.back_door"], state: "unlocked", last_changed: new Date((h.now - 3 * 3600) * 1000).toISOString() }; } });
  const s = m.tell();
  assert.equal(s.tone, "alarm");
  assert.deepEqual(s.go.calls.map((c) => c.how), ["shut"]);
  assert.match(m.text(s.body), /Also, the back door is unlocked\.$/);
});

test("the past is told as it was: the same day's calm afternoon, and no upkeep of the present in it", async () => {
  const m = await at("B"), s = m.tell(m.now - 7 * 3600); // 3:50 PM
  assert.equal(s.tone, "calm");
  assert.equal(s.later, "");
  assert.equal(m.text(s.hero), "All is well.");
});

test("the main water valve is a state of the home, not something running", async () => {
  const m = await at("A");
  assert.equal(m.world.units.some((u) => u.key === "valve.main_water"), false);
  assert.doesNotMatch(m.text(m.tell().body), /water/i);
});
