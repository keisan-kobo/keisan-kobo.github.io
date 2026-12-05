import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { jidouTeate, toLabel } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(n) + " 円";

// 基準月の初期値は今月（ブラウザの日付。外部には送らない）
const now = new Date();
$("#base").value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

function update() {
  const births = [];
  const ids = [];
  for (let i = 0; i < 5; i++) {
    const s = $("#b" + i).value.trim();
    if (s) {
      births.push(s);
      ids.push(i + 1);
    }
  }
  const r = jidouTeate({ births, base: $("#base").value });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    setHTML("rows", `<tr><td colspan="5">入力を確かめてください。</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.monthNow));
  setHTML(
    "r-detail",
    `<dl><dt>偶数月の振込（2か月分）</dt><dd>約 ${yen(r.bimonthly)}</dd>` +
      `<dt>年額（基準月から12か月）</dt><dd>約 ${yen(r.year)}</dd>` +
      `<dt>総額（高校生年代の終わりまで）</dt><dd>約 ${yen(r.total)}（${toLabel(r.endIdx)}分まで）</dd></dl>` +
      `<p class="note">目安です。誕生日による数か月のずれや、市区町村の手続きの時期で変わります。</p>`
  );
  setHTML(
    "rows",
    r.perChild
      .map(
        (c, i) =>
          `<tr><td>${ids[i]}人目</td><td>${toLabel(c.birth)}</td><td>${escapeHTML(c.band)}${c.rank ? `（年上から${c.rank}番目）` : ""}</td><td class="num">${fmt(c.amountNow)} 円</td><td>${toLabel(c.lastMonth)}</td></tr>`
      )
      .join("")
  );
}

live(form, update);
