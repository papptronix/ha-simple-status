// The looks: which one is worn, and that a look is only ever on the card that has it.
import test from "node:test";
import assert from "node:assert/strict";
import { card, disconnect } from "./helpers-card.mjs";
import { clean, LOOKS } from "../src/options.js";

test("one line, unless another look is named; written as people write it, and never a crash", () => {
  assert.deepEqual(LOOKS, ["one-line", "pages", "one-thing", "margin"]);
  assert.equal(clean({}).look, "one-line");
  assert.equal(clean({ look: "Pages" }).look, "pages"); assert.equal(clean({ look: "one thing" }).look, "one-thing"); assert.equal(clean({ look: " Margin " }).look, "margin"); assert.equal(clean({ look: "one_line" }).look, "one-line");
  for (const v of ["round", "", 7, null, ["pages"], {}]) assert.equal(clean({ look: v }).look, "one-line");
});

test("the settings offer the four, one line first", () => {
  const f = customElements.get("simple-status-card").getConfigForm(), look = f.schema.find((s) => s.name === "look");
  assert.equal(f.schema[0], look); assert.equal(look.default, "one-line"); assert.deepEqual(look.selector.select.options.map((o) => o.value), LOOKS);
  const names = f.schema.map((s) => f.computeLabel(s)).filter(Boolean); assert.equal(new Set(names).size, names.length, "no two settings are called the same");
});

test("a look is on its own card: another card, and this one with another look, have nothing of it", () => {
  const Card = customElements.get("simple-status-card"), el = card({}), own = () => Object.keys(el).filter((k) => typeof el[k] === "function" && k in Card.prototype);
  assert.deepEqual(own(), [], "timeline is the card as it is");
  el.setAttribute = (k, v) => { el[`@${k}`] = v; }; el.removeAttribute = (k) => { delete el[`@${k}`]; }; el.hasAttribute = (k) => `@${k}` in el;
  for (const look of LOOKS) {
    const before = Card.prototype._render; el._opts = clean({ look });
    try { el.setConfig({ look }); } catch (_) { /* (the stand-in for the page has no more to give than the card itself asks for) */ }
    assert.equal(el["@look"], look); assert.ok(own().includes("_render")); assert.equal(Card.prototype._render, before);
  }
  try { el.setConfig({ look: "timeline" }); } catch (_) { /* as above */ }
  assert.deepEqual(own(), []); assert.equal(el["@look"], undefined);
  disconnect(el);
});
