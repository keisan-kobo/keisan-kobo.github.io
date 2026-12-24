import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { norikae } from "./calc.js";

const form = $("#calc-form");
const IDS = ["oldMaint", "oldKmpl", "oldSell", "oldGrow", "newPrice", "newMaint", "newKmpl", "newGrow", "km", "fuelPrice", "years"];
const yen = (n) => (Math.round(n) < 0 ? "−" : "") + fmt(Math.round(Math.abs(n))) + " 円";

function update() {
  const p = {};
  for (const id of IDS) {
    const n = num(id);
    p[id] = Number.isNaN(n) ? "" : n;
  }
  const r = norikae(p);
  if (!r.valid) {
    setText("r-main", "—");
    setText("r-unit", "");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("tbl", `<tr><td colspan="4">入力を確かめてください。</td></tr>`);
    return;
  }
  if (r.crossYear === null) {
    setText("r-main", "入力の期間内では逆転しない");
    setText("r-unit", "");
  } else if (r.crossAtStart) {
    setText("r-main", "最初から");
    setText("r-unit", "新しい車の累計が少ない");
  } else {
    setText("r-main", fmt(Math.max(0.1, Math.round(r.crossYear * 10) / 10), 1));
    setText("r-unit", "年目ごろ");
  }
  setHTML(
    "r-detail",
    `<dl><dt>燃料代（年）</dt><dd>今の車 ${yen(r.oldFuel)}／新しい車 ${yen(r.newFuel)}</dd>` +
      `<dt>乗り換えの持ち出し</dt><dd>${yen(r.initial)}（購入額 − 今の車の想定売却額）</dd>` +
      `<dt>${r.years}年後の差（新−今）</dt><dd>${yen(r.finalDiff)}</dd></dl>` +
      `<p class="note">入力値による目安・試算です。判定や推奨はしていません。</p>`
  );
  setHTML(
    "tbl",
    r.rows
      .map((x) => `<tr><td>${x.year === 0 ? "開始時" : x.year + "年目"}</td><td class="num">${yen(x.oldCum)}</td><td class="num">${yen(x.newCum)}</td><td class="num">${yen(x.diff)}</td></tr>`)
      .join("")
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { oldMaint: 1000, oldSell: 1000, newPrice: 1000, newMaint: 1000 });
