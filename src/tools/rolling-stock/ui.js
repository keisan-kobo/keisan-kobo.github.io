import { fmt, live, setHTML, escapeHTML, exampleButton, $ } from "/assets/common.js";
import { calcAll } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");
const pad = (n) => String(n).padStart(2, "0");
const d0 = new Date();
const today = `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}`;

function addRow(p = { name: "", stock: "", months: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="品名" placeholder="品名（例：水、カレー）"></td>
<td data-label="在庫数"><input type="number" class="i-stock" inputmode="numeric" min="0" step="1" value="${p.stock}" aria-label="在庫数"></td>
<td data-label="期限まで（月）"><input type="number" class="i-months" inputmode="decimal" step="any" value="${p.months}" aria-label="賞味期限までの月数"></td>
<td data-label="または期限の日付"><input type="date" class="i-date" aria-label="賞味期限の日付"></td>
<td data-label="1回に使う数（任意）"><input type="number" class="i-use" inputmode="numeric" min="1" step="1" aria-label="1回に使う個数（任意）" placeholder="1"></td>
<td><button type="button" class="sub del" aria-label="この行を削除">×</button></td>`;
  tbody.appendChild(tr);
}
addRow({ name: "レトルトカレー（例）", stock: 12, months: 10 });

$("#add-blank").addEventListener("click", () => { addRow(); update(); });
tbody.addEventListener("click", (e) => {
  if (e.target.classList.contains("del")) { e.target.closest("tr").remove(); update(); }
});

const STATUS = { nostock: "在庫なし", skip: "" };

function update() {
  const items = [...tbody.querySelectorAll("tr")].map((tr) => ({
    name: tr.querySelector(".i-name").value,
    stock: tr.querySelector(".i-stock").value,
    months: tr.querySelector(".i-months").value,
    date: tr.querySelector(".i-date").value,
    perUse: tr.querySelector(".i-use").value,
  }));
  const r = calcAll(items, today);
  if (r.rows.every((x) => x.status === "skip")) {
    setHTML("r-main", "品名・在庫数・期限（月数か日付）を入れてください。");
    setHTML("r-table", "");
    return;
  }
  const short = r.rows.some((x) => x.status === "ok" && x.months < 1);
  setHTML(
    "r-main",
    `<p class="big">月に <span>${fmt(r.totalPerMonth)}</span> <small>個</small>（週に ${fmt(r.totalPerWeek)} 個）</p><p class="small">計算できた ${fmt(r.okCount)} 品目を、それぞれ期限までに使い切る個数の合計です（品目ごとに切り上げた値の合計）。${r.attention ? `<br>確認が必要な行が ${fmt(r.attention)} 件あります。` : ""}</p>${short ? `<p class="small"><strong>期限まで1か月を切った品があります。</strong>「月に使う」は1か月あたりに直したペースなので、在庫より多く出ます。その品は期限までに在庫の数だけ使い切ってください。</p>` : ""}`
  );
  const rows = r.rows
    .filter((x) => x.status !== "skip")
    .map((x, i) => {
      const nm = escapeHTML(x.name || `品目${i + 1}`);
      if (x.status === "ok")
        return `<tr><td>${nm}</td><td>${fmt(x.stock)}</td><td>${fmt(x.months, 1)}か月</td><td><strong>${fmt(x.perMonth)}</strong>個</td><td>${fmt(x.perWeek)}個</td><td>${x.perDay != null ? `毎日 ${fmt(x.perDay)}個ずつ` : `約${fmt(x.intervalDays)}日に1回（${fmt(x.perUse)}個ずつ）`}</td></tr>`;
      if (x.status === "expired")
        return `<tr><td>${nm}</td><td colspan="5"><span class="small">${x.days < 0 ? "期限切れ。計算の対象にしていません。賞味期限が過ぎた物は、保存の状態を確かめて判断してください。<strong>「消費期限」が過ぎた物は食べないでください。</strong>" : "今日が期限です。計算の対象にしていません。"}</span></td></tr>`;
      const msg = x.status === "invalid" ? escapeHTML(x.reason) : STATUS[x.status];
      return `<tr><td>${nm}</td><td colspan="5"><span class="small">${msg}。</span></td></tr>`;
    })
    .join("");
  setHTML(
    "r-table",
    `<div class="table-wrap"><table><thead><tr><th>品名</th><th>在庫</th><th>期限まで</th><th>月に使う</th><th>週に使う</th><th>使う間隔</th></tr></thead><tbody>${rows}</tbody></table></div>`
  );
}
exampleButton(tbody, () => addRow(), update);
live(form, update);
