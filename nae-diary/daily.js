const $ = (id) => document.getElementById(id);
const paths = {
  home: "M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z",
  tasks: "M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h10M8 11l4 4 9-11",
  calendar:
    "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4M8 15h.1M12 15h.1M16 15h.1",
  note: "M14 21H5q-2 0-2-2V5q0-2 2-2h14q2 0 2 2v9l-7 7v-5q0-2 2-2h5M8 8h8M8 12h4",
  chart: "M4 20V10h3v10zM11 20V4h3v16zM18 20v-7h3v7z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5",
  moon: "M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
  sort: "M7 3v18m-4-4 4 4 4-4M17 21V3m-4 4 4-4 4 4",
  plus: "M12 4v16M4 12h16",
  prev: "m15 5-7 7 7 7",
  next: "m9 5 7 7-7 7",
  close: "m6 6 12 12M18 6 6 18",
  check: "m5 12 5 5 9-10",
  settings:
    "M4 7h6m4 0h6M4 17h10m4 0h2M14 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
document.querySelectorAll("[data-i]").forEach((el) => {
  el.innerHTML = icon(el.dataset.i);
  el.style.display = "inline-flex";
});
let light;
function syncTheme() {
  light = !document.documentElement.classList.contains("theme-dark");
  document.body.classList.toggle("light", light);
  $("theme").innerHTML = icon(light ? "moon" : "sun");
  landscape();
}
$("theme").onclick = () => $("theme-toggle").click();
new MutationObserver(syncTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["class"],
});
syncTheme();
function landscape() {
  paintSky(document.getElementById("sky"), light);
}
new ResizeObserver(landscape).observe($("sky"));
$("dial").innerHTML =
  '<circle cx="60" cy="60" r="58" fill="#19173888" stroke="#ffffff66" stroke-width="1.4"/>' +
  Array.from(
    { length: 60 },
    (_, i) =>
      `<path d="M60 9v${i % 5 ? 2 : 7}" stroke="${i % 5 ? "#ffffff55" : "#fff"}" stroke-width="${i % 5 ? 1 : 2}" transform="rotate(${i * 6} 60 60)"/>`,
  ).join("") +
  [26, 39, 45]
    .map(
      (n, i) =>
        `<path id="hand${i}" d="M60 64V${60 - n}" stroke="${i === 2 ? "#ffabb9" : "white"}" stroke-width="${[4, 3, 1.5][i]}" stroke-linecap="round"/>`,
    )
    .join("") +
  '<circle cx="60" cy="60" r="3.5" fill="#ffabb9"/>';
const pad = (n) => String(n).padStart(2, "0"),
  now = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
function tick() {
  let d = now(),
    h = d.getHours(),
    m = d.getMinutes(),
    s = d.getSeconds();
  $("date").textContent = d.toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
  });
  $("hello").textContent = "좋은 " + (h < 12 ? "아침이에요" : h < 18 ? "오후예요" : "저녁이에요");
  $("time").textContent = [h, m, s].map(pad).join(":");
  [h * 30 + m / 2, m * 6 + s / 10, s * 6].forEach((a, i) =>
    $("hand" + i).setAttribute("transform", "rotate(" + a + " 60 60)"),
  );
}
tick();
setInterval(tick, 1000);
let tasks = [],
  events = [],
  notes = [];
const colors = ["#ae96ff", "#71bafb", "#55d9be", "#f8b481", "#fc8f9f"];
let failed = new Set(),
  request,
  loaded = false;
const pending = new Set();
const tag = (t) => t.tag?.trim() || "태그 없음";
function status(message) {
  $("status").textContent = message;
  $("status").hidden = !message;
}
function startDashboard(api, headers) {
  request = async (path, payload) => {
    const res = await fetch(
      api + path,
      payload
        ? {
            headers: { ...headers, "Content-Type": "application/json" },
            method: path === "/memos" ? "POST" : "PUT",
            body: JSON.stringify(payload),
          }
        : { headers },
    );
    if (!res.ok) throw Error("request");
    const data = await res.json();
    if (!data.ok) throw Error("response");
    return data;
  };
  async function load() {
    const keys = ["todos", "schedules", "memos"];
    const results = await Promise.allSettled(keys.map((k) => request("/" + k)));
    failed.clear();
    const rows = results.map((result, i) => {
      if (result.status === "fulfilled" && Array.isArray(result.value[keys[i]]))
        return result.value[keys[i]];
      failed.add(types[i]);
      return [];
    });
    tasks = rows[0];
    events = rows[1].map((t) => ({ ...t, d: t.date, time: t.allDay ? "" : t.time.slice(0, 5) }));
    notes = rows[2]
      .map((t) => ({ ...t, title: t.title || "제목 없는 메모" }))
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    loaded = true;
    $("focus").disabled = failed.has("할 일");
    status(
      failed.size ? [...failed].join(", ") + " 데이터를 불러오지 못했습니다. 새로고침해 주세요." : "",
    );
    draw();
  }
  load();
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) load();
  });
}
async function completeTask(task, done) {
  if (pending.has(task.id)) return false;
  pending.add(task.id);
  try {
    const data = await request("/todos/" + task.id, { done });
    if (data.todo?.id !== task.id) throw Error("save");
    Object.assign(task, data.todo);
    draw();
    return true;
  } catch {
    alert("할 일 상태가 저장되지 않았습니다. 다시 시도해 주세요.");
    return false;
  } finally {
    pending.delete(task.id);
  }
}
const day = (n = 0, base = now()) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n),
  key = (d) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
