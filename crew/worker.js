/**
 * Plow Weather: the crew's list. It runs in the owner's own free Cloudflare account, as a Worker with 1 Durable Object that holds the list.
 * Each phone sends what was changed on it and gets back what changed on the others. An open line (a WebSocket) tells every phone at once when there is something new.
 * It needs 2 secrets: CODE, the first crew code (8 letters), and OWNER, a long key that can change the crew code.
 */
import { DurableObject } from "cloudflare:workers";

const KINDS = ["places", "visits", "shared"], LETTERS = "BCDFGHJKMNPQRSTVWXYZ";   // no vowels, so a code never spells a word
const DAYS = 400;   // how far back the phones keep the visits. This list keeps all of them.
const ROWS = 500, LONG = 4000, SIZE = 2e6;   // the most rows in 1 go, letters in 1 row, and bytes in 1 request
const HEAD = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };   // the crew code keeps others out, not the page that asks
const isLine = request => request.headers.get("Upgrade")?.toLowerCase() === "websocket";
const same = (given, real) => { const [a, b] = [given, real].map(v => new TextEncoder().encode(typeof v === "string" ? v : "")); return b.length > 0 && a.length === b.length && crypto.subtle.timingSafeEqual(a, b); };
async function read(request) {   // stops when it gets too long: anyone can send something here, also without the code
  const letters = new TextDecoder(); let text = "", size = 0;
  for await (const part of request.body ?? []) { if ((size += part.length) > SIZE) return null; text += letters.decode(part, { stream: true }); }
  try { return JSON.parse(text + letters.decode()); } catch { return null; }
}

export default {
  async fetch(request, env) {
    if (request.method === "POST" || isLine(request)) return env.CREW.getByName("saber", { locationHint: "enam" }).fetch(request);   // enam: the east of North America
    return new Response(request.method === "OPTIONS" ? null : "Plow Weather: the crew list is running.\n", { headers: { ...HEAD, "Access-Control-Allow-Headers": "Content-Type" } });
  },
};

export class Crew extends DurableObject {
  constructor(state, env) {
    super(state, env);
    this.sql = state.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS list (kind TEXT, id TEXT, updated INTEGER, change INTEGER, gone INTEGER, at INTEGER, data TEXT, PRIMARY KEY (kind, id)) WITHOUT ROWID");
    this.sql.exec("CREATE INDEX IF NOT EXISTS list_change ON list (change)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS kept (name TEXT PRIMARY KEY, value TEXT) WITHOUT ROWID");
    this.sql.exec("INSERT OR IGNORE INTO kept VALUES ('list', ?)", crypto.randomUUID());   // if the list ever gets lost, the phones notice that this is another one and fill it again
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }
  rows(query, ...values) { return this.sql.exec(query, ...values).toArray(); }
  kept(name) { return this.rows("SELECT value FROM kept WHERE name = ?", name)[0]?.value; }
  get code() { return this.kept("code") ?? this.env.CODE; }
  get change() { return this.rows("SELECT max(change) AS n FROM list")[0].n ?? 0; }   // goes up by 1 each time something is saved

  async fetch(request) {
    if (isLine(request)) return this.open(request);
    const ask = await read(request), reply = !ask || typeof ask !== "object" ? { error: "request" } : ask.renew ? this.renew(ask.owner) : same(ask.code, this.code) ? this.work(ask) : { error: "code" };
    return Response.json(reply, { headers: HEAD });
  }

  /* ---------- The newest change of a row wins ---------- */
  work({ since, full, send }) {
    const before = this.change, ours = []; let change = before;
    for (const kind of KINDS) for (const row of (Array.isArray(send?.[kind]) ? send[kind] : []).slice(0, ROWS)) {
      const { id, updated, gone, ...rest } = row ?? {}, time = Math.trunc(Number(updated)) || 0, data = gone ? "{}" : JSON.stringify(rest);
      if (typeof id !== "string" || !/^[a-z0-9][\w-]{2,39}$/i.test(id) || data.length > LONG) continue;
      const here = this.rows("SELECT updated FROM list WHERE kind = ? AND id = ?", kind, id)[0];
      if (here && here.updated >= time) { ours.push([kind, id]); continue; }
      change = before + 1;
      this.sql.exec("INSERT OR REPLACE INTO list VALUES (?, ?, ?, ?, ?, ?, ?)", kind, id, time, change, gone ? 1 : 0, Number(rest.at) || 0, data);   // of a deleted row, only that it's gone
    }
    if (change > before) this.ring(change);
    const news = full ? this.rows("SELECT * FROM list WHERE gone = 0 AND (kind <> 'visits' OR at > ?)", Date.now() - DAYS * 864e5)
      : [...this.rows("SELECT * FROM list WHERE change > ?", Number(since) || 0), ...ours.flatMap(key => this.rows("SELECT * FROM list WHERE kind = ? AND id = ?", ...key))];
    const reply = { ok: true, list: this.kept("list"), change, places: [], visits: [], shared: [] };
    for (const r of news) reply[r.kind].push(r.gone ? { id: r.id, updated: r.updated, gone: true } : { ...JSON.parse(r.data), id: r.id, updated: r.updated });
    return reply;
  }

  /* ---------- The open lines: they ring with the number of the newest change ---------- */
  open(request) {
    const [kind, code] = (request.headers.get("Sec-WebSocket-Protocol") ?? "").split(",").map(p => p.trim());   // the only place where a browser can put the code, apart from the address
    if (kind !== "crew" || !same(code, this.code)) return new Response("code", { status: 403 });
    const [phone, line] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(line); line.send(String(this.change));
    return new Response(null, { status: 101, webSocket: phone, headers: { "Sec-WebSocket-Protocol": "crew" } });
  }
  ring(change) { for (const line of this.ctx.getWebSockets()) try { line.send(String(change)); } catch { /* that phone just left */ } }
  webSocketMessage() { /* phones only send "ping", and that's answered above */ }

  /* ---------- A new crew code shuts out everyone who has the old one ---------- */
  renew(owner) {
    if (!same(owner, this.env.OWNER)) return { error: "owner" };
    const code = Array.from(crypto.getRandomValues(new Uint32Array(8)), n => LETTERS[n % LETTERS.length]).join("");
    this.sql.exec("INSERT OR REPLACE INTO kept VALUES ('code', ?)", code);
    for (const line of this.ctx.getWebSockets()) try { line.close(4001, "code"); } catch { /* that phone just left */ }
    return { ok: true, code };
  }
}
