import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { anbun, ratioByArea, ratioByHours } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  // 補助計算
  const ar = ratioByArea(v("a-biz"), v("a-all"));
  setText("area-out", Number.isNaN(ar) ? "面積比：面積を確かめてください（仕事の部屋は全体以下）。" : `面積比：${fmt(ar, 1)}%（家賃・光熱費の事業割合の目安）`);
  const hr = ratioByHours(v("h-biz"), v("h-all"));
  setText("hour-out", Number.isNaN(hr) ? "時間比：時間を確かめてください（合計は24時間以内）。" : `時間比：${fmt(hr, 1)}%（電気・通信費の事業割合の目安）`);

  const r = anbun({
    months: v("months"),
    items: [
      { name: "家賃", monthly: v("m-rent"), ratio: v("r-rent") },
      { name: "電気代・ガス・水道", monthly: v("m-elec"), ratio: v("r-elec") },
      { name: "通信費", monthly: v("m-comm"), ratio: v("r-comm") },
      { name: "その他", monthly: v("m-other"), ratio: v("r-other") },
    ],
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="5">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.bizAnnual));
  const rate = r.annual > 0 ? ((r.bizAnnual / r.annual) * 100).toFixed(1) : "0.0";
  setHTML(
    "r-detail",
    `<dl><dt>経費にできる額（月額の合計）</dt><dd>約 ${yen(r.bizMonthly)}</dd>` +
      `<dt>支払った額（年額、${r.months}か月分）</dt><dd>${yen(r.annual)}</dd>` +
      `<dt>経費にならない私用の分</dt><dd>${yen(r.privateAnnual)}（全体の ${(100 - rate).toFixed(1)}%）</dd></dl>` +
      `<p class="note">目安です。割合には説明できる根拠が必要です。</p>` +
      `<p class="note"><strong>会社員などの在宅勤務の家賃・電気代・通信費は、経費にできません。</strong>このページは、事業や副業（事業所得・雑所得など）の支出を分けるためのものです。</p>`
  );
  setHTML(
    "tbl",
    r.rows
      .map((x) => `<tr><td>${escapeHTML(x.name)}</td><td class="num">${fmt(x.monthly)}</td><td class="num">${fmt(x.ratio, 1)}%</td><td class="num">${fmt(x.bizMonthly)}</td><td class="num">${fmt(x.bizAnnual)}</td></tr>`)
      .join("") +
      `<tr><td><strong>合計</strong></td><td class="num">${fmt(r.totalMonthly)}</td><td class="num">${rate}%</td><td class="num"><strong>${fmt(r.bizMonthly)}</strong></td><td class="num"><strong>${fmt(r.bizAnnual)}</strong></td></tr>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { "m-rent": 1000 }, { "m-elec": 100, "m-comm": 100 });
