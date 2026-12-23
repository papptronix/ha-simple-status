// HA Simple Status: the state of a home as one sentence, one button and one line for the day.
// The card reads what Home Assistant hands every card, and the recorder's last ten days; all it says is built in
// the browser from those (engine: world, usual, facts, say, next).
import { clock, clockWord, hourOf, midnight, nextDay, since, wall } from "./clock.js";
import { homeOf, keepUp, learnMoves, load, noteRuns, watched } from "./data.js";
import { band, upkeep } from "./facts.js";
import { about, inSentence, next, today } from "./next.js";
import { cap, say, text } from "./say.js";
import { clean, inRooms } from "./options.js";
import { code, Store } from "./store.js";
import { STYLES } from "./styles.js";
import { isOn } from "./world.js";

export const VERSION = typeof __VERSION__ === "string" ? __VERSION__ : "dev"; // (the build puts the number in)
const TAG = "simple-status-card";
const esc = (s) => String(s ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
const words = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const bare = (name) => cap(String(name).replace(/^the /, ""));
const isEntity = (k) => typeof k === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(k);
const ON_WORD = { unlocked: "unlocked", open: "open", lit: "on", tv: "on", speaker: "playing", running: "running" };
const IT = { lock: "Lock it", close: "Close it", off: "Turn it off", pause: "Pause it", stop: "Stop it", dock: "Send it home" };
const SETTLE = 400, CONFIRM = 550; // ms: a tap does not count right after the screen changed, nor a second tap right after the first
const ours = (p) => typeof p === "string" && /^\/(?![\/\\])/.test(p); // a path of this Home Assistant: not "//host" nor "/\host", which browsers read as another site

const LABEL = { theme: "Look", height: "Height", exclude: "Leave these out", may_be_offline: "Labels of things that may be offline", water_valve: "Main water valve", low_battery: "Mention a battery at or under", learn_moves: "Suggest what is started by hand every evening", hush: "Helper for “Leave it”", normal: "Helper for “This is normal here”" };
const HELP = { height: "A CSS length, such as 600px", exclude: "Entity ids. * stands for anything: camera.*_snapshot", water_valve: "Offered as “Shut off the water” when a leak sensor is wet", hush: "Two text helpers, 255 characters long, and both are needed. Without them each device remembers for itself" };

class SimpleStatusCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._view = { open: null, offer: null, armed: null, armedOne: null, busy: false, note: "" };
    this._scrub = null; this._sig = null; this._goAt = 0; this._panelAt = 0; this._openSig = null; this._armedAt = 0; this._offerAt = 0;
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
    if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("HA Simple Status: the card's options must be a list of settings (or nothing at all).");
    this._opts = clean(config);
    this._store = new Store(this._opts.store);
    this._world = null; this._moves = null; this._movesAt = 0; this._learning = null; this._error = ""; this._teachStamp = null; this._trail = null;
    this._build();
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

  connectedCallback() {
    clearInterval(this._timer);
    this._timer = setInterval(() => this._tick(), 30000);
    document.addEventListener("visibilitychange", this._vis);
    this._goAt = performance.now(); this._sig = null; // back on the view: the screen is new under the finger
    if (this._world) this._tick();
  }
  disconnectedCallback() {
    clearInterval(this._timer); clearTimeout(this._rl); clearTimeout(this._back); clearTimeout(this._armT); clearTimeout(this._noteT);
    document.removeEventListener("visibilitychange", this._vis);
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; }
    // What those timers would have put back: on return the card shows now, live, with nothing armed or offered.
    const v = this._view;
    this._scrub = null; this._drag = null; v.armed = null; v.armedOne = null; v.offer = null; v.note = "";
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
      const r = await load(hass, opts, now);
      if (opts.exclude !== this._opts.exclude) { this._again = true; return; } // the options changed meanwhile
      this._world = r.world; this._found = r.found; this._past = r.past; this._watch = watched(r.found, opts); this._loadedAt = now; this._trail = null; this._error = "";
      keepUp(this._world, this._hass, hass.states, this._watch); // what changed while the history was read
      // A guard that is not there guards for good (it may only be misspelled): said once, where a person setting the card up looks.
      for (const p of opts.protect || []) if (!this._hass.states[p.entity] && !(this._warned ||= new Set()).has(p.entity)) { this._warned.add(p.entity); console.warn(`HA Simple Status: the protect entity ${p.entity} is not in this home, so nothing is switched in ${(p.areas || []).join(", ") || "its rooms"}.`); }
      for (const a of missing) if (!(this._warned ||= new Set()).has(a)) { this._warned.add(a); console.warn(`HA Simple Status: there is no area ${JSON.stringify(a)} in this home (protect, motion).`); }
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
    this._raf = requestAnimationFrame(() => { this._raf = 0; try { this._render(); } catch (e) { console.error("HA Simple Status", e); } });
  }

  // ---- the page ---------------------------------------------------------------------------------------------------
  _build() {
    const root = this.shadowRoot;
    if (!root.querySelector("ha-card")) {
      root.innerHTML = `<style>${STYLES}</style><ha-card><div class="screen"><div class="top" aria-live="polite"></div><div class="grow"></div><div class="foot"></div>
        <div class="line" role="slider" tabindex="0" aria-label="The day. Drag back to see what happened, forward to see what comes next."><div class="marks"></div><div class="knob"></div><div class="hours"></div></div></div></ha-card>`;
      root.addEventListener("click", (e) => this._click(e));
      const line = root.querySelector(".line");
      line.addEventListener("pointerdown", (e) => { if (!this._world || (e.button !== undefined && e.button > 0)) return; try { line.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } this._drag = e.pointerId; this._scrubTo(e.clientX); });
      line.addEventListener("pointermove", (e) => { if (this._drag === e.pointerId) this._scrubTo(e.clientX); });
      const end = (e) => { if (this._drag !== e.pointerId) return; this._drag = null; this._letGo(1800); };
      line.addEventListener("pointerup", end); line.addEventListener("pointercancel", end);
      line.addEventListener("keydown", (e) => {
        if (!this._world) return;
        const now = Date.now() / 1000, start = this._dayStart(now), at = this._scrub ?? Math.round((now - start) / 300) * 300 + start;
        const to = e.key === "ArrowLeft" ? at - 900 : e.key === "ArrowRight" ? at + 900 : e.key === "Home" ? start : e.key === "End" ? start + 86400 : null;
        if (e.key === "Escape") { this._letGo(0); return; }
        if (to === null) return;
        e.preventDefault();
        this._scrub = Math.min(start + 86400, Math.max(start, to)); this._letGo(8000); this._refresh();
      });
    }
    const card = root.querySelector("ha-card");
    if (this._opts.height) card.style.setProperty("--simple-status-height", this._opts.height); else card.style.removeProperty("--simple-status-height");
  }
  _dayStart(now) { const tz = this._world.tz, day = midnight(now, tz), six = wall(day, 6 * 3600, tz); return six <= now ? six : wall(midnight(day - 7200, tz), 6 * 3600, tz); } // the line runs from 6 AM, for 24 hours
  _scrubTo(x) {
    const r = this.shadowRoot.querySelector(".line").getBoundingClientRect(), now = Date.now() / 1000, start = this._dayStart(now);
    if (!r.width) return;
    const T = start + Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * 288) * 300;
    clearTimeout(this._back);
    this._scrub = Math.abs(T - now) < 300 ? null : T;
    this._refresh();
  }
  _letGo(after) { clearTimeout(this._back); this._back = setTimeout(() => { this._scrub = null; this._refresh(); }, after); }

  /** The marks behind now: where a loose end began (amber), where someone came or went (grey). */
  _marks(now) {
    const w = this._world, start = this._dayStart(now);
    if (!this._trail || this._trail.start !== start) this._trail = { start, upto: Math.max(start, w.start + 300), marks: [], loose: null, home: null };
    const tr = this._trail;
    for (let T = tr.upto, n = 0; T <= now && n < 300; T += 300, n++) {
      const s = say(w, T, { teach: this._teach }), keys = new Set([...s.loose.map((l) => l.key), ...s.alarm.map((a) => a.key)]);
      if (tr.loose) {
        if ([...keys].some((k) => !tr.loose.has(k))) tr.marks.push({ t: T, hot: true });
        else if (s.home !== tr.home) tr.marks.push({ t: T, hot: false });
      }
      tr.loose = keys; tr.home = s.home; tr.upto = T + 300;
    }
    return tr.marks;
  }

  _parts(parts, how) {
    return parts.map((p) => {
      if (typeof p === "string") return esc(p);
      if (how === "hero") return p.m ? `<button class="w" data-act="word" data-k="${esc(p.k)}">${esc(p.t)}</button>` : esc(p.t);
      if (how === "then") return p.m ? `<span class="w">${esc(p.t)}</span>` : esc(p.t);
      if (typeof p.k === "string" && p.k.startsWith("move:")) return `<button class="o" data-act="offer" data-k="${esc(p.k.slice(5))}">${esc(p.t)}</button>`;
      if (p.k === "package" ? !!this._world.opts.package?.path : isEntity(p.k)) return `<button class="o" data-act="open" data-k="${esc(p.k)}">${esc(p.t)}</button>`;
      return `<b>${esc(p.t)}</b>`;
    }).join("");
  }

  _render() {
    const root = this.shadowRoot, card = root.querySelector("ha-card"), hass = this._hass, w = this._world;
    if (!card || !hass) return;
    const top = root.querySelector(".top"), foot = root.querySelector(".foot"), line = root.querySelector(".line");
    const dark = this._opts.theme === "auto" ? !!hass.themes?.darkMode : this._opts.theme === "night";
    if (!w) {
      card.className = dark ? "night" : "";
      line.style.visibility = "hidden";
      this._set(top, this._error ? `<div class="when"><span class="lamp off"></span>HA Simple Status</div><p class="why">This home could not be read: ${esc(this._error)}</p>` : `<div class="when"><span class="lamp"></span>Reading the house</div>`);
      return;
    }
    line.style.visibility = "";
    const now = Date.now() / 1000, v = this._view, h12 = w.opts.h24 !== true, o = { h12 };
    if (now - w.now > 1) w.tick(now);
    const stamp = this._store.stamp(hass);
    if (stamp !== this._teachStamp) { this._teachStamp = stamp; this._teach = this._store.read(hass, [...w.units.map((u) => u.key), ...(this._moves || []).map((m) => m.entity)]); this._trail = null; }
    const live = this._scrub === null, T = live ? now : this._scrub, off = hass.connected === false;
    if (!live) this._sig = null; // the button is gone while the past or the future is shown; it comes back as new
    const said = say(w, Math.min(T, now), { live, teach: this._teach, upkeep: live ? upkeep(homeOf(hass), this._found, w.opts) : [] });
    const nx = next(w, now, { schedule: w.opts.schedule, found: this._moves || [], skip: this._teach.skip, h12 });
    if (live) this._said = said;
    this._next = nx;

    let html = "", feet = "";
    if (!live && T > now) {
      // What the home will do, or what the people here usually do, at about the time under the finger.
      const near = nx.soon.filter((s) => Math.abs(s.t - T) <= 1200).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0], after = nx.soon.find((s) => s.t > T);
      const nights = (t) => (hourOf(t, w.tz) >= 17 || hourOf(t, w.tz) < 6 ? "nights" : "days");
      const tell = (s) => (s.kind === "set" ? `At ${clockWord(s.t, w.tz, o)}, ${s.say}.` : s.entity && isEntity(s.entity) && !s.entity.startsWith("person.") ? `Around ${clock(about(s.t), w.tz, o)}, usually: ${s.say}.` : `Around ${clock(about(s.t), w.tz, o)}, ${s.say}.`);
      const proof = (s) => (s.kind === "set" ? "Set in the home’s own schedule." : s.of ? `On ${s.days} of the last ${s.of} ${nights(s.t)}.` : s.days ? `On ${s.days} recent days.` : "");
      html = `<div class="when"><span class="lamp"></span>Later · ${esc(clock(T, w.tz, o))}</div>`;
      if (near) html += `<h1>${esc(tell(near))}</h1><p class="why">${esc(proof(near))}</p>`;
      else if (after) html += `<h1>Nothing is set for ${esc(clock(T, w.tz, o))}.</h1><p class="why">${esc(`Next: ${lower(tell(after))}`)}</p>`;
      else html += `<h1>Nothing more is set.</h1>`;
      feet = `<p class="hint">Let go to come back to now.</p>`;
    } else if (!live) {
      const t = text(said.hero);
      html = `<div class="when"><span class="lamp ${said.tone === "calm" ? "" : said.tone === "alarm" ? "note" : said.tone}"></span>Earlier · ${esc(since(T, now, w.tz, o))}</div>`;
      html += `<h1 class="${t.length > 74 ? "long" : ""}">${this._parts(said.hero, "then")}</h1>`;
      if (said.why) html += `<p class="why">${esc(said.why)}</p>`;
      if (said.body.length) html += `<p class="body">${esc(text(said.body))}</p>`;
      feet = `<p class="hint">Let go to come back to now.</p>`;
    } else {
      html = this._now(said, nx, now, off, o);
      if (!v.open) { // what is opened has the screen to itself
        if (said.later && said.tone !== "alarm") feet += `<p class="later"><s>For later</s>${esc(said.later)}</p>`;
        if (nx.parts.length && said.tone !== "alarm") feet += `<p class="next">${this._parts(nx.parts, "body")}</p>`;
      }
    }
    card.className = [dark ? "night" : "", live && said.tone === "alarm" ? "alarm" : "", live ? "" : "then"].filter(Boolean).join(" ");
    this._set(top, html);
    this._set(foot, feet);

    // The day line.
    const start = this._dayStart(now), X = (t) => `${(Math.min(1, Math.max(0, (t - start) / 86400)) * 100).toFixed(2)}%`;
    let m = `<div class="track"></div>`;
    const sun = hass.states["sun.sun"]?.attributes;
    if (sun) {
      const fit = (iso) => { let t = Date.parse(iso) / 1000; if (!t) return null; while (t >= start + 86400) t -= 86400; while (t < start) t += 86400; return t; };
      const up = fit(sun.next_rising), down = fit(sun.next_setting);
      if (up !== null && down !== null && down > up) m += `<div class="sun" style="left:${X(up)};width:${(((down - up) / 86400) * 100).toFixed(2)}%"></div>`;
    }
    m += `<div class="done" style="width:${X(now)}"></div>`;
    for (const k of this._marks(now)) m += `<div class="tick ${k.hot ? "hot" : ""}" style="left:${X(k.t)}"></div>`;
    for (const s of nx.soon) if (s.t > now + 240 && s.t <= start + 86400) m += `<div class="tick soon" style="left:${X(s.t)}"></div>`;
    this._set(root.querySelector(".marks"), m);
    const knob = root.querySelector(".knob");
    knob.style.left = X(T); knob.className = `knob${live ? "" : " away"}`;
    const hours = h12 ? ["6 am", "noon", "6 pm", "midnight"] : ["06:00", "12:00", "18:00", "00:00"];
    this._set(root.querySelector(".hours"), hours.map((t, i) => `<span class="${i ? "" : "first"}" style="left:${i * 25}%">${t}</span>`).join(""));
    line.setAttribute("aria-valuetext", live ? `Now, ${clock(now, w.tz, o)}` : clock(T, w.tz, o));
  }

  /** The screen for this moment. */
  _now(said, nx, now, off, o) {
    const w = this._world, v = this._view, hero = text(said.hero);
    // What was opened may be gone: a door that is locked now has no panel.
    if (v.open?.startsWith("word:")) { const k = v.open.slice(5); if (!said.loose.some((l) => l.key === k) && !said.aside.some((a) => a.key === k)) v.open = null; }
    if (v.open === "list" && !said.loose.length) v.open = null;
    if (v.open && said.tone === "alarm") v.open = null; // danger has the screen to itself
    const opened = `${v.open}|${v.offer}`;
    if (opened !== this._openSig) { this._openSig = opened; this._panelAt = performance.now(); } // a panel or an offer just opened or closed
    const big = (said.tone === "calm" || said.tone === "alarm") && hero.length <= 24 && !v.open, long = hero.length > 74;
    let h = `<div class="when"><span class="lamp ${off ? "off" : said.tone === "calm" ? "" : said.tone}"></span>${off ? `Not connected · as of ${esc(clock(this._lostAt || now, w.tz, o))}` : esc(said.stamp)}</div>`;
    h += `<h1 class="${big ? "big" : long ? "long" : ""}">${this._parts(said.hero, "hero")}</h1>`;
    if (off) h += `<p class="why">This screen has lost its connection to the house. What it shows is from ${esc(clock(this._lostAt || now, w.tz, o))}.</p>`;
    else if (said.why && !v.open) h += `<p class="why">${esc(said.why)}</p>`;
    if (said.tone === "calm" && !v.open) h += `<button class="proof" data-act="proof" aria-expanded="false">${said.proof.length ? `<span>${esc(said.proof.join(" · "))}</span>` : ""}<i>what was checked ›</i></button>`;
    if (said.clip && !v.open) h += this._clip(said.clip);

    if (v.open === "checked") h += this._checked(said);
    else if (v.open === "list") h += this._list(said);
    else if (v.open) h += this._panel(said, v.open.slice(5), now, o);
    else if (said.body.length) h += `<p class="body">${this._parts(said.body, "body")}</p>`;

    // The one button, and under it at most one quiet line. A tap counts only once the screen under it has settled: what
    // is said, the button and what it would do, and whether it is shown at all (a panel hides it, a scrub too).
    const go = said.go, label = go ? go.label : "";
    const sig = [said.key, label, JSON.stringify(go?.calls || []), v.open && said.tone !== "alarm" ? "hidden" : "", off ? "off" : ""].join("|");
    if (sig !== this._sig) { this._sig = sig; this._goAt = performance.now(); v.armed = null; v.armedOne = null; }
    let d = "";
    if (v.open && said.tone !== "alarm") return v.note ? `${h}<div class="do bare"><div class="does">${esc(v.note)}</div></div>` : h; // what is opened has the screen to itself
    if (go) {
      const armed = v.armed && v.armed === JSON.stringify(go.calls);
      d += `<button class="go${armed ? " armed" : ""}" data-act="go"${v.busy || off ? " disabled" : ""}><span>${esc(armed ? `Tap again to ${lower(go.label)}` : go.label)}</span><i>${go.count > 1 ? `${go.count} things` : go.icon === "play" ? "▶" : ""}</i></button>`;
    }
    const does = [v.note, said.does].filter(Boolean).join(" ");
    if (said.tone === "alarm") {
      d += `<div class="does">${esc(go || said.does ? does : `${does} The house has nothing it can shut off for this.`.trim())} <button class="u" data-act="silence">Silence for 10 minutes</button> · <button class="u" data-act="handled">It’s handled</button></div>`;
    } else {
      if (does) d += `<div class="does">${esc(does)}</div>`;
      const open = v.offer ? (this._moves || []).find((x) => x.entity === v.offer) : null, offer = open || nx.offer;
      if (offer && !off) {
        const night = hourOf(now, w.tz) >= 17 || hourOf(now, w.tz) < 6, name = cap(offer.name);
        if (open) d += `<div class="offer"><b>${esc(name)}</b>${offer.does ? `: ${esc(offer.does)}` : ""}. Started by hand on ${offer.days} of the last ${offer.of} ${night ? "nights" : "days"}, around ${esc(clock(about(wall(midnight(now - 4 * 3600, w.tz), offer.at, w.tz)), w.tz, o))}.<div class="pick"><button class="u" data-act="offer-do" data-k="${esc(offer.entity)}">Do it now</button><button class="u" data-act="offer-skip" data-k="${esc(offer.entity)}">Not ${night ? "tonight" : "today"} · ask again tomorrow</button><button class="u" data-act="offer" data-k="${esc(offer.entity)}">Close</button></div></div>`;
        else d += `<div class="offer">${go ? "Or " : ""}<button class="u" data-act="offer" data-k="${esc(offer.entity)}">${esc(go ? inSentence(name) : name)}</button> · around now on ${offer.days} of the last ${offer.of} ${night ? "nights" : "days"}</div>`;
      }
    }
    if (d) h += `<div class="do${go ? "" : " bare"}">${d}</div>`;
    return h;
  }

  _clip(clip) {
    const pic = this._hass.states[clip.camera]?.attributes?.entity_picture;
    if (!ours(pic)) return ""; // only a picture of this Home Assistant itself
    return `<button class="clip" data-act="open" data-k="package" aria-label="The picture of the package"><img src="${esc(pic)}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"></button>`;
  }

  /** "All is well." unfolded: what was looked at, and what it showed. */
  _checked(said) {
    let h = `<ul class="list">`;
    for (const r of said.checked) {
      h += `<li class="${r.ok ? "" : "no"}"><em>${r.blind ? "?" : r.ok ? "✓" : "!"}</em><b>${esc(r.name)}</b><span>${esc(r.text)}</span></li>`;
      for (const a of r.more || []) h += `<li class="usual"><em>·</em><span><button class="u" data-act="word" data-k="${esc(a.key)}">${esc(cap(a.text))}</button></span></li>`;
    }
    if (said.usual) h += `<li class="usual"><em>≈</em><span>${esc(said.usual)}</span></li>`;
    if (!this._past) h += `<li class="usual"><em>?</em><span>The home’s history could not be read, so nothing is compared with other days.</span></li>`;
    return `${h}</ul><button class="shut" data-act="shut">Close</button>`;
  }
  /** Every loose end, one row each. */
  _list(said) {
    return `<ul class="list">${said.loose.map((l) => `<li class="pick"><button class="row" data-act="word" data-k="${esc(l.key)}"><span><b>${esc(bare(l.name))}</b><span>${esc(l.reason)}</span></span><em>›</em></button></li>`).join("")}</ul><button class="shut" data-act="shut">Close</button>`;
  }
  /** One thing: why it is on the screen, what can be done, and how to tell the card it is fine. */
  _panel(said, k, now, o) {
    const w = this._world, v = this._view, l = said.loose.find((x) => x.key === k), a = said.aside.find((x) => x.key === k), u = w.byKey.get(k);
    const many = u?.kind === "lights", it = many ? "them" : "it", h = hourOf(now, w.tz), night = h >= 17 || h < 6;
    let p = `<div class="panel"><div class="ph"><b>${esc(bare((l || a).name))}</b><button class="x" data-act="shut" aria-label="Close">×</button></div>`;
    if (l) {
      p += `<p>${esc(l.reason)}</p>`;
      const marks = l.usual?.marks || [];
      if (marks.some((x) => x !== null)) p += `<div class="dots" role="img" aria-label="${esc(`${l.usual.on} of the last ${l.usual.days} ${night ? "nights" : "days"} ${ON_WORD[l.group] || "on"} at this hour`)}">${marks.map((x) => `<i class="${x === null ? "na" : x ? "on" : ""}"></i>`).join("")}<span>the last ${marks.length} ${night ? "nights" : "days"} at this hour · filled: ${ON_WORD[l.group] || "on"}</span></div>`;
      if (l.fix) p += `<button class="act${v.armedOne === k ? " armed" : ""}" data-act="fix1" data-k="${esc(k)}"${v.busy ? " disabled" : ""}>${esc(v.armedOne === k ? `Tap again to ${lower((IT[l.fix[0]] || "do it").replace(" it", many ? " them" : " it"))}` : (IT[l.fix[0]] || "Do it").replace(" it", many ? " them" : " it"))}</button>`;
      else p += `<p>The house cannot do this one itself.</p>`;
      if (isEntity(k)) p += `<button class="u" data-act="open" data-k="${esc(k)}">Open its controls</button>`;
      const state = ON_WORD[l.group] || "on", until = night ? "until morning" : "until this evening";
      p += `<ul class="teach"><li><button class="u" data-act="hush30" data-k="${esc(k)}">Not now</button> · ask again in 30 min</li>`;
      p += `<li><button class="u" data-act="hushday" data-k="${esc(k)}">Leave ${it} ${esc(state)} ${night ? "tonight" : "today"}</button> · ${until}</li>`;
      if (l.why !== "away") p += `<li><button class="u" data-act="normal" data-k="${esc(k)}">This is normal here</button> · stop flagging ${it} ${{ n: "at night", d: "by day", e: "in the evening" }[band(h)]}</li>`;
      p += `</ul>`;
    } else {
      p += `<p>${esc(a.alarm ? (a.until ? `Silenced until ${clock(a.until, w.tz, o)}. The sensor still reports it.` : "Marked as handled. It stays here until the sensor is clear again.") : a.how === "hush" ? (a.until ? `Left as ${it === "them" ? "they are" : "it is"} until ${since(a.until, now, w.tz, o).replace(/^yesterday /, "")}.` : `Left as ${it === "them" ? "they are" : "it is"} for now.`) : `Marked as normal here ${{ n: "at night", d: "by day", e: "in the evening" }[band(h)]}.`)}</p>`;
      if (isEntity(k)) p += `<button class="u" data-act="open" data-k="${esc(k)}">Open its controls</button>`;
      p += `<ul class="teach"><li><button class="u" data-act="flag" data-k="${esc(k)}">Flag ${it} again</button> · ${a.alarm ? "show the alarm" : `treat ${it} as a loose end again`}</li></ul>`;
    }
    return `${p}</div>`;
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
    if (!b || !this._world || this._scrub !== null) return;
    const act = b.dataset.act, k = b.dataset.k || "", v = this._view, hass = this._hass, w = this._world, now = Date.now() / 1000, said = this._said;
    const done = () => { this._teachStamp = null; this._refresh(); };
    // Told to the card: the panel closes at once; if the house did not keep it, the panel comes back and says so.
    const teach = (p) => { const was = v.open; v.open = null; Promise.resolve(p).then(done, () => { if (was && v.open === null) v.open = was; done(); this._note("That could not be saved."); }); };
    const settled = this._settled(performance.now());
    if (!settled && ["hush30", "hushday", "normal", "silence", "handled", "offer-skip"].includes(act)) return; // what hides a thing waits for the screen to settle
    if (act === "proof") { v.open = v.open === "checked" ? null : "checked"; v.armed = null; }
    else if (act === "shut") v.open = null;
    else if (act === "word") {
      if (k === "package") return this._open("package");
      v.open = k.startsWith("group:") ? (v.open === "list" ? null : "list") : v.open === `word:${k}` ? null : `word:${k}`;
      v.armedOne = null; v.armed = null;
    }
    else if (act === "open") return this._open(k);
    else if (act === "go") return this._press();
    else if (act === "fix1") return this._fixOne(k);
    else if (act === "hush30") return teach(this._store.hush(hass, k, now, now + 1800));
    else if (act === "hushday") { const h = hourOf(now, w.tz), night = h >= 17 || h < 6, day = midnight(now, w.tz); return teach(this._store.hush(hass, k, now, night ? wall(h < 6 ? day : nextDay(day, w.tz), 6 * 3600, w.tz) : wall(day, 17 * 3600, w.tz))); }
    else if (act === "normal") return teach(this._store.normal(hass, k, band(hourOf(now, w.tz)), now));
    else if (act === "flag") return teach(this._store.flag(hass, k, now));
    else if (act === "silence" || act === "handled") {
      const keys = (said?.alarm || []).map((a) => a.key);
      if (!keys.length) return;
      return teach(this._store.write(hass, (r) => { for (const key of keys) r.hush[code(key)] = { at: Math.floor(now), until: act === "silence" ? Math.round(now + 600) : 0 }; }, now));
    }
    else if (act === "offer") { v.offer = v.offer === k ? null : k; this._offerAt = performance.now(); }
    else if (act === "offer-skip") { v.offer = null; return teach(this._store.skip(hass, k, today(now, w.tz), now)); }
    else if (act === "offer-do") return this._move(k);
    this._refresh();
  }
  _fire(type, detail) { this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail })); }
  _open(k) {
    const path = k === "package" ? this._world.opts.package?.path : null;
    if (k === "package") { if (ours(path)) { history.pushState(null, "", path); window.dispatchEvent(new CustomEvent("location-changed", { bubbles: true, composed: true, detail: { replace: false } })); } return; }
    if (isEntity(k) && this._hass.states[k]) this._fire("hass-more-info", { entityId: k });
  }
  _note(text) { const v = this._view; v.note = text; clearTimeout(this._noteT); this._noteT = setTimeout(() => { v.note = ""; this._refresh(); }, 7000); this._refresh(); }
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
    if (c.how === "pause") return hass.callService("media_player", "media_pause", { entity_id: e });
    if (c.how === "stop") return hass.callService("media_player", "media_stop", { entity_id: e });
    if (c.how === "dock") return hass.callService("vacuum", "return_to_base", { entity_id: e });
    return Promise.reject(new Error("unknown"));
  }
  async _run(calls) {
    const v = this._view, failed = [];
    v.busy = true; v.armed = null; v.armedOne = null; this._refresh();
    let code = null; // a lock that wants its code: Home Assistant's own dialog asks for it
    for (const c of calls) { try { await this._call(c); } catch (_) { failed.push(c.name); if (c.how === "lock" && this._hass.states[c.entity]?.attributes?.code_format) code = c.entity; } }
    v.busy = false;
    if (code) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: code } }));
    this._note(code && failed.length === 1 ? `${cap(failed[0])} asks for its code.` : failed.length ? `That did not work for ${words(failed)}.` : "Sent to the house.");
  }
  /** Has the screen held still long enough for a tap to mean what it now shows: since it last changed, and since a panel or an offer opened. */
  _settled(t) { return t - Math.max(this._goAt, this._panelAt) >= SETTLE; }
  /** The one button. Anything that locks or closes asks once more, and only for exactly what it showed. */
  _press() {
    const v = this._view, go = this._said?.go, t = performance.now();
    if (!go || v.busy || this._hass.connected === false || !this._settled(t)) return;
    if (go.path) return this._open("package");
    const sig = JSON.stringify(go.calls);
    if (go.calls.some((c) => c.ask)) {
      if (v.armed !== sig) { v.armed = sig; this._armedAt = t; clearTimeout(this._armT); this._armT = setTimeout(() => { v.armed = null; this._refresh(); }, 6000); return this._refresh(); }
      if (t - this._armedAt < CONFIRM) return;
    }
    return this._run(go.calls);
  }
  _fixOne(k) {
    const v = this._view, l = this._said?.loose.find((x) => x.key === k), t = performance.now();
    if (!l || !l.fix || v.busy || this._hass.connected === false || !this._settled(t)) return;
    const ask = l.fix[0] === "lock" || l.fix[0] === "close";
    if (ask) {
      if (v.armedOne !== k) { v.armedOne = k; this._armedAt = t; clearTimeout(this._armT); this._armT = setTimeout(() => { v.armedOne = null; this._refresh(); }, 6000); return this._refresh(); }
      if (t - this._armedAt < CONFIRM) return;
    }
    return this._run([{ how: l.fix[0], key: k, entity: l.fix[1], name: l.name }]);
  }
  /** A move of the household, started from the card: only from the opened offer, never from the first tap. */
  async _move(entity) {
    const v = this._view, m = (this._moves || []).find((x) => x.entity === entity);
    if (!m || v.offer !== entity || v.busy || this._hass.connected === false || performance.now() - this._offerAt < CONFIRM || !this._settled(performance.now()) || !this._hass.states[entity]) return;
    const d = entity.split(".")[0], press = d === "button" || d === "input_button";
    v.busy = true; this._refresh();
    try {
      await (d === "script" || d === "scene" ? this._hass.callService(d, "turn_on", { entity_id: entity }) : press ? this._hass.callService(d, "press", { entity_id: entity }) : this._hass.callService("homeassistant", "turn_on", { entity_id: entity }));
      m.runs.push(Date.now() / 1000); v.offer = null; v.busy = false; this._note(`${cap(m.name)}: started.`);
    } catch (_) { v.busy = false; this._note(`${cap(m.name)} did not start.`); }
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, SimpleStatusCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === TAG)) window.customCards.push({ type: TAG, name: "HA Simple Status", description: "The state of the home as one sentence, one button and one line for the day.", preview: false, documentationURL: "https://github.com/papptronix/ha-simple-status" });
console.info(`%c HA SIMPLE STATUS %c ${VERSION} `, "background:#1D1B18;color:#F2C14E;font-weight:700", "background:#F2C14E;color:#1D1B18");
