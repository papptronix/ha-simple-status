// The home as the engine sees it: the things a person thinks in (a door, a room's lights, the TV), and what each
// was doing at any moment the recorder still knows. Nothing of any one home is in here: names come from the home's
// own data, its choices from the card's options.
const NO = new Set([undefined, null, "", "unavailable", "unknown"]);
export const known = (s) => !NO.has(s);
export const GRACE = 1800; // a thing that stops answering for less than this is taken as it was
const BRIDGE = 12 * 3600; // back after a longer silence as it was before: the same stretch, "for more than"

const DOOR = new Set(["door", "garage_door", "window", "opening"]);
export const ALARM = new Set(["moisture", "smoke", "gas", "carbon_monoxide"]);
const TROUBLE = new Set(["safety", "tamper", "problem"]);
const SEEN = new Set(["motion", "occupancy", "presence"]);
const COVERS = new Set(["garage", "door", "gate", "window"]);
const COVER_NAME = /(?:^| )(garage\p{L}*|gates?|doors?|tor|hoftor|portail|portão|portao|cancello|portón|porton)(?= |$)/u, NO_DOOR = "blinds?|shades?|shutters?|curtains?|awnings?|vents?"; // a cover that does not say what it is, by its name
const DAMP = "rain|raining|rainfall|soil|plants?|flowers?|regen|regensensor|bodenfeuchte|pflanzen?|pluie|plantes?|lluvia|pioggia|chuva|regn|jord", LEAK = "leak|leaks|flood|leck|fuite|fuga|perdita|lekkage|vazamento"; // wet, and no leak: rain, a plant's soil

// Rooms that are not inside.
const OUTDOORS = "(?:back|front|side|court)? ?yards?|gardens?|drive ?ways?|porch|patio|terrace|balcony|deck|pool|lawn|street|side ?walk|car ?port|outside|outdoors?|exterior|garten|vorgarten|hof|einfahrt|terrasse|balkon|draußen|außen|jardin|cour|allée|dehors|extérieur|jardín|calle|exterior|giardino|cortile|balcone|esterno|tuin|oprit|terras|buiten";

