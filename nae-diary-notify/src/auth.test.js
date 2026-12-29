import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { DiaryAuth, checkLogin } from "./auth.js";

test("Only the owner can enroll once, use sessions and revoke them", async () => {
  const db = new DatabaseSync(":memory:");
  const state = {
    storage: {
      sql: {
        exec(query, ...args) {
          const rows = db.prepare(query).all(...args);
          return { toArray: () => rows };
        },
      },
    },
  };
  const code = randomBytes(32).toString("hex");
  const env = { SETUP_DIGEST: createHash("sha256").update(code).digest("hex") };
  const worker = new DiaryAuth(state, env);
  env.DIARY_AUTH = {
    idFromName: () => 1,
    get: () => ({ fetch: (url, opts) => worker.fetch(new Request(url, { ...opts, duplex: "half" })) }),
  };
  const owner = { username: "tester", password: randomBytes(28).toString("hex"), code };
  let cookie = "";
  const call = (path, payload) =>
    checkLogin(
      new Request("https://example.com/" + path, {
        method: payload ? "POST" : "GET",
        headers: { "X-Diary-Client": "pages", "Content-Type": "application/json", Cookie: cookie },
        body: payload ? JSON.stringify(payload) : undefined,
      }),
      env,
    );
  for (const path of [
    "todos",
    "events",
    "settings",
    "memos",
    "mail",
    "cards",
    "travel",
    "schedules",
    "preview",
    "telegram/outbox",
  ]) {
    assert.equal((await call(path)).status, 401);
  }
  assert.equal((await call("auth/setup", { ...owner, code: "wrong" })).status, 403);
  const setup = await call("auth/setup", owner);
  assert.equal(setup.status, 200);
  assert.match(setup.headers.get("set-cookie"), /Secure; HttpOnly; SameSite=Lax/);
  cookie = setup.headers.get("set-cookie").split(";")[0];
  assert.equal((await call("auth/setup", owner)).status, 403);
  assert.equal(await call("todos"), null);
  assert.equal((await call("auth/logout", {})).status, 200);
  assert.equal((await call("todos")).status, 401);
  const login = await call("auth/login", owner);
  assert.equal(login.status, 200);
  cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await call("auth/session")).status, 200);
  db.exec("UPDATE sessions SET expires=0");
  assert.equal((await call("auth/session")).status, 401);
  for (let i = 0; i < 7; i++)
    assert.equal(
      (await call("auth/login", { ...owner, password: owner.password + "X" })).status,
      i < 6 ? 401 : 429,
    );
  db.close();
});
