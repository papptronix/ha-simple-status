// Simple Status: the state of a home as one sentence, one button and one line for the day.
// A word in the sentence can be touched: the button then becomes that thing's own control. The line draws who was home
// and what was left too long, and names what comes next.
// The card reads what Home Assistant hands every card, and the recorder's last ten days; all it says is built in
// the browser from those (engine: world, usual, facts, say, next).
import { clock, clockWord, hourOf, midnight, nextDay, since, wall } from "./clock.js";
import { fit, homeBand } from "./day.js";
import { homeOf, keepUp, learnMoves, load, lookBack, noteRuns, watched } from "./data.js";
import { band, upkeep } from "./facts.js";
import { about, next, today } from "./next.js";
import { cap, say, text } from "./say.js";
import { clean, inRooms } from "./options.js";
import { code, Store } from "./store.js";
import { STYLES } from "./styles.js";
import { ends, gather, gone, happened, label, told, trip, usualDay } from "./trip.js";
import { did, isNight, outcome, patience, touch } from "./touch.js";
import { isOn } from "./world.js";

export const VERSION = typeof __VERSION__ === "string" ? __VERSION__ : "dev"; // (the build puts the number in)
const TAG = "simple-status-card";
const esc = (s) => String(s ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const bare = (name) => cap(String(name).replace(/^the /, ""));
const tied = (html) => html.replace(/(\d) h (\d+) min/g, "$1&nbsp;h&nbsp;$2&nbsp;min").replace(/(\d) (h|min|sec|%)(?![a-z])/g, "$1&nbsp;$2"); // "1 h 20 min" does not break
const isEntity = (k) => typeof k === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(k);
const SETTLE = 400, CONFIRM = 550, SNAP = 900; // ms: a tap does not count right after the screen changed, nor a second tap right after the first
const ours = (p) => typeof p === "string" && /^\/(?![\/\\])/.test(p); // a path of this Home Assistant: not "//host" nor "/\host", which browsers read as another site

const PIC = 34; // px: a picture on the line
const SEEN = "simple-status-seen"; // the last "while you were out" that was closed, on this device
const CAP = "--ha-view-sections-column-max-width";
const LABEL = { theme: "Look", height: "Height", wide: "Use the whole width of the page", exclude: "Leave these out", may_be_offline: "Labels of things that may be offline", water_valve: "Main water valve", low_battery: "Mention a battery at or under", learn_moves: "Suggest what is started by hand every evening", hush: "Helper for “Fine tonight”", normal: "Helper for “Always fine”" };
const HELP = { height: "A CSS length, such as 600px", wide: "For a page of its own on an unfolded phone or a tablet, where Home Assistant keeps a section to 500 pixels", exclude: "Entity ids. * stands for anything: camera.*_snapshot", water_valve: "Offered as “Shut off the water” when a leak sensor is wet", hush: "Two text helpers, 255 characters long, and both are needed. Without them each device remembers for itself" };

class SimpleStatusCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    // open: "checked" | "list" | null. sel: the word touched. armed: the button that was asked about.
    this._view = { open: null, sel: null, armed: null, busy: false, note: "", more: null, temp: null, wait: null };
    this._keys = []; this._scrub = null; this._pick = null; this._pics = new Map(); this._trip = null; this._events = []; this._sig = null; this._goAt = 0; this._armedAt = 0;
    this._vis = () => { if (!document.hidden) this._tick(); };
  }

  static getStubConfig() { return {}; }
  // The options most homes want; the rest (locks, motion, protect, schedule, moves...) are lists, written in YAML.
  static getConfigForm() {
    const names = { text: { multiple: true } }, helper = { entity: { filter: { domain: "input_text" } } };
    return {
      schema: [
        { name: "theme", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: "Follow Home Assistant" }, { value: "paper", label: "Light" }, { value: "night", label: "Dark" }] } } },
        { name: "height", selector: { text: {} } },
        { name: "wide", selector: { boolean: {} } },
        { name: "exclude", selector: names },
        { name: "may_be_offline", selector: { label: { multiple: true } } },
        { name: "water_valve", selector: { entity: { filter: { domain: ["valve", "switch"] } } } },
        { name: "low_battery", selector: { number: { min: 0, max: 50, mode: "box", unit_of_measurement: "%" } } },
        { name: "learn_moves", default: true, selector: { boolean: {} } },
        { name: "store", type: "expandable", title: "Remember on every device", schema: [{ name: "hush", selector: helper }, { name: "normal", selector: helper }] },
      ],
      computeLabel: (s) => LABEL[s.name], computeHelper: (s) => HELP[s.name],
    };
  }
  getCardSize() { return 9; }
  getGridOptions() { return { columns: "full" }; }
  getLayoutOptions() { return { grid_columns: "full" }; }

  setConfig(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("Simple Status: the card's options must be a list of settings (or nothing at all).");
    this._opts = clean(config);
    this._store = new Store(this._opts.store);
    this._world = null; this._moves = null; this._movesAt = 0; this._learning = null; this._error = ""; this._teachStamp = null; this._trail = null;
    this._build();
    if (this.isConnected) this._widen();
    if (this._hass) this._start();
  }

  set hass(h) {
    const prev = this._hass;
    this._hass = h;
    if (!this._opts || !h) return;
    if (!this._world) { if (!this._loading && !this._error) this._start(); return; }
    let changed = false;
    if (!prev || h.states !== prev.states) {
      if (keepUp(this._world, h, prev?.states, this._watch)) changed = true;
      if (this._moves && noteRuns(this._moves, h, prev?.states)) changed = true;
      if (this._store.stamp(h) !== this._teachStamp) changed = true;
    }
    if (!prev || h.connected !== prev.connected) { changed = true; if (h.connected === false) this._lostAt = Date.now() / 1000; else if (prev && prev.connected === false) this._reloadSoon(); }
    if (prev && (h.themes?.darkMode !== prev.themes?.darkMode || h.locale !== prev.locale)) changed = true;
    if (prev && (h.entities !== prev.entities || h.areas !== prev.areas || h.devices !== prev.devices)) this._reloadSoon();
    if (changed) this._refresh();
  }
  get hass() { return this._hass; }

  /**
   * With `wide`, the page this card is on lets it have its whole width: Home Assistant keeps a section to 500 px.
   * What is kept free at the edges of a screen (a clock at the side of a folded phone, a camera) stays free.
   */
  _widen() {
    this._narrow();
    if (!this._opts?.wide) return;
    for (let n = this; n; n = n.parentNode || n.host) if (n.localName === "hui-sections-view") { n.style.setProperty(CAP, "1200px"); this._capped = n; break; }
  }
  _narrow() { this._capped?.style.removeProperty(CAP); this._capped = null; }
  connectedCallback() {
    this._widen();
    clearInterval(this._timer);
    this._timer = setInterval(() => this._tick(), 30000);
    document.addEventListener("visibilitychange", this._vis);
    // A phone unfolds, a tablet turns: the names on the line are placed anew.
    if (typeof ResizeObserver === "function") { this._ro = new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w && w !== this._wide) { this._wide = w; this._refresh(); } }); this._ro.observe(this); }
    this._goAt = performance.now(); this._sig = null; // back on the view: the screen is new under the finger
    if (this._world) this._tick();
  }
  disconnectedCallback() {
    this._narrow();
    this._ro?.disconnect(); this._ro = null;
    clearInterval(this._timer); clearTimeout(this._rl); clearTimeout(this._back); clearTimeout(this._armT); clearTimeout(this._noteT); clearTimeout(this._selT); clearTimeout(this._waitT); this._sendTemp();
    document.removeEventListener("visibilitychange", this._vis);
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; }
    // What those timers would have put back: on return the card shows now, live, with nothing armed or offered.
    const v = this._view;
    this._scrub = null; this._pick = null; clearTimeout(this._pickT); this._drag = null; v.armed = null; v.sel = null; v.note = ""; v.more = null; v.wait = null;
  }

  // ---- reading the home -------------------------------------------------------------------------------------------
  _h24(hass) {
    if (this._opts.h24 !== undefined) return this._opts.h24;
    const f = hass.locale?.time_format;
    if (f === "24") return true;
    if (f === "12") return false;
    try { return !new Intl.DateTimeFormat(f === "system" ? undefined : hass.locale?.language, { hour: "numeric" }).resolvedOptions().hour12; } catch (_) { return false; }
  }
  async _start() {
    if (this._loading) { this._again = true; return; }
    this._loading = true;
    const hass = this._hass, now = Date.now() / 1000, { opts: at, missing } = inRooms(this._opts, hass.areas), opts = { ...at, h24: this._h24(hass) };
    try {
      const r = await load(hass, opts, now), more = lookBack(hass, r.world, now); // (what only a trip needs)
      if (this._world) await more; else more.then((found) => { if (found && this._world === r.world) this._refresh(); }); // the first time it follows, later nothing on the screen goes away meanwhile
      if (opts.exclude !== this._opts.exclude) { this._again = true; return; } // the options changed meanwhile
      this._world = r.world; this._found = r.found; this._past = r.past; this._watch = watched(r.found, opts); this._loadedAt = now; this._trail = null; this._error = "";
      keepUp(this._world, this._hass, hass.states, this._watch); // what changed while the history was read
      // A guard that is not there guards for good (it may only be misspelled): said once, where a person setting the card up looks.
      for (const p of opts.protect || []) if (!this._hass.states[p.entity] && !(this._warned ||= new Set()).has(p.entity)) { this._warned.add(p.entity); console.warn(`Simple Status: the protect entity ${p.entity} is not in this home, so nothing is switched in ${(p.areas || []).join(", ") || "its rooms"}.`); }
      for (const a of missing) if (!(this._warned ||= new Set()).has(a)) { this._warned.add(a); console.warn(`Simple Status: there is no area ${JSON.stringify(a)} in this home (protect, motion).`); }
      if ((!this._moves || now - this._movesAt > 6 * 3600) && !this._learning) this._learn(opts, r, now); // a wall tablet learns again with each reload
    } catch (e) {
      if (!this._world) this._error = String(e?.message || e);
    } finally {
      this._loading = false;
      if (this._again) { this._again = false; this._start(); } else this._refresh();
    }
  }
  _learn(opts, r, now) {
    const token = (this._learning = {}), since = r.past ? r.world.since : null;
    learnMoves(this._hass, opts, r.found, now, since).then((m) => {
      if (this._learning !== token) return; // the options changed meanwhile
      // What was noted since the last learning (a start a moment ago) still counts as made.
      for (const x of m) { const old = (this._moves || []).find((o) => o.entity === x.entity); for (const t of old?.runs || []) if (!x.runs.some((y) => Math.abs(y - t) < 5)) x.runs.push(t); }
      this._moves = m; this._movesAt = now; this._learning = null; this._teachStamp = null; this._refresh();
    }, () => { if (this._learning !== token) return; this._learning = null; if (!this._moves) this._moves = []; });
  }
  _reloadSoon() { clearTimeout(this._rl); this._rl = setTimeout(() => this._start(), 10000); }
  _tick() {
    if (!this._world || document.hidden || !this.isConnected) return;
    const now = Date.now() / 1000;
    if (now - this._loadedAt > 6 * 3600) this._start(); // the old days fall out, the new ones come in
    this._refresh();
  }
  _refresh() {
    if (this._raf || !this.isConnected) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; try { this._render(); } catch (e) { console.error("Simple Status", e); } });
  }

  // ---- the page ---------------------------------------------------------------------------------------------------
  _build() {
    const root = this.shadowRoot;
    if (!root.querySelector("ha-card")) {
      root.innerHTML = `<style>${STYLES}</style><ha-card><div class="screen"><div class="wide"><div class="top"></div><div class="grow"></div><div class="slot"></div></div>
        <div class="line" role="slider" tabindex="0" aria-label="The day. Drag back to see what happened, forward to see what comes next."><div class="marks"></div><div class="knob"></div><div class="hours"></div></div><div class="aloud" aria-live="polite"></div></div></ha-card>`;
      root.addEventListener("click", (e) => this._click(e));
      root.addEventListener("error", (e) => { const p = e.target?.dataset?.pic; if (p) { this._pics.set(p, { url: "", at: Date.now() }); this._refresh(); } }, true); // a picture that is gone: the next one, or none
      const line = root.querySelector(".line");
      line.addEventListener("pointerdown", (e) => { if (!this._world || (e.button !== undefined && e.button > 0)) return; try { line.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } this._drag = e.pointerId; this._scrubTo(e.clientX); });
      line.addEventListener("pointermove", (e) => { if (this._drag === e.pointerId) this._scrubTo(e.clientX); });
      const end = (e) => { if (this._drag !== e.pointerId) return; this._drag = null; this._letGo(this._keys.length ? 8000 : 2500); }; // (time to press what it offers there)
      line.addEventListener("pointerup", end); line.addEventListener("pointercancel", end);
      line.addEventListener("keydown", (e) => {
        if (!this._world) return;
        const now = Date.now() / 1000, { start, end } = this._range(now), at = this._scrub ?? Math.round((now - start) / 300) * 300 + start;
        if (this._events.length && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { // on a trip: from one thing that happened to the next
          const l = this._events, i = this._chosen(), to = l[Math.min(l.length - 1, Math.max(0, i + (e.key === "ArrowLeft" ? -1 : 1)))];
          e.preventDefault(); this._choose(to.key); return;
        }
        const to = e.key === "ArrowLeft" ? at - 900 : e.key === "ArrowRight" ? at + 900 : e.key === "Home" ? start : e.key === "End" ? end : null;
        if (e.key === "Escape") { this._letGo(0); return; }
        if (to === null) return;
        e.preventDefault();
        this._scrub = Math.min(end, Math.max(start, to)); this._letGo(8000); this._refresh();
      });
    }
    const card = root.querySelector("ha-card");
    if (this._opts.height) card.style.setProperty("--simple-status-height", this._opts.height); else card.style.removeProperty("--simple-status-height");
  }
  _dayStart(now) { const tz = this._world.tz, day = midnight(now, tz), six = wall(day, 6 * 3600, tz); return six <= now ? six : wall(midnight(day - 7200, tz), 6 * 3600, tz); } // the line runs from 6 AM, for 24 hours
  /** What the line covers: the day, or the trip while nobody is home (and for a while after). */
  _range(now) { const tr = this._trip; if (tr) return { start: tr.from, end: tr.out ? Math.max(now, tr.to) : tr.to }; const start = this._dayStart(now); return { start, end: start + 86400 }; }
  /** The event the picture shows: the one touched, else the newest that has a picture, else the newest. */
  _chosen() { const l = this._events, i = this._pick === null ? -1 : l.findIndex((e) => e.key === this._pick); if (i >= 0) return i; for (let j = l.length - 1; j >= 0; j--) if (this._picOf(l[j])) return j; return l.length - 1; }
  _choose(key) {
    const v = this._view;
    this._pick = key; this._scrub = null; v.sel = null; v.open = null; v.note = ""; v.more = null;
    clearTimeout(this._pickT);
    this._pickT = setTimeout(() => { this._pick = null; this._refresh(); }, this._said?.tone === "calm" ? 60000 : 15000); // (what needs a hand comes back sooner)
    this._refresh();
  }
  _scrubTo(x) {
    const r = this.shadowRoot.querySelector(".line").getBoundingClientRect(), now = Date.now() / 1000, { start, end } = this._range(now);
    if (!r.width) return;
    clearTimeout(this._back);
    if (this._trip) {
      // Something that happened, near the finger: its picture. Between them: what the home was like then.
      const at = (this._spots || []).slice().sort((a, b) => Math.abs(a.x - (x - r.left)) - Math.abs(b.x - (x - r.left)))[0];
      if (at && Math.abs(at.x - (x - r.left)) <= PIC * 0.75) return this._choose(at.key);
      this._pick = null;
      const T = start + Math.min(1, Math.max(0, (x - r.left) / r.width)) * (end - start);
      this._scrub = this._trip.out && end - T < Math.max(60, (end - start) * 0.03) ? null : T;
      this._view.sel = null; this._view.open = null; this._view.note = ""; this._view.more = null;
      return this._refresh();
    }
    const T = start + Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * 288) * 300;
    // A mark near the finger draws it in, so what is set for 9:30 is found without aiming.
    const marks = [...(this._next?.soon || []).map((s) => s.t), ...(this._said?.package ? [this._said.package.since] : [])].filter((t) => t >= start && t <= start + 86400 && Math.abs(t - T) <= SNAP).sort((a, b) => Math.abs(a - T) - Math.abs(b - T));
    this._scrub = Math.abs(T - now) < 300 ? null : marks[0] ?? T;
    this._view.sel = null; this._view.open = null; this._view.note = ""; this._view.more = null;
    this._refresh();
  }
  _letGo(after) { clearTimeout(this._back); this._back = setTimeout(() => { this._scrub = null; this._refresh(); }, after); }

  /** The stretches behind now in which something was left too long, or a danger was on: [[from, to]]. */
  _late(now) {
    const w = this._world, { start, end: stop } = this._range(now), step = Math.max(300, Math.round((stop - start) / 288)), until = Math.min(now, stop);
    if (!this._trail || this._trail.start !== start) this._trail = { start, upto: Math.max(start, w.start + 300), late: [], open: false };
    const tr = this._trail;
    for (let T = tr.upto, n = 0; T <= until && n < 300; T += step, n++) {
      const s = say(w, T, { teach: this._teach }), l = [...s.loose, ...s.alarm];
      if (l.length) {
        const from = Math.max(start, Math.min(...l.map((x) => x.since ?? T))), last = tr.late[tr.late.length - 1];
        if (last && (tr.open || from <= last[1])) { last[1] = T; last[0] = Math.min(last[0], from); } else tr.late.push([from, T]);
      }
      tr.open = l.length > 0; tr.upto = T + step;
    }
    return tr.late;
  }

  _parts(parts, how) {
    const sel = this._view.sel;
    return tied(parts.map((p) => {
      if (typeof p === "string") return esc(p);
      const on = p.k === sel ? " sel" : "";
      if (how === "hero") return p.m ? `<button class="w${on}" data-act="word" data-k="${esc(p.k)}" aria-pressed="${!!on}">${esc(p.t)}</button>` : esc(p.t);
      if (how === "then") return p.m ? `<span class="w">${esc(p.t)}</span>` : esc(p.t);
      if (!this._touches(p.k)) return `<b>${esc(p.t)}</b>`;
      // The underline is the measure: how far along a thing is; without one it only says that the word can be touched.
      const far = p.p ? ` style="--p:${Math.round(p.p * 100)}%"` : "";
      return `<button class="o${on}${p.t.length > 22 ? " wrap" : ""}" data-act="word" data-k="${esc(p.k)}" aria-pressed="${!!on}"${far}>${esc(p.t)}</button>`;
    }).join("")).replace(/(<button class="o(?: sel)?"[^>]*>[^<]*<\/button>)([.,;])/g, '<span class="nb">$1$2</span>'); // a full stop does not stand alone on the next line
  }
  _touches(k) { return typeof k === "string" && !!this._said && !!touch(this._world, this._said, k, Date.now() / 1000, this._hass); }

  _render() {
    const root = this.shadowRoot, card = root.querySelector("ha-card"), hass = this._hass, w = this._world;
    if (!card || !hass) return;
    const top = root.querySelector(".top"), slot = root.querySelector(".slot"), line = root.querySelector(".line");
    const dark = this._opts.theme === "auto" ? !!hass.themes?.darkMode : this._opts.theme === "night";
    if (!w) {
      card.className = dark ? "night" : "";
      line.style.visibility = "hidden";
      this._set(top, this._error ? `<div class="when"><span class="lamp off"></span>Simple Status</div><p class="why">This home could not be read: ${esc(this._error)}</p>` : `<div class="when"><span class="lamp"></span>Reading the house</div>`);
      return;
    }
    line.style.visibility = "";
    const now = Date.now() / 1000, v = this._view, h12 = w.opts.h24 !== true, o = { h12 };
    if (now - w.now > 1) w.tick(now);
    this._outing(now);
    const stamp = this._store.stamp(hass);
    if (stamp !== this._teachStamp) { this._teachStamp = stamp; this._teach = this._store.read(hass, [...w.units.map((u) => u.key), ...(this._moves || []).map((m) => m.entity)]); this._trail = null; }
    const live = this._scrub === null, T = live ? now : this._scrub, off = hass.connected === false;
    this._checkWait();
    const said = say(w, Math.min(T, now), { live, alone: !!this._trip?.out, teach: this._teach, upkeep: live ? upkeep(homeOf(hass), this._found, w.opts) : [] });
    const nx = next(w, now, { schedule: w.opts.schedule, found: this._moves || [], skip: this._teach.skip, h12 });
    if (live) this._said = said;
    const away = this._trip, seen = away && live && !off && said.tone === "calm"; // a loose end or a danger comes first
    this._next = nx;

    let html, s; // s: what stands in the one place for buttons { say, link, keys, step, picture }
    if (!live && T > now) [html, s] = this._later(nx, T, o);
    else if (!live) [html, s] = this._earlier(said, T, now, o);
    else if (seen) [html, s] = this._gone(said, nx, now, o);
    else [html, s] = this._now(said, nx, now, off, o);
    // A tap counts only once the screen under it has settled: what is said, what is touched or opened, and what the
    // buttons would do. (Not how long a thing has lasted: that changes every minute and is no new screen.)
    this._keys = s?.keys || [];
    const sig = JSON.stringify([live ? said.key : "", away ? [away.from, away.out, this._pick] : 0, live ? v.sel : "", v.open, off, this._keys.map((k) => [k.label, k.calls, k.move, k.act]), s?.step?.entity]);
    if (sig !== this._sig) { this._sig = sig; this._goAt = performance.now(); v.armed = null; }
    card.className = [dark ? "night" : "", live && said.tone === "alarm" ? "alarm" : "", live ? "" : "then"].filter(Boolean).join(" ");
    this._set(top, html);
    this._set(slot, this._slot(s, off));
    slot.className = `slot${!s ? " none" : s.shot?.url ? " fill" : ""}`;
    if (live) this._set(root.querySelector(".aloud"), esc(seen ? told(this._events, !said.blind) : text(said.hero))); // read aloud when the sentence changes, not every minute
    if (away) this._tripLine(said, now, T, live, o); else this._line(said, nx, now, T, live, o);
  }

  /** The trip, if nobody is home (or somebody has just come back to something worth telling), and what happened in it. */
  _outing(now) {
    const w = this._world;
    let tr = trip(w, now), events = tr ? happened(w, tr) : [];
    if (tr && !tr.out) { let shut = 0; try { shut = +localStorage.getItem(SEEN); } catch (_) { /* told again */ } if (!events.length || Math.abs(Math.max(shut, this._shut || 0) - tr.from) < 60) { tr = null; events = []; } }
    if (tr?.from !== this._trip?.from || tr?.out !== this._trip?.out) { this._scrub = null; this._pick = null; this._trail = null; }
    this._trip = tr; this._events = events;
  }
  /** The address of a picture of this Home Assistant, signed when it needs to be. "": not yet, or there is none. */
  _pic(p) {
    if (isEntity(p)) p = this._hass.states[p]?.attributes?.entity_picture; // a camera: what it shows now
    if (!ours(p)) return "";
    if (!/^\/(?:media|api)\//.test(p) || /[?&](?:authSig|token)=/.test(p)) return this._pics.get(p)?.url === "" ? "" : p;
    const had = this._pics.get(p), old = had && Date.now() - had.at > (had.url ? 50 : 5) * 60000;
    if (had && !old) return had.url || "";
    this._pics.set(p, { url: had?.url, at: Date.now() });
    this._hass.callWS({ type: "auth/sign_path", path: p, expires: 3600 }).then((r) => { this._pics.set(p, { url: r?.path || "", at: Date.now() }); this._refresh(); }, () => { this._pics.set(p, { url: "", at: Date.now() }); this._refresh(); });
    return had?.url || "";
  }
  _picOf(e) { for (const p of e.pics) { const url = this._pic(p); if (url) return { url, id: isEntity(p) ? this._hass.states[p]?.attributes?.entity_picture : p }; if (this._pics.get(p)?.url === undefined && ours(p)) return null; } return null; }

  /** Nobody home, and nothing left to put right: what happened since, in one line, one picture and the trip. */
  _gone(said, nx, now, o) {
    const w = this._world, v = this._view, tr = this._trip, l = this._events, i = this._chosen(), e = l[i], tz = w.tz;
    const back = tr.out && nx.soon.find((s) => s.entity?.startsWith("person.") && s.t > now + 120 && usualDay(tr, s.t, now)), title = told(l, !said.blind), one = v.sel ? touch(w, said, v.sel, now, this._hass) : null;
    if (!one) v.sel = null;
    let h = `<div class="when"><span class="lamp"></span>${tr.out ? esc(gone(tr)) : "While you were out"}${!tr.out ? `<em><button class="shut" data-act="seen">Close<b aria-hidden="true">×</b></button></em>` : back ? `<em>Back ~${esc(clock(about(back.t), tz, { ...o, ampm: false }))}</em>` : ""}</div>`;
    h += `<h1 class="${l.length && title.length > 10 ? (title.length <= 24 ? "mid" : title.length > 34 ? "long" : "") : "big"}">${esc(title)}</h1>`;
    if (tr.out) {
      const row = (n) => said.look.rows.find((r) => r.name === n), heat = said.look.heat, going = said.facts.find((f) => f.group === "heating" || f.group === "cooling"), lit = said.lit.length;
      // A word that can be touched is a button of its own; the rest of the row opens what was checked.
      const word = (k, t) => (this._touches(k) ? `<button class="u${v.sel === k ? " sel" : ""}" data-act="word" data-k="${esc(k)}" aria-pressed="${v.sel === k}">${esc(t)}</button>` : `<span>${esc(t)}</span>`);
      const open = `data-act="proof" aria-expanded="${v.open === "checked"}"`, fine = ["Secure", "Safe"].filter((n) => { const r = row(n); return r?.ok && !r.blind; });
      const bits = [fine.length && `<button ${open}>${fine.join(" · ")}</button>`, heat && word(heat.key, `${Math.round(heat.current)}°${going ? ` → ${going.target}°` : ""}`), lit && word("lit", `${lit} ${said.lit.every((u) => u.kind === "lights") ? (lit === 1 ? "room" : "rooms") : lit === 1 ? "light" : "lights"} lit`)].filter(Boolean);
      const off = said.unseen.length > 1 ? `${said.unseen.length} cameras offline` : said.unseen[0];
      if (off) bits.push(`<button ${open}><u>${esc(off)}</u></button>`);
      h += `<div class="proof tokens">${bits.join("<i>·</i>") || `<button ${open}>What was checked</button>`}<button class="${v.open ? "" : "more"}" ${open} aria-label="${v.open ? "Close" : "What was checked"}">${v.open ? `<i class="shut">Close<b aria-hidden="true">×</b></i>` : `<i class="see" aria-hidden="true">›</i>`}</button></div>`;
      if (v.open === "checked") return [h + this._checked(said), one ? { say: `<b>${esc(one.title)}</b> ${esc(one.text)}`, keys: one.keys, step: one.step } : null];
      if (said.busy.length) h += `<p class="body">${this._parts(said.busy, "body")}</p>`;
    }
    if (one) return [h, { say: `<b>${esc(one.title)}</b> ${esc(one.text)}`, keys: one.keys, step: one.step }];
    if (v.note) return [h, { say: "", keys: [] }];
    return [h, e ? this._shot(e, l.length === 1, tz, o) : null];
  }
  _shot(e, alone, tz, o) {
    const [at, what] = label(e, alone, tz, { ...o, now: Date.now() / 1000 }), pic = this._picOf(e);
    return pic ? { say: "", keys: [], shot: { ...pic, at, what, open: ours(e.path) } } : { say: `<b>${esc(at)}</b> ${esc(what)}`, keys: [] };
  }

  /** What the home will do, or what the people here usually do, at about the time under the finger. */
  _later(nx, T, o) {
    const w = this._world, near = nx.soon.filter((s) => Math.abs(s.t - T) <= 1200).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0], after = nx.soon.find((s) => s.t > T);
    const person = (s) => s.entity?.startsWith("person."), at = (s) => clock(about(s.t), w.tz, { ...o, ampm: false });
    const tell = (s) => (s.kind === "set" ? `At ${clockWord(s.t, w.tz, { ...o, ampm: false })}, ${s.say}.` : person(s) ? `${s.say} around ${at(s)}.` : `Around ${at(s)}, usually ${s.say}.`);
    let h = `<div class="when"><span class="lamp"></span>Later · ${esc(clock(T, w.tz, o))}</div>`;
    h += near ? `<h1>${esc(tell(near))}</h1>` : after ? `<h1>Nothing is set for ${esc(clock(T, w.tz, { ...o, ampm: false }))}.</h1>` : `<h1>Nothing more is set.</h1>`;
    const nights = near && isNight(near.t, w.tz) ? "nights" : "days";
    const why = !near ? (after ? `Next: ${lower(tell(after))}` : "") : near.kind === "set" ? "Set in the home’s own schedule" : near.of ? `On ${near.days} of the last ${near.of} ${nights}` : near.days ? `On ${near.days} recent days` : "";
    const move = near?.kind === "usual" && !person(near) ? (this._moves || []).find((m) => m.entity === near.entity) : null;
    return [h, { say: esc(why), link: ["now", "Back to now"], keys: move ? [{ label: cap(move.name), move: move.entity, ask: true, quiet: true, does: move.does }] : [] }];
  }
  /** What the screen would have said then. */
  _earlier(said, T, now, o) {
    const t = text(said.title);
    let h = `<div class="when"><span class="lamp ${said.tone === "calm" ? "" : "note"}"></span>Earlier · ${esc(since(T, now, this._world.tz, o))}${said.who ? `<em>${esc(said.who.replace(/ since .*$/, "").replace(/^Out$/, "Nobody home"))}</em>` : ""}</div>`;
    h += `<h1 class="${t.length > 96 ? "long" : ""}">${this._parts(said.title, "then")}</h1>`;
    if (said.why) h += `<p class="why">${esc(said.why)}</p>`;
    if (said.body.length) h += `<p class="body">${esc(text(said.body))}</p>`;
    return [h, { say: "", link: ["now", "Back to now"], keys: said.package?.path && Math.abs(said.package.since - T) <= SNAP ? [{ label: "See the package", act: "package" }] : [] }];
  }

  /** The screen for this moment. */
  _now(said, nx, now, off, o) {
    const w = this._world, v = this._view, alarm = said.tone === "alarm";
    if (alarm) { v.open = null; v.sel = null; } // danger has the screen to itself
    if (v.open === "list" && !said.loose.length) v.open = null;
    let one = v.sel ? touch(w, said, v.sel, now, this._hass) : null;
    if (!one) v.sel = null; // a door that is locked now is no longer there to touch
    const hero = text(said.title), big = (said.tone === "calm" || alarm) && hero.length <= 24;
    let h = `<div class="when"><span class="lamp ${off ? "off" : said.tone === "calm" ? "" : said.tone}"></span>${off ? `Not connected · as of ${esc(clock(this._lostAt || now, w.tz, o))}` : `${esc(this._trip?.out && !alarm ? gone(this._trip) : said.stamp)}${this._trip?.out && !alarm ? "" : said.who ? `<em>${esc(said.who)}</em>` : ""}`}</div>`;
    h += `<h1 class="${big ? "big" : hero.length > 96 ? "long" : ""}">${this._parts(said.title, "hero")}</h1>`;
    const more = v.open ? `<i class="shut">Close<b aria-hidden="true">×</b></i>` : `<i class="see" aria-hidden="true">›</i>`;
    if (off) h += `<p class="why">This screen has lost its connection to the house. What it shows is from ${esc(clock(this._lostAt || now, w.tz, o))}.</p>`;
    // What was checked is behind one line: the proof under a calm sentence, the reason under a loose end.
    else if (said.tone === "calm") {
      const seen = said.unseen.length > 1 ? `${said.unseen.length} cameras offline` : said.unseen[0];
      h += `<button class="proof" data-act="proof" aria-expanded="${v.open === "checked"}"><span>${esc(said.proof.join(" · ")) || (seen ? "" : "What was checked")}${seen ? `${said.proof.length ? " · " : ""}<u>${esc(seen)}</u>` : ""}</span>${more}</button>`;
    } else if (!alarm) h += `<button class="why" data-act="proof" aria-expanded="${v.open === "checked"}"><span>${esc(said.why || "What was checked")}</span>${more}</button>`;
    if (v.open === "checked") h += this._checked(said);
    else if (v.open === "list") h += this._list(said);
    else if (said.body.length) h += `<p class="body">${this._parts(said.body, "body")}</p>`;
    if (off) return [h, null];
    return [h, this._offerNow(said, nx, one, now, o)];
  }
  /** What stands in the one place for buttons: the danger's, the touched word's, the fix, or what is usually done about now. */
  _offerNow(said, nx, one, now, o) {
    if (this._pick !== null && said.tone !== "alarm") { const e = this._events.find((x) => x.key === this._pick); if (e) return this._shot(e, false, this._world.tz, o); } // on a trip with a loose end: the picture that was touched
    const v = this._view, go = said.go && said.go.calls.length ? { label: said.go.label, calls: said.go.calls, ask: said.go.calls.some((c) => c.ask) } : null;
    if (said.tone === "alarm") return { say: "", after: `${esc(said.does || "The house has nothing it can shut off for this.")} <button class="u" data-act="silence">Silence for 10 minutes</button> · <button class="u" data-act="handled">It’s handled</button>`, keys: go ? [go] : [] };
    if (one) return { say: `${one.open && this._hass.states[one.open] ? `<button class="u" data-act="open" data-k="${esc(one.open)}">${esc(one.title)}</button>` : `<b>${esc(one.title)}</b>`} ${esc(one.text)}`, keys: one.keys, step: one.step, picture: one.picture };
    if (v.open) return v.note ? { say: "", keys: [] } : null;
    const m = this._trip?.out ? null : nx.offer, offer = m ? { label: cap(m.name), move: m.entity, ask: true, quiet: true, does: m.does } : null, unusual = m && `<b>Around ${esc(clock(about(m.t), this._world.tz, { ...o, ampm: false }))}</b> on ${m.days} of the last ${m.of} ${isNight(now, this._world.tz) ? "nights" : "days"}`;
    if (go) return { say: esc(said.does), keys: [go] };
    if (offer) return { say: said.does ? esc(said.does) : unusual, link: ["offer-skip", isNight(now, this._world.tz) ? "Not tonight" : "Not today", m.entity], keys: [offer] };
    if (said.does) return { say: esc(said.does), keys: [] };
    if (said.package?.path) return { say: "", keys: [{ label: "See the package", act: "package", quiet: true }] };
    return v.note ? { say: "", keys: [] } : null;
  }
  _slot(s, off) {
    const v = this._view;
    if (!s) return "";
    const armed = s.keys.find((k) => v.armed === this._id(k));
    let say = v.note ? esc(v.note) : armed?.does ? esc(cap(armed.does)) : s.say, link = v.note ? v.more : s.link;
    let h = s.picture ? this._picture(s.picture) : "";
    if (s.shot) h = `<button class="shot" data-act="event"${s.shot.open ? "" : " disabled"}><img src="${esc(s.shot.url)}" data-pic="${esc(s.shot.id)}" alt=""><span><b>${esc(s.shot.at)}</b> ${esc(s.shot.what)}</span></button>`;
    if (say || link) h += `<div class="cap"><span>${tied(say || "")}</span>${link ? `<button data-act="${esc(link[0])}" data-k="${esc(link[2] || "")}">${esc(link[1])}</button>` : ""}</div>`;
    if (s.step) { const t = this._temp(s.step); h += `<div class="row"><button class="go quiet s" data-act="less" aria-label="Cooler">−</button><span class="go quiet t" aria-live="polite">${t}°</span><button class="go quiet s" data-act="more" aria-label="Warmer">+</button></div>`; }
    if (s.keys.length) h += `<div class="row">${s.keys.map((k, i) => { const a = k === armed; return `<button class="go${k.quiet ? " quiet" : ""}${a ? " armed" : ""}" data-act="do" data-k="${i}"${v.busy || off ? " disabled" : ""}>${esc(a ? (k.move ? "Tap again to start" : `Tap again to ${lower(k.label)}`) : k.label)}</button>`; }).join("")}</div>`;
    if (s.after) h += `<div class="does">${v.note ? `${esc(v.note)} ` : ""}${s.after}</div>`;
    return h;
  }
  _picture(camera) {
    const pic = this._hass.states[camera]?.attributes?.entity_picture;
    if (!ours(pic)) return ""; // only a picture of this Home Assistant itself
    return `<button class="clip" data-act="package" aria-label="The picture of the package"><img src="${esc(pic)}" alt=""></button>`;
  }

  /** The day: thick while somebody was home, amber where something was left too long, and the names of what comes next. */
  _line(said, nx, now, T, live, o) {
    const root = this.shadowRoot, w = this._world, line = root.querySelector(".line"), tz = w.tz;
    const start = this._dayStart(now), end = start + 86400, share = (t) => Math.min(1, Math.max(0, (t - start) / 86400)), X = (t) => `${(share(t) * 100).toFixed(2)}%`;
    const seg = (from, to, cls) => (to > from ? `<div class="seg ${cls}" style="left:${X(from)};width:${((share(to) - share(from)) * 100).toFixed(2)}%"></div>` : "");
    let m = `<div class="track"></div>`;
    for (const s of homeBand(w, start, now)) m += seg(s.from, s.to, s.out ? "out" : "in");
    const late = this._late(now).map((x) => x.slice()), open = live ? [...said.loose, ...said.alarm].filter((l) => l.since !== null) : [];
    const begun = open.length ? Math.max(start, Math.min(...open.map((l) => l.since))) : null;
    if (begun !== null) { const last = late[late.length - 1]; if (last && last[1] >= begun) { last[0] = Math.min(last[0], begun); last[1] = now; } else late.push([begun, now]); }
    for (const [a, b] of late) m += seg(a, b, "late");
    const soon = nx.soon.filter((s) => s.t > now + 240 && s.t <= end);
    if (said.package && said.package.since >= start && live) m += `<div class="dot was" style="left:${X(said.package.since)}"></div>`;
    for (const s of soon) m += `<div class="dot" style="left:${X(s.t)}"></div>`;
    if (live && said.tone !== "alarm") {
      // Names over the marks, as many as fit; on a phone that is the next one.
      const width = line.getBoundingClientRect().width || 338, size = (t) => t.length * 6.7, first = nx.first;
      const from = begun !== null && open.some((l) => l.since === begun && !l.atLeast) ? `since ${clock(begun, tz, { ...o, ampm: false })}` : "";
      if (from) m += `<div class="name late" style="left:0">${esc(from)}</div>`;
      const list = [...(first ? soon.filter((s) => s.say === first.say) : []).slice(0, 1), ...soon.filter((s) => s.say !== first?.say && s.t > (soon.find((x) => x.say === first?.say)?.t ?? 0))].map((s) => ({ s, at: s.kind === "set" ? clockWord(s.t, tz, { ...o, ampm: false }) : `around ${clock(about(s.t), tz, { ...o, ampm: false })}`, say: s.say.replace(/^the /, "") }));
      if (!list.length && first) list.push({ s: { t: end }, at: first.at, say: first.say.replace(/^the /, "") });
      const spots = fit(list.map((l, i) => ({ x: share(l.s.t) * width, width: size(`${i ? "" : "Next "}${l.say} ${l.at}`) })), from ? size(from) + 14 : 0, width);
      for (const { i, left } of spots) { const right = left + size(`${i ? "" : "Next "}${list[i].say} ${list[i].at}`) >= width - 1; m += `<div class="name" style="${right ? "right:0" : `left:${left.toFixed(0)}px`}">${i ? "" : "<s>Next</s> "}${esc(list[i].say)} <s>${esc(list[i].at)}</s></div>`; }
    }
    this._set(root.querySelector(".marks"), m);
    const knob = root.querySelector(".knob");
    knob.style.left = X(T); knob.className = `knob${live ? (open.length ? " late" : "") : " away"}`;
    const hours = o.h12 ? ["6 am", "noon", "6 pm", "midnight"] : ["06:00", "12:00", "18:00", "00:00"];
    this._set(root.querySelector(".hours"), hours.map((t, i) => `<span class="${i ? "" : "first"}" style="left:${i * 25}%">${t}</span>`).join(""));
    line.setAttribute("aria-valuetext", live ? `Now, ${clock(now, tz, o)}` : clock(T, tz, o));
  }

  /** The trip: from when the last one left until now, and what happened on the way, as pictures in their place. */
  _tripLine(said, now, T, live, o) {
    const root = this.shadowRoot, w = this._world, line = root.querySelector(".line"), tr = this._trip, l = this._events, { start, end } = this._range(now);
    const width = line.getBoundingClientRect().width || 338, share = (t) => Math.min(1, Math.max(0, (t - start) / Math.max(1, end - start))), X = (t) => `${(share(t) * 100).toFixed(2)}%`;
    let m = `<div class="track"></div><div class="seg out" style="left:0;width:100%"></div>`;
    const late = this._late(now).map((x) => x.slice()), open = live ? [...said.loose, ...said.alarm].filter((x) => x.since !== null) : [];
    if (open.length) late.push([Math.max(start, Math.min(...open.map((x) => x.since))), end]);
    for (const [a, b] of late) if (b > a) m += `<div class="seg late" style="left:${X(a)};width:${((share(b) - share(a)) * 100).toFixed(2)}%"></div>`;
    for (const e of l) if (e.kind === "offline") m += `<div class="seg gap" style="left:${X(e.t)};width:${((share(e.end) - share(e.t)) * 100).toFixed(2)}%"></div>`; // nothing was watching: the line breaks off
    const room = width - (tr.out ? 24 : 0), chosen = l.length ? this._chosen() : -1, ring = chosen >= 0 && l.length > 1 && live && (this._pick !== null || said.tone === "calm"), groups = gather(l.map((e) => share(e.t) * width), room, PIC);
    this._spots = [];
    for (const g of groups) {
      const top = g.of.includes(chosen) ? chosen : g.of[g.of.length - 1], e = l[top], pic = this._picOf(e), n = g.of.length;
      g.of.forEach((i, k) => this._spots.push({ key: l[i].key, x: g.x + (n > 1 ? (k / (n - 1) - 0.5) * PIC : 0) }));
      m += `<div class="ev${pic ? "" : " bare"}${!pic && g.of.some((i) => l[i].kind === "danger") ? " bad" : !pic && g.of.every((i) => l[i].kind === "offline") ? " hole" : ""}${ring && top === chosen ? " sel" : ""}" style="left:${g.x.toFixed(1)}px">${pic ? `<img src="${esc(pic.url)}" data-pic="${esc(pic.id)}" alt="">` : ""}${n > 1 ? `<i>${n}</i>` : ""}</div>`;
    }
    this._set(root.querySelector(".marks"), m);
    const knob = root.querySelector(".knob");
    knob.style.left = X(T); knob.className = `knob${live ? (tr.out ? (open.length ? " late" : "") : " gone") : " away"}`;
    this._set(root.querySelector(".hours"), ends(tr, w.tz, o).map((t) => `<span class="${t.at === 0 ? "first" : t.at === 1 ? "last" : ""}" style="${t.at === 1 ? "right:0" : `left:${(t.at * 100).toFixed(1)}%`}">${esc(t.text)}</span>`).join(""));
    const e = l[chosen];
    line.setAttribute("aria-valuetext", !live ? clock(T, w.tz, o) : e ? label(e, false, w.tz, { ...o, now }).join(", ") : `Now, ${clock(now, w.tz, o)}`);
  }

  /** "All is well." unfolded: what was looked at, and what it showed. */
  _checked(said) {
    let h = `<ul class="list">`;
    if (said.people) h += `<li><em>✓</em><b>Home</b><span>${esc(said.people)}</span></li>`;
    for (const r of said.checked) {
      const t = tied(esc(r.text));
      h += `<li class="${r.ok ? "" : "no"}"><em>${r.blind ? "?" : r.ok ? "✓" : "!"}</em><b>${esc(r.name)}</b><span>${r.key ? `<button class="u" data-act="word" data-k="${esc(r.key)}">${t}</button>` : t}</span></li>`;
      for (const a of r.more || []) h += `<li class="usual"><em>·</em><span><button class="u" data-act="word" data-k="${esc(a.key)}">${esc(cap(a.text))}</button></span></li>`;
    }
    if (said.later) h += `<li><em>·</em><b>For later</b><span>${tied(esc(said.later))}</span></li>`;
    if (said.usual) h += `<li class="usual"><em>≈</em><span>${esc(said.usual)}</span></li>`;
    if (!this._past) h += `<li class="usual"><em>?</em><span>The home’s history could not be read, so nothing is compared with other days.</span></li>`;
    return `${h}</ul>`;
  }
  /** Every loose end, one row each. */
  _list(said) {
    return `<ul class="list">${said.loose.map((l) => `<li class="pick"><button class="row${this._view.sel === l.key ? " sel" : ""}" data-act="word" data-k="${esc(l.key)}"><b>${esc(bare(l.name))}</b><span>${tied(esc(l.reason))}</span></button></li>`).join("")}</ul>`;
  }

  /** Replace a part of the page only when it changed, and keep the keyboard's place. */
  _set(el, html) {
    if (el._html === html) return;
    const active = this.shadowRoot.activeElement, key = active && el.contains(active) ? [active.dataset.act, active.dataset.k] : null;
    el._html = html; el.innerHTML = html;
    if (key) for (const b of el.querySelectorAll("[data-act]")) if (b.dataset.act === key[0] && b.dataset.k === key[1]) { b.focus(); break; }
  }

  // ---- acting -----------------------------------------------------------------------------------------------------
  _click(e) {
    const b = e.composedPath().find((n) => n.dataset && n.dataset.act);
    if (!b || !this._world) return;
    const act = b.dataset.act, k = b.dataset.k || "", v = this._view, hass = this._hass, w = this._world, now = Date.now() / 1000, said = this._said;
    if (this._scrub !== null && !["now", "do", "seen"].includes(act)) return; // the past and the future have only their own button
    if (act === "now") { this._letGo(0); return; }
    // What acts or hides a thing waits for the screen to settle.
    if (!this._settled(performance.now()) && !["word", "proof", "open", "less", "more"].includes(act)) return;
    if (act === "seen") { this._shut = this._trip?.from || 0; try { localStorage.setItem(SEEN, String(this._shut)); } catch (_) { /* for this screen only */ } }
    else if (act === "event") { const e = this._events[this._chosen()]; if (e) this._go(e.path); return; }
    else if (act === "proof") { v.open = v.open ? null : "checked"; v.sel = null; this._backSoon(); }
    else if (act === "word") {
      if (k.startsWith("group:") && said?.loose.some((l) => `group:${l.group}` === k || k === "group:more")) { v.open = v.open === "list" ? null : "list"; v.sel = null; } // more than one can be put right: pick
      else { v.sel = v.sel === k ? null : k; if (v.open === "list" && !v.sel) v.open = null; }
      v.note = ""; v.more = null; v.armed = null;
      this._backSoon();
    }
    else if (act === "open") return this._open(k);
    else if (act === "package") return this._open("package");
    else if (act === "do") return this._press(+k);
    else if (act === "less" || act === "more") return this._step(act === "more" ? 1 : -1);
    else if (act === "always") return this._teachIt(this._store.normal(hass, k, band(hourOf(now, w.tz)), now), `Always fine ${{ n: "at night", d: "by day", e: "in the evening" }[band(hourOf(now, w.tz))]}, while someone is home.`);
    else if (act === "silence" || act === "handled") {
      const keys = (said?.alarm || []).map((a) => a.key);
      if (!keys.length) return;
      return this._teachIt(this._store.write(hass, (r) => { for (const key of keys) r.hush[code(key)] = { at: Math.floor(now), until: act === "silence" ? Math.round(now + 600) : 0 }; }, now), "");
    }
    else if (act === "offer-skip") return this._teachIt(this._store.skip(hass, k, today(now, w.tz), now), "");
    this._refresh();
  }
  /** A wall tablet comes back to the home by itself. */
  _backSoon() { const v = this._view; clearTimeout(this._selT); this._selT = setTimeout(() => { v.sel = null; v.open = null; this._refresh(); }, 60000); }
  /** Told to the card: once it is kept, `said` is shown (with a further answer, if there is one). Not kept: that is said, and nothing changes. */
  _teachIt(p, said, more = null) {
    const v = this._view, sel = v.sel, done = () => { this._teachStamp = null; this._refresh(); };
    v.sel = null;
    return Promise.resolve(p).then(() => { done(); if (said) this._note(said, more); }, () => { v.sel = sel; done(); this._note("That could not be saved."); });
  }
  _fire(type, detail) { this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail })); }
  _open(k) {
    const path = k === "package" ? this._world.opts.package?.path : null;
    if (k === "package") return this._go(path);
    if (isEntity(k) && this._hass.states[k]) this._fire("hass-more-info", { entityId: k });
  }
  _go(path) { if (ours(path)) { history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true, detail: { replace: false } })); } }
  _note(text, more = null) { const v = this._view; v.note = text; v.more = more; clearTimeout(this._noteT); this._noteT = setTimeout(() => { v.note = ""; v.more = null; this._refresh(); }, 8000); this._refresh(); }
  /** One call of a fix, as a service of Home Assistant. */
  _call(c) {
    const hass = this._hass, u = this._world.byKey.get(c.key), e = c.entity;
    if (c.how === "lock") return hass.callService("lock", "lock", { entity_id: e });
    if (c.how === "shut") return e.startsWith("valve.") ? hass.callService("valve", "close_valve", { entity_id: e }) : hass.callService("homeassistant", "turn_off", { entity_id: e });
    if (c.how === "close") return e.startsWith("valve.") ? hass.callService("valve", "close_valve", { entity_id: e }) : hass.callService("cover", "close_cover", { entity_id: e });
    if (c.how === "off" && u && (u.kind === "lights" || u.kind === "light")) {
      const on = u.ents.filter((x) => isOn(x, hass.states[x]?.state));
      return on.length ? hass.callService("light", "turn_off", { entity_id: on }) : Promise.resolve();
    }
    if (c.how === "off") return hass.callService("media_player", "turn_off", { entity_id: e });
    if (c.how === "pause" && e.startsWith("vacuum.")) return hass.callService("vacuum", "pause", { entity_id: e });
    if (c.how === "pause") return hass.callService("media_player", "media_pause", { entity_id: e });
    if (c.how === "play") return hass.callService("media_player", "media_play", { entity_id: e });
    if (c.how === "stop") return hass.callService("media_player", "media_stop", { entity_id: e });
    if (c.how === "dock") return hass.callService("vacuum", "return_to_base", { entity_id: e });
    return Promise.reject(new Error("unknown"));
  }
  async _run(calls) {
    const v = this._view, failed = [];
    v.busy = true; v.armed = null; this._refresh();
    let code = null; // a lock that wants its code: Home Assistant's own dialog asks for it
    for (const c of calls) { try { await this._call(c); } catch (_) { failed.push(c.name); if (c.how === "lock" && this._hass.states[c.entity]?.attributes?.code_format) code = c.entity; } }
    v.busy = false;
    if (code) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: code } }));
    const sent = calls.filter((c) => !failed.includes(c.name));
    if (code && failed.length === 1) return this._note(`${bare(failed[0])} asks for its code.`);
    if (failed.length) return this._note(`${outcome(calls.filter((c) => failed.includes(c.name)), false)}.`);
    // Sent is not done: the home's own states say whether it worked.
    v.wait = { calls: sent, until: performance.now() + patience(sent) * 1000 };
    clearTimeout(this._waitT); this._waitT = setTimeout(() => this._checkWait(), patience(sent) * 1000 + 50);
    if (!this._checkWait()) this._note("Sent to the house.");
  }
  /** Did what was sent happen: said once, with the time, or that it did not. */
  _checkWait() {
    const v = this._view, x = v.wait;
    if (!x || !this._world) return false;
    const left = x.calls.filter((c) => !did(c, this._world, this._hass.states));
    if (left.length && performance.now() < x.until) return false;
    v.wait = null; clearTimeout(this._waitT);
    this._note(left.length ? `${outcome(left, false)}.` : `${outcome(x.calls, true)}, ${clock(Date.now() / 1000, this._world.tz, { h12: this._world.opts.h24 !== true, ampm: false })}.`);
    return true;
  }
  /** Has the screen held still long enough for a tap to mean what it now shows. */
  _settled(t) { return t - this._goAt >= SETTLE; }
  _id(k) { return JSON.stringify([k.label, k.calls || k.move || k.act]); }
  /** One of the buttons. What locks, closes or starts something asks once more, and only for exactly what it showed. */
  _press(i) {
    const v = this._view, k = this._keys[i], t = performance.now(), now = Date.now() / 1000, hass = this._hass, w = this._world;
    if (!k || v.busy || hass.connected === false) return;
    if (k.act === "package") return this._open("package");
    if (k.act === "flag") return this._teachIt(this._store.flag(hass, v.sel, now), "");
    if (k.act === "fine") {
      const night = isNight(now, w.tz), h = hourOf(now, w.tz), day = midnight(now, w.tz), key = v.sel;
      const until = night ? wall(h < 6 ? day : nextDay(day, w.tz), 6 * 3600, w.tz) : wall(day, 17 * 3600, w.tz);
      return this._teachIt(this._store.hush(hass, key, now, until), night ? "Left until morning." : "Left until this evening.", k.always ? ["always", k.always, key] : null);
    }
    if (k.ask) {
      const id = this._id(k);
      if (v.armed !== id) { v.armed = id; v.note = ""; v.more = null; this._armedAt = t; clearTimeout(this._armT); this._armT = setTimeout(() => { v.armed = null; this._refresh(); }, 6000); if (this._scrub !== null) this._letGo(8000); return this._refresh(); }
      if (t - this._armedAt < CONFIRM) return;
    }
    return k.move ? this._move(k.move) : this._run(k.calls);
  }

  // The thermostat: each tap moves the number, and what it stands at a moment after the last tap is sent.
  _temp(step) { const t = this._view.temp; return t && t.entity === step.entity ? t.value : step.value; }
  _step(by) {
    const v = this._view, one = v.sel ? touch(this._world, this._said, v.sel, Date.now() / 1000, this._hass) : null, s = one?.step;
    if (!s || this._hass.connected === false) return;
    const value = Math.round(Math.min(s.max, Math.max(s.min, this._temp(s) + by * s.step)) * 100) / 100;
    clearTimeout(v.temp?.timer);
    v.temp = { entity: s.entity, value, timer: setTimeout(() => this._sendTemp(), 900) };
    this._refresh();
  }
  _sendTemp() {
    const v = this._view, t = v.temp;
    if (!t || t.sent) return;
    clearTimeout(t.timer); t.sent = true;
    const clear = () => { if (v.temp === t) { v.temp = null; this._refresh(); } };
    if (this._hass.states[t.entity]?.attributes?.temperature === t.value) return clear();
    this._hass.callService("climate", "set_temperature", { entity_id: t.entity, temperature: t.value }).then(() => { setTimeout(clear, 4000); }, () => { clear(); this._note("That did not reach the thermostat."); });
  }
  /** A move of the household, started from the card: only from the opened offer, never from the first tap. */
  async _move(entity) {
    const v = this._view, m = (this._moves || []).find((x) => x.entity === entity);
    if (!m || v.busy || this._hass.connected === false || !this._hass.states[entity]) return;
    const d = entity.split(".")[0], press = d === "button" || d === "input_button";
    v.busy = true; v.armed = null; this._refresh();
    try {
      await (d === "script" || d === "scene" ? this._hass.callService(d, "turn_on", { entity_id: entity }) : press ? this._hass.callService(d, "press", { entity_id: entity }) : this._hass.callService("homeassistant", "turn_on", { entity_id: entity }));
      m.runs.push(Date.now() / 1000); v.busy = false; this._scrub = null; clearTimeout(this._back); this._note(`${cap(m.name)}: started.`);
    } catch (_) { v.busy = false; this._note(`${cap(m.name)} did not start.`); }
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, SimpleStatusCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG)) window.customCards.push({ type: TAG, name: "Simple Status", description: "The state of the home as one sentence, one button and one line for the day.", preview: false, documentationURL: "https://github.com/papptronix/ha-simple-status" });
console.info(`%c SIMPLE STATUS %c ${VERSION} `, "background:#1D1B18;color:#F2C14E;font-weight:700", "background:#F2C14E;color:#1D1B18");
