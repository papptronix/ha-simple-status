// What a touched word offers: one thing's own line and the one or two buttons that go with it. The card has one place
// for buttons; this is what stands there while a word is touched.
import { clock, hourOf, silentFor, since } from "./clock.js";
import { band } from "./facts.js";
import { alone } from "./quiet.js";
import { BED } from "./say.js";
import { airs, known } from "./world.js";

const DO = { lock: "Lock", close: "Close", off: "Turn off", pause: "Pause", play: "Play", stop: "Stop", dock: "Send home", shut: "Shut off" };
const IS = { unlocked: "unlocked", open: "open", lit: "on", tv: "on", speaker: "playing", running: "running", heating: "heating", cooling: "cooling", cleaning: "cleaning", returning: "heading back" };
const BAND = { n: "at night", d: "by day", e: "in the evening" };
/** When a snooze ends: in the morning, or (by day) when the evening begins. */
export const wakes = (night, h12) => (h12 ? (night ? "6 AM" : "5 PM") : night ? "06:00" : "17:00");
export const isNight = (T, tz) => { const h = hourOf(T, tz); return h >= 17 || h < 6; };
const bare = (n) => { const s = String(n).replace(/^the /, ""); return s.slice(0, 1).toUpperCase() + s.slice(1); };
const call = (how, f, entity) => ({ how, key: f.u.key, entity, ask: how === "lock" || how === "close", name: f.u.label || f.u.name });
const key = (how, f, entity, more) => { const c = call(how, f, entity); return { label: DO[how], calls: [c], ask: c.ask, ...more }; };

/**
 * The thermostat's target as something to step, or null when it cannot be set. In Auto (heat/cool) it has two and no
 * single one: the one it is working on is stepped (the low one while heating, the high one while cooling, the nearer
 * one while idle), or the side to `keep`, and never past the other. -> { entity, value, step, min, max, side, low, high }
 */
export function stepper(hass, entity, keep) {
  const s = hass.states?.[entity], a = s?.attributes || {}, can = +a.supported_features || 0;
  if (!s || !known(s.state) || s.state === "off") return null;
  const step = a.target_temp_step > 0 ? a.target_temp_step : hass.config?.unit_system?.temperature === "°C" ? 0.5 : 1, min = a.min_temp ?? -Infinity, max = a.max_temp ?? Infinity;
  if (can & 1 && typeof a.temperature === "number") return { entity, value: a.temperature, step, min, max };
  const low = a.target_temp_low, high = a.target_temp_high, now = a.current_temperature;
  if (!(can & 2) || typeof low !== "number" || typeof high !== "number") return null;
  const on = keep === "low" || keep === "high" ? keep : a.hvac_action === "cooling" ? "high" : /heating$/.test(a.hvac_action) || typeof now !== "number" || now - low <= high - now ? "low" : "high";
  return on === "low" ? { entity, value: low, step, min, max: Math.min(max, high), side: on, low, high } : { entity, value: high, step, min: Math.max(min, low), max, side: on, low, high };
}
/**
 * A bed's number to step: the degrees it is set to; in a mode that only moves air, how much of it, in the percent
 * steps the bed itself has (air: true). null: off, silent, or nothing of it can be set.
 */
export function bedStep(hass, entity, keep) {
  const s = hass.states?.[entity], a = s?.attributes || {};
  if (!s || !known(s.state) || s.state === "off") return null;
  if (!airs(s.state, a)) return stepper(hass, entity, keep);
  const all = a.fan_modes.map((m) => parseInt(m, 10)).sort((x, y) => x - y), value = parseInt(a.fan_mode, 10);
  return (+a.supported_features || 0) & 8 && Number.isFinite(value) ? { entity, value, step: all[1] - all[0] || 5, min: all[0], max: all[all.length - 1], air: true } : null;
}
/** Which of the two targets the minus and plus move, for the line over them: "heat to 68°". "": the thermostat has one. */
export const side = (step, value = step?.value) => (step?.side ? `${step.side === "low" ? "heat" : "cool"} to ${value}°` : "");

