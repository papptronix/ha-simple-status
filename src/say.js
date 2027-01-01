// From what is worth a word to what the screen says: one sentence, its reason, one button, what is running, what was
// checked. Built from templates in a fixed order, so the same state always gives the same words, and no sentence
// says more than the sensors do.
import { ago, clock, local, midnight, silentFor, since, span } from "./clock.js";
import { facts } from "./facts.js";
import { alone as silentThings } from "./quiet.js";
import { common, daysLike, ENOUGH, rare } from "./usual.js";
import { ALARM, known } from "./world.js";

const ORDER = ["cold", "unlocked", "open", "power", "running", "lit", "bed", "tv", "speaker", "heating", "cooling", "cleaning", "returning"];
export const BED = { heat: "warming", cool: "cooling", dry: "drying", fan_only: "airing" }; // what a bed is doing, when no number says it
const STATE = { unlocked: ["unlocked", "locked"], open: ["open", "closed"], lit: ["on", "off"], tv: ["on", "off"], speaker: ["playing", "off"], running: ["running", "off"] };
const VERB = { lock: "Lock", close: "Close", off: "Turn off", pause: "Pause", stop: "Stop", dock: "Send home" };
const SHORT = { unlocked: "lock up", open: "close up", lit: "lights off", tv: "TV off", speaker: "music off", running: "water off" };
export const DANGER = { moisture: "Water", smoke: "Smoke", gas: "Gas", carbon_monoxide: "Carbon monoxide" };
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
/** [[a], [b], [c]] -> a · b · c (parts). */
const joined = (list, by) => list.flatMap((p, i) => (i ? [by, ...p] : p));
const words = (list) => (list.length < 2 ? list.join("") : list.slice(0, -1).join(", ") + " and " + list[list.length - 1]);
/** "the back door" -> "the ", [back door] : the name is the part a finger can reach. l: said by another name than its own. */
function named(u, m, l = u.label || u.name) {
  return /^the /.test(l) ? ["the ", { t: l.slice(4), k: u.key, m }] : [{ t: l, k: u.key, m }];
}
/** A room whose lights are on as usual, by the room: "the ", [bedroom]. Touched, the button is that room's own "Turn off" (see touch). */
const room = (u) => named(u, false, u.place);
/** "the hall sensor has not answered since 4:40 PM." (when: "since 4:40 PM", "for 9 days"): the name is a word, for since when and for its own page (see touch). */
const unheard = (f, when) => [...named(f.u, false, `${f.u.label || f.u.name}${f.u.kind === "bad" ? " sensor" : ""}`), ` has not answered ${when}.`];

const several = (u) => u.kind === "light" && /lights$/.test(u.label || ""); // "the fairy lights are"
/** When a thing fell silent, as the end of a sentence: "at 11:31 PM", "yesterday at 11:31 PM", "on Saturday", "9 days ago". */
export const whenAt = (t, T, tz, o) => { const s = since(t, T, tz, o); return / ago$/.test(s) ? s : /^yesterday /.test(s) ? s.replace(" ", " at ") : /^\d/.test(s) ? `at ${s}` : `on ${s}`; };
/**
 * What a lock or door last said before it fell silent, and no more than that: "the front door was unlocked when it
 * stopped answering at 11:31 PM". Never "is unlocked": it may have been locked since, unseen.
 */
