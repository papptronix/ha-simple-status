// From what the home is doing to what is worth a word. Tiers: alarm (danger), loose (a loose end, worth a person's
// attention now), going (in progress, as usual), small (upkeep). What is usual and idle is never mentioned.
import { hourOf } from "./clock.js";
import { common, daysLike, emptyLike, ENOUGH, everRare, mostly, rare, uncommon, usualRun } from "./usual.js";
import { outKey } from "./quiet.js";
import { ALARM, known, SAFE } from "./world.js";

export const band = (h) => (h >= 22 || h < 6 ? "n" : h < 17 ? "d" : "e"); // the stretch of the day "this is normal here" is said for

/**
 * Everything worth a word at T.
 * teach: { hush: { key: { at, until (seconds; 0: until it ends) } }, normal: { key: "nde" } }
 * live: also what only the present knows (upkeep).
 */
export function facts(w, T, { live = false, teach = {} } = {}) {
  const opts = w.opts, [n0, n1] = opts.night || [0, 6], h = hourOf(T, w.tz);
  const night = n0 <= n1 ? h >= n0 && h < n1 : h >= n0 || h < n1;
  const people = w.units.filter((u) => u.kind === "person"), where = people.map((u) => w.active(u, T));
  // People are home, out, or cannot be told (a phone that does not answer is not "out").
  const home = people.filter((_, i) => where[i].on === true), out_ = people.filter((_, i) => where[i].on === false), unsure = people.filter((_, i) => where[i].on === null);
  const away = people.length > 0 && where.every((a) => a.on === false);
  // Since the last one left; awayOpen: they were all out already when the history begins (when is not known).
  const left = away ? where.reduce((b, a) => (a.since > b.since ? a : b)) : null, sinceAway = left ? left.since : null, awayOpen = !!left?.open;
  const out = [], aside = [], lit = [], passing = new Set(); // passing: a door someone is walking through
  const tvRooms = new Set(w.units.filter((u) => u.kind === "tv" && u.area && w.still(u, T)).map((u) => u.area)); // (a TV that drops off the network while it is watched is still on, for its room)
  // A home is known once a week of it is. A lamp that is new in such a home has no habits of its own yet: it goes with the
  // other lights while any of them is on as on other days, and only alone in an empty house was it left on.
  const grown = w.now - Math.max(w.start, w.since) >= (ENOUGH - 0.1) * 86400, lamps = []; let asEver = false; // asEver: a light is on as on other days
  const guarded = new Set(); // rooms nothing may switch right now (a sleeping baby)
  // Guarded unless plainly off: a guard that does not answer may be on.
  for (const p of opts.protect || []) if (w.states[p.entity]?.state !== "off" && T >= w.now - 120) for (const a of p.areas || []) guarded.add(a);
  // "Leave it": said of the stretch that was on when it was said, so the next time the door is left open is news again.
  // Said while someone was home, it does not cover the house left empty later.
  const hushed = (u, a, why) => { const x = teach.hush?.[u.key]; return !!x && T >= x.at && a.since <= x.at && (!x.until || x.until > T) && !(why === "away" && sinceAway !== null && x.at < sinceAway); };
  const feat = (e) => +w.states[e]?.attributes?.supported_features || 0, there = (e) => !!e && known(w.states[e]?.state);
  // What the home can do about it itself; null when it cannot.
  const can = {
    lock: (u) => (there(u.act) ? ["lock", u.act] : null),
    door: (u) => (there(u.act) && (!u.act.startsWith("cover.") || feat(u.act) & 2) ? ["close", u.act] : null),
    tv: (u) => (feat(u.key) & 256 ? ["off", u.key] : null),
    speaker: (u) => (feat(u.key) & 1 ? ["pause", u.key] : feat(u.key) & 4096 ? ["stop", u.key] : feat(u.key) & 256 ? ["off", u.key] : null),
    vacuum: (u) => (feat(u.key) & 16 ? ["dock", u.key] : null),
    valve: (u) => (feat(u.key) & 2 ? ["close", u.key] : null),
    // The main water valve, when the options name one and it is open (a valve, or a switch that is on while water flows).
    water: () => { const e = opts.water_valve, s = w.states[e]?.state; return e && (s === "open" || s === "on") ? ["shut", e] : null; },
  };
  const normal = (u) => !away && (teach.normal?.[u.key] || "").includes(band(h));

  for (const u of w.units) {
    if (u.kind === "person") continue;
    const k = u.kind, safe = SAFE(u), keeps = safe && (k === "bad" || !u.quiet); // (a door that is offline on purpose at times is never said not to answer; a danger outranks that)
    let a = w.active(u, T), held; // held: since when it has not answered, for a thing that is said all the same
    // What is watched for safety and was on, open or unlocked when it fell silent keeps that: it is the last thing
    // known of it, and the worst moment to go quiet. The words then say "was", and nothing is offered. (The first
    // two minutes are a restart.)
    if (keeps && a.on === null) { const was = w.last(u, T); if (was?.on) { held = was.silent; a = was; } }
    else if (keeps && a.on && w.silence(u, T)) held = Math.max(...u.ents.map((e) => w.mute(e))); // (when the last of its sensors fell silent, and that one first)
    if (a.on === null) { // it does not answer. (since null: it was not there yet at T.)
      if (safe && !u.quiet && a.since !== null) out.push({ tier: "small", group: "silent", u, since: a.since, atLeast: a.open });
      continue;
    }
    if (!a.on) continue;
    const ice = k === "climate" ? w.cold(u, T) : null; // the heating does not keep up: the one thing about warmth that cannot wait
    if (ice) { const f = { u, tier: "loose", group: "cold", why: "cold", fix: null, since: ice.since, atLeast: ice.atLeast, lasted: T - ice.since, current: w.deg(ice.current), target: w.deg(ice.target), least: ice.least }; if (hushed(u, { since: ice.since }, "away")) out.push({ ...f, tier: "going", group: "heating" }); else out.push(f); continue; }
    const lasted = Math.max(0, T - a.since), d = () => (fact.usual ??= daysLike(w, u, T));
    const fact = { u, since: a.since, lasted, atLeast: a.atLeast, open: a.open, ...(held === undefined ? {} : { held }) };
    // Once clearly unusual, it stays worth a word until it ends or becomes ordinary for the hour: was it rare at any
    // moment of this stretch since it had lasted long enough to be worth a word? (However long ago: lights left on all
    // night are not well again at 3 AM.)
    const stays = (minLast) => {
      if (rare(d())) return lasted >= minLast;
      return uncommon(d()) && everRare(w, u, a.since + minLast, T);
    };
    // Nobody home for five minutes of this stretch: from when it went on or the last person left, whichever is later.
    // (A phone is marked "home" a little after its owner opens the garage, and "away" a little before the door shuts.)
    // (A lock or door back from a long silence as it was before it is no news of this minute: the house was empty, and it was so, all along.)
    const begun = (keeps && w.resumed(u, a.since)) || a.since, gone = away && T - Math.max(begun, sinceAway ?? begun) >= 300;
    // Before a week is known nothing is unusual yet: an empty house alone then makes lights, a TV or music worth a word.
    const empty = (minLast) => gone && d().days < ENOUGH && T - Math.max(a.since, sinceAway ?? a.since) >= minLast;
    const run = usualRun(w, u), long = run !== null && lasted > Math.max(2 * run, 900);
    const add = (tier, group, more) => {
      Object.assign(fact, { tier, group }, more);
      if (u.area && guarded.has(u.area)) { fact.fix = null; fact.guarded = true; } // nothing is switched in a guarded room (a sleeping baby)
      if (tier === "loose" && hushed(u, a, fact.why)) { aside.push({ ...fact, aside: "hush", until: teach.hush[u.key].until }); fact.tier = "going"; fact.why = ""; }
      else if (tier === "loose" && fact.why !== "away" && normal(u)) { aside.push({ ...fact, aside: "normal" }); fact.tier = "going"; fact.why = ""; }
      out.push(fact);
    };

    if (k === "bad") {
      if (ALARM.has(u.cls)) {
        const water = u.cls === "moisture", more = { tier: "alarm", group: u.cls, fix: water ? can.water() : null, shut: water && ["closed", "off"].includes(w.states[opts.water_valve]?.state) };
        // Silenced, a leak keeps its shut-off while the valve can still be shut: the water may still run.
        if (hushed(u, a)) aside.push({ ...fact, ...more, aside: "hush", until: teach.hush[u.key].until }); else out.push({ ...fact, ...more });
      }
      else if (live) out.push({ ...fact, tier: "small", group: "look" });
    } else if (k === "lid") { // a fridge's door, a cabinet's, the mailbox's: no way into the house. Only when it is open much longer than it ever is.
      if (long) add("loose", "open", { why: "long", fix: null, run });
    } else if (k === "lock" || k === "door") {
      if (k === "door" && lasted < 300 && !away) { passing.add(u.key); continue; } // someone is walking through it
      // A plain contact (a window, an inside door: see world) that is open at this hour on at least seven nights in
      // ten is the house as it always is, not the night's loose end. In an empty house the same, by the earlier days
      // it was empty at this hour (three or more), and only when it was left open: one that opens with nobody home
      // is always said. It is still told, quietly. Never a lock, a garage door or a gate.
      const wont = !!u.plain && (gone ? a.since <= sinceAway + 300 && mostly(emptyLike(w, u, T, sinceAway), 3) : night && mostly(d()));
      // In the minutes after the last one leaves, the rules of a home with people in it still hold.
      const why = gone && !wont ? "away" : away && T - begun < 300 ? "" : night && !wont ? "night" : stays(1800) ? "rare" : long ? "long" : "";
      // A lock says more than "unlocked": one stuck on its way ("locking") or jammed is not locked, and was not opened.
      const raw = k === "lock" && u.key.startsWith("lock.") ? w.stateAt(u.key, held === undefined ? T : held - 0.001)[0] : null;
      const how = raw === "jammed" ? "jammed" : ["locking", "unlocking", "opening"].includes(raw) ? "not locked" : "";
      add(why ? "loose" : "going", k === "lock" ? "unlocked" : "open", { why, fix: held !== undefined ? null : k === "lock" ? can.lock(u) : can.door(u), run, ...(how ? { how } : {}), ...(wont && !why ? { wont } : {}) });
    } else if (k === "lights" || k === "light") {
      // Lights someone is using are no loose end: a person was seen there in the last 20 minutes, or the TV is on.
      // (A person passing by hours later does not make them used again.)
      const seen = u.area ? w.sinceSeen(u.area, T) : null, inUse = (seen !== null && seen < 1200 && lasted < 7200) || (u.area && tvRooms.has(u.area));
      const why = inUse ? "" : stays(seen === null ? 1800 : 900) ? "rare" : long && lasted >= 1800 ? "long" : empty(1800) ? "away" : "";
      const tell = () => add("loose", "lit", { why, fix: ["off", u.key], run, seen });
      if (why === "away" && grown) lamps.push({ u, tell });
      else if (why) tell();
      else { lit.push(u); if (!inUse && d().days >= ENOUGH && !rare(d())) asEver = true; }
    } else if (k === "tv" || k === "speaker") {
      if (k === "speaker" && tvRooms.has(u.area)) continue; // the TV's own sound
      const seen = u.area ? w.sinceSeen(u.area, T) : null;
      const house = k === "tv" || u.area || u.cls; // (a player in no room that does not say what it is may be anywhere)
      const odd = house && (((gone || (night && (seen === null || seen >= 1800))) && stays(900)) || empty(900));
      add(odd ? "loose" : "going", k, { why: odd ? (gone ? "away" : "night") : "", fix: can[k](u), seen });
    } else if (k === "climate") {
      // A degree to go is worth a word; where the home counts in °C, half of one (thermostats step by halves there).
      const r = w.climateAt(u, T), gap = r && known(r.target) && known(r.current) ? r.target - r.current : NaN, least = w.celsius ? 0.5 : 1;
      if (r && ((r.action === "heating" && gap >= least) || (r.action === "cooling" && gap <= -least))) out.push({ ...fact, tier: "going", group: r.action, target: Math.round(r.target * 10) / 10, current: w.deg(r.current) });
    } else if (k === "bed") {
      // A bed that is on is said, with what it is set to, and is never a loose end: it has its own timer or program.
      // Nor is it guarded with its room: it makes no light, and it is whoever lies in it who reaches for it.
      const off = (w.states[u.key]?.attributes?.hvac_modes || []).includes("off") || feat(u.key) & 128;
      out.push({ ...fact, tier: "going", group: "bed", why: "", fix: off ? ["off", u.key] : null, ...w.bedAt(u, T) });
    } else if (k === "vacuum") { const back = w.stateAt(u.key, T)[0] === "returning"; add("going", back ? "returning" : "cleaning", { why: "", fix: back ? null : can.vacuum(u) }); }
    else if (k === "valve") { if (run === null && lasted > 6 * 3600) continue; add(long ? "loose" : "going", "running", { why: long ? "long" : "", fix: can.valve(u), run }); } // open for hours and never seen closing: simply open
  }
  for (const { u, tell } of lamps) if (asEver) lit.push(u); else tell();
  // Several things in one room fell silent together (see quiet): said while it is so, and of every moment since it could be told.
  for (const o of w.quiets?.out || []) {
    if (T < o.sure) continue;
    const u = { key: outKey(o), kind: "power", name: o.place, label: o.place, place: o.place, area: o.area, ents: [] };
    const f = { u, tier: "loose", group: "power", why: "power", fix: null, since: o.since, lasted: T - o.since, things: o.things, usual: { days: 0, on: 0 } };
    if (hushed(u, f, "power")) aside.push({ ...f, aside: "hush", until: teach.hush[u.key].until });
    else if (normal(u)) aside.push({ ...f, aside: "normal" });
    else out.push(f);
  }
  // An open door is not also "unlocked".
  const wide = new Set(out.filter((f) => f.group === "open").map((f) => f.u.label));
  const kept = out.filter((f) => !(f.group === "unlocked" && wide.has(f.u.label)));
  for (const f of kept) if (f.group === "unlocked" || f.group === "open" || f.group === "tv" || f.group === "speaker") f.asUsual = f.tier === "going" && (!!f.wont || (!!f.usual && common(f.usual)));
  return { facts: kept, guarded, aside, lit, passing, home, out: out_, unsure, people, away, night, hour: h, sinceAway, awayOpen };
}

