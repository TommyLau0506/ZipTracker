import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  getDocs,
  collection
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDXVqylUCs-hVeliMaPIEivI-RkHsovOQ4",
  authDomain: "ziptracker-6862b.firebaseapp.com",
  projectId: "ziptracker-6862b",
  storageBucket: "ziptracker-6862b.firebasestorage.app",
  messagingSenderId: "485699359250",
  appId: "1:485699359250:web:ec70aa1f9c53eb51b6fecb",
  measurementId: "G-TDQ51MY58M"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const PLAYERS = ["Lau", "Drew", "榮哥"];
const INPUT_IDS = {
  Lau: "lau",
  Drew: "drew",
  "榮哥": "wing"
};
const NO_LOSER_VALUE = "__NONE__";

let lossChart;
let avgChart;

function timeToSeconds(raw) {
  const str = String(raw ?? "").trim();
  if (!str) return null;

  if (str.includes(":")) {
    const parts = str.split(":");
    if (parts.length !== 2) return null;
    if (!/^\d+$/.test(parts[0].trim()) || !/^\d+$/.test(parts[1].trim())) return null;

    const min = Number(parts[0].trim());
    const sec = Number(parts[1].trim());

    if (Number.isNaN(min) || Number.isNaN(sec) || min < 0 || sec < 0 || sec >= 60) {
      return null;
    }
    return min * 60 + sec;
  }

  // Plain number like "40" or "8" -> treat as seconds
  if (!/^\d+$/.test(str)) return null;
  const sec = Number(str);
  if (Number.isNaN(sec) || sec < 0) return null;

  return sec;
}

