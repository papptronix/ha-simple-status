// A small stand-in for the browser, enough to drive the card's element in node: timers and frames run on a clock the
// test moves by hand, and each part of the page is kept as its HTML text (nothing is parsed).
export const clock = { now: 0, perf: 0 };

let timers = new Map(), tid = 1, rafs = new Map(), rid = 1;
globalThis.setTimeout = (fn, ms = 0) => { const id = tid++; timers.set(id, { fn, at: clock.perf + ms }); return id; };
globalThis.clearTimeout = (id) => timers.delete(id);
globalThis.setInterval = (fn, ms) => { const id = tid++; timers.set(id, { fn, at: clock.perf + ms, every: ms }); return id; };
globalThis.clearInterval = (id) => timers.delete(id);
globalThis.requestAnimationFrame = (fn) => { const id = rid++; rafs.set(id, fn); return id; };
globalThis.cancelAnimationFrame = (id) => rafs.delete(id);
Date.now = () => clock.now * 1000;
Object.defineProperty(globalThis, "performance", { value: { now: () => clock.perf }, configurable: true, writable: true });

/** Draw what is waiting for a frame. */
export function frame() { const l = [...rafs.values()]; rafs = new Map(); for (const f of l) f(); }
/** Move time on by ms: the timers that fall due fire in order, then a frame is drawn. */
export function advance(ms) {
  const end = clock.perf + ms;
  for (;;) {
    const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
    if (!due) break;
    const [id, t] = due;
    clock.now += (t.at - clock.perf) / 1000; clock.perf = t.at;
    if (t.every) t.at += t.every; else timers.delete(id);
    t.fn();
  }
  clock.now += (end - clock.perf) / 1000; clock.perf = end;
  frame();
}
/** The screen sleeps for ms (a phone in a pocket): the clocks move on, no timer runs meanwhile, and what fell due fires once on waking. */
export function sleep(ms) { clock.now += ms / 1000; clock.perf += ms; for (const t of timers.values()) if (t.at < clock.perf) t.at = clock.perf; }
/** Let the promises settle (history read, service calls), then draw. */
export async function flush() { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); frame(); }

const kept = new Map();
globalThis.localStorage = { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k), clear: () => kept.clear() };
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
globalThis.window = globalThis;
export const pushed = [];
globalThis.history = { pushState: (...a) => pushed.push(a) };
globalThis.CustomEvent = class { constructor(type, o = {}) { this.type = type; this.detail = o.detail; } };
globalThis.dispatchEvent = () => true;

class Part {
  constructor() { this.innerHTML = ""; this.style = { setProperty() {}, removeProperty() {} }; this.className = ""; this.dataset = {}; this.on = {}; }
  addEventListener(t, f) { this.on[t] = f; }
  setAttribute() {} setPointerCapture() {} focus() {}
  getBoundingClientRect() { return { left: 0, width: 288, height: 72 }; }
  contains() { return false; }
  querySelectorAll() { return []; }
  querySelector() { return null; }
  get children() { return []; }
}
const PARTS = ["ha-card", ".top", ".slot", ".aloud", ".line", ".marks", ".knob", ".hours"];
class Root {
  constructor() { this.parts = {}; this.on = {}; this.activeElement = null; this._html = ""; }
  set innerHTML(v) { this._html = v; for (const s of PARTS) this.parts[s] = new Part(); }
  get innerHTML() { return this._html; }
  querySelector(s) { return this.parts[s] || null; }
  addEventListener(t, f) { this.on[t] = f; }
}
globalThis.HTMLElement = class {
  constructor() { this.isConnected = false; this.events = []; }
  attachShadow() { this.shadowRoot = new Root(); return this.shadowRoot; }
  dispatchEvent(e) { this.events.push(e); return true; }
};
const defined = new Map();
globalThis.customElements = { define: (n, c) => defined.set(n, c), get: (n) => defined.get(n) };
console.info = () => {};

await import("../src/card.js");

/** A card on the page, set up with these options. */
export function card(options) { const el = new (customElements.get("simple-status-card"))(); el.setConfig({ look: "timeline", ...options }); connect(el); return el; }
export function connect(el) { el.isConnected = true; el.connectedCallback(); }
export function disconnect(el) { el.isConnected = false; el.disconnectedCallback(); }
/** A tap on the thing with this data-act (and data-k). */
export function tap(el, act, k) { el.shadowRoot.on.click({ composedPath: () => [{ dataset: { act, ...(k !== undefined ? { k } : {}) } }] }); }
/** Drag the day line to x (0 .. 288) and let go. From now: while a past moment is shown, the line ends at now (see _close). */
export function scrub(el, x) { if (el._ended) { el._toNow(); frame(); } const line = el.shadowRoot.parts[".line"]; line.on.pointerdown({ pointerId: 1, clientX: x, button: 0 }); line.on.pointerup({ pointerId: 1 }); frame(); }
/** A finger on the line: down at the first [x, ms] and moved to each next one (ms: when the finger was looked at), not let go. on: a drag that goes on. */
export function drag(el, path, on = false) { const line = el.shadowRoot.parts[".line"]; path.forEach(([x, t], i) => line.on[i || on ? "pointermove" : "pointerdown"]({ pointerId: 1, clientX: x, button: 0, timeStamp: t })); frame(); }
export function lift(el) { el.shadowRoot.parts[".line"].on.pointerup({ pointerId: 1 }); frame(); }
export const top = (el) => el.shadowRoot.parts[".top"]?.innerHTML || "";
export const heading = (el) => (top(el).match(/<h1[^>]*>(.*?)<\/h1>/) || [])[1]?.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ") || "";
/** The sentence, and the small line under it: for how long. */
export const sentence = (el) => `${heading(el)} ${(top(el).match(/<p class="why">(.*?)<\/p>/) || [])[1]?.replace(/&nbsp;/g, " ") || ""}`.trim();
/** What the camera saw, as the line over its picture. */
export const saw = (el) => (top(el).match(/<p class="saw">(.*?)<\/p>/) || [])[1]?.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ") || "";
export const slot = (el) => el.shadowRoot.parts[".slot"]?.innerHTML || "";
/** The words on the buttons, in order. */
export const buttons = (el) => [...slot(el).matchAll(/data-act="do"[^>]*>(.*?)<\/button>/g)].map((m) => m[1].replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n)));
export const button = (el) => buttons(el)[0] || null;
/** The line over the buttons. */
export const caption = (el) => (slot(el).match(/<div class="cap(?: names)?">(.*?)<\/div>/) || [])[1]?.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ") || "";
export const marks = (el) => el.shadowRoot.parts[".marks"]?.innerHTML || "";
/** A tap on the button with these words. */
export function press(el, label) { const i = buttons(el).indexOf(label); if (i < 0) throw new Error(`no button ${label}: ${buttons(el)}`); tap(el, "do", String(i)); }
export const when = (el) => { const h = (top(el).match(/<div class="when">(.*?)<\/div>/) || [])[1] || "", [, words, , corner] = h.match(/^(.*?)(<button class="corner"[^>]*>(.*?)<\/button>)?$/) || []; return `${words.replace(/<i aria-hidden="true">·<\/i>/g, " · ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/^ · /, "")}${corner ? ` | ${corner}` : ""}`; };
