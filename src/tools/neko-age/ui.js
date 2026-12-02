import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { MAX_YEARS, TABLE_MAX_YEARS, toMonths, fromMonths } from "./calc.js";

const form = $("#calc-form");

function update() {
  const y = num("years");
  const m = num("months");
  const total = toMonths(Number.isNaN(y) ? 0 : y, Number.isNaN(m) ? 0 : m);
  const r = Number.isNaN(total) ? { valid: false } : fromMonths(total);
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `年齢は 1か月〜${MAX_YEARS}歳の範囲で、年は整数、か月は 0〜11 で入れてください。`);
    return;
  }
  const human = Math.round(r.human * 10) / 10;
  setText("r-main", fmt(human, 1));
  let html = `<dl><dt>猫の年齢</dt><dd>${Math.floor(total / 12) > 0 ? Math.floor(total / 12) + "歳" : ""}${total % 12 > 0 ? (total % 12) + "か月" : ""}</dd><dt>ライフステージ（AAHA/AAFP）</dt><dd>${r.stage.label}（${r.stage.range}）</dd></dl>`;
  if (r.byMonthEstimate) {
    html += `<p class="note">1歳未満は、資料に月齢の表がないため、生後0か月＝0歳〜12か月＝15歳を直線でつないだ概算です。</p>`;
  } else if (r.beyondTable) {
    html += `<p class="note">環境省の表は ${TABLE_MAX_YEARS}歳までです。それ以上は「1年＝4歳」を延ばした概算です。</p>`;
  } else if (!r.inTable) {
    html += `<p class="note">環境省の表は整数の年齢です。その間（${Math.floor(total / 12)}歳と${total % 12}か月）は表の値を直線でつないだ概算です。</p>`;
  } else {
    html += `<p class="note">環境省のパンフレットの換算表の値です。</p>`;
  }
  html += `<p class="note">目安です。品種や飼育環境で違います。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
