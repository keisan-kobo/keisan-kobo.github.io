// 全ツール共通の小さな部品。入力値はどこにも送信しない。
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// 入力欄の数値を読む。空欄や数字でないときは NaN。全角数字・カンマも許す。
export function num(id) {
  const el = document.getElementById(id);
  if (!el) return NaN;
  return toNum(el.value);
}
function toNum(value) {
  const s = String(value).trim().replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s]/g, "");
  if (s === "") return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

// 数値を桁区切りで表示。digits は小数点以下の桁数（最大）。
export function fmt(n, digits = 0) {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("ja-JP", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
export const yen = (n) => (Number.isFinite(n) ? "約" + fmt(Math.round(n)) + "円" : "—");

/** 円の欄に万円のつもりで小さい数を入れたときの文。0・空欄・min 以上は ""（min は当サイトの目安） */
export function yenSlip(label, v, min) {
  if (!(v > 0) || !(v < min)) return "";
  const name = String(label).replace(/（.*$/s, "").trim() || "金額";
  return `「${name}」は円で入れてください（${fmt(v, 4)}万円なら ${fmt(Math.round(v * 10000))}）。`;
}

let written = null; // いまの計算で書いた場所（万円の入れまちがいのとき、答えを消すため）

// yen の欄（id か .class → この額より小さければ万円とみなす額。0は見ない）を調べる。使っていない（隠れている）欄は見ない
function findSlip(form, yen) {
  for (const [key, m] of Object.entries(yen)) {
    const min = typeof m === "function" ? m() : m;
    for (const el of key.startsWith(".") ? form.querySelectorAll(key) : [document.getElementById(key)]) {
      if (!el || el.closest("[hidden]")) continue;
      const label = el.id ? form.querySelector(`label[for="${el.id}"]`) : el.closest(".field")?.querySelector("label");
      const msg = yenSlip(label?.textContent ?? "", toNum(el.value), min);
      if (msg) return msg;
    }
  }
  return "";
}

// 計算したあとに、書いた答えを消して、理由だけを出す
function stopAnswer(els, msg) {
  const detail = document.getElementById("r-detail");
  for (const [el, kind] of els) {
    if (el === detail || el.closest("form, label")) continue;
    if (el.id === "r-main") el.textContent = "—";
    else if (el.id === "r-title" && el.textContent.endsWith("です")) el.textContent = "結果"; // 「控除額は 0 円です」のような答え
    else if (kind === "text" && el.closest(".big")) el.textContent = ""; // 「年（約1か月）」のような単位
    else if (kind === "html") el.innerHTML = el.tagName === "TBODY" ? `<tr><td colspan="9">入力を確かめてください。</td></tr>` : "";
  }
  if (detail) detail.innerHTML = `<p><strong>${escapeHTML(msg)}</strong></p>`;
  const shop = document.getElementById("near");
  if (shop) shop.hidden = true;
}

// フォームのどこかが変わるたびに fn を呼ぶ（初回も呼ぶ）。
// yen を渡すと、円の欄に万円の数字が入ったときに答えを出さない（例：{ revenue: 10000 }）
export function live(form, fn, yen = null) {
  const run = () => {
    written = new Map();
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
    const msg = yen ? findSlip(form, yen) : "";
    if (msg) stopAnswer(written, msg);
    written = null;
  };
  form.addEventListener("input", run);
  form.addEventListener("change", run);
  // フォームの外に置いて form="…" でつないだ欄は、イベントがフォームまで届かないので別に受ける
  const outside = (e) => {
    if (e.target.form === form && !form.contains(e.target)) run();
  };
  document.addEventListener("input", outside);
  document.addEventListener("change", outside);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    run();
  });
  run();
}

// 「例の行を消す」ボタン（#clear-example）。押すと行を全部消し、addBlank で空の行を置いて、ボタンを隠す
export function exampleButton(rowsEl, addBlank, fn) {
  const btn = $("#clear-example");
  const list = Array.isArray(rowsEl) ? rowsEl : [rowsEl];
  btn.addEventListener("click", () => {
    list.forEach((el) => el.replaceChildren());
    addBlank();
    btn.hidden = true;
    fn();
  });
}

export function setText(id, text) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = text;
  written?.set(el, "text");
}
export function setHTML(id, html) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = html;
  written?.set(el, "html");
}
export const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
