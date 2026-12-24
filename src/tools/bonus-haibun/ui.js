import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcHaibun, fillReserve, MAX_ROWS } from "./calc.js";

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

function addRow(name, mode, value) {
  if (rowsEl.children.length >= MAX_ROWS) return;
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="field"><label>枠の名前</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="row2">
<div class="field"><label>入力方法</label><select class="r-mode"><option value="pct"${mode === "pct" ? " selected" : ""}>％で入れる</option><option value="yen"${mode === "yen" ? " selected" : ""}>金額で入れる</option></select></div>
<div class="field"><label>値</label><div class="unit"><input type="text" class="r-value" inputmode="decimal" autocomplete="off" value="${value}"><span class="r-unit">${mode === "pct" ? "％" : "円"}</span></div></div>
</div>
<button type="button" class="r-del sub" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  rowsEl.appendChild(div);
}

const readRows = () =>
  [...rowsEl.querySelectorAll(".trow")].map((el) => ({
    name: el.querySelector(".r-name").value,
    mode: el.querySelector(".r-mode").value,
    value: parseNum(el.querySelector(".r-value").value),
  }));
const readInput = () => ({ takeHome: parseNum($("#take-home").value), rows: readRows() });

function update() {
  for (const el of rowsEl.querySelectorAll(".trow")) {
    el.querySelector(".r-value").classList.toggle("r-yen", el.querySelector(".r-mode").value === "yen");
    el.querySelector(".r-unit").textContent = el.querySelector(".r-mode").value === "pct" ? "％" : "円";
  }
  const r = calcHaibun(readInput());
  const action = $("#r-action");
  if (!r.valid) {
    setText("r-title", "配分の合計");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    action.hidden = true;
    return;
  }
  setText("r-title", "配分の合計");
  setText("r-main", `${yen(r.total)}（手取りの${r.totalShare.toFixed(1)}%）`);
  const dl = r.items
    .map((it) => {
      const how = it.mode === "pct" ? `${it.value}％` : "金額指定";
      return `<dt>${escapeHTML(it.name)}（${how}・${it.share.toFixed(1)}%）</dt><dd><strong>${yen(it.amount)}</strong></dd>`;
    })
    .join("");
  let state;
  if (r.state === "unallocated") state = `<p><strong>未配分：</strong>${yen(r.unallocated)}（手取り ${yen(r.takeHome)} − 合計）</p>`;
  else if (r.state === "excess") state = `<p style="color:#b91c1c;font-weight:600">超過：${yen(r.excess)}（合計が手取り ${yen(r.takeHome)} を超えています）</p>`;
  else state = `<p><strong>未配分：</strong>0円（手取りをすべて配分しています）</p>`;
  setHTML("r-detail", `<p class="small" style="margin:0">％の枠は円未満を切り捨て。切り捨てた分は未配分に残ります。</p><dl>${dl}</dl>${state}`);
  action.hidden = r.state !== "unallocated";
}

function findReserve() {
  return [...rowsEl.querySelectorAll(".trow")].findIndex((el) => el.querySelector(".r-name").value.trim() === "予備");
}

addRow("先取り貯金", "pct", 30);
addRow("返済", "pct", 20);
addRow("大きな買い物", "yen", 50000);
addRow("帰省・旅行", "yen", 50000);
addRow("家族", "pct", 5);
addRow("ごほうび", "pct", 5);
addRow("予備", "pct", 5);

rowsEl.addEventListener("click", (e) => {
  const b = e.target.closest(".r-del");
  if (!b) return;
  b.closest(".trow").remove();
  update();
});
$("#add-row").addEventListener("click", () => { addRow("", "pct", ""); update(); });
$("#fill-reserve").addEventListener("click", () => {
  let idx = findReserve();
  if (idx < 0) {
    if (rowsEl.children.length >= MAX_ROWS) return;
    addRow("予備", "yen", "");
    idx = rowsEl.children.length - 1;
  }
  const res = fillReserve(readInput(), idx);
  if (!res) return;
  const el = rowsEl.children[idx];
  el.querySelector(".r-mode").value = res.mode;
  el.querySelector(".r-value").value = res.value;
  update();
});
// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { "take-home": 1000 }, { ".r-yen": 300 });
