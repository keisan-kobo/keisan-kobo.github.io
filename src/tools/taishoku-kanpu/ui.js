import { num, fmt, live, setText, setHTML, escapeHTML, $, $$ } from "/assets/common.js";
import { taishokuKanpu } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

// 例の値のまま残っている欄を知らせる（1つだけ書きかえた人の答えに、例の額が混ざらないように）
const EXAMPLE = { revenue: "支払金額", withheld: "源泉徴収税額", social: "社会保険料等の金額" };
const touched = new Set();
form.addEventListener("input", (e) => touched.add(e.target.id), true);

const STOP = {
  nenmatsu: "年末調整を受けた人は、所得税の精算がすんでいます。このページの計算は当てはまりません。",
  hoka: "給与のほかに所得がある人は、その所得も合わせて税額が決まるため、このページでは計算できません。",
  koujo: "住宅ローン控除・寄附金の控除・株の損失の繰越しは、このページの式に入っていません。",
  nendo: "このページは、2026年（令和8年）1〜12月に受けた給与だけを計算します。ほかの年は、控除の額が違います。",
  shukkoku: "2026年中に出国した人、亡くなった人の申告は、期限も計算も違います。税務署で確かめてください。",
};

function update() {
  const stops = $$('input[name="stop"]:checked').map((e) => STOP[e.value]);
  if (stops.length) {
    setText("r-main", "—");
    setHTML(
      "r-detail",
      `<ul>${stops.map((s) => `<li>${s}</li>`).join("")}</ul><p>申告が必要かや、戻る額は、国税庁の<a href="https://www.keisan.nta.go.jp/" rel="noopener">確定申告書等作成コーナー</a>か税務署で確かめてください。</p>`
    );
    return;
  }
  const r = taishokuKanpu({ revenue: v("revenue"), withheld: v("withheld"), social: v("social"), selfPaid: v("self-paid"), other: v("other") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  const left = Object.keys(EXAMPLE).filter((id) => !touched.has(id));
  const example =
    touched.size && left.length ? `<p><strong>${left.map((id) => EXAMPLE[id]).join("・")}は、例の額のままです。</strong>自分の源泉徴収票の額に書きかえてください。</p>` : "";
  let head = "";
  if (r.state === "pay") {
    setText("r-main", "—");
    head = `<p><strong>戻らず、納める側になる可能性があります。</strong>天引きされた額が、1年分の税額より ${yen(-r.diff)} 少ない計算です。入れた額を確かめ、国税庁の<a href="https://www.keisan.nta.go.jp/" rel="noopener">作成コーナー</a>で計算してください。</p>`;
  } else {
    setText("r-main", fmt(Math.max(0, r.diff)));
    if (r.state === "none") head = "<p><strong>所得税の天引きがないので、戻る所得税はありません。</strong></p>";
    else if (r.state === "refund" && r.tax === 0) head = "<p>1年分の所得税が0円なので、天引きされた分が全額戻る計算です。</p>";
  }
  setHTML(
    "r-detail",
    example +
      head +
      `<dl><dt>天引きされた所得税（源泉徴収税額）</dt><dd>${yen(r.withheld)}</dd>` +
      `<dt>1年分の所得税（復興特別所得税を含む）</dt><dd>${yen(r.tax)}</dd>` +
      `<dt>給与所得</dt><dd>${yen(r.income)}</dd>` +
      `<dt>引いた社会保険料</dt><dd>${yen(r.social + r.selfPaid)}</dd>` +
      `<dt>引いた基礎控除</dt><dd>${yen(r.basic)}</dd>` +
      (r.other ? `<dt>引いたほかの控除</dt><dd>${yen(r.other)}</dd>` : "") +
      `<dt>税率をかける額（課税所得）</dt><dd>${yen(r.taxable)}</dd></dl>` +
      (r.revenue > 8500000 ? '<p class="note">支払金額が850万円を超え、23歳未満の扶養親族や特別障害者の家族がいる人などは、給与所得がさらに減る控除（所得金額調整控除）があります。この計算には入っていません。</p>' : "") +
      '<p class="note"><strong>令和8年分（2026年の給与）</strong>で、年末調整を受けていない人の目安です。' +
      (r.state === "refund" ? "戻すには、自分で確定申告（還付申告）をします。2027年1月1日から2031年12月31日まで出せます。" : "") +
      "</p>"
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { revenue: 10000 }, { withheld: 100, social: 1000, "self-paid": 1000, other: 1000 });
