(function () {
  var API = "https://nae-diary-notify.jjinytm.workers.dev";
  var headers = {
    "Content-Type": "application/json",
    "X-Diary-Sync": "575dc6f9f6eafc1d4246ca0c4991655e",
  };
  var FILTER_KEY = "memoFilter";
  var memos = [];
  var filter = "all";
  var selectedId = null;
  var pinned = false;
  var creating = false;
  var saveTimer = null;
  var saveChain = Promise.resolve();

  var page = document.getElementById("memo-page");
  var foldersEl = document.getElementById("memo-folders");
  var folderList = document.getElementById("memo-folder-list");
  var listEl = document.getElementById("memo-list");
  var listTitle = document.getElementById("memo-list-title");
  var countEl = document.getElementById("memo-count");
  var searchInput = document.getElementById("memo-search");
  var emptyEl = document.getElementById("memo-empty");
  var errorEl = document.getElementById("memo-error");
  var newButton = document.getElementById("memo-new");
  var backButton = document.getElementById("memo-back");
  var editorEmpty = document.getElementById("memo-editor-empty");
  var editor = document.getElementById("memo-editor");
  var titleInput = document.getElementById("memo-title");
  var folderInput = document.getElementById("memo-folder");
  var bodyInput = document.getElementById("memo-body");
  var pinButton = document.getElementById("memo-pin");
  var deleteButton = document.getElementById("memo-delete");
  var statusEl = document.getElementById("memo-status");

  try {
    var savedFilter = sessionStorage.getItem(FILTER_KEY);
    if (savedFilter) filter = savedFilter;
  } catch (error) {}

  function showError(message) {
    errorEl.hidden = !message;
    errorEl.textContent = message || "";
  }

  function setStatus(message) {
    statusEl.textContent = message || "";
  }

  function formatWhen(value) {
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    var parts = new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    function part(type) {
      var found = parts.find(function (item) { return item.type === type; });
      return found ? found.value : "";
    }
    return part("year") + "." + part("month") + "." + part("day") + " " + part("hour") + ":" + part("minute");
  }

  function findMemo(id) {
    return memos.find(function (memo) { return memo.id === id; }) || null;
  }

  function displayTitle(memo) {
    var title = (memo.title || "").trim();
    return title || "제목 없음";
  }

  function previewText(memo) {
    return String(memo.body || "").replace(/\s+/g, " ").trim();
  }

  function folderName(memo) {
    return String(memo.folder || "").trim();
  }

  function rememberFilter() {
    try { sessionStorage.setItem(FILTER_KEY, filter); } catch (error) {}
  }

  function readEditor() {
    return {
      title: titleInput.value,
      body: bodyInput.value,
      folder: folderInput.value,
      pinned: pinned,
    };
  }

  function sameMemo(memo, payload) {
    return memo.title === payload.title.trim()
      && memo.body === payload.body
      && memo.folder === payload.folder.trim()
      && !!memo.pinned === !!payload.pinned;
  }

  function replaceMemo(memo) {
    memos = memos.map(function (item) { return item.id === memo.id ? memo : item; });
    memos.sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      var updated = String(b.updatedAt).localeCompare(String(a.updatedAt));
      if (updated) return updated;
      return b.id - a.id;
    });
  }

  function visibleMemos() {
    var query = searchInput.value.trim().toLowerCase();
    return memos.filter(function (memo) {
      if (filter === "pinned" && !memo.pinned) return false;
      if (filter === "none" && folderName(memo)) return false;
      if (filter.indexOf("folder:") === 0 && folderName(memo) !== filter.slice(7)) return false;
      if (!query) return true;
      var haystack = (memo.title + "\n" + memo.body + "\n" + memo.folder).toLowerCase();
      return haystack.indexOf(query) >= 0;
    });
  }

  function folderStats() {
    var stats = { all: memos.length, pinned: 0, none: 0, folders: {} };
    memos.forEach(function (memo) {
      if (memo.pinned) stats.pinned += 1;
      var name = folderName(memo);
      if (!name) stats.none += 1;
      else stats.folders[name] = (stats.folders[name] || 0) + 1;
    });
    return stats;
  }

  function filterTitle() {
    if (filter === "pinned") return "고정된 메모";
    if (filter === "none") return "미분류";
    if (filter.indexOf("folder:") === 0) return filter.slice(7);
    return "전체 메모";
  }

  function ensureFilterExists() {
    if (filter === "all" || filter === "pinned" || filter === "none") return;
    if (filter.indexOf("folder:") !== 0) {
      filter = "all";
      return;
    }
    var name = filter.slice(7);
    var exists = memos.some(function (memo) { return folderName(memo) === name; });
    if (!exists) filter = "all";
  }

  function paintPinButton() {
    pinButton.textContent = pinned ? "고정 해제" : "고정";
    pinButton.classList.toggle("is-on", pinned);
    pinButton.setAttribute("aria-pressed", pinned ? "true" : "false");
  }

  function showEditor(on) {
    editor.hidden = !on;
    editorEmpty.hidden = on;
  }

  function fillEditor(memo) {
    if (!memo) {
      selectedId = null;
      pinned = false;
      showEditor(false);
      setStatus("");
      page.classList.remove("is-reading");
      return;
    }
    selectedId = memo.id;
    pinned = !!memo.pinned;
    titleInput.value = memo.title || "";
    folderInput.value = memo.folder || "";
    bodyInput.value = memo.body || "";
    paintPinButton();
    showEditor(true);
    setStatus(formatWhen(memo.updatedAt || memo.createdAt));
    page.classList.add("is-reading");
    var next = "/memos?id=" + memo.id;
    if (location.pathname.replace(/\.html$/, "").replace(/\/$/, "") === "/memos" && location.search !== "?id=" + memo.id) {
      history.replaceState(null, "", next);
    }
  }

  function folderButton(label, key, count, active) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "memo-folder" + (active ? " is-active" : "");
    button.setAttribute("aria-pressed", active ? "true" : "false");
    var name = document.createElement("span");
    name.textContent = label;
    var badge = document.createElement("span");
    badge.className = "memo-folder-count";
    badge.textContent = String(count);
    button.append(name, badge);
    button.addEventListener("click", function () {
      flushNow();
      filter = key;
      rememberFilter();
      page.classList.remove("is-reading");
      render();
    });
    return button;
  }

  function renderFolders(stats) {
    foldersEl.replaceChildren();
    foldersEl.appendChild(folderButton("전체", "all", stats.all, filter === "all"));
    foldersEl.appendChild(folderButton("고정", "pinned", stats.pinned, filter === "pinned"));
    var names = Object.keys(stats.folders).sort(function (a, b) { return a.localeCompare(b, "ko"); });
    names.forEach(function (name) {
      foldersEl.appendChild(folderButton(name, "folder:" + name, stats.folders[name], filter === "folder:" + name));
    });
    if (stats.none) foldersEl.appendChild(folderButton("미분류", "none", stats.none, filter === "none"));
    folderList.replaceChildren();
    names.forEach(function (name) {
      var option = document.createElement("option");
      option.value = name;
      folderList.appendChild(option);
    });
  }

  function renderList(items) {
    listTitle.textContent = filterTitle();
    var query = searchInput.value.trim();
    countEl.textContent = items.length + "개" + (query ? " · 검색" : "");
    listEl.replaceChildren();
    if (!items.length) {
      emptyEl.hidden = false;
      if (!memos.length) emptyEl.textContent = "아직 메모가 없습니다. 새 메모를 작성해 보세요.";
      else if (query) emptyEl.textContent = "검색 결과가 없습니다.";
      else emptyEl.textContent = "이 폴더에 메모가 없습니다.";
      return;
    }
    emptyEl.hidden = true;
    items.forEach(function (memo) {
      var item = document.createElement("li");
      item.className = "memo-item" + (memo.id === selectedId ? " is-active" : "");
      var open = document.createElement("button");
      open.type = "button";
      open.className = "memo-item-open";
      var top = document.createElement("div");
      top.className = "memo-item-top";
      var title = document.createElement("strong");
      title.textContent = displayTitle(memo);
      var time = document.createElement("time");
      time.dateTime = memo.updatedAt || memo.createdAt || "";
      time.textContent = formatWhen(memo.updatedAt || memo.createdAt);
      top.append(title, time);
      var preview = document.createElement("p");
      preview.className = "memo-item-preview";
      preview.textContent = previewText(memo) || "내용 없음";
      open.append(top, preview);
      var metaBits = [];
      if (memo.pinned) metaBits.push("고정");
      if (folderName(memo) && filter.indexOf("folder:") !== 0) metaBits.push(folderName(memo));
      if (metaBits.length) {
        var meta = document.createElement("div");
        meta.className = "memo-item-meta";
        meta.textContent = metaBits.join(" · ");
        open.appendChild(meta);
      }
      open.addEventListener("click", function () { selectMemo(memo.id); });
      var pin = document.createElement("button");
      pin.type = "button";
      pin.className = "memo-item-pin" + (memo.pinned ? " is-on" : "");
      pin.textContent = memo.pinned ? "고정됨" : "고정";
      pin.setAttribute("aria-label", memo.pinned ? "고정 해제" : "고정");
      pin.addEventListener("click", function (event) {
        event.stopPropagation();
        togglePinned(memo);
      });
      item.append(open, pin);
      listEl.appendChild(item);
    });
  }

  function render() {
    ensureFilterExists();
    rememberFilter();
    var stats = folderStats();
    renderFolders(stats);
    renderList(visibleMemos());
  }

  function persist(id, payload) {
    saveChain = saveChain.then(function () { return writeMemo(id, payload); }).catch(function () {});
    return saveChain;
  }

  async function writeMemo(id, payload) {
    if (!id) return;
    var current = findMemo(id);
    if (current && sameMemo(current, payload)) {
      if (selectedId === id) setStatus("저장됨 · " + formatWhen(current.updatedAt || current.createdAt));
      return;
    }
    if (selectedId === id) setStatus("저장 중");
    try {
      var response = await fetch(API + "/memos/" + id, {
        method: "PUT",
        headers: headers,
        body: JSON.stringify({
          title: payload.title,
          body: payload.body,
          folder: payload.folder,
          pinned: !!payload.pinned,
        }),
      });
      var data = await response.json().catch(function () { return {}; });
      if (!response.ok || !data.memo) throw new Error("save");
      replaceMemo(data.memo);
      if (selectedId === id) {
        pinned = !!data.memo.pinned;
        paintPinButton();
        setStatus("저장됨 · " + formatWhen(data.memo.updatedAt));
      }
      render();
    } catch (error) {
      if (selectedId === id) setStatus("저장하지 못했습니다");
      showError("저장하지 못했습니다.");
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    var id = selectedId;
    if (!id) return;
    setStatus("입력 중");
    saveTimer = setTimeout(function () {
      persist(id, readEditor());
    }, 450);
  }

  async function flushNow() {
    clearTimeout(saveTimer);
    if (!selectedId || editor.hidden) return;
    var id = selectedId;
    var payload = readEditor();
    await persist(id, payload);
  }

  async function selectMemo(id) {
    if (id === selectedId && !editor.hidden) {
      page.classList.add("is-reading");
      return;
    }
    await flushNow();
    var memo = findMemo(id);
    fillEditor(memo);
    render();
    if (memo && window.matchMedia("(max-width:860px)").matches) titleInput.focus();
  }

  async function togglePinned(memo) {
    if (selectedId === memo.id) {
      pinned = !memo.pinned;
      paintPinButton();
      scheduleSave();
      return;
    }
    try {
      var response = await fetch(API + "/memos/" + memo.id, {
        method: "PUT",
        headers: headers,
        body: JSON.stringify({ pinned: !memo.pinned }),
      });
      var data = await response.json().catch(function () { return {}; });
      if (!response.ok || !data.memo) throw new Error("pin");
      replaceMemo(data.memo);
      render();
    } catch (error) {
      showError("고정을 바꾸지 못했습니다.");
    }
  }

  function draftFolder() {
    if (filter.indexOf("folder:") === 0) return filter.slice(7);
    return "";
  }

  async function createMemo() {
    if (creating) return;
    creating = true;
    newButton.disabled = true;
    showError("");
    try {
      await flushNow();
      var response = await fetch(API + "/memos", {
        method: "POST",
        headers: headers,
        body: JSON.stringify({
          title: "",
          body: "",
          folder: draftFolder(),
          pinned: filter === "pinned",
        }),
      });
      var data = await response.json().catch(function () { return {}; });
      if (!response.ok || !data.memo) throw new Error("create");
      memos.unshift(data.memo);
      fillEditor(data.memo);
      render();
      titleInput.focus();
    } catch (error) {
      showError("메모를 만들지 못했습니다.");
    } finally {
      creating = false;
      newButton.disabled = false;
    }
  }

  async function deleteMemo() {
    if (!selectedId) return;
    var memo = findMemo(selectedId);
    if (!memo) return;
    if (!window.confirm("'" + displayTitle(memo) + "' 메모를 삭제할까요?")) return;
    clearTimeout(saveTimer);
    var id = selectedId;
    try {
      var response = await fetch(API + "/memos/" + id, { method: "DELETE", headers: headers });
      if (!response.ok) throw new Error("delete");
      memos = memos.filter(function (item) { return item.id !== id; });
      fillEditor(null);
      if (location.search.indexOf("id=") >= 0) history.replaceState(null, "", "/memos");
      render();
    } catch (error) {
      showError("메모를 삭제하지 못했습니다.");
    }
  }

  newButton.addEventListener("click", createMemo);
  deleteButton.addEventListener("click", deleteMemo);
  backButton.addEventListener("click", function () {
    page.classList.remove("is-reading");
  });
  pinButton.addEventListener("click", function () {
    pinned = !pinned;
    paintPinButton();
    scheduleSave();
  });
  editor.addEventListener("submit", function (event) {
    event.preventDefault();
    flushNow();
  });
  titleInput.addEventListener("input", scheduleSave);
  folderInput.addEventListener("input", scheduleSave);
  folderInput.addEventListener("change", scheduleSave);
  bodyInput.addEventListener("input", scheduleSave);
  searchInput.addEventListener("input", function () { renderList(visibleMemos()); });

  var COL_COOKIE = "memoCols";
  var colRoot = document.documentElement;

  function columnWidth(name, fallback) {
    var value = parseFloat(getComputedStyle(page).getPropertyValue(name));
    return isFinite(value) && value > 0 ? value : fallback;
  }

  function limitColumn(which, width) {
    var pageWidth = page.getBoundingClientRect().width;
    var nav = which === "nav" ? width : columnWidth("--memo-nav", 220);
    var list = which === "list" ? width : columnWidth("--memo-list", 320);
    var handles = 20;
    var detailMin = 240;
    if (which === "nav") {
      var navMax = pageWidth - list - detailMin - handles;
      return Math.round(Math.max(148, Math.min(navMax, width)));
    }
    var listMax = pageWidth - nav - detailMin - handles;
    return Math.round(Math.max(200, Math.min(listMax, width)));
  }

  function writeColumnCookie() {
    var nav = Math.round(columnWidth("--memo-nav", 220));
    var list = Math.round(columnWidth("--memo-list", 320));
    document.cookie = COL_COOKIE + "=" + encodeURIComponent(nav + "," + list) + "; path=/; max-age=31536000; SameSite=Lax";
  }

  document.querySelectorAll(".memo-split").forEach(function (handle) {
    handle.addEventListener("pointerdown", function (event) {
      if (window.matchMedia("(max-width:860px)").matches) return;
      if (event.button !== 0) return;
      event.preventDefault();
      var which = handle.getAttribute("data-split") === "list" ? "list" : "nav";
      var prop = which === "nav" ? "--memo-nav" : "--memo-list";
      var startX = event.clientX;
      var startW = columnWidth(prop, which === "nav" ? 220 : 320);
      handle.classList.add("is-active");
      page.classList.add("is-resizing");
      handle.setPointerCapture(event.pointerId);
      function move(ev) {
        var next = limitColumn(which, startW + ev.clientX - startX);
        colRoot.style.setProperty(prop, next + "px");
      }
      function end() {
        handle.classList.remove("is-active");
        page.classList.remove("is-resizing");
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", end);
        handle.removeEventListener("pointercancel", end);
        writeColumnCookie();
      }
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", end);
      handle.addEventListener("pointercancel", end);
    });
  });
  document.addEventListener("keydown", function (event) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    if (event.key.toLowerCase() !== "s") return;
    event.preventDefault();
    if (!selectedId || editor.hidden) return;
    flushNow();
  });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flushNow();
  });

  async function load() {
    showError("");
    try {
      var response = await fetch(API + "/memos", { headers: headers });
      var data = await response.json().catch(function () { return {}; });
      if (!response.ok) throw new Error("load");
      memos = data.memos || [];
      render();
      var requested = Number(new URLSearchParams(location.search).get("id"));
      if (requested && findMemo(requested)) fillEditor(findMemo(requested));
      else showEditor(false);
      render();
    } catch (error) {
      memos = [];
      render();
      showError("메모를 불러오지 못했습니다.");
    }
  }

  load();
})();
