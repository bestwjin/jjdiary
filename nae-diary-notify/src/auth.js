import { Buffer } from "node:buffer";
import { randomBytes, createHash, timingSafeEqual, scryptSync } from "node:crypto";

const cookieName = "__Host-diary";
const ttl = 7 * 24 * 3600;
const digest = (value) => createHash("sha256").update(value).digest("hex");
const random = () => randomBytes(32).toString("hex");
function derive(password, salt) {
  return scryptSync(password, salt, 32, { N: 16384, r: 8, p: 5, maxmem: 32 * 1024 * 1024 });
}
function reply(status, extra = {}, cookie) {
  const headers = { "Cache-Control": "private, no-store" };
  if (cookie !== undefined)
    headers["Set-Cookie"] =
      cookieName +
      "=" +
      cookie +
      "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
      (cookie ? ttl : 0);
  return Response.json({ ok: status === 200, ...extra }, { status, headers });
}

// All requests for this single-owner diary go through one Durable Object.
// Synchronous SQLite transactions ensure two setup requests can't create two owners.
export class DiaryAuth {
  constructor(state, env) {
    this.env = env;
    this.sql = state.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS owner (id INTEGER PRIMARY KEY CHECK(id=1), username TEXT, salt TEXT, verifier TEXT)",
    );
    this.sql.exec("CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, expires INTEGER NOT NULL)");
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS attempts (id TEXT PRIMARY KEY, until INTEGER, tries INTEGER)",
    );
  }
  first(query, ...args) {
    return this.sql.exec(query, ...args).toArray()[0];
  }
  async fetch(req) {
    const path = new URL(req.url).pathname;
    const token = req.headers.get("Cookie")?.match(/(?:^|;\s*)__Host-diary=([a-f0-9]{64})(?:;|$)/)?.[1];
    const sid = token ? digest(token) : "";
    if (path === "/auth/session" && req.method === "GET") {
      const active =
        sid && this.first("SELECT 1 FROM sessions WHERE id=? AND expires>?", sid, Date.now());
      return reply(active ? 200 : 401);
    }
    if (req.method !== "POST") return reply(405);
    if (path === "/auth/logout") {
      if (sid) this.sql.exec("DELETE FROM sessions WHERE id=?", sid);
      return reply(200, {}, "");
    }
    const setup = path === "/auth/setup";
    if (!setup && path !== "/auth/login") return reply(404);
    if (!req.headers.get("Content-Type")?.startsWith("application/json")) return reply(415);
    let body;
    try {
      const text = await req.text();
      if (text.length > 4096) return reply(413);
      body = JSON.parse(text);
    } catch {
      return reply(400);
    }
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = body?.password;
    if (
      !/^[\p{L}\p{N}._@-]{3,64}$/u.test(username) ||
      typeof password !== "string" ||
      password.length < 12 ||
      password.length > 128
    )
      return reply(400);
    const time = Date.now();
    const owner = this.first("SELECT * FROM owner WHERE id=1");
    if (setup) {
      if (
        owner ||
        !this.env.SETUP_DIGEST ||
        !/^([a-f0-9]{64})$/.test(body.code) ||
        digest(body.code) !== this.env.SETUP_DIGEST
      )
        return reply(403);
      const salt = random();
      this.sql.exec(
        "INSERT INTO owner VALUES (1,?,?,?)",
        username,
        salt,
        derive(password, salt).toString("hex"),
      );
    } else {
      if (!owner) return reply(401);
      this.sql.exec("DELETE FROM attempts WHERE until<=?", time);
      const source = digest(req.headers.get("X-Login-Client") || "unknown");
      for (const id of [source, "global"]) {
        const attempts = this.first("SELECT tries FROM attempts WHERE id=?", id);
        if (attempts?.tries >= (id === "global" ? 30 : 6)) return reply(429);
      }
      const verified = timingSafeEqual(derive(password, owner.salt), Buffer.from(owner.verifier, "hex"));
      if (!verified || username !== owner.username) {
        for (const id of [source, "global"])
          this.sql.exec(
            "INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(id) DO UPDATE SET tries=tries+1",
            id,
            time + 5 * 60 * 1000,
          );
        return reply(401);
      }
      this.sql.exec("DELETE FROM attempts WHERE id=? OR id='global'", source);
    }
    const session = random();
    this.sql.exec("DELETE FROM sessions WHERE expires<=? OR id=?", time, sid);
    this.sql.exec("INSERT INTO sessions VALUES(?,?)", digest(session), time + ttl * 1000);
    return reply(200, {}, session);
  }
}
export async function checkLogin(request, env) {
  const path = new URL(request.url).pathname;
  if (request.headers.get("X-Diary-Client") !== "pages" || request.headers.has("Origin"))
    return reply(401);
  const auth = env.DIARY_AUTH.get(env.DIARY_AUTH.idFromName("owner"));
  const headers = new Headers();
  headers.set("Cookie", request.headers.get("Cookie") || "");
  if (path.startsWith("/auth/")) {
    if (!["/auth/setup", "/auth/login", "/auth/logout", "/auth/session"].includes(path))
      return reply(404);
    headers.set("Content-Type", request.headers.get("Content-Type") || "");
    headers.set("X-Login-Client", request.headers.get("CF-Connecting-IP") || "unknown");
    if (Number(request.headers.get("Content-Length")) > 4096) return reply(413);
    return auth.fetch("https://auth" + path, { method: request.method, headers, body: request.body });
  }
  if (!headers.get("Cookie")) return reply(401);
  const result = await auth.fetch("https://auth/auth/session", { headers });
  if (!result.ok) return result;
  return null;
}
