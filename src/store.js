// What the people here have told the card: "leave it", "this is normal here", "not tonight".
// Kept in two text helpers of the home when the options name them, so every phone and tablet agrees; else in this
// browser. A helper holds at most 255 characters (100 unless its maximum was raised), so each thing is written as a
// short code of its name.
const KEY = "simple-status-teach";
const B = 36;
const HELD = 60; // seconds: what this card wrote stands in for the helper at most this long, if it never shows it
const seen = (s) => `${s?.last_updated ?? ""}|${s?.state}`; // which state of the helper this is
// What was put away on a screen ("Clear" while out, "Close" back home, the picture of a package), for every device: written like a "leave it",
// under a name no thing's code can have. Kept a month: a longer trip tells it all again.
const MARK = { cleared: "~c", shut: "~s", box: "~b" }, KEPT = 30 * 86400;

/** A short, stable code for a thing's key. */
export function code(key) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(B);
}
const num = (s) => { const n = parseInt(s, B); return Number.isFinite(n) ? n : null; };

/** The two texts -> { hush: { code: { at, until } }, normal: { code: "nde" }, skip: { code: day } }. Garbage is dropped. */
export function parse(hushText, normalText) {
  const t = { hush: {}, normal: {}, skip: {} };
  for (const part of String(hushText || "").split(",")) {
    const f = part.split(".");
    if (f.length === 3 && f[0]) { const at = num(f[1]), until = num(f[2]); if (at !== null && until !== null) t.hush[f[0]] = { at, until }; }
    else if (f.length === 2 && f[0]) { const day = num(f[1]); if (day !== null) t.skip[f[0]] = day; }
  }
  for (const part of String(normalText || "").split(",")) {
    const f = part.split(".");
    if (f.length === 2 && f[0] && /^[nde]{1,3}$/.test(f[1])) t.normal[f[0]] = f[1];
  }
  return t;
}

/**
 * Back to the two texts, the oldest dropped first when they would not fit.
 * max: the length each helper takes, one number for both or { hush, normal }.
 * A danger marked as handled ("until it ends": the card writes that for nothing else) goes last: losing it brings
 * the alarm back on every screen, losing a "not now" only asks once more.
 */
export function format(t, now, max = 255) {
  const room = (k) => (typeof max === "object" && max ? max[k] : max) ?? 255;
  const fit = (parts, n) => {
    const l = parts.slice();
    while (l.length && l.map((p) => p.s).join(",").length > n) { const i = l.findIndex((p) => !p.keep); l.splice(i < 0 ? 0 : i, 1); }
    return l.map((p) => p.s).join(",");
  };
  const hush = Object.entries(t.hush || {})
    .filter(([, x]) => (x.until ? x.until > now : now - x.at < 3 * 86400)) // "until it ends" is forgotten after three days
    .sort((a, b) => a[1].at - b[1].at).map(([c, x]) => ({ s: `${c}.${Math.floor(x.at).toString(B)}.${Math.round(x.until || 0).toString(B)}`, keep: !x.until }));
  const day = Math.floor(now / 86400);
  const skip = Object.entries(t.skip || {}).filter(([, d]) => d >= day - 1).map(([c, d]) => ({ s: `${c}.${d.toString(B)}` }));
  const normal = Object.entries(t.normal || {}).filter(([, b]) => b).map(([c, b]) => ({ s: `${c}.${b}` }));
  return { hush: fit([...skip, ...hush], room("hush")), normal: fit(normal, room("normal")) };
}
/** How long a text helper's value may be: Home Assistant refuses longer ones. */
const roomOf = (s) => { const n = Math.floor(+s?.attributes?.max); return Math.min(255, Number.isFinite(n) && n > 0 ? n : 100); };

