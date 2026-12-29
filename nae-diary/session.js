(function () {
  const login = () =>
    location.replace("/login?next=" + encodeURIComponent(location.pathname + location.search));
  const request = window.fetch.bind(window);
  window.fetch = async function (input, options) {
    const response = await request(input, options);
    if (response.status === 401 && response.url.startsWith(location.origin + "/api/")) login();
    return response;
  };
  async function verify() {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (res.ok && (await res.json()).ok) document.documentElement.style.visibility = "";
      else login();
    } catch {
      if (document.documentElement.style.visibility === "hidden") login();
    }
  }
  window.addEventListener("pagehide", () => {
    document.documentElement.style.visibility = "hidden";
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) verify();
  });
  window.addEventListener("storage", (e) => {
    if (e.key === "diaryLogout") login();
  });
  setInterval(() => {
    if (!document.hidden) verify();
  }, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) verify();
  });
  window.diaryLogout = async () => {
    if (!confirm("내 다이어리에서 로그아웃할까요?")) return;
    try {
      const response = await request("/api/auth/logout", { method: "POST" });
      if (!response.ok || !(await response.json()).ok) throw Error();
    } catch {
      alert("로그아웃하지 못했습니다. 연결 상태를 확인해 주세요.");
      return;
    }
    try {
      sessionStorage.removeItem("dailyFocus");
      localStorage.setItem("diaryLogout", Date.now().toString());
    } catch {}
    location.replace("/login");
  };
})();
