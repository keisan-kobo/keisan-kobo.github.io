// 家電の電気代計算（純粋関数。ブラウザと Node の両方で使う）
//   電気代（円）＝ 消費電力（W）÷ 1000 × 使用時間（h）× 電気料金単価（円/kWh）

export const DEFAULT_TARIFF = 31; // 円/kWh（全国家庭電気製品公正取引協議会の目安単価、税込）
export const DEFAULT_MONTH_DAYS = 30;
export const DEFAULT_YEAR_DAYS = 365;

// 季節家電の目安（W）。lo＝弱・省エネ運転側、hi＝強・最大側。製品・運転状況で大きく変わるため「目安」。
// verified: 公式の仕様ページで値を確認できたもの（製品の一例）。それ以外は一般的な目安。
export const APPLIANCES = [
  { key: "blanket", name: "電気毛布（しき毛布）", lo: 20, hi: 54, note: "定格 54W（Panasonic DB-U13T）。温度制御で平均はこれより低い", verified: true },
  { key: "kotatsu", name: "こたつ", lo: 150, hi: 500, note: "150〜500W 程度の目安（機種で大きく違う）。温度調節で入り切りするため平均は低め", verified: false },
  { key: "hotcarpet", name: "ホットカーペット（2畳）", lo: 200, hi: 580, note: "2畳で 580W（Panasonic DC-2KM の定格＝最大側）。平均はこれより低い。弱は目安", verified: true },
  { key: "ceramic", name: "セラミックファンヒーター", lo: 600, hi: 1200, note: "600W / 1200W の2段階切替（アイリスオーヤマ ACH-LDSW12A-W の定格。3段階の機種もある）", verified: true },
  { key: "oil", name: "オイルヒーター", lo: 500, hi: 1200, note: "暖房能力の目安：弱 約500W / 中 約700W / 強 約1200W（デロンギ RHJ65L0712、自動調整）。サーモで入り切りする", verified: true },
  { key: "aircon", name: "エアコン（暖房・6〜8畳）", lo: 200, hi: 600, note: "運転状況で大きく変わる。下の「期間消費電力量」で見る方法が確実", verified: false },
  { key: "fan", name: "扇風機", lo: 20, hi: 40, note: "AC モーターは 30〜40W、DC モーターは 10〜20W 前後が一般的", verified: false },
  { key: "circulator", name: "サーキュレーター", lo: 15, hi: 40, note: "DC モーターは 10〜20W、AC は 30W台が一般的", verified: false },
];

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });

// 必須の数値：空欄は null、数字でなければ NaN
function req(v) {
  if (empty(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}
// 任意の数値：空欄なら既定値
function opt(v, dflt) {
  if (empty(v)) return dflt;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const jp = (n, d = 0) => roundTo(n, d).toLocaleString("ja-JP", { maximumFractionDigits: d });

/** 季節の家電の比較表の行（HTML）。初めの値（31円・1日4時間・30日）の行は body.html に同じものを書いてある */
export function seasonRowsHTML(tariff, hours, monthDays) {
  return APPLIANCES.map((a) => {
    const hourLo = (a.lo / 1000) * tariff;
    const hourHi = (a.hi / 1000) * tariff;
    return `<tr><td><strong>${esc(a.name)}</strong><br><span class="small">${esc(a.note)}</span><br><button type="button" class="sub" data-w="${a.lo}">弱 ${a.lo}W</button> <button type="button" class="sub" data-w="${a.hi}">強 ${a.hi}W</button></td>` +
      `<td class="num">${a.lo}〜${a.hi} W${a.verified ? "" : "（目安）"}</td><td class="num">${jp(hourLo, 1)}〜${jp(hourHi, 1)} 円</td><td class="num">${jp(hourLo * hours * monthDays)}〜${jp(hourHi * hours * monthDays)} 円</td></tr>`;
  }).join("\n");
}

/** ポータブル電源を空から満充電にする電気代（円）。loss は充電のときに失われる割合（0〜1未満） */
export function chargeCost(wh, loss = 0, tariff = DEFAULT_TARIFF) {
  return ((wh / 1000) * tariff) / (1 - loss);
}

/**
 * 消費電力（W）と使い方から電気代を出す。
 * @param {object} p
 * @param {number} p.watts        消費電力（W）【必須・0以上】
 * @param {number} p.hoursPerDay  1日の使用時間（h）【必須・0〜24】
 * @param {number} [p.tariff]     単価（円/kWh、空欄=31）
 * @param {number} [p.monthDays]  1か月の使用日数（空欄=30、1以上31以下）
 * @param {number} [p.yearDays]   1年の使用日数（空欄=365、1以上366以下）
 * @returns 1時間・1日・1か月・1年の電力量(kWh)と電気代(円)
 */
export function applianceCost(p = {}) {
  const watts = req(p.watts);
  const hours = req(p.hoursPerDay);
  if (watts === null) return NG("消費電力（W）を入れてください。");
  if (hours === null) return NG("1日の使用時間を入れてください。");
  const tariff = opt(p.tariff, DEFAULT_TARIFF);
  const monthDays = opt(p.monthDays, DEFAULT_MONTH_DAYS);
  const yearDays = opt(p.yearDays, DEFAULT_YEAR_DAYS);
  if (!(watts >= 0)) return NG("消費電力は 0 以上の数で入れてください。");
  if (!(hours >= 0 && hours <= 24)) return NG("1日の使用時間は 0〜24 時間で入れてください。");
  if (!(tariff >= 0)) return NG("電気料金の単価は 0 以上の数で入れてください。");
  if (!(monthDays >= 0 && monthDays <= 31)) return NG("1か月の日数は 0〜31 で入れてください。");
  if (!(yearDays >= 0 && yearDays <= 366)) return NG("1年の使用日数は 0〜366 で入れてください。");

  const kwhHour = watts / 1000;
  const kwhDay = kwhHour * hours;
  const kwhMonth = kwhDay * monthDays;
  const kwhYear = kwhDay * yearDays;
  return {
    valid: true,
    tariff,
    kwhHour,
    kwhDay,
    kwhMonth,
    kwhYear,
    hour: kwhHour * tariff,
    day: kwhDay * tariff,
    month: kwhMonth * tariff,
    year: kwhYear * tariff,
    zero: watts === 0 || tariff === 0,
  };
}

/**
 * 消費電力量（kWh）と、その期間（日）から電気代を出す。
 * 年間消費電力量（冷蔵庫など）なら days=365、エアコンの期間消費電力量なら days=その期間の日数。
 * @param {number} kwh   期間の消費電力量（kWh）【必須・0以上】
 * @param {number} days  期間の日数【必須・0より大きい。年間なら 365】
 * @param {number} [tariff] 単価（空欄=31）
 */
export function energyCost(kwh, days, tariff) {
  const e = req(kwh);
  const d = req(days);
  if (e === null) return NG("消費電力量（kWh）を入れてください。");
  if (d === null) return NG("期間（日数）を入れてください。");
  const t = opt(tariff, DEFAULT_TARIFF);
  if (!(e >= 0)) return NG("消費電力量は 0 以上の数で入れてください。");
  if (!(d > 0)) return NG("期間は 0 より大きい日数で入れてください。");
  if (!(t >= 0)) return NG("電気料金の単価は 0 以上の数で入れてください。");
  const kwhDay = e / d;
  return {
    valid: true,
    tariff: t,
    total: e * t, // 期間の電気代
    kwhDay,
    day: kwhDay * t,
    month30: kwhDay * 30 * t, // 30日あたり
    year365: kwhDay * 365 * t, // 365日あたり（期間が1年でないときは同じペースで続けた場合の参考値）
    avgW: (kwhDay / 24) * 1000, // 24時間つけっぱなしと考えたときの平均の W
  };
}

// 表示用の丸め（桁指定。浮動小数点の誤差で 12.499999 のようにならないよう先に丸める）
export function roundTo(n, digits = 0) {
  if (!Number.isFinite(n)) return NaN;
  const k = 10 ** digits;
  return Math.round(Math.round(n * k * 1e6) / 1e6) / k;
}
