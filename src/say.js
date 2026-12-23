// From what is worth a word to what the screen says: one sentence, its reason, one button, what is running, what was
// checked. Built from templates in a fixed order, so the same state always gives the same words, and no sentence
// says more than the sensors do.
import { ago, clock, local, midnight, partOfDay, since, span } from "./clock.js";
import { facts } from "./facts.js";
import { common, daysLike, ENOUGH, rare } from "./usual.js";
import { ALARM, known } from "./world.js";

const ORDER = ["unlocked", "open", "running", "lit", "tv", "speaker", "heating", "cooling", "cleaning", "returning"];
const STATE = { unlocked: ["unlocked", "locked"], open: ["open", "closed"], lit: ["on", "off"], tv: ["on", "off"], speaker: ["playing", "off"], running: ["running", "off"] };
const VERB = { lock: "Lock", close: "Close", off: "Turn off", pause: "Pause", stop: "Stop", dock: "Send home" };
const SHORT = { unlocked: "lock up", open: "close up", lit: "lights off", tv: "TV off", speaker: "music off", running: "water off" };
const DANGER = { moisture: "Water", smoke: "Smoke", gas: "Gas", carbon_monoxide: "Carbon monoxide" };
const RANK = { carbon_monoxide: 0, smoke: 1, gas: 2, moisture: 3 }; // the worst danger leads; within a kind, the one that began first
const worst = (a, b) => (RANK[a.group] ?? 4) - (RANK[b.group] ?? 4) || (a.since || 0) - (b.since || 0);
/** The dangers a headline names: the first of the worst kind, and the first of the next kind. */
const heads = (list) => list.filter((f, i) => list.findIndex((g) => g.group === f.group) === i).slice(0, 2);

export const cap = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);
const text = (parts) => parts.map((p) => (typeof p === "string" ? p : p.t)).join("");
/** Capitalise the first letter of a run of parts. */
function capParts(parts) {
  const out = parts.slice();
  if (!out.length) return out;
  out[0] = typeof out[0] === "string" ? cap(out[0]) : { ...out[0], t: cap(out[0].t) };
  return out;
}
/** [[a], [b], [c]] -> a, b and c (parts). */
function and(list, last = " and ") {
  const out = [];
  list.forEach((p, i) => { if (i) out.push(i === list.length - 1 ? last : ", "); out.push(...p); });
  return out;
}
const words = (list) => (list.length < 2 ? list.join("") : list.slice(0, -1).join(", ") + " and " + list[list.length - 1]);
/** "the back door" -> "the ", [back door] : the name is the part a finger can reach. */
function named(u, m) {
  const l = u.label || u.name;
  return /^the /.test(l) ? ["the ", { t: l.slice(4), k: u.key, m }] : [{ t: l, k: u.key, m }];
}

