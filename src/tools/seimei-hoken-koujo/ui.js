import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimateLife } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = estimateLife({
    newGeneral: v("ng"),
    newCare: v("nc"),
    newPension: v("np"),
    oldGeneral: v("og"),
    oldPension: v("op"),
    child: $("#child").checked,
    revenue: v("rev"),
    taxable: v("taxable"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="2">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.tax));
  let html = `<dl><dt>住民税</dt><dd>合計7万円までです。計算方法はお住まいの市区町村の案内で確認してください</dd>`;
  if (r.saving) {
    html += `<dt>所得税の節税額の目安</dt><dd>約 ${yen(r.saving.incomeTaxSaving)}（所得税のみ。復興特別所得税込み）</dd>`;
  }
  html += `</dl>`;
  if (r.taxCapped) html += `<p class="note">所得税は合計12万円が上限のため、区分の合計（${yen(r.sumTax)}）より小さくなっています。</p>`;
  if (r.bothOldNew) html += `<p class="note">新制度と旧制度の両方がある区分は、国税庁の表のとおり、旧契約の保険料が6万円超かどうかで計算を分けています。</p>`;
  if (r.bothChild) html += `<p class="note">一般の生命保険料は、23歳未満の扶養親族がいるため、旧契約の額にかかわらず、新制度と旧制度の控除額を足しています（最高6万円）。</p>`;
  if (!r.child && r.input.ng > 20000) html += `<p class="note">23歳未満の扶養親族がいる人は、上のチェックを入れてください。控除がこの額より多くなることがあります。</p>`;
  if (!r.saving) html += `<p class="note">節税額を出すには、給与の年収か課税所得を入れてください。</p>`;
  setHTML("r-detail", html);
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${fmt(b)}</td></tr>`;
  setHTML(
    "tbl",
    row("一般の生命保険料", r.general.tax) +
      row("介護医療保険料", r.care.tax) +
      row("個人年金保険料", r.pension.tax) +
      row("3区分の合計", r.sumTax) +
      row("控除額（上限適用後）", r.tax, true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { rev: 10000 }, { ng: 100, nc: 100, np: 100, og: 100, op: 100, taxable: 3000 });
