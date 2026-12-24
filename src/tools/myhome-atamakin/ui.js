import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcAtamakin, DEFAULT_COST_RATE } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const radio = (name) => form.querySelector(`input[name="${name}"]:checked`).value;
const span = (y, m) => (y ? `${y}年` : "") + (m || !y ? `${m}か月` : "");

function fail(msg) {
  setText("r-main", "—");
  setHTML("r-detail", escapeHTML(msg));
}

function update() {
  const kind = radio("kind");
  const downMode = radio("dm");
  $("#w-rate").hidden = downMode !== "rate";
  $("#w-amount").hidden = downMode !== "amount";
  $("#costRate").placeholder = `初期値 ${DEFAULT_COST_RATE[kind]}`;
  $("#cost-default").textContent = `${DEFAULT_COST_RATE[kind]}％`;

  const y = v("yy");
  const m = v("mm");
  if ((y !== "" && (!Number.isInteger(y) || y < 0)) || (m !== "" && (!Number.isInteger(m) || m < 0))) {
    return fail("年・か月は0以上の整数で入れてください。");
  }
  const months = (y === "" ? 0 : y) * 12 + (m === "" ? 0 : m);

  const r = calcAtamakin({
    price: v("price"),
    downMode,
    downRate: v("downRate"),
    downAmount: v("downAmount"),
    kind,
    costRate: v("costRate"),
    costEstimate: v("costEstimate"),
    moving: v("moving"),
    furniture: v("furniture"),
    reserve: v("reserve"),
    saved: v("saved"),
    months,
    bonus: v("bonus"),
    bonusTimes: v("bonusTimes"),
  });
  if (!r.valid) return fail(r.reason);

  setText("r-main", fmt(r.monthly));
  const costLabel =
    r.costSource === "estimate"
      ? "諸費用（見積額）"
      : `諸費用（物件価格 × ${fmt(r.costRate, 2)}％${r.costSource === "default" ? "・目安の初期値" : ""}）`;
  const downLabel = r.downMode === "rate" ? `頭金（物件価格 × ${fmt(r.downRate, 2)}％）` : `頭金（物件価格の ${fmt(r.downRate, 1)}％）`;
  const rows = [
    `<dt>毎月の積立額 × 12（年額）</dt><dd>${yen(r.yearly)}</dd>`,
    `<dt>期間</dt><dd>${span(r.years, r.restMonths)}（${fmt(r.months)}か月）</dd>`,
    `<dt><strong>必要な自己資金</strong></dt><dd><strong>${yen(r.required)}</strong></dd>`,
    `<dt>├ ${downLabel}</dt><dd>${yen(r.down)}</dd>`,
    `<dt>├ ${costLabel}</dt><dd>${yen(r.cost)}</dd>`,
    `<dt>├ 引越し費用</dt><dd>${yen(r.moving)}</dd>`,
    `<dt>├ 家具・家電</dt><dd>${yen(r.furniture)}</dd>`,
    `<dt>└ 予備費</dt><dd>${yen(r.reserve)}</dd>`,
    `<dt>今の貯金</dt><dd>${yen(r.saved)}</dd>`,
  ];
  if (r.bonusTotal > 0) {
    rows.push(`<dt>ボーナス時の上乗せ（${yen(r.bonus)} × ${fmt(r.bonusN)}回）</dt><dd>${yen(r.bonusTotal)}</dd>`);
  }
  rows.push(`<dt>毎月の積立で足りない額</dt><dd>${yen(r.shortfall)}</dd>`);
  rows.push(`<dt>借入の目安額（物件価格 − 頭金・参考）</dt><dd>${yen(r.borrow)}</dd>`);
  const msg = r.covered ? `<p class="note">今の貯金とボーナス時の上乗せだけで必要な自己資金に届くため、追加の積立は要りません。</p>` : "";
  setHTML(
    "r-detail",
    `<dl>${rows.join("")}</dl>${msg}<p class="note">借入の目安額は参考表示です。審査や借入可能額ではありません。利息なし（0%）の計算で、円未満は切り上げています。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { price: 10000 }, { downAmount: 1000, costEstimate: 1000, moving: 1000, furniture: 1000, reserve: 1000, saved: 1000, bonus: 1000 });
