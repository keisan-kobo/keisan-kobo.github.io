import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { LUMEN_E26, ledSaving, roundTo, worthLed } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yenS = (n) => (n < 0 ? "−" : "") + fmt(roundTo(Math.abs(n), 0)) + " 円";

setHTML("lumen-rows", LUMEN_E26.map((x) => `<tr><td>${x.form}形相当</td><td class="num">${fmt(x.lm)} lm</td></tr>`).join(""));

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const r = ledSaving({
    oldW: v("old-w"),
    ledW: v("led-w"),
    count: v("count"),
    hoursPerDay: v("hours"),
    price: v("price"),
    tariff: v("tariff"),
    ledLife: v("led-life"),
    oldLife: v("old-life"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setText("r-main-unit", "円 / 年");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", (r.annualSaving < 0 ? "−" : "") + fmt(roundTo(Math.abs(r.annualSaving), 0)));
  setText("r-main-unit", "円 / 年");
  // 白熱電球の W から「○形」が決まるときだけ（60形＝54〜60W など）。元が取れない条件では出さない
  const w = num("old-w");
  const kata = w >= 36 && w <= 40 ? 40 : w >= 54 && w <= 60 ? 60 : w >= 90 && w <= 100 ? 100 : null;
  if (worthLed(r) && kata) near({ links: [{ label: `LED電球 ${kata}形相当`, q: `LED電球 ${kata}形相当` }] });
  let h =
    (kata && kata !== 60 && $("#led-w").value === $("#led-w").defaultValue ? `<p><strong>LED の ${$("#led-w").defaultValue}W は60形相当の例です。</strong>${kata}形相当の LED の W を入れてください。</p>` : "") +
    `<dl><dt>今の電球の電気代（年）</dt><dd>${yenS(r.oldCost)}（${fmt(roundTo(r.oldKwh, 1), 1)} kWh）</dd>` +
    `<dt>LED の電気代（年）</dt><dd>${yenS(r.ledCost)}（${fmt(roundTo(r.ledKwh, 1), 1)} kWh）</dd>` +
    `<dt>1か月の差額</dt><dd>${yenS(r.monthlySaving)}</dd>`;
  if (r.totalPrice !== null) {
    h += `<dt>LED の購入費</dt><dd>${yenS(r.totalPrice)}（${r.count}個）</dd>`;
    h += `<dt>元が取れる月数</dt><dd>${r.paybackMonths !== null ? "約 " + fmt(roundTo(r.paybackMonths, 1), 1) + " か月" : "電気代の差が出ないため、元は取れません"}</dd>`;
  }
  if (r.ledYears !== null) h += `<dt>LED の寿命（点灯時間から）</dt><dd>約 ${fmt(roundTo(r.ledYears, 1), 1)} 年分（入力した定格寿命から。初期値 40,000時間は製品の一例）</dd>`;
  if (r.oldYears !== null) h += `<dt>今の電球の寿命</dt><dd>約 ${fmt(roundTo(r.oldYears, 1), 1)} 年分</dd>`;
  h += `</dl><p class="note">${r.saves ? "" : "この条件では電気代の差が出ないため、元は取れません。"}寿命は定格（設計値）で、保証値ではありません。LED と今の電球では寿命の定義が異なる場合があるため、年数は単純には比べられません。結果は目安です。</p>`;
  setHTML("r-detail", h);
}

live(form, update);
