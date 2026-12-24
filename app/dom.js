// A stand-in for the browser, enough for the card to run where there is no screen: nothing is drawn (each part of the
// page is kept as its HTML text), nothing is tapped, and the timers are the real ones. Loaded before the card.
const kept = new Map();
let save = () => {};
/** What the card keeps on a device (whose doing a change was, what was closed), here in a file: see main. */
export const storage = {
  getItem: (k) => (kept.has(k) ? kept.get(k) : null),
  setItem: (k, v) => { if (kept.get(k) !== String(v)) { kept.set(k, String(v)); save(); } },
  removeItem: (k) => { if (kept.delete(k)) save(); },
  clear: () => { if (kept.size) { kept.clear(); save(); } },
};
/** Begin with what was kept before, and hear of every change (all of it, as one object). */
export function remember(data, changed = () => {}) { kept.clear(); for (const [k, v] of Object.entries(data || {})) kept.set(k, String(v)); save = () => changed(Object.fromEntries(kept)); }

class Part {
  constructor() { this.innerHTML = ""; this.className = ""; this.dataset = {}; this.style = { setProperty() {}, removeProperty() {} }; }
  addEventListener() {} removeEventListener() {} setAttribute() {} setPointerCapture() {} focus() {}
  getBoundingClientRect() { return { left: 0, width: 338 }; }
  contains() { return false; }
  querySelectorAll() { return []; }
}
class Root {
  constructor() { this.parts = null; this.activeElement = null; this._html = ""; }
  set innerHTML(v) { this._html = v; this.parts = new Map(); }
  get innerHTML() { return this._html; }
  querySelector(s) { if (!this.parts) return null; let p = this.parts.get(s); if (!p) this.parts.set(s, (p = new Part())); return p; } // (nothing before the page is built, as in a browser)
  addEventListener() {}
}

const g = globalThis, defined = new Map();
g.window = g;
g.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
g.localStorage = storage;
g.history = { pushState() {} };
g.requestAnimationFrame = (fn) => setTimeout(fn, 16);
g.cancelAnimationFrame = (id) => clearTimeout(id);
g.dispatchEvent = () => true;
if (typeof g.CustomEvent !== "function") g.CustomEvent = class { constructor(type, o = {}) { this.type = type; this.detail = o.detail; } };
const HEARD = Symbol("listeners"); // (a name of its own: the card keeps its things on the element too)
g.HTMLElement = class {
  constructor() { this.isConnected = false; this[HEARD] = new Map(); }
  attachShadow() { this.shadowRoot = new Root(); return this.shadowRoot; }
  addEventListener(t, f) { if (!this[HEARD].has(t)) this[HEARD].set(t, new Set()); this[HEARD].get(t).add(f); }
  removeEventListener(t, f) { this[HEARD].get(t)?.delete(f); }
  dispatchEvent(e) { for (const f of this[HEARD].get(e.type) || []) f(e); return true; }
};
g.customElements = { define: (n, c) => defined.set(n, c), get: (n) => defined.get(n) };
console.info = () => {}; // (the card's greeting to a browser console)
