import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimateTedori } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = estimateTedori({
    revenue: v("revenue"),
    bonus: v("bonus"),
    bonusCount: v("bonus-count"),
    age: v("age"),
    dependents: v("deps"),
    pref: $("#pref").value,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="2">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.takeHome));
  // 150万円未満は当サイトの目安。社会保険に入らない人や、月の額を入れた人が多い
  const low = r.revenue < 1500000 ? `<p>健康保険・厚生年金に入っている会社員の計算です。家族の扶養に入っていて保険料がかからない人は、実際より少なく出ます。国民健康保険・国民年金を自分で払う人には使えません。金額は1年分を円で入れてください。</p>` : "";
  setHTML(
    "r-detail",
    low +
    (r.perCapitaState === "varies" ? "<p>この年収では、住民税の均等割（目安5,000円）がかかるかが市区町村で違います。上の額には入れていません。</p>" : "") +
    `<dl><dt>月の手取り（年収の手取り÷12）</dt><dd>約 ${yen(r.monthly)}</dd>` +
      `<dt>手取りの割合</dt><dd>額面の約 ${(r.ratio * 100).toFixed(1)}%</dd>` +
      `<dt>社会保険料・税の合計</dt><dd>約 ${yen(r.revenue - r.takeHome)}</dd></dl>` +
      `<p class="note">令和8年度の料率による目安です。標準報酬月額は ${fmt(r.std)} 円として計算しています。</p>` +
      (num("bonus") > 0 ? `<p class="note">賞与があるので、毎月の振込は「月の手取り」より少なくなります。</p>` : "") +
      (num("age") >= 65 ? `<p class="note">65歳以上の介護保険料は、市区町村に別に納めるため、この計算に入っていません。</p>` : "")
  );
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${b}</td></tr>`;
  setHTML(
    "tbl",
    row("額面年収", fmt(r.revenue)) +
      row(`健康保険料（料率 ${r.healthRate.toFixed(2)}%の半分${r.careApplies ? "・介護込み" : ""}）`, "− " + fmt(r.health)) +
      row("厚生年金保険料（18.3%の半分）", "− " + fmt(r.pension)) +
      row("雇用保険料（0.5%）", "− " + fmt(r.employment)) +
      row("社会保険料の合計", "− " + fmt(r.social), true) +
      row("所得税（復興特別所得税などを含む）", "− " + fmt(r.incomeTax)) +
      row("住民税", "− " + fmt(r.residentTax)) +
      row("手取り年収", fmt(r.takeHome), true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { revenue: 10000 }, { bonus: 1000 });
