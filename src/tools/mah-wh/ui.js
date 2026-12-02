import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { mahToWh, whToMah, flightCategory, CATEGORY_LABEL, QUICK_MAH, displayDigits } from "./calc.js";

const form = $("#calc-form");

const NOTE = {
  ok100: "機内に持ち込めます。モバイルバッテリーは 100Wh 超のものとあわせて1人2個までです。預け入れはできません。",
  ok160: "機内に持ち込めます。モバイルバッテリーは合計2個まで、100Wh 超〜160Wh 以下はカメラ用などの予備電池とあわせて2個までです。預け入れはできません。",
  over160: "持ち込めません。",
};

function update() {
  const mode = form.querySelector('input[name="mode"]:checked').value;
  const v = num("val");
  const volt = num("volt");
  const toWh = mode === "mah";
  setText("val-label", toWh ? "容量（mAh）" : "容量（Wh）");
  setText("val-unit", toWh ? "mAh" : "Wh");
  setText("r-unit", toWh ? "Wh" : "mAh");

  const wh = toWh ? mahToWh(v, volt) : v >= 0 ? v : NaN;
  const result = toWh ? wh : whToMah(v, volt);

  if (!Number.isFinite(result) || !(volt > 0)) {
    setText("r-main", "—");
    setHTML("r-detail", "容量と電圧（0より大きい値）を入れてください。");
    setText("f-label", "—");
    setHTML("f-detail", "");
  } else {
    setText("r-main", fmt(result, toWh ? displayDigits(result) : 2));
    const calc = toWh
      ? `${fmt(v, 2)} mAh × ${fmt(volt, 2)} V ÷ 1000`
      : `${fmt(v, 2)} Wh × 1000 ÷ ${fmt(volt, 2)} V`;
    setHTML("r-detail", `<dl><dt>計算</dt><dd>${escapeHTML(calc)}</dd></dl>`);
    const cat = flightCategory(wh);
    setText("f-label", CATEGORY_LABEL[cat]);
    setHTML("f-detail", `<p>${fmt(wh, displayDigits(wh))} Wh：${escapeHTML(NOTE[cat])}</p>`);
  }

  // 早見表
  setText("q-volt", volt > 0 ? fmt(volt, 2) : "—");
  const rows = QUICK_MAH.map((m) => {
    const w = mahToWh(m, volt);
    const c = flightCategory(w);
    return `<tr><td class="num">${fmt(m)} mAh</td><td class="num">${Number.isFinite(w) ? fmt(w, displayDigits(w, 1)) : "—"} Wh</td><td>${c ? escapeHTML(CATEGORY_LABEL[c]) : "—"}</td></tr>`;
  }).join("");
  setHTML("quick", rows);
}

live(form, update);
