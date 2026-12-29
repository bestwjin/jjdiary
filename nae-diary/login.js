const byId = (id) => document.getElementById(id);
const form = byId("account"),
  secret = byId("password"),
  error = byId("message");
const code = new URLSearchParams(location.hash.slice(1)).get("setup");
const setup = code !== null;
if (location.hash) history.replaceState(null, "", location.pathname + location.search);
const destination = new URLSearchParams(location.search).get("next") || "/";
function nextPage() {
  try {
    const url = new URL(destination, location.origin);
    if (
      url.origin === location.origin &&
      !url.pathname.startsWith("/login") &&
      !url.pathname.startsWith("/api/")
    )
      return url.pathname + url.search;
  } catch {}
  return "/";
}
if (setup) {
  document.title = "첫 계정 설정 · 내 다이어리";
  document.querySelector("h1").textContent = "첫 계정 설정";
  byId("lead").textContent =
    "아이디는 3~64자의 한글·영문·숫자 또는 . _ @ - 조합으로, 비밀번호는 12자 이상으로 설정해 주세요.";
  byId("repeat").hidden = false;
  byId("confirm").required = true;
  byId("submit").textContent = "계정 만들고 시작하기";
  secret.autocomplete = "new-password";
  secret.placeholder = "12자 이상";
}
byId("show").onclick = () => {
  const visible = secret.type === "password";
  secret.type = visible ? "text" : "password";
  byId("show").textContent = visible ? "숨기기" : "보기";
  byId("show").setAttribute("aria-pressed", String(visible));
};
function message(text) {
  error.hidden = false;
  error.textContent = text;
}
form.onsubmit = async (event) => {
  event.preventDefault();
  if (setup && secret.value !== byId("confirm").value) return message("비밀번호가 서로 다릅니다.");
  const username = byId("username").value.trim();
  if (!/^[\p{L}\p{N}._@-]{3,64}$/u.test(username)) return message("아이디 형식을 확인해 주세요.");
  error.hidden = true;
  byId("submit").disabled = true;
  try {
    const res = await fetch(setup ? "/api/auth/setup" : "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password: secret.value, code }),
    });
    if (res.ok && (await res.json()).ok) {
      form.reset();
      location.replace(nextPage());
      return;
    }
    if (res.status === 429) message("로그인 시도가 많습니다. 5분 후 다시 시도해 주세요.");
    else if (res.status === 403 && setup)
      message(
        "이미 사용했거나 올바르지 않은 설정 링크입니다. 등록을 마쳤다면 새로고침 후 로그인해 주세요.",
      );
    else if (res.status === 401) message("아이디 또는 비밀번호를 확인해 주세요.");
    else message("요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
  } catch {
    message("서버에 연결할 수 없습니다. 네트워크 상태를 확인해 주세요.");
  } finally {
    byId("submit").disabled = false;
  }
};
const sky = byId("sky");
new ResizeObserver(() => paintSky(sky, false)).observe(sky);