// Names keep their letters (accents, "Sam’s"): only what is not a letter, a digit or an apostrophe in a word becomes a space.
export const norm = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/['‘’ʼ`´]/g, "’")
  .replace(/[^\p{L}\p{N}\p{M}’]+/gu, " ").replace(/(^| )’+/g, "$1").replace(/\s+/g, " ").trim();
// Whole words of a normed name (\b knows only a to z).
const words = (alts) => new RegExp(`(^| )(?:${alts})(?= |$)`, "g");
const has = (n, alts) => new RegExp(`(?:^| )(?:${alts})(?= |$)`).test(n);
const strip = (n, alts) => n.replace(words(alts), " ").replace(/\s+/g, " ").trim();
/**
 * "the back door", but "Sam’s door": a name that begins with someone's own takes no "the" and keeps its capital.
 * What is nobody's in particular keeps it: "the children’s room", "the guest’s bathroom".
 */
const ANYONE = /^(?:children|kid|baby|toddler|boy|girl|men|women|master|guest|visitor|parent|nanny|maid|butler|dog|cat|pet|owner|landlord|tenant|neighbou?r)’s(?: |$)/;
export const the = (n) => (/^[\p{L}\p{N}]+’s(?: |$)/u.test(n) && !ANYONE.test(n) ? n.slice(0, 1).toUpperCase() + n.slice(1) : "the " + n);
const flat = (n) => n.replace(/’/g, ""); // "Kids' Room" and "Kids Room TV" are one room
// What a danger sensor is called after its kind, which the headline says already ("Water", "Smoke"): "Water Leak
// Sensor 2", "Smoke and CO Alarm", "Flood Sensor". Not the water of a "water heater" nor the heat of a "heat pump".
const KIND = "water (?:leak )?(?:sensor|detector|alarm)(?: \\d+)?|water leak|flood(?: sensor| detector| alarm)?(?: \\d+)?|(?:fire|heat) (?:sensor|detector|alarm)(?: \\d+)?|leak|leaking|moisture|smoke|carbon monoxide|co|gas|detected|(?:sensor|detector|alarm)(?: \\d+)?|status";
// A word that says which one of a room's, and stands before the room: "the upstairs hallway", not "the hallway upstairs".
const WHICH = /^(?:upstairs|downstairs|upper|lower|main|front|back|rear|left|right|north|south|east|west|top|bottom|inner|outer|(?:first|second|third|ground) floor)$/;
const glob = (g) => new RegExp("^" + g.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + "$");
export const matcher = (globs) => { const rx = (globs || []).map(glob); return (id) => rx.some((r) => r.test(id)); };

/** Is this state "on" in the sense a person means: unlocked, open, playing, home, cleaning. */
export function isOn(entity, state, cls) {
  const d = entity.split(".")[0];
  // "locking" and "closing" are not locked or closed yet: one that sticks there is still open.
  if (d === "lock") return ["unlocked", "unlocking", "locking", "open", "opening", "jammed"].includes(state);
  if (d === "cover" || d === "valve") return state === "open" || state === "opening" || state === "closing";
  if (d === "person") return state === "home";
  if (d === "vacuum") return state === "cleaning" || state === "returning";
  if (d === "climate") return state !== "off";
  // A TV on its home screen or screensaver says "idle" and is lit. A receiver or streaming box says "idle" on its home
  // screen whether or not the screen it feeds is on, so that does not tell.
  if (d === "media_player") return cls === "tv" ? ["on", "idle", "playing", "paused", "buffering"].includes(state) : cls === "receiver" ? ["on", "playing", "paused", "buffering"].includes(state) : state === "playing";
  return state === "on";
}

/**
 * The units of a home, from what Home Assistant hands every dashboard card.
 * home: { states, entities, devices, areas }, opts: the card's options.
 */
export function units(home, opts = {}) {
  const { states = {}, entities = {}, devices = {}, areas = {} } = home;
  const excluded = matcher(opts.exclude), out = [], rooms = new Map(), lockDevices = new Set();
  const cls = (e) => states[e]?.attributes?.device_class;
  const name = (e) => states[e]?.attributes?.friendly_name || e;
  const areaNames = Object.values(areas).map((a) => [a.area_id, flat(norm(a.name))]).filter(([, n]) => n).sort((a, b) => b[1].length - a[1].length);
  const areaOf = (e) => {
    const r = entities[e] || {}, a = r.area_id || devices[r.device_id]?.area_id;
    if (a && areas[a]) return a;
    const n = ` ${flat(norm(name(e)))} `; // in no room, but called after one ("Office TV")
    for (const [id, nm] of areaNames) if (n.includes(` ${nm} `)) return id;
    return null;
  };
  const ok = (e) => { const r = entities[e]; return !!states[e] && !(r && (r.hidden || r.entity_category)) && !excluded(e); };
  const labelsOf = (e) => { const r = entities[e] || {}; return [...(r.labels || []), ...(devices[r.device_id]?.labels || [])]; };
  const quiet = (e) => labelsOf(e).some((l) => (opts.may_be_offline || []).includes(l)); // off on purpose at times: never news
  const ids = Object.keys(states).sort();
  // How far a robot is: the percent sensor of its own device.
  const progress = (e) => { const d = entities[e]?.device_id; return (d && ids.find((x) => x.startsWith("sensor.") && entities[x]?.device_id === d && states[x].attributes?.unit_of_measurement === "%" && (entities[x].translation_key === "clean_percent" || /(?:^|_)progress$/.test(x)))) || null; };

  // A device with several lights: its own light speaks for it (not a lamp's parts or a strip's segments).
  const byDevice = new Map();
  for (const e of ids) if (e.startsWith("light.") && ok(e)) { const k = entities[e]?.device_id || e; if (!byDevice.has(k)) byDevice.set(k, []); byDevice.get(k).push(e); }
  const main = new Set();
  for (const [dev, es] of byDevice) {
    const d = devices[dev], dn = norm(d?.name_by_user || d?.name);
    const own = es.length > 1 ? es.filter((e) => norm(name(e)) === dn) : [];
    for (const e of own.length ? own : es) main.add(e);
  }

  const areaOfAll = (es) => new Set(es.map(areaOf).filter(Boolean));
  // A light group is its members: one that holds a light the card keeps itself would switch that light with the room
  // the group is put in (a guarded nursery through a group placed in the hall). So are Hue zones and groups in no room.
  const members = (e) => { const m = states[e]?.attributes?.entity_id; return Array.isArray(m) ? m : null; };
  const group = (e) => {
    const m = members(e);
    if (!m) return false;
    if (states[e].attributes.hue_type === "zone" || m.some((x) => x !== e && main.has(x))) return true;
    const at = areaOfAll(m), a = areaOf(e); // none of its lights is kept (hidden behind it): it stands for them, in one room
    return a ? [...at].some((x) => x !== a) : at.size > 1;
  };
  // The home's own group of doors, locks, leak sensors or players is not one more of them, unless its members are hidden.
  const stands = (e) => !(members(e) || []).some((x) => x !== e && ok(x));
  const tvRooms = new Set(ids.filter((e) => e.startsWith("media_player.") && cls(e) === "tv" && ok(e)).map(areaOf).filter(Boolean));
  const unit = (key, kind, nm, area, ents, more) => out.push({ key, kind, name: nm, area, ents, quiet: ents.every(quiet), ...more });
  for (const e of ids) {
    if (!ok(e)) continue;
    const d = e.split(".")[0], at = states[e].attributes || {}, n = norm(name(e));
    const c = d === "cover" && !cls(e) && !has(n, NO_DOOR) ? ((x) => (!x ? undefined : x.startsWith("garage") ? "garage" : x.startsWith("door") ? "door" : "gate"))(COVER_NAME.exec(n)?.[1]) : cls(e);
    let a = areaOf(e);
    if (d !== "light" && !stands(e)) continue;
    if (d === "light" && !a && members(e)) a = [...areaOfAll(members(e))][0] || null; // where the lights hidden behind it are
    if (d === "light") {
      if (!main.has(e) || at.hue_type === "zone" || group(e)) continue;
      if (a) { if (!rooms.has(a)) rooms.set(a, []); rooms.get(a).push(e); } else unit(e, "light", name(e), null, [e]);
    } else if (d === "lock") { unit(e, "lock", name(e), a, [e], { act: e }); lockDevices.add(entities[e]?.device_id); }
    else if (d === "cover" && COVERS.has(c)) unit(e, "door", name(e), a, [e], { act: e, cls: c });
    else if (d === "binary_sensor" && c === "lock") unit(e, "lock", name(e), a, [e], { act: opts.locks?.[e] });
    else if (d === "binary_sensor" && DOOR.has(c)) unit(e, "door", name(e), a, [e], { act: opts.covers?.[e], cls: c });
    else if (d === "binary_sensor" && c === "moisture" && has(n, DAMP) && !has(n, LEAK)) continue;
    else if (d === "binary_sensor" && (ALARM.has(c) || TROUBLE.has(c))) unit(e, "bad", name(e), a, [e], { cls: c });
    else if (d === "media_player") {
      if (entities[e]?.platform === "spotify") continue; // it plays wherever its person is, not in the house
      // A receiver beside a TV is that TV's sound while the TV is on; with the TV off it is music playing like any speaker.
      if (c === "receiver" && a && tvRooms.has(a)) unit(e, "speaker", name(e), a, [e], { cls: c, play: true });
      else unit(e, c === "tv" || c === "receiver" ? "tv" : "speaker", name(e), a, [e], { cls: c });
    }
    else if (d === "valve" && e === opts.water_valve) continue; // the main valve is open as a rule: a state, not something running
    else if (d === "climate" || d === "vacuum" || d === "valve") unit(e, d, name(e), a, [e], d === "vacuum" ? { progress: progress(e) } : {});
    else if (d === "person" && Array.isArray(at.device_trackers) && !at.device_trackers.length && !known(states[e].state)) continue; // nothing ever says where they are
    else if (d === "person") unit(e, "person", name(e), null, [e]);
  }
  // One lock, not its sensor too.
  let list = out.filter((u) => !(u.kind === "lock" && u.key.startsWith("binary_sensor.") && entities[u.key]?.device_id && lockDevices.has(entities[u.key].device_id)));
  // Nor the lock or cover that the options name as what moves a sensor's door.
  const moved = new Set(list.filter((u) => u.key.startsWith("binary_sensor.") && u.act).map((u) => u.act));
  list = list.filter((u) => !moved.has(u.key));
  for (const [a, ents] of rooms) list.push({ key: `lights:${a}`, kind: "lights", name: areas[a].name, area: a, ents, quiet: ents.every(quiet) });

  // Where a person is seen: the motion and presence sensors of each room.
  const motion = new Map();
  const see = (a, e) => { if (!motion.has(a)) motion.set(a, new Set()); motion.get(a).add(e); };
  for (const e of ids) if (e.startsWith("binary_sensor.") && SEEN.has(cls(e)) && ok(e) && stands(e)) { const a = areaOf(e); if (a) see(a, e); }
  for (const [a, es] of Object.entries(opts.motion || {})) for (const e of es) if (states[e]) see(a, e);
  // The same sensors, those inside the house: where each one is, as it is said. (A cat in the garden is no news.)
  const inside = new Map();
  for (const [a, es] of motion) for (const e of es) if (areas[a] && !inside.has(e) && !has(norm(areas[a].name), OUTDOORS) && !has(norm(name(e)), OUTDOORS)) inside.set(e, the(norm(areas[a].name)));

  // Names as a person says them; a shorter name only where it is still the only one of its kind.
  const areaName = (a) => (areas[a] ? norm(areas[a].name) : "");
  for (const u of list) u.place = areaName(u.area) ? the(areaName(u.area)) : "";
  const label = (u, short) => {
    let n = norm(u.name);
    if (u.kind === "lock" || u.kind === "door") {
      const thing = u.cls === "window" ? "window" : u.cls === "gate" ? "gate" : "door";
      if (u.kind === "lock" && !has(n, "doors?|gates?|windows?") && has(n, "lock|deadbolt")) n = strip(n, "sensor|contact") || "lock"; // "the smart lock", not "the smart door"
      else {
        n = strip(n, "lock|sensor|contact|opening").replace(words("door(?: door)+"), "$1door");
        if (!has(n, "doors?|gates?|windows?")) n = n ? `${n} ${thing}` : thing;
      }
      const a = areaName(u.area);
      if (short && a && n.startsWith(a + " ") && !/^(door|gate|window|lock|deadbolt)s?$/.test(n.slice(a.length + 1))) n = n.slice(a.length + 1); // "hall main door" -> "main door"
      return the(n);
    }
    if (u.kind === "lights") return the(`${n} lights`);
    if (u.kind === "light") return the(n + (has(n, "light|lamp|lights") ? "" : " light"));
    if (u.kind === "bad") { // the danger word says what; the label says where, and always the room when there is one
      let r = strip(n, KIND);
      for (let was = null; was !== r;) { was = r; r = r.replace(/^(?:and|or)(?: |$)|(?:^| )(?:and|or)$|^\d+$/g, "").trim(); } // "Smoke and CO Alarm": nothing is left
      const a = areaName(u.area);
      if (!r || r === a) return u.place || the(r || n); // a stock name ("Water Leak Sensor") says nothing: the room does
      if (!a || !ALARM.has(u.cls) || areaNames.some(([, nm]) => ` ${flat(r)} `.includes(` ${nm} `))) return the(r); // it names a room itself ("kitchen sink")
      return the(WHICH.test(r) ? `${r} ${a}` : `${a} ${r}`); // "Sink" in the kitchen: "the kitchen sink"
    }
    return u.name;
  };
  // Two units of one kind by one name in different rooms are told apart. A door's lock and its contact are one door
  // and may share a name: in one room, on one device, or when one of the two is in no room at all. (A lock in the
  // kitchen and a contact in the garage by one name stay two: better said twice than one of them hidden.)
  const sort = (u) => (u.kind === "lock" || u.kind === "door" ? "door" : u.kind);
  const dev = (u) => entities[u.key]?.device_id;
  const one = (a, b) => (!!a.area && a.area === b.area) || (sort(a) === "door" && a.kind !== b.kind && ((!!dev(a) && dev(a) === dev(b)) || !a.area || !b.area));
  const twins = () => {
    const by = new Map(), many = new Map();
    for (const u of list) { const k = sort(u) + "|" + u.label; if (!by.has(k)) by.set(k, []); by.get(k).push(u); }
    for (const [k, us] of by) {
      const root = us.map((_, i) => i), find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
      for (let i = 0; i < us.length; i++) for (let j = 0; j < i; j++) if (one(us[i], us[j])) root[find(i)] = find(j);
      many.set(k, new Set(us.map((_, i) => find(i))).size > 1);
    }
    return (u) => many.get(sort(u) + "|" + u.label);
  };
  for (const u of list) u.label = label(u, true);
  // One door known twice (the opener and a contact on it, one lock by two integrations): in one room or on one device,
  // by one name. It is open when either says so, and moved by the one that can.
  for (const u of list.slice()) {
    if (u.kind !== "lock" && u.kind !== "door") continue;
    const o = list.find((x) => x !== u && x.kind === u.kind && x.label === u.label && ((!!dev(x) && dev(x) === dev(u)) || (!!x.area && x.area === u.area)));
    if (!o || !list.includes(u)) continue;
    const [keep, drop] = !u.act && o.act ? [o, u] : [u, o];
    keep.ents = [...keep.ents, ...drop.ents]; keep.quiet = keep.quiet && drop.quiet; list.splice(list.indexOf(drop), 1);
  }
  let twin = twins();
  for (const u of list.filter(twin)) u.label = label(u, false);
  twin = twins();
  for (const u of list.filter(twin)) { // still the same: say the room
    const a = areaName(u.area), n = u.label.replace(/^the /, "");
    if (a && u.label !== u.place && u.label.startsWith("the ") && !(" " + n + " ").includes(` ${a} `)) u.label = the(`${a} ${n}`);
  }
  return { units: list, motion, inside, areaOf, quiet, cls, excluded };
}

/** The entities whose past the engine reads. */
export function followed(found) {
  const ids = new Set();
  for (const u of found.units) for (const e of u.ents) ids.add(e);
  const seen = new Set();
  for (const es of found.motion.values()) for (const e of es) seen.add(e);
  return { ids: [...ids], motion: [...seen] };
}

const bisect = (ts, T) => { let lo = 0, hi = ts.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m][0] <= T) lo = m + 1; else hi = m; } return lo - 1; };

