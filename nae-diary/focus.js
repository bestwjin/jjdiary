const focusDialog = $("focusDialog");
let focusTask,
  duration = 25 * 60,
  remaining = duration,
  deadline = null;
const formatTime = (s) => pad(Math.floor(s / 60)) + ":" + pad(s % 60);
function refreshTimer() {
  if (deadline) {
    remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (!remaining) deadline = null;
  }
  $("timer").textContent = formatTime(remaining);
  $("focusLabel").textContent = remaining !== duration || deadline ? formatTime(remaining) : "집중 모드";
  $("run").textContent = deadline
    ? "일시정지"
    : remaining === 0
      ? "다시 시작"
      : remaining === duration
        ? "집중 시작"
        : "계속하기";
  $("timerRing").style.setProperty("--progress", (1 - remaining / duration) * 360 + "deg");
  $("sessionState").textContent =
    remaining === 0
      ? "집중 시간 완료"
      : deadline
        ? "집중하고 있어요"
        : remaining === duration
          ? "집중 모드"
          : "잠시 쉬는 중";
}
function resetClock() {
  deadline = null;
  remaining = duration;
  refreshTimer();
}
function openFocus() {
  let options = tasks.filter((t) => !t.done);
  focusTask = options.find((t) => t.id === (focusTask?.id || savedFocus?.id)) || options[0];
  $("pick").replaceChildren(
    ...options.map((t) => new Option(t.title, tasks.indexOf(t), false, t === focusTask)),
  );
  if (!options.length) $("pick").add(new Option("자유롭게 집중하기", ""));
  $("finish").hidden = !focusTask;
  focusDialog.showModal();
  paintSky($("focusSky"), light);
  refreshTimer();
}
$("focus").onclick = openFocus;
$("pick").onchange = () => {
  focusTask = tasks[Number($("pick").value)];
};
$("back").onclick = () => focusDialog.close();
$("reset").onclick = resetClock;
$("run").onclick = () => {
  if (deadline) {
    refreshTimer();
    deadline = null;
  } else {
    if (!remaining) remaining = duration;
    deadline = Date.now() + remaining * 1000;
  }
  refreshTimer();
};
$("finish").onclick = async () => {
  if (!focusTask) return;
  $("finish").disabled = true;
  const ok = await completeTask(focusTask, true);
  $("finish").disabled = false;
  if (!ok) return;
  resetClock();
  focusDialog.close();
  draw();
};
for (let b of $("lengths").children)
  b.onclick = () => {
    for (let x of $("lengths").children) x.classList.toggle("active", x === b);
    duration = Number(b.value) * 60;
    resetClock();
  };
setInterval(() => {
  if (deadline) refreshTimer();
}, 500);
new ResizeObserver(() => {
  if (focusDialog.open) paintSky($("focusSky"), light);
}).observe($("focusSky"));
document.addEventListener("keydown", (e) => {
  if (
    (e.metaKey || e.ctrlKey) &&
    e.key.toLowerCase() === "k" &&
    !document.querySelector("dialog[open]")
  ) {
    e.preventDefault();
    $("search").click();
  }
});

let savedFocus;
try {
  savedFocus = JSON.parse(sessionStorage.getItem("dailyFocus"));
} catch {}
if (savedFocus && [900, 1500, 3000].includes(savedFocus.duration)) {
  duration = savedFocus.duration;
  remaining = savedFocus.remaining;
  deadline = savedFocus.deadline;
  for (const button of $("lengths").children)
    button.classList.toggle("active", Number(button.value) * 60 === duration);
  refreshTimer();
}
window.addEventListener("pagehide", () => {
  try {
    sessionStorage.setItem(
      "dailyFocus",
      JSON.stringify({ duration, remaining, deadline, id: focusTask?.id || savedFocus?.id }),
    );
  } catch {}
});
