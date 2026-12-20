// 賃貸の初期費用の目安（純粋関数。ブラウザと Node の両方で使う）
// 仲介手数料の上限：宅地建物取引業者の報酬額の告示（昭和45年建設省告示第1552号）。
//   貸主・借主の合計で借賃の1か月分×1.1（消費税10%込み）まで。居住用は、依頼を受けるときに承諾がない限り
//   借主から受け取れるのは借賃の0.5か月分×1.1（＝0.55か月分）まで。借賃は消費税を含まない額。
// 金額はすべて円。円未満は切り捨て（日割りなどの端数処理は不動産会社により異なる）。

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const round6 = (x) => Math.round(x * 1e6) / 1e6;
const floorYen = (x) => Math.floor(round6(x));

export const BROKER_MODES = { half: 5, full: 10, none: 0 }; // 借賃の何か月分（10分の1単位）

/** 入居日（"YYYY-MM-DD"）→ { days（入居日〜月末の日数、入居日を含む）, dim（その月の日数）, y, m }。不正なら null。 */
export function moveInDays(s) {
  const mt = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s ?? "").trim());
  if (!mt) return null;
  const y = Number(mt[1]);
  const m = Number(mt[2]);
  const d = Number(mt[3]);
  if (m < 1 || m > 12 || d < 1) return null;
  const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
  if (d > dim) return null;
  return { days: dim - d + 1, dim, y, m, d };
}

/**
 * @param {object} p
 * @param {number} p.rent            家賃（月額、税抜の借賃）【必須】
 * @param {number} [p.mgmt]          管理費・共益費（月額）
 * @param {number} [p.depositMonths] 敷金（か月分）
 * @param {number} [p.keyMonths]     礼金（か月分）
 * @param {"half"|"full"|"none"} [p.broker] 仲介手数料：0.5か月分＋税 / 1か月分＋税 / なし（既定 half）
 * @param {number} [p.taxRate]       消費税率（既定 0.10）
 * @param {string} [p.moveIn]        入居日 "YYYY-MM-DD"。空欄なら日割り家賃は0円
 * @param {boolean} [p.advance]      入居月の翌月分の家賃を前払いするか（前家賃）
 * @param {number} [p.guaranteePct]  保証会社：（家賃＋管理費）の何%か（空欄=0）
 * @param {number} [p.insurance]     火災保険料（円）
 * @param {number} [p.keyFee]        鍵交換代（円）
 * @param {number} [p.other]         その他（円）
 */
export function chintaiShoki(p = {}) {
  if (empty(p.rent)) return NG("家賃を入れてください。");
  const rent = Number(p.rent);
  const mgmt = empty(p.mgmt) ? 0 : Number(p.mgmt);
  const dep = empty(p.depositMonths) ? 0 : Number(p.depositMonths);
  const key = empty(p.keyMonths) ? 0 : Number(p.keyMonths);
  const taxRate = empty(p.taxRate) ? 0.1 : Number(p.taxRate);
  const gp = empty(p.guaranteePct) ? 0 : Number(p.guaranteePct);
  const ins = empty(p.insurance) ? 0 : Number(p.insurance);
  const keyFee = empty(p.keyFee) ? 0 : Number(p.keyFee);
  const other = empty(p.other) ? 0 : Number(p.other);
  const nums = [rent, mgmt, dep, key, taxRate, gp, ins, keyFee, other];
  if (!nums.every(Number.isFinite)) return NG("数字で入れてください。");
  if (nums.some((n) => n < 0)) return NG("0 以上の数で入れてください。");
  if (rent <= 0) return NG("家賃は 0 より大きい数で入れてください。");
  const mode = p.broker in BROKER_MODES ? p.broker : "half";

  const monthly = rent + mgmt;
  const deposit = floorYen(rent * dep);
  const keyMoney = floorYen(rent * key);
  // 仲介手数料＝借賃（家賃のみ・税抜）× か月分 ×（1+消費税）
  const brokerBase = floorYen((rent * BROKER_MODES[mode]) / 10);
  const brokerTax = floorYen(brokerBase * taxRate);
  const broker = brokerBase + brokerTax;

  const mi = empty(p.moveIn) ? null : moveInDays(p.moveIn);
  if (!empty(p.moveIn) && !mi) return NG("入居日は「2027-02-15」の形の日付で入れてください。");
  // 日割り家賃（入居日〜月末）＝（家賃＋管理費）×日数÷その月の日数
  const prorata = mi ? floorYen((monthly * mi.days) / mi.dim) : 0;
  const advance = p.advance ? monthly : 0; // 前家賃＝翌月分の家賃（＋管理費）
  const guarantee = floorYen((monthly * gp) / 100);

  const items = [
    { key: "deposit", name: "敷金", amount: deposit, note: `家賃${dep}か月分（退去時に原状回復費を引いて戻る分）` },
    { key: "keyMoney", name: "礼金", amount: keyMoney, note: `家賃${key}か月分（戻らない）` },
    { key: "broker", name: "仲介手数料", amount: broker, note: mode === "none" ? "なし" : `家賃${mode === "half" ? "0.5" : "1"}か月分＋消費税` },
    { key: "prorata", name: "日割り家賃（入居月）", amount: prorata, note: mi ? `${mi.m}月${mi.d}日〜月末の ${mi.days}日 ÷ ${mi.dim}日` : "入居日を入れると計算します" },
    { key: "advance", name: "前家賃（翌月分）", amount: advance, note: p.advance ? "家賃＋管理費の1か月分" : "なし" },
    { key: "guarantee", name: "保証会社", amount: guarantee, note: `（家賃＋管理費）の${gp}%` },
    { key: "insurance", name: "火災保険料", amount: floorYen(ins), note: "入力" },
    { key: "keyFee", name: "鍵交換代", amount: floorYen(keyFee), note: "入力" },
    { key: "other", name: "その他", amount: floorYen(other), note: "入力" },
  ];
  const total = items.reduce((s, x) => s + x.amount, 0);
  return {
    valid: true,
    items,
    total,
    monthly,
    months: total / rent, // 家賃（管理費を除く）の何か月分
    monthsWithMgmt: total / monthly,
    refundable: deposit, // 敷金（戻る可能性がある分）
    brokerBase,
    brokerTax,
    brokerLimitHalf: floorYen(floorYen(rent / 2) * (1 + taxRate)), // 参考：0.5か月分＋税
    brokerLimitFull: floorYen(rent * (1 + taxRate)), // 参考：1か月分＋税（承諾がある場合の上限）
  };
}

/** 入居日の初めの値：渡した日の、次の月の1日（"YYYY-MM-DD"） */
export function nextMonthFirst(now) {
  const y = now.getFullYear() + (now.getMonth() === 11 ? 1 : 0);
  const m = ((now.getMonth() + 1) % 12) + 1;
  return `${y}-${String(m).padStart(2, "0")}-01`;
}
