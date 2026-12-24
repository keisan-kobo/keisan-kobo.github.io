import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { PRESETS, AMPS, VOLTS, totalWatts, capacityW, judge } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");
const presetSel = $("#preset");
presetSel.innerHTML =
  `<option value="">家電を選んで追加…</option>` +
  PRESETS.map((p, i) => `<option value="${i}">${escapeHTML(p.name)}（${p.w}W）</option>`).join("");
presetSel.addEventListener("change", () => {
  if (presetSel.value !== "") addRow(PRESETS[Number(presetSel.value)]);
  presetSel.value = "";
  update();
});

$("#amps").innerHTML = AMPS.map((a) => `<option value="${a}">${a}A（${a * VOLTS}W）</option>`).join("");

function addRow(p = { name: "", w: "", count: 1 }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="家電の名前" placeholder="名前"></td>
<td data-label="W"><input type="number" class="i-w" inputmode="decimal" min="0" step="any" value="${p.w}" aria-label="消費電力（W）"></td>
<td data-label="台"><input type="number" class="i-c" inputmode="numeric" min="0" step="1" value="${p.count ?? 1}" aria-label="台数"></td>
<td><button type="button" class="sub del" aria-label="この行を削除">×</button></td>`;
  tbody.appendChild(tr);
}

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
addRow({ ...PRESETS[1], name: PRESETS[1].name + "（例）" });
addRow({ ...PRESETS[4], name: PRESETS[4].name + "（例）" });

function update() {
  const items = [...tbody.querySelectorAll("tr")].map((tr) => ({
    w: tr.querySelector(".i-w").value,
    count: tr.querySelector(".i-c").value,
  }));
  const { total, invalid, big } = totalWatts(items);
  const cap = capacityW({ amps: Number($("#amps").value), labelW: num("labelw") });
  const j = judge(total, cap);
  setText("r-main", fmt(total, 0));
  if (j.level === "none") {
    setHTML("r-detail", "定格を選んでください。");
    return;
  }
  const pctText = fmt(j.ratio * 100, 0);
  let html = `<dl><dt>タップの上限</dt><dd>${fmt(cap, 0)} W</dd><dt>上限に対する割合</dt><dd>${pctText}%</dd>`;
  html += j.level === "over" ? `<dt>あと</dt><dd>${fmt(-j.marginW, 0)} W 超過</dd>` : `<dt>あと</dt><dd>${fmt(j.marginW, 0)} W 追加できる</dd>`;
  html += `</dl>`;
  if (j.level === "over") {
    html += `<p><strong>警告：上限を超えています。</strong>このままつなぐと、タップやコードが過熱するおそれがあります。機器を別の場所の壁のコンセント（できれば別の回路）に分けてください。同じ壁の差込口が2つあっても、上限は2口の合計で、ふつう1500Wです。</p>`;
  } else if (j.level === "caution") {
    html += `<p><strong>注意：上限の 80% 以上です。</strong>余裕がありません。機器を減らすか、別の場所の壁のコンセント（できれば別の回路）に分けることを考えてください。</p>`;
  } else {
    html += `<p>上限の 80% 未満です。ただし、消費電力は機種や設定で変わるので、表示の値で確かめてください。</p>`;
  }
  if (num("labelw") > cap) html += `<p class="small">「合計○○W」の値が定格（A）×100Vより大きいので、小さいほうの ${fmt(cap, 0)}W で判定しています。</p>`;
  if (big > 0) html += `<p>1000W 以上の機器が含まれています。消費電力の大きい機器は、タップを使わず壁のコンセントに直接つなぐのが基本です。</p>`;
  if (invalid > 0) html += `<p class="small">W が空欄など、計算できない行が ${invalid} 行あります（合計に入っていません）。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
