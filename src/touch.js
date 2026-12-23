// What a touched word offers: one thing's own line and the one or two buttons that go with it. The card has one place
// for buttons; this is what stands there while a word is touched.
import { clock, hourOf, since } from "./clock.js";
import { band } from "./facts.js";
import { known } from "./world.js";

const DO = { lock: "Lock", close: "Close", off: "Turn off", pause: "Pause", play: "Play", stop: "Stop", dock: "Send home", shut: "Shut off" };
const IS = { unlocked: "unlocked", open: "open", lit: "on", tv: "on", speaker: "playing", running: "running", heating: "heating", cooling: "cooling", cleaning: "cleaning", returning: "heading back" };
const BAND = { n: "at night", d: "by day", e: "in the evening" };
export const isNight = (T, tz) => { const h = hourOf(T, tz); return h >= 17 || h < 6; };
const bare = (n) => { const s = String(n).replace(/^the /, ""); return s.slice(0, 1).toUpperCase() + s.slice(1); };
const call = (how, f, entity) => ({ how, key: f.u.key, entity, ask: how === "lock" || how === "close", name: f.u.label || f.u.name });
const key = (how, f, entity, more) => { const c = call(how, f, entity); return { label: DO[how], calls: [c], ask: c.ask, ...more }; };

/** The thermostat's target as something to step, or null when it cannot be set. */
export function stepper(hass, entity) {
  const s = hass.states?.[entity], a = s?.attributes || {};
  if (!s || !known(s.state) || s.state === "off" || !(+a.supported_features & 1) || typeof a.temperature !== "number") return null;
  const step = a.target_temp_step > 0 ? a.target_temp_step : hass.config?.unit_system?.temperature === "°C" ? 0.5 : 1;
  return { entity, value: a.temperature, step, min: a.min_temp ?? -Infinity, max: a.max_temp ?? Infinity };
}

/**
 * -> { title, text, open: the entity whose own dialog the title opens, keys: [{ label, calls, ask, quiet, act }], step, picture }
 * or null when there is nothing (any more) to touch by that name.
 */
