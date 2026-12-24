import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { chintaiShoki, nextMonthFirst } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

// 入居日の初めの値は来月の1日（ブラウザの日付。外部には送らない）
$("#movein").value = nextMonthFirst(new Date());

function update() {
  const r = chintaiShoki({
    rent: v("rent"),
    mgmt: v("mgmt"),
    depositMonths: v("dep"),
    keyMonths: v("key"),
    broker: form.querySelector('input[name="br"]:checked').value,
    moveIn: $("#movein").value,
    advance: $("#adv").checked,
    guaranteePct: v("gp"),
    insurance: v("ins"),
    keyFee: v("keyfee"),
    other: v("other"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("rows", `<tr><td colspan="3">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.total));
  const half = form.querySelector('input[name="br"]:checked').value === "half";
  const first = $("#movein").value.endsWith("-01");
  const two = $("#adv").checked && first;
  const mid = !$("#adv").checked && $("#movein").value !== "" && !first;
  setHTML(
    "r-detail",
    `<dl><dt>家賃の何か月分</dt><dd>約 ${fmt(r.months, 1)} か月分</dd>` +
      `<dt>うち敷金（戻る可能性あり）</dt><dd>${yen(r.refundable)}</dd>` +
      `<dt>戻らない費用（敷金以外）</dt><dd>${yen(r.total - r.refundable)}</dd>` +
      `<dt>仲介手数料の上限の参考</dt><dd>0.5か月分＋税 ${yen(r.brokerLimitHalf)} ／ 1か月分＋税 ${yen(r.brokerLimitFull)}</dd></dl>` +
      (two ? `<p class="note">1日からの入居なので、入居月の1か月分と翌月分の、合わせて2か月分の家賃が入っています。翌月分を前払いしないときは「前家賃」のチェックを外してください。</p>` : "") +
      (mid ? `<p class="note">月の途中からの入居です。翌月分の家賃も請求される場合は「前家賃」にチェックを入れてください（${yen(r.monthly)} 増えます）。</p>` : "") +
      `<p>引越し代・家具家電は入っていません。${half ? `仲介手数料が1か月分なら、あと ${yen(r.brokerLimitFull - r.brokerLimitHalf)}（家賃×0.55）増えます。` : ""}</p>` +
      `<p class="note">目安です。見積書で各項目を確認してください。</p>`
  );
  setHTML(
    "rows",
    r.items.map((x) => `<tr><td>${escapeHTML(x.name)}</td><td class="num">${fmt(x.amount)} 円</td><td>${escapeHTML(x.note)}</td></tr>`).join("")
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { rent: 10000 });
