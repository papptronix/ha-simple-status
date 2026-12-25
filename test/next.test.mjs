// What comes next: the home's own schedule, and the moves the people here make by hand at about the same time.
import test from "node:test";
import assert from "node:assert/strict";
import { at, daily, NOW, tiny } from "./helpers.mjs";
import { about, mine, moves, next, planned, usual } from "../src/next.js";
import { learnMoves, startable } from "../src/data.js";
import { clean } from "../src/options.js";
import { text } from "../src/say.js";

const TZ = "America/Chicago", DAY = 86400, H = 3600;
const T0 = Date.parse("2026-02-18T02:00:00Z") / 1000; // Tuesday 8:00 PM
const MID = T0 - 20 * H; // that day's local midnight
const sun = { "sun.sun": { state: "above_horizon", attributes: { next_rising: new Date((MID + DAY + 6.9 * H) * 1000).toISOString(), next_setting: new Date((MID + DAY + 17.6 * H) * 1000).toISOString() } } };
const says = (l) => l.map((x) => [x.say, (x.t - MID) / H]);

test("the schedule: the next time each thing happens, soonest first", () => {
  const sched = [{ at: "21:30", say: "the lights dim" }, { at: "00:00", say: "lights out" }, { at: "06:45", say: "the bedroom lights come on" }];
  assert.deepEqual(says(planned(sched, {}, T0, TZ)), [["the lights dim", 21.5], ["lights out", 24], ["the bedroom lights come on", 30.75]]);
  assert.deepEqual(says(planned(sched, {}, T0 + 2 * H, TZ)), [["lights out", 24], ["the bedroom lights come on", 30.75], ["the lights dim", 45.5]], "past 9:30 it is tomorrow's");
});

test("an entry is left out when its automation is off, its mode is not on, or it is not its weekday", () => {
  const states = { ...sun, "automation.dim": { state: "off" }, "input_boolean.season": { state: "off" }, "automation.gone": { state: "unavailable" } };
  const sched = [{ at: "21:30", say: "the lights dim", entity: "automation.dim" }, { at: "21:40", say: "the tree comes on", when: "input_boolean.season" }, { at: "21:50", say: "x", entity: "automation.gone" },
    { at: "06:45", say: "the bedroom lights come on", days: ["mon", "tue", "wed", "thu", "fri"] }, { at: "07:00", say: "weekend", days: ["sat", "sun"] }, { at: "22:00", say: "the den lamp goes off", entity: "automation.den_lamp" }];
  const on = { ...states, "automation.den_lamp": { state: "on" } };
  assert.deepEqual(says(planned(sched, on, T0, TZ)), [["the den lamp goes off", 22], ["the bedroom lights come on", 30.75]]);
  // Friday 11 PM: Saturday morning's entry is the weekend one, not the weekday one.
  assert.deepEqual(says(planned(sched, on, T0 + 3 * DAY + 3 * H, TZ)).map((x) => x[0]), ["weekend", "the den lamp goes off"]);
  // N10: an automation the home does not have (deleted, renamed, mistyped) will not run, so it is not promised.
  assert.deepEqual(says(planned(sched, states, T0, TZ)), [["the bedroom lights come on", 30.75]]);
});

