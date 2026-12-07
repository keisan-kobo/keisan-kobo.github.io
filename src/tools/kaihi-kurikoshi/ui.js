import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcKaihi, MAX_ROWS } from "./calc.js";

const form = $("#calc-form");
const incomeEl = $("#income-rows");
const expenseEl = $("#expense-rows");
const yen = (n) => fmt(Math.round(n)) + "円";

function parseNum(s) {
  const t = String(s)
    .trim()
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[−ー－]/g, "-")
    .replace(/[,，\s]/g, "");
  if (t === "") return NaN; // 空欄
  const n = Number(t);
  return Number.isFinite(n) ? n : Infinity; // 数字でない文字は calc 側でエラーにする
}

function addRow(container, name, label) {
  if (container.children.length >= MAX_ROWS) return;
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="row2">
<div class="field"><label>${label}の科目名</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="field"><label>金額</label><div class="unit"><input type="text" class="r-amount" inputmode="numeric" autocomplete="off"><span>円</span></div></div>
</div>
<button type="button" class="r-del sub" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  container.appendChild(div);
}

const readRows = (container) =>
  [...container.querySelectorAll(".trow")].map((el) => ({
    name: el.querySelector(".r-name").value,
    amount: parseNum(el.querySelector(".r-amount").value),
  }));

const val = (id) => parseNum($("#" + id).value);
const checked = (name) => form.querySelector(`input[name="${name}"]:checked`).value;

function update() {
  const unit = checked("unit");
  const countMode = checked("countMode");
  $("#months-field").hidden = unit !== "month";
  setText("fee-label", unit === "month" ? "1人（1世帯）あたりの会費（月額）" : "1人（1世帯）あたりの会費（年額）");
  setText("count-label", countMode === "paid" ? "納入済みの人数" : "未納の人数");

  const r = calcKaihi({
    fee: val("fee"),
    unit,
    months: val("months"),
    members: val("members"),
    countMode,
    count: val("count"),
    carry: val("carry"),
    incomes: readRows(incomeEl),
    expenses: readRows(expenseEl),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  const red = (n) => (n < 0 ? ` style="color:#b91c1c"` : "");
  const deficitMark = (n) => (n < 0 ? "（赤字）" : "");
  setText("r-main", yen(r.carryNext) + deficitMark(r.carryNext));
  $("#r-main").style.color = r.deficit ? "#b91c1c" : "";

  const unpaidRate = r.unpaidRate === null ? "—" : `${r.unpaidRate.toFixed(1)}%`;
  const cats = r.expenseByCat.length
    ? `<p class="small" style="margin:.6em 0 .2em">支出の科目別</p><dl>${r.expenseByCat
        .map((c) => `<dt>${escapeHTML(c.name)}</dt><dd>${yen(c.amount)}${c.share === null ? "" : `（${c.share.toFixed(1)}%）`}</dd>`)
        .join("")}</dl>`
    : "";
  const deficitNote = r.deficit
    ? `<p style="color:#b91c1c;font-weight:600">支出が、繰越金と収入の合計を ${yen(-r.carryNext)} 上回っています（赤字）。</p>`
    : "";
  setHTML(
    "r-detail",
    `${deficitNote}<dl>
<dt>会費の予定総額</dt><dd>${yen(r.feeTotal)}（${yen(r.unitFee)} × ${fmt(r.members)}人）</dd>
<dt>納入済み額</dt><dd>${yen(r.paidAmount)}（${fmt(r.paidCount)}人）</dd>
<dt>未納額</dt><dd>${yen(r.unpaidAmount)}（${fmt(r.unpaidCount)}人）</dd>
<dt>未納率</dt><dd>${unpaidRate}</dd>
<dt>収入合計（会費納入済み＋その他）</dt><dd>${yen(r.incomeTotal)}</dd>
<dt>支出合計</dt><dd>${yen(r.expenseTotal)}</dd>
<dt>前年度繰越金</dt><dd${red(r.carryPrev)}>${yen(r.carryPrev)}</dd>
<dt>次年度繰越金</dt><dd${red(r.carryNext)}><strong>${yen(r.carryNext)}${deficitMark(r.carryNext)}</strong></dd>
<dt>未納分がすべて入った場合の繰越金</dt><dd${red(r.carryNextIfAllPaid)}>${yen(r.carryNextIfAllPaid)}${deficitMark(r.carryNextIfAllPaid)}</dd>
<dt>会員1人あたりの支出</dt><dd>${r.expensePerMember === null ? "—" : yen(r.expensePerMember)}</dd>
</dl>
${cats}`
  );
}

for (const [el, n] of [[incomeEl, ["補助金", "寄付金"]], [expenseEl, ["会場費", "印刷・通信費", "行事費"]]]) {
  n.forEach((x) => addRow(el, x, el === incomeEl ? "収入" : "支出"));
}
for (const [el, btn, label] of [[incomeEl, "#add-income", "収入"], [expenseEl, "#add-expense", "支出"]]) {
  el.addEventListener("click", (e) => {
    const b = e.target.closest(".r-del");
    if (!b) return;
    b.closest(".trow").remove();
    update();
  });
  $(btn).addEventListener("click", () => {
    addRow(el, "", label);
    update();
  });
}
live(form, update);
