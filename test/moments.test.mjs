// The four moments of the design on the made-up home: what the screen says, word for word where it matters.
import test from "node:test";
import assert from "node:assert/strict";
import { at } from "./helpers.mjs";

test("A calm evening: all is well, with its proof and what runs", async () => {
  const m = await at("A"), s = m.tell();
  assert.equal(s.tone, "calm");
  assert.equal(m.text(s.hero), "All is well.");
  assert.deepEqual(s.proof, ["Locked", "Closed", "Dry", "No smoke"]);
  assert.equal(m.text(s.body), "The TV is on in the living room, and the house is warming to 70°. Lights are on in 3 rooms.");
  assert.deepEqual([s.who, s.people], ["Everyone home", "Everyone’s home."]);
  assert.ok(Math.abs(s.body.find((p) => p.k === "climate.home").p - 1 / 3) < 0.01, "the way from 67° at 5 PM to 70°: a third");
  assert.equal(s.go, null);
  assert.deepEqual(s.checked.map((r) => [r.name, r.ok]), [["Secure", true], ["Safe", true], ["Inside", true], ["In order", true], ["Seen", true]]);
  assert.equal(s.checked[0].text, "2 doors locked · garage door closed");
  assert.equal(s.checked[4].text, "all 6 door and safety sensors connected");
  assert.equal(s.usual, "3 rooms lit, the TV on in the living room, the heating on: as usual at this hour.");
  assert.deepEqual(m.after().first, { say: "the lights dim", at: "9:30", entity: null });
  assert.equal(m.after().offer, null);
});

test("B two loose ends: one sentence, the reasons as counts, one button that asks before it locks", async () => {
  const m = await at("B"), s = m.tell();
  assert.equal(s.tone, "note");
  assert.equal(m.text(s.hero), "The back door is still unlocked, and the garage lights are still on.", "what the screen reader is told");
  assert.equal(m.text(s.hero), "The back door is still unlocked, and the garage lights are still on.");
  assert.deepEqual([s.why, s.odd, s.because], ["For 1 h 20 min and 40 min.", "Usually locked and off at this hour.", "Locked and off at this hour on 10 of the last 10 nights."], "how long is on the screen; that it is unusual, and how sure that is, under what was checked");
  assert.equal(s.because, "Locked and off at this hour on 10 of the last 10 nights.", "the counts, once it is opened");
  assert.equal(s.loose[0].reason, "Unlocked for 1 h 20 min; at this hour it was locked on 10 of the last 10 nights.");
  assert.deepEqual(s.proof, [], "no proof line under a loose end");
  assert.equal(s.go.label, "Lock up, lights off");
  assert.deepEqual(s.go.calls.map((c) => [c.how, c.entity, c.ask]), [["lock", "lock.back_door", true], ["off", "lights:garage", false]]);
  assert.equal(s.later, "Back door battery 8 % · Side camera offline since 3:00 PM");
  assert.equal(s.checked.find((r) => r.name === "Secure").ok, false);
  assert.equal(s.checked.find((r) => r.name === "Secure").text, "1 of 2 doors locked · garage door closed");
  const n = m.after();
  assert.equal(n.offer.entity, "script.good_night");
  assert.ok(n.offer.days <= n.offer.of && n.offer.days >= 3, "the offer's count is of the nights it could have happened");
  assert.deepEqual(n.first, { say: "lights out", at: "midnight", entity: null }, "not what is offered already");
});

test("C a package and nobody home: news, not a need; the robot says how far it is", async () => {
  const m = await at("C"), s = m.tell();
  assert.equal(m.text(s.hero), "All is well.");
  assert.equal(s.tone, "calm");
  assert.equal(m.text(s.body), "The robot is 62 % done. A package has been at the front door since 1:50. It’s 69° inside.");
  assert.deepEqual([s.who, s.people], ["Out since 9:06", "Nobody’s been home since 9:06."]);
  assert.equal(s.go, null);
  assert.equal(s.body.find((p) => p.k === "vacuum.robot").p, 0.62);
  assert.equal(m.tell(m.now - 1800).package, null, "half an hour ago there was none");
  assert.equal(s.away, true);
  assert.deepEqual(m.after().first, { say: "Sam is usually back", at: "around 5:30", entity: "person.sam" });
});

test("D water at night: danger first, and the button is only for the danger", async () => {
  const m = await at("D"), s = m.tell();
  assert.equal(s.tone, "alarm");
  assert.equal(m.text(s.hero), "Water at the kitchen sink.");
  assert.equal(m.text(s.body), "40 seconds ago.");
  assert.deepEqual(s.go.calls.map((c) => [c.how, c.entity, c.ask]), [["shut", "valve.main_water", false]]);
  assert.equal(s.go.label, "Shut off the water");
  assert.equal(s.checked.find((r) => r.name === "Safe").text, "1 of 2 leak sensors dry · smoke alarm quiet");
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
