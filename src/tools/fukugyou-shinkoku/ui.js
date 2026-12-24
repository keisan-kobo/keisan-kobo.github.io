import { num, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { judge } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const titles = {
  yes: "所得税の確定申告が必要です",
  maybe: "確定申告が必要な可能性があります。税務署で確認してください",
  no: "所得税の確定申告は、原則不要です",
  refund: "副業分の申告は原則不要ですが、還付申告をするなら含めます",
};

function update() {
  const kind = form.querySelector('input[name="kind"]:checked').value;
  $("#two-box").hidden = kind !== "two";
  const r = judge({
    kind,
    revenue: v("revenue"),
    expense: v("expense"),
    sub: v("sub"),
    salaryTotal: v("total"),
    deductions: v("ded"),
    refund: $("#refund").checked,
    over20m: $("#over20m").checked,
    noWithholding: $("#nowh").checked,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", titles[r.verdict]);
  setHTML(
    "r-detail",
    `<ul>${r.reasons.map((s) => `<li>${escapeHTML(s)}</li>`).join("")}</ul>` +
      (r.residentNote
        ? `<p class="note">住民税の申告は別です。所得税の確定申告が不要でも、副業の所得があれば、お住まいの市区町村への住民税の申告が必要になるのが一般的です。</p>`
        : "") +
      `<p class="note">目安です。個別の事情で変わるため、迷ったら税務署や税理士に確認してください。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { revenue: 1000, sub: 1000, total: 10000, ded: 1000 });
