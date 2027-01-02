// Why something did not happen: the runs of an automation, read down to the condition that stopped it, in words.
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHome, OPTIONS } from "../demo/home.js";
import { load } from "../src/data.js";
import { because, didnt, effects, missed, still, stopped } from "../src/didnt.js";
import { clean } from "../src/options.js";
import { say } from "../src/say.js";
import { touch } from "../src/touch.js";
import { at, DAY, daily, NOW, tiny } from "./helpers.mjs";

const AREAS = { den: "Den", hall: "Hall", porch: "Porch" };
const THINGS = {
  "light.den": ["Den", "den", {}, "off"], "light.den_lamp": ["Den lamp", "den", {}, "off"], "light.hall": ["Hall", "hall", {}, "off"],
  "binary_sensor.den_motion": ["Den motion", "den", { device_class: "motion" }, "on", NOW - 120],
  "input_boolean.guests": ["Guest mode", null, {}, "on"], "input_select.mode": ["House mode", null, {}, "Evening"],
  "sensor.outside": ["Outside temperature", null, { device_class: "temperature", unit_of_measurement: "°F" }, "67.4"],
  "sensor.lux": ["Den brightness", "den", { unit_of_measurement: "lx" }, "140"],
  "person.sam": ["Sam", null, {}, "home"], "zone.home": ["Home", null, {}, "1"],
  "lock.back": ["Back door", "porch", {}, "locked"], "cover.garage": ["Garage door", "porch", { device_class: "garage" }, "closed"],
  "binary_sensor.back_contact": ["Back door", "porch", { device_class: "door" }, "off"],
};
const ON = { action: "light.turn_on", target: { entity_id: "light.den" } }, no = (result = {}) => ({ result: false, ...result });
/**
 * A home with automations. autos: { id: { config, runs: [{ ago, trigger, trace: { path: result }, how }], state, name } }.
 * An answer that is missing is one Home Assistant refuses.
 */
function house({ autos = {}, scripts = {}, things = {}, registry, admin = true, off = {}, ...more } = {}) {
  const all = { ...THINGS, ...things };
  for (const [id, a] of Object.entries(autos)) all[`automation.${id}`] = [a.name || id, null, { id: `n-${id}`, last_triggered: a.last ? new Date(a.last * 1000).toISOString() : null }, a.state || "on"];
  for (const [id, s] of Object.entries(scripts)) all[`script.${id}`] = [s.name || id, null, {}, "off"];
  const t = tiny({ things: all, areas: AREAS, ...more }), asked = [], iso = (s) => new Date(s * 1000).toISOString();
  const runs = [...Object.entries(autos).map(([id, a]) => ["automation", `n-${id}`, a]), ...Object.entries(scripts).map(([id, a]) => ["script", id, a])]
    .flatMap(([domain, item_id, a]) => (a.runs || []).map((r, i) => ({ domain, item_id, run_id: `${item_id}-${i}`, state: "stopped", trigger: r.trigger ?? "state of binary_sensor.den_motion", script_execution: r.how || "failed_conditions", timestamp: { start: iso(t.now - r.ago) }, r, a })));
  const text = (c) => JSON.stringify(c);
  t.home.callWS = async (m) => {
    asked.push(m.type);
    if (!admin && m.type !== "search/related") throw new Error("unauthorized");
    if (m.type === "trace/list") return runs.filter((r) => r.domain === m.domain).map(({ r, a, ...x }) => x);
    if (m.type === "trace/get") { const { r, a, ...x } = runs.find((i) => i.run_id === m.run_id); return { ...x, config: a.config, trace: Object.fromEntries(Object.entries(r.trace || {}).map(([p, v]) => [p, [v && "error" in v ? v : { result: v }]])) }; }
    if (m.type === "automation/config") return { config: autos[m.entity_id.split(".")[1]].config };
    if (m.type === "script/config") return { config: scripts[m.entity_id.split(".")[1]].config };
    if (m.type === "search/related") return { automation: Object.entries(autos).filter(([, a]) => text(a.config).includes(m.item_id)).map(([id]) => `automation.${id}`), script: m.item_type === "script" ? [] : Object.entries(scripts).filter(([, s]) => text(s.config).includes(m.item_id)).map(([id]) => `script.${id}`) };
    if (m.type === "config/entity_registry/list") return Object.entries(registry || {}).map(([id, entity_id]) => ({ id, entity_id }));
    if (m.type === "history/history_during_period") return Object.fromEntries(m.entity_ids.map((e) => [e, off[e] || [{ s: "off", lu: 0 }]]));
    throw new Error(`unknown ${m.type}`);
  };
  const ask = async (o = {}) => (await didnt(t.home, t.world, { now: t.now, ...o })).map((r) => ({ ...r, line: `${r.what}${r.text}${r.why ? `: ${r.why}` : ""}` }));
  return { ...t, asked, ask, lines: async (o) => (await ask(o)).map((r) => r.line) };
}
/** The one line of a home with one automation that was stopped by this condition. */
const why = async (c, trace, more = {}) => (await house({ autos: { a: { config: { conditions: [c], actions: [more.action || ON] }, runs: [{ ago: 60, trace, ...more.run }] } }, ...more }).lines())[0]?.replace(/^Den lights stayed off: /, "");