const several = (u) => u.kind === "light" && /lights$/.test(u.label || ""); // "the fairy lights are"
/** One clause for the facts of one kind: "the back door and the side door are still unlocked". m: the hero's amber words. */
function clause(w, group, fs, m) {
  const n = fs.length, be = n === 1 ? "is" : "are", still = m && fs.some((f) => f.lasted >= 1800) ? " still" : "";
  const X = (t, f) => ({ t, k: f ? f.u.key : `group:${group}`, m });
  const places = [...new Set(fs.map((f) => f.u.place).filter(Boolean))];
  if (group === "unlocked" || group === "open") {
    // A lock stuck on its way or jammed is "not locked": "unlocked" would say that someone opened it.
    if (group === "unlocked" && n === 1 && fs[0].how === "jammed") return [...named(fs[0].u, m), `${/(?:lock|deadbolt)$/.test(fs[0].u.label || "") ? "" : " lock"} is${still} jammed`];
    const state = group === "open" ? "open" : fs.some((f) => f.how) ? "not locked" : "unlocked";
    if (n > 3) { // windows are windows and gates are gates: "4 windows", "3 windows and a door"
      const kind = (f) => (f.u.cls === "window" ? "window" : f.u.cls === "gate" ? "gate" : "door"), count = (k, one) => (k === 1 ? `a ${one}` : `${k} ${one}s`);
      const tally = ["door", "window", "gate"].map((one) => [one, fs.filter((f) => kind(f) === one).length]).filter(([, k]) => k).sort((a, b) => b[1] - a[1]);
      return [X(tally.length === 1 ? `${n} ${tally[0][0]}s` : words(tally.map(([one, k]) => count(k, one)))), ` are${still} ${state}`];
    }
    const usual = !m && fs.every((f) => f.asUsual) ? ", as usual at this hour" : "";
    return [...and(fs.map((f) => named(f.u, m))), ` ${be}${still} ${state}${usual}`];
  }
  if (group === "lit") {
    if (n > 2) { // "where they usually are not" only when that is so of every one
      const where = fs.every((f) => f.u.kind === "lights") ? `${n} rooms` : `${n} places`;
      const why = fs.every((f) => f.why === "rare") ? " where they usually are not" : fs.every((f) => f.why === "long") ? " longer than usual" : "";
      return [X("lights"), ` are${why ? "" : still} on in ${where}${why}`];
    }
    return [...and(fs.map((f) => named(f.u, m))), ` ${n === 1 && fs[0].u.kind === "light" && !several(fs[0].u) ? "is" : "are"}${still} on`];
  }
  if (group === "tv") {
    if (n === 1) return fs[0].u.place ? ["the ", X("TV", fs[0]), ` is${still} on in ${fs[0].u.place}`] : [X(fs[0].u.name, fs[0]), ` is${still} on`];
    return places.length === n ? [X("TVs"), ` are on in ${words(places)}`] : [X(`${n} TVs`), " are on"];
  }
  if (group === "speaker") {
    const rooms = new Set(fs.map((f) => f.u.area || f.u.key)).size;
    if (places.length === rooms && rooms <= 2) return [X("music", n === 1 ? fs[0] : null), ` is${still} playing in ${words(places)}`];
    if (n === 1) return [X(fs[0].u.name, fs[0]), ` is${still} playing`];
    return [X("music"), ` is playing in ${rooms} rooms`];
  }
  if (group === "heating" || group === "cooling") {
    const verb = group === "heating" ? "warming" : "cooling", all = w.units.filter((u) => u.kind === "climate" && !u.quiet).length;
    if (all === 1 || !places.length) return ["the house is ", X(`${verb} to ${fs[0].target}°`, fs[0])];
    return [X(`the ${group}`, n === 1 ? fs[0] : null), ` is on in ${words(places)}`];
  }
  if (group === "cleaning") {
    if (n > 1) return [X(`${n} robots`), " are cleaning"];
    return w.units.filter((u) => u.kind === "vacuum").length === 1 ? [X("the robot", fs[0]), " is cleaning"] : [X(fs[0].u.name, fs[0]), " is cleaning"];
  }
  if (group === "returning") { // on its way to the dock: no longer cleaning
    if (n > 1) return [X(`${n} robots`), " are heading back"];
    return w.units.filter((u) => u.kind === "vacuum").length === 1 ? [X("the robot", fs[0]), " is heading back"] : [X(fs[0].u.name, fs[0]), " is heading back"];
  }
  if (group === "running") return [...and(fs.slice(0, 2).map((f) => [X(f.u.name, f)])), ` ${be}${still} running`];
  return [];
}
function clauses(w, fs, m) {
  const by = new Map();
  for (const f of fs.slice().sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || (a.since || 0) - (b.since || 0))) { if (!by.has(f.group)) by.set(f.group, []); by.get(f.group).push(f); }
  return [...by].map(([g, l]) => ({ group: g, facts: l, parts: clause(w, g, l, m) })).filter((c) => c.parts.length);
}

/** Why a loose end is one, in a line: how long, and what the home's own days say. */
function reason(w, T, f, many) {
  const st = STATE[f.group] || ["on", "off"], h = local(T, w.tz).h, nights = h >= 18 || h < 6 ? "nights" : "days", it = f.u.kind === "lights" || several(f.u) ? "they were" : "it was";
  const first = `${f.how || st[0]} ${f.atLeast ? "for more than" : "for"} ${span(f.lasted)}`;
  const d = f.usual || (f.why === "night" ? daysLike(w, f.u, T) : null);
  let ev = "";
  if (f.why === "away") ev = "nobody is home";
  else if (f.why === "night") ev = d && d.days >= 3 ? (d.on * 2 <= d.days ? `at this hour ${it} ${st[1]} on ${d.days - d.on} of the last ${d.days} nights` : `as on ${d.on} of the last ${d.days} nights`) : "it is night";
  else if (f.why === "rare" && d) ev = `at this hour ${it} ${st[1]} on ${d.days - d.on} of the last ${d.days} ${nights}`;
  else if (f.why === "long") ev = `usually ${st[0]} for under ${span(f.run)}` + (f.seen >= 1200 ? `, and nobody was seen there for ${span(f.seen)}` : "");
  const lead = many ? `${cap((f.u.label || f.u.name).replace(/^the /, ""))}: ${first}` : cap(first);
  return `${lead}${ev ? `; ${ev}` : ""}.`;
}

