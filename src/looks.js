// The looks of the card. What it knows and says is the same in all of them; a look says it in its own form, and gives the
// finger its own ways. Each is a file of looks/: STYLE (its rules, all under :host([look="name"])) and lay(card), which puts
// its own methods over the card's on this one element. "timeline" is the card as it is without any.
import { STYLE as oneLine, lay as layOneLine } from "./looks/one-line.js";
import { STYLE as pages, lay as layPages } from "./looks/pages.js";
import { STYLE as oneThing, lay as layOneThing } from "./looks/one-thing.js";
import { STYLE as margin, lay as layMargin } from "./looks/margin.js";

const LOOKS = { "one-line": [oneLine, layOneLine], pages: [pages, layPages], "one-thing": [oneThing, layOneThing], margin: [margin, layMargin] };
/** For a look's rules, how the screen stands: tone, past (a moment of the line is shown), touch (a finger is on the line), open (what was checked, or a word), away (the line is a trip), news (something to tell). */
function tell(card) {
  const set = (k, on, val = "") => (on ? card.getAttribute(k) !== val && card.setAttribute(k, val) : card.hasAttribute(k) && card.removeAttribute(k));
  set("tone", !!card._said, card._said?.tone); set("past", card._scrub !== null || card._pick !== null); set("touch", card._drag !== null);
  set("open", !!(card._view.open || card._view.sel)); set("away", !!card._trip); set("news", !!card._news?.length || card._lies());
}
/** Put a look on, or another one: what the one before it had put over the card's own methods goes first. -> its rules */
export function wear(card, name) {
  for (const k of card._worn || []) delete card[k];
  for (const k of ["tone", "past", "touch", "open", "away", "news"]) card.removeAttribute?.(k);
  const look = LOOKS[name], had = new Set(Object.keys(card));
  if (!look) { card._worn = []; card.removeAttribute?.("look"); return ""; }
  const { _render } = card;
  card._render = function (...a) { const r = _render.apply(this, a); tell(this); return r; };
  look[1](card);
  card._worn = Object.keys(card).filter((k) => !had.has(k) && k !== "_worn"); // (a method over the card's own, and what the look keeps)
  card.setAttribute("look", name);
  return look[0];
}
