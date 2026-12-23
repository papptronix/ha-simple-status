// The look: paper by day, ink by night, red for danger. One serif sentence, everything else small.
export const STYLES = `
:host { display: block; }
ha-card { display: block; --bg: #F5F1E8; --ink: #1D1B18; --soft: #6F6A60; --faint: #B9B2A4; --rule: #DDD6C8; --mark: #F2C14E; --btn: #1D1B18; --btnink: #F5F1E8; --past: #8C8577;
  background: var(--bg); color: var(--ink); border: 0; box-shadow: none; border-radius: 28px; overflow: hidden; transition: background .6s, color .6s;
  font-family: ui-serif, "New York", "Iowan Old Style", "Palatino Linotype", Georgia, serif; -webkit-font-smoothing: antialiased; }
ha-card.night { --bg: #121315; --ink: #F1ECE2; --soft: #A39D90; --faint: #5E5A52; --rule: #2A2B2E; --btn: #F1ECE2; --btnink: #121315; --past: #7C776C; }
ha-card.alarm { --bg: #9E1B12; --ink: #FFF6EE; --soft: #F6CFC4; --faint: #D98C7E; --rule: #B8443A; --mark: #FFF6EE; --btn: #FFF6EE; --btnink: #9E1B12; --past: #E7A99C; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.screen { container-type: inline-size; min-height: var(--simple-status-height, min(760px, calc(100dvh - 190px))); max-width: 560px; margin: 0 auto; padding: 30px 26px 20px; display: flex; flex-direction: column; }
.sans, .when, .why, .proof, .does, .offer, .later, .hours, .go, .list li, .panel, .hint { font-family: -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; }
button { font: inherit; color: inherit; background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-align: inherit; border-radius: 4px; }
button:focus-visible, .line:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }

.when { font-weight: 600; font-size: 12px; line-height: 1; letter-spacing: .14em; text-transform: uppercase; color: var(--soft); display: flex; align-items: center; gap: 9px; min-height: 12px; }
.lamp { flex: none; width: 9px; height: 9px; border-radius: 50%; background: transparent; box-shadow: inset 0 0 0 1.5px var(--faint); }
.lamp.note { background: var(--mark); box-shadow: none; }
.lamp.alarm { background: #fff; box-shadow: 0 0 0 5px rgba(255,255,255,.25); animation: pulse 1.2s infinite; }
.lamp.off { background: var(--faint); box-shadow: none; }
@keyframes pulse { 50% { box-shadow: 0 0 0 10px rgba(255,255,255,0); } }

h1 { font-weight: 500; letter-spacing: -.02em; margin: 24px 0 0; font-size: clamp(30px, 11cqi, 46px); line-height: 1.08; text-wrap: balance; overflow-wrap: break-word; }
h1.big { font-size: clamp(50px, 17.5cqi, 78px); line-height: 1; letter-spacing: -.035em; }
h1.long { font-size: clamp(26px, 8.6cqi, 38px); line-height: 1.12; }
h1 .w { display: inline; border-radius: 2px; padding: 0 .06em; margin: 0 -.06em; background: linear-gradient(transparent 58%, var(--mark) 58%, var(--mark) 94%, transparent 94%); -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.night h1 .w { background: none; color: var(--mark); padding: 0; margin: 0; }
.alarm h1 .w { background: none; text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: .12em; }
.then h1 { opacity: .78; }

.why { font-weight: 500; font-size: 13.5px; line-height: 1.4; color: var(--soft); margin: 14px 0 0; letter-spacing: .005em; }
.proof { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 16px 0 0; font-weight: 600; font-size: 11.5px; line-height: 1.5; letter-spacing: .12em; text-transform: uppercase; color: var(--soft); padding: 4px 0; }
.proof i { font-style: normal; color: var(--faint); letter-spacing: .04em; text-transform: none; font-weight: 500; font-size: 13px; }
p.body { font-size: clamp(17px, 5.4cqi, 21px); line-height: 1.38; color: var(--soft); margin: 20px 0 0; text-wrap: pretty; }
p.body .o, .next .o { display: inline; font-weight: 500; color: var(--ink); border-bottom: 1.5px dotted var(--faint); border-radius: 0; }
p.body b, .next b { font-weight: 500; color: var(--ink); }

.clip { display: block; width: 100%; margin-top: 20px; height: 150px; border-radius: 18px; background: var(--rule) center / cover no-repeat; position: relative; overflow: hidden; }
.clip span { position: absolute; left: 12px; bottom: 10px; font: 600 12px/1 -apple-system, system-ui, sans-serif; color: #fff; background: rgba(0,0,0,.45); padding: 6px 9px; border-radius: 99px; }

.do { margin-top: 24px; }
.go { width: 100%; background: var(--btn); color: var(--btnink); font-weight: 600; font-size: 18px; line-height: 1.15; padding: 19px 22px; border-radius: 20px; display: flex; justify-content: space-between; align-items: center; gap: 14px; min-height: 60px; transition: transform .12s, opacity .2s; }
.go:active { transform: scale(.985); }
.go i { font-style: normal; opacity: .55; font-weight: 500; white-space: nowrap; }
.go.armed { background: none; color: var(--ink); box-shadow: inset 0 0 0 2px var(--ink); }
.go[disabled] { opacity: .5; cursor: default; }
.does { font-weight: 400; font-size: 13.5px; line-height: 1.45; color: var(--soft); margin: 11px 4px 0; }
.offer { font-weight: 400; font-size: 13.5px; line-height: 1.45; color: var(--soft); margin: 13px 4px 0; }
.do.bare { margin-top: 18px; } .do.bare .offer, .do.bare .does { margin-left: 0; }
.does .u, .offer .u, .panel .u { display: inline; color: var(--ink); font-weight: 600; border-bottom: 1.5px dotted var(--faint); border-radius: 0; padding: 3px 0; }
.offer .pick { display: flex; flex-wrap: wrap; gap: 6px 18px; margin-top: 8px; }

.grow { flex: 1; min-height: 18px; }
.later { font-weight: 500; font-size: 13px; line-height: 1.45; color: var(--soft); margin: 0 0 12px; }
.later s { text-decoration: none; letter-spacing: .12em; text-transform: uppercase; font-size: 10.5px; font-weight: 700; color: var(--faint); margin-right: 8px; }
.next { font-size: clamp(15px, 4.7cqi, 18px); line-height: 1.35; color: var(--soft); margin: 0 0 14px; text-wrap: pretty; }
.hint { font-weight: 500; font-size: 12px; color: var(--faint); margin: 0 0 14px; letter-spacing: .02em; }

.line { position: relative; height: 62px; touch-action: pan-y; cursor: ew-resize; user-select: none; -webkit-user-select: none; border-radius: 6px; }
.track { position: absolute; left: 0; right: 0; top: 15px; height: 2px; background: var(--rule); border-radius: 2px; }
.sun { position: absolute; top: 15px; height: 2px; background: var(--faint); opacity: .9; }
.done { position: absolute; left: 0; top: 14px; height: 4px; background: var(--ink); border-radius: 4px; }
.tick { position: absolute; top: 9px; width: 2px; height: 14px; margin-left: -1px; background: var(--past); border-radius: 2px; }
.tick.hot { background: var(--mark); width: 4px; margin-left: -2px; height: 18px; top: 7px; }
.tick.soon { box-shadow: inset 0 0 0 1.5px var(--soft); width: 8px; height: 8px; margin-left: -4px; top: 12px; border-radius: 50%; background: var(--bg); }
.knob { position: absolute; top: 4px; width: 24px; height: 24px; margin-left: -12px; border-radius: 50%; background: var(--bg); box-shadow: 0 0 0 2px var(--ink), 0 4px 14px rgba(0,0,0,.25); pointer-events: none; }
.knob:after { content: ""; position: absolute; inset: 7px; border-radius: 50%; background: var(--ink); }
.knob.away { box-shadow: 0 0 0 2px var(--soft), 0 4px 14px rgba(0,0,0,.25); } .knob.away:after { background: var(--soft); }
.hours { position: absolute; left: 0; right: 0; top: 40px; font-weight: 500; font-size: 10.5px; line-height: 1; letter-spacing: .06em; color: var(--faint); text-transform: uppercase; pointer-events: none; }
.hours span { position: absolute; transform: translateX(-50%); white-space: nowrap; } .hours span.first { transform: none; }

.list { margin: 20px 0 0; padding: 0; list-style: none; border-top: 1px solid var(--rule); }
.list li { display: grid; grid-template-columns: 22px 118px 1fr; align-items: baseline; padding: 10px 0; border-bottom: 1px solid var(--rule); font-weight: 400; font-size: 15px; line-height: 1.35; color: var(--soft); }
.list li b { font: 500 16.5px/1.3 ui-serif, "New York", Georgia, serif; color: var(--ink); }
.list li em { font-style: normal; color: var(--ink); opacity: .55; font-size: 14px; }
.list li.no em, .list li.no b { opacity: 1; color: var(--mark); } .alarm .list li.no em, .alarm .list li.no b { color: var(--ink); }
.list .usual { grid-template-columns: 22px 1fr; } .list .usual span { grid-column: 2; }
.list .row { display: grid; grid-template-columns: 1fr auto; gap: 12px; width: 100%; align-items: baseline; }
.list li.pick { display: block; } .list li.pick b { display: block; } .list li.pick span { font-size: 13.5px; }
.shut { font-weight: 600; font-size: 12px; letter-spacing: .1em; text-transform: uppercase; color: var(--faint); padding: 12px 0 4px; }

.panel { margin: 20px 0 0; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); padding: 14px 0 12px; font-size: 14px; line-height: 1.45; color: var(--soft); }
.panel .ph { display: flex; align-items: baseline; gap: 10px; }
.panel .ph b { font: 500 19px/1.25 ui-serif, "New York", Georgia, serif; color: var(--ink); flex: 1; }
.panel .x { font-size: 22px; line-height: 1; padding: 4px 8px; margin: -6px -8px 0 0; color: var(--soft); }
.panel p { margin: 6px 0 0; }
.dots { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 12px 0 2px; }
.dots i { width: 9px; height: 9px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--faint); }
.dots i.on { background: var(--mark); box-shadow: none; } .dots i.na { box-shadow: none; background: var(--rule); width: 4px; height: 4px; margin: 0 2.5px; }
.dots span { flex: 0 0 100%; font-size: 12px; color: var(--faint); margin: 2px 0 0; }
.panel .act { display: inline-block; margin: 12px 14px 2px 0; padding: 11px 18px; border-radius: 14px; background: var(--btn); color: var(--btnink); font-weight: 600; font-size: 15px; }
.panel .act.armed { background: none; color: var(--ink); box-shadow: inset 0 0 0 2px var(--ink); }
.teach { list-style: none; margin: 10px 0 0; padding: 0; }
.teach li { padding: 5px 0; }
.wait { opacity: .55; pointer-events: none; }
@media (prefers-reduced-motion: reduce) { .lamp.alarm { animation: none; } ha-card, .go { transition: none; } }
`;
