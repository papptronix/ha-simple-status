// What comes next: what the home is set to do at a known time, and what the people here usually do by hand at about
// this time. The first is read from the card's options (the home's own schedule), the second is learned from the
// activity log: only what a person started, on enough days, at about the same time.
import { clockWord, local, midnight, nextDay, secondOfDay, wall } from "./clock.js";

const DAY = 86400, EARLY = 4 * 3600; // a day runs 4 AM to 4 AM, so a late bedtime belongs to its evening
const NEAR = 75 * 60; // "about the same time": within this of the usual time
const dayNo = (T, tz) => Math.round(midnight(T - EARLY, tz) / DAY);
const timeOfDay = (T, tz) => ((secondOfDay(T, tz) - EARLY + DAY) % DAY) + EARLY; // 4:00 .. 28:00, in seconds
/** How far apart two times of day are, around the clock: 3:50 AM and 4:10 AM are 20 minutes apart. */
const apart = (a, b) => { const d = Math.abs(a - b) % DAY; return Math.min(d, DAY - d); };
const median = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
/** A name as it stands inside a sentence: "Good night" -> "good night", "TV off" stays. */
export const inSentence = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/**
 * What the home is set to do after T: [{ t, say, entity }], soonest first.
 * schedule: [{ at: "21:30" | sun: "sunset" | "sunrise", offset: seconds, say: "the lights dim", entity: "automation.x",
 *   days: ["mon", ...], when: "input_boolean.x" }]
 * An entry whose automation is switched off, or that this home has no such automation (deleted, renamed, mistyped), is
 * left out, and one whose `when` is not on. states are always the live ones: the card asks only about what comes after now.
 */
export function planned(schedule, states, T, tz, within = 24 * 3600) {
  const out = [], sun = states["sun.sun"]?.attributes || {}, day = midnight(T, tz);
  const onDay = (s, t) => !Array.isArray(s.days) || !s.days.length || s.days.includes(local(t, tz).weekday.slice(0, 3).toLowerCase());
  for (const s of Array.isArray(schedule) ? schedule : []) {
    if (!s || !s.say) continue;
    if (s.entity && states[s.entity]?.state !== "on") continue; // off, or not there at all: it will not run
    if (s.when && states[s.when]?.state !== "on") continue; // only while this is on (a mode, a season)
    const times = [];
    if (s.at) { const [h, m, sec] = String(s.at).split(":").map(Number); if (Number.isFinite(h)) for (const d of [day, nextDay(day, tz)]) times.push(wall(d, h * 3600 + (m || 0) * 60 + (sec || 0), tz)); }
    else if (s.sun) {
      // The sun's next rise or set is tomorrow's once today's has passed, yet "sunset + 2 h" may still be to come today
      // (and "sunset - 15 min" may already be tomorrow's): one day either side, and the filter keeps the one ahead.
      const iso = sun[s.sun === "sunrise" ? "next_rising" : "next_setting"], t = Date.parse(iso) / 1000;
      if (t) for (const k of [-1, 0, 1]) times.push(t + k * DAY + (+s.offset || 0));
    }
    for (const t of times) if (t > T && t <= T + within && onDay(s, t)) out.push({ t, say: String(s.say), entity: s.entity || null, kind: "set" });
  }
  out.sort((a, b) => a.t - b.t);
  return out.filter((x, i) => !i || out[i - 1].say !== x.say || x.t - out[i - 1].t > 3600);
}

/**
 * Did a person start this: from the app, a dashboard or a widget, or with a button on the wall. What an automation ran
 * counts only when a wall button (an event entity) set it off: the logbook hands an automation's run the user id of
 * whoever set the automation off (newer Home Assistant versions do), so a user id alone says nothing there.
 */
const byHand = (r) => (r.context_event_type === "automation_triggered" ? /^state of event\./.test(r.context_source || "") : !!r.context_user_id);

/** What "started by hand" is for a thing that is not a script, a scene or a button: switched on, set playing, opened. */
const STARTED = new Set(["script", "scene", "button", "input_button"]); // what is started, and has no "on" to be in
const BEGUN = { media_player: (s) => s === "playing" || s === "on", cover: (s) => s === "open" || s === "opening" };
export const begun = (d, s) => (BEGUN[d] ? BEGUN[d](s) : s === "on");

/**
 * The moves of this household: things a person starts at about the same time on several days.
 * rows: the activity log's rows for scripts, scenes, the things named in the options, and whatever else of the home a
 * person may switch on by hand (see data.learnMoves).
 * names: { entity: "good night" | { say, does } } from the options. skip(entity): what is never a move.
 * nameOf(entity): the thing's own name in the home today (the log's rows for scenes and switches carry none).
 * span: { from, to } (seconds): what the log covers. The day that `to` is in is not over, so it says nothing yet
 * about a habit; "on 9 of the last 10 nights" counts the days on which that time of day lies inside the log.
 * A script counts when it is the first thing a press started (not a script that script runs); a scene or a switch
 * only when a person tapped that very thing.
 * -> [{ entity, name, does, at (seconds into the day, 4 AM based), days, of, runs: [every start, by anyone],
 *      hands: how often it was started by hand, by: { user id: how often by that person } (a button on the wall has no person) }]
 */