test("a condition on a state says what was so, and not when it was asked for anything else", async () => {
  assert.equal(await why({ condition: "state", entity_id: "input_boolean.guests", state: "off" }, { "condition/0": no(), "condition/0/entity_id/0": no({ state: "on", wanted_state: "off" }) }), "Guest mode was on");
  assert.equal(await why({ condition: "state", entity_id: "input_select.mode", state: "Night" }, { "condition/0": no({ state: "Evening", wanted_state: "Night" }) }), "House mode was Evening, not Night");
  assert.equal(await why({ condition: "state", entity_id: "person.sam", state: "not_home" }, { "condition/0": no({ state: "home", wanted_state: "not_home" }) }), "Sam was home");
  assert.equal(await why({ condition: "state", entity_id: "binary_sensor.back_contact", state: "off" }, { "condition/0": no({ state: "on", wanted_state: "off" }) }), "the back door was open");
  assert.equal(await why({ condition: "state", entity_id: "input_boolean.guests", state: "off", for: "00:10:00" }, { "condition/0": no({ state: "off", duration: 30 }) }), "Guest mode had not been off for long enough");
  assert.equal(await why({ condition: "state", entity_id: "input_boolean.guests", state: "off" }, { "condition/0": no({ state: "unavailable", wanted_state: "off" }) }), "Guest mode was not answering");
});
test("numbers, hours, days and the sun", async () => {
  assert.equal(await why({ condition: "numeric_state", entity_id: "sensor.lux", below: 50 }, { "condition/0": no({ state: 140, wanted_state_below: 50 }) }), "Den brightness was 140 lx, not under 50 lx");
  assert.equal(await why({ condition: "numeric_state", entity_id: "sensor.outside", above: 75 }, { "condition/0": no({ state: 67.4, wanted_state_above: 75 }) }), "Outside temperature was 67°, not over 75°");
  assert.equal(await why({ condition: "time", after: "22:00:00", before: "06:00:00" }, { "condition/0": no({ now_time: "19:12:00", after: "22:00:00", before: "06:00:00" }) }), "the automation runs only from 10 PM to 6 AM");
  assert.equal(await why({ condition: "time", before: "21:30:00" }, { "condition/0": no({ now_time: "23:12:00", before: "21:30:00" }) }), "the automation runs only before 9:30 PM");
  assert.equal(await why({ condition: "time", weekday: ["mon", "tue", "wed", "thu", "fri"] }, { "condition/0": no({ weekday: ["mon", "tue", "wed", "thu", "fri"], now_weekday: "sat" }) }), "the automation runs only on weekdays");
  assert.equal(await why({ condition: "sun", after: "sunset", after_offset: "-00:30:00" }, { "condition/0": no() }), "the automation runs only from 30 min before sunset");
  assert.equal(await why({ condition: "sun", before: "sunset" }, { "condition/0": no() }), "the automation runs only before sunset");
});
test("and, or, not: only what made the difference is told", async () => {
  const guests = { condition: "state", entity_id: "input_boolean.guests", state: "off" }, sun = { condition: "sun", before: "sunset" };
  assert.equal(await why({ condition: "and", conditions: [sun, guests] }, { "condition/0": no(), "condition/0/conditions/0": { result: true }, "condition/0/conditions/1": no({ state: "on", wanted_state: "off" }) }), "Guest mode was on");
  assert.equal(await why({ or: [sun, guests] }, { "condition/0": no(), "condition/0/conditions/0": no(), "condition/0/conditions/1": no({ state: "on", wanted_state: "off" }) }), "the automation runs only before sunset, and Guest mode was on");
  assert.equal(await why({ not: [{ condition: "state", entity_id: "input_boolean.guests", state: "on" }] }, { "condition/0": no(), "condition/0/conditions/0": { result: true, state: "on", wanted_state: "on" } }), "Guest mode was on");
  assert.equal(await why({ not: [{ condition: "time", after: "22:00", before: "06:00" }] }, { "condition/0": no(), "condition/0/conditions/0": { result: true, now_time: "23:00", after: "22:00", before: "06:00" } }), "the automation runs only from 6 AM to 10 PM");
});
test("a template is read where it is plain, and never guessed at", async () => {
  const t = (value_template, entities) => why({ condition: "template", value_template }, { "condition/0": no({ entities }) });
  assert.equal(await t("{{ is_state('input_boolean.guests', 'off') }}"), "Guest mode was on");
  assert.equal(await t(`{{ is_state("input_boolean.guests", "on") and states("input_select.mode") in ["Night", "Late"] }}`), "House mode was Evening");
  assert.equal(await t("{{ states('sensor.lux') | float(0) < 50 }}"), "Den brightness was 140 lx, not under 50 lx");
  assert.equal(await t("{{ not is_state('input_boolean.guests', 'on') }}"), "Guest mode was on");
  assert.equal(await t("{{ expand('input_boolean.guests') | count > 3 }}", ["input_boolean.guests"]), "Guest mode was on", "one thing was looked at, and nothing else can be the reason");
  for (const [src, seen] of [["{{ trigger.to_state.state == 'on' }}", ["input_boolean.guests"]], ["{{ now().hour > 5 and something }}", ["input_boolean.guests"]], ["{{ complicated(1) }}", []], ["{{ is_state('input_boolean.guests', 'on') }}", []], ["{{ a(states('input_boolean.guests'), states('sensor.lux')) }}", ["input_boolean.guests", "sensor.lux"]]])
    assert.equal(await t(src, seen), undefined, src);
});
test("what cannot be told is said by its own name, or not at all", async () => {
  assert.equal(await why({ condition: "template", value_template: "{{ complicated(1) }}", alias: "Nobody is asleep" }, { "condition/0": no() }), "“Nobody is asleep” was not so");
  assert.equal(await why({ condition: "trigger", id: "other" }, { "condition/0": no() }), undefined);
  assert.equal(await why({ condition: "light.is_on", target: { entity_id: "light.hall" } }, { "condition/0": no() }), "the hall lights were off");
});
test("a name with a colon stands in quotes", async () => {
  assert.equal(await why({ condition: "state", entity_id: "input_boolean.quiet", state: "off" }, { "condition/0": no({ state: "on", wanted_state: "off" }) }, { things: { "input_boolean.quiet": ["Quiet: upstairs", null, {}, "on"] } }), "“Quiet: upstairs” was on");
});

