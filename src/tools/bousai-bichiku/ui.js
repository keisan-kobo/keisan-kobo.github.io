import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { calcStock } from "./calc.js";

const form = $("#calc-form");

function update() {
  const people = num("people");
  const days = num("days");
  const r = calcStock(people, days);
  near(r.valid ? { links: [{ label: "保存水 2L", q: "保存水 2L 5年" }, { label: "非常食", q: "非常食 セット" }] } : null);
  if (!r.valid) {
    setText("r-water", "—");
    setHTML("r-detail", "人数と日数は、1以上の整数で入れてください。");
    setHTML("r-food", "");
    return;
  }
  setText("r-water", fmt(r.waterL));
  setHTML(
    "r-detail",
    `<dl><dt>2Lペットボトル</dt><dd>${fmt(r.bottles)} 本（6本入り箱で約 ${fmt(r.boxes)} 箱）</dd><dt>うち飲み水の分（調理の水は入っていません）</dt><dd>${fmt(r.drinkL)} L（2Lで ${fmt(r.drinkBottles)} 本）</dd><dt>計算に使った量</dt><dd>${fmt(people)}人 × ${fmt(days)}日 × 3L</dd></dl>`
  );
  const rows = r.items
    .map((it) => `<tr><td>${escapeHTML(it.group)}</td><td>${escapeHTML(it.name)}</td><td><strong>${fmt(it.qty)}</strong> ${escapeHTML(it.unit)}</td></tr>`)
    .join("");
  setHTML(
    "r-food",
    `<div class="table-wrap"><table><thead><tr><th>区分</th><th>品目</th><th>目安の数</th></tr></thead><tbody>${rows}</tbody></table></div>`
  );
}

document.querySelectorAll("[data-days]").forEach((b) =>
  b.addEventListener("click", () => {
    $("#days").value = b.dataset.days;
    update();
  })
);
live(form, update);
