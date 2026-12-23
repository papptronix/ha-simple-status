// What the people here tell the card ("not now", "this is normal here", "not tonight"), and where it is kept.
import test from "node:test";
import assert from "node:assert/strict";
import { at } from "./helpers.mjs";
import { code, format, parse, Store } from "../src/store.js";

test("“Not now” mutes that loose end for half an hour, and only the stretch it was said about", async () => {
  const m = await at("B"), door = "lock.back_door";
  const hush = { hush: { [door]: { at: m.now, until: m.now + 1800 } } };
  const s = m.tell(m.now, hush);
  assert.equal(m.text(s.hero), "The garage lights are still on.");
  assert.deepEqual(s.aside.map((a) => [a.key, a.how, a.until]), [[door, "hush", m.now + 1800]]);
  assert.deepEqual(s.checked.find((r) => r.name === "In order").more.map((x) => x.text), ["back door left as it is for now"]);
  assert.match(m.text(s.body), /The back door is unlocked/, "what was left as it is is still said plainly");
  // Half an hour later it is a loose end again.
  m.world.tick(m.now + 1801);
  assert.match(m.text(m.tell(m.now + 1801, hush).hero), /back door/);
  // Said about an earlier evening (before this stretch began): it does not cover tonight.
  const old = { hush: { [door]: { at: m.now - 86400, until: 0 } } };
  assert.match(m.text(m.tell(m.now, old).hero), /^The back door is still unlocked/);
});

test("“This is normal here” holds for its part of the day, and never while nobody is home", async () => {
  const m = await at("B"), door = "lock.back_door";
  const s = m.tell(m.now, { normal: { [door]: "n" } });
  assert.equal(m.text(s.hero), "The garage lights are still on.");
  assert.deepEqual(s.aside.map((a) => [a.key, a.how]), [[door, "normal"]]);
  assert.match(m.text(m.tell(m.now, { normal: { [door]: "d" } }).hero), /^The back door is still unlocked/, "normal by day is not normal at night");
  const away = await at("C", { change: (h) => { h.ev[door].push([h.now - 3600, "unlocked"]); h.hass.states[door] = { ...h.hass.states[door], state: "unlocked", last_changed: new Date((h.now - 3600) * 1000).toISOString() }; } });
  assert.equal(away.text(away.tell(away.now, { normal: { [door]: "nde" } }).hero), "The back door is still unlocked, and nobody’s home.");
});

test("the two helper texts: written short, read back the same, garbage ignored", () => {
  const now = 1_770_000_000, a = code("lock.back_door"), b = code("lights:garage");
  assert.match(a, /^[0-9a-z]{1,7}$/);
  assert.notEqual(a, b);
  assert.equal(code("lock.back_door"), a, "the same thing always gets the same code");
  const t = { hush: { [a]: { at: now - 10, until: now + 1800 }, [b]: { at: now - 20, until: 0 } }, normal: { [a]: "nd" }, skip: { [code("script.good_night")]: Math.floor(now / 86400) } };
  const out = format(t, now);
  assert.ok(out.hush.length <= 255 && out.normal.length <= 255);
  assert.deepEqual(parse(out.hush, out.normal), t);
  assert.deepEqual(parse("x.!.z,,..,a.b,é.1.2.3,<script>,q.-", "a.zz,b.n,c.nde,d.dn"), { hush: {}, normal: { b: "n", c: "nde", d: "dn" }, skip: { a: 11 } });
  assert.deepEqual(parse(undefined, null), { hush: {}, normal: {}, skip: {} });
});