/** The one button: the whole fix, labelled with what it will do. */
function button(fix) {
  if (!fix.length) return null;
  let label;
  const water = fix.find((f) => f.fix[0] === "shut");
  // One tap on purpose, against "what closes asks once more": water is running into the house now, the valve opens
  // again as easily, and the 400 ms settle still guards against a stray tap.
  if (water) return { label: "Shut off the water", count: 1, does: "Closes the main water valve.", calls: [{ how: "shut", key: water.u.key, entity: water.fix[1], ask: false, name: "the water" }] };
  if (fix.length === 1) { const f = fix[0]; label = `${VERB[f.fix[0]]} ${f.group === "tv" ? "the TV" : f.group === "speaker" ? "the music" : f.u.label || f.u.name}`; }
  else label = cap([...new Set(fix.map((f) => SHORT[f.group] || "put right"))].join(", "));
  const once = fix.filter((f, i) => fix.findIndex((g) => g.fix[1] === f.fix[1]) === i);
  return { label, count: once.length, calls: once.map((f) => ({ how: f.fix[0], key: f.u.key, entity: f.fix[1], ask: f.fix[0] === "lock" || f.fix[0] === "close", name: f.u.label || f.u.name })) };
}

/** What was looked at, and what it showed: the proof behind "All is well." */
function checked(w, T, x, going) {
  // (What was fine and does not answer just now cannot be told: not "locked", not "dry".)
  const at = (pred) => w.units.filter(pred).map((u) => { const a = w.active(u, T), s = a.on === false ? w.silence(u, T) : 0; return { u, a: s ? { ...a, on: null, since: T - s } : a }; });
  const stuck = new Set(x.facts.filter((f) => f.how).map((f) => f.u.key)); // a lock on its way or jammed: not "unlocked"
  const tell = (list, fine, one, many) => {
    if (!list.length) return null;
    const blind = list.filter((i) => i.a.on === null && i.a.since !== null && !i.u.quiet), on = list.filter((i) => i.a.on === true), seen = list.filter((i) => i.a.on !== null);
    if (!seen.length && !blind.length) return null; // (off on purpose: nothing to say of it)
    const n = seen.length - on.length, bits = [];
    if (seen.length) bits.push(on.length ? `${n} of ${seen.length} ${seen.length === 1 ? one : many} ${fine}` : seen.length === 1 ? `${fine === "quiet" ? `${(DANGER[seen[0].u.cls] || "").toLowerCase()} alarm`.trim() : text(named(seen[0].u)).replace(/^the /, "")} ${fine}` : `${seen.length} ${many} ${fine}`);
    if (on.length) bits.push(`${words(on.slice(0, 3).map((i) => (i.u.label || i.u.name).replace(/^the /, "")))} ${fine === "dry" ? "wet" : fine === "locked" ? (on.some((i) => stuck.has(i.u.key)) ? "not locked" : "unlocked") : fine === "quiet" ? "sounding" : "open"}`);
    if (blind.length) bits.push(`${words(blind.slice(0, 3).map((i) => (i.u.label || i.u.name).replace(/^the /, "")))} not answering`);
    return { ok: !on.length && !blind.length, blind: blind.length > 0, on: on.length, text: bits.join(", "), all: seen.length > 0 && !on.length && !blind.length };
  };
  const shut = at((u) => u.kind === "door"), wins = shut.filter((i) => i.u.cls === "window").length;
  const [one, many] = !wins ? ["door", "doors"] : wins === shut.length ? ["window", "windows"] : ["door or window", "doors and windows"];
  const locks = tell(at((u) => u.kind === "lock"), "locked", "door", "doors"), doors = tell(shut, "closed", one, many);
  const leaks = tell(at((u) => u.kind === "bad" && u.cls === "moisture"), "dry", "leak sensor", "leak sensors");
  const smoke = tell(at((u) => u.kind === "bad" && ALARM.has(u.cls) && u.cls !== "moisture"), "quiet", "alarm", "alarms");
  const rows = [], join = (...p) => p.filter(Boolean).map((r) => r.text).join(" · ");
  const loose = x.facts.filter((f) => f.tier === "loose");
  const usualOpen = new Set([...x.passing, ...x.facts.filter((f) => f.tier === "going" && (f.group === "unlocked" || f.group === "open")).map((f) => f.u.key)]); // open, and nothing to worry about
  if (locks || doors) rows.push({ name: "Secure", ok: [locks, doors].every((r) => !r || r.ok || (!r.blind && at((u) => u.kind === "lock" || u.kind === "door").filter((i) => i.a.on).every((i) => usualOpen.has(i.u.key)))), blind: !!(locks?.blind || doors?.blind), text: join(locks, doors) });
  if (leaks || smoke) rows.push({ name: "Safe", ok: [leaks, smoke].every((r) => !r || r.ok), blind: !!(leaks?.blind || smoke?.blind), text: join(leaks, smoke) });
  const warm = w.units.filter((u) => u.kind === "climate").map((u) => w.climateAt(u, T)).filter((r) => r && known(r.current) && Number.isFinite(+r.current)).sort((a, b) => a.current - b.current), heat = warm[(warm.length - 1) >> 1]; // (of several, the middle one)
  if (heat) { const f = going.find((g) => g.group === "heating" || g.group === "cooling"); rows.push({ name: "Inside", ok: true, text: `${Math.round(heat.current)}°${f ? ` and ${f.group === "heating" ? "warming" : "cooling"} to ${f.target}°` : ""}` }); }
  const set = x.aside.filter((f) => f.tier !== "alarm").map((f) => ({ key: f.u.key, text: `${(f.u.label || f.u.name).replace(/^the /, "")} ${f.aside === "hush" ? (f.u.kind === "lights" ? "left as they are for now" : "left as it is for now") : f.u.kind === "lights" ? "are normal here at this hour" : "is normal here at this hour"}` }));
  const days = Math.floor((w.now - w.since) / 86400 + 0.05), learning = days < ENOUGH;
  rows.push({ name: "In order", ok: !loose.length, text: loose.length ? `${loose.length} ${loose.length === 1 ? "thing" : "things"} out of the ordinary` : learning ? `nothing left open or on that should not be; what is usual here is still being learned (${Math.max(0, days)} of ${ENOUGH} days)` : [...x.lit, ...going.filter((f) => f.group === "tv" || f.group === "speaker").map((f) => f.u)].some((u) => rare(daysLike(w, u, T))) ? "nothing that needs you" : "nothing on that is usually off", more: set });
  // (One that is offline on purpose and does not answer is neither missed nor counted as connected.)
  const watch = at((u) => u.kind === "lock" || u.kind === "door" || (u.kind === "bad" && ALARM.has(u.cls))).filter((i) => i.a.on !== null || (i.a.since !== null && !i.u.quiet)), blind = watch.filter((i) => i.a.on === null);
  // Named after what is watched here: "door and safety sensors", "window sensors", "the one door sensor".
  const sort = (i) => (i.u.kind === "bad" ? "safety" : i.u.cls === "window" ? "window" : "door"), sorts = ["door", "window", "safety"].filter((k) => watch.some((i) => sort(i) === k));
  const n = watch.length, kinds = `${words(sorts)} ${n === 1 ? "sensor" : "sensors"}`;
  if (n) rows.push({ name: "Seen", ok: !blind.length, blind: blind.length > 0, text: blind.length ? `${n - blind.length} of ${n} ${kinds} connected` : n === 1 ? `the one ${kinds} is connected` : `${n === 2 ? "both" : `all ${n}`} ${kinds} connected` });
  const sum = [];
  if (x.lit.length) sum.push(`${x.lit.length} ${x.lit.length === 1 ? "room" : "rooms"} lit`);
  for (const c of clauses(w, going.filter((f) => ["tv", "speaker", "heating", "cooling", "cleaning", "returning"].includes(f.group)), false)) sum.push(text(c.parts).replace(/^the house is (warming|cooling) to .*$/, (m, v) => `the ${v === "warming" ? "heating" : "cooling"} on`).replace(/ is(?: still)? (on|playing)/, " $1").replace(/ are (on|playing)/, " $1"));
  const all = [...x.lit, ...going.filter((f) => f.group === "tv" || f.group === "speaker").map((f) => f.u)].every((u) => common(daysLike(w, u, T)));
  const usual = sum.length ? `${cap(sum.join(", "))}${loose.length || !all ? "." : ": as usual at this hour."}` : "";
  const proof = [locks?.all && "Locked", doors?.all && "Closed", leaks?.all && "Dry", smoke?.all && "No smoke"].filter(Boolean);
  return { rows, usual, proof, blind, none: !w.units.some((u) => u.kind !== "person" && w.active(u, T).on !== null) };
}