export class World {
  /**
   * found: units(); history: { entity: [[t, state], ...] } oldest first; states: the live states; now: seconds.
   * start: how far back the history goes (what is before it is unknown).
   */
  constructor(found, { history = {}, states = {}, now, start, tz, opts = {}, climate = {} }) {
    Object.assign(this, { ...found, states, now, start: start ?? now, tz, opts, climate });
    this.raw = new Map(); this._clean = new Map(); this._line = new Map();
    this.since = now; // the oldest moment anything is known of
    for (const [e, rows] of Object.entries(history)) { // (a row stamped by a clock ahead of this one has happened all the same)
      this.raw.set(e, rows.map((r) => (r[0] > now ? [now, r[1]] : r)));
      if (rows.length && rows[0][0] < this.since) this.since = rows[0][0];
    }
    this.byKey = new Map(this.units.map((u) => [u.key, u]));
    this.unitOf = new Map();
    for (const u of this.units) for (const e of u.ents) this.unitOf.set(e, u);
    for (const [e, s] of Object.entries(states)) if (this.unitOf.has(e) || this._seenBy(e)) this.push(e, s.state, Date.parse(s.last_changed) / 1000 || now, now);
  }
  _seenBy(e) { if (e === this.opts.package?.entity) return true; for (const es of this.motion.values()) if (es.has(e)) return true; return false; }

