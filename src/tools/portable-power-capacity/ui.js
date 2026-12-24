import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near, powerPick } from "/assets/near.js";
import { PRESETS, requiredCapacity, runtimeHours, sizeText, halfBlank, ceilWh, ratedOutput, fridgeNote } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");

function addRow(p = { name: "", w: "", hours: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="家電の名前" placeholder="家電"></td>
<td data-label="消費電力 W"><input type="number" class="i-w" inputmode="decimal" min="0" step="any" value="${p.w}" aria-label="消費電力（W）"></td>
<td data-label="時間/日"><input type="number" class="i-h" inputmode="decimal" min="0" step="any" value="${p.hours}" aria-label="1日の使用時間（時間）"></td>
<td data-label="台数"><input type="number" class="i-c" inputmode="numeric" min="0" step="1" value="1" aria-label="台数"></td>
<td><button type="button" class="sub del" aria-label="この行を削除">×</button></td>`;
  tbody.appendChild(tr);
}

const presetSel = $("#preset");
presetSel.innerHTML =
  `<option value="">家電を選んで追加…</option>` +
  PRESETS.map((p, i) => `<option value="${i}">${escapeHTML(p.name)}（${p.w}W）</option>`).join("");
presetSel.addEventListener("change", () => {
  if (presetSel.value !== "") addRow(PRESETS[Number(presetSel.value)]);
  presetSel.value = "";
  update();
});
$("#add-blank").addEventListener("click", () => {
  addRow();
  update();
});
tbody.addEventListener("click", (e) => {
  if (e.target.classList.contains("del")) {
    e.target.closest("tr").remove();
    update();
  }
});

// 初期表示の例
addRow(PRESETS[0]);
addRow(PRESETS[4]);
addRow(PRESETS[2]);

const val = (tr, cls) => {
  const v = tr.querySelector(cls).value;
  return v === "" ? NaN : Number(v);
};

function update() {
  const trs = [...tbody.querySelectorAll("tr")];
  const items = trs.map((tr) => ({ name: tr.querySelector(".i-name").value, w: val(tr, ".i-w"), hours: val(tr, ".i-h"), count: tr.querySelector(".i-c").value }));
  const eff = num("eff") / 100;
  const days = num("days");
  const r = requiredCapacity(items, eff, days);
  const out = ratedOutput(items);
  const half = halfBlank(items);
  const pick = powerPick(r.requiredWh, out.ratedW);
  const badHours = items.some((it) => it.hours < 0 || it.hours > 24);
  const negative = items.some((it) => it.w < 0 || Number(it.count) < 0);
  if (badHours || negative) {
    setText("r-required", "—");
    setHTML("r-detail", badHours ? "1日の使用時間は 0〜24 で入れてください。" : "消費電力と台数は 0 以上で入れてください。");
  } else if (!r.valid || !(r.requiredWh > 0)) {
    setText("r-required", "—");
    setHTML("r-detail", "家電の消費電力と使用時間、日数、使える割合（1〜100%）を入れてください。");
  } else {
    setText("r-required", fmt(ceilWh(r.requiredWh)));
    setHTML(
      "r-detail",
      `${half ? `<p><strong>W か時間が空欄の行が ${half} 行あります。その家電は入っていません。</strong></p>` : ""}<dl><dt>家電が使う電力量</dt><dd>${fmt(r.loadWh, 1)} Wh</dd><dt>容量の目安</dt><dd>${escapeHTML(sizeText(r.requiredWh))}</dd><dt>全部を同時に使うなら</dt><dd>定格出力 約 ${fmt(out.ratedW)} W 以上${out.fridge === "avg" ? "（冷蔵庫は動き出すときの分を見て500Wで計算）" : ""}</dd></dl>${pick.msg ? `<p><strong>${pick.msg}</strong></p>` : ""}${out.fridge ? `<p>${fridgeNote(out.fridge)}</p>` : ""}<p class="note">冷蔵庫・炊飯器・電子レンジなどは起動時や加熱時にこれより大きな電力を使います。定格出力は余裕をもって選んでください。</p>`
    );
  }
  near(!badHours && !negative && r.valid ? pick.near : null);
  // 使用時間の早見
  const cap = num("cap");
  const rows = trs
    .map((tr) => {
      const name = tr.querySelector(".i-name").value || "（名前なし）";
      const w = val(tr, ".i-w");
      const h = runtimeHours(cap, w, eff);
      return Number.isFinite(h)
        ? `<tr><td>${escapeHTML(name)}</td><td class="num">${fmt(w)} W</td><td class="num">約 ${fmt(h, 1)} 時間</td></tr>`
        : "";
    })
    .join("");
  setHTML("runtime", rows || `<tr><td colspan="3">容量と家電の消費電力を入れると表示されます。</td></tr>`);
}

live(form, update);
