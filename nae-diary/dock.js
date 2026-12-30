(function () {
  var MAIL_API = "/api";
  var MAIL_HEADERS = {
    "Content-Type": "application/json",
  };
  var MAIL_BADGE_KEY = "mailDockHasNew";
  var MAIL_VISIT_KEY = "mailDockClearedAt";
  var MAIL_NOTIFIED_KEY = "mailDockNotifiedAt";
  var MAIL_CHECK_MS = 10 * 60 * 1000;

  var style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "/space.css?v=space1";
  document.head.appendChild(style);
  var symbols = {
  "/": "M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z",
  "/schools": "M2 9l10-5 10 5-10 5z M6 11v6q6 5 12 0v-6 M22 9v7",
  "/calendar": "M3 6h18v15H3z M3 11h18M8 3v5m8-5v5M8 16h.2m4 0h.2",
  "/todos": "M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h10M8 11l4 4 9-11",
  "/memos": "M14 21H5q-2 0-2-2V5q0-2 2-2h14q2 0 2 2v9l-7 7v-5q0-2 2-2h5M8 8h8M8 12h4",
  "/schedule": "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2",
  "/travel": "M21 3Q19 1 14 7L4 6 2 8l9 4-5 6-3-1-1 1 5 4 1-1-1-2 6-5 4 8 2-2-1-10Q23 5 21 3Z",
  "/cards": "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM2 10h20M6 15h4",
  "/mail": "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 7l9 6 9-6",
  "/settings": "M4 7h6m4 0h6M4 17h10m4 0h2M14 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0"
};
  var home = {
    href: "/",
    label: "홈",
  };
  var movable = [
    {
      href: "/schools",
      label: "학교 정보",
    },
    {
      href: "/calendar",
      label: "입학설명회 일정",
    },
    {
      href: "/todos",
      label: "할일 목록",
    },
    {
      href: "/memos",
      label: "메모",
    },
    {
      href: "/schedule",
      label: "스케쥴관리",
    },
    {
      href: "/travel",
      label: "여행계획",
    },
    {
      href: "/cards",
      label: "법카사용",
    },
    {
      href: "/mail",
      label: "메일",
    },
    {
      href: "/settings",
      label: "설정",
    },
  ];

  function currentPath() {
    var path = location.pathname.replace(/\/$/, "").replace(/\.html$/, "");
    if (path === "/index") path = "/";
    return path || "/";
  }

  var HIDDEN_KEY = "dockHidden";

  function hiddenHrefs() {
    var saved = [];
    try {
      saved = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]");
    } catch (error) {
      saved = [];
    }
    if (!Array.isArray(saved)) saved = [];
    var set = {};
    saved.forEach(function (href) {
      if (href && href !== "/" && href !== "/settings") set[href] = true;
    });
    return set;
  }

  function isMenuHidden(href) {
    return Boolean(hiddenHrefs()[href]);
  }

  function orderedMovable() {
    var saved = [];
    try {
      saved = JSON.parse(localStorage.getItem("dockOrder") || "[]");
    } catch (error) {
      saved = [];
    }
    if (!Array.isArray(saved)) saved = [];
    var byHref = {};
    var savedSet = {};
    movable.forEach(function (item) { byHref[item.href] = item; });
    saved.forEach(function (href) { if (byHref[href]) savedSet[href] = true; });
    var ordered = [];
    saved.forEach(function (href) {
      if (byHref[href]) ordered.push(byHref[href]);
    });
    movable.forEach(function (item, index) {
      if (savedSet[item.href]) return;
      var insertAt = ordered.length;
      for (var i = index - 1; i >= 0; i -= 1) {
        var prevHref = movable[i].href;
        var prevIndex = -1;
        for (var j = 0; j < ordered.length; j += 1) {
          if (ordered[j].href === prevHref) prevIndex = j;
        }
        if (prevIndex >= 0) {
          insertAt = prevIndex + 1;
          break;
        }
      }
      ordered.splice(insertAt, 0, item);
    });
    return ordered;
  }

  function createItem(item, path, draggable) {
    var el = document.createElement("a");
    el.className = "mac-dock-item";
    el.href = item.href;
    el.setAttribute("aria-label", item.label);
    if (path === item.href) el.setAttribute("aria-current", "page");
    if (draggable) el.draggable = true;
    var icon = document.createElement("span");
    icon.className = "mac-dock-icon";
    el.title = item.label;
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="' + symbols[item.href] + '"/></svg>';
    icon.setAttribute("aria-hidden", "true");
    var tip = document.createElement("span");
    tip.className = "mac-tip";
    tip.textContent = item.label;
    el.append(icon, tip);
    if (item.href === "/mail") {
      var badge = document.createElement("span");
      badge.className = "mac-dock-badge";
      badge.hidden = true;
      badge.setAttribute("aria-hidden", "true");
      el.appendChild(badge);
    }
    return el;
  }

  function mailDockItem() {
    return document.querySelector('#mac-dock .mac-dock-item[href="/mail"]');
  }

  function paintMailBadge(on) {
    var el = mailDockItem();
    if (!el) return;
    var badge = el.querySelector(".mac-dock-badge");
    if (!badge) return;
    badge.hidden = !on;
    if (on) {
      el.setAttribute("data-mail-badge", "1");
      el.setAttribute("aria-label", "메일 (새 메일)");
    } else {
      el.removeAttribute("data-mail-badge");
      el.setAttribute("aria-label", "메일");
    }
  }

  function readBadgeFlag() {
    try {
      return localStorage.getItem(MAIL_BADGE_KEY) === "1";
    } catch (error) {
      return false;
    }
  }

  function markMailBadge() {
    try { localStorage.setItem(MAIL_BADGE_KEY, "1"); } catch (error) {}
    if (currentPath() !== "/mail") paintMailBadge(true);
  }

  function clearMailBadge() {
    var now = new Date().toISOString();
    try {
      localStorage.setItem(MAIL_BADGE_KEY, "0");
      localStorage.setItem(MAIL_VISIT_KEY, now);
      localStorage.setItem(MAIL_NOTIFIED_KEY, now);
    } catch (error) {}
    paintMailBadge(false);
  }

  function ensureVisitBaseline(messages) {
    try {
      if (localStorage.getItem(MAIL_VISIT_KEY)) return;
      var latest = "";
      (messages || []).forEach(function (item) {
        if (item.createdAt && item.createdAt > latest) latest = item.createdAt;
      });
      var baseline = latest || new Date().toISOString();
      localStorage.setItem(MAIL_VISIT_KEY, baseline);
      if (!localStorage.getItem(MAIL_NOTIFIED_KEY)) {
        localStorage.setItem(MAIL_NOTIFIED_KEY, baseline);
      }
    } catch (error) {}
  }

  function hasNewSinceVisit(messages) {
    var clearedAt = "";
    try { clearedAt = localStorage.getItem(MAIL_VISIT_KEY) || ""; } catch (error) {}
    if (!clearedAt) return false;
    return (messages || []).some(function (item) {
      return item.createdAt && item.createdAt > clearedAt;
    });
  }

  function messagesSince(messages, since) {
    return (messages || []).filter(function (item) {
      return item.createdAt && (!since || item.createdAt > since);
    });
  }

  function registerMailServiceWorker() {
    if (!("serviceWorker" in navigator)) return Promise.resolve(null);
    return navigator.serviceWorker.register("/sw.js").catch(function () {
      return null;
    });
  }

  async function ensureMailNotifyPermission() {
    if (!("Notification" in window)) return false;
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") return false;
    try {
      var result = await Notification.requestPermission();
      return result === "granted";
    } catch (error) {
      return false;
    }
  }

  async function notifyNewMail(messages, opts) {
    opts = opts || {};
    if (currentPath() === "/mail") return;
    if (!("Notification" in window)) return;
    if (!(await ensureMailNotifyPermission())) return;

    var notifiedAt = "";
    var clearedAt = "";
    try {
      notifiedAt = localStorage.getItem(MAIL_NOTIFIED_KEY) || "";
      clearedAt = localStorage.getItem(MAIL_VISIT_KEY) || "";
    } catch (error) {}
    var since = notifiedAt && clearedAt
      ? (notifiedAt > clearedAt ? notifiedAt : clearedAt)
      : (notifiedAt || clearedAt);

    var fresh = messagesSince(messages, since);
    var count = Number(opts.count) || fresh.length;
    if (!count) return;

    var title = count === 1 && fresh[0]
      ? (fresh[0].subject || "새 메일")
      : "새 메일 " + count + "통";
    var body = count === 1 && fresh[0]
      ? (fresh[0].fromAddr || "받은편지함에 새 메일이 있습니다.")
      : (fresh.slice(0, 3).map(function (item) {
          return item.subject || "(제목 없음)";
        }).join(" · ") || "받은편지함에 새 메일이 있습니다.");

    var latest = since || "";
    fresh.forEach(function (item) {
      if (item.createdAt && item.createdAt > latest) latest = item.createdAt;
    });
    if (!latest) latest = new Date().toISOString();
    try { localStorage.setItem(MAIL_NOTIFIED_KEY, latest); } catch (error) {}

    var options = {
      body: body,
      icon: "/favicon.ico?v=planet1",
      badge: "/favicon.ico?v=planet1",
      tag: "nae-diary-mail",
      renotify: true,
      data: { url: "/mail" },
    };

    try {
      if ("serviceWorker" in navigator) {
        var reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, options);
        return;
      }
    } catch (error) {}
    try {
      new Notification(title, options);
    } catch (error) {}
  }

  async function loadInboxMessages() {
    var listRes = await fetch(MAIL_API + "/mail?folder=inbox", { headers: MAIL_HEADERS });
    if (!listRes.ok) return [];
    var listData = await listRes.json();
    return listData.messages || [];
  }

  async function syncAndCheckMailBadge() {
    if (currentPath() === "/mail") {
      clearMailBadge();
      return;
    }
    var imported = 0;
    try {
      var syncRes = await fetch(MAIL_API + "/mail/sync", {
        method: "POST",
        headers: MAIL_HEADERS,
        body: "{}",
      });
      var syncData = await syncRes.json().catch(function () { return {}; });
      if (syncRes.ok) imported = Number(syncData.imported) || 0;
    } catch (error) {}

    try {
      var messages = await loadInboxMessages();
      ensureVisitBaseline(messages);
      if (imported > 0 || hasNewSinceVisit(messages)) {
        markMailBadge();
        await notifyNewMail(messages, { count: imported || undefined });
      } else if (readBadgeFlag()) {
        paintMailBadge(true);
      } else {
        paintMailBadge(false);
      }
    } catch (error) {
      if (imported > 0) {
        markMailBadge();
        await notifyNewMail([], { count: imported });
      }
    }
  }

  function refreshMailBadgeFromStorage() {
    if (currentPath() === "/mail") {
      clearMailBadge();
      return;
    }
    paintMailBadge(readBadgeFlag());
  }

  function saveOrder(nav) {
    var visible = [];
    nav.querySelectorAll(".mac-dock-item[draggable='true']").forEach(function (el) {
      visible.push(el.getAttribute("href"));
    });
    var prev = [];
    try {
      prev = JSON.parse(localStorage.getItem("dockOrder") || "[]");
    } catch (error) {
      prev = [];
    }
    if (!Array.isArray(prev)) prev = [];
    var known = {};
    movable.forEach(function (item) { known[item.href] = true; });
    var seen = {};
    var base = [];
    prev.forEach(function (href) {
      if (known[href] && !seen[href]) {
        base.push(href);
        seen[href] = true;
      }
    });
    movable.forEach(function (item) {
      if (!seen[item.href]) base.push(item.href);
    });
    var hidden = hiddenHrefs();
    var index = 0;
    var merged = base.map(function (href) {
      if (hidden[href]) return href;
      var next = visible[index];
      index += 1;
      return next || href;
    });
    localStorage.setItem("dockOrder", JSON.stringify(merged));
  }

  function enableDrag(nav) {
    var dragging = null;
    nav.querySelectorAll(".mac-dock-item[draggable='true']").forEach(function (el) {
      el.addEventListener("dragstart", function (event) {
        dragging = el;
        el.classList.add("is-dragging");
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", el.getAttribute("href"));
      });
      el.addEventListener("dragover", function (event) {
        if (!dragging || dragging === el) return;
        event.preventDefault();
        var rect = el.getBoundingClientRect();
        var dockBox = nav.getBoundingClientRect();
        var horizontal = dockBox.width > dockBox.height;
        var after = horizontal
          ? event.clientX > rect.left + rect.width / 2
          : event.clientY > rect.top + rect.height / 2;
        nav.insertBefore(dragging, after ? el.nextSibling : el);
      });
      el.addEventListener("dragend", function () {
        el.classList.remove("is-dragging");
        dragging = null;
        saveOrder(nav);
      });
    });
  }

  var moonIcon = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M14.6 3.1a7.6 7.6 0 1 0 6.4 11.7A6.7 6.7 0 0 1 14.6 3.1z"/></svg>';
  var sunIcon = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="currentColor"/><path stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M12 3.1v2.1M12 18.8V21M3.1 12h2.1M18.8 12H21M6 6l1.5 1.5M16.5 16.5 18 18M18 6l-1.5 1.5M7.5 16.5 6 18"/></svg>';

  function themeIsDark() {
    return document.documentElement.classList.contains("theme-dark");
  }

  function paintThemeButton(button) {
    var on = themeIsDark();
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.setAttribute("aria-label", on ? "라이트 테마" : "다크 테마");
    button.querySelector(".mac-dock-icon").innerHTML = on ? sunIcon : moonIcon;
    button.querySelector(".mac-tip").textContent = on ? "라이트 테마" : "다크 테마";
  }

  function setTheme(on) {
    try { localStorage.setItem("theme", on ? "dark" : "light"); } catch (error) {}
    document.documentElement.classList.toggle("theme-dark", on);
    var button = document.getElementById("theme-toggle");
    if (button) paintThemeButton(button);
  }

  function createThemeToggle() {
    var button = document.createElement("button");
    button.type = "button";
    button.id = "theme-toggle";
    button.title = "테마 전환";
    button.className = "mac-dock-theme";
    var icon = document.createElement("span");
    icon.className = "mac-dock-icon";
    var tip = document.createElement("span");
    tip.className = "mac-tip";
    button.append(icon, tip);
    paintThemeButton(button);
    button.addEventListener("click", function () { setTheme(!themeIsDark()); });
    return button;
  }

  function mount() {
    if (document.getElementById("mac-dock")) return;
    var nav = document.createElement("nav");
    nav.id = "mac-dock";
    nav.className = "mac-dock";
    nav.setAttribute("aria-label", "메뉴");
    var path = currentPath();
    nav.appendChild(createItem(home, path, false));
    var rule = document.createElement("span");
    rule.className = "mac-dock-rule";
    nav.appendChild(rule);
    orderedMovable().forEach(function (item) {
      if (isMenuHidden(item.href)) return;
      nav.appendChild(createItem(item, path, true));
    });
    enableDrag(nav);
    var logout=document.createElement("button");
    logout.className="mac-dock-item diary-logout";
    logout.type="button";
    logout.setAttribute("aria-label","로그아웃");
    logout.title="로그아웃";
    logout.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H4v16h6M10 12h12m-5-5 5 5-5 5"/></svg>';
    logout.addEventListener("click",window.diaryLogout);
    nav.appendChild(logout);
    nav.appendChild(createThemeToggle());
    var bar = document.createElement("div");
    bar.className = "mac-dock-bar";
    function chevron(direction) {
      var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", direction === "prev" ? "M14.25 6.25 8.5 12l5.75 5.75" : "M9.75 6.25 15.5 12l-5.75 5.75");
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "currentColor");
      path.setAttribute("stroke-width", "1.75");
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      svg.appendChild(path);
      return svg;
    }
    var prev = document.createElement("button");
    prev.type = "button";
    prev.className = "mac-dock-arrow is-prev";
    prev.setAttribute("aria-label", "이전 메뉴");
    prev.appendChild(chevron("prev"));
    var next = document.createElement("button");
    next.type = "button";
    next.className = "mac-dock-arrow is-next";
    next.setAttribute("aria-label", "다음 메뉴");
    next.appendChild(chevron("next"));
    function paintArrows() {
      var max = Math.max(0, nav.scrollWidth - nav.clientWidth);
      var overflow = max > 4;
      prev.hidden = !overflow;
      next.hidden = !overflow;
      prev.classList.toggle("is-off", nav.scrollLeft <= 2);
      next.classList.toggle("is-off", nav.scrollLeft >= max - 2);
    }
    function centerCurrent() {
      var current = nav.querySelector("[aria-current=page]");
      var mobile = window.matchMedia("(max-width:760px)").matches;
      if (!mobile || !current || path === "/") {
        nav.style.paddingLeft = "";
        nav.style.paddingRight = "";
        return;
      }
      var pad = Math.max(0, Math.round((nav.clientWidth - current.offsetWidth) / 2));
      nav.style.paddingLeft = pad + "px";
      nav.style.paddingRight = pad + "px";
      var navRect = nav.getBoundingClientRect();
      var itemRect = current.getBoundingClientRect();
      var delta = (itemRect.left + itemRect.width / 2) - (navRect.left + navRect.width / 2);
      if (Math.abs(delta) > 1) nav.scrollLeft += delta;
    }
    prev.addEventListener("click", function () {
      nav.scrollBy({ left: -Math.max(140, Math.round(nav.clientWidth * 0.72)), behavior: "smooth" });
    });
    next.addEventListener("click", function () {
      nav.scrollBy({ left: Math.max(140, Math.round(nav.clientWidth * 0.72)), behavior: "smooth" });
    });
    function layoutDock() {
      paintArrows();
      centerCurrent();
      paintArrows();
    }
    nav.addEventListener("scroll", paintArrows, { passive: true });
    window.addEventListener("resize", layoutDock);
    bar.append(prev, nav, next);
    document.body.appendChild(bar);
    requestAnimationFrame(layoutDock);
    style.addEventListener('load', layoutDock, { once: true });
    if (path === "/mail") clearMailBadge();
    else refreshMailBadgeFromStorage();
  }

  function rebuild() {
    var bar = document.querySelector(".mac-dock-bar");
    if (bar) bar.remove();
    mount();
  }

  window.NAE_DOCK_MENUS = movable.map(function (item) {
    return { href: item.href, label: item.label };
  });

  mount();
  new MutationObserver(function () {
    mount();
  }).observe(document.body, { childList: true });
  window.addEventListener("dock-visibility", rebuild);
  new MutationObserver(function () {
    var button = document.getElementById("theme-toggle");
    if (button) paintThemeButton(button);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

  window.addEventListener("mail-badge-new", markMailBadge);
  window.addEventListener("mail-badge-clear", clearMailBadge);
  window.addEventListener("storage", function (event) {
    if (event.key === MAIL_BADGE_KEY) refreshMailBadgeFromStorage();
    if (event.key === HIDDEN_KEY) rebuild();
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) refreshMailBadgeFromStorage();
  });

  setTimeout(function () {
    registerMailServiceWorker()
      .then(function () { return ensureMailNotifyPermission(); })
      .then(function () { return syncAndCheckMailBadge(); })
      .catch(function () {});
  }, 2500);
  setInterval(function () {
    syncAndCheckMailBadge().catch(function () {});
  }, MAIL_CHECK_MS);
})();