/** Who is home: home, out, or cannot be told (a phone that does not answer is not "out"). */
function people(w, T, x, h12) {
  const n = x.people.length, is = (l) => (l.length === 1 ? "is" : "are");
  const home = x.home.map((u) => u.name), out = x.out.map((u) => u.name), unsure = x.unsure.map((u) => u.name);
  if (!n) return "";
  if (!out.length && !unsure.length) return n > 1 ? "Everyone’s home." : `${home[0]} is home.`;
  if (x.away) {
    const ago = T - x.sinceAway, days = Math.round((midnight(T, w.tz) - midnight(x.sinceAway, w.tz)) / 86400);
    if (x.awayOpen) return ago >= 86400 ? `Nobody’s been home for more than ${span(Math.floor(ago / 86400) * 86400)}.` : "Nobody’s home."; // when they left is before the history
    if (days >= 7) return `Nobody’s been home for ${span(Math.floor(ago / 86400) * 86400)}.`;
    return `Nobody’s been home since ${days <= 0 ? clock(x.sinceAway, w.tz, { h12, ampm: false }) : since(x.sinceAway, T, w.tz, { h12 })}.`;
  }
  if (!home.length && !out.length) return "Who is home cannot be told.";
  const told = [home.length && `${words(home)} ${is(home)} home`, out.length && `${words(out)} ${is(out)} out`].filter(Boolean).join(", ");
  return `${told}${unsure.length ? `; where ${words(unsure)} ${is(unsure)} cannot be told` : ""}.`;
}

