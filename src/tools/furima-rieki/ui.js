import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcFurima, calcReverse, roundYen } from "./calc.js";

const form = $("#calc-form");
const revForm = $("#rev-form");
const rowsEl = $("#rows");
const yen = (n) => fmt(roundYen(n)) + "円";
const pct = (x) => (x === null ? "—" : (Math.round(x * 1000) / 10).toLocaleString("ja-JP") + "%");

function parseNum(s) {
  const t = String(s)
    .trim()
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, "");
  if (t === "") return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

function numField(label, cls, unit, value = "") {
  return `<div class="field"><label>${label}</label><div class="unit"><input type="number" class="${cls}" inputmode="decimal" min="0" step="any" value="${value}"><span>${unit}</span></div></div>`;
}

function addRow(name = "") {
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="field"><label>品名</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="row2">${numField("販売価格", "r-price", "円")}${numField("販売手数料率（例）", "r-rate", "%", "10")}</div>
<div class="row2">${numField("送料", "r-ship", "円")}${numField("梱包資材費", "r-pack", "円")}</div>
${numField("仕入れ値（不用品は0）", "r-cost", "円")}
<button type="button" class="r-del" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  rowsEl.appendChild(div);
}

function update() {
  const rows = [...rowsEl.querySelectorAll(".trow")].map((el) => ({
    name: el.querySelector(".r-name").value,
    price: parseNum(el.querySelector(".r-price").value),
    feeRate: parseNum(el.querySelector(".r-rate").value),
    shipping: parseNum(el.querySelector(".r-ship").value),
    packing: parseNum(el.querySelector(".r-pack").value),
    cost: parseNum(el.querySelector(".r-cost").value),
  }));
  const r = calcFurima(rows, { payoutFee: parseNum($("#payout").value) });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", yen(r.totalProfit) + (r.loss ? "（赤字）" : ""));
  const list = r.items
    .map(
      (i) =>
        `<dt>${escapeHTML(i.name)}${i.loss ? "（赤字）" : ""}</dt><dd>手数料（目安）${yen(i.fee)} ／ 手元 ${yen(i.net)} ／ 利益 <strong>${yen(i.profit)}</strong> ／ 利益率 ${pct(i.margin)}</dd>`
    )
    .join("");
  setHTML(
    "r-detail",
    `<dl>
<dt>販売価格の合計</dt><dd>${yen(r.totalPrice)}</dd>
<dt>販売手数料の合計（目安）</dt><dd>${yen(r.totalFee)}</dd>
<dt>送料の合計</dt><dd>${yen(r.totalShipping)}</dd>
<dt>梱包資材費の合計</dt><dd>${yen(r.totalPacking)}</dd>
<dt>手元に残る金額の合計</dt><dd>${yen(r.totalNet)}</dd>
<dt>仕入れ値の合計</dt><dd>${yen(r.totalCost)}</dd>
<dt>出金・振込の手数料</dt><dd>${yen(r.payoutFee)}</dd>
<dt>利益の合計</dt><dd><strong>${yen(r.totalProfit)}</strong>${r.loss ? "（赤字）" : ""}</dd>
<dt>利益率（合計）</dt><dd>${pct(r.totalMargin)}</dd>
</dl>
<p class="small" style="margin:.6em 0 .2em">行ごと</p>
<dl>${list}</dl>`
  );
}

function updateRev() {
  const r = calcReverse({
    target: parseNum($("#v-target").value),
    feeRate: parseNum($("#v-rate").value),
    shipping: parseNum($("#v-ship").value),
    packing: parseNum($("#v-pack").value),
    cost: parseNum($("#v-cost").value),
  });
  if (!r.valid) {
    setText("v-main", "—");
    setHTML("v-detail", escapeHTML(r.reason));
    return;
  }
  setText("v-main", yen(r.price));
  setHTML(
    "v-detail",
    `<dl>
<dt>販売手数料（目安）</dt><dd>${yen(r.fee)}</dd>
<dt>そのときの利益</dt><dd>${yen(r.profit)}</dd>
<dt>利益率</dt><dd>${pct(r.margin)}</dd>
</dl>`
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

addRow("");
live(form, update);
live(revForm, updateRev);
