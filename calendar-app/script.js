// ===== 基本設定 =====
const today = new Date();
const CURRENT_YEAR = today.getFullYear();
const CURRENT_MONTH_INDEX = today.getMonth();

let showAllMonths = false;   // false: 4か月表示, true: 12か月表示
let showPastMonths = false;  // false: 過去月非表示, true: 表示
let hasUnsavedChanges = false;
let editingIndex = null;     // くりかえし作業編集中の index

// タスク：カレンダーに表示する全ての予定
// { name, date(YYYY-MM-DD), color, type: 'recurring' | 'manual', recurringId? }
let tasks = [];

// くりかえし作業一覧用
// { id, name, startDate, endDate|null, frequencyType, intervalDays, count }
let recurringTasks = [];

// 日本の祝祭日（例：今年と来年分）
const holidayList = {
  [CURRENT_YEAR]: {
    "01-01": "元日",
    "01-13": "成人の日",
    "02-11": "建国記念の日",
    "02-23": "天皇誕生日",
    "04-29": "昭和の日",
    "05-03": "憲法記念日",
    "05-04": "みどりの日",
    "05-05": "こどもの日",
    "11-03": "文化の日",
    "11-23": "勤労感謝の日"
  },
  [CURRENT_YEAR + 1]: {
    "01-01": "元日",
    "01-12": "成人の日",
    "02-11": "建国記念の日",
    "02-23": "天皇誕生日",
    "04-29": "昭和の日",
    "05-03": "憲法記念日",
    "05-04": "みどりの日",
    "05-05": "こどもの日",
    "11-03": "文化の日",
    "11-23": "勤労感謝の日"
  }
};

// 曜日（漢字1文字）
const weekdayKanji = ["日", "月", "火", "水", "木", "金", "土"];

// ===== ユーティリティ =====
function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isToday(dateStr) {
  return dateStr === formatDate(today);
}

function getDaysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function isPastMonth(year, monthIndex) {
  if (year < CURRENT_YEAR) return true;
  if (year > CURRENT_YEAR) return false;
  return monthIndex < CURRENT_MONTH_INDEX;
}

function getHolidayName(dateStr) {
  const [y, m, d] = dateStr.split("-");
  const year = Number(y);
  const key = `${m}-${d}`;
  if (holidayList[year] && holidayList[year][key]) {
    return holidayList[year][key];
  }
  return null;
}

function markUnsavedChanges() {
  hasUnsavedChanges = true;
  document.getElementById("saveBar").classList.remove("hidden");
}

function clearUnsavedChanges() {
  hasUnsavedChanges = false;
  document.getElementById("saveBar").classList.add("hidden");
}

// ===== 保存・読み込み（localStorage） =====
const STORAGE_KEY = "calendar_app_data_v2";

function saveData() {
  const data = {
    tasks,
    recurringTasks
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  clearUnsavedChanges();
}

function loadData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    tasks = data.tasks || [];
    recurringTasks = data.recurringTasks || [];
  } catch (e) {
    console.error("データの読み込みに失敗しました", e);
  }
}

// ===== カレンダー描画 =====
function getMonthConfigs() {
  const configs = [];
  if (showAllMonths) {
    for (let m = 0; m < 12; m++) {
      configs.push({ year: CURRENT_YEAR, monthIndex: m });
    }
  } else {
    // 今日を含む月が真ん中寄りになるように4か月
    // [前月, 現在月, 次月, 次々月]
    for (let offset = -1; offset <= 2; offset++) {
      let y = CURRENT_YEAR;
      let m = CURRENT_MONTH_INDEX + offset;
      if (m < 0) {
        y -= 1;
        m += 12;
      }
      if (m >= 12) {
        y += Math.floor(m / 12);
        m = m % 12;
      }
      configs.push({ year: y, monthIndex: m });
    }
  }
  return configs;
}

