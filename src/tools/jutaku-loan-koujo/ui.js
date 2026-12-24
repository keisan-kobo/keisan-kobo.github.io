import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimate, limitOf, KINDS, RESIDENT_ADD_UNTIL } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";
const man = (n) => fmt(n / 10000) + "万円";

function update() {
  const year = Number($("#year").value);
  const used = $("#used").value === "1";
  const kind = $("#kind").value;

  // 経過措置のチェックは、必要なときだけ出す
  const needTrans = !used && (kind === "other" || (kind === "eco" && year >= 2028));
  $("#trans-box").hidden = !needTrans;
  if (needTrans) {
    $("#trans-label").textContent =
      kind === "other"
        ? "令和5年末までに建築確認を受けた、または令和6年6月末までに建築された（経過措置）"
        : "令和9年末までに建築確認を受けた、または令和10年6月末までに建築された（経過措置）";
  }
  $("#income-box").hidden = year > RESIDENT_ADD_UNTIL; // 2025年までの入居だけ、住民税の上限の計算に使う
  const transitional = needTrans && $("#trans").checked;

  const r = estimate({
    year,
    used,
    kind,
    young: $("#young").checked,
    transitional,
    balance: v("balance"),
    repay: v("repay"),
    incomeTax: v("itax"),
    taxable: v("taxable"),
    income: Number($("#income").value),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="7">入力を確かめてください。</td></tr>`);
    return;
  }
  if (!r.eligible) {
    setText("r-main", "対象外");
    setHTML("r-detail", `<p>${escapeHTML(r.note)}</p><p class="note">経過措置に当たるかどうかなど、個別の条件は国税庁の案内で確認してください。</p>`);
    setHTML("tbl", `<tr><td colspan="7">対象外のため、表はありません。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.total));
  const young = $("#young").checked && limitOf({ year, kind, used, young: false, transitional }).limit !== r.limit;
  setHTML(
    "r-detail",
    (v("itax") === "" ? `<p><strong>所得税額が空欄なので、0円として計算しています。</strong>控除を引く前の所得税額を入れてください。</p>` : "") +
    `<dl><dt>${escapeHTML(KINDS[kind])}（${used ? "中古" : "新築"}・${year}年入居）</dt><dd>借入限度額 ${man(r.limit)}${young ? "（子育て世帯等の上乗せ後）" : ""}・控除期間 ${r.years} 年</dd>` +
      `<dt>1年に引ける最大額（限度額×0.7%）</dt><dd>${yen(r.maxPerYear)}</dd>` +
      `<dt>所得税から引ける合計</dt><dd>約 ${yen(r.totalIncome)}</dd>` +
      `<dt>住民税から引ける合計（1年の上限 ${yen(r.residentCap)}）</dt><dd>約 ${yen(r.totalResident)}</dd>` +
      `<dt>使いきれない分</dt><dd>${yen(r.totalLost)}</dd></dl>` +
      (r.residentAdd > 0 ? `<p class="note">住民税の上限は、課税総所得金額等に${man(r.residentAdd)}を足してから5%をかけています（2025年までに入居した人の計算）。</p>` : "") +
      (r.note ? `<p class="note">${escapeHTML(r.note)}</p>` : "") +
      (young || !$("#young").checked
        ? ""
        : `<p class="note">この区分では、子育て世帯等の上乗せはありません。</p>`) +
      (!used && year >= 2028
        ? `<p class="note"><strong>土砂災害特別警戒区域などの災害レッドゾーンに建てる新築は、2028年以後の入居では対象外です</strong>（建てかえ・中古・リフォームは対象）。</p>`
        : "") +
      `<p class="note">毎年同じ所得税額・課税所得と仮定した目安です。合計所得金額2,000万円以下・床面積50㎡以上が前提です。</p>`
  );
  setHTML(
    "tbl",
    r.rows
      .map(
        (x) =>
          `<tr><td>${x.year}年</td><td class="num">${fmt(x.balance)}</td><td class="num">${fmt(x.base)}</td><td class="num">${fmt(x.full)}</td><td class="num">${fmt(x.fromIncome)}</td><td class="num">${fmt(x.fromResident)}</td><td class="num">${fmt(x.lost)}</td></tr>`
      )
      .join("") +
      `<tr><td><strong>合計</strong></td><td></td><td></td><td class="num"><strong>${fmt(r.rows.reduce((s, x) => s + x.full, 0))}</strong></td><td class="num"><strong>${fmt(r.totalIncome)}</strong></td><td class="num"><strong>${fmt(r.totalResident)}</strong></td><td class="num"><strong>${fmt(r.totalLost)}</strong></td></tr>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { balance: 10000 }, { repay: 1000, itax: 1000, taxable: 3000 });
