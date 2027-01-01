// Time as a person says it, in the home's own time zone. All times in the engine are seconds since 1970.
const formats = new Map();
function format(tz) {
  let f = formats.get(tz);
  if (!f) {
    const opt = { hourCycle: "h23", weekday: "long", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" };
    try { f = new Intl.DateTimeFormat("en-US", { ...opt, timeZone: tz || undefined }); } catch (_) { f = new Intl.DateTimeFormat("en-US", opt); }
    formats.set(tz, f);
  }
  return f;
}

/** The wall clock at T: { weekday, y, mo, d, h, mi, s }. */
export function local(T, tz) {
  const out = {};
  for (const p of format(tz).formatToParts(new Date(T * 1000))) {
    if (p.type === "weekday") out.weekday = p.value;
    else if (p.type === "year") out.y = +p.value;
    else if (p.type === "month") out.mo = +p.value;
    else if (p.type === "day") out.d = +p.value;
    else if (p.type === "hour") out.h = +p.value % 24;
    else if (p.type === "minute") out.mi = +p.value;
    else if (p.type === "second") out.s = +p.value;
  }
  return out;
}

export const hourOf = (T, tz) => local(T, tz).h;
/** Seconds since the last local midnight. */
export const secondOfDay = (T, tz) => { const l = local(T, tz); return l.h * 3600 + l.mi * 60 + l.s; };
/** The last local midnight at or before T (also on a day the clocks change, when the wall clock and the hours passed differ). */
export function midnight(T, tz) {
  T = Math.floor(T); // (a whole second, whatever moment it is asked at: what is set for 9:30 is one and the same moment in every frame)
  const m = T - secondOfDay(T, tz), s = secondOfDay(m, tz);
  return s === 0 ? m : s > 43200 ? m + 86400 - s : m - s;
}

/** The local midnight after the one at `day`, and the one before it (a day is 23 or 25 hours when the clocks change). */
export const nextDay = (day, tz) => midnight(day + 26 * 3600, tz);
export const dayBefore = (day, tz) => midnight(day - 2 * 3600, tz);
/**
 * The moment the wall clock shows `sec` seconds past midnight on the day that begins at `day` (a local midnight).
 * sec may run past 24 hours (1:30 AM of the night that belongs to this day is 25.5 hours).
 */
export function wall(day, sec, tz) {
  const t = day + sec;
  let off = (sec - secondOfDay(t, tz)) % 86400; // not zero on a day the clocks change
  if (off > 43200) off -= 86400; else if (off < -43200) off += 86400;
  return Math.abs(off) <= 7200 ? t + off : t;
}

/** "7:40", "7:40 PM" or "19:40". */
export function clock(T, tz, { h12 = true, ampm = true } = {}) {
  const l = local(T, tz), mm = String(l.mi).padStart(2, "0");
  if (!h12) return `${String(l.h).padStart(2, "0")}:${mm}`;
  return `${l.h % 12 || 12}:${mm}${ampm ? (l.h < 12 ? " AM" : " PM") : ""}`;
}
/** A time of day that reads well in a sentence: "midnight", "noon", "9:30", "9:30 PM". */
export function clockWord(T, tz, o) {
  const l = local(T, tz);
  if (l.mi === 0 && l.h === 0) return "midnight";
  if (l.mi === 0 && l.h === 12) return "noon";
  return clock(T, tz, o);
}

/** How long: "40 sec", "5 min", "1 h 20 min", "3 h", "2 days". */
export function span(sec) {
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return `${sec} sec`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) { const h = Math.floor(min / 60), m = Math.round((min % 60) / 5) * 5; return m === 60 ? `${h + 1} h` : m ? `${h} h ${m} min` : `${h} h`; }
  const d = Math.round(min / 1440);
  return d === 1 ? "1 day" : `${d} days`;
}
export const ago = (sec) => (sec < 45 ? (sec < 10 ? "just now" : `${Math.round(sec / 5) * 5} seconds ago`) : `${span(sec)} ago`);

/** Since when a thing has been silent, as the end of a sentence: "since 1:11 PM", "since yesterday 1:11 PM", "since Saturday", "for 9 days". */
export const silentFor = (T, now, tz, o) => { const s = since(T, now, tz, o); return / ago$/.test(s) ? `for ${s.slice(0, -4)}` : `since ${s}`; };
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/** Which day, as seen from now: "" today, "Sat" within the last six days, "Feb 4" before that (a weekday would then be two days, or today). */
export const dayOf = (t, tz, now) => { const d = Math.round((midnight(Math.floor(now), tz) - midnight(Math.floor(t), tz)) / 86400), l = local(t, tz); return d === 0 ? "" : d < 7 ? l.weekday.slice(0, 3) : `${MONTHS[l.mo - 1]} ${l.d}`; };
/**
 * A moment picked on a line, where the hour is the point: "1:11 PM", "Sat 1:11 PM", "Feb 4 1:11 PM". Yesterday too has the
 * name it has under the line: written out it is as wide as three days, and pushed what stands beside it out of sight.
 */
export const hourOn = (T, now, tz, o) => { const day = midnight(T, tz) < midnight(now, tz) ? dayOf(T, tz, now) : ""; return `${day ? `${day} ` : ""}${clock(T, tz, o)}`; };
/** From one moment to another, as one: "Sat 2:10 – 6:40 PM", "11:10 AM – 1:05 PM", "Sat 11:10 PM – Sun 1:05 AM". */
export const hoursOn = (a, b, now, tz, o) => {
  const from = hourOn(a, now, tz, o), to = hourOn(b, now, tz, o), day = (s) => s.replace(/\d+:\d\d.*$/, "");
  if (from === to) return from;
  if (day(from) !== day(to)) return `${from} – ${to}`;
  const end = to.slice(day(to).length), half = end.match(/\s?[AP]M$/)?.[0] || "";
  return `${half && from.endsWith(half) ? from.slice(0, -half.length) : from} – ${end}`;
};
/**
 * Things of the day's line (each with its moment `on`), by the day a person would say they were on, the latest first:
 * [{ day: "today", list }, { day: "last night", list }]. Two at the most. What came before midnight is never "today": it was "last night"
 * from 6 PM on, else "yesterday". The small hours belong to the night: "tonight" until it is 5 AM, "last night" after that.
 */
export function byDay(list, now, tz) {
  const day = midnight(now, tz), five = wall(day, 5 * 3600, tz), up = now >= five, late = list.filter((m) => m.on >= (up ? five : day)), early = list.filter((m) => !late.includes(m));
  return [{ day: up ? "today" : "tonight", list: late }, { day: early.every((m) => m.on >= day || hourOf(m.on, tz) >= 18) ? "last night" : "yesterday", list: early }].filter((d) => d.list.length);
}
/** A moment as seen from now: "1:11 PM", "yesterday 1:11 PM", "Saturday". */
export function since(T, now, tz, o) {
  const days = Math.round((midnight(now, tz) - midnight(T, tz)) / 86400);
  if (days <= 0) return clock(T, tz, o);
  if (days === 1) return `yesterday ${clock(T, tz, o)}`;
  return days < 7 ? local(T, tz).weekday : `${days} days ago`;
}
