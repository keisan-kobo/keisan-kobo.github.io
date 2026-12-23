import { fmt, live, setHTML, escapeHTML, exampleButton, $ } from "/assets/common.js";
import { calcAll } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");

function addRow(p = { name: "", price: "", years: "", used: "", saved: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" maxlength="30" aria-label="品名" placeholder="品名（例：洗濯機）"></td>
<td data-label="予定価格（円）"><input type="text" class="i-price" inputmode="numeric" value="${escapeHTML(p.price)}" aria-label="買い替えの予定価格（円）"></td>
<td data-label="目安の年数（年）"><input type="text" class="i-years" inputmode="decimal" value="${escapeHTML(p.years)}" aria-label="使う年数の目安（年）"></td>
<td data-label="今の使用年数（年）"><input type="text" class="i-used" inputmode="decimal" value="${escapeHTML(p.used)}" aria-label="今の使用年数（年・任意）"></td>
<td data-label="積立済み（円）"><input type="text" class="i-saved" inputmode="numeric" value="${escapeHTML(p.saved)}" aria-label="積立済みの額（円・任意）"></td>
<td><button type="button" class="sub del" aria-label="この行を削除">×</button></td>`;
  tbody.appendChild(tr);
}
addRow({ name: "洗濯機（例）", price: "120000", years: "10", used: "7", saved: "" });

$("#add-blank").addEventListener("click", () => { addRow(); update(); });
tbody.addEventListener("click", (e) => {
  if (e.target.classList.contains("del")) { e.target.closest("tr").remove(); update(); }
});

const yenStr = (n) => `${fmt(n)}円`;

function update() {
  const items = [...tbody.querySelectorAll("tr")].map((tr) => ({
    name: tr.querySelector(".i-name").value,
    price: tr.querySelector(".i-price").value,
    years: tr.querySelector(".i-years").value,
    usedYears: tr.querySelector(".i-used").value,
    saved: tr.querySelector(".i-saved").value,
  }));
  const r = calcAll(items);
  if (r.rows.length === 0) {
    setHTML("r-main", "品名・予定価格・使う年数の目安を入れてください。");
    setHTML("r-table", "");
    return;
  }
  setHTML(
    "r-main",
    `<p class="big">月 ${yenStr(r.monthlyTotal)}</p><p class="small">年額（月額×12）：${yenStr(r.yearlyTotal)}。合計に入れたのは${fmt(r.countedCount)}行です（積立済みで足りる行は0円として含みます）。${r.overCount ? `<br>目安の年数を過ぎた${fmt(r.overCount)}行は、合計に入れていません（足りない額の合計：${yenStr(r.overShortfall)}）。` : ""}${r.invalidCount ? `<br>確認が必要な行が${fmt(r.invalidCount)}件あります（合計に入っていません）。` : ""}</p>`
  );
  const rows = r.rows
    .map((x) => {
      const nm = escapeHTML(x.name || `行${x.index + 1}`);
      if (x.status !== "ok") return `<tr><td>${nm}</td><td colspan="3"><span class="small">${escapeHTML(x.reason)}。</span></td></tr>`;
      if (x.kind === "over") return `<tr><td>${nm}</td><td colspan="2"><strong>目安の年数を過ぎています</strong>（合計に入れていません）</td><td>足りない額 ${yenStr(x.shortfall)}</td></tr>`;
      if (x.kind === "done") return `<tr><td>${nm}</td><td>残り ${fmt(x.months)}か月</td><td><strong>0円</strong>（積立済みで足りる）</td><td>予定価格 ${yenStr(x.price)}</td></tr>`;
      return `<tr><td>${nm}</td><td>残り ${fmt(x.months)}か月</td><td><strong>月 ${yenStr(x.monthly)}</strong></td><td>足りない額 ${yenStr(x.shortfall)}</td></tr>`;
    })
    .join("");
  setHTML("r-table", `<h3>行ごと</h3><div class="table-wrap"><table><thead><tr><th>品名</th><th>残りの月数</th><th>毎月の積立額</th><th>備考</th></tr></thead><tbody>${rows}</tbody></table></div>`);
}
exampleButton(tbody, () => addRow(), update);
live(form, update);