function last(fs, m) {
  const f = fs[0], state = f.how || f.group, lock = f.how === "jammed" && !/(?:lock|deadbolt)$/.test(f.u.label || "") ? " lock" : "";
  if (fs.length === 1) return [...named(f.u, m), `${lock} was ${state} when it stopped answering ${f.when}`];
  return [...and(fs.map((x) => named(x.u, m))), ` were ${state} when they stopped answering`]; // (each at its own time: in its reason)
}
/** For how long, in the order the sentence names them: "For 1 h 20 min and 40 min." "": of more than two, or where it is not known or only just so (then what makes them worth a word is said: see because). */
function lasting(fs) {
  if (fs.length > 2 || !fs.every((f) => f.lasted >= 60 && f.held === undefined && f.group !== "cold" && f.group !== "power")) return "";
  const t = fs.map((f) => `${f.atLeast ? "more than " : ""}${span(f.lasted)}`);
  return `${t[1] && t[0] === t[1] ? "Both for" : "For"} ${[...new Set(t)].join(" and ")}.`;
}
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
    if (n > 2) { // "where they usually are not" only when that is so of every one. Other lights may be on as on every evening: the count never reads as all there are.
      const what = fs.every((f) => f.u.kind === "lights") ? "rooms" : "places", all = (why) => fs.every((f) => f.why === why), more = !all("rare") && !all("long") && fs.every((f) => f.why !== "away");
      const where = `${n} ${more ? "more " : ""}${what}`, why = all("rare") ? " where they usually are not" : all("long") ? " longer than usual" : more ? " than usual" : "";
      return [X("lights"), ` are${why ? "" : still} on in ${where}${why}`];
    }
    return [...and(fs.map((f) => named(f.u, m))), ` ${n === 1 && fs[0].u.kind === "light" && !several(fs[0].u) ? "is" : "are"}${still} on`];
  }
  if (group === "cold") return [`it’s only `, X(`${fs[0].current}°`, fs[0]), ` ${w.units.filter((u) => u.kind === "climate").length > 1 && fs[0].u.place ? `in ${fs[0].u.place}` : "inside"}`];
  if (group === "power") return fs[0].u.area ? [...and(fs.map((f) => named(f.u, m))), " may have lost power"] : [X(fs[0].u.label, fs[0]), " is not answering"];
  if (group === "bed") {
    // One's own first. Each with the number it is set to, and that number is the word; "cooling" where it is none.
    // The second one short: "your bed is at 88°, Sam’s at 84°".
    if (n > 2) return [X(`${n} beds`), " are on"];
    const l = fs.slice().sort((a, b) => w.mine(b.u) - w.mine(a.u)), own = (f) => (w.mine(f.u) ? "your bed" : f.u.label || f.u.name);
    const is = (f) => (f.target !== null ? " at " : " "), word = (f) => X(f.target !== null ? `${w.deg(f.target)}°` : BED[f.mode] || "on", f);
    const [a, b] = l, more = !b ? [] : /’s bed$/.test(own(b)) ? [`, ${own(b).slice(0, -4)}${b.target !== null ? "" : " is"}${is(b)}`, word(b)] : [` and ${own(b)} is${is(b)}`, word(b)];
    return [`${own(a)} is${is(a)}`, word(a), ...more];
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
    if (all === 1 || !places.length) return ["the house is ", { ...X(`${verb} to ${fs[0].target}°`, fs[0]), p: fs[0].progress }];
    return [X(`the ${group}`, n === 1 ? fs[0] : null), ` is on in ${words(places)}`];
  }
  if (group === "cleaning") {
    if (n > 1) return [X(`${n} robots`), " are cleaning"];
    const one = w.units.filter((u) => u.kind === "vacuum").length === 1, p = fs[0].progress;
    if (p) return [...(one ? ["the "] : []), { ...X(`${one ? "robot" : fs[0].u.name} is ${Math.round(p * 100)} % done`, fs[0]), p }];
    return one ? ["the ", X("robot", fs[0]), " is cleaning"] : [X(fs[0].u.name, fs[0]), " is cleaning"];
  }
  if (group === "returning") { // on its way to the dock: no longer cleaning
    if (n > 1) return [X(`${n} robots`), " are heading back"];
    return w.units.filter((u) => u.kind === "vacuum").length === 1 ? ["the ", X("robot", fs[0]), " is heading back"] : [X(fs[0].u.name, fs[0]), " is heading back"];
  }
  if (group === "running") return [...and(fs.slice(0, 2).map((f) => [X(f.u.name, f)])), ` ${be}${still} running`];
  return [];
}
function clauses(w, fs, m) {
  const by = new Map(), sort = (f) => (f.held === undefined ? f.group : `was ${f.how || f.group}`); // what is silent is told apart from what is so now
  for (const f of fs.slice().sort((a, b) => ORDER.indexOf(a.group) - ORDER.indexOf(b.group) || (a.since || 0) - (b.since || 0))) { if (!by.has(sort(f))) by.set(sort(f), []); by.get(sort(f)).push(f); }
  return [...by.values()].map((l) => ({ group: l[0].group, facts: l, parts: l[0].held === undefined ? clause(w, l[0].group, l, m) : last(l, m) })).filter((c) => c.parts.length);
}

