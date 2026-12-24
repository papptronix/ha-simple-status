// The app: the card where there is no screen, against a made-up Home Assistant (its websocket and its REST API).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { run } from "../app/main.js";
import { cardIn } from "../app/find.js";
import { entitiesOf, House } from "../app/house.js";
import { Link, Refused } from "../app/link.js";
import { makeHome, OPTIONS } from "../demo/home.js";

const real = Date.now.bind(Date), TOKEN = "made-up-token";
const until = async (ok, what = "it", ms = 8000) => { for (const t0 = real(); real() - t0 < ms; ) { if (ok()) return; await new Promise((r) => setTimeout(r, 15)); } assert.fail(`${what} did not happen in ${ms} ms`); };
const page = (card = { ...OPTIONS, grid_options: { columns: "full" } }) => ({ views: [{ title: "Now", sections: [{ cards: [{ type: "vertical-stack", cards: [{ type: "markdown", content: "x" }, card] }] }] }] });

/** A made-up Home Assistant at one of the demo's moments. Its clock is the moment's (and runs on from there). */
function fake(key, { dashboards = { home: page() }, token = TOKEN, slow = 0 } = {}) {
  const made = makeHome(key), t0 = real();
  Date.now = () => made.now * 1000 + (real() - t0);
  const ha = { made, sockets: [], posts: [], asked: [], other: [], down: false, sensor: null };
  const compact = () => ({ entity_categories: { 0: "config", 1: "diagnostic" }, entities: Object.values(made.hass.entities).map((e) => ({ ei: e.entity_id, pl: "demo", lb: e.labels || [], ...(e.device_id ? { di: e.device_id } : {}), ...(e.area_id ? { ai: e.area_id } : {}), ...(e.hidden ? { hb: true } : {}), ...(e.entity_category ? { ec: e.entity_category === "config" ? 0 : 1 } : {}) })) });
  ha.Socket = class {
    constructor(url) { this.url = url; this.live = true; this.subs = new Map(); ha.sockets.push(this); this._out({ type: "auth_required" }); }
    _out(m) { setTimeout(() => { if (this.live) this.onmessage?.({ data: JSON.stringify(m) }); }, 0); }
    close() { if (!this.live) return; this.live = false; setTimeout(() => this.onclose?.({}), 0); }
    send(text) {
      const m = JSON.parse(text), ok = (result = null) => this._out({ id: m.id, type: "result", success: true, result }), no = (code, message = code) => this._out({ id: m.id, type: "result", success: false, error: { code, message } });
      if (m.type === "auth") return this._out(m.access_token === token ? { type: "auth_ok", ha_version: "2026.2.0" } : { type: "auth_invalid", message: "Invalid access token" });
      ha.asked.push(m.type);
      if (m.type === "ping") return ha.deaf ? null : this._out({ id: m.id, type: "pong" });
      if (m.type === "subscribe_events") { this.subs.set(m.event_type, m.id); return ok(); }
      if (m.type === "get_states") return ok(Object.values(made.hass.states));
      if (m.type === "config/entity_registry/list_for_display") return ok(compact());
      if (m.type === "config/device_registry/list") return ok(Object.entries(made.hass.devices).map(([id, d]) => ({ id, ...d })));
      if (m.type === "config/area_registry/list") return ok(Object.values(made.hass.areas));
      if (m.type === "get_config") return ok({ ...made.hass.config, state: ha.state || "RUNNING", language: "en", unit_system: { temperature: "°F" } });
      if (m.type === "lovelace/dashboards/list") return ok(Object.keys(dashboards).map((url_path) => ({ url_path, mode: "storage" })));
      if (m.type === "lovelace/config") return ha.unread ? no("unknown_error", "It could not be read") : dashboards[m.url_path] ? ok(dashboards[m.url_path]) : no("config_not_found");
      if (["history/history_during_period", "logbook/get_events", "media_source/browse_media"].includes(m.type)) return new Promise((r) => setTimeout(r, slow)).then(() => made.hass.callWS(m)).then(ok, (e) => no("unknown_error", String(e?.message || e))); // (slow: a recorder that takes its time)
      ha.other.push(m); return no("unknown_command");
    }
  };
  /** A thing changes state now: every screen that listens hears it. */
  ha.change = (e, state) => {
    const was = made.hass.states[e], iso = new Date(Date.now()).toISOString(), now = { ...was, state, last_changed: iso, last_updated: iso };
    made.hass.states = { ...made.hass.states, [e]: now };
    for (const s of ha.sockets) if (s.live && s.subs.has("state_changed")) s._out({ id: s.subs.get("state_changed"), type: "event", event: { event_type: "state_changed", data: { entity_id: e, old_state: was, new_state: now } } });
  };
  ha.fire = (type, data = {}) => { for (const s of ha.sockets) if (s.live && s.subs.has(type)) s._out({ id: s.subs.get(type), type: "event", event: { event_type: type, data } }); };
  ha.fetch = async (url, init) => {
    if (ha.down) throw new Error("fetch failed");
    ha.posts.push({ url, auth: init.headers.Authorization, method: init.method, body: JSON.parse(init.body) });
    ha.sensor = JSON.parse(init.body);
    return { ok: true, status: 200 };
  };
  ha.run = (more = {}) => { ha.log = []; const app = run({ url: "ws://ha.test/api/websocket", api: "http://ha.test/api", token: TOKEN, Socket: ha.Socket, fetch: ha.fetch, settle: 0, again: [0.05], log: (m) => ha.log.push(m), ...more }); running.push(app); return app; };
  return ha;
}
const running = [];
test.afterEach(async () => { for (const a of running.splice(0)) await a.stop(false); Date.now = real; }); // (a test that failed leaves nothing running)

