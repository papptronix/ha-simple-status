// The line to Home Assistant: its websocket, as a dashboard uses it. Questions get answers, events are heard, and a
// line that has gone silent is closed, so that it is opened anew.
const WAIT = 30000, PING = 30000, PONG = 10000;

export class Refused extends Error {} // Home Assistant does not take the token: asking again would only be refused again

export class Link {
  /** url: ws://…/api/websocket. Socket: the WebSocket to use (node's own). */
  constructor(url, token, { Socket = globalThis.WebSocket, wait = WAIT, ping = PING, pong = PONG } = {}) {
    this.url = url; this.token = token; this.Socket = Socket; this.wait = wait; this.ping = ping; this.pong = pong;
    this.id = 0; this.asked = new Map(); this.heard = new Map(); this.version = ""; this.open = false;
    this.closed = new Promise((ok) => { this._gone = ok; });
  }
  /** Open and sign in. Rejects when the line cannot be had; with Refused when the token is not taken. */
  connect() {
    return new Promise((ok, no) => {
      let s;
      try { s = this.s = new this.Socket(this.url); } catch (e) { this._end(); return no(e); }
      const fail = (e) => { no(e); this.close(); };
      const timer = setTimeout(() => fail(new Error("Home Assistant did not answer")), this.wait);
      s.onmessage = (ev) => {
        let m; try { m = JSON.parse(typeof ev.data === "string" ? ev.data : String(ev.data)); } catch (_) { return; }
        for (const x of Array.isArray(m) ? m : [m]) {
          if (x.type === "auth_required") s.send(JSON.stringify({ type: "auth", access_token: this.token }));
          else if (x.type === "auth_ok") { clearTimeout(timer); this.version = x.ha_version || ""; this.open = true; this._beat(); ok(); }
          else if (x.type === "auth_invalid") { clearTimeout(timer); fail(new Refused(x.message || "The token was not accepted")); }
          else this._take(x);
        }
      };
      s.onerror = () => { /* the close that follows says it */ };
      s.onclose = () => { clearTimeout(timer); this._end(); no(new Error("The connection closed")); };
    });
  }
  _take(m) {
    if (m.type === "event") { this.heard.get(m.id)?.(m.event); return; }
    const q = this.asked.get(m.id);
    if (!q) return;
    this.asked.delete(m.id); clearTimeout(q.timer);
    if (m.type === "pong" || m.success) q.ok(m.result); else q.no(Object.assign(new Error(m.error?.message || "Home Assistant said no"), { code: m.error?.code }));
  }
  /** A line that is open but silent (a cable pulled, a host that froze) is found out by asking, and closed. */
  _beat() {
    clearInterval(this._pinger);
    this._pinger = setInterval(() => { this.ask({ type: "ping" }, this.pong).catch(() => this.close()); }, this.ping);
    this._pinger.unref?.();
  }
  /** Ask, and get the answer. Rejects when Home Assistant says no, does not answer in time, or the line closes. */
  ask(msg, wait = this.wait) {
    return new Promise((ok, no) => {
      if (!this.open) return no(new Error("Not connected"));
      const id = ++this.id, timer = setTimeout(() => { this.asked.delete(id); no(new Error(`No answer to ${msg.type}`)); }, wait);
      this.asked.set(id, { ok, no, timer });
      try { this.s.send(JSON.stringify({ ...msg, id })); } catch (e) { this.asked.delete(id); clearTimeout(timer); no(e); }
    });
  }
  /** Hear every event of this kind, until the line closes. */
  async hear(type, fn) {
    const id = this.id + 1; // (the id the question will get: events may arrive before its answer is handled)
    this.heard.set(id, fn);
    try { await this.ask({ type: "subscribe_events", event_type: type }); } catch (e) { this.heard.delete(id); throw e; }
  }
  close() { try { this.s?.close(); } catch (_) { /* gone already */ } this._end(); }
  _end() {
    if (this._ended) return;
    this._ended = true; this.open = false;
    clearInterval(this._pinger);
    for (const q of this.asked.values()) { clearTimeout(q.timer); q.no(new Error("The connection closed")); }
    this.asked.clear(); this.heard.clear();
    this._gone();
  }
}