/** The house does not get warm: what it is set to, and for how long it has been cold. */
const chill = (f) => `set to ${f.target}°${f.lasted >= 60 ? `, and under ${f.least}° for ${f.atLeast ? "more than " : ""}${span(f.lasted)}` : ""}`;

/** "the last 10", or "10" where days after that moment were counted too. */
const outOf = (d) => (d.near ? `${d.days}` : `the last ${d.days}`);

/** "3 things there stopped answering at 6:40 PM". */
const gone = (f, T, w) => `${f.things.length} things${f.u.area ? " there" : ""} stopped answering ${whenAt(f.since, T, w.tz, { h12: w.opts.h24 !== true })}`;

/** Why a loose end is one, in a line: how long, and what the home's own days say. */
function reason(w, T, f, many, inside) {
  const st = STATE[f.group] || ["on", "off"], h = local(T, w.tz).h, nights = h >= 18 || h < 6 ? "nights" : "days", it = f.u.kind === "lights" || several(f.u) ? "they were" : "it was";
  if (f.group === "cold") return `${f.current}°, ${chill(f)}.`;
  if (f.group === "power") return `${gone(f, T, w)}: ${words(f.things.map((i) => i.name))}.`;
  const first = f.held !== undefined ? `${f.how || st[0]} when it stopped answering ${f.when}` : `${f.how || st[0]} ${f.atLeast ? "for more than" : "for"} ${span(f.lasted)}`;
  const d = f.usual || (f.why === "night" ? daysLike(w, f.u, T) : null);
  let ev = "";
  if (f.why === "away") ev = inside ? "someone is inside" : "nobody is home";
  else if (f.why === "night") ev = d && d.days >= 3 ? (d.on * 2 <= d.days ? `at this hour ${it} ${st[1]} on ${d.days - d.on} of ${outOf(d)} nights` : `as on ${d.on} of ${outOf(d)} nights`) : "it is night";
  else if (f.why === "rare" && d) ev = `at this hour ${it} ${st[1]} on ${d.days - d.on} of ${outOf(d)} ${nights}`;
  else if (f.why === "long") ev = `usually ${st[0]} for under ${span(f.run)}` + (f.seen >= 1200 ? `, and nobody was seen there for ${span(f.seen)}` : "");
  const lead = many ? `${cap((f.u.label || f.u.name).replace(/^the /, ""))}: ${first}` : cap(first);
  return `${lead}${ev ? `; ${ev}` : ""}.`;
}

