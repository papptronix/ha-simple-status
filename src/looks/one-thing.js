// One Thing. The page holds one thing at a time, always in the middle: two words when there is nothing, a picture when
// something is new, and a button lettered in gold when something needs a hand. Shape and colour say which, before any
// word is read. Everything small waits in one row at the thumb: how warm it is, a caret for all the rest, and a point
// that is now. A finger on that row draws the line out of the point.
import { since } from "../clock.js";
export const STYLE = `
:host([look="one-thing"]) .screen { --gold: #F2C14E; --slab: #1D1B18; --edge: transparent; padding: 22px var(--side) 18px; min-height: max(380px, var(--simple-status-height, min(560px, calc(100dvh - 190px)))); } :host([look="one-thing"][own]) .screen { padding-block: 10px; }
:host([look="one-thing"]) .night .screen, :host([look="one-thing"]) .screen.night { --slab: #1D1E21; --edge: rgba(242,193,78,.34); }
:host([look="one-thing"]) .alarm .screen { --gold: #9E1B12; --slab: #FFF6EE; --edge: transparent; }
:host([look="one-thing"]) .wide { display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; margin: 0; min-height: 0; }
:host([look="one-thing"]) .wide .grow { display: none; }
:host([look="one-thing"]) .top { width: 100%; min-height: 0 !important; }
:host([look="one-thing"]) .wide .slot { width: 100%; max-width: 500px; margin: 0; align-self: center; }
:host([look="one-thing"]) .wide .slot.none { display: none; }

/* The words. One size for what is calm, one for what is to be read. */
:host([look="one-thing"]) h1 { margin: 0; font-size: clamp(30px, 10.6cqi, 60px); line-height: 1.1; text-wrap: balance; }
:host([look="one-thing"]) h1 > button { display: inline; text-align: center; }
:host([look="one-thing"]) h1.gl-calm { font-size: clamp(40px, 19cqi, 118px); line-height: 1; letter-spacing: -.04em; }
:host([look="one-thing"]) h1.gl-long { font-size: clamp(25px, 8.4cqi, 46px); line-height: 1.14; }
:host([look="one-thing"]) h1.gl-cap { font-size: clamp(21px, 6.5cqi, 30px); line-height: 1.2; letter-spacing: -.012em; }
:host([look="one-thing"]) .gl-sub { font: 500 14px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--soft); margin: 14px 0 0; text-wrap: balance; }
:host([look="one-thing"]) .gl-cap + .gl-sub { margin-top: 4px; } :host([look="one-thing"]) .aloud + .gl-sub { margin-top: 0; }
:host([look="one-thing"][gl=see]) .top, :host([look="one-thing"][gl=do]) .top { opacity: calc(1 - 1.5 * var(--p, 0)); } /* (the words go with their picture) */
:host([look="one-thing"]) .gl-sub b { font-weight: 600; color: var(--ink); }
:host([look="one-thing"]) .then h1 { opacity: 1; } :host([look="one-thing"]) h1 .w { background: none; color: var(--late); padding: 0; margin: 0; }
/* Along the line the words keep their place, with a picture over them or without: under a finger nothing jumps. */
:host([look="one-thing"][gl=past]) .wide { container-type: size; }

/* A pile of pictures: what matters most lies on top, and the edges behind it are all that is said of the rest. */
:host([look="one-thing"]:is([gl=see], [gl=door])) .wide, :host([look="one-thing"][gl=past][gl-pic]) .wide { container-type: size; }
.gl-card.gl-many { font-size: clamp(16px, min(8.4cqw, 10.5cqh), 42px); line-height: 1.16; }
.gl-deck { display: none; }
:host([look="one-thing"]:is([gl=see], [gl=door], [gl=past])) .gl-deck { display: block; position: relative; flex: 0 1 auto; margin: 22px 0 14px; height: min(calc(100cqh - 118px), calc(100cqw * 1.14)); width: min(100cqw, calc((100cqh - 118px) * 1.62)); touch-action: pan-y; }
:host([look="one-thing"]:is([gl=see], [gl=door], [gl=past])) .top { flex: none; height: 82px; } /* (whatever is said under it, the picture holds still) */
.gl-card { position: absolute; inset: 0; border-radius: 26px; overflow: hidden; background: var(--rule); transform-origin: 50% 0; --d: max(0, calc(var(--i, 0) - var(--p, 0))); transform: translateY(calc(var(--d) * -7.5px)) scale(calc(1 - var(--d) * .055)); z-index: calc(9 - var(--i, 0)); transition: transform .32s cubic-bezier(.2,.8,.25,1), opacity .2s; box-shadow: 0 0 0 2.5px var(--bg); -webkit-user-select: none; user-select: none; }
.gl-card.gl-held, .gl-card.gl-near { transition: none; }
.gl-card::after { content: ""; position: absolute; inset: 0; background: var(--bg); opacity: calc(min(1, var(--d)) * .34 + max(0, calc(var(--d) - 1)) * .2); transition: opacity .32s; pointer-events: none; }
.gl-card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 50%; display: block; pointer-events: none; }
:host([look="one-thing"][gl=door]) .gl-card img { object-position: 50% 82%; }
.gl-card.gl-words { background: #E7DFCF; color: #1D1B18; display: flex; align-items: center; justify-content: center; padding: 26px; font-size: clamp(17px, min(10.6cqw, 13.5cqh), 54px); line-height: 1.12; letter-spacing: -.02em; font-weight: 500; text-align: center; text-wrap: balance; }
.gl-card.gl-key { background: var(--slab); }
.gl-card.gl-go { opacity: 0; transition: opacity .16s; pointer-events: none; }

/* The button is what there is to do, in words as large as a sentence: the sentence that said the same is gone. */
.gl-slab { position: relative; display: flex; width: 100%; min-height: clamp(168px, 58cqi, 260px); padding: 22px 20px; border-radius: 26px; background: var(--slab); color: var(--gold); box-shadow: inset 0 0 0 1px var(--edge); flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; font: 500 clamp(34px, 12.4cqi, 54px)/1.06 ui-serif, "New York", "Iowan Old Style", Georgia, serif; letter-spacing: -.025em; text-wrap: balance; transition: transform .16s, background-color .25s; touch-action: pan-y; }
.gl-slab:active { transform: scale(.985); } .gl-slab[disabled] { opacity: .72; cursor: default; }
.gl-slab small { font: 500 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; letter-spacing: 0; opacity: .82; }
.gl-slab.gl-hollow { background: var(--bg); color: var(--ink); cursor: default; } .gl-slab.gl-hollow:active { transform: none; }
.gl-slab.gl-armed { box-shadow: inset 0 0 0 2px var(--gold); }
:host([look="one-thing"][gl=do]) .top { order: 2; } :host([look="one-thing"][gl=do]) .slot { position: relative; }
/* News behind a button: they lie under it, and their edges show over it. */
:host([look="one-thing"][gl=do]) .gl-keys { position: relative; } :host([look="one-thing"][gl=do]) .gl-slab { z-index: 10; box-shadow: inset 0 0 0 1px var(--edge), 0 0 0 2.5px var(--bg); } :host([look="one-thing"][gl=do]) .gl-slab.gl-armed { box-shadow: inset 0 0 0 2px var(--gold), 0 0 0 2.5px var(--bg); }
:host([look="one-thing"][gl=do]) .gl-slab.gl-hollow { box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--late) 58%, var(--bg)), 0 0 0 2.5px var(--bg); }
:host([look="one-thing"]) .gl-hollow h1 { font-size: clamp(28px, 9.6cqi, 46px); } :host([look="one-thing"]) .gl-hollow h1.gl-long { font-size: clamp(24px, 7.5cqi, 40px); }
:host([look="one-thing"]) h1.gl-why { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 22px; font: 500 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; letter-spacing: 0; margin: 10px 0 0; }
:host([look="one-thing"]) h1.gl-why button { display: block; padding: 10px 2px; color: var(--ink); font-weight: 600; } h1.gl-why s { text-decoration: none; color: var(--soft); font-weight: 500; margin-left: 5px; font-variant-numeric: tabular-nums; }

/* What may be done, and need not: an outline. */
.gl-quiet { text-wrap: balance; display: inline-flex; align-items: center; justify-content: center; min-height: 54px; min-width: 200px; padding: 8px 30px; border-radius: 27px; box-shadow: inset 0 0 0 1.5px var(--rule); font: 600 17px/1.2 -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); text-align: center; transition: transform .12s; }
.gl-quiet:active { transform: scale(.985); } .gl-quiet.gl-armed { box-shadow: inset 0 0 0 2px var(--late); } .gl-quiet[disabled] { opacity: .5; }
.gl-word { font: 600 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); padding: 14px 16px; }
.gl-keys { display: flex; flex-direction: column; align-items: center; gap: 4px; } .gl-keys .gl-pair { display: flex; gap: 10px; justify-content: center; width: 100%; } .gl-pair .gl-quiet { flex: 1 1 0; min-width: 0; max-width: 230px; }
:host([look="one-thing"][gl=calm]) .slot, :host([look="one-thing"][gl=say]) .slot { position: absolute; bottom: 88px; left: var(--side); right: var(--side); width: auto; margin: 0 auto; }
:host([look="one-thing"][gl=calm]) .gl-keys { flex-direction: column-reverse; } /* (what comes with the first tap stands over the button, which is still under the thumb for the second) */
:host([look="one-thing"][gl=one]) .slot { margin-top: 26px; } :host([look="one-thing"][gl=past]) .slot { margin-top: 22px; }
.gl-step { display: flex; align-items: center; justify-content: center; gap: 14px; font: 500 clamp(64px, 23cqi, 120px)/1 ui-serif, "New York", Georgia, serif; letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
.gl-step + .gl-pair { margin-top: 24px; } .gl-step span { min-width: 2.1em; text-align: center; padding-left: .16em; } .gl-step button { width: 64px; height: 64px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--rule); font: 400 32px/62px -apple-system, system-ui, sans-serif; text-align: center; letter-spacing: 0; flex: none; }
:host([look="one-thing"][gl=alarm]) h1 { font-size: clamp(42px, 14.6cqi, 74px); line-height: 1.02; letter-spacing: -.03em; } :host([look="one-thing"][gl=alarm]) .slot { margin-top: 28px; } :host([look="one-thing"][gl=alarm]) .gl-slab { min-height: clamp(120px, 38cqi, 180px); font-size: clamp(28px, 9.6cqi, 46px); }
:host([look="one-thing"]) .does { margin: 12px 0 0; text-align: center; font-size: 15px; } :host([look="one-thing"]) .does .u { padding: 8px 4px; }
:host([look="one-thing"][gl=alarm]) .line { opacity: 0; } :host([look="one-thing"][gl=alarm][touch]) .line { opacity: 1; }

:host(:not([look="one-thing"])) .gl-foot, :host(:not([look="one-thing"])) .gl-hour { display: none; }
/* The one small row. The line is in it, drawn in to the point that is now. */
.gl-row { animation: come .25s; position: absolute; left: var(--side); bottom: 18px; height: 72px; display: flex; align-items: center; z-index: 3; pointer-events: none; transition: opacity .2s; font: 600 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--soft); font-variant-numeric: tabular-nums; }
.gl-row button { pointer-events: auto; position: relative; } .gl-row button::after { content: ""; position: absolute; inset: -14px 0 -14px -8px; } .gl-row .gl-caret::after { inset: -14px -16px -14px -2px; }
:host([look="one-thing"]) .gl-row .u { background-color: transparent; color: var(--ink); background: none; }
.gl-caret { width: 20px; height: 20px; margin-left: 3px; } .gl-caret::before { content: ""; position: absolute; left: 7px; top: 8.5px; width: 5.5px; height: 5.5px; border: solid var(--soft); border-width: 1.3px 0 0 1.3px; transform: scaleY(.82) rotate(45deg); transition: transform .25s; } .gl-caret:first-child { margin-left: -7px; } .gl-caret.gl-shut::before { transform: translateY(-2.5px) scaleY(-.82) rotate(45deg); border-color: var(--ink); }
:host([look="one-thing"][touch]) .gl-row { opacity: 0; pointer-events: none; }
:host([look="one-thing"]) .line .marks:not(.wide) { --a: calc(var(--gl-x, 100%) - var(--gl-r)); --b: calc(var(--gl-x, 100%) + var(--gl-r)); -webkit-mask-image: linear-gradient(90deg, transparent var(--a), #000 calc(var(--a) + 44px), #000 calc(var(--b) - 44px), transparent var(--b)); mask-image: linear-gradient(90deg, transparent var(--a), #000 calc(var(--a) + 44px), #000 calc(var(--b) - 44px), transparent var(--b)); inset: 0 -18px; border: solid transparent; border-width: 0 18px; }
:host([look="one-thing"]) .line .marks { --gl-r: 46px; transition: --gl-r .34s cubic-bezier(.3,.7,.3,1); }
:host([look="one-thing"][touch]) .line .marks, :host([look="one-thing"][past]) .line .marks { --gl-r: 1500px; }
:host([look="one-thing"]) .marks > * { transition: opacity .22s; }
:host([look="one-thing"]:not([touch]):not([past])) .marks > :not(.track) { opacity: 0; }
:host([look="one-thing"]) .track { background: var(--soft); opacity: .75; } :host([look="one-thing"][touch]) .track, :host([look="one-thing"][past]) .track { background: var(--rule); opacity: 1; }
:host([look="one-thing"]) .marks > .name { display: none; }
:host([look="one-thing"]:not([touch]):not([past])) .knob.gone { display: block; opacity: 1 !important; } :host([look="one-thing"]:not([touch]):not([past])) .knob { top: 30.5px; width: 11px; height: 11px; margin-left: -5.5px; }
:host([look="one-thing"][away]:not([touch]):not([past])) .knob { margin-left: -11px; } /* (the point ends where the page's one thing does) */
.line .gl-hour { top: -5px; left: 0; font: 600 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); white-space: nowrap; opacity: 0; transition: opacity .15s; font-variant-numeric: tabular-nums; z-index: 3; }
:host([look="one-thing"][touch]) .gl-hour, :host([look="one-thing"][past]) .gl-hour { opacity: 1; }
:host([own]) .gl-row, :host([own]) .gl-back { bottom: 10px; } .gl-back { position: absolute; right: var(--side); bottom: 18px; z-index: 4; font: 600 14px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); } .gl-back::after { content: ""; position: absolute; inset: -4px -14px -14px -24px; }
:host([look="one-thing"][touch]) .gl-back { opacity: 0; }

/* Asked for: all the rest, to be read. */
:host([look="one-thing"][gl=open]) .wide { text-align: left; } :host([look="one-thing"][gl=open]) h1 > button { text-align: left; }
:host([look="one-thing"][gl=open]) h1 { font-size: clamp(27px, 9cqi, 46px); } :host([look="one-thing"][gl=open]) p.body { font-size: clamp(18px, 5.6cqi, 24px); line-height: 1.5; margin: 10px 0 0; }
:host([look="one-thing"][gl=open]) .list { margin-top: 12px; } :host([look="one-thing"]) .list li { font-size: 15px; padding: 4px 0; } .gl-last { display: block; margin-top: 10px; font: 600 15px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; padding: 10px 0; }
@container (min-width: 560px) { :host([look="one-thing"][gl=open]) .top { max-width: 480px; } }

/* A page that is low for its width: the button is as wide as a hand, not as the page. */
@media (max-height: 480px) and (min-aspect-ratio: 1/1) { :host([look="one-thing"]) .gl-slab { min-height: 150px; font-size: 46px; } :host([look="one-thing"]) h1.gl-calm { font-size: 104px; } :host([look="one-thing"][gl=alarm]) h1 { font-size: 54px; } :host([look="one-thing"][gl=alarm]) .gl-slab { min-height: 92px; font-size: 34px; } :host([look="one-thing"][gl=alarm]) .slot { margin-top: 18px; } .gl-step { font-size: 96px; } }
@media (prefers-reduced-motion: reduce) { .gl-card, .gl-card::after, .gl-slab, .gl-row, :host([look="one-thing"]) .line .marks { transition: none; } }
`;

