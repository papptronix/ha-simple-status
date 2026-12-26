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

export function partOfDay(T, tz) {
  const h = hourOf(T, tz);
  return h < 5 || h >= 22 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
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
/** The same with its hour however long ago: "1:11 PM", "yesterday 1:11 PM", "Sat 1:11 PM", "9 days ago 1:11 PM". For a moment picked on a line, where the hour is the point. */
export const hourOn = (T, now, tz, o) => { const s = since(T, now, tz, o); return /\d:\d\d/.test(s) ? s : `${/ ago$/.test(s) ? s : s.slice(0, 3)} ${clock(T, tz, o)}`; };
/** A moment as seen from now: "1:11 PM", "yesterday 1:11 PM", "Saturday". */
export function since(T, now, tz, o) {
  const days = Math.round((midnight(now, tz) - midnight(T, tz)) / 86400);
  if (days <= 0) return clock(T, tz, o);
  if (days === 1) return `yesterday ${clock(T, tz, o)}`;
  return days < 7 ? local(T, tz).weekday : `${days} days ago`;
}
