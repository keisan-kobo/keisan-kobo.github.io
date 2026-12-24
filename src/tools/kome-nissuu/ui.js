import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { rice, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const radio = (name) => form.querySelector(`input[name="${name}"]:checked`).value;
const f1 = (n) => fmt(roundTo(n, 1), 1);

function update() {
  const mode = radio("mode");
  $("#own").style.display = mode === "own" ? "" : "none";
  const r = rice({
    amount: v("amount"),
    unit: $("#unit").value,
    kind: $("#kind").value,
    people: v("people"),
    mode,
    bowlG: v("bowl"),
    times: v("times"),
    ratio: Number($("#ratio").value),
  });
  $("#near").hidden = !r.valid; // 答えが出ていないときは、買う物の1行を出さない
  if (!r.valid) {
    setText("r-days", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-days", f1(r.days));
  setHTML(
    "r-detail",
    `<dl><dt>1か月（30日）に必要な量</dt><dd>約 ${f1(r.monthKg)} kg（約 ${f1(r.monthGou)} 合）</dd>` +
      `<dt>1日に食べる米（全員分）</dt><dd>約 ${f1(r.dayG)} g（約 ${f1(r.dayGou)} 合）</dd>` +
      `<dt>1日に食べる米（1人分）</dt><dd>約 ${f1(r.personG)} g</dd>` +
      `<dt>入れたお米の量</dt><dd>約 ${f1(r.riceG / 1000)} kg（約 ${f1(r.riceGou)} 合）</dd></dl>` +
      `<p class="note">${
        mode === "own"
          ? "入れたご飯の量を、毎日全員が同じだけ食べた場合の目安です。"
          : "全国平均（国内に供給された米の1人当たりの量。外食・加工品の分も含む）で計算した目安で、実際に食べる量ではありません。毎日3食ご飯の家庭では、これより早くなくなります。お宅の量で出すときは「自分で決める」を選んでください。"
      }</p>`
  );
}

live(form, update);
