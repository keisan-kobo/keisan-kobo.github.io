import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { VOLTAGES, compareBatteries, portableDraw, chargesFromPortable, ceilWh } from "./calc.js";

const tbody = $("#items");
const form = $("#calc-form");

$("#volt-list").innerHTML = VOLTAGES.map((o) => `<option value="${o.v}">${escapeHTML(o.label)}</option>`).join("");

function addRow(p = { name: "", volt: "", ah: "", count: "1", kg: "", minutes: "" }) {
  const tr = document.createElement("tr");
  tr.innerHTML = `<td><input type="text" class="i-name" value="${escapeHTML(p.name)}" aria-label="バッテリーの名前" placeholder="名前（例：18V 6.0Ah）"></td>
<td data-label="電圧 V"><input type="number" class="i-v" list="volt-list" inputmode="decimal" min="0" step="any" value="${p.volt}" aria-label="電圧（V）"></td>
<td data-label="容量 Ah"><input type="number" class="i-ah" inputmode="decimal" min="0" step="any" value="${p.ah}" aria-label="容量（Ah）"></td>
<td data-label="本数"><input type="number" class="i-c" inputmode="numeric" min="1" step="1" value="${p.count}" aria-label="使う本数"></td>
<td data-label="重さ kg（任意）"><input type="number" class="i-kg" inputmode="decimal" min="0" step="any" value="${p.kg}" aria-label="重さ（kg、任意）"></td>
<td data-label="公表の充電時間 分（任意）"><input type="number" class="i-min" inputmode="decimal" min="0" step="any" value="${p.minutes}" aria-label="公表されている充電時間（分、任意）"></td>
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

// 初期表示の例（パナソニックの電池パック一覧にある 18V 5.0Ah・18V 3.0Ah・14.4V 3.0Ah と、その表の質量）
addRow({ name: "18V 5.0Ah（例）", volt: "18", ah: "5", count: "1", kg: "0.72", minutes: "" });
addRow({ name: "18V 3.0Ah（例）", volt: "18", ah: "3", count: "1", kg: "0.49", minutes: "" });
addRow({ name: "14.4V 3.0Ah（例）", volt: "14.4", ah: "3", count: "1", kg: "0.57", minutes: "" });

const raw = (tr, cls) => tr.querySelector(cls).value;

function rowFormula(it) {
  const c = it.count === "" ? 1 : Number(it.count);
  return `${fmt(Number(it.volt), 2)} V × ${fmt(Number(it.ah), 2)} Ah` + (c !== 1 ? ` × ${fmt(c, 0)} 本` : "");
}

function update() {
  const trs = [...tbody.querySelectorAll("tr")];
  const items = trs.map((tr) => ({
    name: raw(tr, ".i-name"),
    volt: raw(tr, ".i-v"),
    ah: raw(tr, ".i-ah"),
    count: raw(tr, ".i-c"),
    kg: raw(tr, ".i-kg"),
    minutes: raw(tr, ".i-min"),
  }));
  const rows = compareBatteries(items);
  const valid = rows.filter((r) => r.valid);
  if (!valid.length) {
    setText("r-main", "—");
    setHTML("r-detail", "電圧（V）と容量（Ah）を入れてください。0 や空欄の行は計算しません。");
    setHTML("cmp", `<tr><td colspan="5">電圧と容量を入れると表示されます。</td></tr>`);
  } else {
    const first = valid[0];
    setText("r-main", fmt(first.wh, 1));
    setHTML("r-detail", `<dl><dt>先頭の有効な行の計算</dt><dd>${escapeHTML(rowFormula(items[first.index]))}</dd></dl>` + (valid.some((r) => Number(items[r.index].volt) === 40) ? "<p><strong>40Vmax は、定格の36Vを入れて計算します。</strong>いまは40Vで計算しています。</p>" : ""));
    setHTML(
      "cmp",
      rows
        .map((r) => {
          const nm = escapeHTML(r.name || `バッテリー ${r.index + 1}`);
          if (!r.valid) return `<tr><td>${nm}</td><td colspan="4">電圧・容量・本数を確認してください</td></tr>`;
          return `<tr><td>${nm}</td><td class="num">${fmt(r.wh, 1)} Wh</td><td class="num">${fmt(r.ratio * 100, 0)}%</td><td class="num">${Number.isFinite(r.perKg) ? fmt(r.perKg, 0) + " Wh/kg" : "—"}</td><td class="num">${Number.isFinite(r.rateW) ? "約 " + fmt(r.rateW, 0) + " W" : "—"}</td></tr>`;
        })
        .join("")
    );
  }

  // ポータブル電源から充電
  const eff = num("eff") / 100;
  const times = num("times");
  const cap = num("cap");
  const target = valid.length ? valid[0] : null;
  if (!target) {
    setHTML("p-detail", "上の表に有効なバッテリーを入れると表示されます（先頭の有効な行で計算します）。");
  } else {
    const t = Number.isFinite(times) && times > 0 ? times : 1;
    const draw = portableDraw(target.wh, eff, t);
    if (!Number.isFinite(draw)) {
      setHTML("p-detail", "総合効率は 1〜100% の範囲で入れてください。");
    } else {
      const nm = escapeHTML(target.name || `バッテリー ${target.index + 1}`);
      let html = `<dl><dt>${nm} を ${fmt(t, 1)} 回充電</dt><dd>電源の表示容量から約 ${fmt(ceilWh(draw))} Wh 使う</dd>`;
      const n = chargesFromPortable(cap, target.wh, eff);
      if (Number.isFinite(n)) html += `<dt>電源 ${fmt(cap)} Wh なら</dt><dd>空から満充電まで約 ${fmt(Math.floor(n * 10) / 10, 1)} 回分</dd>`;
      html += `</dl><p>充電器の銘板の消費電力（W）が、ポータブル電源の定格出力より小さいかも確かめてください。</p>`;
      setHTML("p-detail", html);
    }
  }
}

live(form, update);
live($("#p-form"), update);
