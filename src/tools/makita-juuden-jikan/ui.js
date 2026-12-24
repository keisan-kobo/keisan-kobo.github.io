import { num, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { juuden, hm, BATTERIES, CHARGERS, FULL } from "./calc.js";

const form = $("#calc-form");
const zero = (id) => {
  const el = $("#" + id);
  return el.value.trim() === "" && !el.validity.badInput ? 0 : num(id);
};

// 初めから入っている BL1860B の2本を、手で直したか
let own = false;
$("#bl1860b").addEventListener("input", () => (own = true));

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const ch = $("#charger").value;
  const counts = Object.fromEntries(BATTERIES.map((b) => [b, zero(b.toLowerCase())]));
  const r = juuden(counts);
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-title", `${ch} で${r.n}本を${r.n > 1 ? "1本ずつ順に" : ""}フル充電すると`);
  setText("r-main", hm(r.total[ch]));
  // 選んだ充電器が、DC18RF より10分以上長くかかるときだけ
  if (r.total[ch] - r.total.DC18RF >= 10) near({ links: [{ label: "マキタ 急速充電器 DC18RF", q: "マキタ 急速充電器 DC18RF" }] });
  let html = !own && counts.BL1860B === 2 && r.n > 2 ? "<p><strong>BL1860B の2本は例です。</strong>持っていなければ0にしてください。</p><dl>" : "<dl>";
  for (const c of CHARGERS) html += `<dt>${c}${c === ch ? "（選んだ充電器）" : ""}</dt><dd>${hm(r.total[c])}${r.total[c] >= 60 ? `（${r.total[c].toLocaleString("ja-JP")}分）` : ""}</dd>`;
  html += "</dl>";
  const parts = BATTERIES.filter((b) => counts[b] > 0).map((b) => `${b} ${FULL[ch][b]}分×${counts[b]}本`);
  html += `<p class="note">内訳：${parts.join(" ＋ ")}。差しかえる時間は入っていません。気温や電池の状態、続けて充電したときは、これより長くなることがあります。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