/**
 * What can wait: low batteries, cameras that stopped answering, and what the home's own sensors call a problem.
 * -> [{ kind, entity, name, what, text: both, since }]: the name is the part a finger can reach (see touch).
 */
export function upkeep(home, found, opts = {}) {
  const { states = {}, entities = {} } = home, out = [], low = opts.low_battery ?? 15, skip = found.quiet;
  const add = (kind, entity, name, what, more) => out.push({ kind, entity, name, what, text: `${name} ${what}`, ...more });
  for (const [e, s] of Object.entries(states)) {
    const r = entities[e];
    if (r?.hidden || found.excluded(e)) continue;
    const c = s.attributes?.device_class, name = s.attributes?.friendly_name || e;
    if (e.startsWith("sensor.") && c === "battery" && s.attributes?.unit_of_measurement === "%" && known(s.state) && +s.state <= low && !skip(e))
      add("battery", e, `${name.replace(/\s*battery( level)?$/i, "")} battery`, `${Math.round(+s.state)} %`, { order: +s.state });
    else if (e.startsWith("camera.") && s.state === "unavailable" && !r?.entity_category && !skip(e) && !found.excluded(e))
      add("camera", e, `${name} camera`.replace(/camera camera/i, "camera"), "offline", { since: Date.parse(s.last_changed) / 1000 || null, order: 200 });
  }
  return out.sort((a, b) => a.order - b.order);
}