/**
 * -> { title, text, open: the entity whose own dialog the title opens, keys: [{ label, calls, ask, quiet, act }], step,
 * words: the text as parts, where names in it can be touched themselves ({ t, k }) }
 * or null when there is nothing (any more) to touch by that name. keep: the side of a thermostat in Auto to stay on.
 */
export function touch(w, said, k, T, hass, keep) {
  const h12 = w.opts.h24 !== true, o = { h12 }, snooze = `Snooze until ${wakes(isNight(T, w.tz), h12)}`, own = (e) => (/^[a-z_]+\.[a-z0-9_]+$/.test(e) ? e : null);
  const from = (f) => (f.atLeast ? "" : ` since ${since(f.since, T, w.tz, { h12, ampm: false })}`);
  if (k === "package") {
    const p = said.package;
    return p && { title: "Package", text: `${p.where || "at the door"} since ${since(p.since, T, w.tz, { h12, ampm: false })}`, keys: p.path ? [{ label: "See the package", act: "package" }] : [] };
  }
  const d = (said.didnt || []).find((x) => x.key === k);
  if (d) { // what did not happen: the automation that was to do it (its name opens it), and the same by hand
    const r = d.rule, kind = r && (r.script ? "script" : "automation"), name = r && bare(r.name), on = d.call && `Turn ${d.call.name} on`;
    return { title: name || d.what, text: r ? `${new RegExp(`${kind}s?$`, "i").test(name) ? "" : `${kind} `}${r.did}` : d.usual ? `${d.text.trim()}` : "", open: r?.entity || own(d.units[0].key), keys: d.call ? [{ label: on.length > 32 ? "Turn the lights on" : on, calls: [d.call], ask: false, quiet: true }] : [] };
  }
  const a = said.aside.find((x) => x.key === k);
  if (a) { // left as it is, called normal, or a danger that was silenced
    const text = a.alarm ? (a.until ? `silenced until ${clock(a.until, w.tz, o)}` : "marked as handled") : a.how === "hush" ? (a.until ? `snoozed until ${clock(a.until, w.tz, o)}` : "snoozed until it ends") : "always snoozed at this hour";
    return { title: bare(a.name), text, open: k, keys: [{ label: a.alarm ? "Show the alarm again" : "End snooze", act: "flag", quiet: true }] };
  }
  if (k === "lit") { // the lights that are on as usual, room by room: each name is that room's own word (see below)
    const l = said.lit || [], free = l.filter((u) => !(u.area && said.guarded?.has(u.area))), name = (u) => (u.place || u.label || u.name).replace(/^the /, ""), some = l.slice(0, 4), more = l.length > 4 ? ` and ${l.length - 4} more` : "";
    if (!l.length) return null;
    return { title: "Lights", text: `${some.map(name).join(", ")}${more}`, words: [...some.flatMap((u, i) => [...(i ? [", "] : []), { t: name(u), k: u.key }]), ...(more ? [more] : [])], keys: free.length ? [{ label: free.length > 1 ? "Turn all off" : "Turn off", calls: free.map((u) => ({ how: "off", key: u.key, entity: u.key, ask: false, name: u.label || u.name })), ask: free.length > 1, quiet: true }] : [] };
  }
  if (k === "group:bed") { // three beds or more: each by its name, and each name its own word
    const fs = said.facts.filter((f) => f.group === "bed"), name = (f) => (w.mine(f.u) ? "your bed" : f.u.label || f.u.name).replace(/^the /, "");
    return fs.length ? { title: "Beds", text: fs.map(name).join(", "), words: fs.flatMap((f, i) => [...(i ? [", "] : []), { t: name(f), k: f.u.key }]), keys: [] } : null;
  }
  if (k.startsWith("group:")) { // several of one kind: "music is playing in 3 rooms"
    const g = k.slice(6), fs = said.facts.filter((f) => f.group === g && f.tier === "going"), fix = fs.filter((f) => f.fix);
    if (!fs.length) return null;
    const how = fix[0]?.fix[0], same = fix.filter((f) => f.fix[0] === how);
    return { title: g === "speaker" ? "Music" : g === "tv" ? "TVs" : bare(g), text: fs.map((f) => f.u.place.replace(/^the /, "") || f.u.name).join(", "), keys: same.length ? [{ label: `${DO[how]}${how === "dock" ? "" : " all"}`, calls: same.map((f) => call(how, f, f.fix[1])), ask: how === "lock" || how === "close" }] : [] };
  }
  const list = (l) => l.flatMap((i, n) => [...(n ? [", "] : []), { t: i.name, k: i.key }]); // each name is a word of its own: since when, and its page
  if (k === "silent") { const l = alone({ things: said.silent || [], out: w.quiets?.out }, T); return l.length ? { title: "Not answering", text: l.map((i) => i.name).join(", "), words: list(l), keys: [] } : null; }
  let f = said.facts.find((x) => x.u.key === k && x.tier !== "small");
  if (f?.group === "power") return { title: bare(f.u.label), text: f.things.map((i) => i.name).join(", "), words: list(f.things), keys: [{ label: snooze, act: "fine", quiet: true, what: bare(f.u.label), always: `Always snooze ${BAND[band(hourOf(T, w.tz))]}` }] };
  const u = w.byKey.get(k);
  if (u?.kind === "bed") { // a bed that is on: its number to step, and a quiet word that switches it off (link: at the end of its line, no button of its own). Its name opens all the rest of it.
    if (!f) return null;
    const name = w.mine(u) ? "your bed" : u.label || u.name;
    return { title: bare(name), text: `${BED[f.mode] || "on"}${from(f)}`, open: own(k), step: bedStep(hass, k, keep), keys: f.fix ? [{ label: DO.off, calls: [{ how: "off", key: k, entity: f.fix[1], ask: false, name }], ask: false, quiet: true, link: true }] : [] };
  }
  if (u?.kind === "climate") {
    const r = w.climateAt(u, T), guarded = u.area && said.guarded?.has(u.area), step = guarded ? null : stepper(hass, k, keep);
    return { title: bare(u.name), text: known(r?.current) && Number.isFinite(+r.current) ? `${w.deg(r.current)}° now` : "", open: k, step, keys: f?.group === "cold" && f.tier === "loose" ? [{ label: snooze, act: "fine", quiet: true, link: true, what: bare(u.name), always: "" }] : [] }; // (a workshop that is meant to be cold can be let off: a quiet word)
  }
  // One room's lights that are on as usual: the same line as lights left on, its own "Turn off" in one tap, and
  // nothing to teach. In a guarded room the line, and no button.
  const lit = !f && (said.lit || []).find((x) => x.key === k), on = lit ? w.active(lit, T) : null;
  if (on?.on) { const guarded = !!(lit.area && said.guarded?.has(lit.area)); f = { u: lit, tier: "going", group: "lit", since: on.since, atLeast: on.atLeast, fix: guarded ? null : ["off", lit.key], guarded }; }
  if (!f) {
    // What does not answer (a door, a lock, a leak or smoke sensor): since when, and no more. Nothing is offered:
    // the house can do nothing about it; its own page is where its battery, its device and its settings are.
    const b = (said.look?.blind || []).find((i) => i.u.key === k);
    if (b) return { title: `${bare(b.u.label || b.u.name)}${b.u.kind === "bad" ? " sensor" : ""}`, text: `not answering ${silentFor(b.a.since, T, w.tz, o)}`, open: own(k), keys: [] };
    // What can wait: a low battery, a camera that is offline.
    const i = (said.upkeep || []).find((x) => x.entity === k);
    const q = !i && (said.silent || []).find((x) => x.key === k);
    if (q) return { title: bare(q.name), text: q.open ? "not answering since Home Assistant started" : `not answering ${silentFor(q.since, T, w.tz, o)}`, open: own(k), keys: [] };
    return i ? { title: i.name, text: `${i.what}${i.since ? ` since ${since(i.since, T, w.tz, o)}` : ""}`, open: own(k), keys: [] } : null;
  }
  // (A door or lock that fell silent: when, and what it said last. Nothing is known of it since.)
  const is = f.held !== undefined ? `not answering ${silentFor(f.held, T, w.tz, o)}; ${f.how || IS[f.group]} then` : `${f.how || IS[f.group] || "on"}${from(f)}`;
  const out = { title: f.group === "tv" && f.u.place ? "TV" : bare(f.u.label || f.u.name), text: `${f.u.place && f.group === "tv" ? `${f.u.place.replace(/^the /, "")}, ` : ""}${is}`, open: own(k), keys: [] };
  const s = hass.states?.[k], feat = +s?.attributes?.supported_features || 0;
  if (f.guarded) out.text += "; not switched from here just now";
  else if (f.group === "tv") {
    if (s?.state === "playing" && feat & 1) out.keys.push(key("pause", f, k));
    else if (s?.state === "paused" && feat & 16384) out.keys.push(key("play", f, k));
    if (feat & 256) out.keys.push(key("off", f, k, { quiet: out.keys.length > 0 }));
  } else if (f.group === "cleaning") {
    if (feat & 4) out.keys.push(key("pause", f, k));
    if (feat & 16) out.keys.push(key("dock", f, k, { quiet: out.keys.length > 0 }));
  } else if (f.fix) out.keys.push(key(f.fix[0], f, f.fix[1], lit ? { quiet: true } : undefined)); // (as usual: nothing is wrong, the button is a quiet one)
  if (f.tier === "loose") {
    if (!f.fix && !f.guarded && f.held === undefined) out.text += "; the house cannot do this one";
    out.keys.push({ label: snooze, act: "fine", quiet: true, what: out.title, always: f.why === "away" ? "" : `Always snooze ${BAND[band(hourOf(T, w.tz))]}` });
  }
  return out;
}