test("N1: sunset + 2 h is still to come after sunset, and sunrise + 1 h after sunrise", () => {
  // Today's sunset was at 4:30 PM, so the sun already points at tomorrow's; the same for this morning's 7:15 sunrise.
  const after = { "sun.sun": { state: "below_horizon", attributes: { next_setting: new Date((MID + DAY + 16.5 * H) * 1000).toISOString(), next_rising: new Date((MID + DAY + 7.25 * H) * 1000).toISOString() } } };
  const porch = [{ sun: "sunset", offset: 2 * H, say: "the porch light goes off" }];
  assert.deepEqual(says(planned(porch, after, MID + 17 * H, TZ)), [["the porch light goes off", 18.5]], "5 PM: 6:30 PM today");
  assert.deepEqual(says(planned(porch, after, MID + 18.6 * H, TZ)), [["the porch light goes off", 42.5]], "6:36 PM: tomorrow's");
  const blinds = [{ sun: "sunrise", offset: H, say: "the blinds open" }];
  assert.deepEqual(says(planned(blinds, after, MID + 7.5 * H, TZ)), [["the blinds open", 8.25]], "7:30 AM: 8:15 AM today");
  // A negative offset whose time has come before the sun's: tomorrow's, said once.
  const before = { "sun.sun": { state: "above_horizon", attributes: { next_setting: new Date((MID + 16.5 * H) * 1000).toISOString() } } };
  assert.deepEqual(says(planned([{ sun: "sunset", offset: -900, say: "the porch light comes on" }], before, MID + 16.4 * H, TZ)), [["the porch light comes on", 40.25]]);
});

test("N7: schedule times read with seconds", () => {
  assert.deepEqual(says(planned([{ at: "21:30:30", say: "the hall dims" }], {}, T0, TZ)), [["the hall dims", 21.5 + 30 / H]]);
});

test("sun entries use the next rise or set, moved by their offset", () => {
  const sched = [{ sun: "sunset", offset: -900, say: "the porch light comes on" }, { sun: "sunrise", offset: 0, say: "the lights go off" }];
  assert.deepEqual(says(planned(sched, sun, T0, TZ)), [["the lights go off", 30.9], ["the porch light comes on", 41.35]]);
  assert.deepEqual(planned(sched, {}, T0, TZ), [], "no sun in this home: nothing is promised");
});

const start = (entity, day, hour, more = {}) => ({ when: MID - day * DAY + hour * H, entity_id: entity, message: "started", name: "X", context_id: `${entity}-${day}-${hour}`, context_user_id: "u1", ...more });
const span = { from: T0 - 10 * DAY, to: T0 };

test("a move is learned from what a person starts at about the same time on enough days", () => {
  const rows = [];
  for (const d of [1, 2, 3, 5, 6, 8, 9]) rows.push(start("script.good_night", d, 22.6 + (d % 3) * 0.1));
  for (const d of [1, 4]) rows.push(start("script.movie", d, 20));                      // twice: no habit
  for (const d of [1, 2, 3, 4, 5, 6]) rows.push(start("script.any_time", d, 8 + d * 2.5)); // six days, never the same time
  const found = moves(rows, TZ, { "script.good_night": { say: "good night", does: "everything off" } }, () => false, span);
  assert.deepEqual(found.map((m) => [m.entity, m.name, m.does, m.days, m.of]), [["script.good_night", "good night", "everything off", 7, 10]]);
  assert.equal(about(MID + found[0].at) - MID, 22 * H + 40 * 60, "around 10:40 PM: the middle of its times, to five minutes");
});

test("only a person's own start counts: not a script a script runs, not a scene inside it, not the clock", () => {
  const rows = [];
  for (let d = 1; d <= 9; d++) {
    const ctx = `press-${d}`;
    rows.push(start("script.bedtime", d, 22, { context_id: ctx }));
    rows.push(start("script.lights_helper", d, 22.001, { context_id: ctx }));                                         // run by the first script
    rows.push({ when: MID - d * DAY + 22.002 * H, entity_id: "scene.night", state: "2026", context_id: ctx, context_user_id: "u1", context_domain: "script" }); // activated by the script
    rows.push(start("script.sunset_routine", d, 17.5, { context_user_id: undefined, context_event_type: "automation_triggered", context_source: "sun" })); // the clock
    rows.push(start("script.wall_button", d, 21, { context_user_id: undefined, context_event_type: "automation_triggered", context_source: "state of event.kitchen_button" }));
    rows.push({ when: MID - d * DAY + 19 * H, entity_id: "scene.movie", state: "2026", context_id: `s${d}`, context_user_id: "u1", context_domain: "scene" });       // tapped itself
    rows.push(start("script.job", d, 3.2 + 24, { context_id: `j${d}` }));                                               // a job with a person's token
  }
  const found = moves(rows, TZ, {}, (e) => e === "script.job", span);
  assert.deepEqual(found.map((m) => m.entity), ["scene.movie", "script.wall_button", "script.bedtime"]);
  // "of": the evenings on which that time of day lies inside the ten days read (7 PM on the first day was before them).
  assert.deepEqual(found.map((m) => [m.days, m.of]), [[9, 9], [9, 10], [9, 10]]);
});

