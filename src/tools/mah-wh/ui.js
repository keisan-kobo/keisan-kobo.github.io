import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { mahToWh, whToMah, flightCategory, CATEGORY_LABEL, displayDigits, quickRowsHTML } from "./calc.js";

const form = $("#calc-form");

const NOTE = {
  ok100: "機内に持ち込めます。モバイルバッテリーは1人2個までです。預け入れはできません。",
  ok160: "2027年1月1日の搭乗分から、JAL・ANA にはモバイルバッテリーを持ち込めません（上限が100Wh 以下に変わるため。JAL は報道によるもので、日付は日本時間で数えます）。ほかの航空会社も、搭乗前に確かめてください。2026年12月31日の搭乗分までは、合計2個まで持ち込めます。預け入れはできません。",
  over160: "持ち込めません。",
};

function update() {
  near(null); // 答えが出たときだけ、下で出す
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
    // 500mAh未満は、WhやAhの数字の入れまちがいとみて、持ち込みの判定を出さない（当サイトの目安）
    if (toWh && v < 500) {
      setHTML("r-detail", "<p><strong>500mAh未満なので、持ち込みの判定は出していません。単位（mAh）を確かめてください。</strong>イヤホンなど小さな機器の電池の値で合っていれば、上の換算はそのまま使えます。</p>");
      setText("f-label", "—");
      setHTML("f-detail", "");
      setText("q-volt", fmt(volt, 2));
      setHTML("quick", quickRowsHTML(volt));
      return;
    }
    const cat = flightCategory(wh);
    // モバイルバッテリーの電圧（3.6〜3.85V）で、よくある容量のとき。飛行機の上限を超える容量には、収まる 20000mAh を出す
    const mah = toWh ? v : result;
    const mobile = volt >= 3.6 && volt <= 3.85;
    const pick = (n, text) => near({ text, links: [{ label: `モバイルバッテリー ${n}mAh`, q: `モバイルバッテリー ${n}mAh` }] });
    if (mobile && wh > 100 && wh <= 300) pick(20000, "100Wh以下（3.7Vで約74Wh）なら：");
    else if (mobile && [5000, 10000, 20000].includes(Math.round(mah))) pick(Math.round(mah), "この容量で探すなら：");
    setText("f-label", CATEGORY_LABEL[cat]);
    setHTML("f-detail", `<p>${fmt(wh, displayDigits(wh))} Wh：${escapeHTML(NOTE[cat])}${cat === "over160" ? "" : "機内では、モバイルバッテリーへの充電も、そこからスマホなどへの充電もできません。"}</p>`);
  }

  // 早見表
  setText("q-volt", volt > 0 ? fmt(volt, 2) : "—");
  setHTML("quick", quickRowsHTML(volt));
}

live(form, update);
