// 浄水器のカートリッジはいつ替える・年に何個（純粋関数。ブラウザと Node の両方で使う）
//   水の量で決まる日数 ＝ 総ろ過水量 ÷ 1日に通す量（切り捨て）
//   交換までの日数 ＝ 水の量で決まる日数と、取替時期の目安（期間）の短いほう
// 期間が「か月」のとき、1か月は 365÷12 日。30日で数えると、12か月もつ物が「年2個」になってしまうため

export const YEAR_DAYS = 365;
export const UNITS = {
  day: { name: "日", max: 1095 },
  week: { name: "週間", max: 156 },
  month: { name: "か月", max: 36 },
};
export const TOTAL_MIN = 50; // これより小さい値は「ろ過流量（L/分）」との取りちがえとみなす
const EPS = 1e-9;

const NG = (reason) => ({ valid: false, reason });
const toNum = (v) => (v === undefined || v === null || v === "" ? NaN : Number(v));
const ceil = (x) => Math.ceil(x - EPS);
const floor = (x) => Math.floor(x + EPS);

/** 今日の日付（日本時間）"YYYY-MM-DD" */
export const todayJST = (now = new Date()) => new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);

const iso = (t) => new Date(t).toISOString().slice(0, 10);
function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return iso(t) === s ? { y: +m[1], mo: +m[2] - 1, d: +m[3], t } : null;
}
const addDays = (p, n) => iso(p.t + n * 86400000);
// 同じ日付がない月（1/31 の1か月後など）は、その月の末日
function addMonths(p, n) {
  const last = new Date(Date.UTC(p.y, p.mo + n + 1, 0)).getUTCDate();
  return iso(Date.UTC(p.y, p.mo + n, Math.min(p.d, last)));
}

/**
 * 1日に通す浄水の量（L）
 * mode "liter"：L をそのまま／"pot"：ポットの杯数 × ろ過水容量／"tap"：流す分数 × ろ過流量（L/分）
 */
export function dailyLiters(p = {}) {
  const mode = p.dayMode ?? "liter";
  if (mode === "liter") {
    const v = toNum(p.liter);
    if (!(v > 0)) return NG("1日に通す浄水の量（家族全員の合計）を入れてください。");
    if (v > 200) return NG("1日に通す量が 200L を超えています。mL ではなく L で入れてください（1,000mL ＝ 1L）。");
    return { valid: true, liters: v };
  }
  if (mode === "pot") {
    const n = toNum(p.cups), c = toNum(p.capacity);
    if (!(n > 0 && n <= 50)) return NG("1日にポットで浄水する回数を、0 より大きく 50 以下で入れてください。");
    if (!(c > 0)) return NG("1回に浄水できる量（ろ過水容量）を入れてください。");
    if (c > 10) return NG("1回に浄水できる量が 10L を超えています。mL ではなく L で入れてください（1,100mL ＝ 1.1L）。");
    return { valid: true, liters: n * c };
  }
  if (mode === "tap") {
    const m = toNum(p.minutes), f = toNum(p.flow);
    if (!(m > 0 && m <= 120)) return NG("1日に浄水を流す時間を、0 より大きく 120分以下で入れてください。");
    if (!(f > 0)) return NG("ろ過流量（L/分）を入れてください。");
    if (f > 20) return NG("ろ過流量が 20L/分 を超えています。総ろ過水量（L）を入れていないか確かめてください。");
    return { valid: true, liters: m * f };
  }
  return NG("1日の量の入れ方を選んでください。");
}

/**
 * @param {object} p
 * @param {number} p.total   総ろ過水量（L）
 * @param {number} p.period  取替時期の目安（整数）
 * @param {"day"|"week"|"month"} p.unit
 * @param {string} [p.start] 使い始めた日 "YYYY-MM-DD"
 * @param {number} [p.spare] 家にある予備（個）
 * ほか dailyLiters の項目
 */
export function cartridge(p = {}) {
  const total = toNum(p.total);
  if (!(total > 0)) return NG("総ろ過水量（L）を入れてください。箱か説明書の「浄水能力」の欄にあります。");
  if (total < TOTAL_MIN) return NG(`総ろ過水量が ${TOTAL_MIN}L より小さい値です。「ろ過流量（L/分）」を入れていませんか。「総ろ過水量 ◯◯L」の値を入れてください。`);
  if (total > 50000) return NG("総ろ過水量は 50,000L 以下で入れてください。");
  const unit = UNITS[p.unit ?? "month"];
  if (!unit) return NG("取替時期の目安の単位を選んでください。");
  const period = toNum(p.period);
  if (!(period > 0)) return NG("取替時期の目安を入れてください。箱か説明書に「約◯か月」「◯週間」とあります。");
  if (!(Number.isInteger(period) && period <= unit.max)) return NG(`取替時期の目安は 1〜${unit.max.toLocaleString("ja-JP")}${unit.name}の整数で入れてください。`);
  const day = dailyLiters(p);
  if (!day.valid) return day;
  const waterDays = floor(total / day.liters);
  if (waterDays < 1) return NG("1日の量が総ろ過水量を超えています。2つの値を確かめてください。");
  const spare = p.spare === "" || p.spare === undefined || p.spare === null ? 0 : Number(p.spare);
  if (!(Number.isInteger(spare) && spare >= 0 && spare <= 99)) return NG("家にある予備は 0〜99 の整数で入れてください。");
  let start = null;
  if (p.start) {
    start = parseISO(p.start);
    if (!start || start.y < 2000 || start.y > 2100) return NG("使い始めた日を確かめてください。");
  }

  const isMonth = p.unit === undefined || p.unit === "month";
  const periodExact = isMonth ? (period * YEAR_DAYS) / 12 : period * (p.unit === "week" ? 7 : 1);
  const periodDays = floor(periodExact);
  const rule = waterDays < periodDays ? "water" : waterDays === periodDays ? "both" : "period";
  const days = Math.min(waterDays, periodDays);
  const perYear = YEAR_DAYS / (rule === "water" ? waterDays : periodExact); // 期間で決まるときは月数のまま数える（3か月なら年4個）
  const yearCount = ceil(perYear);
  // 「1日10Lで約3か月」の 900L のように、箱の月数は1か月を30日とみた丸めのことが多い。水の量の日数が 30日×月数 以上なら
  // 「表示どおり」とみて、月数で数えた個数（yearLow）も返す。違いが出るのは 3・4・6・12か月（1年の終わりに1個ふえるかどうか）
  const nearLabel = isMonth && rule === "water" && waterDays >= period * 30;
  const yearLow = nearLabel ? Math.min(yearCount, ceil(12 / period)) : yearCount;
  const buyOf = (n) => Math.max(0, n - spare);
  const r = { valid: true, dayLiters: day.liters, waterDays, periodDays, days, rule, perYear, yearCount, yearLow, buy: buyOf(yearCount), buyLow: buyOf(yearLow), spare };
  if (start) {
    const byWater = addDays(start, waterDays);
    const byPeriod = isMonth ? addMonths(start, period) : addDays(start, periodDays);
    r.next = byWater < byPeriod ? byWater : byPeriod;
  }
  return r;
}