export function lay(P) {
  try { CSS.registerProperty({ name: "--gl-r", syntax: "<length>", inherits: true, initialValue: "46px" }); } catch (_) { /* had it, or draws at once */ }
  const { _gone, _now, _earlier, _later, _slot, _render, _knob, _click, _tripTitle, _toNow } = P, UNDER = 60000;
  const esc = (s) => String(s ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`), bare = (n) => { const s = String(n).replace(/^the /, ""); return s.slice(0, 1).toUpperCase() + s.slice(1); };
  const long = (s) => { const m = Math.max(1, Math.round(s / 60)), h = Math.floor(m / 60); return h >= 48 ? `${Math.round(h / 24)} days` : h ? `${h} h${m % 60 && h < 10 ? ` ${m % 60} min` : ""}` : `${m} min`; };
  const read = (html) => { const t = document.createElement("template"); t.innerHTML = html; return t.content; }, plain = (n) => (n?.textContent || "").trim();
  const size = (t, sure) => (sure && t.length <= 18 ? "gl-calm" : t.length > 58 ? "gl-long" : "");
  // What matters most lies on top: a danger that was, somebody who came in, a parcel, a ring; then what is newest.
  const HOW = { unlocked: "unlocked", open: "open", lit: "on", tv: "on", speaker: "on", running: "running" };
  const RANK = { danger: 6, entry: 5, package: 4, ring: 3, seen: 2 }, rank = (e) => (e.going ? 9 : RANK[e.kind] || 1);
  const PUT = "simple-status-put"; P._glPut = new Map(); try { P._glPut = new Map(JSON.parse(localStorage.getItem(PUT) || "[]")); } catch (_) { /* none is known */ } // key -> when: what was put away one by one, on this device, until all of it is
  const pile = (c) => (c._news || []).filter((e) => !c._glPut.has(e.key)).sort((a, b) => rank(b) - rank(a) || b.t - a.t);

  /** The small row: how warm it is, and the caret. shut: what the caret closes, when something is open. */
  P._glRow = function (said, o, shut = null) {
    if (this._stale) { this._glFoot = `<div class="gl-row">${this._stood(false, o)}</div>`; return ""; }
    const w = said.loose.some((f) => f.group === "cold") ? "" : this._warm(said), t = (Array.isArray(w) ? w[0] : esc(w)).replace(/\s*→\s*[\d.]+°/, ""); // (what it is set to is there when the number is touched)
    this._glFoot = `<div class="gl-row">${t}<button class="gl-caret${shut ? " gl-shut" : ""}" ${shut || 'data-act="proof"'} aria-label="${shut ? "Close" : "Everything else"}"></button></div>`;
    return ""; // (it stands beside the page's one thing, and not in it)
  };
  /** Everything that was not worth the half second. */
  P._glAll = function (said, nx, title, o) {
    const n = pile(this).length, first = nx?.first;
    let h = `<h1><button data-act="proof">${title}</button></h1>`;
    if (said.tone === "note" && said.because) h += `<p class="gl-sub">${esc(said.because)}</p>`;
    const body = this._trip?.out ? said.busy : said.body; if (body.length) h += `<p class="body">${this._parts(body, "body")}</p>`;
    h += this._checked(said).replace('<ul class="list">', `<ul class="list">${this._glWho(said, o)}`).replace("</ul>", `${first ? `<li><em>→</em><span>${esc(`${bare(first.say)} ${first.at}`)}</span></li>` : ""}</ul>`);
    if (n && this._trip) h += `<button class="gl-last" data-act="seen">${n > 1 ? `Put all ${n} new things away` : "Put it away"}</button>`;
    return h;
  };
  P._glWho = function (said, o) { const t = this._trip?.out ? plain(read(_gone.call(this, said, { soon: [] }, this._clock(), o)[0]).querySelector(".tk button, .tk span")) : said.who; return t ? `<li><em>✓</em><span>${esc(t)}</span></li>` : ""; };
  /** One thing that was touched: its name, and its own buttons. */
  P._glOne = function (said, one, o) {
    this._glMode = "one"; const k = this._view.sel, name = one.open && this._hass.states[one.open] ? `<button data-act="open" data-k="${esc(one.open)}">${esc(one.title)}</button>` : esc(one.title), words = this._words(one) || (one.step ? esc(one.text) : "");
    return [`${this._glRow(said, o, `data-act="word" data-k="${esc(k)}"`)}<h1>${name}</h1>${words ? `<p class="gl-sub">${words.replace(/^[a-z]/, (c) => c.toUpperCase())}</p>` : ""}`, { say: "", keys: one.keys, step: one.step }];
  };
  P._glNote = function (said, o) { const v = this._view; this._glMode = "say"; return [`${this._glRow(said, o)}<h1 class="${size(v.note)}">${esc(v.note)}</h1>`, v.more ? { say: "", keys: [] } : null]; };

  P._gone = function (said, nx, now, o) {
    const v = this._view, one = this._stale ? null : this._one(said, now), news = this._news; if (!one) v.sel = null;
    const told = (l) => { this._news = l; const t = plain(read(_tripTitle.call(this, said, now, o, false))); this._news = news; return t; }, quiet = this._trip.out ? told([]) : said.hero.join("");
    if (one) return this._glOne(said, one, o);
    if (v.note) return this._glNote(said, o);
    if (v.open) { this._glMode = "open"; return [this._glRow(said, o, 'data-act="proof"') + this._glAll(said, nx, esc(pile(this).length ? told(pile(this)) : quiet), o), null]; }
    return this._glSee(said, now, o) || (this._glMode = "calm", [`${this._glRow(said, o)}<h1 class="${size(quiet, true)}"><button data-act="proof">${esc(quiet)}</button></h1>`, null]);
  };
  /** The pile, while there is one. */
  P._glSee = function (said, now, o, last = null) {
    const l = pile(this), e = l[0]; if (!e) return null;
    const pick = this._with; this._with = null; const it = l.slice(0, 4).map((x) => { const f = this._there(x, now, o, false); return { e: x, f, pic: this._picOf(x) }; }); this._with = pick;
    this._glMode = "see"; this._glPile = [...it.map(({ e: x, f, pic }) => ({ key: x.key, pic, words: pic ? "" : f.t.replace(/(\d) (h|min|AM|PM)\b/g, "$1\u00a0$2").replace(/(h) (\d)/g, "$1\u00a0$2"), path: x.path })), ...(last ? [last] : [])];
    const { f, pic } = it[0], rest = pic ? f.s?.shot?.line : (f.s?.say || "").replace(/<\/?button[^>]*>/g, "");
    return [`${this._glRow(said, o)}<h1 class="${pic ? "gl-cap" : "aloud"}">${esc(f.t)}</h1><p class="gl-sub">${rest ? `${rest} · ` : ""}${esc(rest ? f.when : bare(f.when))}</p>`, null];
  };
  P._now = function (said, nx, now, o) {
    const v = this._view, alarm = said.tone === "alarm"; if (alarm) { v.open = null; v.sel = null; }
    if (v.open === "list" && !said.loose.length) v.open = null;
    const one = this._stale ? null : this._one(said, now); if (!one) v.sel = null;
    const hero = said.hero.map((p) => (typeof p === "string" ? p : p.t)).join(""), s = this._stale || this._hass.connected === false ? null : this._offerNow(said, nx, one, now, o);
    if (alarm) { this._glMode = "alarm"; return [`<h1>${this._parts(said.hero, "hero")}</h1>${said.body.length ? `<p class="gl-sub">${this._parts(said.body, "body")}</p>` : ""}`, s]; }
    if (one) return this._glOne(said, one, o);
    if (v.note) return this._glNote(said, o);
    if (v.open) { this._glMode = "open"; return [this._glRow(said, o, 'data-act="proof"') + (v.open === "list" ? `<h1>${this._parts(said.hero, "hero")}</h1>${this._list(said)}` : this._glAll(said, nx, this._parts(said.hero, "then"), o)), null]; }
    if (said.tone === "calm" && s?.shot) { // (a package at the door: what it looks like is the one thing)
      this._glMode = "door"; this._glPile = [{ key: `door ${said.package.since}`, pic: { url: s.shot.url, id: s.shot.id }, path: s.shot.open && this._world.opts.package.path }];
      return [`${this._glRow(said, o)}<h1 class="gl-cap"><button data-act="proof">${esc(hero)}</button></h1><p class="gl-sub">${esc(`Package ${this._world.opts.package.where || "at the door"} since ${since(said.package.since, now, this._world.tz, { ...o, ampm: false })}`)}</p>`, null];
    }
    if (said.tone === "calm") { this._glMode = "calm"; return [`${this._glRow(said, o)}<h1 class="${size(hero, true)}"><button data-act="proof">${esc(hero)}</button></h1>`, s?.keys?.length ? { say: "", keys: s.keys, link: s.link } : null]; }
    const key = said.go && s?.keys?.length, more = pile(this).length;
    if (more && this._glUnder > performance.now()) { const p = this._glSee(said, now, o, { key: "slab", slab: true }); if (p) return p; }
    this._glMode = "do"; this._glMore = more;
    if (!key) return [`${this._glRow(said, o)}${said.why ? `<p class="gl-sub">${esc(said.why)}</p>` : ""}`, { say: "", keys: [], hollow: `<h1 class="${size(hero)}">${this._parts(said.hero, "hero")}</h1>` }]; // (nothing here can put it right: the same frame, hollow, and in it what is so)
    const l = said.loose, some = l.length > 3 ? l.slice(0, 2) : l;
    return [`${this._glRow(said, o)}<h1 class="gl-why">${some.map((x) => `<button data-act="word" data-k="${esc(x.key)}">${esc(bare(x.name))}<s>${[HOW[x.group] || "", x.lasted ? `${x.atLeast ? "over " : ""}${long(x.lasted)}` : ""].filter(Boolean).join(" ")}</s></button>`).join("")}${l.length > 3 ? `<button data-act="proof">${l.length - 2} more</button>` : ""}</h1>`, s];
  };
  /** The past, and what is to come: what was there is the one thing; when it was rides on the finger. */
  P._glThen = function ([html, s], quiet) {
    const d = read(html), bits = [...d.querySelectorAll(".tk")].map((t) => plain(t).replace(/^·\s*/, "")), h = d.querySelector("h1"), why = plain(d.querySelector(".why")), body = plain(d.querySelector("p.body")), shot = s?.shot;
    this._glMode = "past"; this._glFoot = `<button class="gl-back" data-act="now" aria-label="Back to now">Back</button>`; this._glWhen = bits[0] || ""; this._glPile = shot ? [{ key: shot.of || shot.id, pic: { url: shot.url, id: shot.id }, path: shot.open }] : [];
    const words = quiet && !shot ? "All quiet." : plain(h), under = shot ? shot.line : s?.say ? s.say.replace(/<\/?button[^>]*>/g, "") : esc(bare([why, body, bits.slice(1).join(" · ")].filter(Boolean)[0] || ""));
    return [`<h1 class="${shot ? "gl-cap" : size(words, h.classList.contains("big") || quiet)}">${quiet && !shot ? words : h.innerHTML}</h1>${under ? `<p class="gl-sub">${under}</p>` : ""}`, s?.keys?.length ? { say: "", keys: s.keys } : null];
  };
  P._earlier = function (said, T, now, o, held, at = null) { const r = _earlier.call(this, said, T, now, o, held, at); return this._glThen(r, !!this._trip && !held && !at && said.tone === "calm"); };
  P._later = function (nx, T, o) { const r = _later.call(this, nx, T, o); return this._glThen(r, false); };

  P._slot = function (s, off) {
    if (!s) return "";
    const v = this._view, mode = this._glMode, id = (k) => v.armed === this._id(k), low = (t) => t.slice(0, 1).toLowerCase() + t.slice(1);
    const at = (k) => ({ i: s.keys.indexOf(k), armed: id(k), doing: this._doing(k) }), dis = (d) => (d || off ? " disabled" : "");
    const slab = (k) => { const { i, armed, doing } = at(k); return `<button class="gl-slab${armed ? " gl-armed" : ""}" data-act="do" data-k="${i}"${dis(doing)}><span>${esc(doing || (armed ? "Tap again" : k.label))}</span>${armed ? `<small>to ${esc(low(k.label))}</small>` : ""}</button>`; };
    const quiet = (k) => { const { i, armed, doing } = at(k); return `<button class="gl-quiet${armed ? " gl-armed" : ""}" data-act="do" data-k="${i}"${dis(doing)}>${esc(doing || (armed ? (k.move ? "Tap again to start" : `Tap again to ${low(k.label)}`) : k.label))}</button>`; };
    let h = "";
    if (s.step) { const t = this._temp(s.step), air = s.step.air; h += `<div class="gl-step"><button data-act="less" aria-label="${air ? "Less air" : "Cooler"}">−</button><span aria-live="polite">${t}${air ? "%" : "°"}</span><button data-act="more" aria-label="${air ? "More air" : "Warmer"}">+</button></div>`; }
    const big = s.keys.filter((k) => !k.quiet && (mode === "do" || mode === "alarm" || k.act !== "package") && mode !== "past" && (mode !== "one" || (this._said?.loose || []).some((l) => l.key === v.sel))), small = s.keys.filter((k) => !big.includes(k));
    if (mode === "do" && this._glMore) h += pile(this).slice(0, 2).map((e, n) => { const p = this._picOf(e); return `<div class="gl-card${p ? "" : " gl-words"}" style="--i:${n + 1}">${p ? `<img src="${esc(p.url)}" data-pic="${esc(p.id)}" alt="">` : ""}</div>`; }).join("");
    if (s.hollow) h += `<div class="gl-slab gl-hollow">${s.hollow}</div>`;
    h += big.map(slab).join("");
    if (small.length) h += mode === "one" && big.length ? small.map((k) => `<button class="gl-word" data-act="do" data-k="${s.keys.indexOf(k)}"${dis(this._doing(k))}>${esc(this._doing(k) || k.label)}</button>`).join("") : `<div class="gl-pair">${small.map(quiet).join("")}</div>`;
    const armed = s.keys.some(id);
    if (v.more && mode === "say") h += `<div class="gl-pair"><button class="gl-quiet" data-act="${esc(v.more[0])}" data-k="${esc(v.more[2] || "")}">${esc(v.more[1])}</button></div>`;
    if (s.link && (mode === "say" || armed)) h += `<button class="gl-word" data-act="${esc(s.link[0])}" data-k="${esc(s.link[2] || "")}">${esc(s.link[1])}</button>`; // (that it is not wanted today is asked for with the first tap)
    if (s.after) h += `<div class="does">${v.note ? `${esc(v.note)} ` : ""}${s.after}</div>`;
    return h ? `<div class="gl-keys">${h}</div>` : "";
  };

  /** The hour rides on the finger, and the point that is now holds the line's end. */
  P._knob = function (x, width, how, who, zoom) {
    const r = _knob.call(this, x, width, how, who, zoom);     const line = this.shadowRoot.querySelector(".line"), marks = line.querySelector(".marks"); let el = line.querySelector(".gl-hour");
    if (!el) { el = document.createElement("div"); el.className = "gl-hour"; line.append(el); }
    if (this._drag === null && this._scrub === null && this._pick === null) marks.style.setProperty("--gl-x", `${(x + 18).toFixed(1)}px`);
    const t = this._glMode === "past" ? this._glWhen : "Now"; if (el.textContent !== t) { el.textContent = t; this._glWide = el.offsetWidth; }
    const w = this._glWide || el.offsetWidth; el.style.transform = `translateX(${Math.min(width - w, Math.max(0, x - w / 2)).toFixed(1)}px)`;
    return r;
  };

  P._render = function (...a) {
    this._glMode = "calm"; this._glPile = null; this._glMore = 0; this._glFoot = "";
    const r = _render.apply(this, a), set = (k, v) => (v ? this.getAttribute(k) !== v && this.setAttribute(k, v) : this.hasAttribute(k) && this.removeAttribute(k));
    if (!this._world) return r;
    set("gl", this._glMode); set("gl-pic", this._glPile?.length ? "1" : ""); set("gl-more", this._glMode === "do" && this._glMore ? String(Math.min(2, this._glMore)) : "");
    let foot = this.shadowRoot.querySelector(".gl-foot"); if (!foot) { foot = document.createElement("div"); foot.className = "gl-foot"; this.shadowRoot.querySelector(".screen").append(foot); }
    this._set(foot, this._glFoot); this._glDeck(); return r;
  };
  /** The pile on the page: each thing keeps its own card, so what comes forward has been there all along. */
  P._glDeck = function () {
    const wide = this.shadowRoot.querySelector(".wide"); let deck = wide.querySelector(".gl-deck");
    if (!deck) { deck = document.createElement("div"); deck.className = "gl-deck"; wide.prepend(deck); this._glTouch(wide); }
    const list = this._glPile || [], keep = new Map([...deck.children].filter((c) => !c.classList.contains("gl-go") && !c._glOff).map((c) => [c._glKey, c]));
    if (!list.length && !this._glPile) { if (!deck.querySelector(".gl-go")) deck.replaceChildren(); return; }
    list.forEach((it, i) => {
      let c = keep.get(it.key); keep.delete(it.key);
      if (!c) {
        c = document.createElement("div"); c._glKey = it.key; c.className = `gl-card${it.slab ? " gl-key" : it.pic ? "" : it.words.length > 38 ? " gl-words gl-many" : " gl-words"}`;
        if (it.pic) { const m = new Image(); m.alt = ""; m.dataset.pic = it.pic.id || ""; m.src = it.pic.url; c.append(m); } else if (it.words) c.append(it.words);
        deck.append(c); if (deck.children.length > 1 && !i && c.animate) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130 });
      } else if (it.pic && this._glMode === "door") { const m = c.querySelector("img"); if (m.dataset.pic !== it.pic.id) { m.dataset.pic = it.pic.id; m.src = it.pic.url; } } // (the porch, looked at anew)
      else if (it.pic && !c.querySelector("img")) { const m = new Image(); m.alt = ""; m.src = it.pic.url; c.className = "gl-card"; c.replaceChildren(m); }
      c.style.setProperty("--i", i); c._glPath = it.path;
      const opens = !i && !it.slab && !!it.path; c.toggleAttribute("inert", i > 0); for (const [k, v] of [["role", "button"], ["tabindex", "0"], ["aria-label", `${this.shadowRoot.querySelector("h1")?.textContent || "What is new"} Open it`]]) if (opens) c.setAttribute(k, v); else c.removeAttribute(k);
    });
    for (const c of keep.values()) { c.classList.add("gl-go"); setTimeout(() => c.remove(), 170); }
  };
  /** A thumb takes the top one away, to either side. The last one gone, the page is quiet again. */
  P._glTouch = function (wide) {
    let f = null; const deck = wide.querySelector(".gl-deck"), far = () => Math.max(1, wide.clientWidth);
    const top = () => (["see", "door"].includes(this._glMode) ? [...deck.children].filter((c) => !c._glOff && !c.classList.contains("gl-go")).sort((a, b) => a.style.getPropertyValue("--i") - b.style.getPropertyValue("--i"))[0] : this._glMode === "do" && this._glMore ? wide.querySelector(".gl-slab") : null);
    const move = (dx) => { f.el.style.transform = `translateX(${dx}px) rotate(${(dx * 0.012).toFixed(2)}deg)`; wide.style.setProperty("--p", Math.min(1, Math.abs(dx) / (far() * 0.55)).toFixed(3)); };
    wide.addEventListener("pointerdown", (e) => { const el = top(); if (!el || f || !(e.composedPath().includes(el))) return; f = { el, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: false, dx: 0 }; });
    wide.addEventListener("pointermove", (e) => {
      if (!f || f.id !== e.pointerId) return; const dx = e.clientX - f.x, dy = e.clientY - f.y;
      if (!f.on) { if (Math.abs(dx) < 8) return; if (Math.abs(dy) > Math.abs(dx)) { f = null; return; } f.on = true; f.from = dx; try { wide.setPointerCapture(e.pointerId); } catch (_) { /* gone */ } for (const c of wide.querySelectorAll(".gl-card")) c.classList.add(c === f.el ? "gl-held" : "gl-near"); f.el.style.transition = "none"; }
      f.dx = dx - f.from; f.v = (e.clientX - (f.lx ?? e.clientX)) / Math.max(1, e.timeStamp - (f.lt ?? e.timeStamp - 16)); f.lx = e.clientX; f.lt = e.timeStamp; move(f.dx);
    });
    const end = (e) => {
      if (!f || f.id !== e.pointerId) return; const { el, dx, v = 0, on: was } = f; f = null; if (!was) return;
      this._glNo = performance.now(); for (const c of wide.querySelectorAll(".gl-card")) c.classList.remove("gl-near", "gl-held"); el.style.transition = "";
      const away = e.type === "pointerup" && (Math.abs(dx) > far() * 0.28 || (Math.abs(v) > 0.45 && Math.sign(v) === Math.sign(dx)));
      if (!away) { el.style.transform = ""; wide.style.removeProperty("--p"); return; }
      const to = Math.sign(dx) * far() * 1.25, slab = el.classList.contains("gl-slab"), run = el.animate([{ transform: el.style.transform }, { transform: `translateX(${to}px) rotate(${Math.sign(dx) * 5}deg)` }], { duration: 230, easing: "cubic-bezier(.3,.6,.5,1)", fill: "forwards" });
      wide.style.setProperty("--p", "1");
      run.finished.catch(() => {}).then(() => {
        if (slab) { this._glUnder = performance.now() + UNDER; setTimeout(() => this._refresh(), UNDER + 50); el.style.transform = ""; run.cancel(); } // (a door is not put away: the button goes under the pile, and comes back)
        else if (el._glKey === "slab") { this._glUnder = 0; el._glOff = true; el.remove(); }
        else { el._glOff = true; el.remove(); this._glAway(el._glKey); }
        for (const c of deck.children) { c.style.transition = "none"; } wide.style.removeProperty("--p"); this._refresh();
        requestAnimationFrame(() => requestAnimationFrame(() => { for (const c of deck.children) c.style.transition = ""; }));
      });
    };
    wide.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("gl-card")) { e.preventDefault(); e.target.click(); } });
    wide.addEventListener("pointerup", end); wide.addEventListener("pointercancel", end);
  };
  P._glAway = function (key) {
    if (this._glMode === "door") { this._goAt = 0; _click.call(this, { composedPath: () => [{ dataset: { act: "seen" } }] }); return; } // (the package: until another one comes)
    const now = Date.now(); this._glPut.set(key, now); for (const [k, t] of this._glPut) if (now - t > 12 * 864e5) this._glPut.delete(k); try { localStorage.setItem(PUT, JSON.stringify([...this._glPut])); } catch (_) { /* for this screen only */ } if (pile(this).length) return;
    this._goAt = 0; _click.call(this, { composedPath: () => [{ dataset: { act: "seen" } }] }); // (all of it seen: put away for good, on every device)
  };
  P._click = function (e) {
    {
      if (performance.now() - (this._glNo || -1e4) < 350) return;
      const act = e.composedPath().find((n) => n.dataset && n.dataset.act)?.dataset.act;
      if (act === "seen") { this._view.open = null; this._goAt = 0; }
      if (!act && ["see", "past", "door"].includes(this._glMode)) { const c = e.composedPath().find((n) => n._glKey); if (c && this._glMode === "door") this._go(c._glPath); else if (c?._glKey === "slab") { this._glUnder = 0; this._refresh(); } else if (c) { const x = [...this._events, ...this._marks].find((y) => y.key === c._glKey); if (x) this._go(x.path); } return; }
    }
    return _click.call(this, e);
  };
}
