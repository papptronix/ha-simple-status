// One line. One sentence, one grey line under it, one thing under that.
// The grey line always says the most useful thing there is: when it came and what the camera saw, for how long, else what is on; and it ends
// in the caret, which opens all that was checked. The one thing is the button that puts it right, else the picture of what is new, else nothing.
// Of the day only a hint stands at the foot, except in danger: a point that is now, with the line fading away beside it. A
// finger that slides sideways, anywhere on the page, draws the line out of it, and the full stop of the sentence comes down as its dot.
// While there is news of a time out (the attribute trail) nothing of it has to be looked for: its line stands there with its pictures,
// and the newest one large, also over the button of what was left to put right.
import { byDay } from "../clock.js";
import { foremost, kinds } from "../trip.js";
import { carry, fresh, letGo, starts, still } from "./flick.js";
export const STYLE = `
:host([look="one-line"]) ha-card { --gold: #9A6C0C; --goldink: #1D1B18; --mark: var(--gold); --late: var(--gold); --rule: #DCD5C6; }
:host([look="one-line"]) ha-card.night { --gold: #E9B949; --goldink: #F1ECE2; --rule: #303134; }
:host([look="one-line"]) ha-card.alarm { --gold: #FFF6EE; --goldink: #FFF6EE; }
:host([look="one-line"]) .screen { height: var(--simple-status-height, min(560px, calc(100dvh - 190px))); min-height: 340px; } :host([look="one-line"]) .wide { min-height: 0; } :host([look="one-line"]:not([open])) .screen:not(:has(.slot.fill)) { height: auto; min-height: max(340px, var(--simple-status-height, min(560px, calc(100dvh - 190px)))); } :host([look="one-line"]:not([open])) .screen:not(:has(.slot.fill)) .wide { flex: 1 0 auto; } /* (large letters on a small screen: the page is as long as what it says) */ :host([look="one-line"]:not([own])) .screen { padding-bottom: 22px; } :host([look="one-line"]:not([own])) .line { margin-bottom: 10px; }
/* One typeface, two sizes: the sentence, and all the rest. */
:host([look="one-line"]) .screen { --s: min(12.2cqi, 9vh); --r: clamp(17px, 3.4cqi, 20px); padding-top: 22px; padding-bottom: 10px; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: default; }
:host([look="one-line"]) :is(.hr, .why, .saw, p.body, .also, .list li, .cap, .does, .cap button, .list .pick span) { font: 400 var(--r)/1.38 ui-serif, "New York", "Iowan Old Style", Georgia, serif; letter-spacing: -.003em; color: var(--soft); }
:host([look="one-line"]) :is(.saw, .also) b { font: inherit; color: var(--ink); margin-right: 6px; }
:host([look="one-line"]) h1 { margin-top: 0; letter-spacing: -.025em; line-height: 1.08; font-size: clamp(25px, 8.9cqi, 42px); } :host([look="one-line"]) h1.long { font-size: clamp(23px, 8cqi, 38px); } :host([look="one-line"]) h1.big { font-size: clamp(40px, 14.2cqi, 72px); line-height: 1; letter-spacing: -.035em; } :host([look="one-line"]) .alarm h1 { font-size: clamp(32px, 12.4cqi, 56px); }
/* The grey line, and the caret after its last word. A camera's words may need a second row; it stands under the sentence, so nothing over it moves. */
:host([look="one-line"]) .und { margin: 11px 0 0; position: relative; overflow-x: clip; font: 400 var(--r)/1.4 ui-serif, "New York", "Iowan Old Style", Georgia, serif; color: var(--soft); font-variant-numeric: tabular-nums; text-wrap: pretty; }
:host([look="one-line"]) .und b { font: inherit; color: var(--ink); margin-right: 5px; } :host([look="one-line"]) .und :is(.u, .o) { position: relative; background: none; color: var(--ink); font: inherit; padding: 0; margin: 0; border-radius: 4px; white-space: nowrap; } :host([look="one-line"]) .und :is(.u, .o)::after { content: ""; position: absolute; inset: -9px -3px; } :host([look="one-line"]) .und .sel { background: color-mix(in srgb, var(--ink) 12%, transparent); }
:host([look="one-line"]) .und .tail { white-space: nowrap; } :host([look="one-line"]) .und .more { display: inline-block; width: 22px; height: 1em; margin: 0; position: relative; vertical-align: baseline; } :host([look="one-line"]) .und .more::before { left: 9px; top: 0; width: 6px; height: 6px; } :host([look="one-line"]) .und .more.up::before { top: 4px; transform: scaleY(.8) rotate(-135deg); } :host([look="one-line"]) .und .more::after { content: ""; position: absolute; inset: -14px -400px -14px 2px; }
:host([look="one-line"]) .then h1 { opacity: 1; }
:host([look="one-line"]) h1 .w, :host([look="one-line"]) .night h1 .w, :host([look="one-line"]) .alarm h1 .w { background: none; color: var(--gold); padding: 0; margin: 0; text-decoration: none; }
:host([look="one-line"]) .then h1 .w, :host([look="one-line"]) .night.then h1 .w { color: inherit; } /* (nor is anything gold that has gone by: only the dot is in the hand) */
:host([look="one-line"]) h1 .w.sel, :host([look="one-line"]) .night h1 .w.sel { background: none; }
:host([look="one-line"]) :is(.why, .saw, p.body, .also) { margin: 14px 0 0; text-wrap: pretty; } :host([look="one-line"]) .also + .also { margin-top: 7px; }
/* Gold is what a finger can do something with. */
:host([look="one-line"]) :is(.u, p.body .o, .list .o, .list .u, .cap .u, .cap button, .does .u) { background: none; color: var(--goldink); font: inherit; padding: 0; margin: 0; }
/* The full stop. */
:host([look="one-line"]) .fin { white-space: nowrap; }
:host([look="one-line"]) .fs { display: inline-block; width: .22em; height: .22em; margin-left: .07em; border-radius: 50%; background: var(--gold); position: relative; vertical-align: baseline; }
:host([look="one-line"][day]) .fs { visibility: hidden; }
/* One thing under the sentence. */
:host([look="one-line"]) .slot { margin: 0; }
:host([look="one-line"]) .slot.fill { flex: 0 1 104cqi; min-height: 128px; margin: 16px 0 auto; max-height: none; } :host([look="one-line"]) .wide:has(.slot.fill) .grow { display: none; } :host([look="one-line"]) .wide { transition: padding .26s cubic-bezier(.3,.7,.2,1); }
:host([look="one-line"]) .shot { border-radius: 22px; } :host([look="one-line"][own][news]) .slot.fill, :host([look="one-line"][own][news]:not([open])) .top:not(:has(~ .slot.fill)) { touch-action: none; } /* (it can be flicked away) */ :host([look="one-line"]) .slot.fill .cap { margin: 10px 0 0; }
:host([look="one-line"]) .go { font: 500 19px/1.15 ui-serif, "New York", Georgia, serif; letter-spacing: -.01em; min-height: 58px; border-radius: 22px; }
:host([look="one-line"]) .go.quiet { box-shadow: inset 0 0 0 1px var(--faint); } :host([look="one-line"]) .go.armed { box-shadow: inset 0 0 0 2px var(--gold); }
:host([look="one-line"]) .cap { margin-bottom: 12px; } :host([look="one-line"]) .cap > button { margin-left: auto !important; }
:host([look="one-line"]) .cap b { font-weight: 400; } :host([look="one-line"]) .does { margin-top: 16px; display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: 20px; }
/* The day: there while it is measured, in the place of the one thing. */
:host([look="one-line"]) .line { position: absolute; left: var(--side); right: var(--side); bottom: 2px; pointer-events: none; }
:host([look="one-line"]) .line .marks { --hr: 46px; opacity: 0; transition: opacity .22s, --hr .36s cubic-bezier(.3,.7,.3,1); } :host([look="one-line"]:is([day], [trail])) .line .marks { --hr: 1500px; } :host([look="one-line"]:not([tone="alarm"])) .line .marks { opacity: 1; }
:host([look="one-line"]) .line .marks:not(.wide) { --a: calc(var(--hx, 100%) - var(--hr)); --b: calc(var(--hx, 100%) + var(--hr)); -webkit-mask-image: linear-gradient(90deg, transparent var(--a), #000 calc(var(--a) + 44px), #000 calc(var(--b) - 44px), transparent var(--b)); mask-image: linear-gradient(90deg, transparent var(--a), #000 calc(var(--a) + 44px), #000 calc(var(--b) - 44px), transparent var(--b)); margin: 0 -18px; border: solid transparent; border-width: 0 18px; }
:host([look="one-line"]) .marks > * { transition: opacity .22s; } :host([look="one-line"]:not([tone="alarm"], [day], [trail])) .marks > :not(.track) { opacity: 0; } :host([look="one-line"]:not([tone="alarm"], [day], [trail])) .track { background: var(--soft); opacity: .8; }
:host([look="one-line"]) .knob { visibility: hidden; transition: width .14s, height .14s, margin .14s, top .14s, box-shadow .14s; }
:host([look="one-line"][day]) .line .marks { opacity: 1; }
:host([look="one-line"][day]) .knob { visibility: visible; } :host([look="one-line"]:not([tone="alarm"]):not([day])) .knob, :host([look="one-line"]:not([tone="alarm"]):not([day])) .knob.lens { visibility: visible; top: 31.5px; width: 9px; height: 9px; margin-left: -4.5px; background: var(--soft); box-shadow: none; }
:host([look="one-line"]) :is(.hours, .name) { display: none; }
:host([look="one-line"][day]) .wide, :host([look="one-line"]:not([tone="alarm"])) .wide { padding-bottom: 66px; } /* (the line has its room at rest already: nothing moves when it comes) */ :host([look="one-line"][touch]:not([past])) .slot:not(.fill) { visibility: hidden; } /* (a finger at now: the button waits for it to be lifted) */
/* A picture and a button: the button stays at the foot, and the picture is as large under a finger as it was at rest. */
:host([look="one-line"][hand]) .slot.fill { flex: 1 1 auto; margin-bottom: 0; } :host([look="one-line"][hand]) .slot.fill .shot { flex: 0 1 104cqi; } :host([look="one-line"][hand]) .slot.fill .row { margin-top: auto; padding-top: 14px; } :host([look="one-line"][hand]) .slot.fill .cap + .row { padding-top: 0; }
:host([look="one-line"][hand]) .slot.fill:not(:has(.row)) { padding-bottom: var(--hand, 72px); } :host([look="one-line"][touch]:not([past])) .slot.fill :is(.row, .cap) { visibility: hidden; }
/* On a low screen the picture would be a strip with nobody's face in it: there the button stands beside it. */
@media (max-height: 760px) and (max-aspect-ratio: 1/1) {
  :host([look="one-line"][hand]) .slot.fill { display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) clamp(92px, 35%, 116px); column-gap: 12px; padding-bottom: 0 !important; min-height: 84px; } :host([look="one-line"][hand]) .slot.fill .shot { grid-area: 1 / 1 / 3 / 2; height: 100%; width: 100%; }
  :host([look="one-line"][hand]) .slot.fill:has(.row) .row { grid-area: 2 / 2; padding: 0; } :host([look="one-line"][hand]) .slot.fill .cap { grid-area: 1 / 2; align-self: end; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; margin: 0 4px 16px; font-size: 15px; text-align: right; } :host([look="one-line"][hand]) .slot.fill .go { font-size: 17px; padding: 8px 10px; min-height: 64px; }
}
:host([look="one-line"]) .ev.sel { box-shadow: 0 0 0 2.5px var(--bg); }
:host([look="one-line"]) .track { height: 1px; } :host([look="one-line"]) .seg.in, :host([look="one-line"]) .seg.out { top: 35.5px; height: 1px; border-radius: 0; background: var(--soft); } :host([look="one-line"]) .seg.late { top: 34.5px; height: 3px; background: var(--ink); } :host([look="one-line"]) .line .ev.bad { background: var(--ink); }
:host([look="one-line"]) .knob, :host([look="one-line"]) .knob.lens, :host([look="one-line"]) .knob.lens.small { background: var(--gold); top: 28px; width: 16px; height: 16px; margin-left: -8px; box-shadow: 0 0 0 4px var(--bg); }
:host([look="one-line"]) .knob.hoop.lens { background: transparent; top: 16.5px; width: 39px; height: 39px; margin-left: -19.5px; box-shadow: 0 0 0 2px var(--gold); }
/* Opened: all of it, a line each. No ticks: what is not in order is the sentence. */
:host([look="one-line"]) .list { margin: 14px 0 0; animation: open .24s ease-out; } @keyframes open { from { opacity: 0; translate: 0 -6px; } }
:host([look="one-line"]) .list li { display: block; padding: 0 0 7px; transition: opacity .2s; } :host([look="one-line"]) .list:has(.sel) li:not(:has(.sel)) { opacity: .5; } :host([look="one-line"]) .list li em { display: none; }
/* (a large house: the lines go on under the edge, and only they scroll) */
:host([look="one-line"][open]) .top { min-height: 0; display: flex; flex-direction: column; } :host([look="one-line"][open]) .top > * { flex: none; } :host([look="one-line"][open]) .top:has(~ .slot.fill) { flex: none; } /* (a word was touched, and a picture is there: the words keep their room) */
:host([look="one-line"][open]) .top > .list { flex: 0 1 auto; min-height: 0; overflow-y: auto; scrollbar-width: none; overscroll-behavior: contain; padding-bottom: 18px; -webkit-mask-image: linear-gradient(#000 calc(100% - 26px), transparent); mask-image: linear-gradient(#000 calc(100% - 26px), transparent); } :host([look="one-line"][open]) .grow { min-height: 0; }
/* Open, the thing at the foot is as wide as the page; on its side it has the right half, where a thumb is, and the words the left. */
@container (min-width: 560px) { :host([look="one-line"]) .slot { width: 100%; align-self: stretch; } }
@media (min-aspect-ratio: 1/1) { @container (min-width: 560px) {
  :host([look="one-line"]) .screen { --r: 17px; }
  :host([look="one-line"]) .wide, :host([look="one-line"]) .wide:has(.slot.fill) { display: flex; margin-bottom: 0; }
  :host([look="one-line"]) .wide h1:not(.big), :host([look="one-line"]) .wide:has(.slot.fill) h1:not(.big) { font-size: clamp(28px, 5.4cqi, 44px); }
  :host([look="one-line"]) .slot:not(.none), :host([look="one-line"]) .slot.fill { position: absolute; right: var(--side); bottom: 10px; width: calc(50% - 18px); }
  :host([look="one-line"]:not([own])) .slot:not(.none), :host([look="one-line"]:not([own])) .slot.fill { bottom: 22px; }
  :host([look="one-line"]) .slot.fill { top: 4px; margin: 0; transition: bottom .26s cubic-bezier(.3,.7,.2,1); } :host([look="one-line"][day]) .slot:not(.none), :host([look="one-line"]:not([tone="alarm"])) .slot:not(.none) { margin: 0; bottom: 74px; } :host([look="one-line"][day]:not([own])) .slot:not(.none), :host([look="one-line"]:not([tone="alarm"]):not([own])) .slot:not(.none) { bottom: 88px; }
  :host([look="one-line"]) .slot:not(.none):not(.fill) { width: calc(45% - 14px); } :host([look="one-line"]) .list { width: 55%; } :host([look="one-line"]) .top:has(~ .slot.fill) { width: calc(50% - 18px); }
} }
`;

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const h1 = (html) => (html.match(/<h1[\s\S]*<\/h1>/) || [""])[0], of = (html, c) => (html.match(new RegExp(`<p class="${c}">[\\s\\S]*?</p>`)) || [""])[0], inner = (p) => p.replace(/^<p[^>]*>|<\/p>$/g, "");
const GOLDEN = (html) => html.replace(/([^\s<>]+)\.(<\/(?:button|span)>)?<\/h1>/, (_, last, end = "") => `<span class="fin">${last}<i class="fs"></i></span>${end}</h1>`);
const li = (html, more = "") => (html ? `<li${more}><span>${html}</span></li>` : "");
const bare = (s) => s.trim().replace(/\.(<\/(?:span|button)>)*$/, "$1"); // (the one full stop is the sentence's)
const lines = (html) => inner(of(html, "body")).split(/(?<=\.(?:<\/span>)?) (?=[A-Z<])/).filter(Boolean);
const plain = (html) => html.replace(/<[^>]+>/g, ""), cap = (s) => s.slice(0, 1).toUpperCase() + s.slice(1);
/** What is on, in as few words as say it: "TV on, 3 rooms lit, bed at 88°". Anything not known here stands as it was written. */
const short = (html) => { const s = bare(html.replace(/<\/?span[^>]*>/g, "")); return s
  .replace(/^Lights (?:are|were) on in (.*)$/, (_, r) => `${r.replace(/(^| )the /g, "$1")} lit`).replace(/ (?:is|was) (\d+(?: |&nbsp;)?% done(?:<\/button>)?)$/, " $1").replace(/^(?:The |the )?(<button.*?<\/button>|[^<]*?) (?:is|are|was|were)( still)? on(?: in .*)?$/, "$1 on").replace(/^(?:The |the )?(<button.*?<\/button>|[^<]*?) (?:is|was)( still)? playing in .*$/, "$1 on")
  .replace(/^A (<button[^>]*>package<\/button>|package) ha[sd] been /, "$1 ").replace(/^Your bed (?:is|was) at /, "bed at ").replace(/^The /, "").replace(/, as usual at this hour$/, ""); };