function renderCalendar() {
  const container = document.getElementById("calendarContainer");
  container.innerHTML = "";

  const table = document.createElement("table");
  table.className = "calendar-table";

  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");

  const monthConfigs = getMonthConfigs();

  monthConfigs.forEach(cfg => {
    const th = document.createElement("th");
    th.textContent = `${cfg.year}年${cfg.monthIndex + 1}月`;
    th.dataset.year = cfg.year;
    th.dataset.monthIndex = cfg.monthIndex;

    if (!showPastMonths && isPastMonth(cfg.year, cfg.monthIndex)) {
      th.classList.add("hidden-month");
    }

    headRow.appendChild(th);
  });

  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  for (let day = 1; day <= 31; day++) {
    const row = document.createElement("tr");

    monthConfigs.forEach(cfg => {
      const daysInMonth = getDaysInMonth(cfg.year, cfg.monthIndex);
      const cell = document.createElement("td");
      cell.className = "date-cell";
      cell.dataset.year = cfg.year;
      cell.dataset.monthIndex = cfg.monthIndex;
      cell.dataset.day = day;

      if (!showPastMonths && isPastMonth(cfg.year, cfg.monthIndex)) {
        cell.classList.add("hidden-month");
      }

      if (day > daysInMonth) {
        row.appendChild(cell);
        return;
      }

      const dateObj = new Date(cfg.year, cfg.monthIndex, day);
      const dateStr = formatDate(dateObj);
      cell.dataset.dateStr = dateStr;

      const weekday = weekdayKanji[dateObj.getDay()];

      const labelSpan = document.createElement("span");
      labelSpan.className = "date-label";
      const strong = document.createElement("strong");
      strong.textContent = day;
      labelSpan.appendChild(strong);
      labelSpan.appendChild(document.createTextNode(`(${weekday})`));

      const holidayName = getHolidayName(dateStr);
      if (holidayName) {
        labelSpan.classList.add("holiday-label");
      }

      if (isToday(dateStr)) {
        labelSpan.style.textDecoration = "underline";
      }

      cell.appendChild(labelSpan);

      if (holidayName) {
        const hDiv = document.createElement("div");
        hDiv.className = "holiday-text";
        hDiv.textContent = holidayName;
        if (isToday(dateStr)) {
          hDiv.classList.add("today-text");
        }
        cell.appendChild(hDiv);
      }

      const dayTasks = tasks.filter(t => t.date === dateStr);
      dayTasks.forEach(t => {
        const div = document.createElement("div");
        div.className = "task-text";
        if (t.type === "manual") {
          div.classList.add("manual-task");
        }
        div.textContent = t.name;
        div.style.color = t.color || "#000";

        if (isToday(dateStr)) {
          div.classList.add("today-text");
        }

        cell.appendChild(div);
      });

      row.appendChild(cell);
    });

    tbody.appendChild(row);
  }

  table.appendChild(tbody);
  container.appendChild(table);
}

