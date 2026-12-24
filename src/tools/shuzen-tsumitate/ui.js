import { fmt, live, setText, setHTML, escapeHTML, exampleButton, $ } from "/assets/common.js";
import { calcShuzen, MAX_ROWS } from "./calc.js";

const form = $("#calc-form");
const rowsEl = $("#rows");
const yen = (n) => fmt(n) + "円";

function parseNum(s) {
  const t = String(s)
    .trim()
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[−ー－]/g, "-")
    .replace(/[,，\s]/g, "");
  if (t === "") return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : Infinity;
}

function addRow(name, installYear, lifeYears, cost) {
  if (rowsEl.children.length >= MAX_ROWS) return;
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="field"><label>設備の名前</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="row2">
<div class="field"><label>設置年（前回交換年）</label><div class="unit"><input type="text" class="r-year" inputmode="numeric" autocomplete="off" value="${installYear}"><span>年</span></div></div>
<div class="field"><label>目安の年数</label><div class="unit"><input type="text" class="r-life" inputmode="numeric" autocomplete="off" value="${lifeYears}"><span>年</span></div></div>
</div>
<div class="field"><label>概算費用</label><div class="unit"><input type="text" class="r-cost" inputmode="numeric" autocomplete="off" value="${cost}"><span>円</span></div></div>
<button type="button" class="r-del sub" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  rowsEl.appendChild(div);
}

const readRows = () =>
  [...rowsEl.querySelectorAll(".trow")].map((el) => ({
    name: el.querySelector(".r-name").value,
    installYear: parseNum(el.querySelector(".r-year").value),
    lifeYears: parseNum(el.querySelector(".r-life").value),
    cost: parseNum(el.querySelector(".r-cost").value),
  }));

const neg = "color:#b91c1c";
const td = (v, extra = "") => `<td style="text-align:right${extra}">${v}</td>`;

function update() {
  const r = calcShuzen({ baseYear: parseNum($("#base-year").value), balance: parseNum($("#balance").value), monthly: parseNum($("#monthly").value), rows: readRows() });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-main", r.nowCount && r.monthlySum === 0 ? "—" : `${yen(r.monthlySum)} / 月`);
  const nowNote = r.nowCount
    ? `<p class="note"><strong>基準年（${r.baseYear}年）に交換する分 ${yen(r.nowCost)}（${r.nowCount}件）は、上の毎月額に入っていません。</strong>${r.shortfallNow > 0 ? `今の残高 ${yen(r.balance)} では、${yen(r.shortfallNow)} 足りません。` : `今の残高 ${yen(r.balance)} から払う計算です。`}</p>`
    : "";

  const itemRows = r.items
    .map((it) => {
      const next = it.overdue ? `${it.nextYear}年（目安を過ぎています。${it.due}年の予定）` : `${it.nextYear}年`;
      return `<tr><td>${escapeHTML(it.name)}</td>${td(escapeHTML(next), "")}${td(it.remainYears + "年")}${td(it.monthlyEach === null ? "—" : fmt(it.monthlyEach))}${td(fmt(it.cost))}</tr>`;
    })
    .join("");
  const itemTable = `<div class="table-wrap"><table><thead><tr><th>設備</th><th>次回の交換年</th><th>残り年数</th><th>毎月額（円）</th><th>概算費用（円）</th></tr></thead><tbody>${itemRows}<tr><th>合計</th><td></td><td></td>${td("<strong>" + fmt(r.monthlySum) + "</strong>")}<td></td></tr></tbody></table></div>`;

  let judge;
  if (r.enough) judge = `<p>今の残高と毎月 ${yen(r.monthly)} の積立で、30年間どの年も足ります（目安）。</p>`;
  else judge = `<p style="${neg};font-weight:600">最初に足りなくなる年：${r.firstShortageYear}年（支出直後の残りが ${yen(r.firstShortage.after)}）</p>`;
  let minTxt;
  if (r.minMonthly === null) minTxt = `<p>基準年（${r.baseYear}年）の支出が今の残高を ${yen(r.shortfallNow)} 上回るため、毎月の積立では間に合いません。</p>`;
  else if (r.minMonthly === 0) minTxt = `<p>30年間足りるために必要な最低の毎月額：0円（今の残高だけで足ります）</p>`;
  else minTxt = `<p><strong>30年間足りるために必要な最低の毎月額：${yen(r.minMonthly)}</strong>（決め手になった年：${r.bindingYear}年）</p>`;

  const yearRows = r.years
    .map((y) => `<tr><td>${y.year}年</td>${td(y.spend ? fmt(y.spend) : "—")}${td(fmt(y.cumSpend))}${td(fmt(y.after), y.after < 0 ? ";" + neg : "")}${td(fmt(y.endBalance), y.endBalance < 0 ? ";" + neg : "")}</tr>`)
    .join("");
  const yearTable = `<div class="table-wrap"><table><thead><tr><th>年</th><th>支出</th><th>累計支出</th><th>支出直後の残り</th><th>年末残高</th></tr></thead><tbody>${yearRows}</tbody></table></div>`;
  setHTML("r-detail", `${nowNote}${itemTable}${judge}${minTxt}<p class="small">30年の支出の合計：${yen(r.totalSpend)}。年別の表は次のとおりです（円）。</p>${yearTable}`);
}

addRow("給湯器（例）", 2015, 15, 400000);
addRow("エアコン（例）", 2012, 14, 150000);
addRow("外壁塗装（例）", 2016, 15, 1200000);
addRow("屋根（例）", 2016, 25, 1000000);
addRow("浴室まわり（例）", 2008, 20, 1000000);
addRow("キッチン（例）", 2010, 25, 1000000);

rowsEl.addEventListener("click", (e) => {
  const del = e.target.closest(".r-del");
  if (del) { del.closest(".trow").remove(); update(); }
});
$("#add-row").addEventListener("click", () => { addRow("", "", "", ""); update(); });
exampleButton(rowsEl, () => addRow("", "", "", ""), update);
// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { balance: 10000, monthly: 100, ".r-cost": 1000 });
