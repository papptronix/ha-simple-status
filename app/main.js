// Simple Status where there is no screen: the card itself runs here, reads the house over Home Assistant's websocket
// as it does on a dashboard, and what it says is written to one sensor. It never calls a service: it only reads.
import { remember } from "./dom.js"; // (first: the card wants a page to stand on)
import { VERSION } from "../src/card.js";
import { options as cardOptions } from "./find.js";
import { House } from "./house.js";
import { Link, Refused } from "./link.js";
import { mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export { VERSION };
const ICON = { calm: "mdi:check-circle-outline", note: "mdi:alert-circle-outline", alarm: "mdi:alert" };
/** What the sensor is called in lists. Not the bare "Simple Status": the update entry that HACS makes for the card is
 * called so, and in a phone's widget list the two could not be told apart (one says the sentence, the other "Off"). */
const NAME = "Simple Status now";

const AGAIN = [5, 10, 20, 40, 60]; // seconds before the line is tried again
const SETTLE = 2000; // ms: a sentence is written once it has stood this long (while the house is being read, one may stand for a moment only). Danger is written at once.
const short = (s, n = 255) => (s.length > n ? `${s.slice(0, n - 1)}…` : s); // a state holds 255 characters

/**
 * Run until stop() is called.
 * url: ws://…/api/websocket; api: http://…/api; token: for both. sensor: the entity that is written.
 * dashboard: the address of the dashboard whose card is followed ("": the first that has one). dir: where what the
 * card keeps on a device is kept (null: only in memory). dry: say it in the log, write nothing. again: seconds before
 * the line is tried again, one after the other. settle: ms a sentence must stand before it is written.
 * said(report): called with each report (for tests). -> { stop(), ready: resolves at the first report, refused: resolves when the token is not taken }
 */
export function run({ url, api, token, sensor = "sensor.simple_status", dashboard = "", dir = null, dry = false, log = () => {}, said = () => {}, Socket = globalThis.WebSocket, fetch = globalThis.fetch, again = AGAIN, settle = SETTLE } = {}) {
  const file = dir ? path.join(dir, "kept.json") : null;
  let had = {}; if (file) try { had = JSON.parse(readFileSync(file, "utf8")); } catch (_) { /* nothing kept yet */ }
  let writing = null, unsaved = null;
  const keep = () => { clearTimeout(writing); writing = null; if (!unsaved) return; const all = unsaved; unsaved = null; try { mkdirSync(dir, { recursive: true }); writeFileSync(`${file}.new`, JSON.stringify(all)); renameSync(`${file}.new`, file); } catch (e) { log(`Could not keep ${file}: ${e.message}`); } };
  remember(had, (all) => { if (!file) return; unsaved = all; if (!writing) { writing = setTimeout(keep, 2000); writing.unref?.(); } });

  const card = new (customElements.get("simple-status-card"))();
  let stopped = false, link = null, house = null, last = null, sent = "", sending = false, owed = false, flight = null, retry = null, calm = null, opts = null, first, gaveUp, timer = null, looking = null;
  const ready = new Promise((ok) => { first = ok; }), refused = new Promise((ok) => { gaveUp = ok; });

  const bodyOf = (r) => JSON.stringify({ state: short(r.state), attributes: { friendly_name: NAME, icon: ICON[r.tone] || ICON.calm, tone: r.tone, people: r.people, detail: r.detail, next: r.next } });
  const post = (body, wait = 15000) => fetch(`${api}/states/${sensor}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(wait) }).then((r) => { if (!r.ok) throw new Error(`Home Assistant answered ${r.status}`); });
  /** Write the sensor: the newest report, one request at a time, tried again while the line is open. force: also when it is what was written last. */
  async function write(force = false) {
    if (!last || stopped) return;
    if (sending) { owed ||= force; return; } // (looked at again when the one under way is done)
    const body = bodyOf(last);
    if (body === sent && !force) return;
    if (dry) { sent = body; return; }
    sending = true; clearTimeout(retry);
    let done = false;
    try { await (flight = post(body)); sent = body; done = true; } catch (e) { log(`Could not write ${sensor}: ${e.message}`); }
    sending = false; flight = null;
    if (stopped) return;
    if (!done) { if (link?.open) { retry = setTimeout(() => write(true), 5000); retry.unref?.(); } return; }
    const more = owed; owed = false;
    if (more || bodyOf(last) !== sent) write(more); // a newer one came meanwhile
  }
  card.addEventListener("simple-status-report", (e) => {
    last = e.detail;
    log(`${last.state}${[last.people, last.detail, last.next].filter(Boolean).map((x) => `  ·  ${x}`).join("")}`);
    said(last); first(last);
    clearTimeout(calm);
    if (last.tone === "alarm" || !settle) write(); else { calm = setTimeout(write, settle); calm.unref?.(); }
  });

  /** The options of the card on the dashboards: read at the start, and again when a dashboard is saved. */
  async function follow() {
    const l = link;
    const found = await cardOptions(l, dashboard);
    if (l !== link || stopped) return;
    if (!found.where && found.unsure) { // a dashboard could not be read: the card may be on it
      clearTimeout(looking); looking = setTimeout(() => follow().catch(() => {}), 60000); looking.unref?.();
      if (opts !== null) return; // (what was read before holds until it can be read again)
    }
    const s = JSON.stringify(found.options);
    if (s === opts) return;
    log(found.where ? `Following the card on ${found.where}.` : dashboard ? `No Simple Status card on the dashboard “${dashboard}”: reading the house with the card’s own defaults.` : "No Simple Status card on a dashboard yet: reading the house with the card’s own defaults.");
    opts = s; card.setConfig({ ...found.options, look: "timeline" }); // (nobody sees it: what it says is the same in every look)
  }

  async function once() {
    link = new Link(url, token, { Socket });
    await link.connect();
    const l = link, h = (house = new House(l, () => { if (l === link && !stopped) card.hass = h.hass(); }));
    log(`Connected to Home Assistant${l.version ? ` ${l.version}` : ""}.`);
    await h.read();
    await follow();
    await l.hear("lovelace_updated", () => { clearTimeout(looking); looking = setTimeout(() => follow().catch(() => {}), 2000); });
    if (!card.isConnected) { card.isConnected = true; card.connectedCallback(); }
    card.hass = h.hass();
    if (last) { // a Home Assistant that restarted has forgotten the sensor: written anew, once the card has looked at the house again
      sent = ""; clearTimeout(calm);
      if (last.tone === "alarm" || !settle) write(true); else { calm = setTimeout(() => write(true), settle); calm.unref?.(); }
    }
    await l.closed;
    h.stop();
    if (!stopped) { card.hass = h.hass(false); log("The connection to Home Assistant closed."); }
  }

  (async () => {
    for (let n = 0; !stopped; ) {
      const began = Date.now();
      try { await once(); } catch (e) {
        if (e instanceof Refused) { log(`Home Assistant does not accept the token (${e.message}). Stopping.`); stopped = true; gaveUp(); break; } // (never asked twice: a refused login is reported to the people of the home)
        if (!stopped) log(`Not connected: ${e.message}`);
        link?.close(); house?.stop();
        if (house && !stopped && card.isConnected) try { card.hass = house.hass(false); } catch (_) { /* nothing read yet */ }
      }
      if (stopped) break;
      n = Date.now() - began > 120000 ? 0 : n + 1; // (a line that held for a while starts the waits anew)
      await new Promise((ok) => { timer = setTimeout(ok, again[Math.min(n, again.length) - 1] * 1000 || 1000); });
    }
  })();

  return {
    ready, card,
    /** Resolves when Home Assistant refused the token and nothing more is tried. */
    refused,
    /** Stop. gone: also say that the sensor no longer speaks (a sentence nobody keeps true must not stand). */
    async stop(gone = true) {
      if (stopped && !link) return;
      stopped = true; clearTimeout(timer); clearTimeout(looking); clearTimeout(retry); clearTimeout(calm);
      if (card.isConnected) { card.isConnected = false; card.disconnectedCallback(); }
      if (flight) await flight.catch(() => {}); // (a writing that is on its way must not come after this one)
      if (gone && !dry && sent && link?.open) try { await post(JSON.stringify({ state: "unavailable", attributes: { friendly_name: NAME, icon: ICON.calm } }), 3000); } catch (_) { /* it is going down with us */ }
      house?.stop(); link?.close(); link = null;
      keep();
    },
  };
}

/** As the Home Assistant app, or by hand with HA_URL and HA_TOKEN (--dry: write nothing, --once: stop after the first sentence). */
async function cli() {
  const env = process.env, args = new Set(process.argv.slice(2)), sup = env.SUPERVISOR_TOKEN;
  const stamp = () => new Date().toLocaleTimeString("en-GB", { hour12: false }), log = (m) => console.log(`${stamp()}  ${m}`);
  if (args.has("--version")) { console.log(VERSION); return; }
  let set = {}; if (sup) try { set = JSON.parse(readFileSync("/data/options.json", "utf8")); } catch (_) { /* no options */ }
  const base = (env.HA_URL || "").replace(/\/+$/, "");
  if (!sup && !(base && env.HA_TOKEN)) { console.error("Simple Status: run as a Home Assistant app, or set HA_URL and HA_TOKEN."); process.exit(2); }
  log(`Simple Status ${VERSION}${args.has("--dry") ? " (dry: nothing is written)" : ""}`);
  const app = run({
    url: sup ? "ws://supervisor/core/websocket" : `${base.replace(/^http/, "ws")}/api/websocket`, api: sup ? "http://supervisor/core/api" : `${base}/api`, token: sup || env.HA_TOKEN,
    dashboard: set.dashboard || env.SIMPLE_STATUS_DASHBOARD || "", dir: sup ? "/data" : env.SIMPLE_STATUS_DIR || null, dry: args.has("--dry"), log,
  });
  const end = async (code) => { await app.stop(); process.exit(code); };
  app.refused.then(() => end(1)); // (as an app, Home Assistant's watchdog then starts it again with a new token)
  process.on("SIGTERM", () => end(0)); process.on("SIGINT", () => end(0));
  process.on("uncaughtException", (e) => { console.error(e); end(1); });
  process.on("unhandledRejection", (e) => { log(`Unhandled: ${e?.message || e}`); });
  if (args.has("--once")) { await Promise.race([app.ready, new Promise((ok) => setTimeout(ok, 90000))]); await new Promise((ok) => setTimeout(ok, 1500)); await end(0); }
}
let mine = false; try { mine = !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch (_) { /* loaded by something else */ }
if (mine) cli();
