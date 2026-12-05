// 受験費用の合計の目安（純粋関数。ブラウザと Node の両方で使う）
// 大学入学共通テストの検定料（令和9年度試験＝2027年1月実施）：3教科以上 18,000円、2教科以下 12,000円、
// 成績閲覧を希望する場合は手数料 300円を検定料と一緒に支払う（大学入試センター 受験案内 B-5）。
// 各大学の受験料・交通費などは入力式。金額は円。

export const KYOTSU = {
  "3+": { label: "3教科以上", fee: 18000 },
  "2-": { label: "2教科以下", fee: 12000 },
  none: { label: "受験しない", fee: 0 },
};
export const KYOTSU_VIEW_FEE = 300; // 成績閲覧手数料
export const NATIONAL_STANDARD_FEE = 17000; // 国立大学の検定料の標準額（学部）

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const floorYen = (x) => Math.floor(Math.round(x * 1e6) / 1e6);

/**
 * @param {object} p
 * @param {"3+"|"2-"|"none"} [p.kyotsu] 共通テストの受験教科数（既定 none）
 * @param {boolean} [p.kyotsuView]      成績閲覧を希望する（+300円）
 * @param {number} [p.publicCount]  国公立の2次試験の受験校数（空欄=0）
 * @param {number} [p.publicFee]    国公立の1校あたり受験料
 * @param {number} [p.privateCount] 私立の受験回数（学部・方式ごと）
 * @param {number} [p.privateFee]   私立の1回あたり受験料
 * @param {number} [p.trips]        受験のための移動の回数（往復）
 * @param {number} [p.tripCost]     1回（往復）の交通費
 * @param {number} [p.nights]       宿泊数（合計）
 * @param {number} [p.nightCost]    1泊の宿泊費
 * @param {number} [p.deferFee]     併願校などに納める入学金（延納・入学しない学校の分）
 * @param {number} [p.other]        その他（参考書・写真代・食費など）
 */
export function jukenHiyou(p = {}) {
  const kyotsu = p.kyotsu in KYOTSU ? p.kyotsu : "none";
  const g = (v) => (empty(v) ? 0 : Number(v));
  const pc = g(p.publicCount);
  const pf = g(p.publicFee);
  const rc = g(p.privateCount);
  const rf = g(p.privateFee);
  const tr = g(p.trips);
  const tc = g(p.tripCost);
  const ng = g(p.nights);
  const nc = g(p.nightCost);
  const df = g(p.deferFee);
  const ot = g(p.other);
  const nums = [pc, pf, rc, rf, tr, tc, ng, nc, df, ot];
  if (!nums.every(Number.isFinite)) return NG("数字で入れてください。");
  if (nums.some((n) => n < 0)) return NG("0 以上の数で入れてください。");

  const kyotsuFee = KYOTSU[kyotsu].fee;
  const viewFee = kyotsu !== "none" && p.kyotsuView ? KYOTSU_VIEW_FEE : 0;
  const items = [
    { key: "kyotsu", name: "大学入学共通テストの検定料", amount: kyotsuFee + viewFee, note: kyotsu === "none" ? "受験しない" : `${KYOTSU[kyotsu].label} ${kyotsuFee.toLocaleString("ja-JP")}円${viewFee ? ` ＋ 成績閲覧 ${KYOTSU_VIEW_FEE}円` : ""}` },
    { key: "public", name: "国公立大学の受験料", amount: floorYen(pc * pf), note: `${pc}校 × ${pf.toLocaleString("ja-JP")}円` },
    { key: "private", name: "私立大学の受験料", amount: floorYen(rc * rf), note: `${rc}回 × ${rf.toLocaleString("ja-JP")}円` },
    { key: "travel", name: "交通費", amount: floorYen(tr * tc), note: `${tr}回 × ${tc.toLocaleString("ja-JP")}円` },
    { key: "hotel", name: "宿泊費", amount: floorYen(ng * nc), note: `${ng}泊 × ${nc.toLocaleString("ja-JP")}円` },
    { key: "defer", name: "入学金（入学しない学校に納める分）", amount: floorYen(df), note: "入力" },
    { key: "other", name: "その他", amount: floorYen(ot), note: "入力" },
  ];
  const total = items.reduce((s, x) => s + x.amount, 0);
  const examFees = items[0].amount + items[1].amount + items[2].amount;
  return {
    valid: true,
    items,
    total,
    examFees, // 検定料・受験料だけの合計
    otherCosts: total - examFees,
    count: (kyotsu === "none" ? 0 : 1) + Math.floor(pc) + Math.floor(rc),
  };
}
