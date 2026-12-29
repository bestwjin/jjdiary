// Same-origin gateway for the diary. Never forward arbitrary URLs or client headers.
const service = "https://nae-diary-notify.jjinytm.workers.dev";
const publicFiles = new Set([
  "/login",
  "/login.html",
  "/login.css",
  "/login.js",
  "/landscape.js",
  "/favicon.svg",
  "/favicon.ico",
]);
function privateResponse(response) {
  const res = new Response(response.body, response);
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  return res;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const api = path.startsWith("/api/");
    if (publicFiles.has(path)) {
      const asset = privateResponse(await env.ASSETS.fetch(request));
      if (path.startsWith("/login"))
        asset.headers.set(
          "Content-Security-Policy",
          "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
        );
      return asset;
    }
    const cookie = request.headers
      .get("Cookie")
      ?.match(/(?:^|;\s*)(__Host-diary=[a-f0-9]{64})(?:;|$)/)?.[1];
    const redirect = () =>
      privateResponse(
        Response.redirect(url.origin + "/login?next=" + encodeURIComponent(path + url.search), 302),
      );
    if (!api && !cookie) return redirect();
    if (api && request.method !== "GET" && request.headers.get("Origin") !== url.origin)
      return new Response(null, { status: 403 });
    const headers = new Headers({ "X-Diary-Client": "pages" });
    if (cookie) headers.set("Cookie", cookie);
    if (api && request.headers.has("Content-Type"))
      headers.set("Content-Type", request.headers.get("Content-Type"));
    const route = api ? path.slice(4) + url.search : "/auth/session";
    const result = await fetch(service + route, {
      headers,
      method: api ? request.method : "GET",
      body: api ? request.body : null,
      redirect: "manual",
    });
    if (api) return privateResponse(result);
    if (result.status === 401) return redirect();
    if (!result.ok) return new Response("로그인 서버에 연결하지 못했습니다.", { status: 503 });
    return privateResponse(await env.ASSETS.fetch(request));
  },
};
