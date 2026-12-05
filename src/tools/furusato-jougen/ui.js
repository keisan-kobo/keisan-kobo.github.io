import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { limitFromIncome, limitFromResident } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";
const mode = () => form.querySelector('input[name="mode"]:checked').value;

function update() {
  const m = mode();
  $("#mode-income").hidden = m !== "income";
  $("#mode-direct").hidden = m !== "direct";
  const r =
    m === "income"
      ? limitFromIncome({
          revenue: v("revenue"),
          social: v("social"),
          general: v("n-general"),
          specific: v("n-specific"),
          otherTax: v("other"),
        })
      : limitFromResident(v("shotokuwari"), Number($("#pct").value));
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.limit));
  const src =
    m === "income" && r.est
      ? `<dt>年収から求めた値</dt><dd>課税所得（所得税）${fmt(r.est.taxable)} 円、住民税の所得割額 約 ${fmt(r.est.shotokuwari)} 円${r.est.socialIsEstimate ? "（社会保険料は目安）" : ""}</dd>`
      : "";
  setHTML(
    "r-detail",
    `<dl>${src}<dt>使った値</dt><dd>住民税の所得割額 ${yen(r.shotokuwari)}、所得税率 ${r.pct}%</dd>` +
      `<dt>自己負担</dt><dd>${yen(r.selfPay)}（この額までの寄附なら）</dd></dl>` +
      (r.limit === 0 ? `<p class="note">住民税の所得割額が 0 円のため、控除される額はありません。</p>` : "") +
      `<p class="note">目安です。住宅ローン控除などで変わります。余裕を見て上限の8〜9割程度に収める人もいます。</p>`
  );
}

live(form, update);
