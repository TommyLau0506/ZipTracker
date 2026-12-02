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
  const drew = document.getElementById("drew