test("today is not over: it neither counts for a habit nor against it", () => {
  const rows = [start("script.good_night", 0, 19.5)]; // tonight, early
  for (const d of [1, 2, 3]) rows.push(start("script.good_night", d, 22.5));
  const found = moves(rows, TZ, {}, () => false, { from: T0 - 3.5 * DAY, to: T0 });
  assert.deepEqual(found.map((m) => [m.days, m.of, m.at / H]), [[3, 3, 22.5]]);
  assert.equal(found[0].runs.length, 4, "but it is known to have been started today");
});

test("a move is offered around its time, not once it was made today, and not after “not tonight”", () => {
  const m = { entity: "script.good_night", name: "good night", at: 22.5 * H, days: 8, of: 10, runs: [MID - DAY + 22.4 * H] };
  const day = Math.round(MID / DAY);
  const near = (T, more) => usual([m], T, TZ, more).map((x) => (x.t - MID) / H);
  assert.deepEqual(near(MID + 20 * H), [22.5], "ahead of time it is on the way");
  assert.deepEqual(near(MID + 23.6 * H), [22.5]);
  assert.deepEqual(near(MID + 23.9 * H), [], "75 minutes later the moment has passed");
  assert.deepEqual(near(MID + 19 * H), [], "not yet in sight");
  assert.deepEqual(usual([{ ...m, runs: [MID + 22.2 * H] }], MID + 22.4 * H, TZ), [], "made today (by anyone, any way): no offer");
  assert.deepEqual(usual([{ ...m, runs: [MID + 3 * H] }], MID + 22.4 * H, TZ).length, 1, "a start at 3 AM belongs to yesterday's evening");
  assert.deepEqual(usual([m], MID + 22.4 * H, TZ, { skip: { "script.good_night": day } }), []);
  assert.deepEqual(usual([m], MID + DAY + 22.4 * H, TZ, { skip: { "script.good_night": day } }).length, 1, "asked again tomorrow");
});

test("the line names the soonest thing, but not what is offered already", async () => {
  const m = await at("A");
  assert.deepEqual(m.after().first, { say: "the lights dim", at: "9:30", entity: null });
  assert.deepEqual(m.after().soon.map((s) => s.say), ["the lights dim", "good night", "lights out"]);
  assert.equal(m.after(m.now + 2.2 * H).first.at, "around 10:40", "9:52 PM");
  assert.equal(m.after(m.now + 2.4 * H).offer.name, "good night", "10:04 PM: within 40 minutes of its time, it is offered");
  assert.equal(m.after(m.now + 2.4 * H).first.say, "lights out");
  const b = await at("B");
  assert.equal(b.after().offer.name, "good night");
  assert.equal(b.after(b.now, { "script.good_night": Math.round((b.now - 4 * H - (b.now - 4 * H - 6 * H) % DAY) / DAY) }).offer, null, "not tonight");
  const d = await at("D");
  assert.equal(d.after().first.at, "9:30 PM", "far away: say which half of the day");
});

test("N2: a script an automation ran is not a move, though the log hands it the user id of whoever set the automation off", () => {
  const rows = [];
  for (let d = 1; d <= 9; d++) {
    // The den TV was turned on from the app; an automation then ran the script (Home Assistant 2026.5 copies the user id).
    rows.push(start("script.movie_lights", d, 19.5, { context_event_type: "automation_triggered", context_source: "state of media_player.den_tv", context_domain: "automation" }));
    rows.push(start("script.wall_button", d, 21, { context_event_type: "automation_triggered", context_source: "state of event.hall_button" })); // a wall button, user id copied too
  }
  assert.deepEqual(moves(rows, TZ, {}, () => false, span).map((m) => m.entity), ["script.wall_button"]);
});

