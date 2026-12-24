import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { estimate } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const r = estimate({
    gainWithheld: v("g1"),
    gainOther: v("g2"),
    dividend: v("div"),
    dividendInAccount: $("#inacc").checked,
    carry: v("carry"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="2">入力を確かめてください。</td></tr>`);
    return;
  }
  const d = r.totalDiff;
  setText("r-label", d >= 0 ? "確定申告で取り戻せる額（所得税＋住民税）の目安" : "確定申告で追加で納める額（所得税＋住民税）の目安");
  setText("r-main", fmt(Math.abs(d)));
  const sign = (n) => (n >= 0 ? `取り戻せる ${yen(n)}` : `追加で納める ${yen(-n)}`);
  setHTML(
    "r-detail",
    (d > 0
      ? `<p class="note"><strong>申告すると、源泉徴収ありの口座の利益も合計所得に入ります</strong>（繰越控除の前の額）。扶養に入っている人、国民健康保険の人は、扶養から外れたり保険料が上がったりすることがあるので、先に確かめてください。</p>`
      : "") +
    `<dl><dt>申告した場合の税額</dt><dd>${yen(r.tax.total)}（所得税 ${fmt(r.tax.income)} 円＋住民税 ${fmt(r.tax.resident)} 円）</dd>` +
      `<dt>すでに源泉徴収された額</dt><dd>${yen(r.withheld.total)}</dd>` +
      `<dt>所得税の分</dt><dd>${sign(r.incomeDiff)}</dd>` +
      `<dt>住民税の分</dt><dd>${sign(r.residentDiff)}（住民税は市区町村で精算されます）</dd>` +
      `<dt>翌年以後に繰り越せる損失</dt><dd>${yen(r.carryOut)}（繰り越すには、損失が出た年に申告が必要${r.carry > 0 && r.carryOut > 0 ? "。3年前の年の損の残りは、今年分が最後で、翌年には繰り越せません" : ""}）</dd></dl>` +
      `<p class="note">目安です。NISA の取引、配当控除・総合課税の選択は含みません。</p>`
  );
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${b}</td></tr>`;
  setHTML(
    "tbl",
    row("譲渡損益（特定口座・源泉あり）", fmt(r.g1)) +
      row("譲渡損益（源泉なし・一般口座）", fmt(r.g2)) +
      row("配当・分配金（申告分離で申告）", fmt(r.d)) +
      row("損益通算後の合計", fmt(r.pool), true) +
      row("繰越損失の控除", "− " + fmt(Math.min(r.carry, Math.max(0, r.pool)))) +
      row("課税対象の金額", fmt(r.taxable), true) +
      row("所得税（15.315%）", fmt(r.tax.income)) +
      row("住民税（5%）", fmt(r.tax.resident)) +
      row("税額の合計", fmt(r.tax.total), true) +
      row("源泉徴収された額", fmt(r.withheld.total))
  );
}

live(form, update);
