import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcNenga } from "./calc.js";

const form = $("#calc-form");
const int = (id) => {
  const n = num(id);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; // 負の値・小数は人数として扱わない
};
const yen = (n) => fmt(n, 2) + "円";

function update() {
  const people = int("p-family") + int("p-friend") + int("p-work") + int("p-other");
  setText("p-total", fmt(people));
  const r = calcNenga({
    people,
    reply: { mode: $("#reply-mode").value, value: num("reply") },
    spare: { mode: $("#spare-mode").value, value: num("spare") },
    type: $("#type").value,
    printPerCard: num("print"),
  });
  const nengaBox = $("#nenga-note");
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    nengaBox.hidden = true;
    return;
  }
  setText("r-main", `${fmt(r.buy)}枚`);
  setHTML(
    "r-detail",
    `<dl>
<dt>出す相手</dt><dd>${fmt(r.people)}人</dd>
<dt>返信用の予備</dt><dd>${fmt(r.reply)}枚</dd>
<dt>書き損じ・印刷ミスの予備</dt><dd>${fmt(r.spare)}枚</dd>
<dt>はがき代（${fmt(r.buy)}枚 × ${r.unit}円）</dt><dd>${yen(r.postage)}</dd>
<dt>印刷代など</dt><dd>${yen(r.printTotal)}</dd>
<dt>合計</dt><dd><strong>${yen(r.total)}</strong></dd>
<dt>1人あたり（合計 ÷ 出す人数）</dt><dd>${yen(Math.round(r.perPerson * 100) / 100)}</dd>
</dl>`
  );
  nengaBox.hidden = !r.nenga;
}

live(form, update);
