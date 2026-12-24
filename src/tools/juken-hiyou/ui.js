import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { jukenHiyou } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const ky = form.querySelector('input[name="ky"]:checked').value;
  $("#kview").disabled = ky === "none";
  const r = jukenHiyou({
    kyotsu: ky,
    kyotsuView: $("#kview").checked,
    publicCount: v("pc"),
    publicFee: v("pf"),
    privateCount: v("rc"),
    privateFee: v("rf"),
    trips: v("tr"),
    tripCost: v("tc"),
    nights: v("ng"),
    nightCost: v("nc"),
    deferFee: v("df"),
    other: v("ot"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("rows", `<tr><td colspan="3">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.total));
  setHTML(
    "r-detail",
    `<dl><dt>検定料・受験料の合計</dt><dd>${yen(r.examFees)}（${fmt(r.count)} 回分）</dd>` +
      `<dt>交通費・宿泊費・入学金など</dt><dd>${yen(r.otherCosts)}</dd></dl>` +
      `<p class="note">目安です。受験料は志望校の募集要項で確認してください。入学後の費用は含みません。</p>`
  );
  setHTML(
    "rows",
    r.items.map((x) => `<tr><td>${escapeHTML(x.name)}</td><td class="num">${fmt(x.amount)} 円</td><td>${escapeHTML(x.note)}</td></tr>`).join("")
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { pf: 100, rf: 100, tc: 100, nc: 100, df: 1000, ot: 100 });