export function lay(P) {
  try { CSS.registerProperty({ name: "--hr", syntax: "<length>", inherits: true, initialValue: "46px" }); } catch (_) { /* had it, or draws at once */ }
  const { _build, _render, _gone, _now, _earlier, _later, _slot, _set, _knob, _click } = P;
  P._sub = { words: [], when: "", out: null, slid: false, page: null, sorts: [], run: null, nth: -1 }; // (sorts: who came by, by kind; run, nth: the kind that was touched, and which of it is shown; words, when: what the line over the sentence would have said; out: the day is on the page; slid: this touch was no tap)

  // ---- what it writes ----------------------------------------------------------------------------------------------
  P._head = function (when, words, corner, opens) {
    this._sub.when = esc(when); this._sub.words = words.filter(Boolean).map((w) => (Array.isArray(w) ? w[0] : esc(w))); return ""; // (names, as they are written; only what stands in a list is HTML already)
  };
  P._set = function (el, html) { return _set.call(this, el, el.classList?.contains("top") ? GOLDEN(html) : html); };
  const first = (html) => html.replace(/^(<button[^>]*>)?([a-z])/, (_, b = "", c) => b + c.toUpperCase());
  const lead = (when) => (when ? `<b>${cap(when)}</b> ` : "");
  /** The grey line. opens: it ends in the caret. */
  const und = (card, html, opens = true) => {
    html = html.replace(/<button[^<]*<\/button>,/g, `<span class="tail">$&</span>`); // (no row begins with a comma)
    const open = card._view.open === "checked", at = `data-act="proof" aria-expanded="${open}" aria-label="${open ? "Close what was checked" : "What was checked"}"`;
const more = opens ? `<button class="more${open ? " up" : ""}" ${at}></button>` : "", tail = html.match(/^([\s\S]*?)([^\s<>]+|<button[^<]*<\/button>)$/);
    return `<div class="und">${more && tail ? `${tail[1]}<span class="tail">${tail[2]}${more}</span>` : html + more}</div>`;
  };
  const join = (l) => l.filter(Boolean).map((x, i) => (i ? x.replace(/^(?:Every|No)(?=one\b|body\b)/, (w) => w.toLowerCase()) : x)).join(", ");
  /**
   * Who came by, while somebody is home: "a visit, 3 packages today". Each kind is a word of its own, and a touch shows the last
   * of them; "1 of 3" behind its hour leads to the one before it. (Not the package that lies at the door: the line has said it.)
   * The day's line goes back over midnight, and what stands there from before is not of today: "a visit today, a package last night".
   */
  const came = (card, now, h12) => {
    const at = card._said?.package?.since, l = card._trip ? [] : card._marks.filter((m) => !(at && Math.abs(m.box - at) < 5)), o = { h12, now, each: true }; card._sub.sorts = []; if (!l.length) return "";
    const word = (list, t) => { const keys = list.map((m) => m.key).reverse(); card._sub.sorts.push(keys); return `<button class="u" data-act="fresh" data-k="${esc(keys[0])}">${esc(t)}</button>`; };
    if (l.length === 1) return word(l, `${bare(card._there(l[0], now, { h12 }, true).t).replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase())} ${byDay(l, now, card._world.tz)[0].day}`);
    const few = (bits, list, n) => { if (bits.length <= n) return bits; const top = foremost(bits).slice(0, n - 1), rest = list.filter((m) => !top.some((b) => b.list.includes(m))); return [...top, { text: `${rest.length} more`, list: rest }]; };
    const days = byDay(l, now, card._world.tz).map((d) => ({ ...d, bits: kinds(d.list, o) })), full = days.reduce((n, d) => n + d.bits.length, 0) > 3; // (three words at the most: of two days the later one has two of them)
    return days.map((d, i) => `${few(d.bits, d.list, days.length < 2 ? 3 : full ? 2 - i : 3).map((b) => word(b.list, b.text)).join(days.length < 2 ? ", " : " and ")} ${d.day}`).join(", "); // (and: so that it is plain which words are of which day)
  };
  /** Behind a thing that was come to by its kind: which of them it is, and the way to the one before it. */
  const nth = (card, key) => { const l = card._sub.run, i = l && card._drag === null && l[card._sub.nth] === key ? card._sub.nth : -1; return i < 0 || l.length < 2 ? "" : `<button class="u" data-act="before" data-k="${esc(l[(i + 1) % l.length])}" aria-label="${i + 1} of ${l.length}. Show ${i + 1 < l.length ? "the one before" : "the last one"}">${i + 1} of ${l.length}</button>`; };
  /** Whether the picture of a package comes back when this is closed. */
  const lies = (card) => { const open = card._view.open; card._view.open = null; try { return card._lies(); } finally { card._view.open = open; } };
  /** All there is to know, behind the caret: a line each, and none with a full stop of its own. What is on comes first: that is what a finger comes for. */
  const all = (card, said, now, html) => {
    const n = card._next?.first, news = card._news || [], trip = card._trip;
    const why = said.tone === "note" ? plain(of(html, "why")).split(/(?<=\.) /).slice(1) : [], body = lines(html), on_ = card._sub.words.filter((w) => !/^Out |^since /.test(plain(w)));
    const rows = card._checked(said, true).replace(/^<ul class="list">|<\/ul>$/g, "").replace(/ · /g, ", ").replace(/\.<\/span><\/li>/g, "</span></li>");
    const next = n && !trip?.out && said.tone === "calm" ? `${esc(cap(n.say))} ${/^around /.test(n.at) ? "" : "at "}${n.at}` : "", put = trip && news.length && said.tone === "calm" ? `<button class="u" data-act="seen">Clear what is new</button>` : lies(card) ? `<button class="u" data-act="seen">Put the picture of the package away</button>` : trip && news.length ? `<button class="u" data-act="fresh">${bare(plain(card._tripTitle(said, now, { h12: true })))}</button>` : "";
    const away = put && said.tone === "note" && trip && !news.some((e) => e.going) ? `<button class="u" data-act="seen">Clear what is new</button>` : "";
    return `<ul class="list">${why.map((x) => li(bare(x))).join("")}${card._missing(said)}${[...body, body.length || said.tone === "note" ? cap(join(on_)) : ""].map((x) => li(bare(x))).join("")}${rows}${li(next)}${li(put)}${li(away)}</ul>`;
  };
  /** The newest thing of a time out, as it is shown at rest: its hour and what the camera saw, for the grey line, and its picture. */
  const last = (card, now, o) => {
    const e = card._events[card._chosen()], pick = card._pick; if (!e || e.cleared) return null;
    card._pick = e.key; const at = card._picked(now, o)?.when || ""; card._pick = pick;
    const s = card._shot(e, false, card._world.tz, o), shot = s.shot ? { ...s.shot, line: "", of: e.key } : null;
    return { grey: `${lead(at.replace(/^(\d+:\d+) [AP]M$/, "$1"))}${shot ? esc(shot.what) : s.say}`, shot };
  };
  P._gone = function (said, nx, now, o) {
    const open = this._view.open, [h, s] = _gone.call(this, said, nx, now, o), x = this._sub, v = this._view, news = this._news;
    if (open && !v.open && this._trip) v.open = open; // (back home it opens too)
    let grey = join([x.words[0]?.replace(/^Out since /, "Since "), ...lines(h).map(short), ...x.words.slice(1)]);
    if (s?.shot || (s && !s.keys?.length && !s.step && s.say)) { // (a thing that is new: when, and what the camera saw)
      const i = this._chosen(), e = this._events[i], pick = this._pick; let at = "";
      if (e) { this._pick = e.key; at = this._picked(now, o)?.when || ""; this._pick = pick; }
      const what = s.shot ? s.shot.line : s.say; s.shot ? (s.shot.line = "") : (s.say = "");
      if (at && news.length) grey = what ? `${lead(at.replace(/^(\d+:\d+) [AP]M$/, "$1"))}${what}` : join([`<b style="margin:0">${cap(at.replace(/^(\d+:\d+) [AP]M$/, "$1"))}</b>`, ...lines(h).map(short), x.words[x.words.length - 1]]);
    }
    if (v.note) grey = esc(v.note.replace(/\.$/, ""));
    const head = h1(h) + und(this, grey);
    if (v.note && !v.open && !v.sel && s && !s.shot && !s.keys?.length && !s.step) { const l = news.length ? last(this, now, o) : null; if (l?.shot) return [head, { ...s, shot: l.shot }]; } // (a word about what was just done takes no picture away)
    if (v.open !== "checked") return [head, news.length && !this.hasAttribute("own") && !this._stale && !news.some((e) => e.going) && !s?.keys?.length && !s?.step ? { say: "", keys: [], ...s, link: ["seen", "Clear"] } : s]; // (where no flick is: the word)
    return [head + all(this, said, now, h), s?.keys?.length || s?.step || /^didnt:/.test(v.sel || "") ? s : null];
  };
  P._now = function (said, nx, now, o) {
    const was = _now.call(this, said, nx, now, o), h = was[0], v = this._view, x = this._sub, held = !!x.when; let s = was[1];
    x.both = false;
    if (said.tone === "alarm") return [h1(h) + und(this, bare(plain(of(h, "body"))), false), s];
    const temp = x.words[x.words.length - 1], busy = lines(h).map(short), who = x.words[0], some = x.words.slice(1, -1).filter((w) => /offline/.test(plain(w)));
    let grey = held ? `${lead(x.when)}${temp || ""}` : said.tone === "note" ? bare(plain(of(h, "why")).split(/(?<=\.) (?=[A-Z])/)[0] || "") || join(x.words) : join([...busy, came(this, now, o.h12), ...(busy.length ? [] : [who]), ...some, x.words.length > 1 ? temp : ""]);
    // Something was left to put right, and there is news of the time out: both. How long it has been so, then who came last.
    const live = !this._stale && this._hass.connected !== false, l = said.tone === "note" && live && !held && this._trip && this._news.length && !v.open && !v.sel ? last(this, now, o) : null;
    if (l) { const why = bare(plain(of(h, "why")).split(/(?<=\.) (?=[A-Z])/)[0] || ""); x.both = true; grey = `${why ? `${why}. ` : ""}${l.grey}`; if (l.shot) s = { say: "", keys: [], ...s, shot: l.shot }; if (!this.hasAttribute("own") && !this._news.some((e) => e.going) && !s?.link) s = { say: "", keys: [], ...s, link: ["seen", "Clear"] }; }
    if (v.note) grey = esc(v.note.replace(/\.$/, ""));
    const head = h1(h) + und(this, first(grey), !this._stale && !held);
    if (v.open === "list") return [head + this._list(said), s];
    if (v.open !== "checked") return [head, s];
    return [head + all(this, said, now, h), s?.keys?.length || s?.step || /^didnt:/.test(v.sel || "") ? s : null];
  };
  /** A moment of the line: the same three. The grey line begins with its hour. */
  P._earlier = function (said, T, now, o, held, at) {
    const [h, s] = _earlier.call(this, said, T, now, o, held, at), x = this._sub, what = s?.shot ? s.shot.line : s && !s.keys.length ? s.say : ""; if (s?.shot) s.shot.line = "";
    const rest = what ? what.replace("</b> · ", "</b> ").replace(/<b>/g, "<b>") : first(join([!held && !at && said.tone === "note" ? bare(plain(of(h, "why"))) : "", ...lines(h).map(short), ...x.words]));
    let when = x.when, tell = rest;
    if (what && /<b>/.test(rest)) { // (several behind one dot: the hour, and the day, of the one that is told)
      const e = this._events.find((v) => v.key === s.shot?.of) || at, pick = this._pick; tell = rest.replace(/<b>.*?<\/b> ?/, "");
      if (e) { this._pick = e.key; when = this._picked(now, o)?.when || when; this._pick = pick; } else when = rest.match(/<b>(.*?)<\/b>/)[1];
    }
    return [h1(h) + und(this, `${lead(when)}${[tell, nth(this, held?.key)].filter(Boolean).join(/[.!?]$/.test(tell) ? " " : ", ")}`, false), s && !s.shot && !s.keys.length ? null : s];
  };
  P._later = function (nx, T, o) { const r = _later.call(this, nx, T, o); const b = of(r[0], "body") || of(r[0], "why"); return [h1(r[0]) + und(this, `${lead(this._sub.when)}${b ? bare(inner(b)) : ""}`, false), r[1]]; };
  P._slot = function (s, off) {
    // An offer is its button; why, and how to have it gone for today, stand there once it was touched.
    if (s?.link && !this._view.armed && s.keys?.some((k) => k.move)) s = { ...s, say: "", link: null };
    if (s?.shot && !s.shot.of) s = { ...s, shot: { ...s.shot, of: this._events[this._chosen()]?.key } }; // (the same picture under a finger stays the same picture)
    if (s?.after) s = { ...s, after: s.after.replace("Silence for 10 minutes", "Silence for 10 min").replace("</button> · <button", "</button><button") };
    const v = this._view, note = v.note; if (note) v.note = ""; // (it is said in the grey line)
    try { return _slot.call(this, s, off); } finally { v.note = note; }
  };
  P._click = function (e) {
    const { act, k } = e.composedPath().find((n) => n.dataset && n.dataset.act)?.dataset || {};
    if (act === "fresh" || act === "before") { const l = this._news; if (this._trip && l.length) this._choose(l[l.length - 1].key); else { const m = this._marks.find((x) => x.key === k); if (m) { if (act === "fresh") this._sub.run = this._sub.sorts.find((s) => s[0] === k) || null; this._sub.nth = (this._sub.run || []).indexOf(k); this._view.open = null; this._with = null; this._scrub = m.on; this._held = this._aim = m.key; this._letGo(); this._refresh(); } } return; }
    if (act === "seen" && this._view.open) { if (!this._settled(performance.now())) return; this._view.open = null; this._goAt -= 1000; } // (it stands where nothing stood: no second tap lands on it)
    return _click.call(this, e);
  };

  // ---- the full stop -----------------------------------------------------------------------------------------------
  // The ring is a bead between things, and opens to hold the one it stands on.
  P._knob = function (x, width, how, who, zoom) {
    this._knobWas = who === "finger" && this._knobWas?.who !== "finger" && !this._sub.home ? null : this._knobWas; this._sub.home = this._drag !== null && !!this._homed; // (it leaves now, or is drawn into it, in one move)
    // On a face of the day it closes around it, whatever few pixels beside it the finger is: in a pile a ring askew would hold half of the next one.
    const face = this._trip ? null : this.shadowRoot.querySelector(".ev.face.held"), mid = face ? parseFloat(face.style.left) : NaN, on = Math.abs(mid - x) < 9;
    _knob.call(this, on ? mid + (x - mid) / 4 : x, width, how, who, zoom);
    if (who === "now") this.shadowRoot.querySelector(".marks").style.setProperty("--hx", `${(x + 18).toFixed(1)}px`); // (where the hint stands)
    const near = on || (this._trip && this._pick !== null && this.shadowRoot.querySelector(".ev.held:not(.bare)") && (this._spots || []).some((s) => Math.abs(s.x - x) < 7));
    this.shadowRoot.querySelector(".knob").classList.toggle("hoop", !!near);
  };
  /** It is one dot: from the end of the sentence down to the finger, and home again. */
  const fly = (el, from, ms) => {
    if (!el?.animate || !from?.width || still()) return;
    const to = el.getBoundingClientRect(); if (!to.width) return;
    const x = from.left + from.width / 2 - to.left - to.width / 2, y = from.top + from.height / 2 - to.top - to.height / 2, k = from.width / to.width;
    el.animate([{ translate: `${x}px ${y}px`, scale: k }, { translate: "0px 0px", scale: 1 }], { duration: ms, easing: "cubic-bezier(.3,.75,.2,1)" });
  };
  P._reels = function () { return !!this._sub.out && this._scrub !== null; }; // (the day comes as it is to be, and goes as it was: only a line that stays is seen to move)
  P._render = function (...a) {
    const root = this.shadowRoot, q = (s) => root.querySelector(s), x = this._sub, from = q(x.out ? ".knob" : ".fs")?.getBoundingClientRect(), r = _render.apply(this, a);
    // The page opens with the day for a moment, and its dot becomes the full stop: that is where it is found again.
    if (!x.met && q(".fs")) { x.met = true; if (!still() && !q(".go")) { x.hello = true; setTimeout(() => { x.hello = false; this._refresh(); }, 380); } }
    const out = this._drag !== null || this._scrub !== null || this._pick !== null || !!x.hello;
    // News of a time out: its line stands there at rest too. And how much room the button under the picture has: kept while a finger is on the line.
    this.toggleAttribute("trail", !!this._trip && !!this._news?.length && this._said?.tone !== "alarm" && !this._stale);
    if (this._drag === null && this._scrub === null && this._pick === null) { const row = q(".slot.fill .row"), hand = !!row && !!q(".slot.fill .shot"); this.toggleAttribute("hand", hand); if (hand) q(".slot").style.setProperty("--hand", `${(row.offsetHeight + (q(".slot .cap")?.offsetHeight || 0)).toFixed(0)}px`); }
    if (out !== x.out) { const first = x.out === null; x.out = out; this.toggleAttribute("day", out); if (!first) fly(q(out ? ".knob" : ".fs"), from, out ? 260 : 380); }
    return r;
  };

  // ---- a finger on the page ----------------------------------------------------------------------------------------
  // Sideways, anywhere: the day comes, and its dot goes from where it stands (now, or what was found before) as the finger goes. So it does not
  // matter where a finger comes down, and one that only rests has moved nothing. On the line itself, while it is there, the dot is under the finger.
  P._build = function (...a) {
    const r = _build.apply(this, a), page = this.shadowRoot.querySelector(".screen");
    if (this._sub.page === page) return r;
    this._sub.page = page;
    let g = null;
    const row = () => this.shadowRoot.querySelector(".line").getBoundingClientRect(), shows = () => this.hasAttribute("day") || this.hasAttribute("trail"), onLine = (y) => shows() && !this._sub.hello && y > row().top - 6;
    // The first few pixels only make it a slide: the dot sets out from where it stands, without a jump, and has soon made up for them. So a
    // finger that comes back to where it came down has the dot back where it was.
    const went = (d) => { const m = Math.abs(d); return m <= 9 ? 0 : d - Math.sign(d) * 9 * Math.exp((9 - m) / 24); };
    // Where the dot goes with the finger: from the one end of its way to the other, wherever it began, and never much faster than the finger.
    const to = (x) => {
      const l = row(); if (g.abs) return x;
      const b = page.getBoundingClientRect(), a = Math.max(0, b.left) + 12, z = Math.min(innerWidth, b.right) - 12, k = (room, way) => Math.min(2.2, Math.max(1, room / Math.max(1, way)));
      const v = g.at + went(x - g.x) * (x < g.x ? k(g.at - l.left, g.x - a) : k(l.right - g.at, z - g.x));
      if (v < l.left || v > l.right) { g.x = x; g.at = v < l.left ? l.left : l.right; } // (at an end of the line: the way back begins here)
      return Math.min(l.right, Math.max(l.left, v));
    };
    const begin = (x, t) => {
      const k = this.shadowRoot.querySelector(".knob").getBoundingClientRect(), l = row();
      g.mode = "time"; this._sub.slid = true; this._sub.run = null; g.abs = onLine(g.y); g.at = k.width ? Math.min(l.right, Math.max(l.left, k.left + k.width / 2)) : l.right;
      try { page.setPointerCapture(g.id); } catch (_) { /* gone already */ }
      this._drag = g.id; this._stop = null; this._at = null; this._met = new Set(); this._rest = null;
      this._scrubTo(to(x), t); this._fetch();
    };
    page.addEventListener("pointerdown", (e) => {
      if (!this._world || e.button > 0 || g || (e.pointerType === "touch" && (e.clientX < 14 || e.clientX > innerWidth - 14))) return; // (the edge of the screen is the phone's own)
      this._sub.slid = false; g = { id: e.pointerId, x: e.clientX, y: e.clientY, y0: e.clientY, mode: "", flick: starts(this, e), trail: [] };
    });
    page.addEventListener("pointermove", (e) => {
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y0;
      if (!g.mode && Math.abs(dx) > 9 && Math.abs(dx) >= Math.abs(dy)) { if (this._said?.tone === "alarm" && this._scrub === null) g.mode = "none"; else begin(e.clientX, e.timeStamp); } // (danger has the screen to itself)
      else if (!g.mode && dy < -9 && g.flick) { g.mode = "away"; this._sub.slid = true; try { page.setPointerCapture(g.id); } catch (_) { /* gone */ } }
      else if (!g.mode && Math.abs(dy) > 12) g.mode = "none";
      if (g.mode === "time") this._scrubTo(to(e.clientX), e.timeStamp);
      if (g.mode === "away") { g.trail.push([e.timeStamp, e.clientY]); while (g.trail.length > 2 && e.timeStamp - g.trail[0][0] > 90) g.trail.shift(); carry(this, dy); }
    });
    const end = (e) => {
      if (!g || e.pointerId !== g.id) return;
      const { mode, y0, trail } = g; g = null;
      if (mode === "time") this._lift();
      if (mode === "away") { const a = trail[0]; letGo(this, e.clientY - y0, a && e.timeStamp > a[0] ? (a[1] - e.clientY) / (e.timeStamp - a[0]) : 0, e.type !== "pointerup"); }
    };
    page.addEventListener("pointerup", end); page.addEventListener("pointercancel", end); page.addEventListener("lostpointercapture", (e) => { if (e.target === page) end(e); });
    page.addEventListener("contextmenu", (e) => { e.preventDefault(); });
    page.addEventListener("dragstart", (e) => e.preventDefault());
    page.addEventListener("touchmove", (e) => { if (g && (g.mode === "time" || g.mode === "away") && e.cancelable) e.preventDefault(); }, { passive: false }); // (a finger that has the day has only the day)
    page.addEventListener("click", (e) => { if (this._sub.slid) { this._sub.slid = false; e.stopPropagation(); e.preventDefault(); } }, true); // (what ends a slide is no tap)
    page.addEventListener("click", (e) => { // a tap: on the line, what stands there; anywhere else (not on a button), back to now
      if (!this._world) return;
      if (this._scrub === null && this._pick === null) { // at rest: only on a thing that stands there, never on the line between them
        const x = e.clientX - row().left, s = this.hasAttribute("trail") && onLine(e.clientY) && !this._stale ? [...(this._spots || [])].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0] : null;
        if (s && Math.abs(s.x - x) <= 24) { this._stop = null; this._at = null; this._sub.run = null; this._choose(s.key, s.dot || null); }
        return;
      }
      if (onLine(e.clientY)) { this._sub.run = null; this._stop = null; this._at = null; this._met = new Set(); this._scrubTo(e.clientX, performance.now()); this._letGo(); this._refresh(); return; }
      if (!e.composedPath().some((n) => n.dataset && n.dataset.act)) this._letGo(0);
    });
    return r;
  };
}
