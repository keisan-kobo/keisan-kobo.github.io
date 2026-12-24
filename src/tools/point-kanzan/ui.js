import { fmt, live, setHTML, escapeHTML, exampleButton, $ } from "/assets/common.js";
import { calcAll, todayJST } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");
const today = todayJST(); // 日本時間の今日

function plusDays(n) {
  const t = new Date(today + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

function addRow(p = { name: "", balance: "", rate: "", expiry: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="名前" placeholder="名前（例：ポイントA、マイル）"></td>
<td data-label="残高"><input type="text" class="i-balance" inputmode="decimal" value="${escapeHTML(p.balance)}" aria-label="残高"></td>
<td data-label="1ポイント＝何円"><input type="text" class="i-rate" inputmode="decimal" value="${escapeHTML(p.rate)}" aria-label="1ポイントあたりの円換算レート"></td>
<td data-label="有効期限（任意）" style="grid-column:1/4"><input type="date" class="i-expiry" value="${escapeHTML(p.expiry)}" aria-label="有効期限（任意）"></td>
<td><button type="button" class="sub del" aria-label="この行を削除">×</button></td>`;
  tbody.appendChild(tr);
}
// 入力例（書き換えて使う）。期限は今日からの日数で置く
[
  { name: "ポイントA（例）", balance: "1200", rate: "1", expiry: plusDays(25) },
  { name: "マイル（例）", balance: "15000", rate: "1.5", expiry: plusDays(80) },
  { name: "ポイントC（例）", balance: "500", rate: "0.5", expiry: "" },
].forEach(addRow);

$("#add-blank").addEventListener("click", () => { addRow(); update(); });
tbody.addEventListener("click", (e) => {
  if (e.target.classList.contains("del")) { e.target.closest("tr").remove(); update(); }
});

const yenStr = (n) => `${fmt(n)}円`;
const LABEL = { expired: "期限切れ", within30: "30日以内", within90: "31〜90日", later: "91日以降", none: "期限なし（または未入力）" };

function daysText(r) {
  if (r.days === null) return "期限なし（または未入力）";
  if (r.days < 0) return `<strong>期限切れ</strong>（${fmt(-r.days)}日前）`;
  if (r.days === 0) return "<strong>今日が期限日</strong>";
  return `あと ${fmt(r.days)}日`;
}

function update() {
  const items = [...tbody.querySelectorAll("tr")].map((tr) => ({
    name: tr.querySelector(".i-name").value,
    balance: tr.querySelector(".i-balance").value,
    rate: tr.querySelector(".i-rate").value,
    expiry: tr.querySelector(".i-expiry").value,
  }));
  const r = calcAll(items, today);
  if (r.rows.length === 0) {
    setHTML("r-main", "名前・残高・円換算レートを入れてください。");
    setHTML("r-table", "");
    return;
  }
  const b = r.buckets;
  setHTML(
    "r-main",
    `<p class="big">${b.expired.count ? "期限内の合計" : "合計"} <span>${yenStr(b.expired.count ? r.activeYen : r.totalYen)}</span></p><p class="small">${fmt(r.okCount)}行を、入力したレートで換算した合計です（行ごとに円未満切り捨て）。今日は ${escapeHTML(today)}（日本時間）。${b.expired.count ? `<br>期限切れを含めると ${yenStr(r.totalYen)} です。` : ""}${r.invalidCount ? `<br>確認が必要な行が ${fmt(r.invalidCount)} 件あります（合計に入っていません）。` : ""}${r.rows.some((x) => x.status === "ok" && String(x.name).includes("（例）")) ? "<br><strong>例の行を含みます。</strong>" : ""}</p>`
  );
  const sum = ["expired", "within30", "within90", "later", "none"]
    .map((k) => `<tr><th scope="row">${LABEL[k]}</th><td>${fmt(b[k].count)}件</td><td>${yenStr(b[k].yen)}</td></tr>`)
    .join("");
  const rows = r.rows
    .map((x, i) => {
      const nm = escapeHTML(x.name || `行${x.index + 1}`);
      if (x.status !== "ok") return `<tr><td>${nm}</td><td colspan="3"><span class="small">${escapeHTML(x.reason)}。</span></td></tr>`;
      return `<tr><td>${nm}</td><td><strong>${yenStr(x.yen)}</strong></td><td>${x.expiry ? escapeHTML(x.expiry) : "—"}</td><td>${daysText(x)}</td></tr>`;
    })
    .join("");
  setHTML(
    "r-table",
    `<h3>期限の区分ごと</h3><div class="table-wrap"><table><thead><tr><th>区分</th><th>件数</th><th>円換算</th></tr></thead><tbody>${sum}</tbody></table></div>
<h3>期限が近い順</h3><div class="table-wrap"><table><thead><tr><th>名前</th><th>円換算</th><th>期限</th><th>期限まで</th></tr></thead><tbody>${rows}</tbody></table></div>`
  );
}
exampleButton(tbody, () => addRow(), update);
live(form, update);
