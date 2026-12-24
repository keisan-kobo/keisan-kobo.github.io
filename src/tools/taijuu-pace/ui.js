import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcPace, todayJST } from "./calc.js";

const form = $("#calc-form");
const today = todayJST();
const f2 = (x) => fmt(Math.round(x * 100) / 100, 2);
const sgn = (x) => (Math.round(x * 100) === 0 ? "±" : x < 0 ? "−" : "+");
const kgSigned = (x) => `${sgn(x)}${f2(Math.abs(x))} kg`;

function update() {
  const period = form.querySelector('input[name="period"]:checked').value;
  $("#f-weeks").style.display = period === "weeks" ? "" : "none";
  $("#f-date").style.display = period === "date" ? "" : "none";
  const r = calcPace({
    heightCm: $("#cm").value,
    weightKg: $("#kg").value,
    targetKg: $("#tg").value,
    period,
    weeks: $("#weeks").value,
    targetDate: $("#tdate").value,
    today,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("r-note", "");
    return;
  }
  setText("r-main", r.direction === "same" ? "変化なし（今と同じ体重）" : kgSigned(r.perWeek));
  const dir = { loss: "減量", gain: "増量", same: "維持" }[r.direction];
  setHTML(
    "r-detail",
    `<dl><dt>目標</dt><dd>${dir}</dd>
<dt>体重差</dt><dd>${kgSigned(r.diff)}</dd>
<dt>期間</dt><dd>${fmt(Math.round(r.days))}日（約${f2(r.weeks)}週）</dd>
<dt>1か月あたり</dt><dd>${kgSigned(r.perMonth)}（1か月＝約30.4日）</dd>
<dt>いまの BMI</dt><dd>${r.bmiNowText}（${escapeHTML(r.catNow.label)}）</dd>
<dt>目標の BMI</dt><dd>${r.bmiTargetText}（${escapeHTML(r.catTarget.label)}）</dd></dl>
<p class="note">区分は日本肥満学会のものです。診断ではなく、体格を見る目安です。</p>`
  );
  let note = "";
  if (r.targetUnderweight) {
    note += `<div class="box-warn"><p><strong>目標の BMI は 18.5 未満で、「低体重」の区分です。</strong>目標体重の見直しや、医師などへの相談を考えてください。</p></div>`;
  }
  if (r.direction === "loss") note += `<p>短い期間で大きく体重を落とすのは、体に負担がかかります。無理のない期間にし、心配なときは医師に相談してください。</p>`;
  note += `<p class="note">持病のある方、妊娠中・授乳中の方、服薬中の方などは、始める前に医師に相談してください。</p>`;
  setHTML("r-note", note);
}
live(form, update);
