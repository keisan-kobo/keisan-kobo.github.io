import { fmt, live, setText, setHTML, escapeHTML, exampleButton, $ } from "/assets/common.js";
import { calcKounetsu, KINDS, MAX_ROWS } from "./calc.js";

const form = $("#calc-form");
const rowsEl = $("#rows");
const kindEl = $("#kind");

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

const sign = (n) => (n > 0 ? "+" : n < 0 ? "−" : "±");
const signedNum = (n, digits, unit) => (n === null ? "—" : `${sign(Math.round(n * 10 ** digits) / 10 ** digits)}${fmt(Math.abs(n), digits)}${unit}`);
const pct = (n) => (n === null ? "—" : signedNum(n, 1, "%"));
const price = (n, up) => (n === null ? "—" : `${fmt(n, 1)}${up}`);

function addRow(label, cu, cc, pu, pc) {
  if (rowsEl.children.length >= MAX_ROWS) return;
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="field"><label>月（メモ）</label><input type="text" class="r-label" maxlength="12" value="${escapeHTML(label)}"></div>
<div class="row2" style="grid-template-columns:1fr 1fr;gap:8px">
<div class="field"><label>今年の使用量（<span class="u-use"></span>）</label><input type="text" class="r-cu" inputmode="decimal" autocomplete="off" value="${cu}"></div>
<div class="field"><label>今年の請求額（円）</label><input type="text" class="r-cc" inputmode="decimal" autocomplete="off" value="${cc}"></div>
<div class="field"><label>前年同月の使用量（<span class="u-use"></span>）</label><input type="text" class="r-pu" inputmode="decimal" autocomplete="off" value="${pu}"></div>
<div class="field"><label>前年同月の請求額（円）</label><input type="text" class="r-pc" inputmode="decimal" autocomplete="off" value="${pc}"></div>
</div>
<button type="button" class="r-del sub" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  rowsEl.appendChild(div);
  setUnits();
}

function setUnits() {
  const u = KINDS[kindEl.value].unit;
  rowsEl.querySelectorAll(".u-use").forEach((s) => (s.textContent = u));
}

const readRows = () =>
  [...rowsEl.querySelectorAll(".trow")].map((el) => ({
    label: el.querySelector(".r-label").value,
    curUsage: parseNum(el.querySelector(".r-cu").value),
    curCost: parseNum(el.querySelector(".r-cc").value),
    prevUsage: parseNum(el.querySelector(".r-pu").value),
    prevCost: parseNum(el.querySelector(".r-pc").value),
  }));

function block(title, x, k, strong) {
  const u = k.unit;
  const up = k.unitPrice;
  const d = x.decomp
    ? `<li>請求額の差の内訳（目安）：使用量の変化 ${signedNum(Math.round(x.decomp.usageFactor), 0, "円")}／単価の変化 ${signedNum(Math.round(x.costDiff) - Math.round(x.decomp.usageFactor), 0, "円")}（円未満は、2つの合計が請求額の差と一致するよう単価の変化側で調整）</li>`
    : `<li>請求額の差の内訳：今年か前年の使用量が0のため出せません。</li>`;
  return `<div style="border-top:1px solid #ddd;padding:.5em 0">
<p style="margin:.2em 0"><strong>${escapeHTML(title)}</strong></p>
<ul style="margin:.2em 0">
<li>単価（請求額÷使用量）：今年 ${price(x.curUnit, up)}／前年 ${price(x.prevUnit, up)}／前年比 ${pct(x.unitPct)}（${signedNum(x.unitDiff, 1, up)}）</li>
<li>使用量：${fmt(x.curUsage, 1)}${u}（前年 ${fmt(x.prevUsage, 1)}${u}）／前年比 ${pct(x.usagePct)}（${signedNum(x.usageDiff, 1, u)}）</li>
<li>請求額：${fmt(x.curCost)}円（前年 ${fmt(x.prevCost)}円）／前年比 ${pct(x.costPct)}（${signedNum(x.costDiff, 0, "円")}）</li>
${d}
</ul></div>`;
}

function update() {
  setUnits();
  const k = KINDS[kindEl.value];
  const r = calcKounetsu({ kind: kindEl.value, rows: readRows() });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  const t = r.total;
  setText("r-main", `請求額 ${pct(t.costPct)}（${signedNum(t.costDiff, 0, "円")}）`);
  const head = `<p>${k.name}・${r.rows.length}行の合計：今年 ${fmt(t.curCost)}円 ／ 前年 ${fmt(t.prevCost)}円</p>`;
  const rows = r.rows.map((x) => block(x.label, x, k)).join("");
  setHTML("r-detail", `${head}${block("合計", t, k)}${r.rows.length > 1 ? rows : ""}`);
}

addRow("1月（例）", 320, 9800, 300, 8400);

rowsEl.addEventListener("click", (e) => {
  const del = e.target.closest(".r-del");
  if (del) { del.closest(".trow").remove(); update(); }
});
$("#add-row").addEventListener("click", () => { addRow("", "", "", "", ""); update(); });
exampleButton(rowsEl, () => addRow("", "", "", "", ""), update);
live(form, update);