  /**
   * A newer state of an entity. Returns whether anything changed. arrived: when this screen received it, if known.
   * A change that has arrived has happened: Home Assistant's clock may run ahead of this screen's, and a stamp after
   * the arrival is taken as the arrival (see also series: nothing is ever later than now).
   */
  push(e, state, t, arrived) {
    let rows = this.raw.get(e);
    if (!rows) this.raw.set(e, (rows = []));
    const last = rows[rows.length - 1];
    if (last && last[1] === state) return false;
    if (!Number.isFinite(t) || (Number.isFinite(arrived) && t > arrived)) t = Number.isFinite(arrived) ? arrived : this.now;
    if (last && t <= last[0]) t = last[0] + 0.001;
    rows.push([t, state]); this._clean.delete(e);
    const u = this.unitOf.get(e); if (u) this._line.delete(u.key);
    return true;
  }

  /** Older states of an entity than those known so far. */
  before(e, rows) {
    const had = this.raw.get(e) || [], t = had[0]?.[0] ?? Infinity;
    this.raw.set(e, [...rows.filter((r) => r[0] < t), ...had]); this._clean.delete(e);
  }

  /** An entity's states with short silences bridged: [[since, state or null]], no two alike in a row. */
  series(e) {
    let out = this._clean.get(e);
    if (out) return out;
    out = []; const rows = this.raw.get(e) || [];
    for (let i = 0; i < rows.length; i++) {
      const t = Math.min(rows[i][0], this.now), raw = rows[i][1], s = known(raw) ? raw : null; // stamped ahead of this clock: it is so now
      if (s === null && out.length) { // back soon: as it was
        let end = this.now;
        for (let j = i + 1; j < rows.length; j++) if (known(rows[j][1])) { end = Math.min(rows[j][0], this.now); break; }
        if (end - t < GRACE) continue;
      }
      if (!out.length || out[out.length - 1][1] !== s) out.push([t, s]);
    }
    this._clean.set(e, out);
    return out;
  }
  /** [state or null, since] of an entity at T. */
  stateAt(e, T) {
    const l = this.series(e), i = bisect(l, T);
    return i >= 0 ? [l[i][1], l[i][0]] : [null, null];
  }

