import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcToriwake, MAX_ROWS } from "./calc.js";

const form = $("#calc-form");
const rowsEl = $("#rows");
const yen = (n) => fmt(n) + "円";

function parseNum(s) {
  const t = String(s)
    .trim()
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[−ー－]/g, "-")
    .replace(/[,，\s]/g, "");
  if (t === "") return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : Infinity;
}

const sel = $("#start-month");
for (let m = 1; m <= 12; m++) sel.insertAdjacentHTML("beforeend", `<option value="${m}">${m}月</option>`);
sel.value = "1";

function addRow(name, mode, yearly, months, amounts) {
  if (rowsEl.children.length >= MAX_ROWS) return;
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  const checks = Array.from({ length: 12 }, (_, i) => `<label><input type="checkbox" class="r-m" value="${i + 1}"${months.includes(i + 1) ? " checked" : ""}>${i + 1}月</label>`).join("");
  const inputs = Array.from({ length: 12 }, (_, i) => `<div class="field"><label>${i + 1}月</label><input type="text" class="r-d" inputmode="numeric" autocomplete="off" value="${amounts[i] ?? ""}"></div>`).join("");
  div.innerHTML = `<div class="field"><label>名前</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="field"><label>入れ方</label><select class="r-mode"><option value="split"${mode === "split" ? " selected" : ""}>年額を、選んだ月で等分する</option><option value="direct"${mode === "direct" ? " selected" : ""}>月ごとに金額を入れる</option></select></div>
<div class="r-split"${mode === "split" ? "" : " hidden"}>
<div class="field"><label>年額（1年間に払う合計）</label><div class="unit"><input type="text" class="r-yearly" inputmode="numeric" autocomplete="off" value="${yearly}"><span>円</span></div></div>
<div class="field"><label>支払う月（複数選べます）</label><div class="choices">${checks}</div></div>
<p><button type="button" class="r-all sub" style="min-height:44px;padding:.4em 1em">毎月にする</button></p>
</div>
<div class="r-direct"${mode === "direct" ? "" : " hidden"}>
<p class="hint">支払いのない月は空欄で構いません（円）。</p>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${inputs}</div>
</div>
<button type="button" class="r-del sub" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  rowsEl.appendChild(div);
}

const readRows = () =>
  [...rowsEl.querySelectorAll(".trow")].map((el) => {
    const mode = el.querySelector(".r-mode").value;
    return {
      name: el.querySelector(".r-name").value,
      mode,
      yearly: parseNum(el.querySelector(".r-yearly").value),
      months: [...el.querySelectorAll(".r-m:checked")].map((c) => Number(c.value)),
      amounts: [...el.querySelectorAll(".r-d")].map((i) => parseNum(i.value)),
    };
  });
const readInput = () => ({ startMonth: Number(sel.value), balance: parseNum($("#balance").value), rows: readRows() });

function update() {
  for (const el of rowsEl.querySelectorAll(".trow")) {
    const split = el.querySelector(".r-mode").value === "split";
    el.querySelector(".r-split").hidden = !split;
    el.querySelector(".r-direct").hidden = split;
  }
  const r = calcToriwake(readInput());
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-main", `${yen(r.minMonthly)} / 月`);
  const bind = r.bindingMonth ? `<p>決め手になった月：${r.bindingMonth}月（取り分け開始から${r.bindingK}か月目の支払い後まで）</p>` : `<p>残高だけで1年分の支払いをまかなえるため、取り分けは0円で足ります。</p>`;
  let avg = `<p><strong>年額の合計：</strong>${yen(r.total)}／<strong>年額÷12：</strong>${yen(r.avgCeil)}（円未満切り上げ）</p>`;
  if (r.avgEnough) avg += `<p>年額÷12の毎月額でも、どの月も足ります。</p>`;
  else {
    const lis = r.shortages.map((s) => `<li>${s.month}月：${yen(s.shortage)}不足</li>`).join("");
    avg += `<p style="color:#b91c1c;font-weight:600">年額÷12（${yen(r.avgCeil)}）では足りない月があります。</p><ul>${lis}</ul>`;
  }
  const rowsHtml = r.schedule
    .map((s) => {
      const a = r.avgSchedule[s.k - 1];
      return `<tr><td>${s.month}月</td><td style="text-align:right">${fmt(s.payment)}</td><td style="text-align:right">${fmt(s.cumPayment)}</td><td style="text-align:right">${fmt(s.after)}</td><td style="text-align:right${a.after < 0 ? ";color:#b91c1c" : ""}">${fmt(a.after)}</td></tr>`;
    })
    .join("");
  const table = `<div class="table-wrap"><table><thead><tr><th>月</th><th>支払い額</th><th>支払いの累計</th><th>取り分け後の残り（最低の毎月額）</th><th>取り分け後の残り（年額÷12）</th></tr></thead><tbody>${rowsHtml}<tr><th>計</th><th style="text-align:right">${fmt(r.total)}</th><td></td><td></td><td></td></tr></tbody></table></div>`;
  const items = r.items
    .map((it) => {
      const how = it.months.length ? `${it.months.map((m) => m + "月").join("・")}` : "支払いなし";
      return `<dt>${escapeHTML(it.name)}（${how}）</dt><dd><strong>${yen(it.yearly)}</strong>／年</dd>`;
    })
    .join("");
  const end = `<p class="small">最低の毎月額で12か月取り分けた場合、期末の残りは ${yen(r.endBalance)} です（残高 ${yen(r.balance)} ＋ 毎月額×12 － 年額の合計）。</p>`;
  setHTML("r-detail", `${bind}${avg}${table}${end}<dl>${items}</dl>`);
}

addRow("住民税（例）", "split", 120000, [6, 8, 10, 1], []);
addRow("固定資産税（例）", "split", 100000, [4, 7, 12, 2], []);
addRow("自動車税（例）", "split", 30500, [5], []);
addRow("国民年金（毎月払い・例）", "split", 215040, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], []);

rowsEl.addEventListener("click", (e) => {
  const del = e.target.closest(".r-del");
  if (del) { del.closest(".trow").remove(); update(); return; }
  const all = e.target.closest(".r-all");
  if (all) { all.closest(".trow").querySelectorAll(".r-m").forEach((c) => (c.checked = true)); update(); }
});
$("#add-row").addEventListener("click", () => { addRow("", "split", "", [], []); update(); });
// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { ".r-yearly": 300, ".r-d": 300 });
