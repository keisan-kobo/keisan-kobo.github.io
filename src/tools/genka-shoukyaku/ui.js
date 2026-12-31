import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { depreciate, under10In } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";
const bun = (y) => `令和${y - 2018}年分（${y}年）`;

// 10万円未満：分けて償却しない。使い始めた年に全額
function underTenDetail(r, showYear) {
  const other = r.year === showYear ? "" : `<p class="note">この物は、${r.year}年分の経費${r.year < showYear ? "でした" : "になります"}。${showYear}年分の経費にはなりません。</p>`;
  return (
    `<dl><dt>${r.year}年分（使い始めた年）に経費にする額</dt><dd>${yen(r.under10.expense)}</dd>` +
    `<dt>事業で使う割合</dt><dd>${fmt(r.ratio, 1)}%</dd></dl>` +
    `<p class="note"><strong>10万円未満の物は、使い始めた年に全額を経費にします。</strong>何年かに分ける償却はしません。目安です。</p>${other}`
  );
}

function update() {
  const sel = $("#life-sel").value;
  $("#life-box").hidden = sel !== "custom";
  const life = sel === "custom" ? v("life") : Number(sel);
  const r = depreciate({
    price: v("price"),
    year: v("year"),
    month: Number($("#month").value),
    life,
    ratio: v("ratio"),
    intangible: "soft" in $("#life-sel").selectedOptions[0].dataset,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("r-options", "");
    setHTML("tbl", `<tr><td colspan="5">入力を確かめてください。</td></tr>`);
    return;
  }
  const n = r.normal;
  const t = n.forTarget;
  const t2 = n.forNext;
  const line = (x) => (x ? `${yen(x.expense)}（${x.months}か月分${r.ratio < 100 ? `、事業割合をかける前は ${yen(x.dep)}` : ""}）` : "なし（その年に償却はありません）");
  setText("r-year", bun(r.showYear));
  setText("r-main", r.underTen ? fmt(under10In(r, r.showYear)) : t ? fmt(t.expense) : "0");
  setHTML(
    "r-detail",
    r.underTen ? underTenDetail(r, r.showYear) : `<dl><dt>償却率（定額法）</dt><dd>${n.rate.toFixed(3)}（耐用年数 ${r.life} 年）</dd>` +
      `<dt>年間の償却費（満年分）</dt><dd>${yen(n.annual)}</dd>` +
      `<dt>${bun(r.showYear)}に経費にできる額</dt><dd>${line(t)}</dd>` +
      `<dt>${bun(r.showYear + 1)}に経費にできる額</dt><dd>${line(t2)}</dd>` +
      `<dt>事業で使う割合</dt><dd>${fmt(r.ratio, 1)}%</dd></dl>` +
      `<p class="note">この金額は通常の定額法の場合です。下の区分で、全額を一度に経費にできる場合もあります。目安です。</p>`
  );

  const L = [];
  if (r.underTen) {
    L.push(
      `<li><strong>10万円未満：全額を使い始めた年（${r.year}年）の必要経費にします。</strong>経費にする額は ${yen(r.under10.expense)}（事業割合を反映）です。</li>`
    );
  } else {
    if (r.lumpOk) {
      const rows = r.lump.rows.map((x) => `${x.year}年 ${yen(x.expense)}`).join("、");
      L.push(`<li><strong>一括償却資産（3年均等）を選べます：</strong>${rows}。</li>`);
    }
    if (r.specialOk) {
      L.push(
        `<li><strong>青色申告の少額の特例を使えるかもしれません：</strong>${r.year}年に ${yen(r.special.expense)} を全額経費にできます（青色申告などの要件を満たす場合。年間合計300万円まで。一括償却資産とは併用不可）。この資産の上限は ${fmt(r.specialLimit.limit / 10000)}万円未満です（使い始めた日ではなく、取得した日で決まります）。</li>`
      );
    } else if (r.price >= 100000) {
      L.push(
        r.specialLimit.expired
          ? `<li>少額の特例は、令和11年3月31日までに取得・使用したものが対象のため、この年月には使えません。</li>`
          : `<li>少額の特例の上限（${fmt(r.specialLimit.limit / 10000)}万円未満）を超えているため、特例は使えません。</li>`
      );
    }
    L.push(
      `<li><strong>通常の定額法：</strong>上の償却表のとおり、${n.rows.length} 年にわたって経費にします。${r.showYear}年分は ${t ? yen(t.expense) : "なし"}、${r.showYear + 1}年分は ${t2 ? yen(t2.expense) : "なし"} です。</li>`
    );
  }
  setHTML("r-options", `<ul>${L.join("")}</ul><p class="small">取得価額 ${yen(r.price)}。どの方法を選べるかは要件しだいです。迷ったら税務署や税理士に確認してください。</p>`);

  if (r.underTen) {
    setHTML("tbl", `<tr><td colspan="5">10万円未満の物は、全額を使い始めた年の経費にするため、償却表はありません。</td></tr>`);
    return;
  }
  const rows = n.rows
    .map(
      (x) =>
        `<tr${x.year === r.showYear || x.year === r.showYear + 1 ? ' style="font-weight:bold"' : ""}><td>${x.year}年</td><td class="num">${x.months}</td><td class="num">${fmt(x.dep)}</td><td class="num">${fmt(x.expense)}</td><td class="num">${fmt(x.end)}</td></tr>`
    )
    .join("");
  setHTML("tbl", rows);
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { price: 1000 });
