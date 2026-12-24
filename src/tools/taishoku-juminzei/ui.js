import { num, fmt, live, setText, setHTML, escapeHTML, yenSlip, $ } from "/assets/common.js";
import { remaining, nextYear } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

// 例の値のまま残っている欄を知らせる
const touched = new Set();
form.addEventListener("input", (e) => touched.add(e.target.id), true);
const example = (id, text) => (touched.size && !touched.has(id) ? `<p><strong>${text}</strong></p>` : "");

function now() {
  const r = remaining({ monthly: v("monthly"), month: $("#month").value });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.total));
  const WAY = {
    lump: "<p><strong>最後の給与や退職金から、まとめて引かれるのが原則です。</strong>5月31日までに払われる給与と退職金の合計が、残りの額より多いときは、本人の希望にかかわらず一括で引かれます。足りないときは、残りを納付書で払います。</p>",
    last: "<p><strong>5月の給与で、今の年度の分は払い終わります。</strong>次は、6月から始まる新しい年度の分です。</p>",
    choice: "<p><strong>会社に申し出れば、最後の給与や退職金から一括で引いてもらえます。</strong>申し出なければ、市区町村から届く納付書で、残りの納期に分けて払います。</p>",
  };
  setHTML(
    "r-detail",
    (r.months ? example("monthly", "月額は、例の12,500円のままです。自分の給与明細の額に書きかえてください。") : "") +
      (r.total > 0 || r.way === "last" ? WAY[r.way] : "") +
      `<dl><dt>残りの月数</dt><dd>${r.months > 1 ? `${r.month === 12 ? "翌1" : r.month + 1}月分〜${r.month >= 6 && r.month < 12 ? "翌" : ""}5月分の ${r.months}か月` : r.months ? "5月分の1か月" : "0か月"}</dd></dl>` +
      '<p class="note">退職する月の分まで、給与から引かれる前提です。退職後すぐ再就職するときは、新しい会社の給与から引く形に切り替えられることがあります。</p>'
  );
}

function next() {
  const stop = (html) => {
    setText("n-main", "—");
    setHTML("n-detail", html);
  };
  if ($("#has-other").checked) return stop("<p>給与のほかに所得がある人は、その所得も合わせて決まるため、このページでは計算できません。市区町村の試算ページか窓口で確かめてください。</p>");
  const slip = yenSlip("2026年の支払金額", num("revenue"), 10000);
  if (slip) return stop(`<p><strong>${escapeHTML(slip)}</strong></p>`);
  const r = nextYear({
    revenue: v("revenue"),
    social: v("social"),
    general: v("n-general"),
    specific: v("n-specific"),
    elderCohab: v("n-cohab"),
    elder: v("n-elder"),
    family: v("n-family"),
    other: v("other"),
    special: $("#special").checked,
  });
  if (!r.valid) return stop(escapeHTML(r.reason));
  const ex = example("revenue", "支払金額は、例の300万円のままです。2026年の源泉徴収票の額に書きかえてください。") +
    (r.socialHigh ? "<p><strong>社会保険料が、支払金額の半分を超えています。確かめてください。</strong>自分で払った国民健康保険・国民年金を足した額なら、このままで合っています。</p>" : "");
  const base = `<dt>給与所得</dt><dd>${yen(r.income)}</dd>`;
  if (r.state === "exempt") {
    setText("n-main", "0");
    setHTML("n-detail", ex + `<p><strong>かかりません。</strong>障害者・未成年者・寡婦・ひとり親で、合計所得が135万円以下の人は、住民税が非課税です（地方税法295条）。</p><dl>${base}</dl>`);
    return;
  }
  if (r.state === "varies") {
    setText("n-main", "—");
    setHTML(
      "n-detail",
      ex + `<p><strong>均等割（目安5,000円）がかかるかは、市区町村で違います。</strong>${r.shotokuwari ? `所得割は ${yen(r.shotokuwari)}です。` : "所得割は0円です。"}給与所得 ${yen(r.income)}は、かからない所と、かかる所がある額です。お住まいの市区町村で確かめてください。</p><dl>${base}</dl>`
    );
    return;
  }
  setText("n-main", fmt(r.total));
  if (r.state === "zero") {
    setHTML("n-detail", ex + `<p><strong>所得が、住民税がかからない線以下の計算です。</strong></p><dl>${base}</dl>`);
    return;
  }
  const pay =
    r.payments.length === 1
      ? `<dt>払い方の目安</dt><dd>6月に1回で ${yen(r.payments[0])}</dd>`
      : `<dt>1回目（6月ごろ）</dt><dd>${yen(r.payments[0])}</dd><dt>2〜4回目（8月・10月・翌1月ごろ）</dt><dd>${yen(r.payments[1])}ずつ</dd>`;
  setHTML(
    "n-detail",
    ex +
      `<dl>${pay}` +
      `<dt>うち所得割</dt><dd>${yen(r.shotokuwari)}</dd><dt>うち均等割</dt><dd>${yen(r.perCapita)}</dd>${base}` +
      `<dt>引いた社会保険料${r.socialIsEstimate ? "（支払金額の15%の目安）" : ""}</dt><dd>${yen(r.social)}</dd></dl>` +
      '<p class="note"><strong>住宅ローン控除・ふるさと納税・医療費控除は入っていません。</strong>ある人は、これより少なくなります。2027年6月に再就職先で働いていれば、納付書ではなく、給与から毎月引かれる形になることがあります。</p>' +
      ($("#special").checked ? '<p class="note">合計所得が135万円を超えるので、非課税にはなりません。障害者控除などの額は「ほかの所得控除」に入れてください。</p>' : "")
  );
}

// 円の欄に万円のつもりの小さい数：支払金額は上の next() で答えを止める。月額は聞くだけ（区切りは当サイトの目安）
function update() {
  now();
  next();
}
live(form, update, {}, { monthly: 500, social: 1000, other: 1000 });