test("N9: starts on both sides of 4 AM are one habit", () => {
  const rows = [];
  for (let d = 1; d <= 9; d++) rows.push(start("script.early_shift", d, d % 2 ? 3 + 50 / 60 : 4 + 10 / 60));
  const found = moves(rows, TZ, {}, () => false, span);
  assert.deepEqual(found.map((m) => [m.entity, m.days, m.of]), [["script.early_shift", 9, 10]]);
  assert.ok(apartFrom4(found[0].at) <= 600, "around 4 AM");
  assert.equal(usual(found, MID + 3.5 * H, TZ).length, 1, "3:30 AM: on its way");
});
const apartFrom4 = (at) => { const d = Math.abs(at - 4 * H) % DAY; return Math.min(d, DAY - d); };

test("N8: a learned scene is called by its own name in the home, not by its entity id", () => {
  const rows = [];
  for (let d = 1; d <= 9; d++) rows.push({ when: MID - d * DAY + 18 * H, entity_id: "scene.den_relax_2", state: "2026", context_id: `s${d}`, context_user_id: "u1", context_domain: "scene" });
  assert.equal(moves(rows, TZ, {}, () => false, span)[0].name, "den relax 2", "with nothing better: the id");
  assert.equal(moves(rows, TZ, {}, () => false, span, (e) => (e === "scene.den_relax_2" ? "Den reading" : null))[0].name, "Den reading");
  assert.equal(moves(rows, TZ, { "scene.den_relax_2": "quiet time" }, () => false, span, () => "Den reading")[0].name, "quiet time", "the options' own word wins");
});

test("N5 + N8: moves are counted over the days the log still holds, and named as the home names them", async () => {
  const rows = [];
  for (let d = 1; d <= 4; d++) rows.push(start("script.good_night", d, 22.5));
  for (let d = 1; d <= 9; d++) rows.push({ when: MID - d * DAY + 18 * H, entity_id: "scene.den_relax_2", state: "2026", context_id: `s${d}`, context_user_id: "u1", context_domain: "scene" });
  const hass = {
    config: { time_zone: TZ }, entities: {},
    states: { "script.good_night": { state: "off", attributes: { friendly_name: "Good night" } }, "scene.den_relax_2": { state: "2026", attributes: { friendly_name: "Den reading" } } },
    callWS: async (m) => (m.type === "logbook/get_events" ? rows.filter((r) => m.entity_ids.includes(r.entity_id)) : {}),
  };
  const found = { excluded: () => false };
  const kept4 = await learnMoves(hass, clean({}), found, T0, T0 - 4.2 * DAY); // the recorder keeps four days
  assert.deepEqual(kept4.map((m) => [m.entity, m.name, m.days, m.of]), [["scene.den_relax_2", "Den reading", 4, 4], ["script.good_night", "Good night", 4, 4]]);
  const all = await learnMoves(hass, clean({}), found, T0, null); // not known: the ten days asked for
  assert.deepEqual(all.map((m) => [m.entity, m.days, m.of]), [["scene.den_relax_2", 9, 9], ["script.good_night", 4, 10]]);
});

test("N4: “usually back around” only when that is within the next hours, never an evening's habit at 1 AM", () => {
  // Alex comes home around 5:30 PM on ordinary days, and has been out since 8 AM yesterday.
  const now = NOW + 1 * H + 40 * 60; // Wednesday 1:10 AM
  const home = (t) => daily(t, 8, 17.5, "not_home", "home", { skip: (k) => k < 1 });
  const out = (t, at) => tiny({ now: t, things: { "person.alex": ["Alex", null, {}, "not_home", at] }, history: { "person.alex": [...home(t), [at, "not_home"]] } });
  const left = NOW - 15.5 * H; // Tuesday 8:00 AM
  const night = out(now, left);
  assert.equal(next(night.world, now, { h12: true }).first, null, "1:10 AM: nothing about 5:30");
  const noon = NOW + 12 * H; // Wednesday 11:30 AM, still out since Tuesday morning
  const day = out(noon, left);
  assert.deepEqual(next(day.world, noon, { h12: true }).first, { say: "Alex is usually back", at: "around 5:30", entity: "person.alex" });
});

