import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { chintaiShoki } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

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
  setHTML(
    "r-detail",
    `<dl><dt>家賃の何か月分</dt><dd>約 ${fmt(r.months, 1)} か月分</dd>` +
      `<dt>うち敷金（戻る可能性あり）</dt><dd>${yen(r.refundable)}</dd>` +
      `<dt>戻らない費用（敷金以外）</dt><dd>${yen(r.total - r.refundable)}</dd>` +
      `<dt>仲介手数料の上限の参考</dt><dd>0.5か月分＋税 ${yen(r.brokerLimitHalf)} ／ 1か月分＋税 ${yen(r.brokerLimitFull)}</dd></dl>` +
      `<p class="note">目安です。見積書で各項目を確認してください。</p>`
  );
  setHTML(
    "rows",
    r.items.map((x) => `<tr><td>${escapeHTML(x.name)}</td><td class="num">${fmt(x.amount)} 円</td><td>${escapeHTML(x.note)}</td></tr>`).join("")
  );
}

live(form, update);