export function touch(w, said, k, T, hass) {
  const h12 = w.opts.h24 !== true, o = { h12 }, night = isNight(T, w.tz);
  const from = (f) => (f.atLeast ? "" : ` since ${since(f.since, T, w.tz, { h12, ampm: false })}`);
  if (k === "package") {
    const p = said.package;
    return p && { title: "Package", text: `${p.where || "at the door"} since ${since(p.since, T, w.tz, { h12, ampm: false })}`, picture: p.camera, keys: p.path ? [{ label: "See the package", act: "package" }] : [] };
  }
  const a = said.aside.find((x) => x.key === k);
  if (a) { // left as it is, called normal, or a danger that was silenced
    const text = a.alarm ? (a.until ? `silenced until ${clock(a.until, w.tz, o)}` : "marked as handled") : a.how === "hush" ? (a.until ? `left as it is until ${clock(a.until, w.tz, o)}` : "left as it is until it ends") : "normal here at this hour";
    return { title: bare(a.name), text, open: k, keys: [{ label: a.alarm ? "Show the alarm again" : "Flag it again", act: "flag", quiet: true }] };
  }
  if (k === "lit") { // the lights that are on as usual, room by room
    const l = said.lit || [], free = l.filter((u) => !(u.area && said.guarded?.has(u.area))), name = (u) => (u.place || u.label || u.name).replace(/^the /, ""), some = l.slice(0, 4).map(name);
    if (!l.length) return null;
    return { title: "Lights", text: `${some.join(", ")}${l.length > 4 ? ` and ${l.length - 4} more` : ""}`, keys: free.length ? [{ label: free.length > 1 ? "Turn all off" : "Turn off", calls: free.map((u) => ({ how: "off", key: u.key, entity: u.key, ask: false, name: u.label || u.name })), ask: free.length > 1, quiet: true }] : [] };
  }
  if (k.startsWith("group:")) { // several of one kind: "music is playing in 3 rooms"
    const g = k.slice(6), fs = said.facts.filter((f) => f.group === g && f.tier === "going"), fix = fs.filter((f) => f.fix);
    if (!fs.length) return null;
    const how = fix[0]?.fix[0], same = fix.filter((f) => f.fix[0] === how);
    return { title: g === "speaker" ? "Music" : g === "tv" ? "TVs" : bare(g), text: fs.map((f) => f.u.place.replace(/^the /, "") || f.u.name).join(", "), keys: same.length ? [{ label: `${DO[how]}${how === "dock" ? "" : " all"}`, calls: same.map((f) => call(how, f, f.fix[1])), ask: how === "lock" || how === "close" }] : [] };
  }
  const f = said.facts.find((x) => x.u.key === k && x.tier !== "small"), u = w.byKey.get(k);
  if (u?.kind === "climate") {
    const r = w.climateAt(u, T), guarded = u.area && said.guarded?.has(u.area), step = guarded ? null : stepper(hass, k);
    return { title: bare(u.name), text: known(r?.current) ? `${Math.round(r.current * 10) / 10}° now` : "", open: k, step, keys: [] };
  }
  if (!f) return null;
  const out = { title: f.group === "tv" && f.u.place ? "TV" : bare(f.u.label || f.u.name), text: `${f.u.place && f.group === "tv" ? `${f.u.place.replace(/^the /, "")}, ` : ""}${f.how || IS[f.group] || "on"}${from(f)}`, open: /^[a-z_]+\.[a-z0-9_]+$/.test(k) ? k : null, keys: [] };
  const s = hass.states?.[k], feat = +s?.attributes?.supported_features || 0;
  if (f.guarded) out.text += "; not switched from here just now";
  else if (f.group === "tv") {
    if (s?.state === "playing" && feat & 1) out.keys.push(key("pause", f, k));
    else if (s?.state === "paused" && feat & 16384) out.keys.push(key("play", f, k));
    if (feat & 256) out.keys.push(key("off", f, k, { quiet: out.keys.length > 0 }));
  } else if (f.group === "cleaning") {
    if (feat & 4) out.keys.push(key("pause", f, k));
    if (feat & 16) out.keys.push(key("dock", f, k, { quiet: out.keys.length > 0 }));
  } else if (f.fix) out.keys.push(key(f.fix[0], f, f.fix[1]));
  if (f.tier === "loose") {
    if (!f.fix && !f.guarded) out.text += "; the house cannot do this one";
    out.keys.push({ label: night ? "Fine tonight" : "Fine today", act: "fine", quiet: true, always: f.why === "away" ? "" : `Always fine ${BAND[band(hourOf(T, w.tz))]}` });
  }
  return out;
}

const PAST = { lock: "locked", close: "closed", off: "off", pause: "paused", play: "playing", stop: "stopped", dock: "heading back", shut: "shut off" };
const NOT = { lock: "did not lock", close: "did not close", off: "did not turn off", pause: "did not pause", play: "did not start", stop: "did not stop", dock: "did not turn back", shut: "is still open" };
/** How long a thing may take before it is said not to have worked (seconds). */
export const patience = (calls) => Math.max(...calls.map((c) => ({ close: 45, shut: 45, lock: 20, dock: 20 }[c.how] || 12)));
/** Has the home done it: read from the thing's own state. */
export function did(c, w, states) {
  const s = states[c.entity]?.state, u = w.byKey.get(c.key);
  if (c.how === "lock") return s === "locked";
  if (c.how === "close" || c.how === "shut") return s === "closed" || s === "off";
  if (c.how === "off") return u && (u.kind === "lights" || u.kind === "light") ? u.ents.every((e) => states[e]?.state !== "on") : ["off", "standby", "unavailable"].includes(s);
  if (c.how === "pause") return s !== "playing" && s !== "cleaning";
  if (c.how === "play") return s === "playing";
  if (c.how === "stop") return s !== "playing";
  if (c.how === "dock") return s === "returning" || s === "docked";
  return true;
}
/** "Back door locked and garage lights off", or what did not work. */
export function outcome(calls, fine) {
  if (fine && calls.length > 2 && calls.every((c) => c.how === "off" && /^lights?[.:]/.test(c.key))) return `Lights off in ${calls.length} rooms`;
  const l = calls.map((c) => `${String(c.name).replace(/^the /, "")} ${(fine ? PAST : NOT)[c.how]}`), s = l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`;
  return s.slice(0, 1).toUpperCase() + s.slice(1);
}