/**
 * What the screen says at T.
 * -> { t, tone, stamp, hero: parts, why, proof, body: parts, go, does, later, checked, facts }
 * A part is a string, or { t, k, m }: words a finger can reach (k: the thing, m: amber).
 */
export function say(w, T, { live = false, teach, upkeep = [] } = {}) {
  const x = facts(w, T, { live, teach }), tier = (t) => x.facts.filter((f) => f.tier === t);
  const alarm = tier("alarm").sort(worst), loose = tier("loose"), going = tier("going"), small = tier("small");
  const l = local(T, w.tz), h12 = w.opts.h24 !== true;
  let who = people(w, T, x, h12);
  const silent = small.filter((f) => f.group === "silent");
  const pack = w.opts.package?.entity && T >= w.now - 120 && w.states[w.opts.package.entity]?.state === "on" ? w.opts.package : null;
  const look = checked(w, T, x, going);
  let tone, hero, why = "", clip = null;
  const where = (a) => (a.u.place && a.u.label === a.u.place ? ` in ${a.u.place}` : ` at ${a.u.label || a.u.name}`);
  const quieted = x.aside.filter((f) => f.tier === "alarm").sort(worst); // danger a person has silenced: said, but no longer shouted
  // Two dangers of different kinds are both named ("Smoke in the kitchen, and water at the basement."); the rest counted.
  const danger = (a, i) => `${i ? (DANGER[a.group] || "danger").toLowerCase() : DANGER[a.group] || "Danger"}${where(a)}`;
  const named = heads(alarm.length ? alarm : quieted);

  if (alarm.length) {
    tone = "alarm";
    const rest = alarm.length - named.length;
    hero = [named.map(danger).join(rest ? ", " : ", and "), rest ? `, and ${rest} more.` : "."];
  } else if (quieted.length) {
    tone = "note";
    const a = quieted[0], rest = quieted.length - named.length;
    hero = [`${named.map(danger).join(" and ")}, `, { t: "silenced", k: a.u.key, m: true }, rest ? `, and ${rest} more.` : "."];
    why = a.until ? `Silenced until ${clock(a.until, w.tz, { h12 })}. The sensor still reports it.` : "Marked as handled. This stays here until the sensor is clear again.";
  } else if (loose.length) {
    tone = "note";
    const cl = clauses(w, loose, true), shown = cl.slice(0, 2), more = cl.slice(2).reduce((s, c) => s + c.facts.length, 0);
    hero = capParts([...and(shown.map((c) => c.parts), ", and "), ...(more ? [", and ", { t: `${more} more`, k: "group:more", m: true }] : []), x.away ? ", and nobody’s home." : "."]);
    if (x.away) who = "";
    const told = shown.flatMap((c) => c.facts).slice(0, 2);
    why = told.map((f) => reason(w, T, f, told.length > 1)).join(" ");
  } else if (pack) {
    tone = "note";
    hero = ["Someone left a ", { t: "package", k: "package", m: true }, ` ${pack.where || "at the door"}.`];
    clip = { camera: pack.camera, path: pack.path };
  } else {
    tone = "calm";
    hero = [look.none ? (w.units.some((u) => u.kind !== "person") ? "Nothing here answers." : "Nothing to watch here yet.") : look.blind.length ? "All seems well." : "All is well."];
  }

  // What is running, as one paragraph.
  const body = [];
  if (alarm.length) {
    const a = alarm[0];
    body.push(`Detected ${a.open ? "some time ago" : a.atLeast ? `more than ${span(a.lasted)} ago` : ago(a.lasted)}.`); // (before the history begins: no time at all)
    if (who) body.push(" ", who);
    if (loose.length) body.push(" Also, ", ...and(clauses(w, loose, false).slice(0, 2).map((c) => c.parts), ", and "), ".");
  } else {
    if (who) body.push(who);
    if (quieted.length && loose.length) body.push(who ? " " : "", "Also, ", ...and(clauses(w, loose, false).slice(0, 2).map((c) => c.parts), ", and "), ".");
    const run = clauses(w, going, false).slice(0, 3);
    if (run.length) body.push(body.length ? " " : "", ...capParts(and(run.map((c) => c.parts), ", and ")), ".");
    if (pack && tone !== "note" || (pack && loose.length)) body.push(body.length ? " " : "", "A ", { t: "package", k: "package" }, ` is ${pack.where || "at the door"}.`);
    for (const f of silent.slice(0, 2)) body.push(body.length ? " " : "", cap(`${f.u.label || f.u.name}${f.u.kind === "bad" ? " sensor" : ""} has not answered since ${since(f.since, T, w.tz, { h12 })}.`));
    if (silent.length > 2) body.push(` So have ${silent.length - 2} more.`);
  }

  // In danger, the one button is for the danger, and only for one the headline names. A silenced leak keeps its
  // shut-off while the valve can still be shut.
  const fix = alarm.length ? named.filter((f) => f.fix) : [...named.filter((f) => f.fix), ...loose.filter((f) => f.fix)];
  let go = button(fix), does = go?.does || ((alarm.length ? alarm : quieted).some((f) => f.shut) ? "The main water valve is closed." : "");
  if (!go && pack && tone === "note" && pack.path) go = { label: "Watch", icon: "play", path: pack.path, count: 0, calls: [] };
  const unfixable = loose.filter((f) => !f.fix);
  if (tone === "note" && unfixable.length && loose.length && !go?.does) does = unfixable.length === loose.length ? (loose.length === 1 ? "This one needs a hand: the house cannot do it." : "These need a hand: the house cannot do them.") : `${cap(words(unfixable.slice(0, 2).map((f) => f.u.label || f.u.name)))} ${unfixable.length === 1 ? "needs" : "need"} a hand.`;

  const later = [...small.filter((f) => f.group === "look").map((f) => `${f.u.name.toLowerCase()} needs a look`), ...upkeep.map((i) => i.text + (i.since ? ` since ${since(i.since, T, w.tz, { h12 })}` : ""))];
  return {
    t: T, tone, blind: look.blind.length > 0, hero, why, clip, body, go, does,
    stamp: tone === "alarm" ? `Right now · ${clock(T, w.tz, { h12 })}` : `${l.weekday} ${partOfDay(T, w.tz)} · ${clock(T, w.tz, { h12, ampm: false })}`,
    proof: tone === "calm" ? look.proof : [], checked: look.rows, usual: look.usual,
    later: later.slice(0, 3).join(" · ") + (later.length > 3 ? ` · ${later.length - 3} more` : ""),
    loose: loose.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, group: f.group, why: f.why, since: f.since, lasted: f.lasted, atLeast: !!f.atLeast, fix: f.fix, reason: reason(w, T, f, false), usual: f.usual || daysLike(w, f.u, T) })),
    alarm: alarm.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, group: f.group, since: f.since })),
    aside: x.aside.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, how: f.aside, alarm: f.tier === "alarm", group: f.group, until: f.until || 0, since: f.since })),
    away: x.away, night: x.night, home: x.home.map((u) => u.key).join(","), key: `${tone}|${text(hero)}`,
  };
}
export { text };