test("the app writes one sensor that says what the card says: the sentence, who is home, the proof, what comes next", async () => {
  const ha = fake("A"), app = ha.run();
  const r = await app.ready;
  await until(() => ha.sensor, "the sensor");
  assert.equal(ha.posts[0].url, "http://ha.test/api/states/sensor.simple_status");
  assert.deepEqual([ha.posts[0].method, ha.posts[0].auth], ["POST", `Bearer ${TOKEN}`]);
  assert.equal(ha.sensor.state, "All is well.");
  assert.deepEqual(Object.keys(ha.sensor.attributes), ["friendly_name", "icon", "tone", "people", "detail", "next"]);
  assert.deepEqual([ha.sensor.attributes.friendly_name, ha.sensor.attributes.icon, ha.sensor.attributes.tone, ha.sensor.attributes.people], ["Simple Status now", "mdi:check-circle-outline", "calm", "Everyone home"]);
  assert.match(ha.sensor.attributes.detail, /^Locked · Closed/);
  assert.equal(ha.sensor.attributes.next, "The lights dim at 9:30", "from the card's own options on the dashboard");
  assert.equal(r.state, "All is well.");
  assert.ok(ha.log.some((l) => /^Following the card on home\.$/.test(l)), ha.log.join(" | "));
  await new Promise((ok) => setTimeout(ok, 400));
  assert.equal(ha.posts.length, 1, "written once: not again while nothing changes");
  await app.stop();
  assert.deepEqual(ha.other, [], "nothing was asked of Home Assistant but to read");
  assert.ok(!ha.asked.includes("call_service") && !ha.asked.includes("auth/sign_path"));
});

test("a change in the house is heard and written; danger at once, with its own tone and icon", async () => {
  const ha = fake("A"), app = ha.run({ settle: 300 });
  await app.ready;
  await until(() => ha.sensor?.state === "All is well.", "the calm sentence");
  const leak = Object.keys(ha.made.hass.states).find((e) => ha.made.hass.states[e].attributes.device_class === "moisture");
  const t = real();
  ha.change(leak, "on");
  await until(() => ha.sensor.attributes.tone === "alarm", "the alarm");
  assert.ok(real() - t < 300 + 250 + 200, "not held back like a calm sentence");
  assert.match(ha.sensor.state, /^Water /);
  assert.equal(ha.sensor.attributes.icon, "mdi:alert");
  ha.change(leak, "off");
  await until(() => ha.sensor.attributes.tone !== "alarm", "the all-clear");
  assert.equal(ha.sensor.state, "All is well.");
  await app.stop();
});

test("nobody home: what happened, and who is out; a loose end keeps its reason", async () => {
  const e = fake("E"), app = e.run();
  await app.ready;
  await until(() => e.sensor?.state === "2 visits, a package.", "the trip's sentence");
  assert.match(e.sensor.attributes.people, /^Out since /);
  assert.match(e.sensor.attributes.detail, /^Secure · Safe/);
  await app.stop();
  const b = fake("B"), app2 = b.run();
  await app2.ready;
  await until(() => b.sensor?.attributes.tone === "note", "the loose end");
  assert.equal(b.sensor.attributes.icon, "mdi:alert-circle-outline");
  assert.ok(b.sensor.attributes.detail.length > 0);
  assert.doesNotMatch(b.sensor.state, /\d+ (?:h|min)\b/);
  await app2.stop();
});

