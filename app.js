import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getFirestore,
  doc,
  setDoc,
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

let lossChart;
let avgChart;

function timeToSeconds(str) {
  const parts = str.split(":");

  if (parts.length !== 2) return null;

  const min = parseInt(parts[0]);
  const sec = parseInt(parts[1]);

  if (isNaN(min) || isNaN(sec)) return null;

  return min * 60 + sec;
}

function secondsToTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;

  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

document.getElementById("saveBtn").addEventListener("click", saveResult);

async function saveResult() {

  const date = document.getElementById("date").value;

  const lau = document.getElementById("lau").value;
  const drew = document.getElementById("drew").value;
  const wing = document.getElementById("wing").value;

  if (!date || !lau || !drew || !wing) {
    alert("請填寫所有資料");
    return;
  }

  const data = {
    Lau: timeToSeconds(lau),
    Drew: timeToSeconds(drew),
    "榮哥": timeToSeconds(wing)
  };

  if (
    data.Lau === null ||
    data.Drew === null ||
    data["榮哥"] === null
  ) {
    alert("請使用 mm:ss 格式，例如 00:45");
    return;
  }

  await setDoc(doc(db, "results", date), {
    date,
    ...data
  });

  alert("已儲存／更新");

  loadData();
}

async function loadData() {

  const snap = await getDocs(collection(db, "results"));

  const records = [];

  snap.forEach((docItem) => {
    records.push(docItem.data());
  });

  records.sort((a, b) => a.date < b.date ? 1 : -1);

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

  records.forEach(r => {

    const arr = [
      ["Lau", r.Lau],
      ["Drew", r.Drew],
      ["榮哥", r["榮哥"]]
    ];

    arr.sort((a,b)=>b[1]-a[1]);

    losses[arr[0][0]]++;

    PLAYERS.forEach(p=>{
      totals[p]+=r[p];
    });
  });

  const averages = {};

  PLAYERS.forEach(p=>{
    averages[p]=records.length
      ? totals[p]/records.length
      :0;
  });

  let loser = PLAYERS[0];

  PLAYERS.forEach(p=>{
    if(losses[p] > losses[loser]){
      loser = p;
    }
  });

  let fastest = PLAYERS[0];

  PLAYERS.forEach(p=>{
    if(averages[p] < averages[fastest]){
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

function drawLossChart(losses){

  const ctx=document.getElementById("lossChart");

  if(lossChart){
    lossChart.destroy();
  }

  lossChart=new Chart(ctx,{
    type:"bar",
    data:{
      labels:PLAYERS,
      datasets:[{
        label:"包艇次數",
        data:[
          losses.Lau,
          losses.Drew,
          losses["榮哥"]
        ]
      }]
    }
  });
}

function drawAvgChart(avg){

  const ctx=document.getElementById("avgChart");

  if(avgChart){
    avgChart.destroy();
  }

  avgChart=new Chart(ctx,{
    type:"bar",
    data:{
      labels:PLAYERS,
      datasets:[{
        label:"平均秒數",
        data:[
          avg.Lau,
          avg.Drew,
          avg["榮哥"]
        ]
      }]
    }
  });
}

function renderHistory(records){

  let html=`
  <table>
  <tr>
    <th>日期</th>
    <th>Lau</th>
    <th>Drew</th>
    <th>榮哥</th>
  </tr>
  `;

  records.forEach(r=>{

    html+=`
    <tr>
      <td>${r.date}</td>
      <td>${secondsToTime(r.Lau)}</td>
      <td>${secondsToTime(r.Drew)}</td>
      <td>${secondsToTime(r["榮哥"])}</td>
    </tr>
    `;
  });

  html+="</table>";

  document.getElementById("history").innerHTML=html;
}

document.getElementById("date").value =
new Date().toISOString().split("T")[0];

loadData();
