// The look: paper by day, ink by night, red for danger. One serif sentence, everything else small.
export const STYLES = `
:host { display: block; }
ha-card { display: block; --bg: #F5F1E8; --ink: #1D1B18; --soft: #6F6A60; --faint: #A39C8D; --rule: #DDD6C8; --mark: #F2C14E; --late: #C77700; --btn: #1D1B18; --btnink: #F5F1E8;
  background: var(--bg); color: var(--ink); border: 0; box-shadow: none; border-radius: 28px; overflow: hidden; transition: background .6s, color .6s;
  font-family: ui-serif, "New York", "Iowan Old Style", "Palatino Linotype", Georgia, serif; -webkit-font-smoothing: antialiased; }
ha-card.night { --bg: #121315; --ink: #F1ECE2; --soft: #A39D90; --faint: #77726A; --rule: #2A2B2E; --late: #F2C14E; --btn: #F1ECE2; --btnink: #121315; }
ha-card.alarm { --bg: #9E1B12; --ink: #FFF6EE; --soft: #F6CFC4; --faint: #D98C7E; --rule: #B8443A; --mark: #FFF6EE; --late: #FFF6EE; --btn: #FFF6EE; --btnink: #9E1B12; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.screen { container-type: inline-size; min-height: var(--simple-status-height, min(560px, calc(100dvh - 190px))); padding: 28px 26px 18px; position: relative; display: flex; flex-direction: column; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: inherit; border-radius: 4px; }
button:focus-visible, .line:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
.when, .why, .proof, .slot, .line, .list { font-family: -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; }
.aloud { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

.when { font-weight: 600; font-size: 12px; line-height: 1.2; letter-spacing: .12em; text-transform: uppercase; color: var(--soft); display: flex; align-items: center; flex-wrap: wrap; gap: 4px 9px; min-height: 14px; }
.when em { font-style: normal; margin-left: auto; display: inline-flex; align-items: center; gap: 12px; } .when em:has(.shut) .back { display: none; }
.lamp { flex: none; width: 9px; height: 9px; border-radius: 50%; background: transparent; box-shadow: inset 0 0 0 1.5px var(--faint); }
.lamp.note { background: var(--late); box-shadow: none; }
.lamp.alarm { background: #fff; box-shadow: 0 0 0 5px rgba(255,255,255,.25); animation: pulse 1.2s infinite; }
.lamp.off { background: var(--faint); box-shadow: none; }
@keyframes pulse { 50% { box-shadow: 0 0 0 10px rgba(255,255,255,0); } }

h1 { font-weight: 500; letter-spacing: -.02em; margin: 22px 0 0; font-size: clamp(27px, 10.6cqi, 44px); line-height: 1.1; text-wrap: balance; overflow-wrap: break-word; }
h1.big { font-size: clamp(46px, 17.5cqi, 78px); line-height: 1; letter-spacing: -.035em; }
h1.mid { font-size: clamp(30px, 10cqi, 50px); }
h1.long { font-size: clamp(24px, 8.6cqi, 36px); line-height: 1.14; }
h1 .w { display: inline; border-radius: 3px; padding: 0 .06em; margin: 0 -.06em; background: linear-gradient(transparent 58%, var(--mark) 58%, var(--mark) 94%, transparent 94%); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.night h1 .w { background: none; color: var(--mark); padding: 0; margin: 0; }
.alarm h1 .w { background: none; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: .12em; }
h1 .w.sel { background: var(--mark); } .night h1 .w.sel { background: color-mix(in srgb, var(--mark) 22%, transparent); }
.then h1 { opacity: .82; }

.why, .proof { display: flex; align-items: center; gap: 10px; width: fit-content; max-width: 100%; } .why[aria-expanded=true], .proof[aria-expanded=true] { width: 100%; }
.see, .shut { flex: none; font-style: normal; } .see { font-size: 17px; line-height: 1; font-weight: 500; color: var(--faint); margin-top: -2px; }
.shut { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; padding: 7px 10px 7px 13px; margin-block: -7px; border-radius: 99px; background: color-mix(in srgb, var(--ink) 9%, transparent); color: var(--ink); font-size: 13px; font-weight: 600; line-height: 1; letter-spacing: 0; text-transform: none; } .shut b { font-size: 18px; line-height: 12px; font-weight: 400; }
.why { font-weight: 500; font-size: 13.5px; line-height: 1.4; color: var(--soft); margin: 12px 0 0; padding: 2px 0; text-wrap: balance; }
.proof { margin: 15px 0 0; font-weight: 600; font-size: 11.5px; line-height: 1.6; letter-spacing: .11em; text-transform: uppercase; color: var(--soft); padding: 4px 0; }
div.tokens { width: 100%; } .toks { min-width: 0; overflow: hidden; padding: 6px 3px; margin: -6px -3px; } .tks { display: flex; flex-wrap: wrap; align-items: center; row-gap: 2px; margin-left: -1.6em; } .tk { display: flex; align-items: center; min-width: 0; } .tk > i { flex: none; width: 1.6em; text-align: center; font-style: normal; }
.tokens button { letter-spacing: inherit; text-transform: inherit; padding: 4px 0; margin: -4px 0; } .tokens .u { color: var(--ink); border-bottom: 1.5px dotted var(--faint); border-radius: 0; padding-bottom: 1px; margin-bottom: -1px; } .tokens .u.sel { border-bottom-style: solid; border-color: var(--ink); } .tokens .more { padding: 4px 14px 4px 4px; margin-left: 7px; } .tokens > button:has(.shut) { margin-left: auto; flex: none; }
.proof u { text-decoration: none; color: var(--ink); }
p.body { font-size: clamp(17px, 6cqi, 22px); line-height: 1.6; color: var(--soft); margin: 12px 0 0; text-wrap: pretty; }
/* A word that can be touched. Its underline is a bar: --p says how far along the thing is. */
p.body .o { display: inline; font-weight: 500; color: var(--ink); white-space: nowrap; border-radius: 4px 4px 0 0; padding: 0 0 .17em;
  background: linear-gradient(var(--ink), var(--ink)) 0 100% / var(--p, 0%) 3px no-repeat, linear-gradient(var(--rule), var(--rule)) 0 100% / 100% 3px no-repeat; }
p.body .nb { white-space: nowrap; }
p.body .o.wrap { white-space: normal; } p.body .o.sel { background-color: color-mix(in srgb, var(--ink) 12%, transparent); }
p.body b { font-weight: 500; color: var(--ink); }

.wide { flex: 1; display: flex; flex-direction: column; }
.grow { flex: 1; min-height: 16px; }
/* The one place for buttons, always just above the line. */
.slot { margin: 0 0 14px; } .slot.none { margin: 0; }
.cap { display: flex; align-items: baseline; gap: 12px; font-size: 13.5px; line-height: 1.4; color: var(--soft); margin: 0 2px 9px; }
.cap b, .cap button { color: var(--ink); font-weight: 600; } .cap > button { margin-left: auto; white-space: nowrap; padding: 6px 0; margin-block: -6px; } .cap > button:disabled { color: var(--soft); }
.cap .u { border-bottom: 1.5px dotted var(--faint); border-radius: 0; position: relative; } .cap .u::after { content: ""; position: absolute; inset: -10px 0; }
/* A name in the line that is a word itself ("hall, kitchen"): as it was read, and a finger's height to hit. */
.cap .n { font-weight: inherit; white-space: nowrap; line-height: 1.4; } .cap .n::after { inset: -4.5px -2px; } .cap.names { line-height: 2.2; } /* (lines of names stand as far apart as a name can be hit: one on the next line is not under the finger that meant this one) */
.row { display: flex; gap: 8px; }
.go { flex: 1 1 0; min-width: 0; min-height: 56px; display: flex; align-items: center; justify-content: center; text-align: center; padding: 8px 14px; border-radius: 19px; background: var(--btn); color: var(--btnink); font-weight: 600; font-size: 17px; line-height: 1.15; transition: transform .12s, opacity .2s; }
button.go:active { transform: scale(.985); }
.go.quiet { background: none; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--rule); }
.go.armed { background: none; color: var(--ink); box-shadow: inset 0 0 0 2px var(--late); }
.go.s { flex: 0 0 72px; font-size: 24px; } .go.t { font: 500 26px/1 ui-serif, "New York", Georgia, serif; }
.go[disabled] { opacity: .5; cursor: default; }
.does { font-size: 13.5px; line-height: 1.6; color: var(--soft); margin: 10px 2px 0; }
.does .u { color: var(--ink); font-weight: 600; border-bottom: 1.5px dotted var(--faint); border-radius: 0; padding: 3px 0; }
.clip { display: block; width: 100%; height: 140px; margin: 0 0 12px; border-radius: 18px; background: var(--rule); overflow: hidden; }
.clip img { width: 100%; height: 100%; object-fit: cover; display: block; }

/* What happened while nobody was home: the picture takes the room there is. */
.slot.fill { flex: 100 1 128px; min-height: 128px; max-height: 480px; display: flex; flex-direction: column; margin-top: 14px; }
.shot { position: relative; flex: 1; min-height: 0; width: 100%; border-radius: 20px; overflow: hidden; background: var(--rule); } .shot[disabled] { cursor: default; }
.shot img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 35%; }
.shot span { position: absolute; left: 0; right: 0; bottom: 0; padding: 26px 14px 11px; background: linear-gradient(transparent, rgba(0,0,0,.62)); color: #fff; font-size: 14px; font-weight: 500; line-height: 1.3; text-wrap: pretty; } .shot b { font-weight: 700; margin-right: 3px; }
.line .ev { top: 19px; width: 34px; height: 34px; margin-left: -17px; border-radius: 50%; background: var(--rule); box-shadow: 0 0 0 2.5px var(--bg); } .ev img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; object-position: 50% 35%; display: block; }
.line .ev.bare { top: 29px; width: 14px; height: 14px; margin-left: -7px; background: var(--ink); } .line .ev.bad { background: var(--late); } .line .ev.hole { background: var(--bg); box-shadow: inset 0 0 0 2px var(--soft), 0 0 0 2.5px var(--bg); }
.line .ev.bare.old { top: 31.5px; width: 9px; height: 9px; margin-left: -4.5px; background: var(--soft); box-shadow: 0 0 0 2px var(--bg); } /* seen and put away: a small dot, still there to touch */
.ev.sel { z-index: 1; box-shadow: 0 0 0 2.5px var(--bg), 0 0 0 4.5px var(--ink); }
.ev i { position: absolute; right: -5px; top: -5px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 9px; background: var(--ink); color: var(--bg); font: 700 10.5px/16px -apple-system, system-ui, sans-serif; text-align: center; } .ev.bare i { right: -11px; top: -11px; }

.line { position: relative; height: 72px; touch-action: none; cursor: ew-resize; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; border-radius: 6px; }
/* A finger on it moves the line and never the page, and it can be taken from the edge of the card to the edge: at now the knob stands at the line's very end. */
.line:before { content: ""; position: absolute; inset: 0 -20px -12px; }
.line div { position: absolute; pointer-events: none; } .marks, .hours { inset: 0; } .marks.wide { left: -8px; right: -8px; border: solid transparent; border-width: 0 8px; -webkit-mask-image: linear-gradient(90deg, transparent, #000 var(--from), #000 calc(100% - var(--to)), transparent); mask-image: linear-gradient(90deg, transparent, #000 var(--from), #000 calc(100% - var(--to)), transparent); } /* stretched: it fades where it goes on */
.track { left: 0; right: 0; top: 35px; height: 2px; background: var(--rule); border-radius: 2px; }
.seg.in { top: 32px; height: 8px; border-radius: 4px; background: var(--ink); }
.seg.out { top: 35px; height: 2px; background: var(--soft); }
.seg.gap { top: 34px; height: 4px; background: var(--bg); }
.seg.late { top: 29px; height: 14px; min-width: 3px; border-radius: 4px; background: var(--late); }
.dot { top: 31.5px; width: 9px; height: 9px; margin-left: -4.5px; border-radius: 50%; background: var(--bg); box-shadow: inset 0 0 0 2px var(--soft); } .dot.was { background: var(--ink); box-shadow: 0 0 0 2px var(--bg); }
.name { top: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; font-size: 12.5px; line-height: 18px; color: var(--ink); } .name s { text-decoration: none; font-weight: 500; color: var(--soft); } .name.late { color: var(--late); }
.knob { top: 27px; width: 18px; height: 18px; margin-left: -9px; border-radius: 50%; background: var(--bg); box-shadow: 0 0 0 2px var(--ink), 0 4px 14px rgba(0,0,0,.25); }
.knob:after { content: ""; position: absolute; inset: 5px; border-radius: 50%; background: var(--ink); } .knob.late:after { background: var(--late); }
.knob.away { box-shadow: 0 0 0 2px var(--soft), 0 4px 14px rgba(0,0,0,.25); } .knob.away:after { background: var(--soft); }
.hours { font-weight: 500; font-size: 10.5px; line-height: 1; letter-spacing: .06em; color: var(--faint); text-transform: uppercase; }
.hours span { position: absolute; top: 58px; transform: translateX(-50%); white-space: nowrap; } .hours span.first, .hours span.last { transform: none; }
.knob.gone { display: none; } .knob { z-index: 2; transition: top .15s, width .15s, height .15s, margin-left .15s, background-color .15s, box-shadow .15s; } .knob:after { transition: opacity .15s; }
/* Under a finger, and on a thing that was touched: a ring to look through, as large as what it stands on. */
.knob.lens { top: 16.5px; width: 39px; height: 39px; margin-left: -19.5px; background: transparent; } .knob.lens:after { opacity: 0; }
.knob.lens.small { top: 23.5px; width: 25px; height: 25px; margin-left: -12.5px; } .ev.sel.held:not(.hole) { box-shadow: 0 0 0 2.5px var(--bg); } .ev.held { scale: 1.1; } .ev.bare.held { scale: 1.3; } .ev.bare.old.held { scale: 1.8; } /* (one ring, the knob's: what is shown is larger) */ .when em .shut { letter-spacing: 0; }

.list { margin: 14px 0 0; padding: 0; list-style: none; border-top: 1px solid var(--rule); }
.list li { display: grid; grid-template-columns: 20px 84px 1fr; align-items: baseline; padding: 8px 0; border-bottom: 1px solid var(--rule); font-size: 14.5px; line-height: 1.35; color: var(--soft); }
.list li b { font: 500 16px/1.3 ui-serif, "New York", Georgia, serif; color: var(--ink); }
.list li em { font-style: normal; color: var(--ink); opacity: .55; font-size: 13px; }
.list li.no em, .list li.no b { opacity: 1; color: var(--late); }
.list .u { color: var(--ink); border-bottom: 1.5px dotted var(--faint); border-radius: 0; position: relative; } .list .u::after { content: ""; position: absolute; inset: -8px 0; }
.list .usual { grid-template-columns: 20px 1fr; }
.list li.pick { display: block; padding: 0; } .list .pick .row { display: block; width: 100%; padding: 9px 0; } .list .pick b, .list .pick span { display: block; } .list .pick span { font-size: 13.5px; } .list .pick .sel b { color: var(--late); }

/* A low screen (a folded phone, a phone on its side): the same, closer together. */
@media (max-height: 720px) {
  .slot.fill { margin-top: 6px; } h1.mid { font-size: clamp(28px, 9.4cqi, 44px) !important; }
  .screen { padding: 20px 22px 12px; }
  h1 { margin-top: 15px; font-size: clamp(25px, 9cqi, 38px); } h1.big { font-size: clamp(42px, 15cqi, 64px); } h1.long { font-size: clamp(22px, 7.4cqi, 32px); }
  .why { margin-top: 8px; } .proof { margin-top: 9px; } p.body { margin-top: 6px; line-height: 1.52; font-size: clamp(16px, 5.6cqi, 20px); }
  .grow { min-height: 8px; } .slot { margin-bottom: 8px; } .go { min-height: 50px; border-radius: 17px; } .cap { margin-bottom: 7px; }
  .list { margin-top: 8px; } .list li { padding: 6px 0; font-size: 14px; } .clip { height: 104px; }
}
/* A wide card (an unfolded phone, a tablet): larger, and the button at the side a thumb is on. */
@container (min-width: 560px) {
  .when em:has(.shut) .back { display: inline; }
  .slot { align-self: flex-end; width: min(400px, 100%); } .slot.fill { align-self: stretch; width: 100%; max-height: 640px; } .slot.none { width: 0; }
  h1.mid { font-size: clamp(44px, 8.6cqi, 76px); } h1 { font-size: clamp(38px, 7.6cqi, 60px); } h1.big { font-size: clamp(64px, 14cqi, 116px); } h1.long { font-size: clamp(32px, 6.2cqi, 48px); }
  p.body { font-size: clamp(20px, 4cqi, 28px); } .clip { height: 190px; }
  .when em { position: absolute; right: 26px; }
  /* what was checked, in two columns: it fits without scrolling */
  .list { display: grid; grid-template-columns: 1fr 1fr; column-gap: 34px; } .list .usual, .list li.pick { grid-column: 1 / -1; }
}
/* Wide enough for two: the sentence on one side, its button on the other, the day across both. */
@container (min-width: 760px) {
  .wide { display: grid; grid-template-columns: minmax(0, 1fr) minmax(280px, 34%); grid-template-rows: 1fr; column-gap: 40px; margin-bottom: 6px; }
  .wide .grow { display: none; } .wide .slot { align-self: end; width: auto; } .wide .slot.fill { align-self: stretch; margin-top: 0; }
  .wide:has(.slot.fill:not(.held)) { grid-template-columns: minmax(0, 1fr) minmax(320px, 46%); } .wide:has(.slot.fill:not(.held)) .when em { position: static; } .wide .slot.fill.held { margin-top: 28px; } /* (a picture held on the day line moves nothing: it stands under who is home) */
  .wide:has(.slot.none) { grid-template-columns: 1fr; }
  h1 { font-size: clamp(36px, 6cqi, 60px); } h1.mid { font-size: clamp(38px, 5.6cqi, 66px) !important; } h1.big { font-size: clamp(64px, 12cqi, 116px); } h1.long { font-size: clamp(30px, 5cqi, 48px); }
  p.body { font-size: clamp(20px, 3.4cqi, 28px); }
}
@media (prefers-reduced-motion: reduce) { .lamp.alarm { animation: none; } ha-card, .go, .knob, .knob:after { transition: none; } }
`;