// ---- Habits from everything a person does by hand ---------------------------------------------------------------
/** A thing's own change in the log: by a person in the app (domain: the service that was called), unless more says otherwise. */
const turn = (entity, day, hour, state = "on", more = {}) => ({ when: MID - day * DAY + hour * H, entity_id: entity, state, context_id: `${entity}-${day}-${hour}`, context_user_id: "u1", context_domain: entity.split(".")[0], context_service: "turn_on", ...more });

test("a thing switched on by hand at about the same time is a move too: a switch, a player set playing, a blind opened", () => {
  const rows = [];
  for (let d = 1; d <= 8; d++) {
    rows.push(turn("switch.coffee", d, 6.75), turn("switch.coffee", d, 7.5, "off"));
    rows.push(turn("media_player.radio", d, 7, "playing"), turn("media_player.radio", d, 7.6, "paused"));
    rows.push(turn("cover.blind", d, 7.2, "open"), turn("cover.blind", d, 21, "closed"));
    rows.push(turn("fan.attic", d, 14, "on", { context_user_id: undefined, context_event_type: "automation_triggered", context_source: "time" })); // the clock
    rows.push(turn("light.porch", d, 18, "on", { context_domain: "script" }));                                                                 // a script the person ran switched it
    rows.push(turn("switch.heater", d, 22, "off"));                                                                                             // switched off every night: nothing to start
    rows.push(turn("input_boolean.guests", d, 9, "on", { context_domain: "homeassistant" }));                                                  // the generic "turn on"
  }
  const found = moves(rows, TZ, {}, () => false, span, (e) => ({ "switch.coffee": "Coffee maker" }[e] || null));
  assert.deepEqual(found.map((m) => [m.entity, m.name, m.at / H, m.days, m.hands]), [["switch.coffee", "Coffee maker", 6.75, 8, 8], ["media_player.radio", "radio", 7, 8, 8], ["cover.blind", "blind", 7.2, 8, 8], ["input_boolean.guests", "guests", 9, 8, 8]]);
});

test("a thing switched on and off again within the minute was a slip of the finger, not a start", () => {
  const rows = [];
  for (let d = 1; d <= 8; d++) rows.push(turn("switch.lamp", d, 20), turn("switch.lamp", d, 20.01, "off")); // 36 seconds
  assert.deepEqual(moves(rows, TZ, {}, () => false, span), []);
  for (let d = 1; d <= 8; d++) rows.push(turn("switch.lamp", d, 20.05)); // ...and then on for good
  assert.deepEqual(moves(rows, TZ, {}, () => false, span).map((m) => [m.entity, m.days, m.hands]), [["switch.lamp", 8, 8]]);
  // A thing that drops off the network for a moment did not switch off.
  const drop = [];
  for (let d = 1; d <= 8; d++) drop.push(turn("switch.pump", d, 8), turn("switch.pump", d, 8.005, "unavailable"));
  assert.equal(moves(drop, TZ, {}, () => false, span).length, 1);
});