test("what an automation would do is found through if, choose, scenes, rooms, labels, scripts and devices", () => {
  const { home } = house({ things: { "scene.den_evening": ["Den evening", "den", {}, "x"], "scene.den_off": ["Den off", "den", {}, "x"] } });
  const fx = (actions, o) => effects(home, { actions }, o).map((f) => [f.how, f.ents.join() || f.scene || f.script, f.path, f.gates.map((g) => g.path).join()]);
  assert.deepEqual(fx([{ condition: "state" }, ON]), [["on", "light.den", "action/1", "action/0"]]);
  assert.deepEqual(fx([{ if: [{ condition: "state" }], then: [ON], else: [{ service: "light.turn_off", entity_id: "light.hall" }] }]), [["on", "light.den", "action/0/then/0", "action/0/if/condition/0"], ["off", "light.hall", "action/0/else/0", "action/0/else"]]);
  assert.deepEqual(fx([{ choose: [{ conditions: [{ condition: "a" }, { condition: "b" }], sequence: [ON] }] }]), [["on", "light.den", "action/0/choose/0/sequence/0", "action/0/choose/0/conditions/0,action/0/choose/0/conditions/1"]]);
  assert.deepEqual(fx([{ action: "light.turn_on", target: { area_id: "den" } }]).map((f) => f[1]), ["light.den,light.den_lamp"]);
  assert.deepEqual(fx([{ action: "scene.turn_on", target: { entity_id: "scene.den_evening" } }, { scene: "scene.den_off" }]).map((f) => f[1]), ["scene.den_evening"]);
  home.entities["light.hall"].labels = ["soft"]; home.areas.hall.floor_id = "ground";
  assert.deepEqual(fx([{ action: "light.turn_on", target: { label_id: "soft" } }, { action: "light.turn_on", target: { floor_id: ["ground"] } }]).map((f) => f[1]), ["light.hall", "light.hall"]);
  assert.deepEqual(fx([{ action: "script.evening" }], { scripts: { "script.evening": { sequence: [ON] } } }), [["on", "light.den", "action/0", ""]]);
  const id = "0123456789abcdef0123456789abcdef";
  assert.deepEqual(fx([{ device_id: "d", domain: "light", type: "turn_on", entity_id: id }], { ids: { [id]: "light.hall" } }).map((f) => f[1]), ["light.hall"]);
  assert.deepEqual(fx([{ action: "light.turn_on", target: { entity_id: "{{ which }}" } }, { action: "light.turn_on", enabled: false, target: { entity_id: "light.den" } }]), []);
  assert.deepEqual(fx([{ action: "scene.create", data: { scene_id: "before" } }, ON, { scene: "scene.before" }]), [], "a blink that puts everything back is missed by nobody");
});
test("a run is read at the deed it did not reach", () => {
  const config = { conditions: [{ condition: "state", entity_id: "input_boolean.guests", state: "off" }] }, fx = { path: "action/0", gates: [] }, run = (trace, how = "finished") => ({ config, script_execution: how, trace: Object.fromEntries(Object.entries(trace).map(([k, v]) => [k, [v]])) });
  assert.equal(stopped(run({}, "failed_single"), fx), "busy");
  assert.equal(stopped(run({ "action/0": { error: "no such light" } }, "error"), fx), "error");
  assert.equal(stopped(run({ "action/0": {} }), fx), "told");
  assert.equal(stopped(run({}), fx), null, "another way through it: nothing is known");
  assert.equal(stopped(run({ "condition/0": { result: { result: false, state: "on" } } }, "failed_conditions"), fx)[0].r.state, "on");
});

