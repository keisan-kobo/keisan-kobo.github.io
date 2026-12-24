import { fmt, live, setText, setHTML, escapeHTML, exampleButton, $ } from "/assets/common.js";
import { calcBuntan, MAX_ROWS, DEFAULT_NAMES } from "./calc.js";

const form = $("#calc-form");
const expEl = $("#expense-rows");
const paidEl = $("#paid-rows");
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
const checked = (name) => form.querySelector(`input[name="${name}"]:checked`).value;
const val = (id) => parseNum($("#" + id).value);

function addExpense(name, amount) {
  if (expEl.children.length >= MAX_ROWS) return;
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="row2">
<div class="field"><label>費目名</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="field"><label>金額</label><div class="unit"><input type="text" class="r-amount" inputmode="numeric" autocomplete="off" value="${amount}"><span>円</span></div></div>
</div>
<button type="button" class="r-del sub" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  expEl.appendChild(div);
}

function addPaid(payer, amount, name) {
  if (paidEl.children.length >= MAX_ROWS) return;
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="row2">
<div class="field"><label>払った人</label><select class="p-payer" data-sel="${payer}"></select></div>
<div class="field"><label>金額</label><div class="unit"><input type="text" class="p-amount" inputmode="numeric" autocomplete="off" value="${amount}"><span>円</span></div></div>
</div>
<div class="field"><label>メモ（任意）</label><input type="text" class="p-memo" value="${escapeHTML(name)}" maxlength="30"></div>
<button type="button" class="r-del sub" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  paidEl.appendChild(div);
}

function names(people) {
  return Array.from({ length: people }, (_, i) => $("#name" + i).value.trim() || DEFAULT_NAMES[i]);
}

function refreshSelects(nm) {
  for (const sel of paidEl.querySelectorAll(".p-payer")) {
    const cur = sel.options.length ? sel.selectedIndex : Number(sel.dataset.sel);
    const keep = cur < nm.length ? cur : -1; // 3人→2人で、いなくなった人の立替を別の人に移さない
    const html = nm.map((n, i) => `<option value="${i}">${escapeHTML(n)}</option>`).join("");
    if (sel.dataset.names !== html) {
      sel.innerHTML = html;
      sel.dataset.names = html;
    }
    sel.selectedIndex = keep;
  }
}

function update() {
  const people = Number(checked("people"));
  const method = checked("method");
  const nm = names(people);
  $("#name2-field").hidden = people !== 3;
  $("#income2-field").hidden = people !== 3;
  $("#ratio2-field").hidden = people !== 3;
  $("#income-box").hidden = method !== "income";
  $("#ratio-box").hidden = method !== "ratio";
  nm.forEach((n, i) => {
    setText(`income${i}-l`, `${n}の収入（手取りの月収など）`);
    setText(`ratio${i}-l`, `${n}の割合`);
  });
  refreshSelects(nm);

  const r = calcBuntan({
    people,
    method,
    names: nm,
    incomes: [0, 1, 2].map((i) => val("income" + i)),
    ratios: [0, 1, 2].map((i) => val("ratio" + i)),
    expenses: [...expEl.querySelectorAll(".trow")].map((el) => ({
      name: el.querySelector(".r-name").value,
      amount: parseNum(el.querySelector(".r-amount").value),
    })),
    paid: [...paidEl.querySelectorAll(".trow")].map((el) => ({
      payer: el.querySelector(".p-payer").selectedIndex,
      amount: parseNum(el.querySelector(".p-amount").value),
    })).filter((x) => x.payer >= 0),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-main", `共通費の合計 ${yen(r.total)}`);
  const basis = { equal: "折半", income: "収入比", ratio: "割合" }[r.method];
  const rows = r.names
    .map((n, i) => {
      const bal = r.balances
        ? `<dt>${escapeHTML(n)}の立替／差引</dt><dd>${yen(r.paidBy[i])}／${r.balances[i] > 0 ? "+" : ""}${fmt(r.balances[i])}円</dd>`
        : "";
      return `<dt>${escapeHTML(n)}の負担額（${r.weightPct[i].toFixed(1)}%）</dt><dd><strong>${yen(r.shares[i])}</strong></dd>${bal}`;
    })
    .join("");
  let settle = "";
  if (r.paidNote === "none") {
    settle = `<p class="small">立替の記録を入れると、精算が出ます。</p>`;
  } else if (r.paidNote === "mismatch") {
    settle = `<p style="color:#b91c1c;font-weight:600">立替の合計（${yen(r.paidTotal)}）が共通費の合計と ${yen(Math.abs(r.paidDiff))} ${r.paidDiff > 0 ? "多く" : "少なく"}なっています。同じ額にすると精算が出ます。</p>`;
  } else if (r.transfers.length === 0) {
    settle = `<p><strong>精算：</strong>立替と負担額が同じため、送金は不要です。</p>`;
  } else {
    settle = `<p style="margin:.6em 0 .2em"><strong>精算</strong></p><ul>${r.transfers
      .map((t) => `<li>${escapeHTML(t.fromName)} → ${escapeHTML(t.toName)}：<strong>${yen(t.amount)}</strong></li>`)
      .join("")}</ul>`;
  }
  if ([...paidEl.querySelectorAll(".p-payer")].some((s) => s.selectedIndex < 0)) settle = `<p><strong>「払った人」が空の立替の行があり、計算に入っていません。</strong>払った人を選び直してください。</p>` + settle;
  setHTML("r-detail", `<p class="small" style="margin:0">分担方式：${basis}。円未満は切り捨て、不足分は端数の大きい人から1円ずつ加算。</p><dl>${rows}</dl>${settle}`);
}

addExpense("家賃（例）", 90000);
addExpense("光熱費（例）", 15000);
addExpense("食費（例）", 50000);
addPaid(0, 90000, "家賃（例）");
addPaid(1, 65000, "光熱費・食費（例）");
for (const el of [expEl, paidEl]) {
  el.addEventListener("click", (e) => {
    const b = e.target.closest(".r-del");
    if (!b) return;
    b.closest(".trow").remove();
    update();
  });
}
$("#add-expense").addEventListener("click", () => { addExpense("", ""); update(); });
$("#add-paid").addEventListener("click", () => { addPaid(0, "", ""); update(); });
exampleButton([expEl, paidEl], () => { addExpense("", ""); addPaid(0, "", ""); }, update);
// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, { income0: 1000, income1: 1000, income2: 1000 }, { ".r-amount": 100 });
