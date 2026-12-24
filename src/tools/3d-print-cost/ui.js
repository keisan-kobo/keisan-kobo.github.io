import { num, fmt, live, setText, setHTML, escapeHTML } from "/assets/common.js";
import { printCost } from "./calc.js";

// 空欄（NaN）は "" にして calc.js に渡す（任意項目は 0 扱い、必須は結果なし）
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen1 = (n) => fmt(n, 1) + " 円";

const form = document.getElementById("calc-form");

function update() {
  const r = printCost({
    spoolPrice: v("price"),
    spoolWeight: v("spool"),
    usedG: v("used"),
    lossPct: v("loss"),
    hours: v("hh"),
    minutes: v("mm"),
    watts: v("watts"),
    tariff: v("tariff"),
    machinePrice: v("mprice"),
    machineLifeH: v("mlife"),
    consumablePerH: v("consum"),
    packaging: v("pack"),
    qty: v("qty"),
    marginPct: v("margin"),
    feePct: v("fee"),
  });

  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("r-price", "");
    return;
  }

  setText("r-main", fmt(r.perPiece, 1));
  const rows = [
    ["材料費", `${yen1(r.material)}（${fmt(r.pricePerG, 2)} 円/g）`],
    ["電気代", `${yen1(r.electricity)}（${fmt(r.kwh, 3)} kWh）`],
    ["償却費", yen1(r.depreciation)],
    ["消耗品費", yen1(r.consumable)],
    ["失敗・ロスの上乗せ", yen1(r.lossAmount)],
    ["梱包材など", yen1(r.packaging)],
  ];
  let html = `<dl>${rows.map(([k, d]) => `<dt>${k}</dt><dd>${d}</dd>`).join("")}</dl>`;
  if (r.qty > 1) {
    html += `<p style="margin:.5rem 0 0"><strong>${fmt(r.qty)} 個の総額：約 ${fmt(Math.round(r.total))} 円</strong></p>`;
  }
  if (r.warnings.length) {
    html += `<p class="small">${r.warnings.map(escapeHTML).join("<br>")}</p>`;
  }
  if (num("spool") < 10) html = `<p><strong>1巻の重さは g で入れてください。</strong>1kg なら 1000 です。</p>` + html;
  setHTML("r-detail", html);

  if (r.price === null) {
    setHTML("r-price", "");
  } else if (!r.price.ok) {
    setHTML("r-price", `<h3>販売価格の目安</h3><p>${escapeHTML(r.price.reason)}</p>`);
  } else {
    const p = r.price;
    let h = `<h3>販売価格の目安</h3><p class="big" style="margin:.2rem 0">${fmt(p.sell)} <small>円 / 個</small></p>`;
    h += `<dl><dt>手数料</dt><dd>${yen1(p.feeYen)}</dd><dt>手取りの利益</dt><dd>${yen1(p.profit)} / 個（${fmt(p.profitRate * 100, 1)}%）</dd>`;
    if (r.qty > 1) h += `<dt>${fmt(r.qty)} 個の合計</dt><dd>販売 ${fmt(p.sellTotal)} 円・利益 ${fmt(Math.round(p.profitTotal))} 円</dd>`;
    h += `</dl><p class="note">手数料は率の分だけです。1件ごとに決まった額（○円）がかかるサイトでは、その分も足してください。</p>`;
    setHTML("r-price", h);
  }
}

live(form, update);
