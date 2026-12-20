import { num, fmt, live, setText, setHTML, escapeHTML, $, $$ } from "/assets/common.js";
import { calcSingle, calcLines, MODES } from "./calc.js";

const form = $("#calc-form");
const linesForm = $("#lines-form");
const ROWS = 5;
$("#lines").innerHTML = Array.from({ length: ROWS }, (_, i) =>
  `<div class="row2"><div class="field"><label for="l${i}">${i + 1}行目の金額</label><div class="unit"><input type="number" id="l${i}" inputmode="decimal" min="0" step="any"><span>円</span></div></div>` +
  `<div class="field"><label for="r${i}">税率</label><select id="r${i}"><option value="10">10%</option><option value="8">8%（軽減）</option><option value="1">1%（2027年4月からの飲食料品）</option></select></div></div>`
).join("");

const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const val = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";

function update() {
  const dir = radio("dir");
  const mode = radio("mode");
  setText("amount-label", dir === "incl" ? "税込の金額" : "税抜の金額");
  const r = calcSingle({ amount: val("amount"), rate: radio("rate"), direction: dir, mode });
  if (!r.valid) {
    setText("r-title", dir === "incl" ? "税抜金額" : "税込金額");
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
  } else {
    setText("r-title", dir === "incl" ? "税抜金額" : "税込金額");
    setText("r-main", fmt(dir === "incl" ? r.excl : r.incl, 2));
    setHTML(
      "r-detail",
      `<dl><dt>税抜</dt><dd>${fmt(r.excl, 2)} 円</dd><dt>消費税額（${r.rate}%）</dt><dd>${fmt(r.tax, 2)} 円</dd><dt>税込</dt><dd>${fmt(r.incl, 2)} 円</dd></dl>` +
        `<p class="note">端数処理：${MODES[mode]}。税額は円未満を処理して整数にしています。${r.rate === 1 ? "1%は、2027年4月1日から2029年3月31日までの飲食料品（酒・外食を除く）の税率です。" : ""}</p>`
    );
  }

  const lines = Array.from({ length: ROWS }, (_, i) => ({ amount: val("l" + i), rate: $("#r" + i).value }));
  if (lines.every((l) => l.amount === "")) {
    setHTML("r-lines", "金額を入れると合計が出ます。");
    return;
  }
  const t = calcLines({ lines, direction: dir, mode });
  if (!t.valid) {
    setHTML("r-lines", escapeHTML(t.reason));
    return;
  }
  const g = t.byRate.groups
    .map((x) => `<dt>${x.rate}% の合計（${dir === "incl" ? "税込" : "税抜"} ${fmt(x.sum, 2)} 円）</dt><dd>税額 ${fmt(x.tax, 2)} 円</dd>`)
    .join("");
  setHTML(
    "r-lines",
    `<p style="margin:0">税率ごとに合計して計算（${t.count}行）</p><p class="big">${fmt(dir === "incl" ? t.byRate.excl : t.byRate.incl, 2)} <small>円（${dir === "incl" ? "税抜" : "税込"}）</small></p>` +
      `<dl>${g}<dt>税抜合計</dt><dd>${fmt(t.byRate.excl, 2)} 円</dd><dt>消費税額合計</dt><dd>${fmt(t.byRate.tax, 2)} 円</dd><dt>税込合計</dt><dd>${fmt(t.byRate.incl, 2)} 円</dd></dl>` +
      `<p class="note">1行ごとに端数処理して足した場合：税額 ${fmt(t.perLine.tax, 2)} 円、税込 ${fmt(t.perLine.incl, 2)} 円。` +
      (t.diff === 0 ? "差はありません。" : `税率ごとの合計方式との差は税額で ${t.diff > 0 ? "+" : ""}${fmt(t.diff)} 円です。`) +
      `</p>`
  );
}

live(form, update);
live(linesForm, update);
