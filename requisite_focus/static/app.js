const tg = window.Telegram?.WebApp;
if (tg) {
    tg.ready();
    tg.expand();
}

function showTab(tabName, clickedBtn) {
    document.querySelectorAll(".tab-content").forEach((tab) => tab.classList.remove("active"));
    document.querySelectorAll(".nav-btn").forEach((btn) => btn.classList.remove("active"));

    document.getElementById("tab-" + tabName).classList.add("active");
    clickedBtn.classList.add("active");
}

const STATE_KEY = "focus_state_v1";
const taskInput = document.getElementById("focus-task-input");
const categoryBtn = document.getElementById("focus-category-btn");
const timerValue = document.getElementById("timer-value");
const timerTypeBtn = document.getElementById("timer-type-btn");
const timerMenu = document.getElementById("timer-menu");
const startBtn = document.getElementById("timer-start-btn");
const resetBtn = document.getElementById("timer-reset-btn");
const statToday = document.getElementById("stat-today");
const statWeek = document.getElementById("stat-week");

const categories = ["Deep Work", "Креатив", "Учеба", "Чтение", "Тренировка", "Другое"];

const state = {
    task: "",
    category: "Deep Work",
    modeLabel: "Секундомер",
    modeType: "stopwatch",
    modeSeconds: 0,
    isRunning: false,
    seconds: 0,
    todayDone: 0,
    weekDone: 0,
    statsDate: new Date().toISOString().slice(0, 10),
    weekStart: getWeekStart(new Date())
};

let intervalId = null;

function getWeekStart(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = (day === 0 ? -6 : 1) - day;
    d.setDate(d.getDate() + diff);
    return d.toISOString().slice(0, 10);
}

function resetStatsIfNeeded() {
    const today = new Date().toISOString().slice(0, 10);
    const weekStart = getWeekStart(new Date());

    if (state.statsDate !== today) {
        state.todayDone = 0;
        state.statsDate = today;
    }
    if (state.weekStart !== weekStart) {
        state.weekDone = 0;
        state.weekStart = weekStart;
    }
}

function formatTime(total) {
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;

    if (h > 0) {
        return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    return `${m}:${String(s).padStart(2, "0")}`;
}

function render() {
    timerValue.textContent = formatTime(state.seconds);
    timerTypeBtn.innerHTML = `${state.modeLabel} <span>⌄</span>`;
    startBtn.textContent = state.isRunning ? "Пауза" : "Старт";
    taskInput.value = state.task;
    categoryBtn.textContent = state.category;
    statToday.textContent = state.todayDone;
    statWeek.textContent = state.weekDone;

    document.querySelectorAll(".menu-item").forEach((item) => {
        const isActive = item.dataset.mode === state.modeType && Number(item.dataset.seconds) === state.modeSeconds;
        const stopwatchActive = state.modeType === "stopwatch" && item.dataset.mode === "stopwatch";
        item.classList.toggle("active", isActive || stopwatchActive);
    });
}

function saveState() {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function loadState() {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return;

    try {
        const parsed = JSON.parse(raw);
        Object.assign(state, parsed);
    } catch (_) {
    }
}

function stopTimer() {
    if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
    }
    state.isRunning = false;
}

function completeFocusSession() {
    state.todayDone += 1;
    state.weekDone += 1;
    stopTimer();
    if (tg?.HapticFeedback) {
        tg.HapticFeedback.notificationOccurred("success");
    }
}

function runTick() {
    if (state.modeType === "stopwatch") {
        state.seconds += 1;
    } else {
        state.seconds -= 1;
        if (state.seconds <= 0) {
            state.seconds = 0;
            completeFocusSession();
        }
    }

    render();
    saveState();
}

function startTimer() {
    if (state.isRunning) return;
    state.isRunning = true;
    intervalId = setInterval(runTick, 1000);
}

function toggleStartPause() {
    if (state.isRunning) {
        stopTimer();
    } else {
        if (state.modeType !== "stopwatch" && state.seconds <= 0) {
            state.seconds = state.modeSeconds;
        }
        startTimer();
    }
    render();
    saveState();
}

function resetTimer() {
    stopTimer();
    state.seconds = state.modeType === "stopwatch" ? 0 : state.modeSeconds;
    render();
    saveState();
}

function chooseCategory() {
    const currentIndex = categories.indexOf(state.category);
    const nextIndex = (currentIndex + 1) % categories.length;
    state.category = categories[nextIndex];
    render();
    saveState();
}

function selectMode(label, modeType, seconds) {
    stopTimer();
    state.modeLabel = label;
    state.modeType = modeType;
    state.modeSeconds = seconds;
    state.seconds = modeType === "stopwatch" ? 0 : seconds;
    render();
    saveState();
}

function attachEvents() {
    taskInput.addEventListener("input", (e) => {
        state.task = e.target.value;
        saveState();
    });

    categoryBtn.addEventListener("click", chooseCategory);
    startBtn.addEventListener("click", toggleStartPause);
    resetBtn.addEventListener("click", resetTimer);

    timerTypeBtn.addEventListener("click", () => {
        timerMenu.classList.toggle("hidden");
    });

    document.addEventListener("click", (e) => {
        if (!timerMenu.contains(e.target) && !timerTypeBtn.contains(e.target)) {
            timerMenu.classList.add("hidden");
        }
    });

    timerMenu.querySelectorAll(".menu-item").forEach((btn) => {
        btn.addEventListener("click", () => {
            const mode = btn.dataset.mode;
            const seconds = Number(btn.dataset.seconds || 0);

            if (mode === "custom") {
                const minutes = Number(prompt("Введите минуты", "30"));
                if (!minutes || minutes <= 0) return;
                selectMode(`${minutes} мин`, "countdown", Math.floor(minutes * 60));
            } else if (mode === "stopwatch") {
                selectMode("Секундомер", "stopwatch", 0);
            } else {
                selectMode(btn.textContent.trim(), "countdown", seconds);
            }

            timerMenu.classList.add("hidden");
        });
    });
}

function init() {
    loadState();
    resetStatsIfNeeded();

    if (state.modeType !== "stopwatch" && state.seconds <= 0) {
        state.seconds = state.modeSeconds;
    }

    if (state.isRunning) {
        state.isRunning = false;
    }

    attachEvents();
    render();
    saveState();
}

init();
