import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { UNITS, convertAll, compare } from "./calc.js";

const form = $("#calc-form");
const sel = $("#unit");
sel.innerHTML = UNITS.map((u) => `<option value="${u.key}">${escapeHTML(u.label)}</option>`).join("");

const tbody = $("#items");
const unitOptions = (cur) =>
  UNITS.map((u) => `<option value="${u.key}"${u.key === cur ? " selected" : ""}>${escapeHTML(u.label)}</option>`).join("");

function addRow(p = { name: "", value: "", unit: "Nm" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="名前" placeholder="名前"></td>
<td data-label="値"><input type="number" class="i-v" inputmode="decimal" min="0" step="any" value="${p.value}" aria-label="トルクの値"></td>
<td data-label="単位"><select class="i-u" aria-label="単位">${unitOptions(p.unit)}</select></td>
<td><button type="button" class="sub del" aria-label="この行を削除">×</button></td>`;
  tbody.appendChild(tr);
}
$("#add-row").addEventListener("click", () => {
  addRow();
  update();
});
tbody.addEventListener("click", (e) => {
  if (e.target.classList.contains("del")) {
    e.target.closest("tr").remove();
    update();
  }
});
// 初期表示は計算の例（実在の製品の値ではない）
addRow({ name: "例：工具A", value: "180", unit: "Nm" });
addRow({ name: "例：工具B", value: "1500", unit: "kgfcm" });
addRow({ name: "例：工具C", value: "130", unit: "lbfft" });

const fmtTorque = (x) => {
  if (!Number.isFinite(x)) return "—";
  const d = x >= 1000 ? 1 : x >= 100 ? 2 : x >= 1 ? 3 : 5;
  return fmt(x, d);
};

function update() {
  const val = num("value");
  const from = sel.value;
  const all = convertAll(Number.isNaN(val) ? "" : val, from);
  const base = UNITS.find((u) => u.key === from);
  if (Number.isNaN(val) || val < 0 || !all.some((a) => Number.isFinite(a.value))) {
    setText("r-main", "—");
    setHTML("r-detail", "0 以上の数を入れてください。");
  } else {
    const nm = all.find((a) => a.key === "Nm");
    setText("r-main", fmtTorque(nm.value));
    setText("r-main-unit", "N·m");
    setHTML(
      "r-detail",
      `<dl>` +
        all
          .filter((a) => a.key !== "Nm")
          .map((a) => `<dt>${escapeHTML(a.label)}</dt><dd>${fmtTorque(a.value)}${a.key === from ? "（入力した単位）" : ""}</dd>`)
          .join("") +
        `</dl><p class="note">${fmtTorque(val)} ${escapeHTML(base.label)} を、有効数字6桁で換算しています。</p><p class="note">締め付けに使う値は、整備書や説明書で確かめてください。kgf·m と kgf·cm は100倍違います。</p>`
    );
  }

  const rows = compare(
    [...tbody.querySelectorAll("tr")].map((tr) => ({
      name: tr.querySelector(".i-name").value,
      value: tr.querySelector(".i-v").value,
      unit: tr.querySelector(".i-u").value,
    }))
  );
  if (!rows.some((r) => r.valid)) {
    setHTML("cmp", `<tr><td colspan="3">値と単位を入れると表示されます。</td></tr>`);
  } else {
    setHTML(
      "cmp",
      rows
        .map((r) => {
          const nm = escapeHTML(r.name || `行 ${r.index + 1}`);
          return r.valid
            ? `<tr><td>${nm}</td><td class="num">${fmtTorque(r.nm)} N·m</td><td class="num">${fmt(r.ratio * 100, 0)}%</td></tr>`
            : `<tr><td>${nm}</td><td colspan="2">値を入れてください</td></tr>`;
        })
        .join("")
    );
  }
}

live(form, update);
live($("#cmp-form"), update);
