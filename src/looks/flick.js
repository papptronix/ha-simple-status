// What is new is thrown up and out, as an app is on an iPhone: seen, and put away for the whole home, as "Clear" does.
// Only on a page that is the card's own: where a card shares its page, a finger going up over it scrolls, and "Clear"
// stands there as a word instead.
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** What is told of a time out: it is all the screen says, or it stands under what was left to put right (a look that shows both says so: _sub.both). */
const told = (c) => c._said?.tone === "calm" || (c._said?.tone === "note" && !!c._sub?.both);
/** Whether there is something new on the screen that a flick may put away. */
export const fresh = (c) => c.hasAttribute("own") && ((!c._view.open && c._lies()) || (!!c._trip && told(c) && !c._stale && c._pick === null && c._scrub === null && !c._view.open && !c._view.sel && c._news.length > 0 && !c._events.some((e) => e.going)));
/** What goes: the picture, or without one the words. (Not what was left to put right, nor its button: these stay.) */
export const thrown = (c) => { const q = (s) => c.shadowRoot.querySelector(s); return c._said?.tone === "note" ? q(".slot.fill .shot") || q(".und") : q(".slot.fill") || q(".top"); };
/** A finger that comes down on it may flick. */
export const starts = (c, e) => fresh(c) && e.composedPath().includes(thrown(c));
/** Under the finger, dy px from where it came down. */
export function carry(c, dy) { const el = thrown(c), y = dy < 0 ? dy : dy / 4; el.style.translate = `0 ${y}px`; el.style.opacity = String(Math.max(0.15, 1 + y / 420)); }
/** The finger is lifted, dy px from where it came down, at so many px in a ms upwards. */
export function letGo(c, dy, speed, lost) {
  const note = c._said?.tone === "note", el = thrown(c), was = { translate: el.style.translate || "0 0", opacity: el.style.opacity || "1" };
  el.style.translate = ""; el.style.opacity = "";
  if (lost || !(dy < -90 || (dy < -24 && speed > 0.45))) { el.animate([was, { translate: "0 0", opacity: "1" }], { duration: 260, easing: "cubic-bezier(.3,.75,.2,1)" }); return; }
  const seen = () => { c._goAt = -1e9; c._click({ composedPath: () => [{ dataset: { act: "seen" } }] }); };
  if (still()) return seen();
  const run = el.animate([was, { translate: "0 -70%", opacity: "0" }], { duration: 220, easing: "ease-in", fill: "forwards" });
  run.onfinish = () => { seen(); requestAnimationFrame(() => requestAnimationFrame(() => { run.cancel(); c.shadowRoot.querySelector(note ? ".und" : "h1")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); })); };
}
