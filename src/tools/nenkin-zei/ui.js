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
    pension: v("pension"),
    age65: form.querySelector('input[name="age"]:checked').value === "65",
    other: v("other"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="2">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.income));
  let judge;
  if (r.fileFree) judge = `<strong>確定申告は不要</strong>（公的年金等の収入が400万円以下で、他の所得が20万円以下）`;
  else {
    const why = [];
    if (!r.okPension) why.push("公的年金等の収入が400万円を超える");
    if (!r.okOther) why.push("他の所得が20万円を超える");
    judge = `<strong>確定申告不要制度は使えません</strong>（${why.join("、")}）。所得控除を引いて税金が残る人は、申告が必要です`;
  }
  setHTML(
    "r-detail",
    `<dl><dt>確定申告不要制度の判定</dt><dd>${judge}</dd>` +
      `<dt>公的年金等控除額</dt><dd>${yen(r.deduction)}（${r.age65 ? "65歳以上" : "65歳未満"}・他の所得 ${escapeHTML(r.band.name)}の区分）</dd>` +
      `<dt>他の所得とあわせた所得</dt><dd>${yen(r.total)}（雑所得＋他の所得。所得控除を引く前）</dd></dl>` +
      (r.fileFree
        ? `<p class="note">申告が不要でも、医療費控除などで税金を取り戻したいときは、確定申告ができます。住民税の申告は別に必要になる場合があります。</p>`
        : "") +
      `<p class="note">令和8年分の目安です。</p>`
  );
  const row = (a, b, strong) => `<tr><td>${strong ? "<strong>" + a + "</strong>" : a}</td><td class="num">${b}</td></tr>`;
  setHTML(
    "tbl",
    row("公的年金等の収入金額", fmt(r.pension)) +
      row("公的年金等控除額", "− " + fmt(r.deduction)) +
      row("公的年金等に係る雑所得", fmt(r.income), true) +
      row("他の所得（公的年金等以外）", fmt(r.other)) +
      row("合計（所得控除の前）", fmt(r.total), true)
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { pension: 3000 }, { other: 1000 });
