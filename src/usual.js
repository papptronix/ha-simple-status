// What is usual in this home, read from its own last days: was this thing on at this hour on the days before,
// and how long does it usually stay on.
import { dayBefore, midnight, secondOfDay, wall } from "./clock.js";
import { homeBand } from "./day.js";

const DAY = 86400;

/**
 * The same hour on each of the last n days: { days, on, marks }.
 * days: days on which it can be told; on: days on which it was on for 10 minutes or more of the hour around T;
 * marks: oldest first, true / false / null (cannot be told).
 * Across a change of the clocks "the same hour" has two readings: the same time on the wall (what people do) and
 * 24 hours earlier (what follows the sun). A day counts as on when it was on by either: a habit must not look broken
 * because the clocks moved.
 * over(a, b): what can be told of [a, b) and how long it was on, when not all of the hour counts (see emptyLike).
 */
export function daysLike(w, u, T, n = 10, over = (a, b) => w.overlap(u, a, b)) {
  let days = 0, on = 0; const marks = [];
  const sec = secondOfDay(T, w.tz), local = [];
  const moved = (sec - secondOfDay(T - n * DAY, w.tz)) % DAY !== 0; // the clocks changed within these days
  if (moved) for (let k = 1, day = midnight(T, w.tz); k <= n; k++) { day = dayBefore(day, w.tz); local[k] = wall(day, sec, w.tz); }
  for (let k = n; k >= 1; k--) {
    const mid = T - k * DAY, o = over(mid - 1800, mid + 1800);
    let known = o.known, lit = o.on;
    if (moved && Math.abs(local[k] - mid) > 60) { const o2 = over(local[k] - 1800, local[k] + 1800); known = Math.max(known, o2.known); lit = Math.max(lit, o2.on); }
    if (known < 1800) { marks.push(null); continue; }
    days++; const was = lit >= 600; if (was) on++; marks.push(was);
  }
  return { days, on, marks };
}
/**
 * The same hour on the days the house was empty then: daysLike, counting only the time nobody was home (a day counts
 * when that was half of the hour or more). Only what was before `before` counts: the absence that is being judged is
 * no evidence for itself, or a window left open on the way out would be usual by the fourth day of the trip.
 */
export const emptyLike = (w, u, T, before = T, n = 10) => daysLike(w, u, T, n, (a, b) => {
  const sum = { known: 0, on: 0 };
  for (const s of homeBand(w, a, Math.min(b, before))) if (s.out) { const o = w.overlap(u, s.from, s.to); sum.known += o.known; sum.on += o.on; }
  return sum;
});
/**
 * Was it rare for the hour at any moment from `from` up to T (looked at every 15 minutes)?
 * Kept per stretch (a stretch is known by where it begins): what the days before a past moment did does not change
 * as time moves on, so each moment is looked at once, and a stretch found rare once stays found however long it lasts.
 */
const scans = new WeakMap();
export function everRare(w, u, from, T, step = 900) {
  let m = scans.get(w);
  if (!m) scans.set(w, (m = new Map()));
  const k = `${u.key}|${from}`;
  let s = m.get(k);
  if (!s) m.set(k, (s = { hit: Infinity, next: from }));
  for (; s.hit === Infinity && s.next < T; s.next += step) if (rare(daysLike(w, u, s.next))) s.hit = s.next;
  return s.hit < T;
}
export const ENOUGH = 7; // days that must be known before the home's own habits may speak
/** Unusual at this hour: off on at least nine days in ten, and at least a week is known. */
export const rare = (d) => d.days >= ENOUGH && d.on <= Math.floor(d.days * 0.1 + 1e-9);
/** No longer clearly unusual: what was once worth a word stays so until this is false. */
export const uncommon = (d) => d.days >= ENOUGH && d.on <= d.days * 0.3;
export const common = (d) => d.days >= 3 && d.on >= d.days * 0.5;
/** So at this hour as a rule: on at least `least` days, and on seven in ten of those that can be told. More than `common`: it may quiet what would be said otherwise. */
export const mostly = (d, least = ENOUGH) => d.on >= least && d.on * 10 >= d.days * 7;

/** How long it usually stays on: the length nine in ten of its finished stretches stay under. null: too few to say, or less than a week is known. */
export function usualRun(w, u) {
  if (u._run !== undefined && u._runAt === w.raw) return u._run;
  const l = w.line(u), runs = [], from = Math.max(w.start, l[0]?.[0] ?? w.now);
  for (let i = 0; i + 1 < l.length; i++) if (l[i][1] === true && l[i][0] > w.start && l[i + 1][0] < w.now - DAY) runs.push(l[i + 1][0] - l[i][0]);
  runs.sort((a, b) => a - b);
  u._run = runs.length >= 5 && w.now - from >= (ENOUGH - 0.1) * DAY ? runs[Math.floor(runs.length * 0.9)] : null; u._runAt = w.raw;
  return u._run;
}
