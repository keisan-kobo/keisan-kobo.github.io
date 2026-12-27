// 飲食料品の価格表を、消費税8%から1%の税込価格にまとめて直す（純粋関数。ブラウザと Node の両方で使う）
//   税抜 → 税込：税抜 × (100 + 税率) ÷ 100 を端数処理
//   税込8% → 税抜：消費税計算ツール（zeikomi）と同じ式。税込 − 端数処理（税込 × 8 ÷ 108）
// 根拠：国税庁 消費税率引下げ特設サイト（令和8年法律第102号）、財務省「総額表示に関する主な質問」Q9（端数は事業者の判断）

export const OLD_RATE = 8;
export const NEW_RATE = 1;
export const MODES = { floor: "切り捨て", round: "四捨五入", ceil: "切り上げ" };
export const MAX_LINES = 1000;
export const MAX_PRICE = 10000000;
const MAX_LEN = 300;

// num ÷ den（どちらも整数）の端数処理。小数を使わないので誤差が出ない
function divide(num, den, mode) {
  const q = Math.floor(num / den);
  const rest = num - q * den;
  if (rest === 0) return q;
  if (mode === "ceil") return q + 1;
  if (mode === "round") return rest * 2 >= den ? q + 1 : q;
  return q;
}

/** 税抜（小数は銭まで）→ 税込 */
export const addTax = (excl, rate, mode = "floor") => divide(Math.round(excl * 100) * (100 + rate), 10000, mode);

/** 税込8%（整数）→ 税抜。exact=false は、その端数処理でちょうどこの税込になる税抜（整数）がないとき */
export function removeTax(incl, mode = "floor") {
  const excl = incl - divide(incl * OLD_RATE, 100 + OLD_RATE, mode);
  return { excl, exact: addTax(excl, OLD_RATE, mode) === incl };
}

/** 商品1つ。kind="incl"：今の価格は税込8%／"excl"：税抜 */
export function convert(price, kind, mode = "floor") {
  const { excl, exact } = kind === "excl" ? { excl: price, exact: true } : removeTax(price, mode);
  return { excl, exact, old: kind === "excl" ? addTax(excl, OLD_RATE, mode) : price, now: addTax(excl, NEW_RATE, mode) };
}

// 全角の数字・記号を半角に（文字数は変えない。商品名は元の文字のまま切り出すため）
const half = (s) => s.replace(/[０-９．，￥（）　：－]/g, (c) => ({ "．": ".", "，": ",", "￥": "¥", "（": "(", "）": ")", "　": " ", "：": ":", "－": "-" })[c] ?? String.fromCharCode(c.charCodeAt(0) - 0xfee0));
const NUMBER = "(\\d{1,3}(?:,\\d{3})+|\\d+)(\\.\\d+)?";
const TAIL = "\\s*円?\\s*(?:\\((?:税込み?|税抜き?|税別)\\))?";
const CELL = new RegExp(`^[¥\\\\]?\\s*${NUMBER}${TAIL}$`);
const LINE = new RegExp(`^(.*?)[\\s,、:]*[¥\\\\]?\\s*${NUMBER}${TAIL}$`);
const toNumber = (int, dec) => Number(int.replace(/,/g, "") + (dec ?? ""));

/** 1行を商品名と価格に分ける。表計算からのコピー（タブ区切り）は、いちばん右の数字の列を価格とみる */
export function parseLine(line) {
  const text = String(line).trim();
  if (text.length > MAX_LEN) return { reason: "1行が長すぎます" };
  let name;
  let price;
  let many = false;
  if (text.includes("\t")) {
    const cells = text.split("\t").map((c) => c.trim());
    const hits = cells.map((c) => half(c).match(CELL));
    const at = hits.findLastIndex(Boolean);
    if (at < 0) return { reason: "価格が見つかりません" };
    many = hits.filter(Boolean).length > 1;
    price = toNumber(hits[at][1], hits[at][2]);
    name = cells.filter((c, i) => c && !hits[i]).join(" ");
  } else {
    const m = half(text).match(LINE);
    if (!m) return { reason: "価格が見つかりません" };
    if (/[-−▲△]$/.test(m[1])) return { reason: "価格がマイナスに見えます" };
    price = toNumber(m[2], m[3]);
    name = text.slice(0, m[1].length).trim();
  }
  if (!(price > 0)) return { reason: "価格は0より大きい数で入れてください" };
  if (price > MAX_PRICE) return { reason: "価格が大きすぎます（1,000万円まで）" };
  return { name, price, many };
}

const HEADER = /商品|品名|品目|名前|価格|値段|単価|売価/;

/**
 * 貼り付けた文字をまとめて計算する。
 * 返り値：rows（計算できた行）、skipped（読めなかった行）、inexact（税抜が1円ずれうる行の数）、
 *         modeDiff（端数処理を変えると1%の税込が変わる行の数）、many（数字の列が2つ以上あった行の数）
 */
export function convertList({ text = "", kind = "incl", mode = "floor" } = {}) {
  const NG = (reason) => ({ valid: false, reason, rows: [], skipped: [] });
  if (!Object.hasOwn(MODES, mode)) return NG("端数処理を選んでください。");
  if (kind !== "incl" && kind !== "excl") return NG("今の価格が税込か税抜かを選んでください。");
  const lines = String(text).split(/\r\n|\r|\n/);
  const rows = [];
  const skipped = [];
  let used = 0;
  for (const [i, line] of lines.entries()) {
    if (!line.trim()) continue;
    if (++used > MAX_LINES) return NG(`一度に計算できるのは${MAX_LINES.toLocaleString("ja-JP")}行までです。分けて貼り付けてください。`);
    const p = parseLine(line);
    if (used === 1 && p.reason && HEADER.test(line)) continue; // 表の見出しの行
    if (!p.reason && kind === "incl" && !Number.isInteger(p.price)) p.reason = "税込の価格に小数があります";
    if (!p.reason && Math.abs(p.price * 100 - Math.round(p.price * 100)) > 1e-6) p.reason = "税抜の小数は2けたまでです";
    if (p.reason) skipped.push({ line: i + 1, text: line.trim().slice(0, 40), reason: p.reason });
    else rows.push({ line: i + 1, name: p.name, many: p.many, ...convert(p.price, kind, mode) });
  }
  if (!rows.length) return { ...NG(skipped.length ? "価格を読み取れる行がありません。" : "商品名と価格を入れてください。"), skipped };
  const price = (r) => (kind === "incl" ? r.old : r.excl);
  return {
    valid: true,
    rows,
    skipped,
    inexact: rows.filter((r) => !r.exact).length,
    modeDiff: rows.filter((r) => new Set(Object.keys(MODES).map((m) => convert(price(r), kind, m).now)).size > 1).length,
    many: rows.filter((r) => r.many).length,
  };
}

/** 表計算に貼れる形（タブ区切り） */
export const toTsv = (rows) => [["商品名", "税抜", "税込8%", "税込1%"], ...rows.map((r) => [r.name, r.excl, r.old, r.now])].map((c) => c.join("\t")).join("\n");