test("what is over is forgotten, and when the text is full the oldest goes first", () => {
  const now = 1_770_000_000;
  const old = format({ hush: { a: { at: now - 7200, until: now - 3600 }, b: { at: now - 4 * 86400, until: 0 }, c: { at: now - 60, until: 0 } }, skip: { d: Math.floor(now / 86400) - 3 } }, now);
  assert.equal(old.hush, `c.${(now - 60).toString(36)}.0`);
  const many = { hush: {} };
  for (let i = 0; i < 40; i++) many.hush[`k${i}`] = { at: now - 1000 + i, until: now + 600 };
  const fit = format(many, now), kept = Object.keys(parse(fit.hush, "").hush);
  assert.ok(fit.hush.length <= 255);
  assert.ok(kept.includes("k39") && !kept.includes("k0"), "the newest stay");
});

test("the store: shared helpers when the home has both, this browser otherwise", async () => {
  const now = 1_770_000_000, calls = [];
  const hass = { states: { "input_text.h": { state: "unknown" }, "input_text.n": { state: "" } }, callService: async (d, s, data) => { calls.push([d, s, data]); hass.states = { ...hass.states, [data.entity_id]: { state: data.value } }; } };
  const store = new Store({ hush: "input_text.h", normal: "input_text.n" });
  await store.hush(hass, "lock.back_door", now, now + 1800);
  assert.deepEqual(calls.map((c) => [c[0], c[1], c[2].entity_id]), [["input_text", "set_value", "input_text.h"]], "only the text that changed is written");
  assert.deepEqual(store.read(hass, ["lock.back_door", "lights:garage"]).hush, { "lock.back_door": { at: now, until: now + 1800 } });
  assert.deepEqual(store.read(hass, ["lights:garage"]).hush, {}, "a code of a thing this home no longer has is not read");
  await store.normal(hass, "lock.back_door", "n", now);
  assert.deepEqual(store.read(hass, ["lock.back_door"]), { hush: {}, normal: { "lock.back_door": "n" }, skip: {} }, "calling it normal ends the hush");
  await store.flag(hass, "lock.back_door", now);
  assert.deepEqual(store.read(hass, ["lock.back_door"]), { hush: {}, normal: {}, skip: {} });
  const stamp = store.stamp(hass);
  await store.skip(hass, "script.good_night", 20500, now);
  assert.notEqual(store.stamp(hass), stamp, "another phone's change is noticed");

  const alone = new Store(null), none = { states: {} };
  await alone.hush(none, "lock.x", now, 0); // no localStorage in node: it lasts as long as the page
  assert.deepEqual(alone.read(none, ["lock.x"]).hush, { "lock.x": { at: now, until: 0 } });
  const half = new Store({ hush: "input_text.h", normal: "input_text.gone" });
  await half.hush(hass, "lock.y", now, 0);
  assert.equal(calls.some((c) => c[2].value?.includes(code("lock.y"))), false, "one helper missing: nothing is written to the other");
});

/** A home with the two helpers, refusing a value longer than the helper's max the way Home Assistant does. */
function helpers({ max = {}, late = false } = {}) {
  const attrs = (e) => (max[e] === undefined ? {} : { max: max[e] });
  const hass = { states: { "input_text.h": { state: "", attributes: attrs("input_text.h"), last_updated: "0" }, "input_text.n": { state: "", attributes: attrs("input_text.n"), last_updated: "0" } }, waiting: [], n: 0 };
  const land = (e, value) => { hass.states = { ...hass.states, [e]: { ...hass.states[e], state: value, last_updated: String(++hass.n) } }; };
  hass.callService = async (d, s, data) => {
    const limit = Math.min(255, hass.states[data.entity_id].attributes.max ?? 100);
    if (data.value.length > limit) throw new Error(`value too long (${data.value.length} > ${limit})`);
    if (late) hass.waiting.push(() => land(data.entity_id, data.value)); else land(data.entity_id, data.value);
  };
  return { hass, arrive: () => { for (const f of hass.waiting.splice(0)) f(); } };
}

