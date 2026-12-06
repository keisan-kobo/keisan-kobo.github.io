import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcMinaoshi } from "./calc.js";

const DEFAULT_NAMES = ["スマホ（通信費）", "自宅のネット回線", "電気", "ガス", "保険", "サブスク", "駐車場", "その他"];

const form = $("#calc-form");
const rowsEl = $("#rows");
const yen = (n) => fmt(n) + "円";

function addRow(name = "") {
  const div = document.createElement("div");
  div.className = "field trow";
  div.style.cssText = "border-bottom:1px solid #ddd;padding-bottom:.6em";
  div.innerHTML = `<div class="field"><label>項目名</label><input type="text" class="r-name" value="${escapeHTML(name)}" maxlength="30"></div>
<div class="row2">
<div class="field"><label>今の月額</label><div class="unit"><input type="number" class="r-now" inputmode="decimal" min="0" step="any"><span>円</span></div></div>
<div class="field"><label>見直し後の月額</label><div class="unit"><input type="number" class="r-after" inputmode="decimal" min="0" step="any"><span>円</span></div></div>
</div>
<button type="button" class="r-del" style="min-height:44px;padding:.4em 1em">この行を削除</button>`;
  rowsEl.appendChild(div);
}

function parseNum(s) {
  const t = String(s)
    .trim()
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, "");
  if (t === "") return NaN;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

function update() {
  const rows = [...rowsEl.querySelectorAll(".trow")].map((el) => ({
    name: el.querySelector(".r-name").value,
    now: parseNum(el.querySelector(".r-now").value),
    after: parseNum(el.querySelector(".r-after").value),
  }));
  const r = calcMinaoshi(rows, parseNum($("#one-time").value));
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  const signed = (n) => (n < 0 ? "−" + yen(-n) : yen(n));
  const head = $("#r-head");
  let main;
  let note = "";
  if (r.status === "saving") {
    head.textContent = "月の削減額";
    main = yen(r.monthly);
  } else if (r.status === "none") {
    head.textContent = "月の削減額";
    main = "0円";
    note = `<p>見直し前後で月額が同じです。削減にはなっていません。</p>`;
  } else {
    head.textContent = "月の増減";
    main = "＋" + yen(-r.monthly);
    note = `<p>見直し後のほうが月に${yen(-r.monthly)}高くなっています。削減にはなっていません。</p>`;
  }
  setText("r-main", main);
  let payback = "";
  if (r.oneTime > 0) {
    payback =
      r.paybackMonths === null
        ? `<dt>一時費用（${yen(r.oneTime)}）の回収</dt><dd>回収できません（削減額が0円以下）</dd>`
        : `<dt>一時費用（${yen(r.oneTime)}）を回収できる月数</dt><dd><strong>${fmt(r.paybackMonths)}か月</strong>（切り上げ）</dd>`;
  }
  const net =
    r.oneTime > 0
      ? `<dt>一時費用を引いた5年の差額</dt><dd>${signed(r.net5)}</dd><dt>一時費用を引いた10年の差額</dt><dd>${signed(r.net10)}</dd>`
      : "";
  const list = r.items
    .map((i) => `<dt>${escapeHTML(i.name)}（${yen(i.now)} → ${yen(i.after)}）</dt><dd>月 ${signed(i.saving)}</dd>`)
    .join("");
  setHTML(
    "r-detail",
    `${note}<dl>
<dt>今の月額の合計</dt><dd>${yen(r.nowTotal)}</dd>
<dt>見直し後の月額の合計</dt><dd>${yen(r.afterTotal)}</dd>
<dt>年の削減額（月×12）</dt><dd><strong>${signed(r.year)}</strong></dd>
<dt>5年の累計</dt><dd>${signed(r.y5)}</dd>
<dt>10年の累計</dt><dd>${signed(r.y10)}</dd>
${payback}${net}
</dl>
<p class="small" style="margin:.6em 0 .2em">行ごとの削減額（マイナスは増えた額）</p>
<dl>${list}</dl>`
  );
}

rowsEl.addEventListener("click", (e) => {
  const b = e.target.closest(".r-del");
  if (!b) return;
  b.closest(".trow").remove();
  update();
});
$("#add-row").addEventListener("click", () => {
  addRow("");
  update();
});

DEFAULT_NAMES.forEach((n) => addRow(n));
live(form, update);