test("the card's options come from the dashboard: any card found, the one asked for, and anew when a dashboard is saved", async () => {
  // No card anywhere: the card's own defaults, and it says so.
  const none = fake("A", { dashboards: { home: { views: [{ cards: [{ type: "markdown" }] }] } } }), a = none.run();
  await a.ready;
  await until(() => none.sensor, "the sensor");
  assert.doesNotMatch(none.sensor.attributes.next, /lights dim/, "no schedule was given: only what the people here usually do");
  assert.ok(none.log.some((l) => /^No Simple Status card on a dashboard yet/.test(l)));
  await a.stop();
  // Two dashboards with a card: the first by itself, the other when asked for.
  const plain = { type: "custom:simple-status-card", schedule: [{ at: "22:15", say: "the porch light goes off" }] };
  const two = fake("A", { dashboards: { home: page(), garden: page(plain) } }), b = two.run({ dashboard: "/garden/" });
  await b.ready;
  await until(() => two.sensor, "the sensor");
  assert.equal(two.sensor.attributes.next, "The porch light goes off at 10:15");
  assert.ok(two.log.some((l) => l === "Following the card on garden."));
  await b.stop();
  // Saved anew: followed without a restart.
  const dash = { home: page() }, ha = fake("A", { dashboards: dash }), c = ha.run();
  await c.ready;
  await until(() => ha.sensor?.attributes.next === "The lights dim at 9:30", "the first options");
  dash.home = page({ ...OPTIONS, schedule: [{ at: "20:45", say: "the blinds close" }] });
  ha.fire("lovelace_updated", { url_path: "home" });
  await until(() => ha.sensor.attributes.next === "The blinds close at 8:45", "the new options", 12000);
  // A dashboard that cannot be read for a moment is not a home without the card: what was read holds.
  ha.unread = true;
  const asked = ha.asked.length;
  ha.fire("lovelace_updated", { url_path: "home" });
  await until(() => ha.asked.slice(asked).includes("lovelace/config"), "the dashboards asked again", 12000);
  await new Promise((ok) => setTimeout(ok, 300));
  assert.equal(ha.sensor.attributes.next, "The blinds close at 8:45");
  assert.ok(!ha.log.some((l) => /^No Simple Status card/.test(l)));
  ha.unread = false;
  dash.home = page({ ...OPTIONS, schedule: [{ at: "22:05", say: "the gate locks" }] });
  ha.fire("lovelace_updated", { url_path: "home" });
  await until(() => ha.sensor.attributes.next === "The gate locks at 10:05", "the options once it can be read again", 12000);
  await c.stop();
});

test("a line that closes is opened again, the house is read anew, and the sensor is written again (a restarted Home Assistant has forgotten it)", async () => {
  const ha = fake("A"), app = ha.run();
  await app.ready;
  await until(() => ha.posts.length === 1, "the first writing");
  ha.sensor = null; // Home Assistant restarts: the sensor is gone
  ha.sockets[0].close();
  await until(() => ha.sockets.length === 2 && ha.sensor, "the second line and writing", 12000);
  assert.equal(ha.sensor.state, "All is well.");
  assert.ok(ha.log.some((l) => /closed/.test(l)));
  // What changed meanwhile is read with the house.
  await app.stop();
});

test("stopping says that the sensor no longer speaks; a token that is refused is never tried twice", async () => {
  const ha = fake("A"), app = ha.run();
  await app.ready;
  await until(() => ha.sensor?.state === "All is well.", "the sensor");
  await app.stop();
  assert.equal(ha.sensor.state, "unavailable");
  assert.equal(ha.sensor.attributes.friendly_name, "Simple Status now", "the name it had while it spoke: not the bare one of the card's update entry");
  // Stopped in the very moment a sentence is on its way: that sentence does not arrive after the goodbye and stand for good.
  const slow = fake("A"), quick = slow.fetch;
  slow.fetch = (u, i) => new Promise((ok) => setTimeout(ok, 120)).then(() => quick(u, i));
  const c = slow.run();
  await c.ready;
  await c.stop();
  assert.deepEqual(slow.posts.map((p) => p.body.state), ["All is well.", "unavailable"]);
  const bad = fake("A", { token: "another" }), b = bad.run();
  await until(() => bad.log.some((l) => /does not accept the token/.test(l)), "the refusal");
  await b.refused; // (whoever runs it is told, and ends it)
  await new Promise((ok) => setTimeout(ok, 400));
  assert.equal(bad.sockets.length, 1, "asked once");
  assert.equal(bad.posts.length, 0);
  await b.stop();
});

test("stopped in the middle of a reading, it leaves nothing running", async () => {
  // (A reading that fails is asked again later: not by a card that has been taken down, or the app would never end.)
  const ha = fake("A", { slow: 300 }), app = ha.run();
  await until(() => ha.asked.includes("history/history_during_period"), "the reading under way");
  await app.stop(false);
  await new Promise((ok) => setTimeout(ok, 600)); // the answers come to a line that is closed
  assert.equal(process.getActiveResourcesInfo().filter((r) => r === "Timeout").length, 0, "no timer is left to keep it alive");
});

