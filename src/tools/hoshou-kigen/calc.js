// 家電の保証期限と残り日数。純粋関数（DOM・外部通信なし）。日付は暦の日数だけで数える。
//
// 期限日の数え方（mode）
//   "day1"（初期値）：購入日を1日目として数え、応当日の前日まで。
//   "same"           ：応当日まで。
// 応当日がない月（例：1月31日の1か月後の2月31日）は、どちらの方式でも「その月の末日」を期限日にする。
//   根拠：民法 第143条第2項ただし書「月又は年によって期間を定めた場合において、最後の月に応当する日がないときは、
//   その月の末日に満了する。」（e-Gov 法令検索で条文を確認）。"day1" でも、末日を期限日そのものとし、さらに1日戻さない。
// 延長保証の月数は「購入日からの通算の月数」。

export const MODES = { day1: "購入日を1日目として、応当日の前日まで", same: "応当日まで" };
export const MONTHS_MAX = 600;

const isBlank = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "") || (typeof v === "number" && Number.isNaN(v));

/** 今日の日付（日本時間）"YYYY-MM-DD"。端末のタイムゾーンに左右されない。 */
export function todayJST(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null; // 2月30日など
  return { y, mo, d };
}
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const dim = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate(); // mo は 1〜12

/** 日数の差（toISO − fromISO）。実在しない日付は NaN */
export function daysBetween(fromISO, toISO) {
  const a = parseISO(fromISO), b = parseISO(toISO);
  if (!a || !b) return NaN;
  return (Date.UTC(b.y, b.mo - 1, b.d) - Date.UTC(a.y, a.mo - 1, a.d)) / 86400000;
}

/**
 * 購入日から months か月の保証の期限日。
 * @returns {{expiry:string, clamped:boolean}} clamped: 応当日がなく、その月の末日にした
 */
export function warrantyEnd(purchaseISO, months, mode = "day1") {
  const p = parseISO(purchaseISO);
  if (!p || !Number.isInteger(months) || months < 1 || months > MONTHS_MAX) return null;
  const idx = p.y * 12 + (p.mo - 1) + months;
  const ty = Math.floor(idx / 12), tm = (idx % 12) + 1;
  const last = dim(ty, tm);
  if (p.d > last) return { expiry: iso(Date.UTC(ty, tm - 1, last)), clamped: true };
  const corr = Date.UTC(ty, tm - 1, p.d);
  return { expiry: iso(mode === "same" ? corr : corr - 86400000), clamped: false };
}

function parseMonths(v) {
  if (isBlank(v)) return null;
  const n = typeof v === "number" ? v : Number(String(v).trim().replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s]/g, ""));
  if (!Number.isInteger(n) || n < 1 || n > MONTHS_MAX) return NaN;
  return n;
}

const bucket = (days) => (days < 0 ? "expired" : days <= 30 ? "within30" : days <= 90 ? "within90" : "later");

/**
 * 1行。it: {name, purchase, makerMonths, extMonths}
 * status: "skip"（全部空欄）| "invalid" | "ok"
 */
export function calcRow(it, todayISO, mode = "day1") {
  const name = it.name ?? "";
  const out = (status, extra = {}) => ({ name, status, ...extra });
  if (isBlank(it.purchase) && isBlank(it.makerMonths) && isBlank(it.extMonths) && String(name).trim() === "") return out("skip");
  if (isBlank(it.purchase)) return out("invalid", { reason: "購入日を入れてください" });
  if (!parseISO(it.purchase)) return out("invalid", { reason: "購入日が正しくありません" });
  const mk = parseMonths(it.makerMonths);
  if (mk === null) return out("invalid", { reason: "メーカー保証の月数を入れてください" });
  if (Number.isNaN(mk)) return out("invalid", { reason: `メーカー保証の月数は1〜${MONTHS_MAX}の整数で入れてください` });
  const ex = parseMonths(it.extMonths);
  if (Number.isNaN(ex)) return out("invalid", { reason: `延長保証の月数は1〜${MONTHS_MAX}の整数で入れてください` });
  if (ex !== null && ex <= mk) return out("invalid", { reason: "延長保証は、購入日からの通算の月数で入れます（メーカー保証より長い月数にしてください）" });

  const make = (kind, label, months) => {
    const e = warrantyEnd(it.purchase, months, mode);
    const days = daysBetween(todayISO, e.expiry);
    return { kind, label, months, expiry: e.expiry, clamped: e.clamped, days, bucket: bucket(days) };
  };
  const maker = make("maker", "メーカー保証", mk);
  const ext = ex === null ? null : make("ext", "延長保証", ex);
  const last = ext || maker;
  const state = last.days < 0 ? "expired" : maker.days >= 0 ? "maker" : "ext";
  return out("ok", { purchase: String(it.purchase).trim(), maker, ext, state });
}

/** 全行。entries は全保証を「期限が近い順」に並べたもの（期限内を日数の昇順→期限切れは新しく切れた順）。同じ日数は入力順。 */
export function calcAll(items, todayISO, mode = "day1") {
  const rows = items.map((it, index) => ({ ...calcRow(it, todayISO, mode), index })).filter((r) => r.status !== "skip");
  const ok = rows.filter((r) => r.status === "ok");
  const entries = [];
  for (const r of ok) for (const w of [r.maker, r.ext]) if (w) entries.push({ ...w, name: r.name, index: r.index, purchase: r.purchase });
  const rank = (e) => (e.days >= 0 ? 0 : 1);
  entries.sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? a.days - b.days : b.days - a.days) || a.index - b.index || (a.kind === "maker" ? -1 : 1));
  return {
    rows,
    entries,
    okCount: ok.length,
    invalidCount: rows.length - ok.length,
    activeCount: entries.filter((e) => e.days >= 0).length,
    expiredCount: entries.filter((e) => e.days < 0).length,
  };
}
