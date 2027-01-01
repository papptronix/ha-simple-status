/**
 * The finger that is down. Its end is not always told: the app is swiped away, the phone is unfolded, the system takes
 * the touch. The card would then stand for good at the moment that finger was on, and take no other. So one that
 * cannot be there any more is ended the way a browser does it, with a "pointercancel", for whoever follows it (the
 * line, a look).
 * -> drop(older): end it if nothing was heard of it for so long (ms; 0: at once). Says whether there was one.
 */
export function mind(root) {
  let f = null;
  const drop = (older = 0) => {
    if (!f || performance.now() - f.at < older) return false;
    const { id, on } = f; f = null;
    for (const e of new Set([...(on.isConnected ? [on] : []), ...root.querySelectorAll(".line, .wide")])) e.dispatchEvent(new PointerEvent("pointercancel", { pointerId: id, bubbles: true }));
    return true;
  };
  const over = (e) => { if (f?.id === e.pointerId) f = null; };
  // (Heard before anything in the card. A new first finger says that the one before it is gone; a second one beside it says nothing.)
  root.addEventListener("pointerdown", (e) => { if (e.isPrimary === false) return; drop(); f = { id: e.pointerId, at: performance.now(), on: e.target }; }, true);
  root.addEventListener("pointermove", (e) => { if (f?.id === e.pointerId) f.at = performance.now(); }, true);
  root.addEventListener("pointerup", over, true); root.addEventListener("pointercancel", over, true);
  return drop;
}
