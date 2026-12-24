// The house, as a dashboard holds it: every state, the registries, and the settings, kept up to date over the line.
// Read only: the two things a card can ask a house to do (call a service, write) are refused here.
const READS = new Set(["history/history_during_period", "logbook/get_events", "media_source/browse_media", "best_nest/captions"]);
const BATCH = 250, SETTLE = 1000;

/** The entity registry as Home Assistant hands it to dashboards (short names), as dashboards hold it. */
export function entitiesOf(r) {
  const out = {}, cats = r?.entity_categories || {};
  for (const e of r?.entities || []) out[e.ei] = { entity_id: e.ei, device_id: e.di, area_id: e.ai, labels: e.lb || [], translation_key: e.tk, platform: e.pl, entity_category: e.ec !== undefined ? cats[e.ec] : undefined, name: e.en, hidden: e.hb, has_entity_name: e.hn, display_precision: e.dp, icon: e.ic };
  return out;
}
const byKey = (list, key) => Object.fromEntries((list || []).map((x) => [x[key], x]));

export class House {
  /** changed(): something of the house is new (called at most every quarter of a second). */
  constructor(link, changed = () => {}) { this.link = link; this.changed = changed; this.states = {}; this.entities = {}; this.devices = {}; this.areas = {}; this.config = {}; this._late = new Map(); }
  async read() {
    const l = this.link;
    // Listen first, then read: what changes while the states are on their way is not lost.
    await l.hear("state_changed", (e) => this._state(e.data));
    for (const [type, what] of [["entity_registry_updated", "entities"], ["device_registry_updated", "devices"], ["area_registry_updated", "areas"], ["core_config_updated", "config"], ["homeassistant_started", "config"]]) await l.hear(type, () => this._again(what));
    const [states] = await Promise.all([l.ask({ type: "get_states" }), this._load("entities"), this._load("devices"), this._load("areas"), this._load("config")]);
    const now = {};
    for (const s of states) now[s.entity_id] = s;
    for (const [id, s] of this._late) { if (s) now[id] = s; else delete now[id]; } // (newer than what was read)
    this._late.clear(); this.states = now; this._read = true;
    this._started();
  }
  async _load(what) {
    const l = this.link;
    if (what === "entities") this.entities = entitiesOf(await l.ask({ type: "config/entity_registry/list_for_display" }));
    else if (what === "devices") this.devices = byKey(await l.ask({ type: "config/device_registry/list" }), "id");
    else if (what === "areas") this.areas = byKey(await l.ask({ type: "config/area_registry/list" }), "area_id");
    else this.config = await l.ask({ type: "get_config" });
  }
  /** A registry changes in bursts: read once it has been still for a second. */
  _again(what) {
    clearTimeout(this._t?.[what]);
    (this._t ||= {})[what] = setTimeout(() => { this._load(what).then(() => { if (what === "config") this._started(); this.changed(); }, () => { /* the line is going: all is read anew when it is back */ }); }, SETTLE);
  }
  /** A Home Assistant that is still starting says so in its settings: looked at again until it has finished. */
  _started() {
    clearTimeout(this._poll);
    if (this.link.open && this.config?.state && this.config.state !== "RUNNING") { this._poll = setTimeout(() => this._again("config"), 5000); this._poll.unref?.(); }
  }
  _state({ entity_id: id, new_state: s }) {
    if (!this._read) { this._late.set(id, s); return; }
    (this._next ||= new Map()).set(id, s);
    if (!this._flush) this._flush = setTimeout(() => {
      this._flush = null;
      const now = { ...this.states }; // (a new object each time: that is how the card sees that something changed)
      for (const [e, st] of this._next) { if (st) now[e] = st; else delete now[e]; }
      this._next = null; this.states = now; this.changed();
    }, BATCH);
  }
  stop() { clearTimeout(this._flush); clearTimeout(this._poll); for (const t of Object.values(this._t || {})) clearTimeout(t); }
  /** What a card is given. connected: false once the line is gone (the states are then those last heard). */
  hass(connected = true) {
    const link = this.link, lang = this.config?.language || "en";
    return {
      states: this.states, entities: this.entities, devices: this.devices, areas: this.areas, config: this.config, connected,
      locale: (this._locale = this._locale?.language === lang ? this._locale : { language: lang, time_format: "language" }),
      themes: (this._themes ||= { darkMode: false }),
      callWS: (m) => (m?.type === "auth/sign_path" ? Promise.resolve({ path: "" }) /* (no picture is shown here) */ : READS.has(m?.type) ? link.ask(m, 60000) : Promise.reject(new Error(`Simple Status only reads here (${m?.type})`))),
      callService: (d, s) => Promise.reject(new Error(`Simple Status only reads here (${d}.${s})`)),
    };
  }
}
