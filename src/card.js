// Simple Status: the state of a home as one sentence, one button and one line for the day.
// A word in the sentence can be touched: the button then becomes that thing's own control. The line draws who was home
// and what was left too long, and names what comes next.
// The card reads what Home Assistant hands every card, and the recorder's last ten days; all it says is built in
// the browser from those (engine: world, usual, facts, say, next).
import { clock, clockWord, hourOf, hoursOn, hourOn, local, midnight, nextDay, since, wall } from "./clock.js";
import { dayStart, fit, homeBand } from "./day.js";
import { didnt, still } from "./didnt.js";
import { outKey, quietNow } from "./quiet.js";
import { mind } from "./finger.js";
import { causes, daysBefore, homeOf, keepUp, learnMoves, load, look, lookBack, noteRuns, present, recordings, shape, watched } from "./data.js";
import { band, upkeep } from "./facts.js";
import { about, next, today } from "./next.js";
import { cap, inPast, say, text, whenAt } from "./say.js";
import { clean, inRooms, LOOKS } from "./options.js";
import { wear } from "./looks.js";
import { report, standing } from "./report.js";
import { code, Store } from "./store.js";
import { STYLES } from "./styles.js";
import { ends, gather, happened, label, moment, movement, outSince, place, slide, spread, switched, switches, told, trip } from "./trip.js";
import { bedStep, did, doing, isNight, outcome, patience, side, stepper, touch, wakes } from "./touch.js";
import { caption, here, marks } from "./visits.js";
import { ALARM, isOn } from "./world.js";

export const VERSION = typeof __VERSION__ === "string" ? __VERSION__ : "dev"; // (the build puts the number in)
const TAG = "simple-status-card";
const esc = (s) => String(s ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const bare = (name) => cap(String(name).replace(/^the /, ""));
const tied = (html) => html.replace(/(\d) h (\d+) min/g, "$1&nbsp;h&nbsp;$2&nbsp;min").replace(/(\d) (h|min|sec|%|AM|PM)(?![a-z])/g, "$1&nbsp;$2"); // "1 h 20 min" does not break
const isEntity = (k) => typeof k === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(k);
const SETTLE = 400, CONFIRM = 550, SNAP = 900; // ms: a tap does not count right after the screen changed, nor a second tap right after the first
const ours = (p) => typeof p === "string" && /^\/(?![\/\\])/.test(p); // a path of this Home Assistant: not "//host" nor "/\host", which browsers read as another site
// Reading the house again. ms: "Not connected" is written only after WARN (opening the app flashes no warning); a
// recorder that has not answered after SLOW is not waited for (the card speaks from the present meanwhile); newcomers
// and a start get SOON to finish. s: asleep or off the page for longer than HIDDEN, the house is read before anything
// new is said; a reading that failed is asked again after RETRY (the last of them over and over).
const WARN = 3000, SLOW = 8000, SOON = 10000, HIDDEN = 300, RETRY = [30, 120, 600];
const starting = (h) => h?.config?.state === "NOT_RUNNING" || h?.config?.state === "STARTING"; // Home Assistant has not finished starting

const PULL = 16, LEAST = 8; // px: from how far now draws in a finger that comes back to it (see _isNow)
const LOUD = 150; // ms: after now was felt nothing else is, so that it stands out of the ticks of a fast finger
const PIC = 34, FACE = 28, DOT = 9, CLEAR = 11.5, NEAR = 10; // px: a picture on the line of a time out, one on the day's line, a dot, how far from now the edge of a dot stays (the knob, its ring and a hair), and how near a stretch of amber a finger finds it
// A finger that rests on the line stretches it (see _expand). ms, px: how long it has to rest, within how much, and how
// long the line takes. The line shows this share of itself then, but never less than MIN or more than MAX seconds; the
// stretch is left again within ENDS px of an end that is not the line's own. It is stretched only where there is
// something to tell apart, at most a THUMB from the finger (px; see _crowd): things nearer than APART (the pictures of a
// time out) or CLOSE (the dots of a day), or several. On a dot that holds several things SOONER is enough.
const TURN = 550; // ms: a finger at the end of the day's line for this long turns to the day beside it
const HOVER = 500, SOONER = 300, STILL = 5, GROW = 300, SHARE = 1 / 6, MIN = 1200, MAX = 24 * 3600, ENDS = 8, CLOSE = 16, THUMB = 24;
// How things stand on a stretched line, px: a picture and a hair apart, a stretch of amber at least this wide; all of it
// on this share of the line at most; and what the finger rests on stays under it as long as the things on one side of it
// need not stand nearer than this share of that.
const APART = PIC + 4, BESIDE = 24, WIDE = 14, FILL = 0.85, TIGHT = 0.6;
const toScale = () => ({ on: false, at: -1e9, k: 0, a: 0, b: 0, last: false, x: 0, pin: null, sync: false, from: null, moved: 0 }); // the whole line, and not moving (from: the stretch it comes from, as it was drawn, and since when it has been moving)
const ease = (u) => 0.5 - Math.cos(Math.PI * u) / 2, eased = (y) => Math.acos(1 - 2 * y) / Math.PI; // how far it has got after a share of GROW, and back
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const STAY = 800, SLIP = 12, KEEP = 1.75, FLICK = 60; // ms, px: a thing the finger passes on the line is shown at least this long, and then until the finger moves on by this much and is further from it than KEEP times its reach; a finger lifted within FLICK of a thing it passed keeps it (see _land)
const SIGNED = 86400, GONE = 5 * 60000; // s: how long the signed address of a picture holds (it is asked for anew at half of that); ms: a picture that could not be had is tried again after this
const HOLD = 60000, LISTED = 600; // ms: what was found on the line stays this long after the finger has left it, and then it is now again; s: a Best Nest home's recordings are listed again
const LOOKED = "simple-status-looked", AWHILE = 120, GLANCE = 2000; // when this device last had the card on its screen; s: back within this is the same look; ms: on the screen for less than this was no look
const SEEN = "simple-status-seen"; // the last "while you were out" that was closed, on this device
const BOXED = "simple-status-boxed"; // up to which package its picture was put away, on this device
const CLEARED = "simple-status-cleared"; // until when what happened while out was seen and put away ("Clear"), on this device
const CAP = "--ha-view-sections-column-max-width", PAPER = "--lovelace-background"; // what Home Assistant's pages go by: how wide a section may be, and the page's own colour
const LOOK = { "one-line": "One line: a sentence, one line under it, and nothing else", pages: "Pages: swipe from one thing that happened to the next", "one-thing": "One thing: large words, a picture or a button, in the middle", margin: "Margin: the day runs down the right edge" };
const LABEL = { look: "Look", theme: "Light or dark", height: "Height", wide: "This card has a page of its own", exclude: "Leave these out", may_be_offline: "Labels of things that may be offline", water_valve: "Main water valve", low_battery: "Mention a battery at or under", learn_moves: "Suggest what you start or switch on by hand about now", hush: "Helper for “Snooze”", normal: "Helper for “Always snooze”" };
const HELP = { height: "A CSS length, such as 600px", wide: "It then has the whole width, where Home Assistant keeps a section to 500 pixels, and no frame: the page is its paper", exclude: "Entity ids. * stands for anything: camera.*_snapshot", water_valve: "Offered as “Shut off the water” when a leak sensor is wet", hush: "Two text helpers, 255 characters long, and both are needed. Without them each device remembers for itself" };

/** How large a sentence is set: by its words, not by when it was so (one that changes its size under the finger looks like news). */
const cut = (words, tone) => (tone !== "note" && words.length <= 24 ? "big" : words.length > 96 ? "long" : "");

/** A moment of a line as a round time, no finer than a pixel of it is (per: seconds): "Fri 3:00 PM", not "Fri 2:47 PM". */
const roundTo = (T, per, start, end, tz) => { const step = [60, 300, 600, 900, 1800, 3600].find((v) => v >= per * 0.8) || 7200, day = midnight(T, tz); return Math.min(end, Math.max(start, day + Math.round((T - day) / step) * step)); };
/** What had happened on a time out by then, as far as it had got: the line of then tells no more than that. */
const until = (events, T) => events.filter((e) => e.t <= T + 1).map((e) => (e.end > T && e.kind !== "offline" ? { ...e, end: null, over: false } : e));

/**
 * The page (at) becomes what is written (to), and what is the same stays: the same picture is not loaded again, a tap
 * whose word is written anew under the finger is not lost, and what moves goes on moving. A control that does
 * something else now, and another picture, are new things. A picture that is there keeps its address (one that is
 * signed anew every hour is the same picture).
 */
const same = (a, b) => a.nodeName === b.nodeName && (a.nodeType !== 1 || (a.dataset.act === b.dataset.act && a.dataset.k === b.dataset.k && (a.dataset.act !== "do" || a.textContent === b.textContent) && (a.localName !== "img" || a.getAttribute("src") === b.getAttribute("src") || (!!a.dataset.pic && a.dataset.pic === b.dataset.pic && a.naturalWidth > 0))));
function patch(at, to) {
  const left = [...at.childNodes], now = [...to.childNodes].map((b) => {
    const i = left.findIndex((a) => same(a, b));
    if (i < 0) return b;
    const [a] = left.splice(i, 1);
    if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; }
    else if (a.localName !== "img") {
      for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
      for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
      patch(a, b);
    }
    return a;
  });
  for (const a of left) a.remove();
  now.forEach((n, i) => { if (at.childNodes[i] !== n) at.insertBefore(n, at.childNodes[i] || null); });
}
let mold; // where what is written is read before it goes on the page

class SimpleStatusCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    // open: "checked" | "list" | null. sel: the word touched. armed: the button that was asked about.
    // waits: what a button sent that the home has not shown as done yet. temp: the thermostat's number on its way.
    this._view = { open: null, sel: null, armed: null, note: "", more: null, temp: null, waits: [] };
    this._keys = []; this._scrub = null; this._pick = null; this._pics = new Map(); this._ready = new Map(); this._trip = null; this._events = []; this._sig = null; this._goAt = 0; this._armedAt = 0;
    // marks: what the day line holds behind now (who came by, what each time out told); held: the one under the finger.
    this._drag = null; this._x = 0; this._zoom = toScale(); this._map = null; this._aim = null; this._rest = null; this._knobWas = null; this._swelled = null; // drag: the finger on the line, x: where it is; zoom: the line stretched under it, map: the line as it is drawn, rest: where the finger came to rest (see _expand); knobWas: where the knob was drawn last (see _knob); swelled: what is drawn larger (see _swell)
    this._marks = []; this._dots = []; this._held = null; this._with = null; this._stop = null; this._at = null; this._met = new Set(); this._off = false; this._in = false; this._loud = 0; this._t = 0; this._ago = 0; this._turning = 0; this._due = 0; this._ended = false; this._reeled = null; this._drawn = null; this._listedAt = 0; // (dots: where each mark is drawn, in px)
    // stale: { T, since }: the screen stands at T, when the house was last heard, until it has been read again (since: ms, when that began).
    // epoch: counts what makes a reading that is under way worthless (the connection went and came, the screen slept).
    this._stale = null; this._epoch = 0; this._fails = 0; this._tried = 0;
    this._vis = () => { this._mind?.(); /* (no finger stays on a card that leaves the screen) */ this._look(!document.hidden); if (!document.hidden) this._tick(); };
  }

  static getStubConfig() { return {}; }
  // The options most homes want; the rest (locks, motion, protect, schedule, moves...) are lists, written in YAML.
  static getConfigForm() {
    const names = { text: { multiple: true } }, helper = { entity: { filter: { domain: "input_text" } } };
    return {
      schema: [
        { name: "look", default: LOOKS[0], selector: { select: { mode: "list", options: LOOKS.map((value) => ({ value, label: LOOK[value] })) } } },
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
    this._stale = null; this._owed = false; this._failed = false; this._fails = 0; this._past = false; this._none = false; this._doubt = ""; this._kept = null; this._told = null;
    clearTimeout(this._rl); clearTimeout(this._retry); clearTimeout(this._slowT); clearTimeout(this._staleT);
    // Another look is another page: it is built anew, with its own rules and its own ways for a finger.
    if (this._opts.look !== this._wearing) { const first = this._wearing === undefined; this._wearing = this._opts.look; this._rules = wear(this, this._opts.look); if (!first) { this.shadowRoot.innerHTML = ""; this._tint = undefined; } }
    this._build();
    if (this.isConnected) this._widen();
    if (this._hass) this._start();
  }

  set hass(h) {
    const prev = this._hass;
    this._hass = h;
    if (!this._opts || !h) return;
    if (!this._world) { if (!this._loading && !this._error) this._start(); return; }
    const now = Date.now() / 1000, on = h.connected !== false, was = !prev || prev.connected !== false;
    let changed = !prev;
    this._woke(now); // (asked first: what arrives with a wake does not make the sleep short)
    if (on !== was) {
      changed = true;
      this._freeze(); // not connected: the screen stays as it stood when the house was last heard
      // Connected again: the house is read before anything new is said. At once; a Home Assistant that is still starting gets its ten seconds.
      if (on) { for (const [p, x] of this._pics) if (x.url) x.old = true; else this._pics.delete(p); /* (a picture that failed while the line was going is asked for again) */ this._epoch++; if (starting(h)) this._reloadSoon(true); else this._read(); this._fallSoon(); }
    }
    if (prev && starting(prev) !== starting(h)) { changed = true; if (!starting(h)) this._reloadSoon(true); } // it has finished starting: what its integrations brought is read
    if (h.states !== this._kept) {
      if (on) this._heard = now;
      const n = Object.keys(h.states || {}).length;
      if (n > this._count) this._born(h, prev?.states);
      this._count = n;
      if (!this._stale) { const had = this._world.parcels?.length; if (keepUp(this._world, h, this._kept, this._watch)) changed = true; this._kept = h.states; if (this._world.parcels?.length > had) this._record(); /* (who brought it was recorded a minute ago) */ }
      else if (on && this._danger(h)) this._thaw(); // (a danger does not wait for the reading)
    }
    if (!prev || h.states !== prev.states) {
      if (this._moves && noteRuns(this._moves, h, prev?.states)) changed = true;
      if (this._store.stamp(h) !== this._teachStamp) changed = true;
    }
    if (prev && (h.themes?.darkMode !== prev.themes?.darkMode || h.locale !== prev.locale)) changed = true;
    if (prev && (h.entities !== prev.entities || h.areas !== prev.areas || h.devices !== prev.devices)) this._reloadSoon();
    if (changed) { this._drawn = null; this._refresh(); }
  }
  get hass() { return this._hass; }

  /**
   * With `wide`, the page is this card's own. It has the whole width: Home Assistant keeps a section to 500 px. (What is
   * kept free at the edges of a screen, a clock at the side of a folded phone, a camera, stays free.) And it has no
   * frame: the page takes the card's colour, paper by day, ink by night, red in danger. A page that has a background
   * of its own keeps it, and then the card keeps its frame.
   */
  _widen() {
    this._narrow();
    if (!this._opts?.wide) return;
    for (let n = this; n; n = n.parentNode || n.host) {
      if (n.localName === "hui-sections-view") { n.style.setProperty(CAP, "1200px"); this._capped = n; }
      if (n.localName === "hui-view-container") { const back = n.querySelector("hui-view-background"); if (back && !getComputedStyle(back).getPropertyValue("--view-background").trim()) this._page = n; break; }
    }
    this._paper();
  }
  _narrow() { this._capped?.style.removeProperty(CAP); this._page?.style.removeProperty(PAPER); this._capped = this._page = null; this._paper(); }
  /** The page in the card's colour, as that is now. */
  _paper() {
    const card = this.shadowRoot.querySelector("ha-card"), tint = this._page && card?.className;
    if (!card || tint === this._tint) return;
    this._tint = tint; this.toggleAttribute?.("own", !!this._page);
    this._page?.style.setProperty(PAPER, getComputedStyle(card).getPropertyValue("--bg").trim());
  }
  connectedCallback() {
    this._widen(); this._look(true);
    clearTimeout(this._pageT); this._pageT = setTimeout(() => this._widen(), 1500); // (a page that is only just being made may get its own background a moment after the card)
    clearInterval(this._timer);
    this._timer = setInterval(() => this._tick(), 30000);
    document.addEventListener("visibilitychange", this._vis);
    // A phone unfolds, a tablet turns: the names on the line are placed anew.
    if (typeof ResizeObserver === "function") { this._ro = new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w && w !== this._wide) { this._wide = w; this._refresh(); } }); this._ro.observe(this); }
    this._goAt = performance.now(); this._sig = null; // back on the view: the screen is new under the finger
    if (this._world) {
      this._tick();
      // What its timers would have done while it was off the page: a reading that is owed, a look for newcomers, and no fading for good.
      if (this._owed || this._failed) this._read(); else this._reloadSoon();
      if (this._stale) { this._fallSoon(); clearTimeout(this._staleT); this._staleT = setTimeout(() => this._refresh(), WARN + 20); }
    } else if (this._hass && this._opts && !this._loading) this._start();
  }
  disconnectedCallback() {
    clearTimeout(this._pageT); this._narrow(); this._look(false);
    this._ro?.disconnect(); this._ro = null;
    clearInterval(this._timer); clearTimeout(this._rl); clearTimeout(this._retry); clearTimeout(this._slowT); clearTimeout(this._staleT); clearTimeout(this._back); clearTimeout(this._armT); clearTimeout(this._noteT); clearTimeout(this._selT); clearTimeout(this._waitT); this._sendTemp();
    document.removeEventListener("visibilitychange", this._vis);
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; }
    // What those timers would have put back: on return the card shows now, live, with nothing armed or offered. What
    // was sent goes on in the house, but no button waits for it any more.
    const v = this._view;
    clearTimeout(v.temp?.timer);
    this._ready.clear(); this._scrub = null; this._pick = null; this._held = null; this._stop = null; this._zoom = toScale(); this._rest = null; this._ago = 0; this._turning = 0; clearTimeout(this._turnT); clearTimeout(this._dwell); this._drag = null; v.armed = null; v.sel = null; v.note = ""; v.more = null; v.waits = []; v.temp = null;
  }

  /**
   * What is new since this device was last looked at: `_looked` is when that was. Kept when the card leaves the screen,
   * read when it comes back; back within two minutes is the same look. A screen that is always on has no last look.
   */
  _look(on) {
    let kept = {}; try { kept = JSON.parse(localStorage.getItem(LOOKED) || "{}"); } catch (_) { /* all is new */ }
    const now = Date.now() / 1000;
    if (on) { this._looked = now - (kept.left || 0) > AWHILE ? kept.left || 0 : kept.from || 0; this._onAt = performance.now(); return; }
    if (!this._world || !(performance.now() - this._onAt > GLANCE)) return;
    try { localStorage.setItem(LOOKED, JSON.stringify({ from: this._looked || 0, left: Math.round(now) })); } catch (_) { /* all stays new */ }
  }
  // ---- reading the home -------------------------------------------------------------------------------------------
  _h24(hass) {
    if (this._opts.h24 !== undefined) return this._opts.h24;
    const f = hass.locale?.time_format;
    if (f === "24") return true;
    if (f === "12") return false;
    try { return !new Intl.DateTimeFormat(f === "system" ? undefined : hass.locale?.language, { hour: "numeric" }).resolvedOptions().hour12; } catch (_) { return false; }
  }
  /**
   * Read the home: what it is made of, and its last ten days. One reading at a time. A history that could not be read
   * is asked again (after 30 s, 2 min, then every 10 min), and so is a reading that threw; a recorder that takes its
   * time is not waited for: after a few seconds the card speaks from the present, and swaps when the history arrives.
   */
  async _start() {
    if (this._loading) { this._again = true; return; } // (new options while a reading runs: once more, with them)
    this._loading = true; this._sure = false;
    clearTimeout(this._rl); clearTimeout(this._retry);
    const hass = this._hass, now = Date.now() / 1000, epoch = this._epoch, mine = this._opts;
    let opts = null, read = false;
    this._tried = now;
    if (!this._world) this._refresh(); // ("Reading the house")
    const slow = setTimeout(() => {
      if (!this._world && opts && mine === this._opts) try { const t = Date.now() / 1000; this._take(present(this._hass, opts, t), opts, this._hass, t); } catch (_) { /* the reading itself will say */ }
      this._refresh();
    }, SLOW);
    try {
      const { opts: at, missing } = inRooms(this._opts, hass.areas);
      opts = { ...at, h24: this._h24(hass) };
      const r = await load(hass, opts, now);
      if (mine !== this._opts) { this._again = true; return; } // the options changed meanwhile
      read = r.past || r.none;
      // A reading that failed does not take the place of a home that was read: what is known of its days is kept.
      if (read || !this._world) {
        if (this._world?.causes) r.world.causes = new Map(this._world.causes); // (whose doing a change was is asked once)
        let seen; const early = new Promise((ok) => { seen = ok; }), more = (this._looking = lookBack(hass, r.world, now, seen)); // (what only a trip needs)
        early.then(() => { if (this._looking === more) this._looking = null; }); // (from here on a room that moves is asked about by itself: see _outing)
        // Later, nothing on the screen goes away meanwhile: all of it is waited for. The first time only what may take
        // something away again is (movement in a pet's room is news until that room's earlier days are read); the
        // hours offline follow. A recorder that takes its time is not waited for here either (see slow).
        if (this._world && this._past) await more; else { await early; more.then((found) => { if (found && this._world === r.world) { this._drawn = null; this._refresh(); } }); }
        if (mine !== this._opts) { this._again = true; return; }
        this._take(r, opts, hass, now);
        this._record();
        // A guard that is not there guards for good (it may only be misspelled): said once, where a person setting the card up looks.
        for (const p of opts.protect || []) if (!this._hass.states[p.entity] && !(this._warned ||= new Set()).has(p.entity)) { this._warned.add(p.entity); console.warn(`Simple Status: the protect entity ${p.entity} is not in this home, so nothing is switched in ${(p.areas || []).join(", ") || "its rooms"}.`); }
        for (const a of missing) if (!(this._warned ||= new Set()).has(a)) { this._warned.add(a); console.warn(`Simple Status: there is no area ${JSON.stringify(a)} in this home (protect, motion).`); }
        if ((!this._moves || now - this._movesAt > 6 * 3600) && !this._learning) this._learn(opts, r, now); // a wall tablet learns again with each reload
      }
    } catch (e) {
      if (!this._world) this._error = String(e?.message || e);
    } finally {
      clearTimeout(slow);
      this._loading = false;
      const on = this._hass?.connected !== false;
      if (this._again) { this._again = false; this._start(); }
      // The connection went and came, or the screen slept, while this was read: what it holds is from before. Once more.
      else if (epoch !== this._epoch && on) this._start();
      else {
        this._failed = !read;
        if (read) { this._fails = 0; this._owed = false; }
        else if (on && this.isConnected) this._retry = setTimeout(() => this._read(), RETRY[Math.min(this._fails++, RETRY.length - 1)] * 1000); // (off the page nothing is asked: it is read when the card is back, see connectedCallback)
        if (on) this._thaw(); // read, or not to be had just now: the present is spoken from either way
        this._refresh();
      }
    }
  }
  /** A reading becomes the home the card speaks of. */
  _take(r, opts, hass, now) {
    if (this._world?.recorded?.length && r.world.nest) r.world.recorded = this._world.recorded; // (what the cameras recorded stays on the line until it is listed again)
    this._drawn = null;
    this._world = r.world; this._found = r.found; this._past = r.past; this._none = !!r.none; this._watch = watched(r.found, opts); this._shape = shape(r.found); this._loadedAt = now; this._trail = null; this._error = "";
    keepUp(this._world, this._hass, hass.states, this._watch, !r.past); // what changed while the history was read (with no history: or before, if the screen slept)
    this._kept = this._hass.states; this._count = Object.keys(this._kept || {}).length;
    if (this._hass.connected === false) this._freeze(); else this._heard = Date.now() / 1000;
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
  /**
   * A home with Best Nest Camera: what its cameras recorded today, for the line (see data.recordings). With each
   * reading of the house, and again every ten minutes while the card is on a screen: a visit shows without a reload.
   */
  /** day: when an earlier day of the line begins (see _turnDay), whose recordings are asked for when it is first turned to. */
  _record(day = null) {
    const w = this._world;
    if (!w?.nest || this._hass?.connected === false || (day && w.listed?.has(day))) return;
    if (day) (w.listed ||= new Set()).add(day); else this._listedAt = Date.now() / 1000;
    recordings(this._hass, w, day ? day + 86400 : this._listedAt, day).then((read) => { if (read && this._world === w) { this._drawn = null; this._refresh(); } }, () => { /* the line stays as it was */ });
  }
  /** Read the house again, now. Not without a connection (it is read when that is back), and never two readings at once. */
  _read() {
    if (this._hass?.connected === false) return;
    if (this._loading) return this._reloadSoon(); // (afterwards: a look whether the one under way missed anything)
    this._start();
  }
  /**
   * Read again in a while: once nothing more has come for ten seconds (the registries change in bursts, and after a
   * start integrations bring their things one by one). sure: whatever is found then. Else only if there is something
   * to read that the last reading did not know: a registry handed anew, or a sensor the card does not read, costs nothing.
   */
  _reloadSoon(sure = false) {
    this._sure ||= sure;
    clearTimeout(this._rl);
    this._rl = setTimeout(() => {
      if (this._loading) return this._reloadSoon();
      const s = this._sure; this._sure = false;
      if (s || this._grown()) this._read();
    }, SOON);
  }
  _grown() { try { const h = this._hass; return shape(look(h, { ...inRooms(this._opts, h.areas).opts, h24: this._h24(h) })) !== this._shape; } catch (_) { return true; } }
  /**
   * Home Assistant has a state for something it had none for (after a start, long after the dashboard is served).
   * A danger among the newcomers is read at once; the rest when no more have come for a while.
   */
  _born(h, before = {}) {
    for (const e in h.states) if (!(e in before) && e.startsWith("binary_sensor.") && h.states[e]?.state === "on" && ALARM.has(h.states[e].attributes?.device_class)) return this._read();
    this._reloadSoon();
  }
  /** Do these states show smoke, gas or water, as far as the home is known? */
  _danger(h) { return this._world.units.some((u) => u.kind === "bad" && ALARM.has(u.cls) && u.ents.some((e) => h.states?.[e]?.state === "on")); }
  /**
   * Did this screen sleep, or was it off the page: no timer of its own ran and nothing arrived for minutes? Then what it
   * holds is old. It stays as it stood, and the house is read before anything new is said.
   */
  _woke(now) {
    const last = Math.max(this._beat || 0, this._heard || 0);
    if (!this._world || !last || now - last < HIDDEN) return false;
    this._beat = now; this._epoch++;
    this._freeze();
    if (this._hass.connected !== false) { this._read(); this._fallSoon(); }
    return true;
  }
  /** From here on the screen stands at the moment the house was last heard: no minute is counted, nothing is offered, until it has been read again. */
  _freeze() {
    if (this._stale || !this._world) return;
    this._stale = { T: this._heard ?? null, since: performance.now() };
    this._owed = true;
    clearTimeout(this._staleT); this._staleT = setTimeout(() => this._refresh(), WARN + 20); // ("Not connected", if it still is not)
    this._refresh();
  }
  /**
   * Live again. If the home was read meanwhile, it is that home; if not (the history is slow, or failed), the one it
   * had catches up with what arrived, and what Home Assistant stamps as changed meanwhile is so since then, not since before.
   */
  _thaw() {
    clearTimeout(this._slowT);
    if (!this._stale) return;
    clearTimeout(this._staleT);
    this._stale = null;
    if (this._hass.states !== this._kept) { keepUp(this._world, this._hass, this._kept, this._watch, true); this._kept = this._hass.states; }
    this._heard = Date.now() / 1000;
    this._refresh();
  }
  /** Connected, and the reading is on its way: if that takes long the card speaks from the present meanwhile. It is never left faded. */
  _fallSoon() { clearTimeout(this._slowT); this._slowT = setTimeout(() => { if (this._hass?.connected !== false) this._thaw(); }, SLOW); }
  /** The moment the screen stands at: now, or when the house was last heard. */
  _clock() { const st = this._stale, real = Date.now() / 1000; return st ? Math.max(Math.min(real, st.T ?? 0), this._world?.now ?? 0) : real; }
  /** Not connected, and for long enough to say so. */
  _dead() { const st = this._stale; return !!st && this._hass?.connected === false && performance.now() - st.since >= WARN; }
  _tick() {
    if (!this._world || !this.isConnected) return;
    const now = Date.now() / 1000, ran = now - this._beat < 90;
    // In a quiet home nothing may arrive for minutes: a timer that keeps running, with a connection, is a sign of life too.
    if (!this._woke(now) && ran && !this._stale && this._hass.connected !== false) this._heard = now;
    this._beat = now;
    if (document.hidden) return;
    if (this._mind?.(HOLD)) this._toNow(); // (a finger nobody has heard of for that long is not there any more)
    if (this._due && now >= this._due && this._drag === null) this._toNow(); // (the timers of a phone in a pocket stand still: who takes it out again sees now)
    if (now - Math.max(this._loadedAt, this._tried) > 6 * 3600) this._read(); // the old days fall out, the new ones come in
    else if (now - this._listedAt >= LISTED && !this._stale && !this._loading) this._record();
    this._refresh();
  }
  /** Draw with the next frame. finger: only the finger moved, or the line under it; what happened in the house is as it was. */
  _refresh(finger = false) {
    this._whole ||= !finger;
    if (this._raf || !this.isConnected) return;
    this._raf = requestAnimationFrame(() => { const only = !this._whole; this._raf = 0; this._whole = false; try { this._render(only); } catch (e) { console.error("Simple Status", e); } });
  }

  // ---- the page ---------------------------------------------------------------------------------------------------
  _build() {
    const root = this.shadowRoot;
    if (!root.querySelector("ha-card")) {
      root.innerHTML = `<style>${STYLES}${this._rules || ""}</style><ha-card><div class="screen"><div class="wide"><div class="top"></div><div class="grow"></div><div class="slot"></div></div>
        <div class="line" role="slider" tabindex="0" aria-label="The day. Drag back to see what happened, forward to see what comes next."><div class="marks"></div><div class="knob"></div><div class="hours"></div></div><div class="aloud" aria-live="polite"></div></div></ha-card>`;
      if (!this._wired) root.addEventListener("click", (e) => this._click(e));
      if (!this._wired) this._mind = mind(root);
      if (!this._wired) root.addEventListener("error", (e) => { const p = e.target?.dataset?.pic; if (p) { this._pics.set(p, { url: "", at: Date.now() }); this._refresh(); } }, true); // a picture that is gone: the next one, or none
      this._wired = true;
      const line = root.querySelector(".line");
      line.addEventListener("pointerdown", (e) => { if (!this._world || (e.button !== undefined && e.button > 0) || (this._drag !== null && e.isPrimary === false)) return; /* (a thumb that comes to lie on the edge does not take the line from the finger that has it) */ try { line.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } this._drag = e.pointerId; this._stop = null; this._at = null; this._met = new Set(); this._rest = null; this._hold(); this._scrubTo(e.clientX, e.timeStamp); this._fetch(); });
      line.addEventListener("pointermove", (e) => { if (this._drag === e.pointerId) this._scrubTo(e.clientX, e.timeStamp); });
      const end = (e) => { if (this._drag === e.pointerId) this._lift(); };
      line.addEventListener("pointerup", end); line.addEventListener("pointercancel", end); line.addEventListener("lostpointercapture", end);
      line.addEventListener("contextmenu", (e) => { if (this._drag !== null) e.preventDefault(); }); // (a finger that rests asks for no menu)
      line.addEventListener("touchmove", (e) => { if (this._drag !== null && e.cancelable) e.preventDefault(); }, { passive: false }); // (nor for the page to scroll: a finger that has the line has only the line, however far it strays up or down)
      line.addEventListener("keydown", (e) => {
        if (!this._world) return;
        const now = this._clock(), { start, end } = this._range(now), at = this._scrub ?? Math.round((now - start) / 300) * 300 + start;
        if (this._trip && e.key === "End") { e.preventDefault(); this._toNow(); return; } // (the end of a trip is now: it goes on, or they are home again)
        if (this._events.length && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { // on a trip: from one thing that happened to the next (from a moment that is shown: to the one beside it), and past the last to now
          const l = this._events, left = e.key === "ArrowLeft", T = this._scrub, i = this._chosen(), after = T === null ? -1 : l.findIndex((x) => x.t > T);
          const j = T !== null ? (left ? (after < 0 ? l.length : after) - 1 : after < 0 ? l.length : after) : i < 0 ? l.length - 1 : i + (left ? -1 : 1);
          e.preventDefault(); if (j >= l.length && (T !== null || this._pick !== null)) this._toNow(); else this._choose(l[Math.min(l.length - 1, Math.max(0, j))].key); return;
        }
        const to = e.key === "ArrowLeft" ? at - 900 : e.key === "ArrowRight" ? at + 900 : e.key === "Home" ? start : e.key === "End" ? end : null;
        if (e.key === "Escape") { this._letGo(0); return; }
        if (to === null) return;
        e.preventDefault();
        if (to < start - 1 && this._canTurn(1)) { this._ago++; this._zoom = toScale(); this._drawn = null; this._record(this._dayStart(now)); this._scrub = to; this._held = null; this._with = null; this._letGo(); this._refresh(); return; } // (over the end of the day: the one before it)
        if (this._ago && to > end) { this._ago--; this._zoom = toScale(); this._drawn = null; this._scrub = to; this._held = null; this._with = null; this._letGo(); this._refresh(); return; }
        // A step stops at a mark on its way: who came by is reached by the keys too.
        const T = Math.min(end, Math.max(start, to)), stop = e.key.startsWith("Arrow") ? this._marks.filter((m) => (m.on - at) * (T - at) > 0 && Math.abs(m.on - at) <= Math.abs(T - at)).sort((a, b) => Math.abs(a.on - at) - Math.abs(b.on - at))[0] : null;
        if (!stop && Math.abs(T - now) < 300) { this._toNow(); return; } // (as under a finger: that near to now it is now)
        this._scrub = stop ? stop.on : T; this._held = this._aim = stop ? stop.key : null; this._with = null; this._letGo(); this._refresh();
      });
    }
    const card = root.querySelector("ha-card");
    if (this._opts.height) card.style.setProperty("--simple-status-height", this._opts.height); else card.style.removeProperty("--simple-status-height");
  }
  /** Where the line of the day begins (6 AM, for 24 hours). `_ago`: how many days back it was turned (see _turnDay). */
  _dayStart(now, ago = this._ago) { let t = dayStart(now, this._world.tz); for (let i = 0; i < ago; i++) t = dayStart(t - 43200, this._world.tz); return t; }
  /** What the line covers: the day, or the trip while nobody is home (and for a while after). */
  _range(now) { const tr = this._trip; if (tr) return { start: tr.from, end: tr.out ? Math.max(now, tr.to) : tr.to }; const start = this._dayStart(now); return { start, end: this._ago ? this._dayStart(now, this._ago - 1) : this._ended ? now : Math.max(start + 86400, now) }; } // (max: the day the clocks go back has an hour more)
  /**
   * While something that has happened is on the screen the line of the day ends at now, as the line of a time out does: all
   * the way to the right is the way back, and nothing of what is still to come is in it (`_ended`). A finger that sets out
   * from now has the whole day, with what comes next. Under a finger it stays as it is: a line never moves there.
   */
  _close(now) {
    if (this._drag !== null) return;
    this._ended = !this._trip && this._scrub !== null && this._scrub < now;
    if (this._scrub === null && this._pick === null) this._shrink(); // (now is shown on the whole line)
  }
  /**
   * Where the line is drawn to (v: where it should be; start: of which day), px or s: when it comes to end at now, or
   * goes on again, it gets there in one short move, once a stretched line stands whole again. At once where nobody would
   * see it go (_reels; or the line is stretched: what of it is on the stretch moves there, see _stretch), and under a finger.
   */
  _reel(v, start) {
    const t = performance.now(), was = this._reeled, same = was && was.start === start && this._drag === null && !calm();
    if (!same || (was.ended !== this._ended && !this._reels())) { this._reeled = { ended: this._ended, start, from: v, at: -Infinity, v }; return v; }
    if (was.ended !== this._ended) { const z = this._zoom; if (z.on ? z.k < 1 : z.k > 0) return was.v; was.ended = this._ended; was.from = was.v; was.at = z.on ? -Infinity : t; }
    const u = Math.min(1, (t - was.at) / GROW); was.v = u < 1 ? was.from + (v - was.from) * ease(u) : v;
    if (u < 1) this._refresh(true);
    return was.v;
  }
  _reels() { return true; }
  /**
   * At home the line is a day. A finger that stays at its left end turns it back to the day before, and to the one
   * before that for as long as it stays; at the right end it comes forward again. As far as the home's history goes.
   */
  _canTurn(by) { return !this._trip && (by < 0 ? this._ago > 0 : this._dayStart(this._clock()) - 3600 > (this._world?.start ?? Infinity)); }
  _turnAt(px, width) {
    const z = this._zoom, by = this._trip || this._drag === null || z.on ? 0 : px <= ENDS ? 1 : px >= width - ENDS && this._ago ? -1 : 0;
    if (by === (this._turning || 0)) return; // (it stays there, or it is elsewhere on the line as before)
    this._turning = by; clearTimeout(this._turnT);
    if (by) this._turnT = setTimeout(() => this._turnDay(by), TURN);
  }
  _turnDay(by) {
    if (this._drag === null || !this._turning || !this._canTurn(by)) return;
    this._ago += by; this._ended = true; this._stop = null; this._at = null; this._met = new Set(); this._rest = null; this._held = null; this._drawn = null; clearTimeout(this._dwell);
    this._record(this._dayStart(this._clock()));
    if (!calm()) for (const el of [".marks", ".hours"].map((q) => this.shadowRoot.querySelector(q))) el?.animate?.([{ translate: `${-by * 60}px`, opacity: 0 }, { translate: "0px", opacity: 1 }], { duration: 240, easing: "cubic-bezier(.2,.7,.3,1)" });
    this._turnT = setTimeout(() => this._turnDay(by), TURN + 250);
    this._scrubTo(this._x, performance.now());
  }
  /** The event the picture shows: the one touched, else someone who is inside now (what the sentence is about), else the newest that has a picture, else the newest. */
  _chosen() { const l = this._events, i = this._pick === null ? -1 : l.findIndex((e) => e.key === this._pick), g = l.findIndex((e) => e.going); if (i >= 0 || g >= 0) return i >= 0 ? i : g; for (let j = l.length - 1; j >= 0; j--) if (!l[j].cleared && this._picOf(l[j])) return j; for (let j = l.length - 1; j >= 0; j--) if (!l[j].cleared) return j; return -1; } // (what was put away is chosen only by hand)
  /** dot: the keys of all that stands behind the dot it was found in, when that is more than this one thing (see here). */
  _choose(key, dot = null) {
    const v = this._view;
    this._pick = key; this._with = dot; this._scrub = null; v.sel = null; v.open = null; v.note = ""; v.more = null;
    if (this._drag === null) { this._aim = key; this._letGo(); } // (under a finger it stays)
    this._refresh(this._drag !== null);
  }
  _scrubTo(x, t) {
    const r = this.shadowRoot.querySelector(".line").getBoundingClientRect(), now = this._clock(), { start, end } = this._range(now), g = this._reeled;
    if (!r.width) return;
    if (typeof t !== "number") t = performance.now();
    if (g && !this._trip && (g.ended !== this._ended || performance.now() - g.at < GROW)) { this._reeled = null; this._render(true); } // (touched while it is still on its way: it is there, and what the finger is on is found)
    clearTimeout(this._back); this._aim = null;
    // Where the finger is on the line as it is drawn: stretched under a finger that rested (see _expand), else to scale.
    const z = this._zoom; if (this._at === null && z.on && (z.k < 1 || z.from)) { z.at = -Infinity; z.from = null; this._render(true); } // (it was still moving by itself)
    const px = x - r.left; this._x = x;
    this._turnAt(px, r.width);
    if (z.on && ((z.a > start && px <= ENDS && px < z.x - SLIP) || (!z.last && px >= r.width - ENDS && px > z.x + SLIP))) this._shrink(true);
    this._t = t; const moved = this._drag !== null && !z.on && (this._rest === null || Math.abs(x - this._rest) > STILL), wait = (ms) => { clearTimeout(this._dwell); this._dwell = setTimeout(() => this._expand(), ms); };
    if (moved) { this._rest = x; wait(HOVER); }
    // While the line still moves under a finger that rests, what the finger holds stays.
    if ((z.on ? z.k < 1 : z.k > 0) && this._at !== null && Math.abs(px - this._at) < STILL) return;
    const M = this._mapOf(start, end, r.width), X = (T) => place(M.ts, M.xs, T), there = moment(M.ts, M.xs, Math.min(r.width, Math.max(0, px))), shown = z.on ? z.b - z.a : end - start; // (shown: how much of it the line holds, s)
    if (this._trip) {
      this._homed = false; const reach = this._reaches();
      // The line's right end is now: nobody is home yet, or they are home again. (It was the minute before they came home: "nobody's home", read by who sat at home.)
      // Something that happened, near the finger: its picture. Not from a stretch of amber it did not happen in: what
      // was left too long is read where the line shows it (on a long time out that is a few pixels, beside a picture
      // of 34). Between them: what the home was like then.
      const last = (!z.on || z.last) && r.width - px < r.width * 0.03, edge = last || end - there < Math.max(60, shown * 0.03);
      const late = this._late(now), on = late.find(([a, b]) => there >= a && there <= b), when = (k) => this._events.find((e) => e.key === k)?.t;
      const spots = (this._spots || []).filter((s) => !(on && !(when(s.key) >= on[0] && when(s.key) <= on[1])));
      const at = last ? undefined : spots.filter((s) => Math.abs(s.x - px) <= reach.get(s.key)).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
      // Amber a little beside the finger draws it in, and it is read where it was said (first to last: see _late).
      const hit = at || (last && !on) ? null : on || late.filter(([a, b]) => px >= X(a) - NEAR && px <= X(b) + NEAR).sort((p, q) => Math.abs(X((p[2] + p[3]) / 2) - px) - Math.abs(X((q[2] + q[3]) / 2) - px))[0];
      // All of it is held a moment, so nothing is gone the instant the finger is past it (see _catch).
      const all = [...spots.map((s) => ({ id: s.key, a: s.x, b: s.x, r: reach.get(s.key), key: s.key, dot: s.dot })), ...late.map((l) => ({ id: `late ${l[2]}`, a: X(l[0]), b: X(l[1]), r: NEAR, late: l }))];
      const under = at ? all.find((s) => s.key === at.key) : hit ? all.find((s) => s.late === hit) : null;
      const home = !under && edge; this._reach(this._at, px, r.width, home || last); const stop = this._catch(px, t, under, all, home);
      if (stop && stop.key !== undefined) { if (moved && stop.dot) wait(SOONER); return this._choose(stop.key, stop.dot); }
      this._pick = null;
      const T = stop ? Math.min(stop.late[3], Math.max(stop.late[2], there)) : roundTo(there, shown / r.width, start, end, this._world.tz);
      this._scrub = (stop ? end - T < Math.max(60, shown * 0.03) : edge) ? null : T;
      this._view.sel = null; this._view.open = null; this._view.note = ""; this._view.more = null;
      return this._refresh(true);
    }
    const at = there, late = this._late(now), step = z.on ? 60 : 300, said = late.find(([a, b]) => there >= a && there <= b), t0 = start + Math.round((there - start) / step) * step, T = said ? Math.min(said[3], Math.max(said[2], t0)) : t0, snap = Math.max(150, (SNAP * shown) / 86400), reach = z.on ? 11 : DOT * 0.75;
    // (Stretched, a day is read by the minute; in a stretch of amber at a moment at which it was said: see _late.)
    // A mark near the finger draws it in, so what is set for 9:30 is found without aiming. Who came by is found where
    // its dot is drawn (see _line), from as far as a picture of the trip is, for its size; of several in one dot the
    // one nearest the finger. Not from a stretch of amber the dot is not in: what was left too long, or a danger, is
    // read where the line shows it.
    const came = this._marks, box = this._said?.package?.since, lone = box !== undefined && !came.some((m) => m.kind === "package" && Math.abs(m.on - box) <= SNAP); // (a package that is a mark of the line is that mark)
    const amber = (t) => late.some(([a, b]) => t >= a && t <= b);
    const from = this._at, stood = this._stop?.id, dots = (this._dots || []).filter((d) => !(amber(at) && !amber(d.t))), under = dots.filter((d) => Math.abs(d.x - px) <= reach).sort((a, b) => Math.abs(a.x - px) - Math.abs(b.x - px))[0];
    const fx = Math.min(r.width, px), home = now >= start && now <= end ? this._isNow(fx, X(now), this._scrub === null ? null : X(this._scrub), [...dots.map((d) => d.x), ...(this._next?.soon || []).map((s) => X(s.t))]) : (this._homed = false);
    if (now >= start && now <= end) this._reach(from, fx, X(now), home); else { this._in = false; this._off = true; }
    const all = dots.map((d) => ({ id: d.key, a: d.x, b: d.x, r: reach, dot: d })), dot = this._catch(px, t, under && !home ? all.find((s) => s.dot === under) : null, all, home || (!under && Math.abs(T - now) < 300))?.dot; // (a dot passed stays a moment: see _catch)
    const near = [...(this._next?.soon || []).map((s) => ({ t: s.t })), ...(lone ? [{ t: box }] : [])].filter((c) => c.t >= start && c.t <= end && Math.abs(c.t - T) <= snap).sort((a, b) => Math.abs(a.t - at) - Math.abs(b.t - at))[0];
    this._scrub = dot ? dot.t : home || Math.abs(T - now) < 300 ? null : near?.t ?? T;
    this._held = dot ? dot.key : null; this._with = dot?.dot || null; if (moved && this._with) wait(SOONER);
    // What the finger comes to on the line and is not caught: what is set to come, a package, and amber (see _meet).
    const w = (snap * r.width) / shown, set = [...(this._next?.soon || []).map((s) => s.t), ...(lone ? [box] : [])].filter((v) => v >= start && v <= end);
    this._meet(from, home ? X(now) : px, !!dot && dot.key !== stood, [...set.map((v) => ({ id: `mark ${v}`, a: X(v) - w, b: X(v) + w })), ...late.map((l) => ({ id: `late ${l[2]}`, a: X(l[0]), b: X(l[1]) }))]);
    this._view.sel = null; this._view.open = null; this._view.note = ""; this._view.more = null;
    this._refresh(true);
  }
  /**
   * Is the finger at now? Now draws in a finger that comes back to it, so that nobody has to aim: from PULL px, or from
   * half the way to what stands beside it, but always from LEAST; and it lets go a little further off than it takes hold.
   * A finger that sets out from now is not held back: what happened ten minutes ago is found right beside it.
   * a: where the finger is, at: where now is, shown: where what is shown stands (null: now), beside: what else stands
   * on the line, all px.
   */
  _isNow(a, at, shown, beside) {
    const d = a - at, gap = beside.reduce((m, x) => ((x - at) * d > 0 ? Math.min(m, Math.abs(x - at)) : m), Infinity);
    if (this._at === null) { this._homed = false; this._far = shown !== null && (this._drag === null || Math.abs(shown - at) > PULL); } // (a new finger; or a tap, which means the place it is on)
    if (Math.abs(d) > PULL) this._far = true;
    const reach = Math.max(LEAST, Math.min(PULL, gap / 2));
    if (!this._homed) { if (this._far && Math.abs(d) <= reach) { this._homed = true; this._side = Math.sign(d); } return this._homed; }
    const past = d * this._side < 0; // (it went on over now: from there it sets out anew)
    if (Math.abs(d) > (past ? LEAST : reach + STILL)) { this._homed = false; if (past) this._far = Math.abs(d) > PULL; }
    return this._homed;
  }
  /**
   * From how far a finger finds each thing of a trip, px: as far as a picture and a half, but where the next one is near no
   * further than leaves some of the line between them to itself. (On a trip of days the hours between two visits could not be
   * read at all.) (Several behind one dot reach each other: a finger on the dot is on one of them.) key -> px
   */
  _reaches() {
    const l = this._spots || [], out = new Map();
    for (const s of l) { let gap = Infinity; for (const n of l) if (n !== s && !s.dot?.includes(n.key)) gap = Math.min(gap, Math.abs(n.x - s.x)); out.set(s.key, Math.min(PIC * 0.75, Math.max(s.dot ? PIC / 2 / (s.dot.length - 1) + 2 : 9, (gap - 14) / 2))); }
    return out;
  }
  /** The picture of a time out keeps the height it has at rest while a finger is on the line, whatever is said over it. */
  _hold() {
    if (!this._trip || this._scrub !== null || this._pick !== null) return;
    const root = this.shadowRoot, card = root.querySelector("ha-card"), px = (e) => (e ? `${e.getBoundingClientRect().height.toFixed(1)}px` : ""), shot = root.querySelector(".slot")?.querySelector?.(".shot"), top = root.querySelector(".top");
    for (const [k, v] of [["--shot", px(shot)], ["--said", px(top)]]) if (v) card.style.setProperty(k, v); else card.style.removeProperty(k);
  }
  /**
   * The finger is lifted: the knob comes to rest on what is shown, if that is no further than a flick goes past a thing.
   * What the finger passed at speed and left further behind (see _catch) does not call it back across the line: the knob
   * rests where it was let go, and that moment is shown.
   */
  _land() {
    const id = this._stop?.id, l = (this._trip ? this._spots : this._dots) || [], s = l.find((e) => e.key === id), left = this.shadowRoot.querySelector(".line").getBoundingClientRect().left;
    if (!s || Math.abs(s.x - (this._x - left)) <= FLICK) return;
    this._stop = null; this._at = null;
    this._scrubTo(this._x, performance.now());
  }
  /** The line as it was drawn last (see _stretch): moments and their px, in order. */
  _mapOf(start, end, width) { return this._map && this._map.ts[0] === start && this._zoom.k > 0 ? this._map : { ts: [start, end], xs: [0, width] }; }
  /**
   * A finger that rests on the line stretches it, as a film is stretched where its ends are set: SHARE of the line comes
   * to fill it, around the finger, and what the finger rests on (the thing it is on, or that moment) stays where it is.
   * There a small move is a small step. It shrinks back when the finger reaches an end of the stretch, or is lifted.
   * Only where there is something to tell apart: where nothing happened, or one thing by itself, the line stays whole.
   * key: no finger, but the thing that is shown (see _around): the line is stretched for it, or moved on to it.
   */
  _expand(key = null) {
    const z = this._zoom, r = this.shadowRoot.querySelector(".line")?.getBoundingClientRect();
    if (!this._world || !r?.width || (key === null && (this._drag === null || z.on || z.k > 0 || this._homed))) return;
    const now = this._clock(), { start, end } = this._range(now), span = end - start, some = Math.min(MAX, Math.max(MIN, span * SHARE));
    if (some > span * 0.7) return; // (a time out of a few minutes shows all there is)
    if (key !== null) {
      const l = this._trip ? this._events : this._marks, one = l.find((v) => v.key === key), T = one && (this._trip ? one.t : one.on), s = z.on ? null : (this._trip ? this._spots : this._dots).find((v) => v.key === key);
      if (!one) return;
      // By itself on the whole line, it is seen there.
      const near = this._trip ? APART : l.some((v) => this._faced(v)) ? BESIDE : CLOSE, alone = l.filter((v) => Math.abs((this._trip ? v.t : v.on) - T) * (r.width / span) < near).length < 2;
      const crowd = alone ? null : this._crowd(T, some * 1.1, r.width / span, now, near);
      if (crowd) this._spanTo(crowd, T, s ? s.x : ((T - start) / span) * r.width, { key }, some, start, end, r.width); else if (z.on) this._shrink();
      return;
    }
    const px = Math.min(r.width, Math.max(0, this._x - r.left)), by = this._trip && this._stop ? (this._spots || []).find((v) => v.key === this._stop.id) : null, near = by ? this._reaches().get(by.key) : 0;
    // A finger that rests beside what it passed means the place it rests on: that hour is read. (What it flew past and left
    // well behind stays as long as it rests: that is how a quick thing is caught.)
    if (by && Math.abs(by.x - px) > near && Math.abs(by.x - px) <= KEEP * near) { this._stop = null; this._at = null; this._scrubTo(this._x, performance.now()); }
    // (Something the finger passed a moment ago may still be shown, further back: that is not where the finger is.)
    const shown = this._trip ? this._events.find((e) => e.key === this._pick) : this._marks.find((m) => m.key === this._held);
    const thing = shown && (this._trip ? this._spots : this._dots).some((s) => s.key === shown.key && Math.abs(s.x - px) <= (this._trip ? PIC : DOT) * 0.75) ? shown : null, home = !!this._trip && !shown && this._scrub === null;
    const x = home ? r.width : px, t = home ? end : Math.min(end, Math.max(start, thing ? (this._trip ? thing.t : thing.on) : (shown ? null : this._scrub) ?? moment([start, end], [0, r.width], x)));
    const crowd = this._crowd(t, some * 1.1, r.width / span, now);
    if (!crowd) return;
    this._spanTo(crowd, t, x, thing ? { key: thing.key } : { t }, some, start, end, r.width);
  }
  /**
   * The stretch for a crowd: as much of the line on either side of t (which is at x, and stays there) as there is, but in
   * any case all that it is stretched for. From the whole line it opens, from another stretch the line moves on to it.
   */
  _spanTo(crowd, t, x, pin, some, start, end, width) {
    const W = Math.min(end - start, Math.max(some, (crowd[1] - crowd[0]) / 0.86)), a = Math.min(end - W, Math.max(start, crowd[1] + W * 0.07 - W, Math.min(crowd[0] - W * 0.07, t - (x / width) * W))), at = performance.now() - (calm() ? GROW : 0), on = this._zoom.on;
    this._zoom = { on: true, at: on ? this._zoom.at : at, k: on ? this._zoom.k : 0, a, b: a + W, last: a + W > end - 1, x, pin: { ...pin, x, w: width }, sync: false, from: on ? this._map : null, moved: at };
    this._refresh();
  }
  /**
   * What is shown is seen on the line too, also when no finger found it there: a word of the page or a key opened it
   * (_aim). Where it stands among others, too near to be seen by itself, the line is stretched around it. And while
   * something past is shown the line stays as it is stretched: it is whole again with now (see _close), or when what is
   * shown is by itself.
   */
  _around() {
    const z = this._zoom, key = this._trip ? this._pick : this._held, g = this._reeled;
    if (this._drag !== null || !this._opens() || (this._scrub === null && this._pick === null)) return;
    const one = key === null ? null : (this._trip ? this._events : this._marks).find((v) => v.key === key), T = one ? (this._trip ? one.t : one.on) : this._scrub;
    if (T === null) return;
    const own = key !== null && key === this._aim, edge = own && z.pin?.key !== key ? (z.b - z.a) * 0.1 : 0; // (where the line goes on its end is faded: what is opened does not stand in that)
    if (z.on && z.k === 1 && !z.from && (T < z.a + (z.a > this._range(this._clock()).start + 1 ? edge : 0) || T > z.b - (z.last ? 0 : edge))) { if (own) this._expand(key); else this._shrink(); } // (it is not on the stretch)
    else if (!z.on && !(z.k > 0) && own && !this._with && (this._trip || !g || performance.now() - g.at >= GROW)) this._expand(key);
  }
  /** Whether the line is seen while something past is shown, so that it is worth stretching for it. */
  _opens() { return true; }
  /**
   * Whether there is something to tell apart at the finger (t): two things that stand too near each other on the whole
   * line, or three in no more than W seconds of it. -> [from, to] of as many of those as W seconds hold, with the
   * finger; null where there is nothing. px: of a second.
   */
  _crowd(t, W, px, now, near = this._trip ? APART : CLOSE) {
    const set = this._trip ? this._events.map((e) => e.t) : [...this._marks.map((m) => m.on), ...(this._next?.soon || []).map((s) => s.t).filter((v) => v <= this._range(now).end)];
    const l = [...set, ...this._late(now).filter(([p, q]) => (q - p) * px < near).map(([p, q]) => (p + q) / 2)].sort((p, q) => p - q), off = ([p, q]) => Math.max(0, p - t, t - q);
    const many = l.flatMap((p, i) => [...(l[i + 1] !== undefined && (l[i + 1] - p) * px < near ? [[p, l[i + 1]]] : []), ...(l[i + 2] !== undefined ? [[p, l[i + 2]]] : [])]);
    let hull = null;
    for (const [p, q] of many.filter((m) => off(m) * px <= THUMB).sort((m, n) => off(m) - off(n) || m[1] - m[0] - (n[1] - n[0]))) { const c = [Math.min(p, hull ? hull[0] : t), Math.max(q, hull ? hull[1] : t)]; if (c[1] - c[0] <= W) hull = c; }
    return hull;
  }
  /** And back to the whole line. left: the finger moved off the stretch (it is still down: once the line stands again, what is under it then is shown). */
  _shrink(left = false) {
    const z = this._zoom, at = performance.now();
    if (!z.on) return;
    z.on = false; z.at = at - (calm() ? GROW : eased(1 - z.k) * GROW); z.sync = left;
    this._rest = null;
    this._refresh();
  }
  /**
   * What the finger holds on the line (a: where it is on the line; under: the thing it is on, of all that stand on
   * it; edge: it is at now). A thing it passes at speed is not gone at once, or it would show for a blink: it is
   * caught also between two looks at the finger, it is shown for STAY at least, and then for as long as the finger
   * rests. It gives way at once to the next thing reached and to now, and to the finger moving on. A slow finger
   * has looked at it for longer than STAY already, and leaves it a few pixels past where it found it.
   */
  _catch(a, t, under, all, edge) {
    const from = this._at, was = this._stop && all.some((s) => s.id === this._stop.id) ? this._stop : null;
    this._at = a;
    const lo = Math.min(from ?? a, a), hi = Math.max(from ?? a, a), far = (s) => Math.max(0, s.a - a, a - s.b), left = (s) => far(s) > s.r + STILL, anew = (s) => was?.id !== s.id || was.off;
    if (edge) { if (hi - lo > STILL && all.some((s) => anew(s) && s.b >= lo && s.a <= hi)) this._feel(); this._stop = null; return null; } // (passed on the way to now: felt, not shown)
    const got = under || all.filter((s) => s.b >= lo && s.a <= hi).sort((p, q) => far(p) - far(q))[0] || null; // (of several passed in one move: the last one)
    if (got) {
      if (anew(got)) this._feel(); // (each time the finger comes to it: also back again, while it is still shown)
      this._stop = { id: got.id, since: was?.id === got.id ? was.since : t, rest: null, off: left(got) };
      return got;
    }
    if (!was) { this._stop = null; return null; }
    if (t - was.since >= STAY) { if (was.rest === null) was.rest = from ?? a; if (Math.abs(a - was.rest) > SLIP && far(all.find((s) => s.id === was.id)) > KEEP * all.find((s) => s.id === was.id).r) { this._stop = null; return null; } }
    const it = all.find((s) => s.id === was.id);
    if (left(it)) was.off = true;
    return it;
  }
  /**
   * The line is felt under the finger, where the Home Assistant app can give a tick: one firm tick as the finger comes to
   * a thing on it, or passes one. No hours are felt, nor the line that stretches, so a tick
   * always means that something is there; and now has a feel of its own (see _reach). What is caught ticks when it is caught (see _catch); this is for the rest of
   * what stands on the day line. from, a: where the finger was and is, px; felt: it has ticked already for this move.
   */
  _meet(from, a, felt, things) {
    const lo = Math.min(from ?? a, a), hi = Math.max(from ?? a, a), had = this._met, met = things.filter((s) => s.b >= lo && s.a <= hi);
    if (!felt && met.some((s) => !had.has(s.id))) this._feel();
    this._met = new Set(things.filter((s) => (had.has(s.id) || met.includes(s)) && s.a - a <= STILL && a - s.b <= STILL).map((s) => s.id)); // (left only a few pixels on: a finger that rests at its edge does not tick to and fro)
  }
  /**
   * Now is felt as two beats, unlike the one tick of a thing: as the finger comes back to it, and as it flies past it in
   * one move, however fast. Not when the finger comes down there or sets out from it: only once it has been well away.
   * from, a: where the finger was and is, at: where now is, px; home: it is drawn in by now.
   */
  _reach(from, a, at, home) {
    if (from !== null && this._off && !this._in && (home || (from - at) * (a - at) < 0)) { this._feel(true); this._off = false; }
    if (from === null) this._off = false;
    if (Math.abs(a - at) > PULL) this._off = true;
    this._in = home;
  }
  _feel(now = false) {
    const t = this._drag !== null ? this._t : performance.now();
    if (now) this._loud = t + LOUD; else if (t < this._loud) return;
    try { this.dispatchEvent(new CustomEvent("haptic", { detail: now ? "success" : "medium", bubbles: true, composed: true })); } catch (_) { /* a page that cannot */ } }
  /** Back to now, a minute after the finger (or a key) was last on the line: time to look at what was found there. */
  /** The finger has left the line. */
  _lift() {
    // (It went off the stretch and left before the line stood whole again: what it came to is what is there on the whole line, at the right end now.)
    if (this._zoom.sync) { this._zoom.sync = false; this._stop = null; this._at = null; this._map = null; this._scrubTo(this._x, performance.now()); }
    this._drag = null; this._turning = 0; clearTimeout(this._turnT); clearTimeout(this._dwell); this._land(); if (!this._opens() || (this._scrub === null && this._pick === null)) this._shrink(); this._letGo(); this._refresh(); // (what is shown then is seen where it was found: the line stays as it is)
  }
  _letGo(after = HOLD) { clearTimeout(this._back); this._due = (Date.now() + after) / 1000; this._back = setTimeout(() => this._toNow(), after); }
  _toNow() { clearTimeout(this._back); this._due = 0; this._ago = 0; this._ready.clear(); this._scrub = null; this._pick = null; this._held = null; this._aim = null; this._shrink(); this._refresh(); }
  /** What the day line holds behind now, each where it stands on it (on): see visits.marks. Worked out anew when the home changed, and each minute. */
  _dayMarks(now) {
    const w = this._world, start = this._dayStart(now), key = `${start}|${Math.floor(now / 60)}`; if (this._ago) now = this._range(now).end;
    if (this._drawn?.w !== w || this._drawn.key !== key) this._drawn = { w, key, list: marks(w, start, now).map((e) => ({ ...e, on: Math.min(now, Math.max(start, e.t)) })) };
    return this._drawn.list;
  }

  /**
   * The stretches behind now in which the screen itself was amber or red: [[from, to, first, last]]. Not from when a
   * thing began: lights can be on all afternoon and be left too long only late at night, and a line that is amber where
   * the sentence says "All is well." says more than the sentence. The home is read every `step` seconds (the moments a
   * finger on the day line can reach); a stretch runs from half a step before the first such moment (first) to half a
   * step after the last (last), so whoever touches the amber finds it said.
   */
  _late(now) {
    const w = this._world, { start, end: stop } = this._range(now), step = Math.max(300, Math.round((stop - start) / 288)), until = Math.min(now, stop);
    if (!this._trail || this._trail.start !== start) this._trail = { start, upto: start + Math.ceil(Math.max(0, w.start + 300 - start) / step) * step, late: [], open: false };
    const tr = this._trail;
    for (let T = tr.upto, n = 0; T <= until && n < 300; T += step, n++) {
      const s = say(w, T, { teach: this._teach }), on = s.loose.length + s.alarm.length > 0, last = tr.late[tr.late.length - 1];
      if (on && tr.open && last) { last[1] = T + step / 2; last[3] = T; } else if (on) tr.late.push([Math.max(start, T - step / 2), T + step / 2, T, T]);
      tr.open = on; tr.upto = T + step;
    }
    return tr.late;
  }
  /** Those stretches as the line draws them: the last one runs up to `to` while the screen is amber or red right now. */
  _amber(now, open, to) {
    const late = this._late(now).map((x) => x.slice()), last = late[late.length - 1], { start, end } = this._range(now);
    if (open && last && this._trail.open) last[1] = to; else if (open) late.push([Math.max(start, to - (end - start) / 576), to, to, to]); // (it turned so a moment ago)
    return late.map((x) => { x[1] = Math.min(x[1], to); return x; }).filter(([a, b]) => b > a);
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
    }).join("")).replace(/(<button class="o(?: sel)?"[^>]*>[^<]*<\/button>)([.,;])/g, '<span class="nb">$1$2</span>').replace(/ (\w{1,3}\.)$/, "&nbsp;$1"); // a full stop does not stand alone on the next line, nor does the last "on."
  }
  _touches(k) { return typeof k === "string" && !!this._said && !!touch(this._world, this._said, k, Date.now() / 1000, this._hass); }
  /** What the touched word offers now. A thermostat in Auto stays on the side being moved while its number is on its way. */
  _one(said, now) { const v = this._view, t = v.temp; return v.sel ? touch(this._world, said, v.sel, now, this._hass, t && t.entity === v.sel ? t.side : undefined) : null; }
  /** Words outside the sentence (a row of what was checked, the line over the button): a name that can be touched is a button, the rest is read. */
  /** no: that part is not as it should be; parts of it that follow each other are one. */
  _bits(parts, live = true) {
    const one = (p) => (live && p.k && this._touches(p.k) ? `<button class="u n" data-act="word" data-k="${esc(p.k)}">${esc(p.t)}</button>` : tied(esc(p.t ?? p)));
    return parts.map((p, i) => (p.no ? `${parts[i - 1]?.no ? "" : '<span class="amiss">'}${one(p)}${parts[i + 1]?.no ? "" : "</span>"}` : one(p))).join("");
  }
  /** The touched thing's name: the way to its own page in Home Assistant, when it has one. */
  _name(one) { return one.open && this._hass.states[one.open] ? `<button class="u" data-act="open" data-k="${esc(one.open)}">${esc(one.title)}</button>` : `<b>${esc(one.title)}</b>`; }
  /**
   * Its own line; for a thermostat in Auto also which of its two targets the minus and plus move: "68° now, heat to 70°".
   * The rooms behind "3 rooms" are each a word: touched, the button is that room's own.
   */
  _words(one) { return one.step && !one.step.side && one.open === this._said?.look.heat?.key ? "" : one.words ? this._bits(one.words) : esc([one.text, side(one.step, one.step && this._temp(one.step))].filter(Boolean).join(", ")); }

  /**
   * The one small line over the sentence: when it is (only where that is not now), who is home, and how the house stands.
   * It opens what was checked. At its end stands the one way on from here, and never two of them: Close, Back (to now), or Clear.
   * Each is a verb: beside the hour of what was found, a bare "Now" read as when that happened.
   * words: strings, or [html] for a word that is a control of its own.
   */
  _head(when, words, corner, opens = false) {
    const open = `data-act="proof" aria-expanded="${this._view.open === "checked"}"`, low = (s) => s.replace(/^(Every|No|Out )/, (x) => x.toLowerCase());
    const bits = [...(when ? [`<b>${esc(cap(when))}</b>`] : []), ...words.filter(Boolean).map((x, i) => { if (Array.isArray(x)) return x[0]; const t = esc(when && !i ? low(x) : x); return opens ? `<button ${open}>${t}</button>` : `<span>${t}</span>`; })];
    const more = opens && bits.length && !this._view.open ? `<button class="more" ${open} aria-label="What was checked"></button>` : ""; // (small to see, and a finger finds it anywhere in the rest of the line)
    return `<div class="when"><span class="toks"><span class="tks">${bits.map((b) => `<span class="tk"><i aria-hidden="true">·</i>${b}</span>`).join("")}</span></span>${more}${corner ? `<button class="corner" data-act="${corner[0]}"${corner[0] === "now" ? ' aria-label="Back to now"' : ""}>${corner[1]}</button>` : ""}</div>`;
  }
  /** How warm it is, in the line over the sentence: a word to touch, its underline how far along the warming is. T: as it was then, to be read. */
  _warm(said, T = null) {
    const w = this._world, h = said.look.heat, k = h?.key;
    if (!h) return "";
    if (T !== null) { const r = w.climateAt(w.byKey.get(k), T); return r && Number.isFinite(+r.current) ? `${w.deg(r.current)}°` : ""; }
    const t = standing(said, w).heat, p = said.facts.find((f) => f.u.key === k && (f.group === "heating" || f.group === "cooling"))?.progress, on = this._view.sel === k;
    return this._touches(k) && !this._stale ? [`<button class="u${on ? " sel" : ""}" data-act="word" data-k="${esc(k)}" aria-pressed="${on}"${p ? ` style="--p:${Math.round(p * 100)}%"` : ""}>${esc(t)}</button>`] : t;
  }
  /** What the trip's sentence is, now and wherever the finger is on its line: it holds still. */
  _tripTitle(said, now, o, opens = false) { const n = this._news, t = told(n, !said.blind, this._world.tz, { ...o, now }); return `<h1 class="${n.length ? cut(t, "note") : "big"}">${opens ? `<button data-act="proof">${esc(t)}</button>` : esc(t)}</h1>`; }
  /** The hour of the thing that was picked on the trip's line. */
  _picked(now, o) { const e = this._pick === null ? null : this._events.find((x) => x.key === this._pick); return e ? { e, when: e.old ? label(e, false, this._world.tz, { ...o, now })[0] : e.after ? hoursOn(e.after, e.t, now, this._world.tz, o) : hourOn(e.t, now, this._world.tz, o) } : null; }

  _render(finger = false) {
    if (this._world) this._close(this._clock());
    const root = this.shadowRoot, card = root.querySelector("ha-card"), hass = this._hass, w = this._world;
    if (!card || !hass) return;
    const top = root.querySelector(".top"), slot = root.querySelector(".slot"), line = root.querySelector(".line");
    const dark = this._opts.theme === "auto" ? !!hass.themes?.darkMode : this._opts.theme === "night";
    if (!w) {
      card.className = dark ? "night" : ""; this._paper();
      line.style.visibility = "hidden";
      this._set(top, this._error ? `<div class="when">Simple Status</div><p class="why">This home could not be read: ${esc(this._error)}</p>` : `<div class="when">Reading the house</div>`);
      return;
    }
    line.style.visibility = "";
    // Not connected, or not read again yet: the screen stands at the moment the house was last heard, as it stood then.
    const st = this._stale, now = this._clock(), v = this._view, h12 = w.opts.h24 !== true, o = { h12 };
    this._box = line.getBoundingClientRect(); // (before anything is written: the page is laid out once a frame)
    if (now - w.now > 1) { w.tick(now); finger = false; }
    if (!finger) this._outing(now);
    // What does not answer. Where the power may be gone is amber on the line too, so that is read anew when it changes.
    if (!finger && !st && hass.connected !== false) {
      w.quiets = quietNow(homeOf(hass), w, now);
      const outs = w.quiets.out.map((o) => `${outKey(o)} ${o.since}`).join();
      if (outs !== (this._outs || "")) { this._outs = outs; this._trail = null; this._teachStamp = null; }
    }
    const stamp = this._store.stamp(hass);
    if (stamp !== this._teachStamp) { this._teachStamp = stamp; this._teach = this._store.read(hass, [...w.units.map((u) => u.key), ...(w.quiets?.out || []).map(outKey), ...(this._moves || []).map((m) => m.entity)]); if (stamp !== this._trailOf) { this._trailOf = stamp; this._trail = null; } }
    // A danger that comes up while an earlier moment is still on the screen does not wait for it (nor for a finger that has left the line).
    if (this._scrub !== null && this._drag === null) { const d = say(w, now, { live: true, alone: !!this._trip?.out, teach: this._teach }); if (d.tone === "alarm" && d.key !== this._said?.key) { clearTimeout(this._back); this._scrub = null; this._held = null; this._close(now); } }
    const live = this._scrub === null, T = live ? now : this._scrub, off = hass.connected === false || !!st;
    if (this._trip) this._ago = 0;
    this._marks = this._trip ? [] : this._dayMarks(now);
    const held = live || T > now ? null : this._marks.find((m) => m.key === this._held) || null; // a mark of the day line, under the finger
    this._checkWait();
    // Why a calm home is only said to seem well: Home Assistant has not finished starting, or the home's history has
    // not been read (again). Without a recorder there is nothing to wait for: the plain rules, and "is".
    if (!st) this._doubt = starting(hass) ? "starting" : (!this._past && !this._none) || this._owed ? "unread" : "";
    const said = say(w, Math.min(T, now), { live, alone: live ? !!this._trip?.out : !!this._trip, inside: live && this._events.some((e) => e.going), teach: this._teach, upkeep: live ? upkeep(homeOf(hass), this._found, w.opts) : [], doubt: this._doubt, past: this._past, warm: false });
    // (Whose habits: this screen's own person's, where they have some. Nothing is offered in a room that is guarded.)
    const nx = finger && this._next ? this._next : next(w, now, { schedule: w.opts.schedule, found: this._moves || [], skip: this._teach.skip, h12, me: hass.user?.id || null, kept: (e) => { const a = this._found?.areaOf(e); return !!a && said.guarded.has(a); } });
    if (live) { this._unsaid(said, now, off); this._said = said; }
    const away = this._trip, seen = away && live && said.tone === "calm"; // a loose end or a danger comes first
    this._next = nx;

    const at = away && live && this._pick !== null && said.tone !== "alarm" ? this._events.find((e) => e.key === this._pick && !e.going) : null; // a thing of the trip, touched or under the finger
    let html, s; // s: what stands in the one place for buttons { say, link, keys, step, shot }
    if (!live && T > now) [html, s] = this._later(nx, T, o);
    else if (!live) [html, s] = this._earlier(said, T, now, o, held);
    else if (at) [html, s] = this._earlier(say(w, Math.min(at.t, now), { live: false, alone: true, teach: this._teach, doubt: this._doubt, past: this._past }), at.t, now, o, null, at);
    else if (seen) [html, s] = this._gone(said, nx, now, o);
    else [html, s] = this._now(said, nx, now, o);
    // A tap counts only once the screen under it has settled: what is said, what is touched or opened, and what the
    // buttons would do. (Not how long a thing has lasted: that changes every minute and is no new screen.)
    this._keys = s?.keys || [];
    const sig = JSON.stringify([live ? said.key : "", away ? [away.from, away.out, this._pick, this._news.map((e) => e.key)] : 0, live ? v.sel : "", v.open, off, this._keys.map((k) => [k.label, k.calls, k.move, k.act]), s?.step?.entity, held?.key, s?.shot?.act, v.more?.[2], v.open && said.didnt?.map((d) => d.key)]);
    if (sig !== this._sig) { this._sig = sig; this._goAt = performance.now(); v.armed = null; }
    // Full ink is live, faded is not: the past on the line, and a screen that stands where the house was last heard. Danger stays red.
    const how = [dark ? "night" : "", live && said.tone === "alarm" ? "alarm" : "", !live || at || (st && said.tone !== "alarm") ? "then" : ""].filter(Boolean).join(" ");
    if (card.className !== how) card.className = how;
    this._paper();
    if (s?.shot?.line && !v.open) html += `<p class="saw">${tied(s.shot.line)}</p>`; // (what the camera saw stands with the words, never on the picture)
    this._set(top, html);
    line.className = this._drag !== null ? "line on" : "line"; // (the hours of the line are there while it is measured: under a finger)
    this._set(slot, this._slot(s, off));
    slot.className = `slot${!s ? " none" : s.shot?.url ? (held ? " fill held" : at ? " fill kept" : " fill") : ""}`; // (held: a picture of the day line, which comes and goes under the finger: the page keeps its columns)
    // Read aloud when the sentence changes, not every minute; and that the house is not heard, once it is said on the screen.
    if (st) { if (this._dead()) this._set(root.querySelector(".aloud"), esc(`Not connected.${st.T ? ` Last heard from the house ${whenAt(st.T, Date.now() / 1000, w.tz, o)}.` : ""}`)); }
    else if (live) this._set(root.querySelector(".aloud"), esc(seen ? told(this._news, !said.blind, w.tz, { ...o, now }) : text(said.hero)));
    if (live && !st) this._tell(report(said, w, { trip: away, news: this._news, events: this._events, next: nx.first, starting: this._doubt === "starting", o, now }));
    if (away) this._tripLine(said, now, T, live, o); else this._line(said, nx, now, T, live, o);
    this._around();
    if (this._drag !== null && !finger) this._fetch();
  }

  /**
   * What the screen says, for whoever listens where there is no screen (the Simple Status app makes a sensor of it):
   * the event "simple-status-report", once each time it changes. Its detail: see report.
   */
  _tell(r) {
    const s = JSON.stringify(r);
    if (s === this._told) return;
    this._told = s; this.report = r;
    this.dispatchEvent(new CustomEvent("simple-status-report", { detail: r, bubbles: true, composed: true }));
  }
  /** The trip, if nobody is home (or somebody has just come back to something worth telling), and what happened in it. */
  _outing(now) {
    const w = this._world, seen = new Map();
    const of = (t) => { let x = seen.get(t.from); if (!x) { const moved = movement(w, t), own = switched(w, t); seen.set(t.from, (x = { moved, own, events: happened(w, t, moved, own, cleared) })); } return x; };
    // Back home: the newest time out that has something to tell and was not closed. (Closed is kept by when they came
    // back: where a long trip begins moves with every reading. Closing one closes those before it too.)
    let shut = 0; try { shut = +localStorage.getItem(SEEN) || 0; } catch (_) { /* told again */ }
    const far = this._store.marks(this._hass), mine = { shut: Math.max(shut, this._shut || 0), cleared: 0 }; // (with helpers that every device shares: put away on one is put away on all)
    shut = Math.max(mine.shut, far.shut);
    // Away, what was seen can be put away ("Clear"): the sentence then tells what is new, and the line keeps the rest as small dots.
    // (Someone who is inside now is never put away.)
    let cleared = 0; try { cleared = +localStorage.getItem(CLEARED) || 0; } catch (_) { /* told again */ }
    mine.cleared = Math.max(cleared, this._cleared || 0);
    cleared = Math.max(mine.cleared, far.cleared);
    let boxed = 0; try { boxed = +localStorage.getItem(BOXED) || 0; } catch (_) { /* shown again */ }
    mine.box = Math.max(boxed, this._boxed || 0); this._boxed = Math.max(mine.box, far.box);
    // What this device put away is handed to the home's helpers, once: a tap just now, or one from before the home kept
    // them for every device (else this screen would say "All quiet." while another, and the sensor, still tell it).
    if (this._hass?.connected !== false && !this._stale) {
      const put = {}; for (const k of ["cleared", "shut", "box"]) if (mine[k] > far[k] && (this._handed ||= {})[k] !== mine[k]) put[k] = this._handed[k] = mine[k];
      if (Object.keys(put).length) this._store.mark(this._hass, put, Date.now() / 1000).catch(() => { /* on this device it holds */ });
    }
    const fresh = (e) => e.going || e.t > cleared;
    const tr = trip(w, now, (t) => t.to > shut + 60 && of(t).events.some(fresh)), { moved = null, own = null } = tr ? of(tr) : {}, events = tr ? of(tr).events.map((e) => (fresh(e) ? e : { ...e, cleared: true })) : [];
    // Something switched in the empty house and nobody was asked yet whose doing it was: asked (once: see data.causes).
    if (tr && !this._asking && this._past && !this._stale && this._hass.connected !== false && now - (this._askedAt || 0) > (this._askWait || 60) && switches(w, tr).some((c) => !w.causes?.has(c.key) && c.t <= now - 20)) {
      this._askedAt = now;
      const p = (this._asking = causes(this._hass, w, now));
      p.then((found) => { if (this._asking === p) this._asking = null; this._askWait = found ? 60 : Math.min((this._askWait || 60) * 2, 1800); /* (a logbook that does not answer is asked less and less often) */ if (found && this._world === w) { this._drawn = null; this._refresh(); } });
    }
    this._own = own;
    // A room moves for the first time on this trip: its earlier days are read, to tell a pet's room from news (once: see data).
    if (moved?.ask.some((e) => !w.asked?.has(e)) && !this._looking && this._past && !this._stale && this._hass.connected !== false) {
      const p = (this._looking = daysBefore(this._hass, w, now));
      p.then((found) => { if (this._looking === p) this._looking = null; if (found && this._world === w) this._refresh(); });
    }
    this._moved = moved;
    if (tr?.out !== this._trip?.out || (tr?.out ? tr.from !== this._trip.from : tr?.to !== this._trip?.to)) { this._scrub = null; this._pick = null; this._held = null; this._stop = null; this._trail = null; this._zoom = toScale(); }
    this._trip = tr; this._events = events; this._news = events.filter((e) => !e.cleared);
  }
  /** The address of a picture of this Home Assistant, signed when it needs to be. "": not yet, or there is none. */
  _pic(p) {
    if (isEntity(p)) p = this._hass.states[p]?.attributes?.entity_picture; // a camera: what it shows now
    if (!ours(p)) return "";
    const had = this._pics.get(p), age = had ? Date.now() - had.at : 0, old = had && (had.old || age > (had.url ? SIGNED * 500 : GONE));
    if (!/^\/(?:media|api)\//.test(p) || /[?&](?:authSig|token)=/.test(p)) return had?.url === "" && !old ? "" : p;
    if (had?.url && age > (SIGNED - 60) * 1000) had.url = undefined; // (run out while the phone slept: never asked for with it, Home Assistant takes that for a failed login)
    if ((had && !old) || this._hass.connected === false) return had?.url || ""; // (not asked without a connection: "no" would stand for five minutes)
    this._pics.set(p, { url: had?.url, at: had?.url ? had.at : Date.now() });
    if (this._signing?.has(p)) return had?.url || "";
    (this._signing ||= new Set()).add(p);
    this._hass.callWS({ type: "auth/sign_path", path: p, expires: SIGNED }).finally(() => this._signing.delete(p)).then((r) => { this._pics.set(p, { url: r?.path || "", at: Date.now() }); this._refresh(); }, () => { this._pics.set(p, { url: "", at: Date.now() }); this._refresh(); });
    return had?.url || "";
  }
  /** While a finger is on the line, the pictures of the eight things nearest to it are fetched: each is there when the finger is. */
  _fetch() {
    if (typeof Image !== "function" || !this._box) return;
    const x = this._finger(), at = new Map((this._trip ? this._spots || [] : this._dots).map((s) => [s.key, Math.abs(s.x - x)])), far = (e) => at.get(e.key) ?? 1e4;
    for (const e of [...(this._trip ? this._events : this._marks)].sort((a, b) => far(a) - far(b)).slice(0, 8)) { const p = this._picOf(e); if (p && !this._ready.has(p.url)) { const i = new Image(); i.src = p.url; this._ready.set(p.url, i); } }
  }
  /** Whether it has a picture, as far as is known without asking for it. */
  _faced(e) { return e.pics.some((p) => { const q = isEntity(p) ? this._hass.states[p]?.attributes?.entity_picture : p; return ours(q) && this._pics.get(q)?.url !== ""; }); }
  _picOf(e) {
    // Reduce Motion: the still picture of a recording before its moving one.
    const moving = (p) => /\.webp(?:$|[?#])/.test(p), calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const p of calm ? [...e.pics.filter((x) => !moving(x)), ...e.pics.filter(moving)] : e.pics) { const url = this._pic(p); if (url) return { url, id: isEntity(p) ? this._hass.states[p]?.attributes?.entity_picture : p }; if (this._pics.get(p)?.url === undefined && ours(p)) return null; } return null; }

  /** Nobody home, and nothing left to put right: what happened since, in one line, one picture and the trip. */
  _gone(said, nx, now, o) {
    const w = this._world, v = this._view, tr = this._trip, l = this._events, news = this._news, i = this._chosen(), e = l[i], tz = w.tz, one = this._stale ? null : this._one(said, now), at = this._picked(now, o);
    const clear = tr.out && news.length > 0 && !l.some((x) => x.going); // something to put away
    if (!one) v.sel = null;
    if (!tr.out) v.open = null;
    const corner = v.open ? ["proof", "Close"] : at ? ["now", "Back"] : !tr.out ? ["seen", "Close"] : clear ? ["seen", "Clear"] : null;
    let words = [outSince(tr, tz, o, now)];
    if (at) words = [this._warm(said, at.e.t)];
    else if (tr.out) {
      const st = standing(said, w), sel = v.sel === "lit";
      const blind = said.unseen.length > 1 ? `${said.unseen.length} cameras offline` : said.unseen.length ? "camera offline" : "", lit = st.lit && (this._touches("lit") && !this._stale ? [`<button class="u${sel ? " sel" : ""}" data-act="word" data-k="lit" aria-pressed="${sel}">${esc(st.lit)}</button>`] : st.lit);
      // A camera that is offline, else how many rooms are lit. (That the doors are locked is what "All quiet." says; which, and what else was looked at, is under what was checked.)
      words.push(blind || lit, this._warm(said));
    }
    let h = this._stale ? this._stood(false, o) : this._head(at ? at.when : "", words, corner, tr.out && !at);
    h += this._tripTitle(said, now, o, tr.out && !at);
    if (tr.out && said.busy.length && !at) h += `<p class="body">${this._parts(said.busy, "body")}</p>`;
    if (v.open === "checked") h += this._checked(said);
    if (one) return [h, { say: `${this._name(one)} ${this._words(one)}`.trim(), keys: one.keys, step: one.step }];
    if (v.note) return [h, { say: "", keys: [] }];
    return [h, e ? this._shot(e, news.length === 1 && !e.cleared, tz, o) : null];
  }
  /** The picture, and what the camera saw as the line under the sentence, where the sentence is not that itself. When it was stands under the picture on the line, or over the sentence while a finger is on it. */
  _shot(e, alone, tz, o) {
    const [at, what] = label(e, alone, tz, { ...o, now: this._clock() }), stay = at.split(" · ")[1], say = `${what}${stay ? ` · ${stay}` : ""}`, pic = this._picOf(e);
    const rest = alone ? here([e], !!pic, tz, { ...o, now: this._clock() })[1] : !pic || e.words || stay ? say : ""; // (alone it is the sentence: only what that leaves to say)
    return pic ? { say: "", keys: [], shot: { ...pic, what: say, line: esc(rest), open: ours(e.path) } } : { say: esc(rest), keys: [] };
  }

  /** What the home will do, or what the people here usually do, at about the time under the finger. */
  _later(nx, T, o) {
    const w = this._world, near = nx.soon.filter((s) => Math.abs(s.t - T) <= 1200).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0], after = nx.soon.find((s) => s.t > T);
    const person = (s) => s.entity?.startsWith("person."), at = (s) => clock(about(s.t), w.tz, { ...o, ampm: false });
    // When it is stands over the sentence: the sentence says only what.
    const tell = (s) => (s.kind === "set" ? `At ${clockWord(s.t, w.tz, { ...o, ampm: false })}, ${s.say}.` : person(s) ? `${s.say} around ${at(s)}.` : `Around ${at(s)}, usually ${s.say}.`);
    const what = (s) => (s.kind === "set" ? `${cap(s.say)}.` : person(s) ? `${s.say}.` : `Usually ${s.say}.`), when = near ? `${near.kind === "set" ? "" : "Around "}${near.kind === "set" ? cap(clockWord(near.t, w.tz, o)) : clock(about(near.t), w.tz, o)}` : clock(T, w.tz, o);
    let h = this._head(when, [], ["now", "Back"]);
    h += `<h1>${esc(near ? what(near) : after ? "Nothing is set." : "Nothing more is set.")}</h1>`;
    const nights = near && isNight(near.t, w.tz) ? "nights" : "days";
    const why = !near ? (after ? `Next: ${lower(tell(after))}` : "") : near.kind === "set" ? "" : near.of ? `On ${near.days} of the last ${near.of} ${nights}` : near.days ? `On ${near.days} recent days` : "";
    const move = near?.kind === "usual" && !person(near) ? (this._moves || []).find((m) => m.entity === near.entity) : null;
    if (why) h += `<p class="why">${esc(why)}</p>`;
    return [h, { say: "", keys: move ? [{ label: cap(move.name), move: move.entity, ask: true, quiet: true, does: move.does }] : [] }];
  }
  /**
   * Where the finger found something on the line (e): what is there is the sentence, and all of it, also the small things
   * that stand behind the same dot (see visits.here). Under it the picture of the one the finger is on, or that one's own
   * words where the sentence does not have them: it counts several, or (lone) it is about something else. Touching them
   * opens the recording, or the camera. -> { t: the sentence, when: its hours, act: what touching it opens, s: what stands under it }
   */
  _there(e, now, o, lone) {
    const tz = this._world.tz, list = this._trip ? this._events : this._marks, all = this._with ? list.filter((x) => this._with.includes(x.key)) : [], many = !lone && all.length > 1 && all.includes(e), full = { ...o, now };
    const shown = many && !this._picOf(e) ? all.filter((x) => this._picOf(x)).pop() || e : e, pic = this._picOf(shown); // (the picture of a dot stays while the finger is on it, also on what has none of its own)
    const soon = !pic && shown.pics.some((p) => ours(p) && !isEntity(p) && this._pics.has(p) && this._pics.get(p).url === undefined); // (its address is on its way: the sentence does not wait for it, nor change when it is there)
    const [t, rest] = here(many ? all : [e], !!pic || soon, tz, full), [hour, own] = caption(shown, tz, o), what = many || lone ? own : rest, at = many ? hour : "";
    const when = (many ? all[0] : e).old ? label(many ? all[0] : e, false, tz, full)[0].split(" · ")[0] : many ? hoursOn(all[0].after || all[0].t, all[all.length - 1].t, now, tz, full) : e.after ? hoursOn(e.after, e.t, now, tz, full) : hourOn(e.t, now, tz, full); // (what nobody was seen bringing came between two looks)
    if (pic) return { t, when, many, act: "", s: { say: "", keys: [], shot: { ...pic, what: own, line: what ? `${at ? `<b>${esc(at)}</b> ` : ""}${esc(what)}` : "", open: ours(shown.path), of: shown.key } } };
    const act = ours(e.path) ? ' data-act="event"' : isEntity(e.open) && this._hass.states[e.open] ? ` data-act="open" data-k="${esc(e.open)}"` : "", line = `${at ? `<b>${esc(at)}</b> · ` : ""}${esc(what)}`;
    return { t, when, many, act, s: what ? { say: act && (many || lone) ? `<button class="u"${act}>${line}</button>` : line, keys: [] } : null };
  }
  /** What the screen would have said then; or what the finger found there on the line (held: a mark of the day, at: a thing of the trip). */
  _earlier(said, T, now, o, held, at = null) {
    said = { ...said, hero: inPast(said.hero), body: inPast(said.body) }; // (what was so is said so: "The back door was still unlocked.")
    const tr = this._trip, w = this._world, tz = w.tz, e = held || at, calm = said.tone === "calm" || e?.kind === "danger", it = e && this._there(e, now, o, !calm), quiet = !!tr && !e && calm, st = standing(said, w);
    // Between two things of a time out: what had happened by then, and of one thing alone when that was. (The hour over it is the finger's.)
    const so = quiet ? until(this._news, T) : [], sum = so.length > 0, one = so.length === 1 && !so[0].old ? so[0] : null, had = quiet ? told(so, !said.blind, tz, { ...o, now }) : "";
    const t = it && calm ? it.t : quiet ? (one && !/\d:\d\d/.test(had) ? `${had.replace(/\.$/, "")}${midnight(one.t, tz) === midnight(T, tz) ? ` at ${clock(one.t, tz, { ...o, ampm: false })}` : `, ${hourOn(one.t, now, tz, o)}`}.` : had) : text(said.hero);
    let h = this._head(it ? it.when : tr || this._ago ? `${sum ? "By " : ""}${hourOn(T, now, tz, o)}` : clock(T, tz, o), [!tr && said.who ? said.who.replace(/ since .*$/, "").replace(/^Out$/, "Nobody home") : "", tr && !it?.many ? st.lit : "", said.loose.some((f) => f.group === "cold") ? "" : tr ? st.heat.split(" ")[0] : st.heat], ["now", "Back"]); // (the rooms that were lit before the temperature, as now: on a narrow screen what comes last is cut off. Not over the hours of several things: that is no one moment)
    h += `<h1 class="${cut(t, (it && calm) || (quiet && !/ quiet\.$/.test(t)) ? "note" : said.tone)}">${it && calm ? (it.act ? `<button${it.act}>${esc(t)}</button>` : esc(t)) : quiet ? esc(t) : this._parts(said.hero, "then")}</h1>`;
    if (said.why && !(tr && e)) h += `<p class="why">${tied(esc(said.why))}</p>`;
    if (said.body.length && !e && !tr) h += `<p class="body">${esc(text(said.body))}</p>`;
    if (e || tr) return [h, it ? it.s : null];
    return [h, calm && said.package && Math.abs(said.package.since - T) <= SNAP ? this._parcel(said, true) : null];
  }
  /**
   * The package at the door, as the one thing under the sentence: its picture, else the button that leads to it. Now it is
   * the porch as it was last looked at, and a touch opens that camera; in the past it is the picture of its mark on the line.
   */
  _newest(said) { return Math.max(said.package.since, ...(this._world.parcels || []).map((p) => p.t)); }
  /** Whether the picture of the package stands there by itself, so that it can be put away: until another one comes. (The words still say that it is there, and a touch on them shows it.) */
  _lies() { const s = this._said, v = this._view; return !!this._lay && !!s?.package && s.tone === "calm" && !this._trip && !this._stale && this._pick === null && this._scrub === null && !v.sel && !!this._parcel(s)?.shot; }
  _parcel(said, then = false) {
    const p = said.package, e = this._marks.find((m) => m.box && Math.abs(m.box - p.since) < 5), pic = (!then && p.camera && this._picOf({ pics: [p.camera] })) || (e && this._picOf(e)), what = "The picture of the package";
    if (pic && !this._view.open) return { say: "", keys: [], shot: then ? { ...pic, what, line: "", open: ours(e.path), of: e.key } : { ...pic, what, line: "", open: ours(p.path), act: "package" } };
    return p.path ? { say: "", keys: [{ label: "See the package", act: "package", quiet: !then }] } : null;
  }

  /**
   * The line over a screen that is not live: the house is being read again, or it is not connected. That is written
   * only after a moment, so that opening the app flashes no warning; "last heard" is when anything last arrived.
   */
  _stood(alarm, o) {
    const st = this._stale;
    if (!this._dead()) return `<div class="when">Reading the house</div>`;
    return `<div class="when">Not connected${st.T ? ` · last heard ${esc(since(st.T, Date.now() / 1000, this._world.tz, o))}` : ""}</div>`;
  }
  /** The screen for this moment. Not live (see _stood), it is the screen as it stood, and no word of it is a control. */
  _now(said, nx, now, o) {
    const v = this._view, w = this._world, alarm = said.tone === "alarm", st = this._stale;
    if (alarm) { v.open = null; v.sel = null; } // danger has the screen to itself
    if (v.open === "list" && !said.loose.length) v.open = null;
    const one = st ? null : this._one(said, now);
    if (!one) v.sel = null; // a door that is locked now is no longer there to touch
    const hero = text(said.hero), out = this._trip?.out && !alarm, at = out ? this._picked(now, o) : null, seen = said.tone !== "calm" ? "" : said.unseen.length > 1 ? `${said.unseen.length} cameras offline` : said.unseen[0];
    const corner = v.open ? ["proof", "Close"] : at ? ["now", "Back"] : null;
    let h = st ? this._stood(alarm, o) : alarm ? this._head("", [said.who], null) : this._head(at ? at.when : "", at ? [this._warm(said, at.e.t)] : [out ? outSince(this._trip, w.tz, o, now) : said.who, seen, said.loose.some((f) => f.group === "cold") ? "" : this._warm(said)], corner, !at);
    h += `<h1 class="${cut(hero, said.tone)}">${said.tone === "calm" && !at ? `<button data-act="proof">${esc(hero)}</button>` : this._parts(said.hero, st ? "then" : "hero")}</h1>`; // ("All is well." opens what was checked, as the line over it does)
    if (said.tone === "note" && said.why) h += `<p class="why">${tied(esc(v.open === "checked" && said.because ? [said.why, said.because].filter((x) => x && x !== said.odd).join(" ") : said.why))}</p>`; // (opened: also what makes it worth a word, with its count)
    if (v.open === "list") h += this._list(said);
    else if (said.body.length) h += `<p class="body">${this._parts(said.body, st ? "then" : "body")}</p>`;
    if (v.open === "checked") h += this._checked(said);
    if (st || this._hass.connected === false) return [h, null]; // nothing can be sent, and nothing new is known
    return [h, this._offerNow(said, nx, one, now, o)];
  }
  /** What stands in the one place for buttons: the danger's, the touched word's, the fix, or what is usually done about now. */
  _offerNow(said, nx, one, now, o) {
    this._lay = false;
    if (this._pick !== null && said.tone !== "alarm") { const e = this._events.find((x) => x.key === this._pick); if (e) return this._shot(e, false, this._world.tz, o); } // on a trip with a loose end: the picture that was touched
    const v = this._view, go = said.go && said.go.calls.length ? { label: said.go.label, calls: said.go.calls, ask: said.go.calls.some((c) => c.ask) } : null;
    if (said.tone === "alarm") return { say: "", after: `${go ? "" : `${esc(said.does || "The house has nothing it can shut off for this.")} `}<button class="u" data-act="silence">Silence for 10 minutes</button> · <button class="u" data-act="handled">It’s handled</button>`, keys: go ? [go] : [] };
    if (one) { const p = v.sel === "package" ? this._parcel(said) : null; return p?.shot ? p : { say: `${this._name(one)} ${this._words(one)}`.trim(), keys: one.keys, step: one.step }; } // (its picture says more than its name, which was touched)
    if (v.open === "list") return v.note ? { say: "", keys: [] } : null;
    const m = this._trip?.out ? null : nx.offer, offer = m ? { label: cap(m.name), move: m.entity, ask: true, quiet: true, does: m.does } : null, unusual = m && `Usually around ${esc(clock(about(m.t), this._world.tz, { ...o, ampm: false }))}`;
    if (go) return { say: esc(said.does), keys: [go] };
    if (offer) return { say: said.does ? esc(said.does) : unusual, link: ["offer-skip", isNight(now, this._world.tz) ? "Not tonight" : "Not today", m.entity], keys: [offer] };
    if (said.does) return { say: esc(said.does), keys: [] };
    if (said.package && said.tone === "calm" && (v.open || this._newest(said) > (this._boxed || 0))) { const s = this._parcel(said); if (s) { this._lay = this._newest(said) > (this._boxed || 0); return s; } }
    return v.note ? { say: "", keys: [] } : null;
  }
  _slot(s, off) {
    const v = this._view;
    if (!s) { this._shown = null; return ""; }
    const armed = s.keys.find((k) => v.armed === this._id(k));
    let say = v.note ? (s.after ? "" : esc(v.note)) : armed?.does ? esc(cap(armed.does)) : s.say, link = v.note ? null : s.link, more = s.after ? null : v.more; // (in danger a note stands once, in the line under the button)
    let h = "";
    if (s.shot?.id !== this._shown?.id) this._shown = { id: s.shot?.id, was: this._shown?.url }; // (the picture before it stays under it while it comes: never an empty frame, see .shot)
    if (s.shot) { const was = this._shown.was; this._shown.url = s.shot.url; h = `<button class="shot" data-act="${s.shot.act || "event"}" aria-label="${esc(s.shot.what)}"${s.shot.of ? ` data-k="${esc(s.shot.of)}"` : ""}${was ? ` style="background-image:url(&quot;${esc(was)}&quot;)"` : ""}${s.shot.open ? "" : " disabled"}><img src="${esc(s.shot.url)}" data-pic="${esc(s.shot.id)}" alt=""></button>`; }
    // A key that stands as a quiet word at the end of the line (a bed's "Turn off"), where no other word stands: the row under it stays one row.
    const li = link ? -1 : s.keys.findIndex((k) => k.link), lk = s.keys[li], busy = lk && this._doing(lk);
    if (say || link || lk) h += `<div class="cap${/class="u n"/.test(say || "") ? " names" : ""}"><span>${tied(say || "")}</span>${link ? `<button data-act="${esc(link[0])}" data-k="${esc(link[2] || "")}">${esc(link[1])}</button>` : lk ? `<button data-act="do" data-k="${li}"${busy || off ? " disabled" : ""}>${esc(busy || lk.label)}</button>` : ""}</div>`;
    if (s.step) { const t = this._temp(s.step), air = s.step.air; h += `<div class="row"><button class="go quiet s" data-act="less" aria-label="${air ? "Less air" : "Cooler"}">−</button><span class="go quiet t" aria-live="polite">${t}${air ? " %" : "°"}</span><button class="go quiet s" data-act="more" aria-label="${air ? "More air" : "Warmer"}">+</button></div>`; }
    // A button whose work is under way says so itself ("Locking…"), and is not pressed again until the home has answered.
    if (more || s.keys.some((k) => k !== lk)) h += `<div class="row">${s.keys.map((k, i) => { if (k === lk) return ""; const a = k === armed, at = this._doing(k); return `<button class="go${k.quiet ? " quiet" : ""}${a ? " armed" : ""}" data-act="do" data-k="${i}"${at || off ? " disabled" : ""}>${esc(at || (a ? (k.move ? "Tap again to start" : `Tap again to ${lower(k.label)}`) : k.label))}</button>`; }).join("")}${more ? `<button class="go quiet" data-act="${esc(more[0])}" data-k="${esc(more[2] || "")}">${esc(more[1])}</button>` : ""}</div>`; // (a further answer to what was just told is a button like the first)
    if (s.after) h += `<div class="does">${v.note ? `${esc(v.note)} ` : ""}${s.after}</div>`;
    return h;
  }

  /** The day: thick while somebody was home, amber where something was left too long, and the names of what comes next. */
  _line(said, nx, now, T, live, o) {
    const root = this.shadowRoot, w = this._world, line = root.querySelector(".line"), tz = w.tz;
    const start = this._dayStart(now), end = this._reel(this._range(now).end, start), span = Math.max(1, end - start), share = (t) => Math.min(1, Math.max(0, (t - start) / span)), width = this._box.width || 338, past = this._marks;
    const open = live ? [...said.loose, ...said.alarm].filter((l) => l.since !== null) : [];
    const amber = this._amber(now, open.length > 0, now), soon = nx.soon.filter((s) => s.t > now + 240 && s.t <= end);
    // Who came by, and what happened while nobody was home: small dots at rest, one for those that would touch. They
    // stand clear of the knob at now, as the trip's pictures do: who rang three minutes ago has a dot to see and to touch.
    // Who came by has a face: the picture of it in a circle, as on the line of a time out, so a visit is told from a TV that was on
    // without touching it. They may lie over each other like faces in a pile, each at its own hour, and so each is found as a dot was.
    // (Only once the line is looked at: a page that is opened asks for no picture.)
    const has = past.map((e) => this._faced(e)), some = has.some(Boolean); this._faces ||= !live || this._drag !== null;
    const groups = gather(past.map((e) => share(e.on) * width), share(now) * width - CLEAR, DOT), home = []; for (const g of groups) for (const i of g.of) home[i] = g.x;
    // Under a finger that rests the line is stretched (see _stretch), and each of them has a place of its own.
    const zoom = this._stretch(past.map((e, i) => ({ key: e.key, t: e.on, x: home[i] })), amber, { start, end, width, apart: some ? FACE + 4 : BESIDE, lead: DOT / 2, tail: DOT / 2, now, clear: CLEAR + DOT / 2 }), at = zoom ? zoom.at : (t) => share(t) * width;
    const pc = (x) => `${((Math.min(width + 60, Math.max(-60, x)) / width) * 100).toFixed(2)}%`, X = (t) => pc(at(t)), on = (x) => x > -FACE / 2 && x < width + FACE / 2;
    const seg = (from, to, cls) => { if (!(to > from)) return ""; if (!zoom) return `<div class="seg ${cls}" style="left:${X(from)};width:${((share(to) - share(from)) * 100).toFixed(2)}%"></div>`; const x = at(from), y = at(to); return y > -20 && x < width + 20 ? `<div class="seg ${cls}" style="left:${pc(x)};width:calc(${pc(y)} - ${pc(x)})"></div>` : ""; };
    let m = `<div class="track"></div>`;
    for (const s of homeBand(w, start, Math.min(now, end))) m += seg(s.from, s.to, s.out ? "out" : "in");
    for (const [a, b] of amber) m += seg(a, b, "late");
    if (said.package && said.package.since >= start && live && !past.some((e) => e.kind === "package" && Math.abs(e.on - said.package.since) <= SNAP)) m += `<div class="dot was" style="left:${X(said.package.since)}"></div>`;
    this._dots = [];
    let small = "", shown = null; // (the dots lie over the pictures: one beside a visit is not hidden by it)
    const mark = (px, of) => { // of: the things that stand there, oldest first
      const l = of.filter((i) => has[i]), mine = of.some((i) => past[i].key === this._held) && !live;
      if (!this._faces || !l.length) { small += `<div class="dot was came" style="left:${pc(px)}"></div>`; return; }
      const pic = l.map((i) => this._picOf(past[i])).filter(Boolean).pop(); if (mine) shown = this._held;
      m += `<div class="ev face${mine ? " sel held" : ""}" style="left:${px.toFixed(1)}px" data-k="${esc(past[of[0]].key)}">${pic ? `<img src="${esc(pic.url)}" data-pic="${esc(pic.id)}" alt="">` : ""}${of.length > 1 ? `<i>${of.length}</i>` : ""}</div>`;
    };
    if (zoom) past.forEach((e, i) => { if (on(zoom.ev[i])) { this._dots.push({ key: e.key, t: e.on, x: zoom.ev[i] }); mark(zoom.ev[i], [i]); } });
    else for (const g of groups) {
      const n = g.of.length;
      g.of.forEach((i, k) => this._dots.push({ key: past[i].key, t: past[i].on, dot: n > 1 ? g.of.map((j) => past[j].key) : null, x: g.x + (n > 1 ? (k / (n - 1) - 0.5) * DOT : 0) }));
      mark(g.x, g.of);
    }
    m += small;
    for (const s of soon) if (on(at(s.t))) m += `<div class="dot" style="left:${X(s.t)}"></div>`;
    if (!live && now <= end && on(at(now))) m += `<div class="here" style="left:${X(now)}"></div>`; // (now, while another moment is shown: the way back can be seen)
    const names = []; // [from, to] of each name under the line, in px
    if (live && said.tone !== "alarm" && this._drag === null) {
      // The names of what comes next, each under its mark, as many as fit; on a phone that is the first one. Where they
      // stand says that they are next; one that is not on the line has no name on it.
      const size = (t) => t.length * 6.4, first = nx.first;
      const list = [...(first ? soon.filter((s) => s.say === first.say) : []).slice(0, 1), ...soon.filter((s) => s.say !== first?.say && s.t > (soon.find((x) => x.say === first?.say)?.t ?? 0))].map((s) => ({ s, at: s.kind === "set" ? clockWord(s.t, tz, { ...o, ampm: false }) : `around ${clock(about(s.t), tz, { ...o, ampm: false })}`, say: s.say.replace(/^the /, "") }));
      for (const { i, left } of fit(list.map((l) => ({ x: share(l.s.t) * width, width: size(`${l.say} ${l.at}`) })), 0, width)) { const wide = size(`${list[i].say} ${list[i].at}`), right = left + wide >= width - 1; names.push(right ? [width - wide, width] : [left, left + wide]); m += `<div class="name${right || !left ? "" : " mid"}" style="${right ? "right:0" : left ? `left:${(left + wide / 2).toFixed(0)}px` : "left:0"}">${esc(list[i].say)} <s>${esc(list[i].at)}</s></div>`; }
    }
    this._set(root.querySelector(".marks"), m);
    this._swell(shown);
    const f = this._homed ? null : this._finger(width); // (drawn in by now, the knob stands there)
    const free = f === null ? null : this._clearOf(now, f, start, end, width), box = said.package?.since;
    const dot = live ? null : this._dots.find((d) => d.key === this._held), x = f === null ? (dot ? dot.x : at(T)) : this._ride(f, width, [ // (a dot stands clear of now: the ring goes where it is drawn)
      ...this._dots.filter((d) => free(d.t)).map((d) => ({ x: d.x, reach: NEAR })),
      ...[...soon.map((s) => s.t), ...(box >= start ? [box] : [])].map((t) => ({ x: at(t), reach: NEAR })),
      { x: at(now), reach: NEAR },
    ]);
    this._knob(x, width, f !== null || dot ? (shown === null ? "lens small" : "lens") : live && !this._stale ? (open.length ? "late" : "") : "away", f !== null ? "finger" : live ? "now" : dot ? `at ${dot.key}` : "past", zoom);
    this._ends(zoom);
    const hours = o.h12 ? ["6 am", "noon", "6 pm", "midnight"] : ["06:00", "12:00", "18:00", "00:00"];
    if (hourOf(start, tz) === 18) hours.push(...hours.splice(0, 2)); // (in the morning the line begins the evening before)
    // (At rest too: they say which day the line is. An hour gives way to the name that stands on its place, and to now at the line's end.)
    const shut = this._ended && !this._ago && end - now < 60, px = (i) => (i * 21600 * width) / span;
    const under = (t, i) => { const half = t.length * 3.3, a = i ? px(i) - half : 0; return names.some(([b, c]) => a < c + 8 && a + 2 * half > b - 8) || (i > 0 && a + 2 * half > width - (shut ? 34 : 0)); };
    this._set(root.querySelector(".hours"), zoom && zoom.k > 0.5 ? this._under([...this._fine(zoom, width - (shut && this._zoom.last ? 34 : 0), tz, o, () => (o.h12 ? "midnight" : "00:00")), ...(shut && this._zoom.last ? [{ x: width, text: "now" }] : [])], width, 2 * zoom.k - 1)
      : hours.map((t, i) => (under(t, i) ? "" : `<span class="${i ? "" : "first"}" style="left:${((px(i) / width) * 100).toFixed(2)}%${zoom ? `;opacity:${(1 - 2 * zoom.k).toFixed(2)}` : ""}">${t}</span>`)).join("") + (shut ? `<span class="last" style="right:0${zoom ? `;opacity:${(1 - 2 * zoom.k).toFixed(2)}` : ""}">now</span>` : ""));
    const held = live ? null : past.find((e) => e.key === this._held);
    line.setAttribute("aria-valuetext", live && !this._stale ? `Now, ${clock(now, tz, o)}${past.length ? `. ${past.length} ${past.length === 1 ? "thing" : "things"} happened earlier.` : ""}` : held ? caption(held, tz, o).join(", ") : clock(T, tz, o));
  }

  /**
   * The line while a finger rests on it (see _expand): the stretch from z.a to z.b fills it, and the rest has moved off
   * its ends. What would still stand too close to be told apart there gets a place of its own, moved as little as can be
   * (see spread). things: [{ key, t, x }] in order (x: where each is drawn on the whole line); amber: [[from, to]];
   * size: how far things stand apart (apart), from the line's own ends (lead, tail), and from now where now is on the
   * line (now, clear). -> null while the line is whole, else { k: how far it has got (0 to 1), at: the px of a moment,
   * ev: the px of each thing, am: [from, to] px of each stretch of amber, off: whether the line goes on at each end }.
   */
  _stretch(things, amber, { start, end, width, apart, lead, tail, now = null, clear = 0 }) {
    if (this._zoom.on && this._zoom.a < start - 1) this._zoom = toScale(); // (the day has turned)
    const z = this._zoom, u = Math.min(1, Math.max(0, (performance.now() - z.at) / GROW)), k = z.on ? ease(u) : 1 - ease(u);
    // (The line has come to end before the stretch does: now is its end, so the stretch moves back to it.)
    if (z.on && k === 1 && z.b > end + 1) { const W = Math.min(z.b - z.a, end - start); z.from = this._map; z.moved = performance.now() - (calm() ? GROW : 0); z.b = end; z.a = end - W; z.last = true; }
    const m = z.from ? Math.min(1, (performance.now() - z.moved) / GROW) : 1, was = m < 1 ? z.from : null; if (!was) z.from = null;
    z.k = k; this._map = null;
    if (u < 1 || was) this._refresh(true);
    else if (!z.on && z.sync) { z.sync = false; setTimeout(() => { if (this._drag !== null && !this._zoom.on) { this._stop = null; this._at = null; this._scrubTo(this._x, performance.now()); } }, 0); } // (moved off the stretch: what is under the finger on the whole line)
    else if (!this._trip && this._reeled && this._reeled.ended !== this._ended) this._refresh(true); // (it stands: now its end can go where it belongs, see _reel)
    if (!k) return null;
    if (z.last && z.on) z.b = end; // (now moves on)
    const { a, b } = z, px = (t) => ((t - start) / Math.max(1, end - start)) * width, wide = (t) => ((t - a) / (b - a)) * width, clip = (t) => Math.min(end, Math.max(start, t));
    // Every place of the line that is kept: the things, both ends of each stretch of amber, and now.
    const pts = [
      ...things.map((e, i) => { const t = clip(e.t), j = amber.findIndex(([p, q]) => t >= p && t <= q); return { t, x: e.x, ev: i, ord: j < 0 ? 0 : 3 * j + 1 }; }),
      ...amber.flatMap(([p, q], j) => [{ t: p, x: px(p), am: j, ord: 3 * j }, { t: q, x: px(q), am: j, ord: 3 * j + 2 }]),
      ...(now === null ? [] : [{ t: now, x: px(now), now: true, ord: 3 * amber.length }]),
    ].sort((p, q) => p.t - q.t || p.ord - q.ord);
    for (const p of pts) p.to = wide(p.t);
    const list = pts.filter((p) => p.t >= a && p.t <= b), is = (p) => p.ev !== undefined, within = (e, m) => e.ord === 3 * m.am + 1;
    // How far each stands from the one before it: two things as asked; a thing beside a stretch of amber clear of it, and
    // one that happened in it well inside (the amber is found on either side of it); the ends of a stretch, and two
    // stretches, far enough to be found. At the line's own ends, and at now, there is room for a thing.
    const gap = (p, q) => (!p ? (a <= start && is(q) ? lead : 0) : !q ? (b >= end && is(p) ? tail : 0) : is(p) && is(q) ? apart : p.now || q.now ? (is(p) || is(q) ? clear : 0) : !is(p) && !is(q) ? (p.am === q.am ? WIDE : 4) : (is(p) ? within(p, q) : within(q, p)) ? apart - 4 : apart / 2);
    if (list.length) {
      const gaps = []; for (let i = 0; i <= list.length; i++) gaps.push(gap(list[i - 1], list[i]));
      // (The last thing keeps clear of the line's own end also when amber runs on behind it.)
      let last = list.length - 1; while (last >= 0 && !is(list[last])) last--;
      if (b >= end && last >= 0 && last < list.length - 1) gaps[last + 1] = Math.max(gaps[last + 1], tail - gaps.slice(last + 2).reduce((p, q) => p + q, 0));
      // (Many things: nearer each other, so that some of the line stays for the time between.)
      const need = gaps.reduce((p, q) => p + q, 0), free = gaps[0] + gaps[gaps.length - 1];
      if (need > FILL * width && need > free) { const cut = Math.max(0, FILL * width - free) / (need - free); for (let i = 1; i < gaps.length - 1; i++) gaps[i] *= cut; }
      const x = z.pin.x * (width / (z.pin.w || width));
      let i = z.pin.key !== undefined ? list.findIndex((p) => is(p) && things[p.ev].key === z.pin.key) : -1;
      if (i < 0 && z.pin.t !== undefined) {
        // A moment: a place of its own between its neighbours. They keep their distance from each other (and from the
        // line's ends), each its share of it by how far it is from the finger, so the finger itself moves nothing.
        i = list.findIndex((p) => p.t > z.pin.t); if (i < 0) i = list.length;
        const g = gaps[i], p = list[i - 1], q = list[i], left = Math.max(0, x - (p ? p.to : 0)), right = Math.max(0, (q ? q.to : width) - x), of = left + right;
        list.splice(i, 0, { t: clip(z.pin.t), x: px(clip(z.pin.t)), to: x }); gaps.splice(i, 1, ...(!p ? [0, Math.max(0, g - x)] : !q ? [Math.max(0, g - (width - x)), 0] : of ? [(g * left) / of, (g * right) / of] : [g / 2, g / 2]));
      }
      spread(list.map((p) => p.to), gaps, width, i >= 0 ? { i, x, tight: TIGHT } : null).forEach((v, j) => { list[j].to = v; });
    }
    const all = [{ t: start, x: 0, to: wide(start) }, ...pts.filter((p) => p.t < a), { t: a, x: px(a), to: 0 }, ...list, { t: b, x: px(b), to: width }, ...pts.filter((p) => p.t > b), { t: end, x: width, to: wide(end) }];
    const ev = [], am = amber.map(() => [0, 0]), xs = [];
    for (const p of all) { const to = was ? place(was.ts, was.xs, p.t) + ease(m) * (p.to - place(was.ts, was.xs, p.t)) : p.to, v = p.x + k * (to - p.x); if (is(p)) ev[p.ev] = v; else if (p.am !== undefined) am[p.am][p.ord % 3 ? 1 : 0] = v; xs.push(Math.max(v, xs.length ? xs[xs.length - 1] : v)); }
    this._map = { ts: all.map((p) => p.t), xs };
    const { ts } = this._map;
    return { k, at: (t) => place(ts, xs, t), ev, am, off: [a > start, b < end] };
  }
  /** The hours under a stretched line, as many as fit, each at its place: { x, text }. day: how midnight is called there. */
  _fine(zoom, width, tz, o, day) {
    const { a, b } = this._zoom, step = [300, 600, 900, 1800, 3600, 7200, 10800, 21600].find((v) => (v / (b - a)) * width >= 62) || 43200, out = [];
    for (let t = midnight(Math.floor(a), tz), n = 0; t <= b && n < 600; t += step, n++) {
      const x = zoom.at(t), l = local(t, tz);
      if (t < a || x < 18 || x > width - 18 || (out.length && x - out[out.length - 1].x < 46)) continue;
      out.push({ x, text: l.mi ? clock(t, tz, { ...o, ampm: false }) : l.h === 0 ? day(l) : !o.h12 ? clock(t, tz, o) : l.h === 12 ? "noon" : `${l.h % 12} ${l.h < 12 ? "am" : "pm"}` });
    }
    return out;
  }
  _under(list, width, seen) { return list.map(({ x, text }) => `<span class="${x >= width ? "last" : ""}" style="${x >= width ? "right:0" : `left:${((x / width) * 100).toFixed(2)}%`};opacity:${seen.toFixed(2)}">${esc(text)}</span>`).join(""); }
  /** Where the finger is on the line, px (null: none is). */
  _finger(width = this._box.width) { return this._drag === null ? null : Math.min(width, Math.max(0, this._x - this._box.left)); }
  /** Where the knob is under a finger (see slide), always on the line. A line that moves back under it does not shake it: things draw it in again as the line comes to stand. */
  _ride(f, width, notches) { const z = this._zoom, x = slide(f, notches), pull = z.on ? 1 : Math.max(0, 1 - z.k * 8); return Math.min(width, Math.max(0, f + (x - f) * pull)); }
  /** Which moments a finger at x may be drawn to: all, but from a stretch of amber only those in it (as _scrubTo reads it). */
  _clearOf(now, x, start, end, width) { const M = this._mapOf(start, end, width), there = moment(M.ts, M.xs, x), on = this._late(now).find(([a, b]) => there >= a && there <= b); return (t) => !on || (t >= on[0] && t <= on[1]); }
  /**
   * The knob stands at what is shown: at now, at a past moment, at the thing that was touched. Under a finger it goes
   * where the finger goes, all along the line, and clicks into place at each thing on its way (see slide); it is a ring
   * then, so what it stands on can be seen. who: what puts it there. When that changes (a finger comes down, or lets
   * go) it moves over, and does not jump. It is not drawn where the stretch does not reach.
   */
  _knob(x, width, how, who, zoom) {
    const knob = this.shadowRoot.querySelector(".knob"), was = this._knobWas, turn = was && was.who !== who && was.width === width && !!knob.animate && !calm(), seen = turn ? parseFloat(getComputedStyle(knob).translate) || 0 : 0, off = how === "gone" || (zoom && (x < -1 || x > width + 1));
    knob.className = `knob${how ? ` ${how}` : ""}`; knob.style.left = `${((x / width) * 100).toFixed(2)}%`; knob.style.opacity = off ? "0" : "";
    if (turn && !off && Math.abs(was.x + seen - x) > 1) knob.animate([{ translate: `${(was.x + seen - x).toFixed(1)}px` }, { translate: "0px" }], { duration: 200, easing: "cubic-bezier(.2,.7,.3,1)" }); // (from where it is seen: a tap ends while it is still on its way)
    this._knobWas = off ? null : { x, who, width };
  }
  /** What is shown (key) grows to its size on the line, and shrinks back when it is let go: nothing there blinks under a finger. */
  _swell(key) {
    const marks = this.shadowRoot.querySelector(".marks"), was = this._swelled, el = key === null ? null : marks.querySelector(".ev.held"), left = el?.style.left;
    if ((was?.key ?? null) === key) { if (was && el) was.left = left; return; } // (on a line that moves it is the same one)
    const size = (e) => getComputedStyle(e).scale, run = (e, from) => { if (e?.animate && from && !calm()) e.animate([{ scale: from }, { scale: size(e) === "none" ? "1" : size(e) }], { duration: 160, easing: "ease-out" }); };
    this._swelled = key === null ? null : { key, left, size: el ? size(el) : "" };
    if (was && was.left === left) return; // (another one behind the same picture)
    if (el) run(el, "1");
    if (was) run([...marks.children].find((e) => e.style.left === was.left && e.classList.contains("ev")), was.size);
  }
  /** What the stretch does to the line: its ends fade where it goes on. */
  _ends(zoom) {
    const marks = this.shadowRoot.querySelector(".marks"), fade = (on) => `${zoom && on ? (26 * zoom.k).toFixed(1) : 0}px`;
    marks.className = zoom ? "marks wide" : "marks";
    marks.style.setProperty("--from", fade(zoom?.off[0])); marks.style.setProperty("--to", fade(zoom?.off[1]));
  }

  /** The trip: from when the last one left until now, and what happened on the way, as pictures in their place. */
  _tripLine(said, now, T, live, o) {
    const root = this.shadowRoot, w = this._world, line = root.querySelector(".line"), tr = this._trip, l = this._events, { start, end } = this._range(now);
    const width = this._box.width || 338, share = (t) => Math.min(1, Math.max(0, (t - start) / Math.max(1, end - start))), pc = (x) => `${((Math.min(width + 60, Math.max(-60, x)) / width) * 100).toFixed(2)}%`;
    const open = live ? [...said.loose, ...said.alarm].filter((x) => x.since !== null) : [], amber = this._amber(now, open.length > 0, end);
    const room = width - 24, chosen = l.length ? this._chosen() : -1, ring = chosen >= 0 && l.length > 1 && live && (this._pick !== null || said.tone === "calm"), groups = gather(l.map((e) => share(e.t) * width), room, PIC);
    // Under a finger that rests the line is stretched (see _stretch): `at` is where a moment stands on it, in px.
    const home = []; for (const g of groups) for (const i of g.of) home[i] = g.x;
    const zoom = this._stretch(l.map((e, i) => ({ key: e.key, t: e.t, x: home[i] })), amber, { start, end, width, apart: APART, lead: PIC / 2, tail: PIC / 2 + 24 }), at = zoom ? zoom.at : (t) => share(t) * width;
    const seg = (x, y, cls) => (y > -20 && x < width + 20 ? `<div class="seg ${cls}" style="left:${pc(x)};width:calc(${pc(y)} - ${pc(x)})"></div>` : "");
    let m = `<div class="track"></div><div class="seg out" style="left:0;width:100%"></div>`;
    for (const e of l) if (e.kind === "entry") m += seg(at(e.t), at(e.end), "guest"); // (someone was in the house: thicker, as the day is while somebody is home)
    amber.forEach(([a, b], j) => { m += zoom ? seg(...zoom.am[j], "late") : `<div class="seg late" style="left:${pc(at(a))};width:${((share(b) - share(a)) * 100).toFixed(2)}%"></div>`; });
    for (const e of l) if (e.kind === "offline") m += seg(at(e.t), at(e.end), "gap"); // nothing was watching: the line breaks off
    // Where each thing is found: at its picture, those behind one picture side by side on it.
    const seen = (i) => zoom.ev[i] > -PIC / 2 && zoom.ev[i] < width + PIC / 2;
    this._spots = zoom ? l.map((e, i) => ({ key: e.key, t: e.t, x: zoom.ev[i] })).filter((_, i) => seen(i))
      : groups.flatMap((g) => g.of.map((i, k) => ({ key: l[i].key, t: l[i].t, dot: g.of.length > 1 ? g.of.map((j) => l[j].key) : null, x: g.x + (g.of.length > 1 ? (k / (g.of.length - 1) - 0.5) * PIC : 0) })));
    // The knob (see _knob): under the finger, else at what was touched, else at the moment shown.
    const f = this._finger(width), free = f === null ? null : this._clearOf(now, f, start, end, width), held = this._pick !== null && chosen >= 0, spot = chosen < 0 ? 0 : zoom ? zoom.ev[chosen] : home[chosen];
    const reach = f === null ? null : this._reaches();
    const x = f !== null ? this._ride(f, width, [
      ...this._spots.filter((s) => free(s.t)).map((s) => ({ x: s.x, reach: reach.get(s.key) })),
      ...amber.map(([a, b]) => [at(a), at(b)]).filter(([a, b]) => b - a < PIC / 2 && b > 0 && a < width).map(([a, b]) => ({ x: (a + b) / 2, reach: (b - a) / 2 + NEAR })),
      ...(!zoom || this._zoom.last ? [{ x: width, reach: PIC * 0.75 }] : []),
    ]) : held ? spot : at(T);
    // What is shown has a ring at rest. While the knob is a ring there is only that one: what is shown is larger then,
    // and stays as it is until something else is, wherever the finger has got to (see _swell).
    const lens = f !== null || held;
    const seen_ = (e) => e.t <= (this._looked || 0) && !e.going && !e.cleared ? " seen" : "";
    const ev = (px, pic, sel, more, key) => `<div class="ev${pic ? "" : " bare"}${more}${sel ? (lens ? " sel held" : " sel") : ""}" style="left:${px.toFixed(1)}px" data-k="${esc(key)}">${pic ? `<img src="${esc(pic.url)}" data-pic="${esc(pic.id)}" alt="">` : ""}`;
    if (zoom) {
      // Each thing by itself: what was put away first (small dots, under the pictures), then as they happened.
      const put = (i) => !!l[i].cleared;
      for (const i of l.map((_, j) => j).filter(seen).sort((a, b) => put(b) - put(a) || a - b)) { const e = l[i], old = put(i), pic = old ? null : this._picOf(e); m += `${ev(zoom.ev[i], pic, ring && i === chosen, (old ? " old" : !pic && e.kind === "danger" ? " bad" : !pic && e.kind === "offline" ? " hole" : "") + seen_(e), e.key)}</div>`; }
    } else for (const g of groups) {
      const news = g.of.filter((i) => !l[i].cleared), old = !news.length, face = news.map((i) => this._picOf(l[i])).filter(Boolean), pic = face[face.length - 1] || null, n = g.of.length, /* (its newest picture, whichever of them the finger is on: a dot does not change its face) */ count = old ? 0 : news.length || n;
      m += `${ev(g.x, pic, ring && g.of.includes(chosen), (old ? " old" : !pic && g.of.some((i) => l[i].kind === "danger") ? " bad" : !pic && g.of.every((i) => l[i].kind === "offline") ? " hole" : "") + (news.length && news.every((i) => seen_(l[i])) ? " seen" : ""), l[g.of[0]].key)}${count > 1 ? `<i>${count}</i>` : ""}</div>`;
    }
    // At rest: the hour of the thing shown, under its place on the line. (Under a finger the hour is over the sentence.)
    if (live && this._pick === null && chosen >= 0 && said.tone === "calm" && this._drag === null && !this._stale) { const t = label(l[chosen], false, w.tz, { ...o, now })[0].split(" · ")[0], half = t.length * 3.3; m += `<div class="name mid at" style="left:${Math.min(width - half, Math.max(half, home[chosen])).toFixed(0)}px">${esc(t)}</div>`; }
    this._set(root.querySelector(".marks"), m);
    this._swell(lens && ring ? l[chosen].key : null);
    this._knob(x, width, lens ? "lens" : live && !this._stale ? (open.length ? "late" : "") : "away", f !== null ? "finger" : held ? `at ${this._pick}` : live ? "now" : "past", zoom);
    this._ends(zoom);
    // (not live: the line ends at the hour the house was last heard, not at "now")
    const far = this._stale && tr.out ? { ...tr, out: false } : tr;
    this._set(root.querySelector(".hours"), zoom && zoom.k > 0.5
      ? this._under([...this._fine(zoom, width - (this._zoom.last && far.out ? 34 : 0), w.tz, o, (d) => d.weekday.slice(0, 3)), ...(this._zoom.last && far.out ? [{ x: width, text: "now" }] : [])], width, 2 * zoom.k - 1)
      : ends(far, w.tz, { ...o, now }).map((t) => `<span class="${t.at === 0 ? "first" : t.at === 1 ? "last" : ""}" style="${t.at === 1 ? "right:0" : `left:${(t.at * 100).toFixed(1)}%`}${zoom ? `;opacity:${(1 - 2 * zoom.k).toFixed(2)}` : ""}">${esc(t.text)}</span>`).join(""));
    const e = l[chosen];
    line.setAttribute("aria-valuetext", !live ? clock(T, w.tz, o) : e ? label(e, false, w.tz, { ...o, now }).join(", ") : `Now, ${clock(now, w.tz, o)}`);
  }

  /** What did not happen, and why (see didnt): asked when what was checked is opened, and anew while it stays open. A moment later it leads the list: it is what a finger came for, and a low screen shows the first lines only. */
  _unsaid(said, now, off) {
    const x = (this._why ||= { at: 0, rows: [], busy: false, open: false }), w = this._world, open = this._view.open === "checked", fresh = open && !x.open;
    x.open = open;
    if (!open || off || said.tone === "alarm") return;
    if (fresh && now - x.at > 30) x.rows = []; // (what was so a while ago is not shown first)
    if (!x.busy && now - x.at > 30) {
      x.busy = true;
      didnt(this._hass, w, { now, loose: said.loose, home: !said.away, guarded: said.guarded, h12: w.opts.h24 !== true }).catch(() => []).then((rows) => { x.busy = false; x.at = Date.now() / 1000; if (rows.length || x.rows.length) { x.rows = rows; this._refresh(); } });
    }
    said.didnt = x.rows.filter((r) => still(w, r, now, this._hass.states));
  }
  _missing(said) { return (said.didnt || []).map((d) => `<li class="${d.no ? "no" : ""}"><em>${d.no ? "!" : "·"}</em><span>${this._bits([{ t: d.what, k: d.key, no: d.no }, `${d.text}${d.why ? `: ${d.why}` : ""}`], !this._stale)}</span></li>`).join(""); }
  /** "All is well." unfolded: what was looked at, and what it showed. apart: what did not happen is put where the look wants it. */
  _checked(said, apart = false) {
    const live = !this._stale; // (as it stood: read, not used)
    let h = `<ul class="list">${apart ? "" : this._missing(said)}`;
    // Who is home and how warm it is stand over the sentence; what is on, under it; and what is watched is counted in the
    // rows themselves. What is left: the doors, the sensors, and whether anything is on that should not be.
    if (said.people && (!said.who || /^\d/.test(said.who))) h += `<li><em>·</em><span>${esc(said.people)}</span></li>`;
    for (const r of said.checked) {
      if (r.name === "Inside" || r.name === "Seen" || (r.name === "In order" && !r.ok && !r.more?.length)) continue; // (what is not in order is the sentence)
      h += `<li class="${r.ok ? "" : "no"}"><em>${r.blind ? "?" : r.ok ? "✓" : "!"}</em><span>${this._bits(r.parts || [r.ok ? cap(r.text) : { t: cap(r.text), no: true }], live)}</span></li>`;
      for (const a of r.more || []) h += `<li><em>·</em><span>${live ? `<button class="u" data-act="word" data-k="${esc(a.key)}">${esc(cap(a.text))}</button>` : esc(cap(a.text))}</span></li>`;
    }
    if (said.later) h += `<li><em>·</em><span>${this._bits(said.wait, live)}</span></li>`;
    for (const n of this._trip ? [...(this._moved?.notes || []), ...(this._own?.notes || [])] : []) h += `<li><em>≈</em><span>${tied(esc(n))}</span></li>`; // movement that was left out of the trip, and why
    if (this._doubt === "starting") h += `<li><em>?</em><span>Home Assistant is still starting.</span></li>`; // (why it only seems)
    // The history is not read (again) yet: it is being read, or it failed and is asked again, by itself and by a tap.
    // (A home that keeps none has nothing to wait for, and no row.)
    if (!this._none && (!this._past || this._owed) && live) h += `<li><em>?</em><span>${this._loading || !this._failed ? "The home’s history is still being read." : `The home’s history could not be read. <button class="u" data-act="again">Read it again</button>`}</span></li>`;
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
    el._html = html;
    if (!el.firstChild) el.innerHTML = html; else { (mold ||= document.createElement("template")).innerHTML = html; patch(el, mold.content); }
    if (key) for (const b of el.querySelectorAll("[data-act]")) if (b.dataset.act === key[0] && b.dataset.k === key[1]) { b.focus(); break; }
  }

  // ---- acting -----------------------------------------------------------------------------------------------------
  _click(e) {
    const b = e.composedPath().find((n) => n.dataset && n.dataset.act);
    if (!b || !this._world) return;
    const act = b.dataset.act, k = b.dataset.k || "", v = this._view, hass = this._hass, w = this._world, now = Date.now() / 1000, said = this._said;
    if (this._scrub !== null && !["now", "do", "seen", "event", "open"].includes(act)) return; // the past and the future have only their own button, and the mark that is held
    if (act === "now") { this._letGo(0); return; }
    if (this._stale && !["proof", "again"].includes(act)) return; // a screen that is not live is read, not used
    if (act === "again") { this._fails = 0; this._read(); return this._refresh(); }
    // What acts or hides a thing waits for the screen to settle.
    if (!this._settled(performance.now()) && !["word", "proof", "open", "less", "more"].includes(act)) return;
    if (act === "seen" && performance.now() - this._goAt < SNAP) return; // (it stands where "Back" and "Close" stood: a second tap there puts nothing away)
    if (act === "seen" && said?.package) { this._boxed = Math.max(this._boxed || 0, Math.ceil(this._newest(said))); try { localStorage.setItem(BOXED, String(this._boxed)); } catch (_) { /* for this screen only */ } }
    if (act === "seen" && !this._trip) { /* (at home: only the picture of the package) */ }
    else if (act === "seen" && this._trip.out) { this._cleared = Math.max(this._cleared || 0, ...this._news.map((e) => (e.old ? now : Math.max(e.t, e.end || 0)))); this._pick = null; try { localStorage.setItem(CLEARED, String(this._cleared)); } catch (_) { /* for this screen only */ } } // away: what was seen is put away, the trip goes on (for every device: see _outing)
    else if (act === "seen") { this._shut = this._trip?.to || 0; try { localStorage.setItem(SEEN, String(this._shut)); } catch (_) { /* for this screen only */ } }
    else if (act === "event") { const e = this._scrub !== null ? this._marks.find((m) => m.key === (k || this._held)) : this._events.find((x) => x.key === k) || this._events[this._chosen()]; if (e) this._go(e.path); return; }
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
    else if (act === "always" && performance.now() - this._goAt < SNAP) return; // (it stands where "Snooze" stood: a second tap there does not make it last)
    else if (act === "always") return this._teachIt(this._store.normal(hass, k, band(hourOf(now, w.tz)), now), `${v.more?.[3] || "It is"} always snoozed ${{ n: "at night", d: "by day", e: "in the evening" }[band(hourOf(now, w.tz))]}, while someone is home.`);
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
  _note(text, more = null) { const v = this._view; v.note = text; v.more = more; clearTimeout(this._noteT); this._noteT = setTimeout(() => { v.note = ""; v.more = null; this._refresh(); }, more ? 15000 : 8000); this._refresh(); } // (one that asks something stays longer)
  /** One call of a fix, as a service of Home Assistant. */
  _call(c) {
    const hass = this._hass, u = this._world.byKey.get(c.key), e = c.entity;
    if (c.how === "on") return c.scene ? hass.callService("scene", "turn_on", { entity_id: c.scene }) : hass.callService("light", "turn_on", { entity_id: c.lamps });
    if (c.how === "lock") return hass.callService("lock", "lock", { entity_id: e });
    if (c.how === "shut") return e.startsWith("valve.") ? hass.callService("valve", "close_valve", { entity_id: e }) : hass.callService("homeassistant", "turn_off", { entity_id: e });
    if (c.how === "close") return e.startsWith("valve.") ? hass.callService("valve", "close_valve", { entity_id: e }) : hass.callService("cover", "close_cover", { entity_id: e });
    if (c.how === "off" && u && (u.kind === "lights" || u.kind === "light")) {
      const on = u.ents.filter((x) => isOn(x, hass.states[x]?.state));
      return on.length ? hass.callService("light", "turn_off", { entity_id: on }) : Promise.resolve();
    }
    if (c.how === "off" && e.startsWith("climate.")) return (hass.states[e]?.attributes?.hvac_modes || []).includes("off") ? hass.callService("climate", "set_hvac_mode", { entity_id: e, hvac_mode: "off" }) : hass.callService("climate", "turn_off", { entity_id: e });
    if (c.how === "off") return hass.callService("media_player", "turn_off", { entity_id: e });
    if (c.how === "pause" && e.startsWith("vacuum.")) return hass.callService("vacuum", "pause", { entity_id: e });
    if (c.how === "pause") return hass.callService("media_player", "media_pause", { entity_id: e });
    if (c.how === "play") return hass.callService("media_player", "media_play", { entity_id: e });
    if (c.how === "stop") return hass.callService("media_player", "media_stop", { entity_id: e });
    if (c.how === "dock") return hass.callService("vacuum", "return_to_base", { entity_id: e });
    return Promise.reject(new Error("unknown"));
  }
  /**
   * A fix. Every call goes out at once (the lights are off while the lock still turns), and the button says what it is
   * doing until the home's own states show it done. A call that never answers holds nothing up: each has its patience,
   * counted from the tap and anew from its answer, and then the button is there again.
   */
  _run(calls) {
    const v = this._view, w = this._world, t = performance.now(), x = { calls: calls.map((c) => ({ ...c, until: t + patience([c]) * 1000 })) };
    v.armed = null; v.note = ""; v.more = null; v.waits.push(x);
    for (const c of x.calls) {
      // A light or TV that falls silent on being switched off has answered: it leaves the sentence at once.
      const u = w.byKey.get(c.key); if (u && c.how !== "on") w.pressed(u, Date.now() / 1000);
      Promise.resolve().then(() => this._call(c)).then(() => { c.until = performance.now() + patience([c]) * 1000; }, () => {
        c.failed = true;
        // A lock that wants its code: Home Assistant's own dialog asks for it.
        if (c.how === "lock" && v.waits.includes(x) && this._hass.states[c.entity]?.attributes?.code_format) { c.code = true; this._fire("hass-more-info", { entityId: c.entity }); }
      }).then(() => { this._checkWait(); this._refresh(); });
    }
    this._refresh();
  }
  /** Sent is not done. What is under way is said once: when the home's own states show it done, or when its patience is over. */
  _checkWait() {
    const v = this._view, w = this._world, t = performance.now();
    clearTimeout(this._waitT);
    if (!w || !v.waits.length) return;
    let next = Infinity;
    for (const x of v.waits.slice()) {
      const end = () => { v.waits = v.waits.filter((y) => y !== x); this._goAt = t; }; // (its button is new under the finger)
      if (x.move) {
        const m = (this._moves || []).find((o) => o.entity === x.move), ran = !!m && (x.done || m.runs.some((r) => r > x.last));
        if (m && !ran && !x.failed && t < x.until) { next = Math.min(next, x.until); continue; }
        end();
        if (ran) this._toNow();
        if (m) this._note(ran ? `${cap(m.name)}: started.` : `${cap(m.name)} did not start.`);
        continue;
      }
      const left = x.calls.filter((c) => !c.failed && !did(c, w, this._hass.states)), wait = left.filter((c) => t < c.until);
      if (wait.length) { next = Math.min(next, ...wait.map((c) => c.until)); continue; }
      end();
      const bad = x.calls.filter((c) => c.failed || left.includes(c));
      this._note(!bad.length ? `${outcome(x.calls, true)}, ${clock(Date.now() / 1000, w.tz, { h12: w.opts.h24 !== true, ampm: false })}.` : bad.length === 1 && bad[0].code ? `${bare(bad[0].name)} asks for its code.` : `${outcome(bad, false)}.`);
    }
    if (next < Infinity) this._waitT = setTimeout(() => { this._checkWait(); this._refresh(); }, next - t + 50);
  }
  /** What a button is doing right now, as its word ("Locking…"). "": nothing it would send is under way. */
  _doing(k) {
    for (const x of this._view.waits) {
      if (x.move) { if (k.move === x.move) return "Starting…"; continue; }
      const mine = (k.calls || []).filter((c) => x.calls.some((o) => o.entity === c.entity && o.how === c.how && !o.failed && !did(o, this._world, this._hass.states)));
      if (mine.length) return doing(mine);
    }
    return "";
  }
  /** Has the screen held still long enough for a tap to mean what it now shows. */
  _settled(t) { return t - this._goAt >= SETTLE; }
  _id(k) { return JSON.stringify([k.label, k.calls || k.move || k.act]); }
  /** One of the buttons. What locks, closes or starts something asks once more, and only for exactly what it showed. */
  _press(i) {
    const v = this._view, k = this._keys[i], t = performance.now(), now = Date.now() / 1000, hass = this._hass, w = this._world;
    if (!k || hass.connected === false || this._stale || this._doing(k)) return;
    if (k.act === "package") return this._open("package");
    if (k.act === "flag") return this._teachIt(this._store.flag(hass, v.sel, now), "");
    if (k.act === "fine") {
      const night = isNight(now, w.tz), h = hourOf(now, w.tz), day = midnight(now, w.tz), key = v.sel;
      const until = night ? wall(h < 6 ? day : nextDay(day, w.tz), 6 * 3600, w.tz) : wall(day, 17 * 3600, w.tz);
      return this._teachIt(this._store.hush(hass, key, now, until), `${k.what} snoozed until ${wakes(night, w.opts.h24 !== true)}.`, k.always ? ["always", k.always, key, k.what] : null);
    }
    if (k.ask) {
      const id = this._id(k);
      if (v.armed !== id) { v.armed = id; v.note = ""; v.more = null; this._armedAt = t; clearTimeout(this._armT); this._armT = setTimeout(() => { v.armed = null; this._refresh(); }, 6000); if (this._scrub !== null) this._letGo(); return this._refresh(); }
      if (t - this._armedAt < CONFIRM) return;
    }
    return k.move ? this._move(k.move) : this._run(k.calls);
  }

  // The thermostat: each tap moves the number, and what it stands at a moment after the last tap is sent. The number
  // asked for is shown until the thermostat's own target moves.
  _temp(step) { const t = this._view.temp; return t && t.entity === step.entity && t.side === step.side && t.air === !!step.air && !(t.sent && step.value !== t.from) ? t.value : step.value; }
  /** The number as the thing itself has it now: a thermostat's target, a bed's degrees or its air. */
  _stepNow(t) { return this._world.byKey.get(t.entity)?.kind === "bed" ? bedStep(this._hass, t.entity, t.side) : stepper(this._hass, t.entity, t.side); }
  _step(by) {
    const v = this._view, s = this._one(this._said, Date.now() / 1000)?.step;
    if (!s || this._hass.connected === false || this._stale) return;
    const value = Math.round(Math.min(s.max, Math.max(s.min, this._temp(s) + by * s.step)) * 100) / 100, was = v.temp && v.temp.entity === s.entity && v.temp.side === s.side && v.temp.air === !!s.air ? v.temp : null;
    clearTimeout(v.temp?.timer);
    // asked: the number last sent, which may still be on its way to a thermostat that reads as before.
    v.temp = { entity: s.entity, side: s.side, air: !!s.air, value, asked: was?.sent ? was.value : was?.asked, at: performance.now(), timer: setTimeout(() => this._sendTemp(), 900) };
    this._refresh();
  }
  _sendTemp() {
    const v = this._view, t = v.temp, hass = this._hass;
    if (!t || t.sent) return;
    clearTimeout(t.timer); t.sent = true;
    const what = this._world.byKey.get(t.entity)?.kind === "bed" ? "bed" : "thermostat", sign = t.air ? " %" : "°";
    const s = this._stepNow(t), lost = () => { if (v.temp !== t) return; clearTimeout(t.timer); v.temp = null; this._note(`That did not reach the ${what}.`); };
    if (!s || s.side !== t.side || !!s.air !== t.air) return lost(); // switched off, silent, or doing something else, since the tap
    if (s.value === t.value && (t.asked === undefined || t.asked === t.value)) { v.temp = null; return this._refresh(); } // it is there already
    t.from = s.value;
    // In Auto the two targets go together, as thermostats take them.
    const to = t.side ? { target_temp_low: t.side === "low" ? t.value : s.low, target_temp_high: t.side === "high" ? t.value : s.high } : { temperature: t.value };
    // A bed's air goes by the name the bed has for that much of it ("45%").
    const air = t.air && (hass.states[t.entity]?.attributes?.fan_modes || []).find((m) => parseInt(m, 10) === t.value);
    if (t.air && !air) return lost();
    Promise.resolve().then(() => (t.air ? hass.callService("climate", "set_fan_mode", { entity_id: t.entity, fan_mode: air }) : hass.callService("climate", "set_temperature", { entity_id: t.entity, ...to }))).catch(lost);
    // Sent is not done: twelve seconds after the last tap the thermostat's own target says whether it took the number.
    // (Whether or not the call has answered by then: one that never does holds nothing up.)
    t.timer = setTimeout(() => {
      if (v.temp !== t) return;
      const now = this._stepNow(t);
      v.temp = null;
      if (now && now.side === t.side && !!now.air === t.air && now.value === t.from && now.value !== t.value) this._note(`The ${what} stayed at ${now.value}${sign}.`); else this._refresh();
    }, Math.max(0, 12000 - (performance.now() - t.at)));
  }
  /**
   * A move of the household, started from the card: only from the opened offer, never from the first tap. Started is
   * when its call answers, or when the thing's own state says it ran (noteRuns); a call that never answers holds nothing up.
   */
  _move(entity) {
    const v = this._view, hass = this._hass, m = (this._moves || []).find((x) => x.entity === entity);
    if (!m || hass.connected === false || this._stale || !hass.states[entity]) return;
    const d = entity.split(".")[0], press = d === "button" || d === "input_button", x = { move: entity, last: Math.max(0, ...m.runs), until: performance.now() + 12000 }; // (last: its newest start so far)
    v.armed = null; v.note = ""; v.more = null; v.waits.push(x);
    // (A player that can play is set playing: what it held last. One that is off, or cannot, is switched on.)
    const play = d === "media_player" && hass.states[entity].state !== "off" && (+hass.states[entity].attributes?.supported_features || 0) & 16384;
    Promise.resolve().then(() => (d === "script" || d === "scene" ? hass.callService(d, "turn_on", { entity_id: entity }) : press ? hass.callService(d, "press", { entity_id: entity }) : play ? hass.callService("media_player", "media_play", { entity_id: entity }) : hass.callService("homeassistant", "turn_on", { entity_id: entity })))
      .then(() => { const now = Date.now() / 1000, runs = (this._moves || []).find((o) => o.entity === entity)?.runs; x.done = true; if (runs && !runs.some((r) => Math.abs(r - now) < 5)) runs.push(now); }, () => { x.failed = true; })
      .then(() => { this._checkWait(); this._refresh(); });
    this._refresh();
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, SimpleStatusCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG)) window.customCards.push({ type: TAG, name: "Simple Status", description: "The state of the home as one sentence, one button and one line for the day.", preview: false, documentationURL: "https://github.com/papptronix/ha-simple-status" });
console.info(`%c SIMPLE STATUS %c ${VERSION} `, "background:#1D1B18;color:#F2C14E;font-weight:700", "background:#F2C14E;color:#1D1B18");