test("whose habit: a thing that is plainly somebody else's is not offered on this screen", () => {
  const rows = [];
  for (let d = 1; d <= 8; d++) {
    rows.push(turn("switch.alex_lamp", d, 22, "on", { context_user_id: "u2" }));
    rows.push(turn("switch.kettle", d, 7, "on", { context_user_id: d % 2 ? "u1" : "u2" }));
    rows.push(start("script.good_night", d, 22.5, { context_user_id: "u2" }));
  }
  rows.push(turn("switch.alex_lamp", 3, 22.1, "on", { context_user_id: "u1" })); // once, as a favour
  const found = moves(rows, TZ, {}, () => false, span);
  assert.deepEqual(found.find((m) => m.entity === "switch.alex_lamp").by, { u2: 8, u1: 1 });
  const seen = (me) => mine(found, me).map((m) => m.entity.split(".")[1]);
  assert.deepEqual(seen("u1"), ["kettle", "good_night"], "not the lamp; a script is the household's, as before");
  assert.deepEqual(seen("u2"), ["kettle", "alex_lamp", "good_night"]);
  assert.deepEqual(seen(null), ["kettle", "alex_lamp", "good_night"], "a screen of nobody's: everything");
  assert.deepEqual(seen("u3"), ["good_night"], "someone who started neither: only what is the household's");
  // usual() asks the same.
  const near = (me) => usual(found, MID + 21.8 * H, TZ, { me }).map((m) => m.entity);
  assert.deepEqual(near("u1"), ["script.good_night"]); assert.deepEqual(near("u2"), ["switch.alex_lamp", "script.good_night"]);
});

test("nothing is offered that is on already, or that stands in a room where nothing is switched", () => {
  const m = tiny({ areas: { den: "Den" }, now: T0, things: { "person.sam": ["Sam", null, {}, "home", T0 - H], "switch.lamp": ["Den lamp", "den", {}, "off"], "media_player.radio": ["Radio", "den", { device_class: "speaker" }, "idle"], "script.night": ["Night", null, {}, "off"] } });
  const found = [{ entity: "switch.lamp", name: "Den lamp", at: 20.2 * H, days: 8, of: 10, runs: [], by: {}, hands: 8 }, { entity: "media_player.radio", name: "Radio", at: 20.3 * H, days: 8, of: 10, runs: [], by: {}, hands: 8 }, { entity: "script.night", name: "Night", at: 20.4 * H, days: 8, of: 10, runs: [], by: {}, hands: 8 }];
  const offered = (states = {}, more = {}) => { for (const [e, s] of Object.entries(states)) m.world.states[e] = { ...m.world.states[e], state: s }; return next(m.world, T0 + 0.2 * H, { found, ...more }).soon.filter((x) => x.kind === "usual").map((x) => x.entity).concat(next(m.world, T0 + 0.2 * H, { found, ...more }).offer?.entity || []); };
  assert.deepEqual(new Set(offered()), new Set(["switch.lamp", "media_player.radio", "script.night"]));
  assert.deepEqual(new Set(offered({ "switch.lamp": "on", "media_player.radio": "playing", "script.night": "on" })), new Set(["script.night"]), "a script that runs can still be started");
  assert.deepEqual(new Set(offered({ "switch.lamp": "off", "media_player.radio": "paused" }, { kept: (e) => e === "switch.lamp" })), new Set(["media_player.radio", "script.night"]));
});