const DOING = { on: "Turning on", lock: "Locking", close: "Closing", off: "Turning off", pause: "Pausing", play: "Starting", stop: "Stopping", dock: "Sending home", shut: "Shutting off" };
/** What a button says while the home does it: one fixed word for what it does, "Putting it right…" for a fix of several kinds. */
export const doing = (calls) => `${calls.every((c) => c.how === calls[0].how) ? DOING[calls[0].how] : "Putting it right"}…`;
const PAST = { on: "on", lock: "locked", close: "closed", off: "off", pause: "paused", play: "playing", stop: "stopped", dock: "heading back", shut: "shut off" };
const NOT = { on: "did not turn on", lock: "did not lock", close: "did not close", off: "did not turn off", pause: "did not pause", play: "did not start", stop: "did not stop", dock: "did not turn back", shut: "is still open" };
/** How long a thing may take before it is said not to have worked (seconds). */
export const patience = (calls) => Math.max(...calls.map((c) => ({ close: 45, shut: 45, lock: 20, dock: 20 }[c.how] || 12)));
/** Has the home done it: read from the thing's own state. */
export function did(c, w, states) {
  const s = states[c.entity]?.state, u = w.byKey.get(c.key);
  if (c.how === "on") return !!u && u.ents.some((e) => states[e]?.state === "on");
  if (c.how === "lock") return s === "locked";
  if (c.how === "close" || c.how === "shut") return s === "closed" || s === "off";
  if (c.how === "off" && u?.kind === "bed") return s === "off"; // (one that only stopped answering may be warming still)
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
