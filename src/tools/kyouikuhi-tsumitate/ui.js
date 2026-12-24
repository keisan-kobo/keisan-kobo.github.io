import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcTsumitate, calcUntil18, monthsFromAges, monthsFromYM } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const span = (y, m) => (y ? `${y}年` : "") + (m || !y ? `${m}か月` : "");

function update() {
  const pm = form.querySelector('input[name="pm"]:checked').value;
  $("#w-age").hidden = pm !== "age";
  $("#w-ym").hidden = pm !== "ym";
  $("#age-hint").hidden = pm !== "age";

  let months;
  if (pm === "age") {
    const cur = v("cur");
    const tgt = v("tgt");
    if (cur === "" || tgt === "") {
      setText("r-main", "—");
      setHTML("r-detail", "子どもの今の年齢と、必要になる年齢を入れてください。");
      return;
    }
    if (!Number.isInteger(cur) || !Number.isInteger(tgt) || cur < 0 || tgt < 0) {
      setText("r-main", "—");
      setHTML("r-detail", "年齢は0以上の整数で入れてください。");
      return;
    }
    months = monthsFromAges(cur, tgt);
  } else {
    const y = v("yy");
    const m = v("mm");
    if ((y !== "" && (!Number.isInteger(y) || y < 0)) || (m !== "" && (!Number.isInteger(m) || m < 0))) {
      setText("r-main", "—");
      setHTML("r-detail", "年・か月は0以上の整数で入れてください。");
      return;
    }
    months = monthsFromYM(y, m);
  }

  const input = { target: v("target"), saved: v("saved"), monthlyOther: v("other"), months };
  const r = calcTsumitate(input);
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.monthly));
  const rows = [
    `<dt>年額（毎月の積立額 × 12）</dt><dd>${yen(r.yearly)}</dd>`,
    `<dt>期間</dt><dd>${span(r.years, r.restMonths)}（${fmt(r.months)}か月）</dd>`,
    `<dt>目標額</dt><dd>${yen(r.target)}</dd>`,
    `<dt>今ある貯蓄</dt><dd>${yen(r.saved)}</dd>`,
  ];
  if (r.other > 0) {
    rows.push(`<dt>児童手当などでたまる額（${yen(r.other)} × ${fmt(r.months)}か月）</dt><dd>${yen(r.otherTotal)}</dd>`);
    rows.push(`<dt>積立＋児童手当などの月額の合計</dt><dd>${yen(r.totalMonthly)}</dd>`);
  }
  rows.push(`<dt>毎月の積立で足りない額</dt><dd>${yen(r.shortfall)}</dd>`);
  let teate = "";
  if (pm === "age" && v("tgt") >= 19 && r.other > 0) {
    const t = calcUntil18(input, v("cur"));
    teate = `<p class="note"><strong>児童手当は、18歳になった年度の3月までです。その先の分は入れないでください。</strong>上の額は、${r.years}年分をためる計算です。月額が児童手当だけなら、${t.teateYears > 0 ? `18歳までの${t.teateYears}年分で計算して` : "その分を足さずに計算して"}、毎月の積立額は ${yen(t.monthly)} です。</p>`;
  }
  const msg = r.covered ? `<p class="note">今ある貯蓄と児童手当などだけで目標額に届くため、追加の積立は要りません。</p>` : "";
  setHTML("r-detail", `${teate}<dl>${rows.join("")}</dl>${msg}<p class="note">利息なし（0%）の計算です。円未満は切り上げています。</p>`);
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { target: 10000, saved: 1000, other: 100 });