test("what habits are learned from: what a person may switch on, never a way into the house, a device's setting or a part of a bed", () => {
  const m = tiny({
    areas: { den: "Den", garage: "Garage" }, device: { "light.strip": "strip", "light.strip_1": "strip", "light.strip_2": "strip", "climate.bed": "bed", "fan.bed": "bed" }, devices: { strip: { name: "Strip" }, bed: { name: "Bed" } }, platform: { "media_player.account": "spotify" },
    options: { exclude: ["switch.virtual_*"], water_valve: "switch.water", locks: { "binary_sensor.side_door": "switch.side_latch" } },
    things: {
      "switch.coffee": ["Coffee maker", "den", {}, "off"], "input_boolean.guests": ["Guests", null, {}, "off"], "fan.attic": ["Attic fan", null, {}, "off"], "humidifier.den": ["Humidifier", "den", {}, "off"],
      "media_player.radio": ["Radio", "den", {}, "idle"], "media_player.account": ["Account", null, {}, "idle"], "cover.blind": ["Den blind", "den", { device_class: "blind" }, "closed"],
      "light.den": ["Den lamp", "den", {}, "off"], "light.all": ["All lights", null, { entity_id: ["light.den"] }, "off"], "light.strip": ["Strip", "den", {}, "off"], "light.strip_1": ["Strip segment 1", "den", {}, "off"], "light.strip_2": ["Strip segment 2", "den", {}, "off"],
      "cover.garage": ["Garage door", "garage", { device_class: "garage" }, "closed"], "cover.gate": ["Drive gate", null, {}, "closed"], "lock.front": ["Front door", null, {}, "locked"],
      "switch.water": ["Main water", null, {}, "on"], "switch.side_latch": ["Side latch", null, {}, "off"], "binary_sensor.side_door": ["Side door", null, { device_class: "lock" }, "off"],
      "climate.bed": ["Bed", "den", { hvac_modes: ["off", "heat"] }, "off"], "fan.bed": ["Bed blower", "den", {}, "off"], "cover.roof": ["Roof window", "den", { device_class: "window" }, "closed"],
      "switch.virtual_1": ["Virtual", null, {}, "off"], "switch.led": ["Indicator light", null, {}, "off"], "switch.hidden": ["Hidden", null, {}, "off"], "climate.home": ["Thermostat", null, {}, "heat"], "sensor.x": ["X", null, {}, "1"],
    },
  });
  m.home.entities["switch.led"].entity_category = "config"; m.home.entities["switch.hidden"].hidden = true;
  const hass = { states: m.home.states, entities: m.home.entities };
  assert.deepEqual(startable(hass, m.opts, m.found).sort(), ["cover.blind", "fan.attic", "humidifier.den", "input_boolean.guests", "light.all", "light.den", "light.strip", "media_player.radio", "switch.coffee"]);
});

test("learned from the home's log: a switch by its own name, and only once per six hours", async (t) => {
  const kept = new Map();
  globalThis.localStorage = { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)) };
  t.after(() => { delete globalThis.localStorage; });
  const rows = [];
  for (let d = 1; d <= 8; d++) rows.push(turn("switch.coffee", d, 6.75), turn("switch.coffee", d, 7.5, "off"), turn("light.kitchen", d, 17), turn("light.desk_lamp", d, 19));
  let asked = 0;
  const hass = {
    config: { time_zone: TZ }, entities: {},
    states: { "switch.coffee": { state: "off", attributes: { friendly_name: "Coffee maker" } }, "lock.front": { state: "locked", attributes: {} }, "light.kitchen": { state: "off", attributes: { friendly_name: "Kitchen", entity_id: ["light.k1", "light.k2"] } }, "light.desk_lamp": { state: "off", attributes: { friendly_name: "Desk lamp", entity_id: ["light.d1"] } } },
    callWS: async (q) => { asked++; assert.deepEqual(q.entity_ids, ["switch.coffee", "light.kitchen", "light.desk_lamp"]); return rows; },
  };
  const found = { excluded: () => false, units: [], cls: () => undefined };
  const got = await learnMoves(hass, clean({}), found, T0, null);
  assert.deepEqual(got.map((x) => [x.entity, x.name, x.days, x.by]), [["switch.coffee", "Coffee maker", 8, { u1: 8 }], ["light.kitchen", "Kitchen lights", 8, { u1: 8 }], ["light.desk_lamp", "Desk lamp", 8, { u1: 8 }]], "a light called after its room alone says what it is");
  assert.deepEqual((await learnMoves(hass, clean({}), found, T0 + 60, null)).map((x) => [x.entity, x.by]), [["switch.coffee", { u1: 8 }], ["light.kitchen", { u1: 8 }], ["light.desk_lamp", { u1: 8 }]], "kept, with whose it is");
  assert.equal(asked, 1);
  assert.deepEqual(await learnMoves(hass, clean({ learn_moves: false }), found, T0, null), []);
});