export function moves(rows, tz, names = {}, skip = () => false, span = null, nameOf = () => null) {
  const hand = new Map(), runs = new Map(), first = new Map(), who = new Map();
  const list = (rows || []).filter((r) => r && r.entity_id && Number.isFinite(r.when)).sort((a, b) => a.when - b.when);
  if (!list.length) return [];
  const from = Number.isFinite(span?.from) ? span.from : list[0].when, to = Number.isFinite(span?.to) ? span.to : midnight(list[list.length - 1].when - EARLY, tz) + EARLY + DAY + 7200;
  const today = dayNo(to, tz);
  for (const r of list) if (r.message === "started" && r.context_id && !first.has(r.context_id)) first.set(r.context_id, r); // what a press started first
  const add = (m, e, t) => { if (!m.has(e)) m.set(e, []); m.get(e).push(t); };
  // A thing switched on and off again within the minute was a slip of the finger, not a start.
  const later = new Map(), slip = new Set();
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i], d = r.entity_id.split(".")[0], n = later.get(r.entity_id);
    if (!STARTED.has(d) && begun(d, r.state) && n && !begun(d, n.state) && n.state !== "unavailable" && n.state !== "unknown" && n.when - r.when < 60) slip.add(r);
    later.set(r.entity_id, r);
  }
  for (const r of list) {
    const e = r.entity_id, d = e.split(".")[0];
    if (slip.has(r)) continue;
    let started, direct;
    if (d === "script") { started = r.message === "started"; direct = started && (!r.context_id || first.get(r.context_id) === r); }
    else if (d === "scene") { started = r.state !== undefined && r.state !== "unavailable" && r.state !== "unknown"; direct = started && !!r.context_user_id && r.context_domain === "scene"; } // the scene itself was tapped
    else { started = d === "button" || d === "input_button" ? r.state !== undefined && r.state !== "unavailable" && r.state !== "unknown" : begun(d, r.state); direct = started && !!r.context_user_id && (r.context_domain === d || r.context_domain === "homeassistant"); }
    if (!started || skip(e)) continue;
    add(runs, e, r.when);
    if (direct && byHand(r)) { add(hand, e, r.when); if (r.context_user_id) { if (!who.has(e)) who.set(e, {}); who.get(e)[r.context_user_id] = (who.get(e)[r.context_user_id] || 0) + 1; } }
  }
  const out = [];
  for (const [entity, every] of hand) {
    // The time of day around which it is started on the most days (of the days that are over).
    const tod = every.filter((t) => dayNo(t, tz) < today).map((t) => [timeOfDay(t, tz), dayNo(t, tz)]);
    // Times are compared around the clock, so 3:50 and 4:10 AM are one habit though the day turns at 4 between them.
    // A start on the far side of the turn is moved by a day to sit beside c, and so is the day it is counted on.
    const near = (s, c) => s + DAY * Math.round((c - s) / DAY), occasion = (s, day, c) => day - Math.round((c - s) / DAY);
    let best = null;
    for (const [c] of tod) {
      const by = new Map();
      for (const [s, day] of tod) { const n = near(s, c), o = occasion(s, day, c); if (apart(s, c) <= NEAR && (!by.has(o) || Math.abs(n - c) < Math.abs(by.get(o) - c))) by.set(o, n); }
      const inside = tod.filter(([s]) => apart(s, c) <= NEAR).length;
      if (!best || by.size > best.days || (by.size === best.days && inside > best.inside)) best = { days: by.size, inside, at: median([...by.values()]), c };
    }
    if (!best) continue;
    best.at = ((best.at - EARLY) % DAY + DAY) % DAY + EARLY; // back into 4:00 .. 28:00
    // The occasions: the finished days on which this time of day lies inside what the log covers.
    const could = new Set();
    for (let base = midnight(from - EARLY, tz), i = 0; i < 400 && Math.round(base / DAY) < today; base = nextDay(base, tz), i++) if (wall(base, best.at, tz) >= from) could.add(Math.round(base / DAY));
    const days = new Set(tod.filter(([s]) => apart(s, best.c) <= NEAR).map(([s, day]) => occasion(s, day, best.at)).filter((o) => could.has(o))).size, of = could.size;
    if (days < 3 || days < 0.3 * of || best.inside < 0.6 * tod.length) continue;
    const given = names[entity], name = (typeof given === "string" ? given : given?.say) || nameOf(entity) || rowName(list, entity);
    out.push({ entity, name: String(name), does: (typeof given === "object" && given?.does) || "", at: best.at, days, of, runs: runs.get(entity) || [], by: who.get(entity) || {}, hands: every.length });
  }
  return out.sort((a, b) => a.at - b.at);
}
const rowName = (rows, entity) => rows.find((r) => r.entity_id === entity && r.name)?.name || entity.split(".")[1].replace(/_/g, " ");

