import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcMokuyasu } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

// 医学部・歯学部は6年。系統を「医歯系」にしたら在学年数も6にし、ほかに戻したら4に戻す（自分で6以外を入れたときは変えない）
let lastCat = $("#u-cat").value;
$("#u-cat").addEventListener("input", (e) => {
  const c = e.target.value;
  if (c === lastCat) return;
  if (c === "ika") $("#u-years").value = 6;
  else if (lastCat === "ika" && v("u-years") === 6) $("#u-years").value = 4;
  lastCat = c;
});

function update() {
  const mode = $("#u-mode").value;
  $("#w-cat").hidden = mode !== "private";
  $("#w-later").hidden = mode !== "private";
  $("#w-custom").hidden = mode !== "custom";
  $("#w-years").hidden = mode === "none";
  $("#w-living").hidden = mode === "none";

  const r = calcMokuyasu({
    age: v("age"),
    kindergarten: $("#st-kindergarten").value,
    elementary: $("#st-elementary").value,
    junior: $("#st-junior").value,
    high: $("#st-high").value,
    university: {
      mode,
      category: $("#u-cat").value,
      years: v("u-years"),
      firstYear: v("u-first"),
      laterYearly: mode === "private" ? v("u-later-p") : v("u-later"),
    },
    livingMonthly: v("living"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("rows", `<tr><td colspan="4">入力を確かめてください。</td></tr>`);
    setText("rows-note", "");
    return;
  }
  setText("r-title", r.hasAge ? "これから必要な額の目安（今年度の分を含む）" : "教育費の総額の目安");
  setText("r-main", fmt(r.hasAge ? r.remaining : r.total));
  const parts = [`<dt>幼稚園〜高校の合計</dt><dd>${yen(r.schoolTotal)}</dd>`];
  if (r.univ) parts.push(`<dt>大学の費用</dt><dd>${yen(r.univTotal)}</dd>`);
  if (r.living) parts.push(`<dt>大学の生活費・仕送り</dt><dd>${yen(r.livingTotal)}</dd>`);
  parts.push(`<dt>全期間の総額</dt><dd><strong>${yen(r.total)}</strong></dd>`);
  setHTML(
    "r-detail",
    `${mode === "private" && $("#u-cat").value === "ika" && r.univ.years < 6 ? `<p class="note"><strong>医学部・歯学部は6年です。</strong>いまは${r.univ.years}年で計算しています。在学年数を確かめてください。</p>` : ""}<dl>${parts.join("")}</dl><p class="note">調査の平均や標準額による目安です。家庭によって大きく異なります。</p>`
  );

  const rows = r.items.map(
    (i) =>
      `<tr><td>${escapeHTML(i.label)}（${i.choiceLabel}）</td><td class="num">${fmt(i.annual)} 円 × ${i.years} 年</td><td class="num">${fmt(i.subtotal)} 円</td><td class="num">${r.hasAge ? fmt(i.remaining) + " 円" : "—"}</td></tr>`
  );
  if (r.univ) {
    const u = r.univ;
    rows.push(
      `<tr><td>${escapeHTML(u.label)}</td><td class="num">初年度 ${fmt(u.first)} 円 ＋ ${fmt(u.later)} 円 × ${u.years - 1} 年${u.estimated ? "（目安）" : ""}</td><td class="num">${fmt(u.subtotal)} 円</td><td class="num">${r.hasAge ? fmt(u.remaining) + " 円" : "—"}</td></tr>`
    );
  }
  if (r.living) {
    rows.push(
      `<tr><td>大学の生活費・仕送り</td><td class="num">${fmt(r.living.monthly)} 円 × 12か月 × ${r.univ.years} 年</td><td class="num">${fmt(r.living.subtotal)} 円</td><td class="num">${r.hasAge ? fmt(r.living.remaining) + " 円" : "—"}</td></tr>`
    );
  }
  rows.push(
    `<tr><th>合計</th><td></td><th class="num">${fmt(r.total)} 円</th><th class="num">${r.hasAge ? fmt(r.remaining) + " 円" : "—"}</th></tr>`
  );
  setHTML("rows", rows.join(""));
  setText(
    "rows-note",
    r.univ && r.univ.estimated
      ? "私立大学の2年目以降は、初年度納付金の平均から入学料の平均を引いた額を毎年とした目安です。公式の2年目以降の平均ではありません。"
      : ""
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { "u-first": 1000, "u-later": 1000, "u-later-p": 1000, living: 1000 });
