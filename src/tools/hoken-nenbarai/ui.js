import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcHoken, roundYen } from "./calc.js";

const DEFAULT_NAMES = ["保険A", "保険B", "保険C"];
const form = $("#calc-form");
const rowsEl = $("#rows");
const yen = (n) => fmt(roundYen(n)) + "円";
const signed = (n) => (n < 0 ? "−" + fmt(-roundYen(n)) : fmt(roundYen(n))) + "円";
const pct = (n) => (n === null || !Number.isFinite(n) ? "—" : (Math.round(n * 10) / 10).toFixed(1) + "%");

function addRow(name = "") {
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="field"><label>名前</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="field"><label>月払いの保険料（1回分）</label><div class="unit"><input type="number" class="r-monthly" inputmode="decimal" min="0" step="any"><span>円</span></div></div>
<div class="row2">
<div class="field"><label>払い方</label><select class="r-mode"><option value="yearly">年払い</option><option value="half">半年払い</option></select></div>
<div class="field"><label>その保険料（1回分）</label><div class="unit"><input type="number" class="r-other" inputmode="decimal" min="0" step="any"><span>円</span></div></div>
</div>
<button type="button" class="r-del" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  rowsEl.appendChild(div);
}

function parseNum(s) {
  const t = String(s)
    .trim()
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, "");
  if (t === "") return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

function update() {
  const rows = [...rowsEl.querySelectorAll(".trow")].map((el) => ({
    name: el.querySelector(".r-name").value,
    monthly: parseNum(el.querySelector(".r-monthly").value),
    other: parseNum(el.querySelector(".r-other").value),
    mode: el.querySelector(".r-mode").value,
  }));
  const r = calcHoken(rows);
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  if (r.count === 0) {
    setText("r-main", "—");
    setHTML("r-detail", `<p class="small">保険料を入れてください。</p>`);
    return;
  }
  setText("r-main", r.bothCount ? signed(r.diffYear) : "—");
  const list = r.items
    .map((i) => {
      const parts = [];
      if (i.monthlyAnnual !== undefined) parts.push(`月払い 年${yen(i.monthlyAnnual)}（月${yen(i.monthly)}）`);
      if (i.otherAnnual !== undefined) parts.push(`${i.modeLabel} 年${yen(i.otherAnnual)}（月あたり${yen(i.otherPerMonth)}）`);
      if (i.diffYear !== undefined)
        parts.push(`<strong>差額 年${signed(i.diffYear)} ／ 10年${signed(i.diff10)} ／ 割引率 ${pct(i.discountRate)}</strong>`);
      return `<dt>${escapeHTML(i.name)}</dt><dd>${parts.join("<br>")}</dd>`;
    })
    .join("");
  const diff = r.bothCount
    ? `<dl>
<dt>両方入れた${r.bothCount}件の年間の差額</dt><dd><strong>${signed(r.diffYear)}</strong></dd>
<dt>10年の差額</dt><dd>${signed(r.diff10)}</dd>
<dt>実質の割引率</dt><dd>${pct(r.discountRate)}</dd>
</dl>`
    : `<p class="small">月払いと年払い（半年払い）の両方を入れた行があると、差額と割引率が出ます。</p>`;
  setHTML(
    "r-detail",
    `${diff}
<dl>
<dt>月払いの入力分：年額の合計</dt><dd>${yen(r.monthlyAnnualSum)}</dd>
<dt>月払いの入力分：月額の合計</dt><dd>${yen(r.monthlyMonthlySum)}</dd>
<dt>年払い・半年払いの入力分：年額の合計</dt><dd>${yen(r.otherAnnualSum)}</dd>
<dt>年払い・半年払いの入力分：月あたりの合計</dt><dd>${yen(r.otherMonthlySum)}</dd>
</dl>
<p class="small" style="margin:.6em 0 .2em">保険ごとの内訳</p>
<dl>${list}</dl>
<p class="small">差額がプラスなら、年払い（半年払い）のほうが安い計算です。結果は目安です。</p>`
  );
}

rowsEl.addEventListener("click", (e) => {
  const b = e.target.closest(".r-del");
  if (!b) return;
  b.closest(".trow").remove();
  update();
});
$("#add-row").addEventListener("click", () => {
  addRow("");
  update();
});

DEFAULT_NAMES.forEach((n) => addRow(n));
live(form, update);