test("just now: the lamp that stayed dark, its automation, and the same by hand", async () => {
  const conditions = [{ condition: "state", entity_id: "input_boolean.guests", state: "off" }], trace = { "condition/0": no({ state: "on", wanted_state: "off" }) };
  const h = house({ autos: { a: { name: "Den on motion", config: { conditions, actions: [ON] }, runs: [{ ago: 60, trace }] } } }), [r] = await h.ask();
  assert.equal(r.line, "Den lights stayed off: Guest mode was on");
  assert.deepEqual([r.rule.entity, r.rule.name, r.no], ["automation.a", "Den on motion", false]);
  assert.deepEqual(r.call, { how: "on", key: "lights:den", entity: "lights:den", ask: false, name: "the den lights", lamps: ["light.den"] });
  assert.ok(still(h.world, r, h.now, h.states));
  assert.equal((await h.ask({ guarded: new Set(["den"]) }))[0].call, null, "nothing is offered in a guarded room");
  assert.deepEqual(await h.lines({ home: false }), [], "nobody is home to miss it");
  const late = house({ autos: { a: { config: { conditions, actions: [ON] }, runs: [{ ago: 1200, trace }] } } }); assert.deepEqual(await late.lines(), [], "twenty minutes ago is no longer just now");
  const lit = house({ things: { "light.den": ["Den", "den", {}, "on", NOW - 30] }, autos: { a: { config: { conditions, actions: [ON] }, runs: [{ ago: 60, trace }] } } }); assert.deepEqual(await lit.lines(), [], "it came on after all");
});
test("just now: an error, an automation that was still busy, and a lamp that did not answer", async () => {
  const one = async (run) => (await house({ autos: { a: { config: { actions: [ON] }, runs: [{ ago: 60, ...run }] } } }).ask()).map((r) => [r.line, r.no]);
  assert.deepEqual(await one({ how: "error", trace: { "action/0": { error: "boom" } } }), [["Den lights stayed off: the automation stopped with an error", true]]);
  assert.deepEqual(await one({ how: "failed_single" }), [["Den lights stayed off: the automation was still busy", false]]);
  assert.deepEqual((await one({ how: "finished", trace: { "action/0": {} } })).map(([l, n]) => [l.replace(/at .*,/, "at …,"), n]), [["Den lights stayed off: told to at …, without an answer", true]]);
  assert.deepEqual(await one({ trigger: "time pattern", how: "error", trace: { "action/0": { error: "boom" } } }), [], "a look on a schedule, which nobody waited for");
  assert.deepEqual(await one({ how: "cancelled" }), []);
});
test("a relay that closes for a moment did answer, and so did a speaker that had nothing to say", async () => {
  const gate = { "switch.gate_relay": ["Gate relay", "porch", {}, "off", NOW - 59.5] }, run = { ago: 60, how: "finished", trace: { "action/0": {} } }, one = (things, action) => house({ things, autos: { a: { config: { actions: [action] }, runs: [run] } } }).lines();
  assert.deepEqual(await one(gate, { action: "switch.turn_on", target: { entity_id: "switch.gate_relay" } }), []);
  assert.equal((await one({ "switch.gate_relay": ["Gate relay", "porch", {}, "off", NOW - 900] }, { action: "switch.turn_on", target: { entity_id: "switch.gate_relay" } })).length, 1);
  for (const action of ["media_player.play_media", "media_player.media_play"]) assert.deepEqual(await one({ "media_player.den": ["Den speaker", "den", { device_class: "speaker" }, "idle"] }, { action, target: { entity_id: "media_player.den" } }), []);
});
test("that the lamps were on already is no reason, nor is an automation set off by the lamps themselves", async () => {
  assert.equal(await why({ condition: "state", entity_id: "light.den", state: "off" }, { "condition/0": no({ state: "on", wanted_state: "off" }) }), undefined);
  assert.equal(await why({ condition: "state", entity_id: "input_boolean.guests", state: "off" }, { "condition/0": no({ state: "on", wanted_state: "off" }) }, { run: { trigger: "state of light.den_lamp" } }), undefined);
});
test("by day, a lamp that waits for the evening is no riddle; where it is lit at this hour on some days, or after dark, it is one", async () => {
  const c = { condition: "numeric_state", entity_id: "sensor.lux", below: 50 }, t = { "condition/0": no({ state: 140, wanted_state_below: 50 }) }, sun = (state) => ({ things: { "sun.sun": ["Sun", null, {}, state] } });
  const told = "Den brightness was 140 lx, not under 50 lx", once = { history: { "light.den": [[NOW - 3 * DAY - 600, "on"], [NOW - 3 * DAY + 600, "off"]] } };
  assert.equal(await why(c, t, sun("above_horizon")), undefined); assert.equal(await why(c, t, sun("below_horizon")), told); assert.equal(await why(c, t, { ...sun("above_horizon"), ...once }), told);
  assert.equal(await why({ condition: "sun", after: "sunset" }, { "condition/0": no() }, sun("above_horizon")), undefined);
  assert.equal(await why({ condition: "template", value_template: "{{ states('sensor.lux') | float < 50 }}" }, { "condition/0": no({ entities: ["sensor.lux"] }) }, sun("above_horizon")), undefined);
  assert.equal(await why({ condition: "state", entity_id: "input_boolean.guests", state: "off" }, { "condition/0": no({ state: "on", wanted_state: "off" }) }, sun("above_horizon")), "Guest mode was on");
});
test("one automation for two rooms is one line", async () => {
  const conditions = [{ condition: "state", entity_id: "input_boolean.guests", state: "off" }], actions = [{ action: "light.turn_on", target: { entity_id: ["light.den", "light.hall"] } }];
  const [r, ...more] = await house({ autos: { a: { config: { conditions, actions }, runs: [{ ago: 60, trace: { "condition/0": no({ state: "on", wanted_state: "off" }) } }] } } }).ask();
  assert.equal(r.line, "Den lights and hall lights stayed off: Guest mode was on"); assert.equal(r.call, null); assert.equal(more.length, 0);
});

