import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { shitsugyouTeate, wageUnitOdd, LIMITS } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";
const nz = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? 0 : n;
};

// 離職日の初期値は今日（ブラウザの日付。外部には送らない）
const now = new Date();
$("#leave").value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

function update() {
  const mode = form.querySelector('input[name="mode"]:checked').value;
  $("#wage-label").textContent =
    mode === "month" ? "離職前6か月の月給の平均（税金・保険料を引く前）" : "離職前6か月の賃金の合計（税金・保険料を引く前）";
  const reason = $("#reason").value;
  const konnanWhy = $("#konnanWhy").value;
  $("#konnan-wrap").hidden = reason !== "konnan";
  $("#jiko-wrap").style.display = (reason === "konnan" ? konnanWhy : reason) === "jiko" ? "" : "none";
  const wage = num("wage");
  const wage6 = mode === "month" ? wage * 6 : wage;
  const r = shitsugyouTeate({
    wage6,
    age: num("age"),
    months: nz("years") * 12 + nz("months"),
    reason,
    konnanWhy,
    jikoCount: Number($("#jikoCount").value),
    leaveDate: $("#leave").value,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  const WHO = `<p class="note">すぐに働ける状態で仕事を探す人が対象です。病気・けが、妊娠・出産・育児、定年後の休養、家事専念などで働けない間は受け取れません。雇用保険に入っていない人（会社の役員など）も対象外です。</p>`;
  const total = nz("years") * 12 + nz("months");
  const COUNT = "賃金の支払いの基礎になった日が11日以上（または80時間以上）ある月だけを1か月と数えます。";
  if (!r.eligible) {
    // 資格がない見込みなら、金額は出さない
    setText("r-main", "—");
    setHTML(
      "r-detail",
      `<p><strong>加入${fmt(total)}か月では足りないため、このままでは受け取れない見込みです</strong>（離職前${r.needMonths === 6 ? 1 : 2}年間に${r.needMonths}か月以上）。前の勤め先の期間を合わせられることがあるので、ハローワークで確かめてください。</p>` +
        (r.needMonths === 12 && total >= 6 ? `<p><strong>倒産・解雇（重責解雇を除く）、希望したのに更新されなかった、病気・妊娠出産育児・介護・通えなくなったなどの理由で辞めた人は、離職前1年間に6か月以上で受け取れます。</strong>${reason === "konnan" ? "辞めた理由" : "離職理由"}を選び直してください。</p>` : "") +
        `<p class="note">${COUNT}離職前に病気・けが・出産・育児などで30日以上賃金がなかった人は、数える期間が最長4年まで延びることがあります。</p>` + WHO
    );
    return;
  }
  setText("r-main", fmt(r.benefitDaily));
  let limit = "なし（待期7日間のあとから支給の対象）";
  if (r.limitMonths) limit = `${r.limitMonths}か月（待期7日間のあと）`;
  const clampTxt =
    r.clamp === "wageMax"
      ? "（上限で頭打ち）"
      : r.clamp === "wageMin"
        ? "（下限に引き上げ）"
        : "";
  const unit = mode === "month" ? "円・1か月分" : "円・6か月の合計";
  let html =
    (wageUnitOdd(wage6) ? `<p><strong>単位を確かめてください（${unit}）。</strong>合っていれば、このままで大丈夫です。</p>` : "") +
    WHO +
    `<dl><dt>賃金日額</dt><dd>${yen(r.wageDaily)}${r.clamp ? `　→ 計算に使う額 ${yen(r.wageApplied)}${clampTxt}` : ""}</dd>` +
    `<dt>基本手当日額</dt><dd>${yen(r.benefitDaily)}（賃金日額の約 ${fmt(r.rate * 100, 1)}%）</dd>` +
    (r.koushinAssumed
      ? `<dt>所定給付日数</dt><dd>2027年3月31日までの離職なら ${fmt(r.days)} 日<br>それより後の離職なら ${fmt(r.daysIfLater)} 日</dd>`
      : `<dt>所定給付日数</dt><dd>${fmt(r.days)} 日（${escapeHTML(r.table)}の表）</dd>`) +
    `<dt>総額の目安（全日数をもらった場合）</dt><dd>約 ${yen(r.total)}</dd>` +
    `<dt>4週間（28日）分の目安</dt><dd>約 ${yen(r.per28)}</dd>` +
    `<dt>給付制限</dt><dd>${limit}</dd></dl>`;
  if (r.outOfPeriod) {
    html += `<p class="note">離職日が、このツールの金額の適用期間（${LIMITS.periodLabel}）の外です。上限額・下限額は離職日の年度の改定額に変わります。</p>`;
  }
  if (r.koushinAssumed) {
    html += `<p class="note"><strong>離職日が空欄なので、総額は2027年3月31日までに離職した場合の日数で計算しています。</strong>それより後の離職では日数が変わるため、離職日を入れてください。</p>`;
  }
  if (r.koushinOver) {
    html += `<p class="note">離職日が2027年3月31日より後のため、一般の離職者の日数で計算しています。契約の更新で3年以上働いていた人や、更新されると明示されていた人は「会社都合」を選んでください。</p>`;
  }
  html += `<p class="note">離職前${r.needMonths === 6 ? 1 : 2}年間に${r.needMonths}か月以上の加入が要ります。${COUNT}</p>`;
  html += `<p class="note">目安です。適用額：${LIMITS.periodLabel}（毎年8月1日に改定）。実際の額はハローワークで確認してください。</p>`;
  setHTML("r-detail", html);
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { wage: 1000 });