/** What makes the sentence worth saying, in one short line: how long is in the sentence already. "Locked at this hour on 10 of the last 10 nights." */
function because(w, T, told, brief = false) { // brief: "Usually locked at this hour." where that is so on most days (the count is under what was checked)
  const h = local(T, w.tz).h, nights = h >= 18 || h < 6 ? "nights" : "days", ev = [];
  for (const f of told) {
    const st = STATE[f.group] || ["on", "off"], d = f.usual || (f.why === "night" ? daysLike(w, f.u, T) : null);
    if (f.why === "cold") ev.push({ f, text: chill(f) });
    else if (f.why === "power") ev.push({ f, text: gone(f, T, w) });
    else if (f.why === "long") ev.push({ f, text: `usually ${st[0]} for under ${span(f.run)}${f.seen >= 1200 ? `, and nobody seen there for ${span(f.seen)}` : ""}` });
    else if ((f.why === "rare" && d) || (f.why === "night" && d?.days >= 3)) { const as = d.on * 2 <= d.days; ev.push({ f, word: as ? st[1] : st[0], k: as ? d.days - d.on : d.on, n: d.days, of: outOf(d) }); }
  }
  if (!ev.length) return "";
  const most = (e) => e.n && e.k >= 0.7 * e.n;
  if (brief && ev.every(most)) return `${told.length > ev.length ? `${cap((ev[0].f.u.label || ev[0].f.u.name).replace(/^the /, ""))}: usually` : "Usually"} ${[...new Set(ev.map((e) => e.word))].join(" and ")} at this hour.`;
  const [a, b] = ev, on = (e) => `${e.k} of ${e.of} ${nights}`;
  if (told.length === 2 && ev.length === 2 && a.n && a.n === b.n) {
    if (a.k === b.k) return `${cap(a.word === b.word ? a.word : `${a.word} and ${b.word}`)} at this hour on ${on(a)}.`;
    return `At this hour ${a.word} on ${a.k} and ${b.word} on ${on(b)}.`;
  }
  const line = a.n ? `${a.word} at this hour on ${on(a)}` : a.text;
  return `${told.length > 1 ? `${cap((a.f.u.label || a.f.u.name).replace(/^the /, ""))}: ${line}` : cap(line)}.`;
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

/** What was looked at, and what it showed: the proof behind "All is well." past: the home's history is in the world. */
function checked(w, T, x, going, past, live) {
  // (What does not answer just now cannot be told: not "locked" or "dry", and not "unlocked" or "wet" either. When
  // everything that is watched is silent at once, that is so from the first second: no restart's two minutes.)
  const grace = w.dark() ? 0 : undefined;
  const at = (pred) => w.units.filter(pred).map((u) => { const a = w.active(u, T), s = a.on !== null ? w.silence(u, T, grace) : 0; return { u, a: s ? { ...a, on: null, since: T - s } : a }; });
  const stuck = new Set(x.facts.filter((f) => f.how).map((f) => f.u.key)); // a lock on its way or jammed: not "unlocked"
  const usualOpen = new Set([...x.passing, ...x.facts.filter((f) => f.tier === "going" && (f.group === "unlocked" || f.group === "open")).map((f) => f.u.key)]); // open, and nothing to worry about
  // (What is not as it should be is marked, `no`: the page can show that much of a row in its own colour, and not the good news beside it.)
  const tell = (list, fine, one, many) => {
    if (!list.length) return null;
    const blind = list.filter((i) => i.a.on === null && i.a.since !== null && !i.u.quiet), on = list.filter((i) => i.a.on === true), seen = list.filter((i) => i.a.on !== null);
    if (!seen.length && !blind.length) return null; // (off on purpose: nothing to say of it)
    const n = seen.length - on.length, bits = [], bare = (i) => (i.u.label || i.u.name).replace(/^the /, "");
    // (Of several, what is open or unlocked is counted, not named again: the sentence names it, or the line under it.)
    const odd = on.some((i) => !usualOpen.has(i.u.key)), mark = (t) => (odd ? { t, no: true } : t);
    if (seen.length > 1 || (seen.length && !on.length)) bits.push([on.length ? mark(`${n} of ${seen.length} ${seen.length === 1 ? one : many} ${fine}`) : seen.length === 1 ? `${fine === "quiet" ? `${(DANGER[seen[0].u.cls] || "").toLowerCase()} alarm`.trim() : bare(seen[0])} ${fine}` : `${seen.length} ${many} ${fine}`]);
    if (on.length && seen.length === 1) bits.push([mark(`${words(on.slice(0, 3).map(bare))} ${fine === "dry" ? "wet" : fine === "locked" ? (on.some((i) => stuck.has(i.u.key)) ? "not locked" : "unlocked") : fine === "quiet" ? "sounding" : "open"}`)]);
    // (What does not answer is named as a word: touched, it says since when, and its name there opens its own page.)
    if (blind.length) bits.push([...and(blind.slice(0, 3).map((i) => [{ t: bare(i), k: i.u.key }])), " not answering"].map((p) => (typeof p === "string" ? { t: p, no: true } : { ...p, no: true })));
    const parts = joined(bits, ", ");
    return { ok: !on.length && !blind.length, blind: blind.length > 0, on: on.length, parts, text: text(parts), all: seen.length > 0 && !on.length && !blind.length };
  };
  const shut = at((u) => u.kind === "door"), wins = shut.filter((i) => i.u.cls === "window").length;
  const [one, many] = !wins ? ["door", "doors"] : wins === shut.length ? ["window", "windows"] : ["door or window", "doors and windows"];
  const locks = tell(at((u) => u.kind === "lock"), "locked", "door", "doors"), doors = tell(shut, "closed", one, many);
  const leaks = tell(at((u) => u.kind === "bad" && u.cls === "moisture"), "dry", "leak sensor", "leak sensors");
  const smoke = tell(at((u) => u.kind === "bad" && ALARM.has(u.cls) && u.cls !== "moisture"), "quiet", "alarm", "alarms");
  const rows = [], join = (...p) => { const parts = joined(p.filter(Boolean).map((r) => r.parts), " · "); return { parts, text: text(parts) }; };
  const loose = x.facts.filter((f) => f.tier === "loose");
  if (locks || doors) rows.push({ name: "Secure", ok: [locks, doors].every((r) => !r || r.ok || (!r.blind && at((u) => u.kind === "lock" || u.kind === "door").filter((i) => i.a.on).every((i) => usualOpen.has(i.u.key)))), blind: !!(locks?.blind || doors?.blind), ...join(locks, doors) });
  if (leaks || smoke) rows.push({ name: "Safe", ok: [leaks, smoke].every((r) => !r || r.ok), blind: !!(leaks?.blind || smoke?.blind), ...join(leaks, smoke) });
  const warm = w.units.filter((u) => u.kind === "climate").map((u) => ({ ...w.climateAt(u, T), key: u.key })).filter((r) => known(r.current) && Number.isFinite(+r.current)).sort((a, b) => a.current - b.current);
  // Of several, the one that is at work, with its own target ("66° and warming to 70°", never one's reading beside another's target); else the middle one.
  const work = going.find((g) => g.group === "heating" || g.group === "cooling"), own = work && warm.find((r) => r.key === work.u.key), heat = own || warm[(warm.length - 1) >> 1];
  if (heat) rows.push({ name: "Inside", ok: !loose.some((f) => f.group === "cold"), key: heat.key, text: `${w.deg(heat.current)}°${own ? ` and ${work.group === "heating" ? "warming" : "cooling"} to ${work.target}°` : ""}` });
  const set = x.aside.filter((f) => f.tier !== "alarm").map((f) => ({ key: f.u.key, text: `${(f.u.label || f.u.name).replace(/^the /, "")} ${f.aside === "hush" ? "snoozed" : "always snoozed at this hour"}` }));
  const days = Math.floor((w.now - w.since) / 86400 + 0.05), learning = days < ENOUGH;
  rows.push({ name: "In order", ok: !loose.length, text: loose.length ? `${loose.length} ${loose.length === 1 ? "thing" : "things"} out of the ordinary` : !past ? "nothing left open or on that should not be" : learning ? `nothing left open or on that should not be; what is usual here is still being learned (${Math.max(0, days)} of ${ENOUGH} days)` : [...x.lit, ...going.filter((f) => f.group === "tv" || f.group === "speaker").map((f) => f.u)].some((u) => rare(daysLike(w, u, T))) ? "nothing that needs you" : "nothing on that is usually off", more: set });
  // (One that is offline on purpose and does not answer is neither missed nor counted as connected.)
  const watch = at((u) => u.kind === "lock" || u.kind === "door" || (u.kind === "bad" && ALARM.has(u.cls))).filter((i) => i.a.on !== null || (i.a.since !== null && !i.u.quiet)), blind = watch.filter((i) => i.a.on === null);
  // Named after what is watched here: "door and safety sensors", "window sensors", "the one door sensor".
  const sort = (i) => (i.u.kind === "bad" ? "safety" : i.u.cls === "window" ? "window" : "door"), sorts = ["door", "window", "safety"].filter((k) => watch.some((i) => sort(i) === k));
  const n = watch.length, kinds = `${words(sorts)} ${n === 1 ? "sensor" : "sensors"}`;
  if (n) rows.push({ name: "Seen", ok: !blind.length, blind: blind.length > 0, text: blind.length ? `${n - blind.length} of ${n} ${kinds} connected` : n === 1 ? `the one ${kinds} is connected` : `${n === 2 ? "both" : `all ${n}`} ${kinds} connected` });
  // Everything else that is off the network, by its own name. It is no loose end: it only stands here.
  const mute = live ? silentThings(w.quiets, T) : [], few = mute.length > 4 ? mute.slice(0, 3) : mute;
  if (mute.length) rows.push({ name: "Silent", ok: false, blind: true, parts: ["Not answering: ", ...and([...few.map((i) => [{ t: i.name, k: i.key, no: true }]), ...(mute.length > few.length ? [[{ t: `${mute.length - few.length} more`, k: "silent", no: true }]] : [])])], text: `not answering: ${words(mute.map((i) => i.name))}` });
  const sum = [];
  if (x.lit.length) sum.push(`${x.lit.length} ${x.lit.length === 1 ? "room" : "rooms"} lit`);
  for (const c of clauses(w, going.filter((f) => ["tv", "speaker", "heating", "cooling", "cleaning", "returning"].includes(f.group)), false)) sum.push(text(c.parts).replace(/^the house is (warming|cooling) to .*$/, (m, v) => `the ${v === "warming" ? "heating" : "cooling"} on`).replace(/ is(?: still)? (on|playing)/, " $1").replace(/ are (on|playing)/, " $1"));
  const all = [...x.lit, ...going.filter((f) => f.group === "tv" || f.group === "speaker").map((f) => f.u)].every((u) => common(daysLike(w, u, T)));
  const usual = sum.length ? `${cap(sum.join(", "))}${loose.length || !all ? "." : ": as usual at this hour."}` : "";
  const proof = [locks?.all && "Locked", doors?.all && "Closed", leaks?.all && "Dry", smoke?.all && "No smoke"].filter(Boolean);
  return { rows, usual, proof, blind, heat: heat && { ...heat, to: own ? work.target : undefined }, none: !w.units.some((u) => u.kind !== "person" && w.active(u, T).on !== null) };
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

/** The same in two or three words, for the corner of the screen. "": it cannot be told, or nobody is known. */
function whereabouts(w, T, x, h12) {
  const n = x.people.length, home = x.home.map((u) => u.name), out = x.out.map((u) => u.name);
  if (!n || x.unsure.length) return "";
  if (!out.length) return n > 1 ? "Everyone home" : `${home[0]} home`;
  if (x.away) {
    const days = Math.round((midnight(T, w.tz) - midnight(x.sinceAway, w.tz)) / 86400);
    return x.awayOpen ? "Nobody home" : days <= 0 ? `Out since ${clock(x.sinceAway, w.tz, { h12, ampm: false })}` : days === 1 ? "Out since yesterday" : days < 7 ? `Out since ${local(x.sinceAway, w.tz).weekday}` : `Out for ${days} days`;
  }
  return out.length === 1 ? `${out[0]} out` : home.length === 1 ? `${home[0]} home` : `${home.length} of ${n} home`;
}

/** A sentence of an earlier moment, in the past: "The back door was still unlocked.", so that nobody takes it for how things are. parts: its strings and names; a name stays as it is. */
export const inPast = (parts) => parts.map((p) => (typeof p === "string" ? was(p) : / is \d+ % done$/.test(p.t) ? { ...p, t: was(p.t) } : p));
const WAS = { is: "was", are: "were", has: "had", have: "had", seems: "seemed", answers: "answered" };
const was = (s) => s.replace(/\b([Nn]obody|[Ee]veryone)’s been\b/g, "$1 had been").replace(/\b([Nn]obody|[Ee]veryone|[Ii]t)’s\b/g, "$1 was").replace(/(?<!may )\b(?:is|are|has|have|seems|answers)\b/g, (v) => WAS[v]);

/**
 * What the screen says at T.
 * -> { t, tone, stamp, who, hero: parts, why, odd, because, proof, body: parts, go, does, later, wait: later as parts, checked, facts }
 * hero: the sentence. It never says how long, so it stays the same while time passes (it is what identifies the screen);
 * why: one short line under it, for how long; odd: what makes it worth a word ("Usually locked at this hour."), and
 * because: the same with its count, for what was checked.
 * A part is a string, or { t, k, m, p }: words a finger can reach (k: the thing, m: amber, p: how far along, 0 to 1).
 * doubt: why a calm home is only said to seem well. "starting": Home Assistant has not finished starting, and what it
 * holds may be from before (the proof then claims nothing). "unread": the home's history has not been read (again),
 * so what is unusual cannot be told. past: false when there is no history in the world at all: nothing is being learned.
 */
export function say(w, T, { live = false, teach, upkeep = [], alone = false, inside = false, doubt = "", past = true, warm = true } = {}) { // warm: false where the screen itself says how warm it is (see card._warm)
  const single = w.units.filter((u) => u.kind === "climate" && !u.quiet).length === 1; // alone: the screen says already that nobody is home; inside: and that someone came in and is there now (see trip)
  const x = facts(w, T, { live, teach }), tier = (t) => x.facts.filter((f) => f.tier === t);
  const alarm = tier("alarm").sort(worst), loose = tier("loose"), going = tier("going"), small = tier("small");
  const h12 = w.opts.h24 !== true;
  const who = people(w, T, x, h12);
  for (const f of going) if (f.group === "cleaning" || f.group === "heating" || f.group === "cooling") f.progress = w.progress(f.u, T);
  for (const f of x.facts) if (f.held !== undefined) f.when = whenAt(f.held, T, w.tz, { h12 });
  const mute = (a) => (a.held === undefined ? "" : `The sensor has not answered ${silentFor(a.held, T, w.tz, { h12 })}.`); // a danger whose sensor fell silent
  const silent = small.filter((f) => f.group === "silent");
  const parcel = w.opts.package?.entity ? w.stateAt(w.opts.package.entity, T) : null, pack = parcel?.[0] === "on" ? { ...w.opts.package, since: parcel[1] } : null;
  const look = checked(w, T, x, going, past, live);
  let tone, hero, why = "", evidence = "", odd = "";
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
    why = a.until ? `Silenced until ${clock(a.until, w.tz, { h12 })}. ${mute(a) || "The sensor still reports it."}` : `Marked as handled. ${mute(a) || "This stays here until the sensor is clear again."}`;
  } else if (loose.length) {
    tone = "note";
    const cl = clauses(w, loose, true), shown = cl.slice(0, 2), more = cl.slice(2).reduce((s, c) => s + c.facts.length, 0);
    const end = [...(more ? [", and ", { t: `${more} more`, k: "group:more", m: true }] : []), x.away && inside ? ", and someone is inside." : x.away && !alone ? ", and nobody’s home." : "."]; // (inside: nobody of the household, but someone who came in by a door)
    hero = capParts([...and(shown.map((c) => c.parts), ", and "), ...end]);
    const named = shown.flatMap((c) => c.facts);
    evidence = because(w, T, named); odd = because(w, T, named, true); why = lasting(named) || odd;
  } else {
    tone = "calm";
    hero = [look.none ? (w.units.some((u) => u.kind !== "person") ? "Nothing here answers." : "Nothing to watch here yet.") : look.blind.length || doubt ? "All seems well." : "All is well."];
  }

  // What is running, as one paragraph.
  const body = [], on = clauses(w, going.filter((f) => f.group !== "heating" && f.group !== "cooling"), false).slice(0, 3);
  const busy = on.length ? [...capParts(and(on.map((c) => c.parts), ", and ")), "."] : []; // (for a screen that tells the warmth by itself)
  if (alarm.length) {
    const a = alarm[0];
    body.push(`${cap(a.open ? "some time ago" : a.atLeast ? `more than ${span(a.lasted)} ago` : ago(a.lasted))}.`); // (before the history begins: no time at all)
    if (mute(a)) body.push(` ${mute(a)}`);
    if (loose.length) body.push(" Also, ", ...and(clauses(w, loose, false).slice(0, 2).map((c) => c.parts), ", and "), ".");
  } else {
    if (x.unsure.length && who) body.push(who); // (who can be told of is in the corner)
    if (quieted.length && loose.length) body.push(body.length ? " " : "", "Also, ", ...and(clauses(w, loose, false).slice(0, 2).map((c) => c.parts), ", and "), ".");
    const run = clauses(w, warm || !single ? going : going.filter((f) => f.group !== "heating" && f.group !== "cooling"), false).slice(0, 3);
    if (alone) body.push(...busy); // (the trip shows its package, and there is no room for how warm it is)
    else if (run.length) body.push(body.length ? " " : "", ...capParts(and(run.map((c) => c.parts), ", and ")), ".");
    if (pack && !alone) body.push(body.length ? " " : "", "A ", { t: "package", k: "package" }, ` has been ${pack.where || "at the door"} since ${since(pack.since, T, w.tz, { h12, ampm: false })}.`); // news, never amber: it asks for nothing
    if (tone === "calm" && !look.none && !alone) { // a quiet home still has something to say: which lights are on, and how warm it is
      const bits = [], n = x.lit.length, at = [...new Set(x.lit.map((u) => u.place).filter(Boolean))];
      // One room or two are named, and each name is a word of its own; more are counted, and named when the count is touched.
      if (n) bits.push(n < 3 && at.length === n ? ["lights are on in ", ...and(x.lit.map(room))] : ["lights are on in ", { t: x.lit.every((u) => u.kind === "lights") ? `${n} ${n === 1 ? "room" : "rooms"}` : `${n} ${n === 1 ? "place" : "places"}`, k: "lit" }]);
      if (warm && look.heat && !going.some((f) => f.group === "heating" || f.group === "cooling")) bits.push([bits.length ? "it’s " : "It’s ", { t: `${w.deg(look.heat.current)}°`, k: look.heat.key }, " inside"]);
      if (bits.length) body.push(body.length ? " " : "", ...capParts(and(bits, ", and ")), ".");
    }
    for (const f of silent.slice(0, 2)) body.push(body.length ? " " : "", ...capParts(unheard(f, silentFor(f.since, T, w.tz, { h12 }))));
    if (silent.length > 2) body.push(` So have ${silent.length - 2} more.`);
  }

  // In danger, the one button is for the danger, and only for one the headline names. A silenced leak keeps its
  // shut-off while the valve can still be shut.
  const fix = alarm.length ? named.filter((f) => f.fix) : [...named.filter((f) => f.fix), ...loose.filter((f) => f.fix)];
  const go = button(fix), does0 = go?.does || ((alarm.length ? alarm : quieted).some((f) => f.shut) ? "The main water valve is closed." : "");
  let does = does0;
  // (Nothing here that the house could do: then there is no button, and that says so. Of several, those it cannot do are named.)
  const unfixable = loose.filter((f) => !f.fix);
  if (tone === "note" && unfixable.length && unfixable.length < loose.length && !go?.does) does = `${cap(words(unfixable.slice(0, 2).map((f) => f.u.label || f.u.name)))} ${unfixable.length === 1 ? "needs" : "need"} a hand.`;

  // What can wait, three of it: a battery or a camera is named as a word (touched: its own page behind its name).
  const later = [...small.filter((f) => f.group === "look").map((f) => [`${f.u.name.toLowerCase()} needs a look`]), ...upkeep.map((i) => [{ t: i.name, k: i.entity }, ` ${i.what}${i.since ? ` since ${since(i.since, T, w.tz, { h12 })}` : ""}`])];
  const wait = [...joined(later.slice(0, 3), " · "), ...(later.length > 3 ? [` · ${later.length - 3} more`] : [])];
  return {
    t: T, because: evidence, odd: odd || why, tone, blind: look.blind.length > 0 || !!doubt, hero, why, body, busy, go, does, package: pack, who: whereabouts(w, T, x, h12), people: who,
    look, proof: tone === "calm" && doubt !== "starting" ? look.proof : [], unseen: tone === "calm" ? upkeep.filter((i) => i.kind === "camera").map((i) => i.text) : [], checked: look.rows, facts: x.facts, lit: x.lit, guarded: x.guarded, usual: look.usual,
    later: text(wait), wait, upkeep, silent: live ? w.quiets?.things || [] : [],
    loose: loose.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, group: f.group, why: f.why, since: f.since, lasted: f.lasted, atLeast: !!f.atLeast, held: f.held, fix: f.fix, reason: reason(w, T, f, false, inside), usual: f.usual || daysLike(w, f.u, T) })),
    alarm: alarm.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, group: f.group, since: f.since, held: f.held })),
    aside: x.aside.map((f) => ({ key: f.u.key, name: f.u.label || f.u.name, how: f.aside, alarm: f.tier === "alarm", group: f.group, until: f.until || 0, since: f.since })),
    away: x.away, night: x.night, home: x.home.map((u) => u.key).join(","), key: `${tone}|${text(hero)}`,
  };
}
export { text };