// ===== くりかえし作業追加 =====
function generateId() {
  return `rt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function addRecurringTaskRecord(name, startDateStr, endDateStr, frequencyType, intervalDays, color, existingId = null) {
  const start = new Date(startDateStr);
  if (isNaN(start)) {
    alert("開始日が不正です。");
    return;
  }

  let end;
  if (endDateStr) {
    end = new Date(endDateStr);
  } else {
    end = new Date(CURRENT_YEAR, 11, 31);
  }

  if (end < start) {
    alert("終了日は開始日より後にしてください。");
    return;
  }

  let stepDays = 1;
  if (frequencyType === "interval") {
    const n = parseInt(intervalDays, 10);
    if (isNaN(n) || n < 1) {
      alert("N日ごとの間隔は1以上の数値で入力してください。");
      return;
    }
    stepDays = n;
  }

  const dates = [];
  let d = new Date(start);

  const pushDate = (dateObj) => {
    if (dateObj > end) return false;
    dates.push(formatDate(dateObj));
    return true;
  };

  if (frequencyType === "daily" || frequencyType === "interval") {
    while (d <= end) {
      pushDate(d);
      d.setDate(d.getDate() + stepDays);
    }
  } else if (frequencyType === "weekly") {
    while (d <= end) {
      pushDate(d);
      d.setDate(d.getDate() + 7);
    }
  } else if (frequencyType === "monthly") {
    const startDay = start.getDate();
    while (d <= end) {
      pushDate(d);
      d.setMonth(d.getMonth() + 1);
      if (d.getDate() !== startDay) {
        d.setDate(0);
      }
    }
  }

  const id = existingId || generateId();

  dates.forEach(ds => {
    tasks.push({
      name,
      date: ds,
      color: color || "#000000",
      type: "recurring",
      recurringId: id
    });
  });

  recurringTasks.push({
    id,
    name,
    startDate: startDateStr,
    endDate: endDateStr || null,
    frequencyType,
    intervalDays: frequencyType === "interval" ? stepDays : null,
    count: dates.length
  });

  markUnsavedChanges();
}

// ===== くりかえし作業一覧テーブル描画 =====
function renderRecurringTable() {
  const tbody = document.querySelector("#recurringTable tbody");
  tbody.innerHTML = "";

  const todayStr = formatDate(today);

  recurringTasks.forEach((rt, index) => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.textContent = rt.name;

    const tdType = document.createElement("td");
    let typeLabel = "";
    if (rt.frequencyType === "daily") typeLabel = "毎日";
    if (rt.frequencyType === "weekly") typeLabel = "毎週";
    if (rt.frequencyType === "monthly") typeLabel = "毎月";
    if (rt.frequencyType === "interval") typeLabel = "N日ごと";
    tdType.textContent = typeLabel;

    const tdInterval = document.createElement("td");
    if (rt.frequencyType === "interval") {
      tdInterval.textContent = `${rt.intervalDays}日ごと`;
    } else {
      tdInterval.textContent = "-";
    }

    const tdPeriod = document.createElement("td");
    const endLabel = rt.endDate ? rt.endDate : "（終了日なし）";
    tdPeriod.textContent = `${rt.startDate} ～ ${endLabel}`;

    const tdCount = document.createElement("td");
    tdCount.textContent = rt.count;

    const startOk = rt.startDate <= todayStr;
    const endOk = rt.endDate ? todayStr <= rt.endDate : true;
    if (startOk && endOk) {
      tdName.classList.add("today-recurring");
      tdType.classList.add("today-recurring");
      tdInterval.classList.add("today-recurring");
      tdPeriod.classList.add("today-recurring");
      tdCount.classList.add("today-recurring");
    }

    const tdEdit = document.createElement("td");
    const editBtn = document.createElement("button");
    editBtn.textContent = "編集";
    editBtn.className = "edit-btn";
    editBtn.onclick = () => editRecurringTask(index);
    tdEdit.appendChild(editBtn);

    const tdDelete = document.createElement("td");
    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "削除";
    deleteBtn.className = "delete-btn";
    deleteBtn.onclick = () => deleteRecurringTask(index);
    tdDelete.appendChild(deleteBtn);

    tr.appendChild(tdName);
    tr.appendChild(tdType);
    tr.appendChild(tdInterval);
    tr.appendChild(tdPeriod);
    tr.appendChild(tdCount);
    tr.appendChild(tdEdit);
    tr.appendChild(tdDelete);

    tbody.appendChild(tr);
  });
}

// ===== くりかえし作業 編集・削除 =====
function editRecurringTask(index) {
  const rt = recurringTasks[index];
  editingIndex = index;

  document.getElementById("taskName").value = rt.name;
  document.getElementById("startDate").value = rt.startDate;
  document.getElementById("endDate").value = rt.endDate || "";
  document.getElementById("frequencyType").value = rt.frequencyType;

  if (rt.frequencyType === "interval") {
    document.getElementById("intervalDays").value = rt.intervalDays;
    document.getElementById("intervalRow").style.display = "flex";
  } else {
    document.getElementById("intervalRow").style.display = "none";
  }

  document.getElementById("taskColor").value = "#000000";
  document.getElementById("recurringSubmitBtn").textContent = "更新";
  document.getElementById("showRecurringViewBtn").click();
}

function deleteRecurringTask(index) {
  const rt = recurringTasks[index];
  if (!confirm(`「${rt.name}」を削除しますか？`)) return;

  const id = rt.id;
  recurringTasks.splice(index, 1);
  tasks = tasks.filter(t => t.recurringId !== id);

  markUnsavedChanges();
  renderCalendar();
  renderRecurringTable();
}

// ===== カレンダー内直接入力 =====
function setupCalendarDirectInput() {
  const container = document.getElementById("calendarContainer");

  container.addEventListener("click", (e) => {
    const cell = e.target.closest(".date-cell");
    if (!cell) return;

    const dateStr = cell.dataset.dateStr;
    if (!dateStr) return;

    const existingManual = tasks.filter(
      t => t.date === dateStr && t.type === "manual"
    );

    const input = window.prompt(
      `この日のメモを入力 (${dateStr})\n既存のメモ数: ${existingManual.length}\nメモを全削除したい場合は「削除」と入力`,
      ""
    );

    if (input === null) return;

    if (input === "削除") {
      tasks = tasks.filter(t => !(t.date === dateStr && t.type === "manual"));
      markUnsavedChanges();
      renderCalendar();
      return;
    }

    if (!input.trim()) return;

    tasks.push({
      name: input.trim(),
      date: dateStr,
      color: "#000000",
      type: "manual"
    });

    markUnsavedChanges();
    renderCalendar();
  });
}

// ===== 今日だけの予定オーバーレイ =====
function showTodayOverlay() {
  const overlay = document.getElementById("todayOverlay");
  const container = document.getElementById("todayTasksContainer");
  const todayStr = formatDate(today);

  container.innerHTML = "";

  const title = document.getElementById("todayTitle");
  title.textContent = `今日の予定 (${todayStr})`;

  const todayTasks = tasks.filter(t => t.date === todayStr);
  const holidayName = getHolidayName(todayStr);

  if (!holidayName && todayTasks.length === 0) {
    const p = document.createElement("p");
    p.textContent = "今日の予定はありません。";
    container.appendChild(p);
  } else {
    if (holidayName) {
      const hDiv = document.createElement("div");
      hDiv.className = "today-list-text";
      hDiv.textContent = `祝日: ${holidayName}`;
      container.appendChild(hDiv);
    }
    todayTasks.forEach(t => {
      const div = document.createElement("div");
      div.className = "today-list-text";
      div.textContent = t.name;
      container.appendChild(div);
    });
  }

  overlay.classList.remove("hidden");
}

function hideTodayOverlay() {
  document.getElementById("todayOverlay").classList.add("hidden");
}

// ===== Excel(CSV) 出力 =====
function exportRecurringToCSV() {
  if (recurringTasks.length === 0) {
    alert("くりかえし作業がありません。");
    return;
  }

  const header = ["作業名", "種類", "間隔", "開始日", "終了日", "回数"];
  const rows = [header];

  recurringTasks.forEach(rt => {
    let typeLabel = "";
    if (rt.frequencyType === "daily") typeLabel = "毎日";
    if (rt.frequencyType === "weekly") typeLabel = "毎週";
    if (rt.frequencyType === "monthly") typeLabel = "毎月";
    if (rt.frequencyType === "interval") typeLabel = "N日ごと";

    const intervalLabel = rt.frequencyType === "interval"
      ? `${rt.intervalDays}日ごと`
      : "-";

    rows.push([
      rt.name,
      typeLabel,
      intervalLabel,
      rt.startDate,
      rt.endDate || "",
      rt.count
    ]);
  });

  const csvContent = rows.map(r =>
    r.map(v => `"${(v ?? "").toString().replace(/"/g, '""')}"`).join(",")
  ).join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "recurring_tasks.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ===== 画面切り替え（カレンダー / くりかえしページ） =====
