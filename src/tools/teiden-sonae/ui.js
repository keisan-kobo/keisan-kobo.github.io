import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near, powerPick } from "/assets/near.js";
import { PRESETS, needEnergy, daysLasting, solarNeededPerDay, sizeText, halfBlank, ceilWh, ratedOutput, fridgeNote } from "./calc.js";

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

// 初期表示の例（冷蔵庫・電気毛布。本文の例と同じ）
[2, 3].forEach((i) => addRow({ ...PRESETS[i], name: PRESETS[i].name + "（例）" }));

const val = (tr, cls) => {
  const v = tr.querySelector(cls).value;
  return v === "" ? NaN : Number(v);
};

function update() {
  const trs = [...tbody.querySelectorAll("tr")];
  const items = trs.map((tr) => ({ name: tr.querySelector(".i-name").value, w: val(tr, ".i-w"), hours: val(tr, ".i-h"), count: tr.querySelector(".i-c").value }));
  const eff = num("eff") / 100;
  const days = num("days");
  const r = needEnergy(items, days, eff);
  const out = ratedOutput(items);
  const half = halfBlank(items);
  const pick = powerPick(r.requiredWh, out.ratedW);
  const badHours = items.some((it) => it.hours < 0 || it.hours > 24);
  const negative = items.some((it) => it.w < 0 || Number(it.count) < 0);
  if (badHours || negative) {
    setText("r-required", "—");
    setHTML("r-detail", badHours ? "1日の使用時間は 0〜24 で入れてください。" : "消費電力と台数は 0 以上で入れてください。");
    setHTML("r-days", "");
    near(null);
    return;
  }
  if (!r.valid) {
    setText("r-required", "—");
    setHTML("r-detail", "家電の消費電力と使用時間（0より大きい行が1つ以上）、日数、使える割合（1〜100%）を入れてください。");
  } else {
    setText("r-required", fmt(ceilWh(r.requiredWh)));
    setHTML(
      "r-detail",
      `${half ? `<p><strong>W か時間が空欄の行が ${half} 行あります。その家電は入っていません。</strong></p>` : ""}<dl><dt>1日に使う電力量</dt><dd>${fmt(r.dailyWh, 1)} Wh</dd><dt>${fmt(days, 1)}日分の電力量</dt><dd>${fmt(r.totalWh, 1)} Wh</dd><dt>容量の目安</dt><dd>${escapeHTML(sizeText(r.requiredWh))}</dd><dt>全部を同時に使うなら</dt><dd>定格出力 約 ${fmt(out.ratedW)} W 以上${out.fridge === "avg" ? "（冷蔵庫は動き出すときの分を見て500Wで計算）" : ""}</dd></dl>${pick.msg ? `<p><strong>${pick.msg}</strong></p>` : ""}${out.fridge ? `<p>${fridgeNote(out.fridge)}</p>` : ""}<p class="note">冷蔵庫・電子レンジなどは起動時にこれより大きな電力を使います。定格出力は余裕をもって選んでください。</p>`
    );
  }

  near(r.valid ? pick.near : null);

  // 手持ちの容量で何日もつか
  const cap = num("cap");
  const solarRaw = num("solar");
  const solar = Number.isNaN(solarRaw) ? 0 : solarRaw;
  const box = $("#r-days");
  if (!r.valid) {
    box.innerHTML = "";
    return;
  }
  const d = daysLasting(cap, r.dailyWh, eff, solar);
  if (!d.ok) {
    setHTML("r-days", `<p class="small">電源の容量（0より大きい値）を入れると、何日もつかが出ます。ソーラーの欄は 0 以上で入れてください。</p>`);
    return;
  }
  const base = daysLasting(cap, r.dailyWh, eff, 0);
  const need = solarNeededPerDay(cap, r.dailyWh, eff, days);
  // 自分で入れた手持ちの容量で足りるなら、買う物は出さない（初めの 1000 は例なので数えない）
  if (!(need > 0) && $("#cap").value !== $("#cap").defaultValue) near(null);
  let html = "";
  if (solar > 0) {
    html += d.sustainable
      ? `<p><strong>ソーラーの入力で、1日に使う量をまかなえる計算です</strong>（毎日 ${fmt(solar)} Wh 入る前提。天気が悪い日は別です）。夜は電池だけで動くので、一晩分の容量は別に必要です。</p>`
      : `<p>ソーラーありで <strong>約 ${fmt(d.days, 1)} 日</strong>もつ計算です（なしだと約 ${fmt(base.days, 1)} 日）。</p>`;
  } else {
    html += `<p>ソーラーなしで <strong>約 ${fmt(base.days, 1)} 日</strong>もつ計算です（1日に電源から約 ${fmt(base.netDailyWh)} Wh 減る）。</p>`;
  }
  if (need > 0) {
    html += `<p>${fmt(days, 1)}日もたせるには、1日あたり約 <strong>${fmt(ceilWh(need))} Wh</strong> をソーラーなどで電源に補う必要があります。</p>`;
  } else {
    html += `<p>${fmt(days, 1)}日分は、容量（Wh）の上では${solar > 0 && base.days < days ? "ソーラーの分を入れれば" : "補充なしで"}足ります。定格出力も確かめてください。</p>`;
  }
  setHTML("r-days", html);
}

live(form, update);
