import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcTsumitate } from "./calc.js";

const DEFAULT_NAMES = [
  "自動車税",
  "車検・点検",
  "任意保険",
  "固定資産税",
  "帰省・旅行",
  "冠婚葬祭",
  "家電の買い替え",
  "年払いのサブスク",
  "子どもの行事",
  "その他",
];

const form = $("#calc-form");
const rowsEl = $("#rows");
const yen = (n) => fmt(n) + "円";

const monthOptions = (first) =>
  (first ? `<option value="">${first}</option>` : "") +
  Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}月</option>`).join("");

$("#start-month").innerHTML = monthOptions("");
$("#start-month").value = String(new Date().getMonth() + 1);

function addRow(name = "") {
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="row2">
<div class="field"><label>名前</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="field"><label>年間の金額</label><div class="unit"><input type="number" class="r-amount" inputmode="numeric" min="0" step="any"><span>円</span></div></div>
</div>
<div class="row2 pay-wrap" hidden>
<div class="field"><label>支払月（任意）</label><select class="r-pay">${monthOptions("選ばない")}</select></div>
</div>
<button type="button" class="r-del" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  rowsEl.appendChild(div);
  syncPay();
}

function syncPay() {
  const on = $("#catchup").checked;
  rowsEl.querySelectorAll(".pay-wrap").forEach((el) => (el.hidden = !on));
  $("#start-wrap").hidden = !on;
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
  syncPay();
  const catchUp = $("#catchup").checked;
  const rows = [...rowsEl.querySelectorAll(".trow")].map((el) => ({
    name: el.querySelector(".r-name").value,
    amount: parseNum(el.querySelector(".r-amount").value),
    payMonth: el.querySelector(".r-pay").value === "" ? undefined : Number(el.querySelector(".r-pay").value),
  }));
  const r = calcTsumitate(rows, {
    catchUp,
    startMonth: Number($("#start-month").value),
    income: parseNum($("#income").value),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", yen(r.monthly));
  const list = r.items
    .map((i) => `<dt>${escapeHTML(i.name)}（${yen(i.amount)}${catchUp ? `・${i.months}か月` : ""}）</dt><dd>月${yen(i.monthly)}</dd>`)
    .join("");
  const ratio = r.ratio === null ? "" : `<dt>手取りに対する割合</dt><dd>${fmt(Math.round(r.ratio * 10) / 10, 1)}％</dd>`;
  setHTML(
    "r-detail",
    `<dl>
<dt>年間の特別費の合計</dt><dd>${yen(r.yearTotal)}</dd>
<dt>毎月の積立額${catchUp ? "（行ごとの合計）" : "（合計 ÷ 12）"}</dt><dd><strong>${yen(r.monthly)}</strong></dd>
${ratio}
</dl>
${catchUp && rows.some((x) => x.amount > 0 && x.payMonth === Number($("#start-month").value)) ? "<p><strong>積立を始める月に払う分は、この額に入っていません。</strong>次の年の支払いに向けた額です。</p>\n" : ""}<p class="small" style="margin:.6em 0 .2em">行ごとの月額（円未満は切り上げ）</p>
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
// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { income: 1000, ".r-amount": 300 });