function switchView(view) {
  const calendarView = document.getElementById("calendarView");
  const recurringView = document.getElementById("recurringView");
  const calBtn = document.getElementById("showCalendarViewBtn");
  const recBtn = document.getElementById("showRecurringViewBtn");

  if (view === "calendar") {
    calendarView.classList.remove("hidden");
    recurringView.classList.add("hidden");
    calBtn.classList.add("active");
    recBtn.classList.remove("active");
  } else {
    calendarView.classList.add("hidden");
    recurringView.classList.remove("hidden");
    calBtn.classList.remove("active");
    recBtn.classList.add("active");
  }
}

// ===== イベント初期化 =====
function init() {
  document.getElementById("currentYearLabel").textContent = `${CURRENT_YEAR}年`;

  loadData();

  const toggleMonthsBtn = document.getElementById("toggleMonthsBtn");
  const togglePastMonthsBtn = document.getElementById("togglePastMonthsBtn");
  const showTodayViewBtn = document.getElementById("showTodayViewBtn");
  const closeTodayOverlayBtn = document.getElementById("closeTodayOverlayBtn");
  const saveChangesBtn = document.getElementById("saveChangesBtn");
  const discardChangesBtn = document.getElementById("discardChangesBtn");
  const showCalendarViewBtn = document.getElementById("showCalendarViewBtn");
  const showRecurringViewBtn = document.getElementById("showRecurringViewBtn");
  const exportExcelBtn = document.getElementById("exportExcelBtn");

  toggleMonthsBtn.addEventListener("click", () => {
    showAllMonths = !showAllMonths;
    toggleMonthsBtn.textContent = showAllMonths
      ? "4か月表示に戻す"
      : "全期間表示に切替";
    renderCalendar();
  });

  togglePastMonthsBtn.addEventListener("click", () => {
    showPastMonths = !showPastMonths;
    togglePastMonthsBtn.textContent = showPastMonths
      ? "過去の月を非表示"
      : "過去の月を表示";
    renderCalendar();
  });

  showTodayViewBtn.addEventListener("click", () => {
    showTodayOverlay();
  });

  closeTodayOverlayBtn.addEventListener("click", () => {
    hideTodayOverlay();
  });

  document.getElementById("todayOverlay").addEventListener("click", (e) => {
    if (e.target.id === "todayOverlay") {
      hideTodayOverlay();
    }
  });

  saveChangesBtn.addEventListener("click", () => {
    saveData();
  });

  discardChangesBtn.addEventListener("click", () => {
    loadData();
    clearUnsavedChanges();
    renderCalendar();
    renderRecurringTable();
  });

  showCalendarViewBtn.addEventListener("click", () => {
    switchView("calendar");
  });

  showRecurringViewBtn.addEventListener("click", () => {
    switchView("recurring");
  });

  exportExcelBtn.addEventListener("click", () => {
    exportRecurringToCSV();
  });

  const form = document.getElementById("recurringForm");
  const frequencyTypeSelect = document.getElementById("frequencyType");
  const intervalRow = document.getElementById("intervalRow");

  frequencyTypeSelect.addEventListener("change", () => {
    if (frequencyTypeSelect.value === "interval") {
      intervalRow.style.display = "flex";
    } else {
      intervalRow.style.display = "none";
    }
  });

  intervalRow.style.display = "none";

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("taskName").value.trim();
    const startDate = document.getElementById("startDate").value;
    const endDate = document.getElementById("endDate").value;
    const frequencyType = document.getElementById("frequencyType").value;
    const intervalDays = document.getElementById("intervalDays").value;
    const color = document.getElementById("taskColor").value;

    if (!name || !startDate) {
      alert("作業名と開始日は必須です。");
      return;
    }

    if (editingIndex !== null) {
      const old = recurringTasks[editingIndex];
      const id = old.id;
      tasks = tasks.filter(t => t.recurringId !== id);
      recurringTasks.splice(editingIndex, 1);
      addRecurringTaskRecord(
        name,
        startDate,
        endDate,
        frequencyType,
        intervalDays,
        color,
        id
      );
      editingIndex = null;
      document.getElementById("recurringSubmitBtn").textContent = "登録";
    } else {
      addRecurringTaskRecord(
        name,
        startDate,
        endDate,
        frequencyType,
        intervalDays,
        color
      );
    }

    renderCalendar();
    renderRecurringTable();

    form.reset();
    document.getElementById("frequencyType").value = "daily";
    intervalRow.style.display = "none";
    document.getElementById("taskColor").value = "#000000";
  });

  setupCalendarDirectInput();

  renderCalendar();
  renderRecurringTable();
}

document.addEventListener("DOMContentLoaded", init);