test("what the card keeps on a device is kept in a file, and found again", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "simple-status-"));
  try {
    const ha = fake("E"), app = ha.run({ dir });
    await app.ready;
    localStorage.setItem("simple-status-seen", "123");
    await app.stop();
    assert.equal(JSON.parse(readFileSync(path.join(dir, "kept.json"), "utf8"))["simple-status-seen"], "123");
    const again = fake("E"), app2 = again.run({ dir });
    await app2.ready;
    assert.equal(localStorage.getItem("simple-status-seen"), "123");
    await app2.stop();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("dry: everything is read and said, nothing is written", async () => {
  const ha = fake("A"), app = ha.run({ dry: true });
  const r = await app.ready;
  assert.equal(r.state, "All is well.");
  await new Promise((ok) => setTimeout(ok, 300));
  await app.stop();
  assert.equal(ha.posts.length, 0);
});

test("the house is read only: a service call and anything that is not a reading are refused before they reach Home Assistant", async () => {
  const sent = [], link = { open: true, ask: (m) => { sent.push(m.type); return Promise.resolve([]); }, hear: async () => {} };
  const h = new House(link), hass = h.hass();
  await assert.rejects(hass.callService("lock", "unlock", { entity_id: "lock.front_door" }), /only reads/);
  for (const type of ["call_service", "config/entity_registry/update", "fire_event", "input_text/create", "lovelace/config/save"]) await assert.rejects(hass.callWS({ type }), /only reads/);
  assert.deepEqual(await hass.callWS({ type: "auth/sign_path", path: "/api/x" }), { path: "" }, "no picture is shown, so none is signed");
  await hass.callWS({ type: "logbook/get_events" }); await hass.callWS({ type: "history/history_during_period" });
  assert.deepEqual(sent, ["logbook/get_events", "history/history_during_period"]);
  assert.equal(h.hass(false).connected, false);
});

test("the registry as dashboards get it, and the card on a dashboard however deep it sits", () => {
  const e = entitiesOf({ entity_categories: { 0: "config", 1: "diagnostic" }, entities: [{ ei: "light.den", pl: "hue", lb: ["a"], di: "d1", ai: "den", en: "Den" }, { ei: "sensor.den_battery", pl: "hue", lb: [], ec: 1, hb: true }] });
  assert.deepEqual([e["light.den"].device_id, e["light.den"].area_id, e["light.den"].labels, e["light.den"].platform, e["light.den"].entity_category, e["light.den"].hidden], ["d1", "den", ["a"], "hue", undefined, undefined]);
  assert.deepEqual([e["sensor.den_battery"].entity_category, e["sensor.den_battery"].hidden], ["diagnostic", true]);
  assert.deepEqual(cardIn({ views: [{ badges: [], sections: [{ cards: [{ type: "conditional", card: { type: "custom:simple-status-card", height: "600px", grid_options: { columns: 12 }, visibility: [], exclude: ["a.*"] } }] }] }] }), { height: "600px", exclude: ["a.*"] });
  assert.equal(cardIn({ views: [{ cards: [{ type: "entities", entities: ["light.den"] }] }] }), null);
  assert.equal(cardIn({ strategy: { type: "original-states" } }), null);
  assert.deepEqual(cardIn({ views: [{ footer: { card: { type: "custom:simple-status-card" } } }] }), {});
});

test("a line that has gone silent is closed; a refusal is told apart from a line that cannot be had", async () => {
  const ha = fake("A");
  const l = new Link("ws://ha.test/api/websocket", TOKEN, { Socket: ha.Socket, ping: 40, pong: 60 });
  await l.connect();
  assert.equal(l.version, "2026.2.0");
  assert.equal((await l.ask({ type: "get_config" })).state, "RUNNING");
  await assert.rejects(l.ask({ type: "lovelace/config", url_path: "nowhere" }), (e) => e.code === "config_not_found");
  ha.deaf = true; // (it stops answering)
  await Promise.race([l.closed, new Promise((_, no) => setTimeout(() => no(new Error("still open")), 2000))]);
  assert.equal(l.open, false);
  await assert.rejects(l.ask({ type: "get_config" }), /Not connected/);
  await assert.rejects(new Link("ws://ha.test/api/websocket", "wrong", { Socket: ha.Socket }).connect(), Refused);
  const dead = class { constructor() { setTimeout(() => this.onclose?.({}), 0); } close() {} send() {} };
  await assert.rejects(new Link("ws://nowhere.test", TOKEN, { Socket: dead }).connect(), (e) => !(e instanceof Refused));
});