  /** A unit over time: [[since, true | false | null]]: on / open / playing, not, or cannot be told. */
  line(u) {
    let out = this._line.get(u.key);
    if (out) return out;
    out = [];
    const on = (e, s) => (s === null ? null : u.play ? s === "playing" : isOn(e, s, this.cls(e)));
    if (u.ents.length === 1) {
      for (const [t, s] of this.series(u.ents[0])) { const v = on(u.ents[0], s); if (!out.length || out[out.length - 1][1] !== v) out.push([t, v]); }
    } else { // a room: lit while any of its lights is on; unknown only while none of them answers
      const events = [];
      for (const e of u.ents) for (const [t, s] of this.series(e)) events.push([t, e, on(e, s)]);
      events.sort((a, b) => a[0] - b[0]);
      const cur = new Map();
      for (let i = 0; i < events.length; i++) {
        const [t, e, v] = events[i]; cur.set(e, v);
        if (i + 1 < events.length && events[i + 1][0] === t) continue;
        let any = false, some = false;
        for (const x of cur.values()) { if (x) any = true; if (x !== null) some = true; }
        const v2 = any ? true : some ? false : null;
        if (!out.length || out[out.length - 1][1] !== v2) out.push([t, v2]);
      }
    }
    this._line.set(u.key, out);
    return out;
  }
  /**
   * { on: true | false | null, since, open, atLeast } at T. open: it was already so when the history begins.
   * A thing back from a silence (under 12 h) in the state it had before is the same stretch: it keeps the earlier
   * beginning, as "at least" (it may have changed unseen). The silence itself stays unknown time for the habits.
   */
  active(u, T) {
    const l = this.line(u); let i = bisect(l, T);
    if (i < 0) return { on: null, since: null, open: true, atLeast: true };
    const on = l[i][1];
    let bridged = false;
    if (on !== null) while (i >= 2 && l[i - 1][1] === null && l[i - 2][1] === on && l[i][0] - l[i - 1][0] < BRIDGE) { i -= 2; bridged = true; }
    return { on, since: l[i][0], open: i === 0, atLeast: i === 0 || bridged };
  }
  /** Is it not answering now, and for how long (seconds)? 0 when it answers. The first two minutes do not count: a restart. */
  silence(u, T) {
    if (T < this.now - 120) return 0;
    const ago = u.ents.map((e) => { const l = this.raw.get(e)?.at(-1); return l && !known(l[1]) ? this.now - l[0] : 0; });
    return Math.min(...ago) > 120 ? Math.max(...ago) : 0;
  }
  /** Within [a, b): seconds it can be told of, and seconds it was on. */
  overlap(u, a, b) {
    const l = this.line(u); let knownFor = 0, onFor = 0;
    if (b <= a) return { known: 0, on: 0 };
    for (let i = Math.max(0, bisect(l, a)); i < l.length && l[i][0] < b; i++) {
      const from = Math.max(a, l[i][0], this.start), to = Math.min(b, i + 1 < l.length ? l[i + 1][0] : this.now);
      if (to <= from || l[i][1] === null) continue;
      knownFor += to - from; if (l[i][1]) onFor += to - from;
    }
    return { known: knownFor, on: onFor };
  }
  /** How long ago a person was last seen in a room at T: 0 while seen, null when the room has no eyes or they cannot be told. */
  sinceSeen(area, T) {
    const es = this.motion.get(area);
    if (!es) return null;
    let best = null;
    for (const e of es) {
      const l = this.series(e), i = bisect(l, T);
      if (i < 0 || l[i][1] === null) continue; // this one cannot be told
      if (l[i][1] === "on") return 0;
      let v = null;
      for (let j = i - 1; j >= 0; j--) if (l[j][1] === "on") { v = T - l[j + 1][0]; break; }
      if (v === null) v = T - Math.max(l[0][0], this.start); // not seen for as long as is known
      best = best === null ? v : Math.min(best, v);
    }
    return best;
  }
  /** Time moves on: a thing that has been silent for longer than the grace is no longer taken as it was. */
  tick(now) {
    const was = this.now;
    this.now = now;
    for (const [e, rows] of this.raw) {
      const last = rows[rows.length - 1];
      if (last && (!known(last[1]) || last[0] > was)) { this._clean.delete(e); const u = this.unitOf.get(e); if (u) this._line.delete(u.key); } // (a stamp ahead of the clock moves with it)
    }
  }
  /** How far along a thing is at T, 0 to 1: a robot's own percent, the way from where the heating began to its target. null: it does not say. */
  progress(u, T) {
    if (u.kind === "vacuum") {
      const s = u.progress && T >= this.now - 120 ? this.states[u.progress]?.state : null, p = known(s) ? +s / 100 : NaN;
      return p > 0 && p <= 1 ? p : null;
    }
    if (u.kind !== "climate") return null;
    const rows = this.climate[u.key] || [], r = this.climateAt(u, T);
    let i = bisect(rows, T);
    if (!r || i < 0 || rows[i][1].action !== r.action) return null;
    while (i > 0 && rows[i - 1][1].action === r.action) i--;
    const from = rows[i][1].current;
    if (![from, r.current, r.target].every((x) => known(x) && Number.isFinite(+x)) || from === r.target) return null;
    const p = (r.current - from) / (r.target - from);
    return p >= 0 && p < 1 ? p : null;
  }
  /** The thermostat's reading at T: { action, current, target } or null. */
  climateAt(u, T) {
    const rows = this.climate[u.key];
    if (rows?.length) { const i = bisect(rows, T); if (i >= 0 && T - rows[i][0] < 6 * 3600) return rows[i][1]; }
    const s = this.states[u.key];
    if (s && T >= this.now - 120) return { action: s.attributes?.hvac_action, current: s.attributes?.current_temperature, target: s.attributes?.temperature };
    return null;
  }
}
