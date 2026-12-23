import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { rokuga, spanText, PRESETS, CARDS, USABLE, USABLE_DRIVE } from "./calc.js";

const form = $("#calc-form");
const f1 = (n) => fmt(n < 10 ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10, 2);

// 画質を選ぶと、ビットレートに例の値を入れる（ドラレコは、運転する時間の例と、公式の時間に合う割合も入れる）
$("#preset").addEventListener("change", (e) => {
  const p = PRESETS[e.target.value];
  if (!p) return;
  $("#mbps").value = Math.round(p.mbps * 1000) / 1000;
  if (p.drive && num("hours") === 24) $("#hours").value = 1;
  if (!p.drive && num("hours") === 1) $("#hours").value = 24;
  if (p.drive && num("usable") === USABLE) $("#usable").value = USABLE_DRIVE;
  if (!p.drive && num("usable") === USABLE_DRIVE) $("#usable").value = USABLE;
});
// 手で直したら「自分で入れる」にする
$("#mbps").addEventListener("input", () => ($("#preset").value = "own"));

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const key = $("#preset").value;
  // 欄の数字が例と同じなら、丸める前の値で計算する（メーカーの表と同じ時間になる。打ち直しても変わらない）
  const typed = num("mbps");
  const ex = Object.values(PRESETS).find((p) => Math.round(p.mbps * 1000) / 1000 === typed);
  const mbps = ex ? ex.mbps : typed;
  const w = $("#want");
  const wantBlank = w.value.trim() === "" && !w.validity.badInput;
  const gb = num("gb");
  const hours = num("hours");
  const cams = num("cams");
  const r = rokuga({ gb, mbps, hours, cams, usable: num("usable"), wantDays: wantBlank ? "" : num("want") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-main", spanText(r.totalHours, hours));
  // いまの容量で残したい日数に足りるときは出さない
  if (r.need !== null && r.card && r.card > gb) near({ links: [{ label: `microSD 高耐久 ${r.card}GB`, q: `microSD 高耐久 ${r.card}GB` }] });
  let html = `<p>1日${fmt(hours, 1)}時間録画する場合です。${hours === 1 && PRESETS[key]?.drive ? "1時間は例なので、自分が運転する時間に直してください。" : ""}</p><dl><dt>録画できる時間</dt><dd>合計 約${fmt(Math.floor(r.totalHours * 10 + 1e-6) / 10, 1)}時間</dd>
<dt>1日のデータ量</dt><dd>約${f1(r.perDay)}GB（1時間 約${f1(r.perHour)}GB）</dd>`;
  if (r.need !== null)
    html += `<dt>${fmt(num("want"), 1)}日分残すには</dt><dd>約${fmt(Math.ceil(r.need - 1e-6))}GB ${r.card ? `→ ${r.card}GBのカード（カメラが対応しているかを先に確かめてください）` : `→ ${CARDS[CARDS.length - 1]}GBのカード1枚では足りません`}</dd>`;
  html += "</dl>";
  if (r.wantBad) html += "<p>残したい日数は、0より大きい数で入れてください。</p>";
  if (mbps > 200) html += "<p>ビットレートが大きすぎるようです。kbps の数字なら、1,000で割って入れてください（2,000kbps＝2Mbps）。</p>";
  html += `<p class="note">「上書き録画」なら、一杯になると古い映像から消え、直近のおよそこの長さの分が残ります。動きの多さ・夜の映像・機種で変わる目安です。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
