// Pages. Everything that happened is a page: now is the page that opens, a swipe to the right turns to the
// one before it, a swipe to the left comes back. The dots at the foot are today's line without the line: each stands at its true time, and
// now at its place. A finger that slides along them draws the line out, as it is today. A flick up puts what is new away.
//
import { carry, fresh, letGo, starts, still } from "./flick.js";
const V = `:host([look="pages"])`, R = `:host([look="pages"][ruler])`, G = `:host([look="pages"][paging])`;
export const STYLE = `
/* The page slides from edge to edge, and nothing it slides past makes the page itself wider. */
${G} ha-card { overflow: visible; overflow-x: clip; margin-left: calc(-1 * var(--el, 0px)); margin-right: calc(-1 * var(--er, 0px)); padding-left: var(--el, 0px); padding-right: var(--er, 0px); }
${V} .screen { touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
${G} .wide { will-change: transform; }
${V} .leaf { position: absolute; pointer-events: none; } ${V} .leaf .shot img { animation: none; }
${V} .leaf h1 { opacity: 1; } ${V} .leaf.past h1 { opacity: .82; } ${G} .shot img { animation: none; }

/* The words in the corner are gestures now. They are still there for a keyboard and for VoiceOver. */
:host([look="pages"][own]) .corner, ${V} .corner:not([data-act=seen]) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } :host([look="pages"][own]) .when .corner::after, ${V} .when .corner:not([data-act=seen])::after { content: none; } /* (where a card shares its page nothing is flicked: there "Clear" is a word) */
:host([look="pages"][own][news]) .slot.fill, :host([look="pages"][own][news]:not([open])) .top:not(:has(~ .slot.fill)) { touch-action: none; }
/* The caret turns over where it stands: what opened the list closes it. */
${V} .more.up::before { top: 9px; transform: scaleY(.8) rotate(-135deg); }
${V} .saw b { margin-right: 6px; }

/* The dots, and the line they open into. */
${V} .line { height: 60px; cursor: default; margin-top: 2px; } ${V}[tone="alarm"]:not([past]) .line { height: 6px; pointer-events: none; }
${V} .marks, ${V} .hours { top: -11px; bottom: 11px; } ${V} .knob { margin-top: -11px; }
${V} .marks { opacity: 0; transform: scaleX(.35); transition: opacity .16s, transform .3s cubic-bezier(.2,.8,.2,1); }
${V} .knob { opacity: 0; transition: opacity .16s, top .15s, width .15s, height .15s, margin-left .15s; }
${V} .hours { opacity: 0; } ${V} .name { display: none; }
${R} .marks { opacity: 1; transform: none; } ${R} .knob { opacity: 1; } ${R} .hours { opacity: 1; }
.dots { display: none; } ${V} .dots { display: block; inset: 0; }
${V} .dots i { position: absolute; left: 0; top: 25px; width: 8px; height: 8px; margin: -4px 0 0 -4px; border-radius: 50%; background: var(--faint); transform: translateX(var(--x)) scale(var(--s, 1)); opacity: var(--o, 1);
  transition: transform .32s cubic-bezier(.2,.8,.2,1), opacity .2s, background-color .2s, box-shadow .2s; }
${V} .dots i.old { --s: .65; }
${V} .dots i.soon { background: transparent; box-shadow: inset 0 0 0 1.4px var(--faint); }
${V} .dots i.bad { background: var(--late); }
${V} .dots i.now { background: var(--soft); } ${V} .dots i.now.bad { background: var(--late); }
${V} .dots i.on { background: var(--ink); --s: 1.15; box-shadow: none; } ${V} .dots i.on.bad { background: var(--late); }
${V} .dots i.new { --s: 0; }
${R} .dots i { opacity: 0; }
@media (prefers-reduced-motion: reduce) { ${V} .marks, ${V} .dots i { transition: opacity .16s; } }
`;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export function lay(P) {
  const { _build, _render, _head, _shot } = P, mine = new WeakMap(), of = (c) => { let s = mine.get(c); if (!s) mine.set(c, (s = { g: null, dots: new Map() })); return s; };
  const LEARNT = "simple-status-pages";

  // ---- which pages there are ----------------------------------------------------------------------------------------
  /** What the page of now shows the picture (or the words) of already: that has no page of its own beside it. */
  const face = (c) => { if (!c._trip || c._said?.tone !== "calm") return null; const p = c._pick; c._pick = null; const e = c._events[c._chosen()]; c._pick = p; return e && !e.cleared ? e.key : null; };
  function pages(c) {
    const now = c._clock(), tr = c._trip, top = face(c), last = [...c._events].reverse().find((e) => !e.going)?.key, l = [];
    if (tr) { for (const e of c._events) if (!e.going && (e.key !== top || e.key !== last || e.key === c._pick)) l.push({ key: e.key, t: e.t, bad: e.kind === "danger", old: !!e.cleared, e }); }
    else for (const e of c._marks || []) l.push({ key: e.key, t: e.on, bad: e.kind === "danger", e });
    // What was left too long, and is over: amber, at the moment it was said (that is what its page tells).
    const late = c._late(now) || [], over = c._trail?.open ? late.slice(0, -1) : late, all = tr ? c._events : c._marks || [];
    for (const [, , a, b] of over) if (!all.some((e) => e.kind === "danger" && (e.on ?? e.t) > a - 1800 && (e.on ?? e.t) < b + 1800)) l.push({ key: `late ${a}`, t: a, at: (a + b) / 2, a, b, bad: true });
    l.sort((p, q) => p.t - q.t);
    l.push({ key: "now", t: now, now: true, bad: c._said?.tone === "note" }); // (amber while something needs a hand)
    return l;
  }
  /** Where the screen stands in them: a page (i), or a moment between two (before, after). */
  function stand(c, l) {
    const T = c._scrub, key = c._trip ? (T === null ? c._pick : null) : c._held, i = T === null && c._pick === null ? l.findIndex((p) => p.now) : key !== null ? l.findIndex((p) => p.key === key) : l.findIndex((p) => p.at && T >= p.a - 1 && T <= p.b + 1);
    if (i >= 0) return { i, before: i - 1, after: i + 1 };
    const t = T ?? c._clock(), a = l.findIndex((p) => p.t > t); return { i: -1, before: (a < 0 ? l.length : a) - 1, after: a < 0 ? l.length : a };
  }
  const beside = (c, l, dir) => { const at = stand(c, l); return (dir > 0 ? l[at.before] : l[at.after]) || null; };

  const keep = (c) => ({ p: c._pick, s: c._scrub, h: c._held, w: c._with, v: { ...c._view }, cleared: c._cleared, shut: c._shut, handed: { ...(c._handed || {}) } });
  const back = (c, k) => { c._pick = k.p; c._scrub = k.s; c._held = k.h; c._with = k.w; for (const n of ["sel", "open", "note", "more"]) c._view[n] = k.v[n]; c._cleared = k.cleared; c._shut = k.shut; c._handed = k.handed; };
  /** The screen stands at this page. (What is put away is only written down once the finger has let the page go: see settle.) */
  function turn(c, p) {
    const v = c._view; v.sel = null; v.open = null; v.note = ""; v.more = null; c._with = null; c._stop = null;
    c._pick = null; c._held = null; c._scrub = null;
    if (p.now) return;
    if (p.at) c._scrub = p.at; else if (c._trip) c._pick = p.key; else { c._scrub = p.t; c._held = p.key; }
  }
  const load = (c, l) => { const at = stand(c, l); for (const p of [l[at.before - 1], l[at.before], l[at.after]]) { const u = p?.e && c._picOf(p.e)?.url; if (u && !c._ready.has(u)) { const i = new Image(); i.src = u; c._ready.set(u, i); } } };

  // ---- the page under a finger --------------------------------------------------------------------------------------
  const wide = (c) => c.shadowRoot.querySelector(".wide:not(.leaf)");
  const put = (el, x) => { el.style.transform = x ? `translate3d(${x.toFixed(1)}px,0,0)` : ""; };
  function lift(c, g) {
    const page = (c._page || document.documentElement).getBoundingClientRect(), box = c.getBoundingClientRect(), card = c.shadowRoot.querySelector("ha-card"), w = wide(c);
    card.style.setProperty("--el", `${Math.max(0, box.left - page.left)}px`); card.style.setProperty("--er", `${Math.max(0, page.right - box.right)}px`);
    g.mode = "page"; g.wide = page.width; g.from = keep(c); g.list = pages(c); g.at = stand(c, g.list).i; g.dir = 0; g.x = 0; clearTimeout(c._back);
    c.setAttribute("paging", ""); load(c, g.list);
    // The page as it stands goes along as a picture of itself; the real one is written with what comes in beside it.
    // (It keeps the look and the sizes it had: those a finger on the line had fixed end with it.)
    const l = (g.leaf = w.cloneNode(true)); l.classList.add("leaf"); l.classList.toggle("past", card.classList.contains("then"));
    for (const n of ["--shot", "--said"]) { const v = card.style.getPropertyValue(n); if (v) l.style.setProperty(n, v); card.style.removeProperty(n); }
    clearTimeout(of(c).shut); of(c).open = false; l.setAttribute("aria-hidden", "true"); l.querySelectorAll("[data-act]").forEach((b) => { b.removeAttribute("data-act"); b.tabIndex = -1; }); l.querySelectorAll("img").forEach((i) => (i.decoding = "sync"));
    Object.assign(l.style, { left: `${w.offsetLeft}px`, top: `${w.offsetTop}px`, width: `${w.offsetWidth}px`, height: `${w.offsetHeight}px` });
  }
  function drag(c, g, x) {
    const dir = Math.sign(x) || g.dir || 1, w = wide(c);
    if (dir !== g.dir) {
      if (g.dir) { back(c, g.from); g.leaf.remove(); }
      g.dir = dir; g.to = beside(c, g.list, dir);
      if (g.to) { turn(c, g.to); c._shown = null; w.after(g.leaf); }
      c._render(false);
    }
    g.x = g.to ? x : Math.sign(x) * 70 * (1 - Math.exp(-Math.abs(x) / 180)); // (nothing on that side: it gives a little, and comes back)
    put(w, g.to ? g.x - dir * g.wide : g.x); if (g.to) put(g.leaf, g.x);
    dots(c);
  }
  function settle(c, g, speed) {
    const far = Math.abs(g.x) / g.wide, go = !!g.to && (speed * g.dir > 0.25 || (far > 0.33 && speed * g.dir > -0.15)), w = wide(c), dir = g.dir;
    const a = g.to ? g.x - dir * g.wide : g.x, to = g.to && !go ? -dir * g.wide : 0, time = still() ? 1 : Math.min(420, Math.max(240, (Math.abs(to - a) / Math.max(1, Math.abs(speed) * 1000)) * 2600)), how = { duration: time, easing: "cubic-bezier(.2,.85,.25,1)", fill: "forwards" };
    g.mode = "rest"; g.go = go;
    if (go) {
      c._feel(!!g.to.now);
      try { localStorage.setItem(LEARNT, "1"); } catch (_) { /* told again */ }
      if (c._scrub === null && c._pick === null) c._due = 0; else c._letGo();
    } else if (c._due) c._letGo();
    const run = [w.animate([{ transform: `translate3d(${a}px,0,0)` }, { transform: `translate3d(${to}px,0,0)` }], how)];
    if (g.to) run.push(g.leaf.animate([{ transform: `translate3d(${g.x}px,0,0)` }, { transform: `translate3d(${go ? dir * g.wide : 0}px,0,0)` }], how));
    g.end = () => { if (g.over) return; g.over = true; if (!go && g.to) { back(c, g.from); c._shown = null; } put(w, 0); if (!go) c._render(false); run.forEach((r) => r.cancel()); g.leaf.remove(); if (of(c).g === g) of(c).g = null; c.removeAttribute("paging"); c._render(false); load(c, pages(c)); };
    run[0].finished.then(g.end, () => {});
    dots(c);
  }

  /** (Folded, the row ends at now, always in the same corner; what is still to come has its place on the line.) Each at its own time, and never closer than a dot can be told from the next. */
  function apart(xs, a, b, gap) { const r = [...xs]; for (let i = 0; i < r.length; i++) r[i] = Math.max(r[i], i ? r[i - 1] + gap : a); for (let i = r.length - 1; i >= 0; i--) r[i] = Math.min(r[i], i < r.length - 1 ? r[i + 1] - gap : b); return r; }

  // ---- the dots -----------------------------------------------------------------------------------------------------
  function dots(c) {
    const root = c.shadowRoot, line = root.querySelector(".line"), s = of(c), g = s.g?.list ? s.g : null; let box = line?.querySelector(".dots");
    if (!line || !c._world) return;
    if (!box) { box = document.createElement("div"); box.className = "dots"; line.append(box); }
    const hold = g && (g.mode === "page" || !g.go), l = hold ? g.list : pages(c), at = hold ? (g.to && Math.abs(g.x) > g.wide / 2 ? g.list.indexOf(g.to) : g.at) : stand(c, l).i;
    const ruler = c._drag !== null || s.open || (at < 0 && !g), W = c._box?.width || line.clientWidth, n = l.length, range = c._range(c._clock()), spots = new Map((c._trip ? c._spots || [] : c._dots || []).map((d) => [d.key, d.x]));
    if (c.hasAttribute("ruler") !== ruler) c.toggleAttribute("ruler", ruler);
    const quiet = c._said?.tone === "alarm", seen = new Set(), xs = l.map((p) => (p.now && (c._trip || c._ended) ? W - 5 : spots.get(p.key) ?? ((p.t - range.start) / Math.max(1, range.end - range.start)) * W)), till = c._trip ? xs : l.map((p) => ((p.t - range.start) / Math.max(1, c._clock() - range.start)) * (W - 5)), rest = apart(till, 5, W - 5, Math.min(13, (W - 10) / Math.max(1, n - 1)));
    l.forEach((p, i) => {
      let d = s.dots.get(p.key), born = !d; if (born) { d = document.createElement("i"); s.dots.set(p.key, d); box.append(d); }
      seen.add(p.key);
      const x = ruler ? xs[i] : rest[i], how = [i === at ? "on" : "", p.old ? "old" : "", p.soon ? "soon" : "", p.bad ? "bad" : "", p.now ? "now" : ""].filter(Boolean).join(" ");
      d.style.setProperty("--x", `${x.toFixed(1)}px`); d.style.setProperty("--o", quiet ? "0" : "1"); d.className = how; d._x = x;
      if (born && s.drawn && d.animate && !still()) d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    });
    for (const [k, d] of s.dots) if (!seen.has(k)) { d.remove(); s.dots.delete(k); }
    s.drawn = true;
  }
  /** A tap: on a dot, its page; beside them, now; on the page that is there already, the line, which stays open a moment. */
  function tap(c, x) {
    const l = pages(c), W = c.shadowRoot.querySelector(".line").getBoundingClientRect(), px = x - W.left, s = of(c), near = l.map((p) => ({ p, d: Math.abs((s.dots.get(p.key)?._x ?? 1e4) - px) })).sort((a, b) => a.d - b.d)[0], p = near && near.d < 20 ? near.p : l.find((q) => q.now);
    if (!p || c._said?.tone === "alarm") return;
    if (l.indexOf(p) !== stand(c, l).i) return glide(c, p, l);
    s.open = true; clearTimeout(s.shut); s.shut = setTimeout(() => { s.open = false; dots(c); }, 8000); c._faces = true; c._refresh(); dots(c);
  }
  /** To a page further off, by a tap or by itself: it slides in from the side it lies on. */
  function glide(c, p, l = pages(c)) {
    const s = of(c), at = stand(c, l), i = l.indexOf(p); if (i < 0 || i === at.i) return;
    const g = (s.g = { trail: [] }); lift(c, g); g.dir = i < (at.i < 0 ? at.after : at.i) ? 1 : -1; g.list = l; g.to = p;
    turn(c, p); c._shown = null; wide(c).after(g.leaf); c._render(false); settle(c, g, g.dir);
  }

  // ---- the card -----------------------------------------------------------------------------------------------------
  P._build = function (...a) {
    const r = _build.apply(this, a), c = this, s = of(c), screen = c.shadowRoot.querySelector(".screen"), line = c.shadowRoot.querySelector(".line");
    if (s.built === screen) return r;
    s.built = screen;
    const close = () => { if (!s.took) return; s.took = false; s.open = false; clearTimeout(s.shut); c._refresh(); };
    line.addEventListener("pointerup", close); line.addEventListener("pointercancel", close);
    const slide = (e) => { const g = s.g; clearTimeout(g.wait); s.g = null; c._drag = e.pointerId; c._stop = null; c._at = null; c._met = new Set(); c._rest = null; c._hold(); c._scrubTo(e.clientX, e.timeStamp); c._fetch(); };
    screen.addEventListener("pointerdown", (e) => {
      if (!c._world || e.button > 0 || c._drag !== null || e.isPrimary === false) return;
      s.g?.end?.(); clearTimeout(s.hint); s.hinted?.cancel();
      const g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, mode: "", trail: [], flick: starts(c, e) };
      if (e.composedPath().includes(line)) {
        if (c.hasAttribute("ruler")) { s.took = true; clearTimeout(s.shut); return; } // (the line stands open: it is taken as ever)
        e.stopPropagation(); try { line.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ }
        g.mode = "dots"; g.wait = setTimeout(() => { if (s.g === g) slide({ pointerId: g.id, clientX: g.last ?? g.x0, timeStamp: performance.now() }); }, 180);
      } else if (e.pointerType !== "mouse" && (e.clientX < 14 || e.clientX > innerWidth - 14)) return; // (the phone's own edge)
      s.g = g;
    }, true);
    screen.addEventListener("pointermove", (e) => {
      const g = s.g; if (!g || g.id !== e.pointerId || g.mode === "rest") return;
      const x = e.clientX - g.x0, y = e.clientY - g.y0; g.last = e.clientX;
      if (g.mode === "dots") { if (Math.abs(x) > 5) slide(e); return; }
      if (!g.mode) {
        if (y < -9 && -y > Math.abs(x) && g.flick) { g.mode = "off"; g.y1 = e.clientY; try { screen.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } }
        else if (Math.abs(y) > 9 && Math.abs(y) > Math.abs(x)) { s.g = null; return; } // (up or down: the page's own)
        if (g.mode !== "off" && Math.abs(x) < 9) return;
        if (g.mode !== "off" && c._said?.tone === "alarm" && c._scrub === null) { s.g = null; return; } // (danger has the screen to itself)
        if (g.mode !== "off") try { screen.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ }
        if (g.mode !== "off") { g.x0 = e.clientX - Math.sign(x) * 2; lift(c, g); }
      }
      if (g.mode === "off") { g.trail.push([e.timeStamp, e.clientY]); while (g.trail.length > 2 && e.timeStamp - g.trail[0][0] > 90) g.trail.shift(); carry(c, e.clientY - g.y0); return; }
      g.trail.push([e.timeStamp, e.clientX]); while (g.trail.length > 2 && e.timeStamp - g.trail[0][0] > 90) g.trail.shift();
      drag(c, g, e.clientX - g.x0);
    }, true);
    const up = (e) => {
      const g = s.g; if (!g || g.id !== e.pointerId || g.mode === "rest") return;
      clearTimeout(g.wait);
      if (g.mode === "dots") { s.g = null; if (e.type === "pointerup") tap(c, e.clientX); return; }
      if (g.mode === "off") { s.g = null; s.quiet = performance.now() + 350; const a = g.trail[0]; letGo(c, e.clientY - g.y0, a && e.timeStamp > a[0] ? (a[1] - e.clientY) / (e.timeStamp - a[0]) : 0, e.type !== "pointerup"); return; }
      if (g.mode !== "page") { s.g = null; return; }
      const [a, b] = [g.trail[0], g.trail[g.trail.length - 1]], v = a && b && b[0] > a[0] && e.timeStamp - b[0] < 80 ? (b[1] - a[1]) / (b[0] - a[0]) : 0;
      s.quiet = performance.now() + 350; settle(c, g, e.type === "pointerup" ? v : 0);
    };
    screen.addEventListener("pointerup", up, true); screen.addEventListener("pointercancel", up, true);
    screen.addEventListener("click", (e) => { if (performance.now() < (s.quiet || 0)) { e.stopPropagation(); e.preventDefault(); } }, true); // (what the finger pushed aside is not pressed)
    screen.addEventListener("touchmove", (e) => { if ((s.g?.mode === "page" || s.g?.mode === "off") && e.cancelable) e.preventDefault(); }, { passive: false });
    screen.addEventListener("dragstart", (e) => e.preventDefault());
    return r;
  };
  /** After a minute (as today) it is now again: the pages run back to it. */
  const { _toNow, _earlier } = P;
  P._toNow = function () {
    if (this._world && this.isConnected && !document.hidden && this._drag === null && !of(this).g && !still()) { const l = pages(this), at = stand(this, l), n = l.find((p) => p.now); if (at.i >= 0 && l[at.i] !== n) { clearTimeout(this._back); this._due = 0; return glide(this, n, l); } }
    return _toNow.call(this);
  };
  /** A page is about its own thing, also on a day on which a door was left unlocked: that is on the page of now, and on the line. */
  P._earlier = function (said, T, now, o, held, at) { const e = held || at; return _earlier.call(this, e && e.kind !== "danger" && said.tone === "note" ? { ...said, tone: "calm", why: "", loose: [] } : said, T, now, o, held, at); };
  P._opens = () => false; // (folded, each thing has a dot of its own)
  P._render = function (...a) { const r = _render.apply(this, a); dots(this); hint(this); return r; };
  /** Until a page has been turned once: the page of now, when there is one before it, gives a little to the side as it opens. */
  function hint(c) {
    const s = of(c); if (s.told || !c._world || still()) return; s.told = true;
    try { if (localStorage.getItem(LEARNT)) return; } catch (_) { /* told */ }
    s.hint = setTimeout(() => { const l = pages(c), at = stand(c, l); if (s.g || c._drag !== null || !l[at.i]?.now || at.before < 0 || c._view.open || c._view.sel || c._said?.tone === "alarm") return; s.hinted = wide(c).animate([{ transform: "none" }, { transform: "translateX(22px)", offset: 0.38, easing: "cubic-bezier(.3,0,.3,1)" }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(.3,.7,.3,1)" }); }, 2600);
  }
  const { _checked, _click } = P;
  P._checked = function (said, apart) {
    const h = _checked.call(this, said, apart);     const n = this._next?.first, next = n && !this._trip?.out && said.tone === "calm" ? `<li><em>→</em><span>${esc(n.say.slice(0, 1).toUpperCase() + n.say.slice(1))} ${/^around /.test(n.at) ? "" : "at "}${n.at}</span></li>` : "", clear = fresh(this) ? `<li><em>·</em><span><button class="u" data-act="seen">Clear what is new</button></span></li>` : "";
    return h.replace(/<\/ul>$/, `${next}${clear}</ul>`);
  };
  P._click = function (e) { if (this._view.open && e.composedPath().find((n) => n.dataset?.act)?.dataset.act === "seen") { if (!this._settled(performance.now())) return; this._view.open = null; this._goAt -= 1000; } return _click.call(this, e); };
  P._head = function (when, words, corner, opens) {
    const h = _head.call(this, when, words, corner, opens);
    return opens && this._view.open === "checked" ? h.replace(/(<button class="corner"|<\/div>$)/, '<button class="more up" data-act="proof" aria-expanded="true" aria-label="Close what was checked"></button>$1') : h;
  };
  /** The page of now tells the newest thing with its hour (there is no line under it to say that). */
  P._shot = function (e, alone, tz, o) {
    const r = _shot.call(this, e, alone, tz, o); if (this._pick !== null) return r;
    this._pick = e.key; const at = this._picked(this._clock(), o)?.when.replace(/^(\d+:\d+) [AP]M$/, "$1"); this._pick = null; // (an hour of today needs no more than that)
    if (!at || (alone && r.shot && !r.shot.line && this._said?.busy.length)) return r; // (an hour by itself, under a line about something else, would be read as that thing's)
    const b = `<b>${at}</b> `; if (r.shot) r.shot.line = b + (r.shot.line || ""); else r.say = b + (r.say || "");
    return r;
  };
}
