// 全ツール共通の小さな部品。入力値はどこにも送信しない。
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// 入力欄の数値を読む。空欄や数字でないときは NaN。全角数字・カンマも許す。
export function num(id) {
  const el = document.getElementById(id);
  if (!el) return NaN;
  const s = String(el.value).trim().replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s]/g, "");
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

// フォームのどこかが変わるたびに fn を呼ぶ（初回も呼ぶ）
export function live(form, fn) {
  const run = () => {
    try {
      fn();
    } catch (e) {
      console.error(e);
    }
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
  if (el) el.textContent = text;
}
export function setHTML(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}
export const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
