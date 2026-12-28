// What the screen says, for a place that has no screen: a sensor, a widget on a phone, a voice.
import { text } from "./say.js";
import { told } from "./trip.js";

/**
 * What an empty house is said to be, beside the sentence: { fine: ["Secure", "Safe"], heat: "70°", lit: "3 rooms lit" }.
 * inside: someone came in and is there now (a house somebody is in is not called secure, however its doors stand).
 * starting: Home Assistant has not finished starting, and what it holds may be from before (nothing is claimed).
 */
export function standing(said, w, { inside = false, starting = false } = {}) {
  const row = (n) => said.look.rows.find((r) => r.name === n), heat = said.look.heat;
  // Every room that is lit, also one that was left on. (When nothing else is lit, the sentence has said it.)
  const on = said.lit.length ? [...said.lit, ...said.loose.filter((l) => l.group === "lit").map((l) => w.byKey.get(l.key)).filter(Boolean)] : [], lit = on.length;
  return {
    fine: starting ? [] : ["Secure", "Safe"].filter((n) => { const r = row(n); return r?.ok && !r.blind && !(n === "Secure" && inside); }),
    heat: heat ? `${w.deg(heat.current)}°${heat.to !== undefined ? ` → ${heat.to}°` : ""}` : "",
    lit: lit ? `${lit} ${on.every((u) => u.kind === "lights") ? (lit === 1 ? "room" : "rooms") : lit === 1 ? "light" : "lights"} lit` : "",
  };
}

/**
 * The screen as a few plain lines. said: what the screen says now (see say); trip: the time out it tells of, if any;
 * news: what happened in it and was not put away; next: what comes next (see next: first).
 * -> { state, tone, people, detail, next }
 * state: the sentence as it is read aloud: without how long, so it changes when the house does and not with the minutes.
 * tone: "calm" | "note" (a loose end) | "alarm". people: who is home ("Everyone home", "Out since 2:05").
 * detail: what stands under the sentence: the proof of a calm home, the reason for a loose end, what the house did
 * about a danger. next: what comes next, by the home's schedule or its habits ("The lights dim at 9:30").
 * A line with nothing to say is "".
 */
export function report(said, w, { trip = null, news = [], events = [], next = null, starting = false, o = {}, now = said.t } = {}) {
  const calm = said.tone === "calm", away = !!trip && calm; // (a loose end or a danger comes first, as on the screen)
  const line = away ? told(news, !said.blind, w.tz, { ...o, now }) : text(said.hero);
  let detail = "";
  if (away && trip.out) { const s = standing(said, w, { inside: events.some((e) => e.going), starting }); detail = [...s.fine, s.heat, s.lit].filter(Boolean).join(" · "); }
  else if (calm) detail = said.proof.join(" · ");
  else detail = said.tone === "note" ? said.odd : said.does || "";
  return {
    state: away && !trip.out ? `While you were out: ${line}` : line, // (back home: the sentence alone would read as the present)
    tone: said.tone,
    people: said.who || "",
    detail,
    next: next ? `${next.say.slice(0, 1).toUpperCase()}${next.say.slice(1)} ${/^around /.test(next.at) ? "" : "at "}${next.at}` : "",
  };
}
