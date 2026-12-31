import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { limitFromIncome, limitFromResident, socialLooksMonthly } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";
const mode = () => form.querySelector('input[name="mode"]:checked').value;

function update() {
  const m = mode();
  const year = Number($("#kifu-year").value);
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
          year,
          medical: v("medical"),
        })
      : limitFromResident(v("shotokuwari"), Number($("#pct").value), year);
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
  const ask = m === "income" && r.limit > 0 && num("social") >= 1000 && socialLooksMonthly(num("revenue"), num("social")) ? `<p><strong>社会保険料は1年分の額ですか。</strong>年収の割に少なめです。源泉徴収票の1年分の額なら、このままで大丈夫です。月の額なら、1年分に直してください（直さないと上限が大きく出ます）。国民健康保険・国民年金を自分で払った人は、その分も足してください。</p>` : "";
  setHTML(
    "r-detail",
    `<dl><dt>寄附する年</dt><dd>${year}年（令和${year - 2018}年分）</dd>${src}<dt>使った値</dt><dd>住民税の所得割額 ${yen(r.shotokuwari)}、所得税率 ${r.pct}%</dd>` +
      `<dt>自己負担</dt><dd>${yen(r.selfPay)}（この額までの寄附なら）</dd></dl>` +
      (r.limit === 0 ? `<p class="note">住民税の所得割額が 0 円のため、控除される額はありません。</p>` : "") +
      (r.capped ? `<p class="note">2027年の寄附から、住民税の特例分は193万円が上限です。この上限で計算しています。</p>` : "") +
      `<p class="note">目安です。住宅ローン控除などで変わります。余裕を見て上限の8〜9割程度に収める人もいます。</p>`
  );
  if (m === "income" && num("medical") > 0) $("#r-detail").insertAdjacentHTML("afterbegin", `<p><strong>医療費控除を受けるには確定申告が要ります。</strong>確定申告をすると、ワンストップ特例の申請は無効になるので、寄附の分も一緒に申告してください。</p>`);
  if (ask) $("#r-detail").insertAdjacentHTML("afterbegin", ask); // 答えのすぐ下
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { revenue: 10000 }, { social: 1000, medical: 1000, shotokuwari: 1000 });
