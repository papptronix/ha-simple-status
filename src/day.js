// What the day line draws: when somebody was home, and where the names of what comes next fit.
import { midnight, wall } from "./clock.js";

/**
 * Where the line begins, to the second (the same number for hours). It runs for 24 hours from there: from 6 AM, and in
 * the morning, until noon, from 6 PM of the evening before, so that who wakes up has the night on it.
 */
export const dayStart = (now, tz) => {
  const day = midnight(Math.floor(now), tz), six = wall(day, 6 * 3600, tz), eve = midnight(day - 7200, tz);
  if (now >= wall(day, 4 * 3600, tz) && now < wall(day, 12 * 3600, tz)) return wall(eve, 18 * 3600, tz);
  return six <= now ? six : wall(eve, 6 * 3600, tz);
};
/**
 * [from, to) in stretches of somebody home or nobody home: [{ from, to, out }]. Who cannot be told of is not "out",
 * unless it was a silence in the middle of being out (see World.through): that does not end an absence.
 */
export function homeBand(w, from, to) {
  const people = w.units.filter((u) => u.kind === "person");
  if (!(to > from)) return [];
  if (!people.length) return [{ from, to, out: false }];
  const lines = people.map((u) => w.line(u)), at = new Set([from]);
  for (const l of lines) for (const [t] of l) if (t > from && t < to) at.add(t);
  const out = [];
  for (const t of [...at].sort((a, b) => a - b)) {
    const empty = people.every((u) => w.through(u, t) === false), last = out[out.length - 1];
    if (last && last.out === empty) continue;
    if (last) last.to = t;
    out.push({ from: t, to, out: empty });
  }
  // Out for less than five minutes is the bin, not an empty house.
  return out.filter((s) => !(s.out && s.to - s.from < 300 && s.to < to)).reduce((l, s) => { const p = l[l.length - 1]; if (p && p.out === s.out) p.to = s.to; else l.push({ ...s }); return l; }, []);
}

/**
 * Names over the marks ahead, as many as fit without touching: [{ i, left }] in px. items: [{ x, width }] soonest first,
 * from: where the free part begins. The first is always named, even when it must stand beside its mark.
 */
export function fit(items, from, to, gap = 14) {
  const out = [];
  let edge = from;
  items.forEach((m, i) => {
    const left = Math.min(Math.max(m.x - m.width / 2, i ? 0 : edge), to - m.width);
    if (i && left < edge) return;
    out.push({ i, left: Math.max(0, left) });
    edge = left + m.width + gap;
  });
  return out;
}
