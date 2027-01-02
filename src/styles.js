// The look: paper by day, ink by night, red for danger. One serif sentence, everything else small.
export const STYLES = `
:host { display: block; direction: ltr; text-align: left; } /* (every word here is English, also on a page that runs from right to left) */
ha-card { display: block; --bg: #F5F1E8; --ink: #1D1B18; --soft: #6F6A60; --faint: #A39C8D; --rule: #DDD6C8; --mark: #F2C14E; --late: #C77700; --btn: #1D1B18; --btnink: #F5F1E8;
  background: var(--bg); color: var(--ink); border: 0; box-shadow: none; border-radius: 28px; overflow: hidden; transition: background .6s, color .6s;
  font-family: ui-serif, "New York", "Iowan Old Style", "Palatino Linotype", Georgia, serif; -webkit-font-smoothing: antialiased; }
ha-card.night { --bg: #121315; --ink: #F1ECE2; --soft: #A39D90; --faint: #77726A; --rule: #2A2B2E; --late: #F2C14E; --btn: #F1ECE2; --btnink: #121315; }
ha-card.alarm { --bg: #9E1B12; --ink: #FFF6EE; --soft: #F6CFC4; --faint: #D98C7E; --rule: #B8443A; --mark: #FFF6EE; --late: #FFF6EE; --btn: #FFF6EE; --btnink: #9E1B12; }
/* On a page of its own the page is the paper: no frame, and the words begin where the page's own do. */
:host([own]) ha-card { background: none; border-radius: 0; overflow: visible; transition: none; }
:host([own]) .screen { --side: 6px !important; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.screen { container-type: inline-size; min-height: var(--simple-status-height, min(560px, calc(100dvh - 190px))); --side: 26px; padding: 28px var(--side) 18px; position: relative; display: flex; flex-direction: column; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: inherit; border-radius: 4px; }
button:focus-visible, .line:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
.when, .why, .slot, .line, .list { font-family: -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; }
.aloud { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

/* The one small line over the sentence. Everything on the card begins at the same left edge. */
.when { font-weight: 500; font-size: 14px; line-height: 20px; color: var(--soft); display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; min-height: 20px; }
.when b { font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }
/* Always one row, so the sentence under it never moves: what has no room (a wide font, a small phone) goes to a second row far enough down to be cut off. */
.toks { min-width: 0; overflow: hidden; box-sizing: border-box; max-height: 48px; padding: 14px 4px; margin: -14px -4px; } .tks { display: flex; flex-wrap: wrap; align-items: baseline; row-gap: 20px; margin-left: -1.1em; } .tk { display: flex; align-items: baseline; min-width: 0; } .tk > i { flex: none; width: 1.1em; text-align: center; font-style: normal; }
.when button { position: relative; } .when button::after { content: ""; position: absolute; inset: -14px -4px -10px; } /* (a finger's height, for 20 px of line; it ends where the sentence begins) */
/* What was checked is behind this: a hairline, 7 px wide, that points to where it opens. All that is left of the line is its button. */
.more { flex: 1 0 22px; align-self: stretch; margin-left: -8px; } .more::before { content: ""; position: absolute; left: 1px; top: 6px; width: 5px; height: 5px; border: solid var(--soft); border-width: 0 1.2px 1.2px 0; transform: scaleY(.8) rotate(45deg); } .when .more::after { inset: -14px -10px -10px -4px; }
/* The one way on from here: Clear, Close or Back, always in this corner, never two. */
.corner { flex: none; font-weight: 600; color: var(--ink); } .when .corner::after { inset: -14px -22px -10px -18px; }
/* A word that can be touched, wherever it stands, is in full ink. The only line ever under one is how far along the thing is. */
.u, p.body .o { background: linear-gradient(currentColor, currentColor) 0 100% / var(--p, 0%) 1.5px no-repeat; color: var(--ink); }
.u { border-radius: 4px 4px 0 0; padding-bottom: 2px; margin-bottom: -2px; } .u.sel { background-color: color-mix(in srgb, var(--ink) 12%, transparent); }

/* Two sizes. Large: there is nothing to read here. The other: read this. */
h1 { font-weight: 500; letter-spacing: -.02em; margin: 16px 0 0; font-size: clamp(24px, 8.5cqi, 40px); line-height: 1.12; text-wrap: balance; overflow-wrap: break-word; }
h1 > button:not(.w) { display: block; letter-spacing: inherit; text-wrap: balance; }
h1.big { font-size: clamp(46px, 17.5cqi, 78px); line-height: 1; letter-spacing: -.035em; }
h1.long { font-size: clamp(22px, 7.4cqi, 34px); }
h1 .w { display: inline; border-radius: 3px; padding: 0 .06em; margin: 0 -.06em; background: linear-gradient(transparent 58%, var(--mark) 58%, var(--mark) 94%, transparent 94%); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.night h1 .w { background: none; color: var(--mark); padding: 0; margin: 0; }
.alarm h1 { font-size: clamp(28px, 10.6cqi, 48px); }
.alarm h1 .w { background: none; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: .12em; }
h1 .w.sel { background: var(--mark); } .night h1 .w.sel { background: color-mix(in srgb, var(--mark) 22%, transparent); }
.then h1 { opacity: .82; }

.why { font-weight: 500; font-size: 14px; line-height: 20px; color: var(--soft); margin: 10px 0 0; text-wrap: balance; }
.saw { font-size: clamp(16px, 4.8cqi, 19px); line-height: 1.35; color: var(--soft); margin: 8px 0 0; text-wrap: pretty; } .saw b { font: 600 14px/20px -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; color: var(--ink); margin-right: 4px; }
p.body { font-size: clamp(17px, 6cqi, 22px); line-height: 1.6; color: var(--soft); margin: 12px 0 0; text-wrap: pretty; }
p.body .o { display: inline; font-weight: 500; white-space: nowrap; border-radius: 4px 4px 0 0; padding: 0 0 .15em; }
p.body .nb { white-space: nowrap; }
p.body .o.wrap { white-space: normal; } p.body .o.sel { background-color: color-mix(in srgb, var(--ink) 12%, transparent); }
p.body b { font-weight: 500; color: var(--ink); }

.wide { flex: 1; display: flex; flex-direction: column; }
.grow { flex: 1; min-height: 16px; }
/* The one place for buttons, always just above the line. */
.slot { margin: 0 0 4px; } .slot.none { margin: 0; }
.cap { display: flex; align-items: baseline; gap: 12px; font-size: 14px; line-height: 20px; color: var(--soft); margin: 0 0 9px; } .cap:last-child { margin-bottom: 6px; }
.cap b, .cap button { color: var(--ink); font-weight: 600; } .cap > button { margin-left: auto; white-space: nowrap; padding: 6px 0; margin-block: -6px; } .cap > button:disabled { color: var(--soft); }
.cap .u { position: relative; } .cap .u::after { content: ""; position: absolute; inset: -10px 0; }
/* A name in the line that is a word itself ("hall, kitchen"): as it was read, and a finger's height to hit. */
.cap .n { font-weight: inherit; white-space: nowrap; line-height: 1.4; } .cap .n::after { inset: -4.5px -2px; } .cap.names { line-height: 2.2; } /* (lines of names stand as far apart as a name can be hit: one on the next line is not under the finger that meant this one) */
.row { display: flex; gap: 8px; } .go { text-wrap: balance; }
.go { flex: 1 1 0; min-width: 0; min-height: 56px; display: flex; align-items: center; justify-content: center; text-align: center; padding: 8px 14px; border-radius: 19px; background: var(--btn); color: var(--btnink); font-weight: 600; font-size: 17px; line-height: 1.15; transition: transform .12s, opacity .2s; }
button.go:active { transform: scale(.985); }
.go.quiet { background: none; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--rule); }
.go.armed { background: none; color: var(--ink); box-shadow: inset 0 0 0 2px var(--late); }
.go.s { flex: 0 0 72px; font-size: 24px; } .go.t { font: 500 26px/1 ui-serif, "New York", Georgia, serif; }
.go[disabled] { opacity: .5; cursor: default; }
.does { font-size: 14px; line-height: 1.6; color: var(--soft); margin: 10px 0 0; }
.does .u { font-weight: 600; padding: 3px 0; }

/* What happened while nobody was home: the picture takes the room there is. */
.slot.fill { flex: 100 1 128px; min-height: 128px; max-height: 480px; display: flex; flex-direction: column; margin-top: 14px; } .slot.fill.kept { max-height: var(--shot, 480px); } .then .top:has(.corner[data-act=now]) { min-height: var(--said, 0); } /* (a time out: the picture and the sentence keep the room they had when the finger came down) */
.shot { position: relative; flex: 1; min-height: 0; width: 100%; border-radius: 20px; overflow: hidden; background: var(--rule) 50% 60% / cover; } @keyframes come { from { opacity: 0; } } .shot[disabled] { cursor: default; }
.shot img { animation: come .13s; position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 60%; } /* (a tall picture of a door: who stands there, and what was put down) */ .shot[data-act=package] { background-position: 50% 82%; } .shot[data-act=package] img { object-position: 50% 82%; } /* (and what lies there: on the ground) */
.line .ev { top: 19px; width: 34px; height: 34px; margin-left: -17px; border-radius: 50%; background: var(--rule); box-shadow: 0 0 0 2.5px var(--bg); } .ev img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; object-position: 50% 35%; display: block; }
.line .ev.bare { top: 31px; width: 10px; height: 10px; margin-left: -5px; background: var(--ink); } .line .ev.bad { background: var(--late); } .line .ev.hole { background: var(--bg); box-shadow: inset 0 0 0 2px var(--soft), 0 0 0 2.5px var(--bg); }
.line .ev.bare.old { top: 33px; width: 6px; height: 6px; margin-left: -3px; background: var(--soft); box-shadow: 0 0 0 2px var(--bg); } /* seen and put away: a small dot, still there to touch */
.line .ev.seen:not(.bare) { top: 25px; width: 22px; height: 22px; margin-left: -11px; } .line .ev.bare.seen { top: 32.5px; width: 7px; height: 7px; margin-left: -3.5px; } .ev.seen.held:not(.bare) { scale: 1.7; } .ev.bare.seen.held { scale: 1.8; } .ev.seen i { min-width: 13px; height: 13px; padding: 0 3px; font-size: 9px; line-height: 13px; } .ev.bare.seen i { right: -9px; top: -10px; } /* not new: smaller */
/* On the day's line: smaller, and they may lie over each other, the newest on top; the one that is shown is in front, as large as on a time out. */
.line .ev.face { top: 22px; width: 28px; height: 28px; margin-left: -14px; box-shadow: 0 0 0 2px var(--bg); } .ev.face i { left: -6px; right: auto; } .ev.face.sel.held { scale: 1.22; }
.ev.sel { z-index: 1; box-shadow: 0 0 0 2.5px var(--bg), 0 0 0 4.5px var(--ink); }
.ev i { position: absolute; right: -5px; top: -5px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 9px; background: var(--ink); color: var(--bg); font: 700 10.5px/16px -apple-system, system-ui, sans-serif; text-align: center; } .ev.bare i { right: -11px; top: -11px; }

.line { position: relative; height: 72px; touch-action: none; cursor: ew-resize; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; border-radius: 6px; }
/* A finger on it moves the line and never the page, and it can be taken from the edge of the card to the edge: at now the knob stands at the line's very end. */
.line:before { content: ""; position: absolute; inset: 0 -20px -12px; } :host([own]) .line:before { left: -14px; right: -14px; } :host([own]) .when .corner::after { right: -14px; } /* (nothing reaches past the page, whose own edge is as narrow as 14 px) */
.line div { position: absolute; pointer-events: none; } .marks, .hours { inset: 0; } .marks.wide { left: -8px; right: -8px; border: solid transparent; border-width: 0 8px; -webkit-mask-image: linear-gradient(90deg, transparent, #000 var(--from), #000 calc(100% - var(--to)), transparent); mask-image: linear-gradient(90deg, transparent, #000 var(--from), #000 calc(100% - var(--to)), transparent); } /* stretched: it fades where it goes on */
.track { left: 0; right: 0; top: 35.5px; height: 1px; background: var(--rule); }
.seg.in { top: 34px; height: 4px; border-radius: 2px; background: var(--ink); }
.seg.out { top: 35.5px; height: 1px; background: var(--soft); }
.seg.guest { top: 34.5px; height: 3px; border-radius: 2px; background: var(--soft); }
.seg.gap { top: 34px; height: 4px; background: var(--bg); }
.seg.late { top: 32px; height: 8px; min-width: 3px; border-radius: 4px; background: var(--late); }
.dot { top: 33px; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: var(--bg); box-shadow: inset 0 0 0 1.5px var(--faint); } .dot.was { background: var(--soft); box-shadow: 0 0 0 2px var(--bg); } .here { top: 31.5px; width: 9px; height: 9px; margin-left: -4.5px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 2px var(--bg); } /* now, while another moment is shown */
/* One row of words, under the line. At rest: the name of what comes next, or the hour of what is shown, each at its place. Under a finger: the hours of the line. */
.name { top: 56px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; font-size: 12.5px; line-height: 16px; color: var(--ink); } .name s { text-decoration: none; color: var(--soft); } .name.mid { transform: translateX(-50%); } .name.at { color: var(--soft); }
.knob { top: 29px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 4px var(--bg); } .knob.late { background: var(--late); } .knob.away { background: var(--soft); }
.hours { font-weight: 500; font-size: 12.5px; line-height: 16px; color: var(--faint); opacity: 0; transition: opacity .2s; } .line.on .hours { opacity: 1; }
.hours span { position: absolute; top: 56px; transform: translateX(-50%); white-space: nowrap; } .hours span.first, .hours span.last { transform: none; }
.knob.gone { display: none; } .knob { z-index: 2; transition: top .15s, width .15s, height .15s, margin-left .15s, background-color .15s, box-shadow .15s; }
/* Under a finger, and on a thing that was touched: a ring to look through, as large as what it stands on. */
.knob.lens { top: 16.5px; width: 39px; height: 39px; margin-left: -19.5px; background: transparent; box-shadow: 0 0 0 1.5px var(--ink); }
.knob.lens.small { top: 23.5px; width: 25px; height: 25px; margin-left: -12.5px; } .ev.sel.held:not(.hole) { box-shadow: 0 0 0 2.5px var(--bg); } .ev.held { scale: 1.1; } .ev.bare.held { scale: 1.3; } .ev.bare.old.held { scale: 1.8; } /* (one ring, the knob's: what is shown is larger) */

.list { margin: 8px 0 0; padding: 0; list-style: none; text-wrap: pretty; }
.list li { display: grid; grid-template-columns: 20px 1fr; align-items: baseline; padding: 3.5px 0; font-size: 14px; line-height: 20px; color: var(--soft); }
.list li em { font-style: normal; color: var(--soft); }
/* What is not as it should be has the colour of a warning, its name too, and only that much of the row: not the good news beside it. */
.list .no em, .list .no .amiss, .list .no .amiss .u.n { color: var(--late); } .list .no .amiss { font-weight: 600; }
.list .u { position: relative; } .list .u::after { content: ""; position: absolute; inset: -6px 0; }
.list li.pick { display: block; padding: 0; } .list .pick .row { display: block; width: 100%; padding: 9px 0; } .list .pick b, .list .pick span { display: block; } .list .pick span { font-size: 13.5px; } .list .pick .sel b { color: var(--late); }

/* A low screen (a folded phone, a phone on its side): the same, closer together. */
@media (max-height: 720px) {
  .slot.fill { margin-top: 10px; }
  .screen { --side: 22px; padding: 20px var(--side) 12px; }
  h1 { margin-top: 10px; } h1.big { font-size: clamp(42px, 15cqi, 64px); }
  p.body { margin-top: 6px; line-height: 1.52; font-size: clamp(16px, 5.6cqi, 20px); }
  .grow { min-height: 8px; } .go { min-height: 50px; border-radius: 17px; }
}
/* The smallest phones: the line over the sentence a little smaller and closer, so that the hour and how many rooms were lit both have room, in any font. */
@container (max-width: 280px) { .when { font-size: 13px; gap: 8px; } .tks { margin-left: -.9em; } .tk > i { width: .9em; } }
/* A wide card (an unfolded phone, a tablet): larger, and the button at the side a thumb is on. */
@container (min-width: 560px) {
  .slot { align-self: flex-end; width: min(400px, 100%); } .slot.fill { align-self: stretch; width: 100%; max-height: 640px; } .slot.none { width: 0; }
  h1 { font-size: clamp(38px, 7.6cqi, 60px); } h1.big { font-size: clamp(64px, 14cqi, 116px); } h1.long { font-size: clamp(32px, 6.2cqi, 48px); }
  p.body { font-size: clamp(20px, 4cqi, 28px); }
}
/* Wide enough for two: the sentence on one side, its button on the other, the day across both. */
@container (min-width: 760px) {
  .wide { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 34%); grid-template-rows: 1fr; column-gap: 40px; margin-bottom: 6px; }
  .wide .grow { display: none; } .wide .slot { align-self: end; width: auto; } .wide .slot.fill { align-self: stretch; margin-top: 0; }
  .wide:has(.slot.none) { grid-template-columns: 1fr; }
  .wide:has(.slot.fill), .wide:has(.corner[data-act=now]) { grid-template-columns: minmax(0, 1fr) minmax(320px, 46%); } /* (along the line the words keep their column, with a picture beside them or without) */
  h1 { font-size: clamp(36px, 6cqi, 60px); } h1.big { font-size: clamp(64px, 12cqi, 116px); } h1.long { font-size: clamp(30px, 5cqi, 48px); }
  p.body { font-size: clamp(20px, 3.4cqi, 28px); }
}
/* A screen that is wide for its height (an open foldable on its side): a picture stands beside the words, as tall as there is room for, and not as a strip under them. */
@media (min-aspect-ratio: 1/1) { @container (min-width: 560px) {
  .wide:has(.slot.fill), .wide:has(.corner[data-act=now]) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 46%); grid-template-rows: 1fr; column-gap: 28px; margin-bottom: 6px; }
  .wide:has(.slot.fill) .grow, .wide:has(.corner[data-act=now]) .grow { display: none; } .wide .slot.fill { align-self: stretch; margin-top: 0; }
  .wide:has(.slot.fill) h1:not(.big), .wide:has(.corner[data-act=now]) h1:not(.big) { font-size: clamp(28px, 5.4cqi, 48px); }
} }
@media (prefers-reduced-motion: reduce) { .shot img { animation: none; } ha-card, .go, .knob { transition: none; } }
`;