test("by hand, only what belongs to this room", async () => {
  const conditions = [{ condition: "state", entity_id: "input_boolean.guests", state: "off" }], trace = { "condition/0": no({ state: "on", wanted_state: "off" }) }, hall = { "light.hall": ["Hall", "hall", {}, "on"] };
  const one = async (action, things = {}) => (await house({ things: { ...hall, ...things }, autos: { a: { config: { conditions, actions: [action] }, runs: [{ ago: 60, trace }] } } }).ask())[0].call;
  assert.deepEqual((await one({ action: "light.turn_on", target: { entity_id: ["light.den_lamp", "light.hall"] } })).lamps, ["light.den_lamp"]);
  const scene = (members) => ({ "scene.evening": ["Evening", "den", { entity_id: members }, "x"] }), act = { action: "scene.turn_on", target: { entity_id: "scene.evening" } };
  assert.equal((await one(act, scene(["light.den", "light.den_lamp"]))).scene, "scene.evening"); assert.deepEqual((await one(act, scene(["light.den", "light.hall"]))).lamps, ["light.den", "light.den_lamp"]);
});

const EVENINGS = { "light.den": daily(NOW, 18, 23.75, "on", "off", { skip: (k) => k === 0 }) }; // every evening, and not tonight
const miss = (more = {}) => house({ history: EVENINGS, ...more });
const DID = [1, 2, 3].map((d) => ({ ago: d * DAY + 5.4 * 3600, trigger: "sunset", how: "finished", trace: { "condition/0": { result: true }, "action/0": {} } })); // on each of the last days it did
test("what is usually on by now and was not is told, with what its automation did", async () => {
  const conditions = [{ condition: "state", entity_id: "input_boolean.guests", state: "off" }], config = { triggers: [{ trigger: "sun", event: "sunset" }], conditions, actions: [ON] };
  const stop = { ago: 5 * 3600, trigger: "sunset", trace: { "condition/0": no({ state: "on", wanted_state: "off" }) } }, a = (more) => ({ autos: { a: { config, runs: DID, ...more } } });
  assert.deepEqual(missed(miss().world, NOW).map((m) => m.u.key), ["lights:den"]);
  assert.deepEqual(await miss().lines(), ["Den lights are usually on by now"]);
  assert.deepEqual(await miss(a({ runs: [stop, ...DID] })).lines(), ["Den lights are usually on by now: Guest mode was on"]);
  assert.deepEqual(await miss(a({ last: NOW - 2 * DAY })).lines(), ["Den lights are usually on by now: the automation has not run today"]);
  const [r] = await miss(a({ state: "off" })).ask();
  assert.equal(r.line, "Den lights are usually on by now: the automation is switched off"); assert.equal(r.no, true); assert.equal(r.rule.did, "is switched off");
  assert.deepEqual(await miss({ autos: { a: { config: { triggers: [{ trigger: "state", entity_id: "binary_sensor.dusk" }], actions: [ON] }, runs: DID } }, things: { "binary_sensor.dusk": ["Dusk sensor", null, {}, "unavailable"] } }).lines(), ["Den lights are usually on by now: Dusk sensor is not answering"]);
});
test("an automation that could have, and never did at this hour, is no reason", async () => {
  const config = { triggers: [{ trigger: "state", entity_id: "binary_sensor.den_motion" }], conditions: [{ condition: "sun", before: "sunset" }], actions: [ON] }, stop = { ago: 3 * 3600, trace: { "condition/0": no() } };
  for (const runs of [[], [stop], [stop, { ...DID[0], ago: DAY + 14 * 3600 }], DID.map((r) => ({ ...r, ago: r.ago + 6 * DAY }))]) for (const state of ["on", "off"]) assert.deepEqual(await miss({ autos: { a: { config, runs, state } } }).lines(), ["Den lights are usually on by now"]);
});
test("one line for one thing: a dark room with a reason from just now, and a dark house", async () => {
  const conditions = [{ condition: "state", entity_id: "input_boolean.guests", state: "off" }], now = { ago: 60, trace: { "condition/0": no({ state: "on", wanted_state: "off" }) } };
  assert.deepEqual(await miss({ autos: { a: { config: { conditions, actions: [ON] }, runs: [now] } } }).lines(), ["Den lights stayed off: Guest mode was on"]);
  const both = { history: { ...EVENINGS, "light.hall": EVENINGS["light.den"] } }; assert.deepEqual(await house(both).lines(), ["Den lights and hall lights are usually on by now"]);
});
test("a lamp told to be at no brightness, or asked about by its own room's lamps, is no riddle", async () => {
  assert.equal(await why({ condition: "state", entity_id: "input_boolean.guests", state: "off" }, { "condition/0": no({ state: "on", wanted_state: "off" }) }, { action: { ...ON, data: { brightness_pct: 0 } } }), undefined);
  assert.equal(await why({ condition: "template", value_template: "{{ is_state('light.den_lamp', 'on') }}" }, { "condition/0": no({ entities: ["light.den_lamp"] }) }), undefined);
});
test("what was on tonight and was switched off is no riddle, and neither is a young home", () => {
  assert.deepEqual(missed(house({ history: { "light.den": [...EVENINGS["light.den"], [NOW - 3 * 3600, "on"], [NOW - 2 * 3600, "off"]] } }).world, NOW), []);
  assert.deepEqual(missed(house({ history: EVENINGS, days: 4 }).world, NOW), []);
});
test("somebody who may not read automations is told what is missing, without the reason", async () => {
  const h = miss({ admin: false, autos: { a: { config: { conditions: [{ condition: "state", entity_id: "input_boolean.guests", state: "off" }], actions: [ON] }, runs: [{ ago: 60, trace: { "condition/0": no({ state: "on" }) } }] } } });
  assert.deepEqual(await h.lines(), ["Den lights are usually on by now"]);
  assert.deepEqual([...new Set(h.asked)], ["trace/list"], "refused once, and nothing else is asked");
});
test("a loose end: why it was not locked, closed or switched off by itself", async () => {
  const guests = { condition: "state", entity_id: "input_boolean.guests", state: "off" }, trace = { "condition/0": no({ state: "on", wanted_state: "off" }) };
  const things = { "lock.back": ["Back door", "porch", {}, "unlocked", NOW - 7200], "light.hall": ["Hall", "hall", {}, "on", NOW - 7200] };
  const h = house({ things, autos: {
    lock: { config: { conditions: [guests], actions: [{ action: "lock.lock", target: { entity_id: "lock.back" } }] }, runs: [{ ago: 1800, trigger: "time", trace }] },
    hall: { config: { triggers: [{ trigger: "state", entity_id: "binary_sensor.hall_motion", to: "off" }], actions: [{ action: "light.turn_off", target: { area_id: "hall" } }] } },
  }, ...{} });
  h.home.states["binary_sensor.hall_motion"] = { entity_id: "binary_sensor.hall_motion", state: "unavailable", attributes: { friendly_name: "Hall motion", device_class: "motion" }, last_changed: new Date(NOW * 1000).toISOString() };
  const loose = [{ key: "lock.back", group: "unlocked", since: NOW - 7200 }, { key: "lights:hall", group: "lit", since: NOW - 7200 }];
  const rows = await h.ask({ loose, home: false });
  assert.deepEqual(rows.map((r) => [r.line, r.no, r.call]), [["Hall lights stayed on: Hall motion is not answering", true, null], ["Back door stayed unlocked: Guest mode was on", false, null]]);
  assert.deepEqual(await h.lines({ loose: loose.map((l) => ({ ...l, held: 1 })), home: false }), [], "what is held on purpose is not asked about");
});
test("an automation that calls a script, and a device action by its number, are read too", async () => {
  const conditions = [{ condition: "state", entity_id: "input_boolean.guests", state: "off" }], trace = { "condition/0": no({ state: "on", wanted_state: "off" }) }, id = "0123456789abcdef0123456789abcdef";
  assert.deepEqual(await house({ scripts: { cosy: { config: { sequence: [ON] } } }, autos: { a: { config: { conditions, actions: [{ action: "script.cosy" }] }, runs: [{ ago: 60, trace }] } } }).lines(), ["Den lights stayed off: Guest mode was on"]);
  const h = house({ registry: { [id]: "light.hall" }, autos: { a: { config: { conditions, actions: [{ device_id: "d", domain: "light", type: "turn_on", entity_id: id }] }, runs: [{ ago: 60, trace }] }, b: { config: { conditions, actions: [{ device_id: "d", domain: "light", type: "turn_on", entity_id: id }] }, runs: [{ ago: 61, trace }] } } });
  assert.deepEqual(await h.lines(), ["Hall lights stayed off: Guest mode was on"]); assert.ok(h.asked.includes("config/entity_registry/list"));
});
test("an untidy home stops nothing", async () => {
  const odd = [null, "x", { if: null, then: null }, { choose: null }, { repeat: {} }, { parallel: null }, { action: 7 }, { action: "light.turn_on" }, { action: "light.turn_on", target: { entity_id: "light.gone" } }, { scene: null }, { variables: { a: 1 } }, { delay: 5 }, { wait_template: "{{ x }}" }];
  for (const actions of [odd, null, "x", {}, [[]]]) assert.deepEqual(await house({ autos: { a: { config: { conditions: [null, "{{ no }}", {}], actions }, runs: [{ ago: 60, trace: { "condition/1": no() } }] } } }).lines(), []);
  const h = house(); h.home.callWS = async () => "nonsense"; assert.deepEqual(await h.lines(), []);
  h.home.callWS = () => { throw new Error("no connection"); }; assert.deepEqual(await h.lines(), []);
  assert.deepEqual(because({ hass: { states: {} }, w: {}, h12: true }, { c: {}, r: {} }, 0), []);
});

