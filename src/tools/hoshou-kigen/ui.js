import { fmt, live, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcAll, todayJST } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");
const today = todayJST(); // 日本時間の今日

function addRow(p = { name: "", purchase: "", maker: "", ext: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" maxlength="30" aria-label="品名" placeholder="品名（例：冷蔵庫）"></td>
<td data-label="購入日"><input type="date" class="i-purchase" value="${escapeHTML(p.purchase)}" aria-label="購入日"></td>
<td data-label="メーカー保証（月）"><input type="text" class="i-maker" inputmode="numeric" value="${escapeHTML(p.maker)}" aria-label="メーカー保証の月数"></td>
<td data-label="延長・通算（月）"><input type="text" class="i-ext" inputmode="numeric" value="${escapeHTML(p.ext)}" aria-label="延長保証の通算の月数（任意）"></td>
<td><button type="button" class="sub del" aria-label="この行を削除">×</button></td>`;
  tbody.appendChild(tr);
}
addRow({ name: "例：冷蔵庫", purchase: "2026-04-01", maker: "12", ext: "60" });
addRow();

$("#add-blank").addEventListener("click", () => { addRow(); update(); });
tbody.addEventListener("click", (e) => {
  if (e.target.classList.contains("del")) { e.target.closest("tr").remove(); update(); }
});

function daysText(w) {
  if (w.days < 0) return `<strong>期限切れ</strong>（${fmt(-w.days)}日前）`;
  if (w.days === 0) return "<strong>今日が期限日</strong>";
  return `あと ${fmt(w.days)}日`;
}
const STATE = { maker: "メーカー保証の期間内", ext: "メーカー保証は終了。延長保証の期間内", expired: "すべて期限切れ" };

function update() {
  const mode = form.querySelector('input[name="mode"]:checked').value;
  const items = [...tbody.querySelectorAll("tr")].map((tr) => ({
    name: tr.querySelector(".i-name").value,
    purchase: tr.querySelector(".i-purchase").value,
    makerMonths: tr.querySelector(".i-maker").value,
    extMonths: tr.querySelector(".i-ext").value,
  }));
  const r = calcAll(items, today, mode);
  if (r.rows.length === 0) {
    setHTML("r-main", "購入日とメーカー保証の月数を入れてください。");
    setHTML("r-table", "");
    return;
  }
  const first = r.entries.find((e) => e.days >= 0);
  const head = first
    ? `<p class="big">${escapeHTML(first.name || `行${first.index + 1}`)}の${first.label}：${daysText(first).replace(/<\/?strong>/g, "")}</p><p class="small">期限日 ${escapeHTML(first.expiry)}。今日は ${escapeHTML(today)}（日本時間）。期限内の保証は${fmt(r.activeCount)}件、期限切れは${fmt(r.expiredCount)}件です。</p>`
    : r.okCount
      ? `<p class="big">期限内の保証はありません</p><p class="small">今日は ${escapeHTML(today)}（日本時間）。</p>`
      : `<p class="small">計算できる行がありません。</p>`;
  setHTML("r-main", head + (r.invalidCount ? `<p class="small">確認が必要な行が${fmt(r.invalidCount)}件あります（一覧に入っていません）。</p>` : ""));

  const list = r.entries
    .map((e) => {
      const nm = escapeHTML(e.name || `行${e.index + 1}`);
      return `<tr><td>${nm}</td><td>${e.label}</td><td>${escapeHTML(e.expiry)}${e.clamped ? '<br><span class="small">応当日なし→月末日</span>' : ""}</td><td>${daysText(e)}</td></tr>`;
    })
    .join("");
  const bad = r.rows
    .filter((x) => x.status !== "ok")
    .map((x) => `<tr><td>${escapeHTML(x.name || `行${x.index + 1}`)}</td><td colspan="3"><span class="small">${escapeHTML(x.reason)}。</span></td></tr>`)
    .join("");
  const state = r.rows
    .filter((x) => x.status === "ok")
    .map((x) => `<li>${escapeHTML(x.name || `行${x.index + 1}`)}：${x.purchase > today ? "<strong>購入日が今日より後です。日付を確かめてください</strong>" : STATE[x.state]}</li>`)
    .join("");
  setHTML(
    "r-table",
    `<h3>期限が近い順</h3><div class="table-wrap"><table><thead><tr><th>品名</th><th>保証</th><th>期限日</th><th>残り</th></tr></thead><tbody>${list}${bad}</tbody></table></div>
<h3>いまの状態</h3><ul>${state}</ul>`
  );
}
live(form, update);
