// "In the margin": there is no line. The day runs down the right edge, as in the iPhone's Calendar, where the thumb already
// is. What is new stands there as its hour, at its height; what was seen before is a small dot; the larger dot is now.
// A thumb that runs along the edge goes through the day, and the hour in full ink is the one the screen shows.
//   - Every thing has a step of its own (GAP), however close together they happened, so nothing has to be stretched.
//   - The quiet hours share what is left, and each pixel of them is a round time (see _tmRound), so 3:00 PM can be hit.
//   - Drawn away from the edge while it is down, the thumb goes slower: minutes instead of hours (as in Music).
//   - At home the six days before stand small above today, under a thumb: last Friday is there too.
const GAP = 17, HALF = 8, REACH = 12, WEEK = 6, WEEKPX = 17; // px: from one thing to the next; half a row; how near the thumb finds a thing; days above today, and the height of one (a little more on a tall screen)
const STEPS = [60, 300, 600, 900, 1800, 3600, 7200, 10800, 21600];

const CSS = `
:host([look=margin]) .wide, :host([look=margin]) .line { --tm: 46px; }
:host([look=margin]) .wide { padding-right: var(--tm); }
/* The one way on from here heads the margin, at every size. */
:host([look=margin]) .when .corner { position: absolute; top: 28px; right: var(--side); z-index: 2; } @media (max-height: 720px) { :host([look=margin]) .when .corner { top: 20px; } }
:host([look=margin][tone=alarm]) .wide { padding-right: 0; } :host([look=margin][tone=alarm]) .line { display: none; }

:host([look=margin]) .line { position: absolute; top: 56px; bottom: 16px; right: var(--side); width: var(--tm); height: auto; cursor: ns-resize; border-radius: 4px; }
:host([look=margin]) .line:before { inset: -4px -14px -16px -4px; }
:host([look=margin]) .line .knob, :host([look=margin]) .line .hours { display: none; }
:host([look=margin]) .marks { inset: 0; }
:host([look=margin][touch]) .screen { user-select: none; -webkit-user-select: none; } /* (a thumb drawn in over the words picks none of them up) */

/* A thing: its hour where it is news, a small dot where it is not; under a thumb all are hours. */
.tmh { right: 0; height: 16px; margin-top: -8px; white-space: nowrap; font-weight: 500; font-size: 12.5px; line-height: 16px; font-variant-numeric: tabular-nums; color: var(--soft); transition: color .15s; }
.tmh u { text-decoration: none; transition: opacity .15s; } .tmh s { text-decoration: none; }
.tmh::after { content: ""; position: absolute; right: -11px; top: 5.5px; width: 5px; height: 5px; border-radius: 50%; background: var(--faint); opacity: 0; transition: opacity .15s; }
.tmh.dash u { opacity: 0; } .tmh.dash::after { opacity: 1; }
.line.on .tmh.dash u, .tmh.dash.sel u { opacity: 1; } .line.on .tmh.dash::after, .tmh.dash.sel::after { opacity: 0; }
.tmh.bad { color: var(--late); } .tmh.sel { color: var(--ink); font-weight: 600; } .tmh.next u { color: var(--ink); } .tmh.next s { color: var(--soft); } .tmh i { position: absolute; right: 0; top: 15px; font-style: normal; font-weight: 500; }
/* What is shown: a dot in the margin, beside the hour it comes to. At rest it stands at now. */
.tmdot { right: -13px; width: 9px; height: 9px; margin-top: -4.5px; border-radius: 50%; background: var(--ink); transition: top .3s cubic-bezier(.2,.7,.3,1), background-color .15s; } .line.on .tmdot { transition-duration: .07s, .15s; }
.tmdot.late { background: var(--late); } .tmdot.away { background: var(--soft); }
/* Where the sentence was amber. */
.tmlate { right: -10px; width: 3px; border-radius: 2px; background: var(--late); }
/* The hours of the day: only under a thumb. */
.tms { right: 0; height: 16px; margin-top: -8px; white-space: nowrap; font-weight: 500; font-size: 12.5px; line-height: 16px; color: var(--faint); opacity: 0; transition: opacity .2s; }
.line.on .tms, .tms.here { opacity: 1; }
/* At home, at rest, only small dots stand there: the words have the width. */
:host([look=margin]:not([away]):not([past]):not([touch]):not([tone=alarm])) .top { margin-right: calc(12px - var(--tm)); }
:host([look=margin]) .slot.fill { max-height: 62vh; } :host([look=margin]) .slot.fill.kept { max-height: min(62vh, var(--shot, 62vh)); }
@container (min-width: 560px) {
  :host([look=margin]) .wide, :host([look=margin]) .line { --tm: 64px; } :host([look=margin]) .slot.fill { max-height: 640px; } :host([look=margin]) .slot.fill.kept { max-height: var(--shot, 640px); }
  .tmh, .tms { font-size: 14px; }
}
@media (min-aspect-ratio: 1/1) { @container (min-width: 560px) { :host([look=margin]) .wide:has(.slot.fill), :host([look=margin]) .wide:has(.corner[data-act=now]) { grid-template-columns: minmax(0, 1fr) minmax(0, 50%); column-gap: 24px; } :host([look=margin]) .wide:has(.slot.fill) h1:not(.big), :host([look=margin]) .wide:has(.corner[data-act=now]) h1:not(.big) { font-size: clamp(26px, 4.9cqi, 46px); } } }
@media (prefers-reduced-motion: reduce) { .tmdot { transition: none; } }
`;
export const STYLE = CSS.replace(/(^ *|[},{] *)(\.(?:tm|line\.on)[^{}]*)(?=\{)/gm, (_, a, sel) => a + sel.split(",").map((x) => `:host([look=margin]) ${x.trim()}`).join(", ") + " "); // (every rule under the idea's name)

const parts = new Map(), walls = new Map();
/** Seconds the wall clock is ahead of UTC at T, and how it is written there. */
function wall(T, tz) { T = Math.floor(T); let w = walls.get(T); if (!w || w.tz !== tz) { if (walls.size > 2000) walls.clear(); walls.set(T, (w = { ...read(T, tz), tz })); } return w; }
function read(T, tz) {
  let f = parts.get(tz);
  if (!f) { f = new Intl.DateTimeFormat("en-US", { timeZone: tz || undefined, hourCycle: "h23", weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }); parts.set(tz, f); }
  const p = Object.fromEntries(f.formatToParts(new Date(T * 1000)).map((x) => [x.type, x.value])), M = "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(p.month) / 3;
  return { day: p.weekday, date: `${p.month} ${p.day}`, h: +p.hour % 24, m: +p.minute, off: Date.UTC(+p.year, M, +p.day, +p.hour % 24, +p.minute, +p.second) / 1000 - Math.floor(T) };
}
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** As near as can be to where they would stand (xs), and at least `gap` apart, between lo and hi. */
function apart(xs, gap, lo, hi) {
  const n = xs.length; if (!n) return [];
  const g = Math.min(gap, n > 1 ? (hi - lo) / (n - 1) : gap), pools = [];
  xs.forEach((x, i) => { pools.push([x - i * g, 1]); while (pools.length > 1 && pools[pools.length - 2][0] > pools[pools.length - 1][0]) { const [b, m] = pools.pop(), [a, k] = pools.pop(); pools.push([(a * k + b * m) / (k + m), k + m]); } });
  return pools.flatMap(([v, k]) => Array(k).fill(v)).map((v, i) => Math.min(hi - (n - 1) * g, Math.max(lo, v)) + i * g);
}

export function lay(P) {
  const { _build, _scrubTo, _mapOf, _expand, _line, _tripLine, _head, _toNow } = P;

  // The line stands upright: what the card asks of it (where it begins, how long it is) is answered along its height.
  P._build = function (...a) {
    const r = _build.apply(this, a), root = this.shadowRoot, line = root.querySelector(".line");
    if (line && !line._tm) {
      line._tm = true;
      const real = line.getBoundingClientRect.bind(line);
      line.getBoundingClientRect = () => { const b = real(); return { left: b.top, right: b.bottom, width: b.height, top: b.left, bottom: b.right, height: b.width, x: b.top, y: b.left }; };
      const at = (e) => { this._tmPt = { x: e.clientX, y: e.clientY, down: e.type === "pointerdown", edge: real().left }; };
      root.addEventListener("pointerdown", at, true); root.addEventListener("pointermove", at, true);
      root.addEventListener("selectstart", (e) => { if (this._drag !== null) e.preventDefault(); });
      line.addEventListener("keydown", (e) => { if ((e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); e.stopImmediatePropagation(); line.dispatchEvent(new KeyboardEvent("keydown", { key: e.key === "ArrowUp" ? "ArrowLeft" : "ArrowRight" })); } }, true);
    }
    return r;
  };
  P._expand = () => {};
  P._opens = () => false; // (the edge has room for each thing of its own)
  P._mapOf = function (...a) { return this._tmMap ? this._tmMap : _mapOf.apply(this, a); };

  /** Where everything stands on the edge. things: [{ key, t }] behind now, in order; soon: what is set to come. */
  P._tmPlan = function (things, soon, now, len) {
    const tr = this._trip, { start, end } = this._range(now), top = HALF, bottom = len - 5, ts = [], xs = [], put = (t, x) => { ts.push(t); xs.push(Math.max(x, xs[xs.length - 1] ?? x)); };
    const week = tr ? 0 : Math.min(WEEK * (len > 560 ? 20 : WEEKPX), len * 0.24), a = top + week, b = tr ? bottom : this._reel(bottom - (soon.length ? GAP * soon.length + 6 : 0), start), stop = tr ? end : now;
    const lin = (t) => a + ((Math.min(stop, Math.max(start, t)) - start) / Math.max(1, stop - start)) * (b - a), gap = len > 560 ? 20 : GAP, ps = apart(things.map((e) => lin(e.t)), gap, a, b - GAP);
    if (week) put(start - WEEK * 86400, top);
    put(start, a); things.forEach((e, i) => put(Math.max(start, e.t), ps[i])); put(stop, b);
    const later = soon.map((s, i) => b + 6 + GAP * (i + 1)); soon.forEach((s, i) => put(s.t, later[i]));
    this._tmMap = { ts, xs };
    return { len, now: b, a, start, stop, ps, later, week, at: (t) => { const i = ts.findIndex((v) => v > t); if (i < 0) return xs[xs.length - 1]; if (!i) return xs[0]; return xs[i - 1] + ((t - ts[i - 1]) / Math.max(1, ts[i] - ts[i - 1])) * (xs[i] - xs[i - 1]); } };
  };
  /** The moment at p, as a round time: no finer than a pixel is there. rate: how slow the thumb goes. */
  P._tmRound = function (p, rate) {
    const { ts, xs } = this._tmMap; let i = xs.findIndex((v) => v > p); if (i < 0) i = xs.length - 1; if (!i) i = 1;
    const per = (ts[i] - ts[i - 1]) / Math.max(1, xs[i] - xs[i - 1]), T = ts[i - 1] + (p - xs[i - 1]) * per, least = per * Math.max(rate, 0.12), step = STEPS.find((s) => s >= least) || 43200, step_ = Math.max(rate > 0.6 ? 300 : 60, step), { off } = wall(T, this._world.tz);
    return Math.round((T + off) / step_) * step_ - off;
  };

  P._scrubTo = function (x, t) {
    const line = this.shadowRoot.querySelector(".line"), r = line.getBoundingClientRect(), pl = this._tmAt, pt = this._tmPt; this._tmPt = null;
    if (!r.width || !pl) return;
    if (typeof t !== "number") t = performance.now();
    clearTimeout(this._back);
    // The thumb's place on the edge. Away from the edge it moves less than the thumb, and coming back it catches up.
    let p = x - r.left, rate = 1;
    if (pt) {
      const y = pt.y - r.left, off = Math.max(0, pt.edge - 24 - pt.x), was = this._tmWas; rate = 1 / (1 + off / 36);
      if (pt.down || !was) p = y;
      else { p = was.p + (y - was.y) * rate; if (off < was.off || !off) p += (y - p) * (off ? Math.min(1, (was.off - off) / (was.off + 1)) : 1); }
      p = Math.min(pl.len - 5, Math.max(HALF, p)); this._tmWas = { p, y, off };
    }
    this._x = r.left + p;
    const now = this._clock(), tr = this._trip, from = this._at; // (the edge ends at now, also on a time out that is over)
    const slow = rate < 0.6, all = (pl.stops || []).map((s) => ({ ...s, r: slow ? Math.max(2, s.r * rate) : s.r, a: s.x, b: s.x })), near = all.map((s) => ({ s, d: Math.abs(s.x - p) })).filter((c) => c.d <= c.s.r).sort((m, n) => m.d - n.d)[0]?.s;
    const home = !near && Math.abs(p - pl.now) <= (tr ? REACH : 7) * (slow ? rate : 1), v = this._view;
    this._t = t; this._reach(from, p, pl.now, home);
    // Slow, nothing holds on: the minutes beside a thing are looked for. Else it is caught in passing (see _catch).
    const held = this._stop?.id, got = slow ? near || null : this._catch(p, t, near, all, home);
    if (slow) { if (got && got.id !== held) this._feel(); this._stop = got ? { id: got.id, since: t, rest: null, off: false } : null; this._at = p; }
    // What the thumb flew past is shown for a moment; if the thumb then rests further on, the place it rests on is.
    clearTimeout(this._tmRest); if (got && !near && this._drag !== null && Math.abs(got.x - p) > got.r + 5) this._tmRest = setTimeout(() => { if (this._drag === null) return; this._stop = null; this._at = null; this._scrubTo(this._x, performance.now()); }, 800);
    v.sel = null; v.open = null; v.note = ""; v.more = null; this._with = null;
    // Coming into a stretch of amber is felt too.
    const late = this._late(now), at = got ? null : this._tmRound(p, rate), amber = at === null ? null : (pl.late || []).find((l) => p >= l.a - 2 && p <= l.b + 2);
    if (amber && this._tmIn !== amber.id && from !== null && !got) this._feel(); this._tmIn = amber ? amber.id : got ? this._tmIn : null;
    if (got && got.kind === "thing" && tr) return this._choose(got.key);
    this._pick = null; this._held = got && got.kind === "thing" ? got.key : null;
    if (home) this._scrub = null;
    else if (got) this._scrub = got.t;
    else { const l = amber && late.find((q) => q[2] === amber.first), T = l ? Math.min(l[3], Math.max(l[2], at)) : at; this._scrub = Math.abs(T - now) < 60 ? null : tr ? Math.min(tr.out ? now - 60 : tr.to, Math.max(tr.from, T)) : T > now ? T : Math.min(now - 60, T); }
    this._refresh(true);
  };

  /** One row of the edge. */
  const row = (y, text, cls, key = "") => `<div class="tmh${cls}" data-k="${esc(key)}" style="top:${y.toFixed(1)}px"><u>${text}</u></div>`;
  P._tmHour = function (t, o) { const w = wall(t, this._world.tz); return o.h12 ? `${w.h % 12 || 12}:${String(w.m).padStart(2, "0")}` : `${String(w.h).padStart(2, "0")}:${String(w.m).padStart(2, "0")}`; };
  /** Its day, as the edge writes it: "" today, "Mon", from the seventh day back "Dec 17". */
  P._tmDay = function (t, now) { const a = wall(t, this._world.tz), b = wall(now, this._world.tz), n = Math.floor((now + b.off) / 86400) - Math.floor((t + a.off) / 86400); return !n ? "" : n < 7 ? a.day : a.date; };
  /** The scale under a thumb: the hours, on a time out of days the days, above a day at home the week. taken: rows that are there. */
  P._tmScale = function (pl, now, taken, named, o) {
    const tz = this._world.tz, out = [], say = (T) => { const { h } = wall(T, tz); return !o.h12 ? `${String(h).padStart(2, "0")}:00` : h === 12 ? "noon" : `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`; };
    const things = taken.slice(), add = (y, text, cls = "") => { if (y < 0 || y > pl.len || things.some((x) => Math.abs(x - y) < 20) || taken.some((x) => Math.abs(x - y) < 15)) return; taken.push(y); out.push(`<div class="tms${cls}" style="top:${y.toFixed(1)}px">${esc(text)}</div>`); };
    if (this._scrub !== null || this._pick !== null) add(pl.now, "now", " here");
    const dawn = (T) => { const { off } = wall(T, tz); return Math.floor((T + off) / 86400) * 86400 - off; }, s0 = pl.start;
    if (pl.week) for (let d = 1; d <= WEEK; d++) { const T = s0 - (d - 0.5) * 86400; add(pl.at(T), wall(T, tz).day); }
    const len = pl.stop - s0, px = (pl.now - pl.a) / Math.max(1, len);
    if (this._trip && this._tmDay(s0, now)) { for (let T = dawn(s0) + 43200; T < pl.stop; T += 86400) if (T > s0 && !named.has(this._tmDay(T, now))) add(pl.at(T), this._tmDay(T, now) || "today"); return out.join(""); }
    if (this._trip) add(pl.a, this._tmHour(s0, o));
    const step = [3600, 7200, 10800, 21600].find((s) => s * px >= 84) || 21600, { off } = wall(s0, tz);
    for (let T = Math.ceil((s0 + off) / step) * step - off; T < pl.stop; T += step) add(pl.at(T), say(T));
    return out.join("");
  };
  /** The edge, for the day at home and for a time out alike. things: [{ key, t, news, bad }]. */
  P._tmDraw = function (things, soon, now, T, live, o, said) {
    const root = this.shadowRoot, line = root.querySelector(".line"), len = this._box.width || 400, tr = this._trip, pl = (this._tmAt = this._tmPlan(things, soon, now, len));
    const open = live && [...said.loose, ...said.alarm].some((l) => l.since !== null), days = !!tr && !!this._tmDay(tr.from, now), f = this._finger(len);
    const amber = this._amber(now, open, pl.stop).filter(([a, b]) => b > pl.start).map(([a, b, first]) => ({ id: first, first, a: pl.at(a), b: pl.at(b) }));
    // Reach: half the way to its neighbour, and no further than a thumb.
    const xs = [...pl.ps, pl.now, ...pl.later], reach = (i) => Math.min(REACH, ...[xs[i - 1], xs[i + 1]].filter((x) => x !== undefined).map((x) => Math.abs(x - xs[i]) / 2 + 0.5));
    pl.stops = [...things.map((e, i) => ({ id: e.key, key: e.key, t: e.t, x: pl.ps[i], r: reach(i), kind: "thing" })), ...soon.map((s, i) => ({ id: `soon ${s.t}`, t: s.t, x: pl.later[i], r: reach(things.length + 1 + i), kind: "soon" }))];
    pl.late = amber;
    this._spots = this._dots = pl.stops.filter((s) => s.kind === "thing");
    const shown = tr ? (this._pick !== null || (live && said.tone === "calm") ? this._events[this._chosen()]?.key : null) : live ? null : this._held, taken = [], named = new Set();
    let m = "", before = "";
    things.forEach((e, i) => {
      const day = days ? this._tmDay(e.t, now) : "", first = day !== before; before = day;
      const news = e.news && (!day || first), sel = e.key === shown;
      const byDay = news && day && !(sel && this._pick !== null), room = (things[i + 1] ? pl.ps[i + 1] : pl.now + 8) - pl.ps[i] >= 32;
      if (byDay) named.add(day);
      taken.push(pl.ps[i]); m += row(pl.ps[i], byDay ? `${esc(day)}${sel && room ? `<i>${esc(this._tmHour(e.t, o))}</i>` : ""}` : esc(this._tmHour(e.t, o)), `${news ? "" : " dash"}${e.bad ? " bad" : ""}${sel ? " sel" : ""}`, e.key);
    });
    // What comes next: the first by its name, where nothing else stands there. Never while something needs a hand.
    const free = live && this._drag === null && said.tone === "calm" && root.querySelector(".slot").classList.contains("none") && !this._view.open, next = this._next?.first && soon.find((s) => s.say === this._next.first.say);
    soon.forEach((s, i) => { const y = pl.later[i], h = this._tmHour(s.t, o), is = free && s === (next || soon[0]); taken.push(y); m += row(y, is ? `<s>${esc(s.say.replace(/^the /, ""))}</s> ${h === "12:00" && wall(s.t, this._world.tz).h === 0 ? "midnight" : h}` : h, `${is ? " next" : " dash"}${!live && T === s.t ? " sel" : ""}`, `soon ${i}`); });
    const on_ = pl.stops.some((s) => (s.kind === "soon" ? !live && T === s.t : s.key === shown && (this._pick !== null || !tr))), y = f !== null && !on_ && !(live && this._pick === null) ? f : live && this._pick === null ? pl.now : on_ ? pl.stops.find((s) => (s.kind === "soon" ? T === s.t : s.key === shown)).x : pl.at(T);
    m += amber.map((l) => `<div class="tmlate" style="top:${(l.a - 3).toFixed(1)}px;height:${Math.max(6, l.b - l.a + 6).toFixed(1)}px"></div>`).join("");
    m += this._tmScale(pl, now, taken, named, o);
    m += `<div class="tmdot${on_ ? "" : live ? (this._stale ? " away" : open ? " late" : "") : ""}" style="top:${y.toFixed(1)}px"></div>`;
    this._set(root.querySelector(".marks"), m); this._knobWas = null;
    line.setAttribute("aria-orientation", "vertical");
    line.setAttribute("aria-valuetext", live && this._pick === null ? `Now, ${this._tmHour(now, o)}` : root.querySelector(".when b")?.textContent || "");
  };
  P._line = function (said, nx, now, T, live, o) {
    const { start, end } = this._range(now), box = said.package?.since;
    const things = this._marks.map((e) => ({ key: e.key, t: e.on, bad: e.kind === "danger" }));
    if (box >= start && box <= now && !things.some((e) => Math.abs(e.t - box) <= 900)) { things.push({ key: "box", t: box }); things.sort((a, b) => a.t - b.t); }
    this._tmDraw(things, nx.soon.filter((s) => s.t > now + 240 && s.t <= end).slice(0, 4), now, T, live, o, said);
  };
  P._tripLine = function (said, now, T, live, o) {
    this._tmDraw(this._events.map((e) => ({ key: e.key, t: e.t, news: !e.cleared, bad: e.kind === "danger" })), [], now, T, live, o, said);
  };

  // At home a moment of another day says which.
  P._head = function (when, words, corner, opens) {
    if (when && !this._trip && this._scrub !== null && this._scrub < this._range(this._clock()).start) when = `${this._tmDay(this._scrub, this._clock())} ${when}`;
    return _head.call(this, when, words, corner, opens);
  };
  P._toNow = function (...a) { this._tmWas = null; this._tmIn = null; return _toNow.apply(this, a); };
}