/**
 * Whose moves a screen offers. A thing that is plainly somebody else's is left out: one this screen's person has
 * started less than twice while others start it most of the time (somebody else's bed program, somebody else's
 * lamp). Scripts and scenes are the household's always, as they were before things were learned at all; so is
 * everything on a screen without a person (the sensor).
 */
export const mine = (found, me) => {
  const all = found || [], own = (m) => m.by?.[me] || 0;
  if (!me) return all;
  return all.filter((m) => STARTED.has(m.entity.split(".")[0]) || own(m) >= 2 || Object.values(m.by || {}).reduce((a, b) => a + b, 0) - own(m) <= (m.hands || 0) / 2);
};

/**
 * The moves whose time is near at T and that were not made yet that day: [{ ...move, t }] with t on T's own day.
 * skip: { entity: day number } for "not tonight". on(entity): is that thing on right now (then there is nothing to start).
 * me: the user id of whoever holds this screen (see mine).
 */
export function usual(found, T, tz, { before = 3 * 3600, after = NEAR, skip = {}, on = () => false, me = null } = {}) {
  const base = midnight(T - EARLY, tz), out = [];
  for (const m of mine(found, me)) {
    const t = wall(base, m.at, tz);
    if (m.runs.some((r) => r >= wall(base, EARLY, tz) && r <= T)) continue; // done today
    if (skip[m.entity] === dayNo(T, tz)) continue;
    if (on(m.entity)) continue; // on since before today: it is what a start would make it
    if (t - T <= before && T - t <= after) out.push({ ...m, t, kind: "usual" });
  }
  return out.sort((a, b) => a.t - b.t);
}
export const today = (T, tz) => dayNo(T, tz);

/** When a person who is out usually comes back: the middle of their returns between 2 PM and 10 PM. null: no habit. */
export function usualReturn(w, person, T) {
  const l = w.line(person), day = midnight(T, w.tz), times = [];
  for (let i = 1; i < l.length; i++) {
    if (l[i][1] !== true || l[i - 1][1] !== false || l[i][0] >= day) continue;
    const s = secondOfDay(l[i][0], w.tz);
    if (s >= 14 * 3600 && s <= 22 * 3600) times.push(s);
  }
  if (times.length < 3) return null;
  const mid = median(times), close = times.filter((s) => Math.abs(s - mid) <= 3600);
  return close.length >= 3 && close.length >= 0.6 * times.length ? { t: wall(day, median(close), w.tz), days: close.length } : null;
}

/** A habit has no minute: "around 5:30", never "around 5:29". */
export const about = (t) => Math.round(t / 300) * 300;

/** "9:30", or "9:30 PM" when it is far enough away to be taken for the other half of the day. */
function when(t, T, tz, h12) {
  const far = t - T > 11 * 3600, other = local(t, tz).d !== local(T, tz).d && t - T > 6 * 3600;
  const c = clockWord(t, tz, { h12, ampm: far || other });
  return other && !/midnight|noon/.test(c) ? `${c} tomorrow` : c;
}

/**
 * What comes after T.
 * -> { soon: [{ t, kind, say, entity }], offer, first: { say, at, entity } | null }
 * soon: what the day line draws ahead of now. offer: the move whose usual time is near (40 min before to 75 after).
 * me: the user id of whoever holds this screen: their own habits, where they have some (see mine).
 * first: what the line names, the soonest that is not already offered: "the lights dim", "9:30".
 */
export function next(w, T, { schedule, found, skip, h12 = true, me = null, kept = () => false } = {}) {
  // (Is it on already: asked only of the things that are on or off. A script or a scene that "is on" is one that runs.)
  // kept(entity): nothing there may be switched just now (a room that is guarded).
  const on = (e) => { const d = e.split(".")[0], s = w.states?.[e]?.state; return (!STARTED.has(d) && begun(d, s)) || kept(e); };
  const set = planned(schedule, w.states, T, w.tz), hab = usual(found, T, w.tz, { skip, on, me });
  const soon = [...set, ...hab.filter((m) => m.t > T).map((m) => ({ t: m.t, kind: "usual", say: inSentence(m.name), entity: m.entity, days: m.days, of: m.of }))];
  for (const p of w.units.filter((u) => u.kind === "person" && w.active(u, T).on === false)) {
    const r = usualReturn(w, p, T);
    if (r && r.t > T - 1800 && r.t <= T + 8 * 3600) soon.push({ t: Math.max(r.t, T + 60), kind: "usual", say: `${p.name} is usually back`, entity: p.key, days: r.days }); // an evening's habit says nothing at 1 AM
  }
  soon.sort((a, b) => a.t - b.t);
  const offer = hab.filter((m) => T >= m.t - 2400).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0] || null;
  const s = soon.find((x) => !offer || x.entity !== offer.entity);
  return { soon, offer, first: s ? { say: s.say, at: s.kind === "set" ? when(s.t, T, w.tz, h12) : `around ${when(about(s.t), T, w.tz, h12)}`, entity: s.entity } : null };
}
