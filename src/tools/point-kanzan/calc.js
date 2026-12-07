// ポイント・マイルの円換算合計と有効期限までの日数。純粋関数（DOM・外部通信なし）。
// 円換算 ＝ 残高 × レート。浮動小数点を使わず、10進の文字列を BigInt の整数にして計算する。
// 端数：1行ごとに円未満を切り捨て（多めに見積もらない）。合計は切り捨て後の各行の合計。

const isBlank = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (typeof v === "number" && Number.isNaN(v));
export const MAX_DECIMALS = 6; // 残高・レートの小数点以下の最大桁数
const MAX_BALANCE_INT_DIGITS = 9; // 残高の整数部は9桁まで（約10億未満）
const MAX_RATE_INT_DIGITS = 6; // レートの整数部は6桁まで

/** 全角数字・カンマ・空白を直して、0以上の10進数だけ受け付ける。成功: {int: BigInt, scale: 小数桁数}、失敗: null */
export function parseDecimal(v, maxIntDigits) {
  let s;
  if (typeof v === "number") {
    if (!Number.isFinite(v)) return null;
    s = v.toFixed(MAX_DECIMALS + 2).replace(/0+$/, "").replace(/\.$/, ""); // 1e-7 のような表記を避ける
  } else {
    s = String(v).trim().replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s]/g, "");
  }
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return null;
  const intPart = m[1].replace(/^0+(?=\d)/, "");
  const frac = m[2] ?? "";
  if (intPart.length > maxIntDigits || frac.length > MAX_DECIMALS) return null;
  return { int: BigInt(intPart + frac), scale: frac.length };
}

/** 残高×レートの円（円未満切り捨て）。入力が不正なら NaN。 */
export function toYen(balance, rate) {
  const b = parseDecimal(balance, MAX_BALANCE_INT_DIGITS);
  const r = parseDecimal(rate, MAX_RATE_INT_DIGITS);
  if (!b || !r) return NaN;
  const div = 10n ** BigInt(b.scale + r.scale);
  return Number((b.int * r.int) / div); // 正の数どうしなので BigInt の除算は切り捨て
}

/** 今日の日付（日本時間）"YYYY-MM-DD"。端末のタイムゾーンに左右されない。 */
export function todayJST(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// "YYYY-MM-DD" → 日数（UTC 0時。夏時間に影響されない）。実在しない日付は NaN
function dayNumber(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
  if (!m) return NaN;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return NaN; // 2月30日など
  return t / 86400000;
}
export function daysBetween(fromISO, toISO) {
  return dayNumber(toISO) - dayNumber(fromISO);
}

/** 期限までの日数の区分。expired: 期限日の翌日以降 / within30: 0〜30日 / within90: 31〜90日 / later: 91日以降 */
export function bucketOf(days) {
  if (days < 0) return "expired";
  if (days <= 30) return "within30";
  if (days <= 90) return "within90";
  return "later";
}

/**
 * 1行を計算する。
 * @param {{name?:string, balance:number|string, rate:number|string, expiry?:string}} it
 * @param {string} todayISO 今日 "YYYY-MM-DD"（日本時間。todayJST() で得る）
 * @returns status: "skip"（全部空欄）| "invalid" | "ok"。ok のとき yen・days（期限なしは null）・bucket（"none" を含む）
 */
export function calcRow(it, todayISO) {
  const name = it.name ?? "";
  const out = (status, extra = {}) => ({ name, status, ...extra });
  if (isBlank(it.balance) && isBlank(it.rate) && isBlank(it.expiry) && String(name).trim() === "") return out("skip");

  if (isBlank(it.balance)) return out("invalid", { reason: "残高を入れてください" });
  if (isBlank(it.rate)) return out("invalid", { reason: "円換算レート（1ポイントが何円か）を入れてください" });
  const yen = toYen(it.balance, it.rate);
  if (Number.isNaN(yen)) {
    const bOk = parseDecimal(it.balance, MAX_BALANCE_INT_DIGITS);
    return out("invalid", {
      reason: bOk
        ? `レートは0以上の数で、整数部${MAX_RATE_INT_DIGITS}桁・小数${MAX_DECIMALS}桁までで入れてください`
        : `残高は0以上の数で、整数部${MAX_BALANCE_INT_DIGITS}桁・小数${MAX_DECIMALS}桁までで入れてください`,
    });
  }

  if (isBlank(it.expiry)) return out("ok", { yen, days: null, bucket: "none" });
  const days = daysBetween(todayISO, it.expiry);
  if (Number.isNaN(days)) return out("invalid", { reason: "有効期限の日付が正しくありません" });
  return out("ok", { yen, days, expiry: String(it.expiry).trim(), bucket: bucketOf(days) });
}

/** 並び：期限切れ・期限が近い順（日数の昇順）→ 期限なし → 入力が不正な行。同じ日数は入力順。 */
export function sortRows(rows) {
  const rank = (r) => (r.status === "ok" ? (r.days === null ? 1 : 0) : 2);
  return rows
    .map((r, i) => ({ ...r, index: i }))
    .sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? a.days - b.days : 0) || a.index - b.index);
}

export function calcAll(items, todayISO) {
  const all = items.map((it) => calcRow(it, todayISO)).filter((r) => r.status !== "skip");
  const rows = sortRows(all);
  const ok = rows.filter((r) => r.status === "ok");
  const empty = () => ({ count: 0, yen: 0 });
  const buckets = { expired: empty(), within30: empty(), within90: empty(), later: empty(), none: empty() };
  for (const r of ok) {
    buckets[r.bucket].count += 1;
    buckets[r.bucket].yen += r.yen;
  }
  const totalYen = ok.reduce((a, r) => a + r.yen, 0);
  return {
    rows,
    okCount: ok.length,
    invalidCount: rows.length - ok.length,
    totalYen,
    activeYen: totalYen - buckets.expired.yen, // 期限切れを除いた額
    buckets,
  };
}