test("the demo: two lights that did not come on, and two loose ends with their reasons", async () => {
  for (const [key, want] of [["U", ["Living room lights are usually on by now: the automation is switched off", "Office lights stayed off: Guest mode was on"]], ["V", ["Garage lights stayed on: Garage motion is not answering", "Back door stayed unlocked: Movie night was on"]], ["A", []], ["B", []]]) {
    const { hass, now } = makeHome(key), { world } = await load(hass, { ...clean(OPTIONS), h24: false }, now), said = say(world, now, { live: true, teach: {}, upkeep: [] });
    const rows = await didnt(hass, world, { now, loose: said.loose, home: !said.away, guarded: said.guarded });
    assert.deepEqual(rows.map((r) => `${r.what}${r.text}${r.why ? `: ${r.why}` : ""}`), want, key);
  }
});
test("touched, a line names its automation and offers the same by hand", async () => {
  const d = await at("U"), rows = await didnt(d.hass, d.world, { now: d.now }), said = { ...d.tell(), didnt: rows };
  const t = touch(d.world, said, rows[1].key, d.now, d.hass);
  assert.equal(t.title, "Office lights on motion"); assert.match(t.text, /^automation stopped at 7:37.PM$/); assert.equal(t.open, "automation.office_lights");
  assert.deepEqual(t.keys.map((k) => [k.label, k.ask]), [["Turn the office lights on", false]]);
});