export class Store {
  /** where: { hush: "input_text.x", normal: "input_text.y" } or nothing. */
  constructor(where) { this.where = where && where.hush && where.normal ? where : null; this._local = null; this._sent = {}; }
  _shared(hass) { return !!this.where && !!hass?.states?.[this.where.hush] && !!hass.states[this.where.normal]; }
  /**
   * A helper's text. What this card wrote and Home Assistant has not shown back yet stands in for it, so a second
   * tap builds on the first one's text and does not undo it. Once the helper shows that text, or anything else
   * (another phone wrote), the helper's own text counts again.
   */
  _text(hass, e) {
    const s = hass.states[e], own = s.state === "unknown" || s.state === "unavailable" ? "" : s.state, sent = this._sent[e];
    if (!sent) return own;
    const last = sent.values[sent.values.length - 1];
    if (own === last || (seen(s) !== sent.over && !sent.values.includes(own)) || Date.now() / 1000 - sent.at > HELD) { delete this._sent[e]; return own; }
    return last;
  }
  _texts(hass) {
    if (this._shared(hass)) return [this._text(hass, this.where.hush), this._text(hass, this.where.normal)];
    if (!this._local) { try { this._local = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (_) { this._local = []; } if (!Array.isArray(this._local)) this._local = []; }
    return [this._local[0] || "", this._local[1] || ""];
  }
  /** What identifies the stored words, so the card can tell when another phone changed them. */
  stamp(hass) { return this._texts(hass).join("|"); }
  /** As the engine wants it: by the things' own keys. keys: every key that may be named. */
  read(hass, keys) {
    const raw = parse(...this._texts(hass)), by = new Map(keys.map((k) => [code(k), k])), t = { hush: {}, normal: {}, skip: {} };
    for (const kind of ["hush", "normal", "skip"]) for (const [c, v] of Object.entries(raw[kind])) if (by.has(c)) t[kind][by.get(c)] = v;
    return t;
  }
  /** Change what is stored: change(raw) edits the coded form in place. */
  async write(hass, change, now) {
    const was = this._texts(hass), raw = parse(...was);
    change(raw);
    if (this._shared(hass)) {
      const { hush, normal } = this.where, out = format(raw, now, { hush: roomOf(hass.states[hush]), normal: roomOf(hass.states[normal]) });
      const set = async (e, value, base) => {
        if (base === value) return;
        const sent = (this._sent[e] ||= { values: [], over: seen(hass.states[e]) });
        sent.values.push(value); sent.at = Date.now() / 1000;
        try { await hass.callService("input_text", "set_value", { entity_id: e, value }); } catch (err) {
          // Not kept: what was sent no longer stands in for the helper.
          if (this._sent[e] === sent) { sent.values = sent.values.filter((x) => x !== value); if (!sent.values.length) delete this._sent[e]; }
          throw err;
        }
      };
      const done = await Promise.allSettled([set(hush, out.hush, was[0]), set(normal, out.normal, was[1])]);
      const failed = done.find((d) => d.status === "rejected");
      if (failed) throw failed.reason;
    } else {
      const out = format(raw, now);
      this._local = [out.hush, out.normal];
      try { localStorage.setItem(KEY, JSON.stringify(this._local)); } catch (_) { /* a private window: it lasts as long as the page */ }
    }
  }
  /** Until when things were put away on any device: { cleared, shut, box } (seconds; 0: never). Only helpers are shared: without them each device keeps its own. */
  marks(hass) {
    if (!this._shared(hass)) return { cleared: 0, shut: 0, box: 0 };
    const raw = parse(...this._texts(hass));
    return { cleared: raw.hush[MARK.cleared]?.at || 0, shut: raw.hush[MARK.shut]?.at || 0, box: raw.hush[MARK.box]?.at || 0 };
  }
  /** Put away up to these times ({ cleared, shut, box }, those that changed), for every device. Without helpers there is nothing to write. */
  mark(hass, at, now) { return this._shared(hass) ? this.write(hass, (r) => { for (const [k, t] of Object.entries(at)) r.hush[MARK[k]] = { at: Math.ceil(t), until: Math.round(now + KEPT) }; }, now) : Promise.resolve(); } // ceil: what happened in that very second was seen too
  hush(hass, key, now, until) { return this.write(hass, (r) => { r.hush[code(key)] = { at: Math.floor(now), until: until ? Math.round(until) : 0 }; }, now); } // floor: it holds from this very second
  flag(hass, key, now) { return this.write(hass, (r) => { delete r.hush[code(key)]; delete r.normal[code(key)]; }, now); }
  normal(hass, key, band, now) { return this.write(hass, (r) => { const c = code(key), b = r.normal[c] || ""; if (!b.includes(band)) r.normal[c] = b + band; delete r.hush[c]; }, now); }
  skip(hass, entity, day, now) { return this.write(hass, (r) => { r.skip[code(entity)] = day; }, now); }
}
