import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { convertList, toTsv, MODES } from "./calc.js";

const form = $("#calc-form");
const list = $("#list");
const picked = (name) => form.querySelector(`input[name="${name}"]:checked`).value;
let rows = [];

function tagHTML(r) {
  return `<div class="tag"><span class="tag-name">${escapeHTML(r.name)}</span><span class="tag-price">${fmt(r.now)}<small>円</small></span><span class="tag-tax"><b>税込（1%）</b>${$("#show-excl").checked ? ` <b>税抜 ${fmt(r.excl, 2)}円</b>` : ""}</span></div>`;
}

function skippedHTML(skipped) {
  if (!skipped.length) return "";
  const more = skipped.length > 5 ? `<li>ほか${fmt(skipped.length - 5)}行</li>` : "";
  return `<p class="note"><strong>読み取れなかった行が${fmt(skipped.length)}行あります（一覧に入っていません）。</strong></p><ul class="small">${skipped
    .slice(0, 5)
    .map((s) => `<li>${s.line}行目「${escapeHTML(s.text)}」：${s.reason}</li>`)
    .join("")}${more}</ul>`;
}

function update() {
  const kind = picked("kind");
  const mode = picked("mode");
  const r = convertList({ text: list.value, kind, mode });
  rows = r.rows;
  $("#actions").hidden = !r.valid;
  $("#sample").hidden = !r.valid;
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${r.reason}</p>${skippedHTML(r.skipped)}`);
    setHTML("r-table", "");
    return;
  }
  setText("r-main", `${fmt(rows.length)}商品`);
  const notes = [];
  if (r.inexact)
    notes.push(`<strong>※の${fmt(r.inexact)}商品は、税抜が1円ずれているかもしれません。</strong>「${MODES[mode]}」では、ちょうど今の税込になる税抜（1円単位）がないためです。元の税抜の価格を確かめてください。`);
  if (r.modeDiff) notes.push(`端数処理を変えると、${fmt(r.modeDiff)}商品で1%の税込が1円以上変わります。`);
  if (r.many) notes.push(`数字の列が2つ以上ある行（${fmt(r.many)}行）は、いちばん右の数字を価格として読みました。`);
  setHTML("r-detail", notes.map((n) => `<p class="note">${n}</p>`).join("") + skippedHTML(r.skipped));
  setHTML(
    "r-table",
    `<table><thead><tr><th>商品名</th><th class="num">税抜</th><th class="num">税込<br>8%</th><th class="num">税込<br>1%</th></tr></thead><tbody>${rows
      .map((x) => `<tr><td>${escapeHTML(x.name) || `<span class="small">（${x.line}行目）</span>`}</td><td class="num">${x.exact ? "" : "※"}${fmt(x.excl, 2)}</td><td class="num">${fmt(x.old)}</td><td class="num"><strong>${fmt(x.now)}</strong></td></tr>`)
      .join("")}</tbody></table>`
  );
  $("#tags").innerHTML = rows.slice(0, 4).map(tagHTML).join("");
}

const say = (s) => ($("#copy-status").textContent = s);
$("#copy").addEventListener("click", async () => {
  const text = toTsv(rows);
  try {
    await navigator.clipboard.writeText(text);
    say(`${fmt(rows.length)}商品をコピーしました。表計算ソフトに貼り付けられます。`);
  } catch {
    // コピーを止めているブラウザ：選んだ文字を出して、手でコピーしてもらう
    const t = $("#copy-text");
    t.hidden = false;
    t.value = text;
    t.focus();
    t.select();
    say("自動でコピーできませんでした。下の文字を選んでコピーしてください。");
  }
});

// 印刷：値札だけの紙面を body の直下に作り、印刷のときはそれだけを出す。
// iPhone は印刷の画面を開いたまま次へ進むので、片づけは次に入力を変えたときにする
$("#print").addEventListener("click", () => {
  if (typeof window.print !== "function") return say("このブラウザでは印刷できません。Safari や Chrome で開いてください。");
  let sheet = $("#print-sheet");
  if (!sheet) {
    sheet = document.createElement("div");
    sheet.id = "print-sheet";
    document.body.append(sheet);
  }
  sheet.className = `cols${$("#size").value}`;
  sheet.innerHTML = rows.map(tagHTML).join("");
  document.body.classList.add("print-tags");
  window.print();
});
form.addEventListener("input", () => {
  document.body.classList.remove("print-tags");
  $("#copy-text").hidden = true;
  say("");
});

$("#clear-example").addEventListener("click", (e) => {
  list.value = "";
  e.target.hidden = true;
  say("");
  list.focus();
  update();
});

live(form, update);