let limit = 15;
let filter = 0,
  sorted = false,
  selected = day();
let today = key(selected);
setInterval(() => {
  const next = key(day());
  if (next !== today) {
    if (key(selected) === today) selected = day();
    today = next;
    if (loaded) calendar();
  }
}, 30000);
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");
const empty = (s) => '<p class="empty">' + s + "</p>";
function draw() {
  const active = tasks.filter((t) => !t.done);
  $("count").textContent = failed.has("할 일") ? "–" : active.length;
  $("left").textContent = failed.has("할 일")
    ? "할 일을 불러오지 못했습니다."
    : active.length
      ? "남은 할 일은 " + active.length + "개예요."
      : "할 일을 모두 마쳤어요.";
  const groups = new Map();
  for (const task of tasks) {
    const name = tag(task);
    if (!groups.has(name))
      groups.set(name, { n: 0, total: 0, color: colors[groups.size % colors.length] });
    const group = groups.get(name);
    group.total++;
    if (task.done) group.n++;
  }
  const rank = (t) => (t.priority === "높음" ? 0 : t.priority === "낮음" ? 2 : 1);
  const visible = tasks.filter(
    (t) => [true, !t.done && rank(t) === 0, !t.done && t.progressStatus === "진행중", t.done][filter],
  );
  visible.sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (sorted ? 0 : rank(a) - rank(b)) ||
      Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
      b.id - a.id,
  );
  const renderRow = (t) => `<div class="task ${t.done ? "done" : ""}">
 <button aria-label="${esc(t.title)} 완료" aria-pressed="${!!t.done}" class="check">${t.done ? icon("check") : ""}</button>
 <button class="title" title="${esc([t.requester, t.progressStatus, t.createdAt?.slice(0, 10)].filter(Boolean).join(" · "))}">${esc(t.title)}</button>
 <span class="tag" style="--c:${groups.get(tag(t)).color}">${esc(tag(t))}</span>
 <span class="due ${!t.done && !rank(t) ? "urgent" : ""}">${esc(t.done ? "완료" : t.priority)}</span></div>`;
  const shown = visible.slice(0, limit);
  $("list").innerHTML =
    shown.map(renderRow).join("") ||
    empty(failed.has("할 일") ? "조회 실패" : "해당하는 할 일이 없습니다.");
  shown.forEach((t, i) => {
    const [check, title] = $("list").children[i].children;
    check.onclick = async () => {
      check.disabled = true;
      await completeTask(t, !t.done);
      check.disabled = false;
    };
    title.onclick = () => edit(0, t);
  });
  if (visible.length > limit) {
    const more = document.createElement("button");
    more.className = "small";
    more.textContent = "더 보기 (" + (visible.length - limit) + ")";
    more.onclick = () => {
      limit += 15;
      draw();
    };
    $("list").append(more);
  }
  $("bars").innerHTML =
    Array.from(
      groups,
      ([name, { n, total, color }]) =>
        `<div class="summary"><span>${esc(name)}</span><div class="track"><div style="--c:${color};width:${(100 * n) / total}%"></div></div>${n} / ${total}</div>`,
    ).join("") || empty("표시할 태그가 없습니다.");
  calendar();
  items("memo", notes.slice(0, 5), 2);
}
Array.from($("tabs").children).forEach(
  (b, i) =>
    (b.onclick = () => {
      limit = 15;
      if (!loaded) return;
      if (i === 4) {
        sorted = !sorted;
        b.classList.toggle("active", sorted);
      } else {
        $("tabs").children[filter].classList.remove("active");
        filter = i;
        b.classList.add("active");
      }
      draw();
    }),
);
function items(id, arr, type) {
  $(id).innerHTML =
    arr
      .map(
        (t, i) =>
          `<button class="event" style="--c:${colors[[0, 2, 3, 1][i % 4]]}">${type === 1 ? "<span>" + esc(t.time || "종일") + "</span>" : ""}${esc(t.title)}</button>`,
      )
      .join("") ||
    empty(
      failed.has(types[type])
        ? "조회 실패"
        : "등록된 " + (type === 1 ? "일정이" : "메모가") + " 없습니다.",
    );
  arr.forEach((t, i) => ($(id).children[i].onclick = () => edit(type, t)));
}
function calendar() {
  const y = selected.getFullYear(),
    m = selected.getMonth(),
    offset = new Date(y, m, 1).getDay();
  $("month").textContent = y + "년 " + (m + 1) + "월";
  $("week").innerHTML = Array.from("일월화수목금토", (s) => "<span>" + s + "</span>").join("");
  const n = Math.ceil((offset + new Date(y, m + 1, 0).getDate()) / 7) * 7;
  for (let i = 0; i < n; i++) {
    let d = new Date(y, m, i - offset + 1),
      b = document.createElement("button");
    b.textContent = d.getDate();
    b.ariaLabel = key(d);
    b.className = [
      d.getMonth() !== m ? "muted" : "",
      key(d) === key(day()) ? "today" : "",
      key(d) === key(selected) ? "selected" : "",
      events.some((t) => t.d === key(d)) ? "has" : "",
    ].join(" ");
    b.onclick = () => {
      selected = d;
      calendar();
    };
    $("week").append(b);
  }
  $("eventTitle").textContent =
    key(selected) === key(day()) ? "오늘의 일정" : m + 1 + "월 " + selected.getDate() + "일 일정";
  const current = events
    .filter((t) => t.d === key(selected))
    .sort((a, b) => a.time.localeCompare(b.time));
  items("events", current, 1);
  if (key(selected) === key(day())) {
    const soon = events
      .filter((t) => t.d > key(day()))
      .sort((a, b) => a.d.localeCompare(b.d) || a.time.localeCompare(b.time))
      .slice(0, 4);
    if (soon.length) {
      const box = document.createElement("div");
      box.id = "upcoming";
      $("events").insertAdjacentHTML("beforeend", "<h3>다가오는 일정</h3>");
      $("events").append(box);
      items(
        "upcoming",
        soon.map((t) => ({ ...t, time: t.d.slice(5).replace("-", "/") + " " + (t.time || "종일") })),
        1,
      );
    }
  }
}
for (const [id, n] of [
  ["prev", -1],
  ["next", 1],
  ["today", 0],
])
  $(id).onclick = () => {
    selected = n ? new Date(selected.getFullYear(), selected.getMonth() + n, 1) : day();
    calendar();
  };
