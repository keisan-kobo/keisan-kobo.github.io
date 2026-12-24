import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { ikukyuKyufu, LIMITS } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";

function update() {
  const support = $("#support").checked;
  const sdaysRaw = num("sdays");
  const r = ikukyuKyufu({
    monthly: num("monthly"),
    days: num("days"),
    support,
    supportDays: Number.isNaN(sdaysRaw) ? undefined : sdaysRaw,
    netMonthly: num("net"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.unit67));
  const clampTxt = r.clamp === "max" ? "（上限で頭打ち）" : r.clamp === "min" ? "（下限に引き上げ）" : "";
  let html =
    `<dl><dt>休業開始時賃金日額</dt><dd>${yen(r.wageDaily)}${r.clamp ? `（計算上は ${yen(r.wageDailyRaw)}）${clampTxt}` : ""}</dd>` +
    `<dt>月額（181日目以降・30日分）</dt><dd>${yen(r.unit50)}</dd>` +
    `<dt>67%の期間（${fmt(r.firstDays)} 日）</dt><dd>約 ${yen(r.amount67)}</dd>` +
    `<dt>50%の期間（${fmt(r.afterDays)} 日）</dt><dd>約 ${yen(r.amount50)}</dd>` +
    (support ? `<dt>出生後休業支援給付金（${fmt(r.supportDays)} 日分）</dt><dd>約 ${yen(r.supportAmount)}</dd>` : "") +
    `<dt>総額の目安</dt><dd>約 ${yen(r.total)}</dd></dl>`;
  if (r.ratioToNet !== null) {
    html += `<p class="note">月額（67%）は、休業前の手取りの約 ${fmt(r.ratioToNet * 100, 0)}%です。` +
      (support ? `支援給付金の13%を加えた期間は約 ${fmt(r.ratioToNetWithSupport * 100, 0)}%です。` : "") +
      `</p>`;
  }
  if (support && r.days < 14) {
    html += `<p class="note">育休の日数が14日未満です。支援給付金は通算14日以上の育休が要件です。</p>`;
  }
  html += `<p class="note">目安です。適用額：${LIMITS.periodLabel}（毎年8月1日に改定）。賃金が支払われた場合の減額や受給要件は計算に入れていません。</p>`;
  setHTML("r-detail", html);
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { monthly: 10000 }, { net: 10000 });
