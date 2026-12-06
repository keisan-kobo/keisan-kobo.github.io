import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcSubsc, roundYen, PERIODS } from "./calc.js";

const DEFAULT_NAMES = ["動画配信", "音楽配信", "クラウドストレージ", "アプリ", "ニュース・雑誌", "ジム・習い事", "その他"];

const form = $("#calc-form");
const rowsEl = $("#rows");
const yen = (n) => fmt(roundYen(n)) + "円";
const periodOptions = Object.entries(PERIODS)
  .map(([k, p]) => `<option value="${k}">${p.label}</option>`)
  .join("");

function addRow(name = "") {
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="field"><label>名前</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="row2">
<div class="field"><label>1回の金額</label><div class="unit"><input type="number" class="r-amount" inputmode="decimal" min="0" step="any"><span>円</span></div></div>
<div class="field"><label>支払い周期</label><select class="r-period">${periodOptions}</select></div>
</div>
<div class="field"><label><input type="checkbox" class="r-cancel"> 解約候補</label></div>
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
    amount: parseNum(el.querySelector(".r-amount").value),
    period: el.querySelector(".r-period").value,
    cancel: el.querySelector(".r-cancel").checked,
  }));
  const r = calcSubsc(rows);
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", yen(r.yearTotal));
  const list = r.items
    .map(
      (i) =>
        `<dt>${escapeHTML(i.name)}${i.cancel ? "（解約候補）" : ""}</dt><dd>月 ${yen(i.monthly)} ／ 年 ${yen(i.annual)}</dd>`
    )
    .join("");
  const cancel =
    r.cancelCount === 0
      ? `<p class="small">解約候補にチェックを入れると、浮く額が出ます。</p>`
      : `<dl>
<dt>解約候補（${r.cancelCount}件）で年に浮く額</dt><dd><strong>${yen(r.cancelYear)}</strong></dd>
<dt>10年で浮く額</dt><dd><strong>${yen(r.cancel10)}</strong></dd>
<dt>解約後の月額合計</dt><dd>${yen(r.remainMonthly)}</dd>
<dt>解約後の年額合計</dt><dd>${yen(r.remainYear)}</dd>
</dl>`;
  setHTML(
    "r-detail",
    `<dl>
<dt>月額合計（年額 ÷ 12）</dt><dd>${yen(r.monthlyTotal)}</dd>
<dt>年額合計</dt><dd><strong>${yen(r.yearTotal)}</strong></dd>
</dl>
${cancel}
<p class="small" style="margin:.6em 0 .2em">行ごとの換算</p>
<dl>${list}</dl>`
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
