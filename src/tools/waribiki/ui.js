import { num, fmt, live, setText, setHTML, escapeHTML, $, $$ } from "/assets/common.js";
import { discounted, original, rateOf, twoStep, pointReal, MODES, INVERSE } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n, 2) + " 円";
const pct = (n) => fmt(Math.round(n * 100) / 100, 2) + "%";

function show(title, main, unit, detail) {
  setText("r-title", title);
  setText("r-main", main);
  setText("r-unit", unit);
  setHTML("r-detail", detail);
}
const fail = (title, reason) => show(title, "—", "", escapeHTML(reason));

function update() {
  const mode = radio("mode");
  const rd = radio("round");
  $$("fieldset[data-mode]", form).forEach((f) => (f.hidden = f.dataset.mode !== mode));
  const note = `<p class="note">円未満は${MODES[rd]}で処理しています。</p>`;

  if (mode === "after") {
    const r = discounted({ price: v("a-price"), value: v("a-value"), unit: $("#a-unit").value, mode: rd });
    if (!r.valid) return fail("割引後の価格", r.reason);
    show("割引後の価格", fmt(r.after), "円", `<dl><dt>値引き額</dt><dd>${yen(r.off)}</dd><dt>実際の割引率</dt><dd>${pct(r.rate)}（約${fmt(Math.round(r.rate) / 10, 1)}割）</dd></dl>` + note);
  } else if (mode === "orig") {
    const r = original({ after: v("o-after"), value: v("o-value"), unit: $("#o-unit").value, mode: INVERSE[rd] });
    if (!r.valid) return fail("元の価格（逆算）", r.reason);
    show("元の価格（逆算）", fmt(r.price), "円", `<dl><dt>割引後の価格</dt><dd>${yen(r.after)}</dd><dt>端数処理前の値</dt><dd>${fmt(r.exact, 4)} 円</dd></dl><p class="note">割引後の円未満を${MODES[rd]}で処理する店として、割引後の価格に戻る額を出しています。</p>`);
  } else if (mode === "rate") {
    const r = rateOf({ price: v("r-price"), after: v("r-after") });
    if (!r.valid) return fail("割引率", r.reason);
    show("割引率", fmt(Math.round(r.percent * 100) / 100, 2), "%引き", `<dl><dt>割数で言うと</dt><dd>約 ${fmt(Math.round(r.wari * 100) / 100, 2)} 割引き</dd><dt>値引き額</dt><dd>${yen(r.off)}</dd></dl>`);
  } else if (mode === "two") {
    const r = twoStep({ price: v("t-price"), d1: v("t-d1"), d2: v("t-d2"), mode: rd });
    if (!r.valid) return fail("2段階割引後の価格", r.reason);
    show(
      "2段階割引後の価格",
      fmt(r.after),
      "円",
      `<dl><dt>合計の割引率</dt><dd>${pct(r.combined)}（単純に足した ${pct(v("t-d1") + v("t-d2"))} ではありません）</dd><dt>値引き額</dt><dd>${yen(r.off)}</dd><dt>1回目の割引後の価格</dt><dd>${yen(r.afterFirst)}</dd></dl>` +
        note +
        (r.afterStepRound !== r.after ? `<p class="note">1回目の割引のあとに円未満を処理する場合は ${fmt(r.afterStepRound)} 円になります。</p>` : "")
    );
  } else {
    const r = pointReal({ price: v("p-price"), value: v("p-value"), unit: $("#p-unit").value, point: v("p-point"), mode: rd });
    if (!r.valid) return fail("実質の価格", r.reason);
    show("ポイント還元込みの実質価格", fmt(r.real), "円", `<dl><dt>割引後の支払額</dt><dd>${yen(r.after)}</dd><dt>還元ポイント</dt><dd>${fmt(r.points)} ポイント（円未満切り捨て）</dd><dt>実質の割引率</dt><dd>${pct(r.rate)}</dd></dl>` + note);
  }
}

live(form, update);