test("S7: each helper is filled only as far as it takes: 100 unless its maximum says more", async () => {
  const now = 1_770_000_000, { hass } = helpers(), store = new Store({ hush: "input_text.h", normal: "input_text.n" });
  const keys = ["lock.den_door", "lights:den", "lights:hall", "lights:kitchen", "media_player.den_tv", "lights:loft", "cover.garage_door"];
  for (const [i, k] of keys.entries()) await store.hush(hass, k, now + i, now + 1800); // the 5th would not fit in 100
  assert.ok(hass.states["input_text.h"].state.length <= 100);
  const kept = Object.keys(store.read(hass, keys).hush);
  assert.ok(kept.includes("cover.garage_door") && kept.includes("lights:loft"), "the newest are kept");
  const big = helpers({ max: { "input_text.h": 255, "input_text.n": 255 } }), wide = new Store({ hush: "input_text.h", normal: "input_text.n" });
  for (const [i, k] of keys.entries()) await wide.hush(big.hass, k, now + i, now + 1800);
  assert.equal(Object.keys(wide.read(big.hass, keys).hush).length, keys.length, "a helper raised to 255 keeps them all");
  // A write the house refuses is told, not swallowed.
  const tight = helpers({ max: { "input_text.h": 255, "input_text.n": 255 } });
  tight.hass.callService = async () => { throw new Error("refused"); };
  await assert.rejects(new Store({ hush: "input_text.h", normal: "input_text.n" }).hush(tight.hass, "lock.den_door", now, now + 1800), /refused/);
});

test("S8: two quick taps on one phone are both kept, though the first has not come back yet", async () => {
  const now = 1_770_000_000, { hass, arrive } = helpers({ max: { "input_text.h": 255, "input_text.n": 255 }, late: true }), store = new Store({ hush: "input_text.h", normal: "input_text.n" });
  await store.hush(hass, "binary_sensor.den_smoke", now, 0);
  await store.hush(hass, "lock.den_door", now + 1, now + 1800); // before Home Assistant has shown the first
  const both = (h) => Object.keys(store.read(h, ["binary_sensor.den_smoke", "lock.den_door"]).hush).sort();
  assert.deepEqual(both(hass), ["binary_sensor.den_smoke", "lock.den_door"], "shown at once");
  arrive();
  assert.deepEqual(both(hass), ["binary_sensor.den_smoke", "lock.den_door"], "and kept once both came back");
  // Another phone's text comes in while this card's next write is still on its way: the helper's own text counts again.
  await store.hush(hass, "lights:den", now + 2, now + 1800);
  hass.states = { ...hass.states, "input_text.h": { ...hass.states["input_text.h"], state: `${code("lights:hall")}.${now.toString(36)}.0`, last_updated: "99" } };
  assert.deepEqual(Object.keys(store.read(hass, ["binary_sensor.den_smoke", "lock.den_door", "lights:den", "lights:hall"]).hush), ["lights:hall"]);
  hass.waiting.length = 0;
  // A refused write does not stand in either.
  hass.callService = async () => { throw new Error("refused"); };
  await assert.rejects(store.hush(hass, "lock.den_door", now + 2, now + 1800));
  assert.deepEqual(Object.keys(store.read(hass, ["lock.den_door", "lights:hall"]).hush), ["lights:hall"]);
});

test("S9: when the text is full, “not now” and “not tonight” go before a danger marked as handled", () => {
  const now = 1_770_000_000, t = { hush: { [code("binary_sensor.den_smoke")]: { at: now - 7200, until: 0 } }, skip: { [code("script.good_night")]: Math.floor(now / 86400) } };
  for (let i = 0; i < 30; i++) t.hush[`k${i}`] = { at: now - 1000 + i, until: now + 1800 };
  const out = format(t, now, 100), kept = parse(out.hush, "");
  assert.ok(out.hush.length <= 100);
  assert.ok(code("binary_sensor.den_smoke") in kept.hush, "the handled danger stays");
  assert.ok(!(code("script.good_night") in kept.skip), "the skip went first");
  assert.ok("k29" in kept.hush && !("k0" in kept.hush), "then the oldest hushes");
});