function openBox(title, html) {
  $("heading").textContent = title;
  $("form").innerHTML = html;
  $("form").onsubmit = (e) => e.preventDefault();
  if (!$("popup").open) $("popup").showModal();
}
$("close").onclick = () => $("popup").close();
const types = ["할 일", "일정", "메모"];
function edit(type, t) {
  if (t) {
    location.assign("/" + ["todos", "schedule", "memos"][type] + "?id=" + encodeURIComponent(t.id));
    return;
  }
  if (type === 0) {
    location.assign("/todos?new=1");
    return;
  }
  if (type === 1) {
    location.assign("/schedule?date=" + key(selected));
    return;
  }
  openBox(
    "메모 추가",
    '<label>제목<input required maxlength="100" id="memoTitle" autofocus></label><button class="primary">만들고 편집하기</button>',
  );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const title = $("memoTitle").value.trim();
    if (!title) return;
    const submit = e.submitter || $("form").querySelector("button");
    submit.disabled = true;
    try {
      const result = await request("/memos", { title, body: "", folder: "", pinned: false });
      location.assign("/memos?id=" + result.memo.id);
    } catch {
      alert("메모를 만들지 못했습니다.");
      submit.disabled = false;
    }
  };
}
$("add").onclick = () => edit(0);
$("newEvent").onclick = () => edit(1);
$("newNote").onclick = () => edit(2);
$("search").onclick = () => {
  openBox(
    "다이어리 검색",
    '<input type="search" id="query" placeholder="할 일, 일정, 메모 검색" autofocus><div id="results"></div>',
  );
  $("query").oninput = () => {
    $("results").replaceChildren();
    [tasks, events, notes].forEach((arr, i) =>
      arr
        .filter((t) =>
          [t.title, t.tag, t.requester, t.memo, t.folder, t.body].some(
            (v) => v && v.toLowerCase().includes($("query").value.trim().toLowerCase()),
          ),
        )
        .forEach((t) => {
          let b = document.createElement("button");
          b.type = "button";
          b.className = "event";
          b.textContent = types[i] + " · " + t.title;
          b.onclick = () => edit(i, t);
          $("results").append(b);
        }),
    );
    if (!$("results").children.length) $("results").innerHTML = empty("검색 결과가 없습니다.");
  };
  $("query").oninput();
};

document.getElementById("search").insertAdjacentHTML("beforeend", "<kbd>Ctrl K</kbd>");
landscape();
