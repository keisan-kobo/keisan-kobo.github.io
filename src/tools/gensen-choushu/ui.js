import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { forward, reverse } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const rev = $("#mode").value === "rev";
  $("#box-fwd").hidden = rev;
  $("#box-rev").hidden = !rev;
  $("#box-basis").hidden = rev;
  const rate = Number($("#rate").value);
  $("#separate").disabled = rate === 0;
  const separate = $("#separate").value === "1";
  const r = rev
    ? reverse({ net: v("net"), rate, separate })
    : forward({ amount: v("amount"), basis: $("#basis").value, rate, separate });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td>入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-label", rev ? "請求する報酬額（税抜）の目安" : "源泉徴収税額（目安）");
  setText("r-main", fmt(rev ? r.excl : r.withholding));
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${b}</td></tr>`;
  let note = "";
  if (rev && !r.exact) {
    note = `<p class="note">消費税の端数の関係で、手取りをちょうど ${fmt(r.target)} 円にする報酬額はありません。最も近い額で、手取りは ${fmt(r.net)} 円（${r.diff > 0 ? "+" : ""}${r.diff} 円）です。</p>`;
  }
  setHTML(
    "r-detail",
    `<dl><dt>源泉徴収税額</dt><dd>${yen(r.withholding)}</dd><dt>手取り（振込額）</dt><dd>${yen(r.net)}</dd>` +
      `<dt>請求額（税込）に対する源泉徴収の割合</dt><dd>${r.effective.toFixed(2)}%</dd></dl>${note}` +
      `<p class="note">${r.consumption > 0 ? (r.separated ? "消費税を区分して書く前提で、税抜の報酬額を対象にしています。" : "消費税を含む税込の金額を対象にしています。") : ""}目安です。</p>` +
      `<p class="note"><strong>支払う人が、従業員に給料を払っていない個人のときは、源泉徴収はされません。</strong>受け取る側が会社（法人）のときも、引かれません。</p>`
  );
  setHTML(
    "tbl",
    row("報酬額（税抜）", fmt(r.excl)) +
      row("消費税（10%）", fmt(r.consumption)) +
      row("請求額（税込）", fmt(r.incl), true) +
      row("源泉徴収の対象とする金額", fmt(r.base)) +
      row("　うち100万円以下の部分（10.21%）", fmt(r.lowPart)) +
      row("　うち100万円を超える部分（20.42%）", fmt(r.highPart)) +
      row("源泉徴収税額", "− " + fmt(r.withholding), true) +
      row("手取り（振込額）", fmt(r.net), true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { amount: 500, net: 500 });