function secondsToTime(sec) {
  if (typeof sec !== "number" || Number.isNaN(sec)) return "--:--";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function readScoresFromInputs() {
  const scores = {};
  let allValid = true;

  PLAYERS.forEach((player) => {
    const rawVal = document.getElementById(INPUT_IDS[player]).value;
    const parsed = timeToSeconds(rawVal);
    if (parsed === null) {
      allValid = false;
    }
    scores[player] = parsed;
  });

  return { scores, allValid };
}

function getSlowestPlayers(scores) {
  const validEntries = PLAYERS.filter((p) => typeof scores[p] === "number" && !Number.isNaN(scores[p]));
  if (validEntries.length === 0) return [];

  const maxTime = Math.max(...validEntries.map((p) => scores[p]));
  return validEntries.filter((p) => scores[p] === maxTime);
}

function syncTieBreakerUI(preferredLoser = undefined) {
  const { scores, allValid } = readScoresFromInputs();
  const box = document.getElementById("tieBreakerBox");
  const select = document.getElementById("tieLoserSelect");

  if (!allValid) {
    box.style.display = "none";
    select.innerHTML = "";
    return;
  }

  const tiedPlayers = getSlowestPlayers(scores);

  if (tiedPlayers.length > 1) {
    let previousSelection = select.value;
    if (preferredLoser !== undefined) {
      previousSelection = preferredLoser === null ? NO_LOSER_VALUE : preferredLoser;
    }

    select.innerHTML = `
      <option value="">-- 請選擇當日包艇者 或 無人包艇 --</option>
      <option value="${NO_LOSER_VALUE}">今日無人包艇（No loser）</option>
    `;

    tiedPlayers.forEach((player) => {
      const opt = document.createElement("option");
      opt.value = player;
      opt.textContent = `${player}（${secondsToTime(scores[player])}）`;
      if (player === previousSelection) {
        opt.selected = true;
      }
      select.appendChild(opt);
    });

    if (previousSelection === NO_LOSER_VALUE) {
      select.value = NO_LOSER_VALUE;
    }

    box.style.display = "block";
  } else {
    box.style.display = "none";
    select.innerHTML = "";
  }
}

document.getElementById("saveBtn").addEventListener("click", saveResult);

PLAYERS.forEach((player) => {
  document.getElementById(INPUT_IDS[player]).addEventListener("input", () => syncTieBreakerUI());
});

document.getElementById("date").addEventListener("change", prefillExistingDate);

async function prefillExistingDate() {
  const date = document.getElementById("date").value;
  if (!date) return;

  const snap = await getDoc(doc(db, "results", date));
  if (!snap.exists()) {
    syncTieBreakerUI();
    return;
  }

  const existing = snap.data();
  PLAYERS.forEach((player) => {
    const el = document.getElementById(INPUT_IDS[player]);
    if (typeof existing[player] === "number") {
      el.value = secondsToTime(existing[player]);
    }
  });

  const preferred = "loser" in existing ? existing.loser : undefined;
  syncTieBreakerUI(preferred);
}

async function saveResult() {
  const date = document.getElementById("date").value;
  const rawInputs = PLAYERS.map((p) => document.getElementById(INPUT_IDS[p]).value.trim());

  if (!date || rawInputs.some((v) => !v)) {
    alert("請填寫所有資料");
    return;
  }

  const { scores, allValid } = readScoresFromInputs();

  if (!allValid) {
    alert("請輸入有效時間，例如 40、8 或 00:45");
    return;
  }

  const slowestPlayers = getSlowestPlayers(scores);
  let loser = slowestPlayers[0];

  if (slowestPlayers.length > 1) {
    syncTieBreakerUI();
    const chosen = document.getElementById("tieLoserSelect").value;
    if (!chosen) {
      alert("出現同分最慢時間，請揀選當日邊個包艇，或揀「今日無人包艇」");
      return;
    }
    loser = chosen === NO_LOSER_VALUE ? null : chosen;
  }

  await setDoc(doc(db, "results", date), {
    date,
    ...scores,
    loser
  });

  alert("已儲存／更新");

  loadData();
}

function resolveRecordLoser(record) {
  if (record.loser === null) {
    return null;
  }
  if (record.loser && PLAYERS.includes(record.loser)) {
    return record.loser;
  }
  const slowest = getSlowestPlayers(record);
  return slowest[0] || null;
}

async function loadData() {
  const snap = await getDocs(collection(db, "results"));

  const records = [];

  snap.forEach((docItem) => {
    records.push(docItem.data());
  });

  records.sort((a, b) => (a.date < b.date ? 1 : -1));

  calculateStats(records);
  renderHistory(records);
}

function calculateStats(records) {
  const losses = {
    Lau: 0,
    Drew: 0,
    "榮哥": 0
  };

  const totals = {
    Lau: 0,
    Drew: 0,
    "榮哥": 0
  };

  records.forEach((r) => {
    const dayLoser = resolveRecordLoser(r);
    if (dayLoser && PLAYERS.includes(dayLoser)) {
      losses[dayLoser] += 1;
    }

    PLAYERS.forEach((p) => {
      totals[p] += r[p] || 0;
    });
  });

  const averages = {};

  PLAYERS.forEach((p) => {
    averages[p] = records.length ? totals[p] / records.length : 0;
  });

  let loser = PLAYERS[0];

  PLAYERS.forEach((p) => {
    if (losses[p] > losses[loser]) {
      loser = p;
    }
  });

  let fastest = PLAYERS[0];

  PLAYERS.forEach((p) => {
    if (averages[p] < averages[fastest]) {
      fastest = p;
    }
  });

  document.getElementById("baotingKing").innerHTML =
    `👑 ${loser}<br>包艇 ${losses[loser]} 次`;

  document.getElementById("zipGod").innerHTML =
    `⚡ ${fastest}<br>平均 ${secondsToTime(Math.round(averages[fastest]))}`;

  drawLossChart(losses);
  drawAvgChart(averages);
}

function drawLossChart(losses) {
  const ctx = document.getElementById("lossChart");

  if (lossChart) {
    lossChart.destroy();
  }

  lossChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: PLAYERS,
      datasets: [{
        label: "包艇次數",
        data: [
          losses.Lau,
          losses.Drew,
          losses["榮哥"]
        ]
      }]
    },
    options: {
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            stepSize: 1
          }
        }
      }
    }
  });
}

function drawAvgChart(avg) {
  const ctx = document.getElementById("avgChart");

  if (avgChart) {
    avgChart.destroy();
  }

  avgChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: PLAYERS,
      datasets: [{
        label: "平均秒數",
        data: [
          avg.Lau,
          avg.Drew,
          avg["榮哥"]
        ]
      }]
    }
  });
}

function renderHistory(records) {
  let html = `
  <table>
  <tr>
    <th>日期</th>
    <th>Lau</th>
    <th>Drew</th>
    <th>榮哥</th>
    <th>包艇</th>
  </tr>
  `;

  records.forEach((r) => {
    const dayLoser = resolveRecordLoser(r);
    const loserText = dayLoser ?? "無人包艇";
    html += `
    <tr>
      <td>${r.date}</td>
      <td>${secondsToTime(r.Lau)}</td>
      <td>${secondsToTime(r.Drew)}</td>
      <td>${secondsToTime(r["榮哥"])}</td>
      <td>${loserText}</td>
    </tr>
    `;
  });

  html += "</table>";

  document.getElementById("history").innerHTML = html;
}

document.getElementById("date").value =
  new Date().toISOString().split("T")[0];

prefillExistingDate();
loadData();
