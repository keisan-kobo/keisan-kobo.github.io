import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { BRACKETS, FUKKO, MED_CAP, SELFMED_BASE, SELFMED_CAP, rateOf, incomeTax, salaryIncome, medicalDeduction, selfMedDeduction, effect, refund } from "../src/tools/iryouhi-koujo/calc.js";

// 根拠：国税庁 タックスアンサー No.1120 / 1129 / 2260 / 1410（令和8年4月1日現在法令等）

test("定数：上限200万円、セルフメディ 12,000円・上限88,000円、速算表7区分", () => {
  assert.equal(MED_CAP, 2000000);
  assert.equal(SELFMED_BASE, 12000);
  assert.equal(SELFMED_CAP, 88000);
  assert.equal(FUKKO, 1.021);
  assert.deepEqual(BRACKETS.map((b) => [b.from, b.pct, b.sub]), [
    [0, 5, 0], [1950000, 10, 97500], [3300000, 20, 427500], [6950000, 23, 636000],
    [9000000, 33, 1536000], [18000000, 40, 2796000], [40000000, 45, 4796000],
  ]);
});

test("所得税の速算表（手計算）：区分の境界の前後。税額は連続している", () => {
  const cases = [
    [0, 0], [999, 0], [1000, 50], [1949000, 97450], [1950000, 97500],
    [3299000, 232400], [3300000, 232500],
    [6949000, 962300], [6950000, 962500],
    [8999000, 1433770], [9000000, 1434000],
    [17999000, 4403670], [18000000, 4404000],
    [39999000, 13203600], [40000000, 13204000],
  ];
  for (const [t, tax] of cases) assert.equal(incomeTax(t), tax, `課税所得 ${t}`);
  assert.equal(incomeTax(3299999), 232400); // 千円未満切り捨て
  assert.equal(incomeTax(-5), 0);
  assert.equal(rateOf(1949999), 5);
  assert.equal(rateOf(1950000), 10);
  assert.equal(rateOf(3300000), 20);
  assert.equal(rateOf(40000000), 45);
});

test("手計算1（ページの例）：医療費215,980・補てん30,000・総所得4,760,000・控除1,500,000 → 控除85,980、還付8,780、住民税8,598", () => {
  const r = refund({ paid: 215980, reimbursed: 30000, income: 4760000, deductions: 1500000, otc: 0 });
  assert.equal(r.valid, true);
  assert.equal(r.med.net, 185980);
  assert.equal(r.med.threshold, 100000);
  assert.equal(r.med.deduction, 85980);
  assert.equal(r.taxable, 3260000);
  assert.equal(r.pct, 10);
  assert.equal(r.pctAuto, true);
  // 3,260,000×10%−97,500=228,500 → 3,174,000×10%−97,500=219,900。差 8,600×1.021=8,780.6 → 8,780
  assert.equal(r.med.bracket, 8780);
  assert.equal(r.med.refund, 8780);
  assert.equal(r.med.resident, 8598);
  assert.equal(r.better, "med");
});

test("手計算2：差し引く額は 10万円と総所得金額等の5%の小さい方（200万円未満は5%）", () => {
  assert.equal(medicalDeduction(150000, 0, 1500000).threshold, 75000);
  assert.equal(medicalDeduction(150000, 0, 1500000).deduction, 75000);
  assert.equal(medicalDeduction(300000, 0, 2000000).threshold, 100000); // 200万円ちょうどは10万円
  assert.equal(medicalDeduction(300000, 0, 2000000).deduction, 200000);
  assert.equal(medicalDeduction(300000, 0, 1000000).deduction, 250000); // 5%=50,000
  assert.equal(medicalDeduction(300000, 0, 0).deduction, 300000); // 所得0 → 差し引く額 0
});

test("手計算3：10万円以下は控除0、ちょうど10万円も0、10万1円で1円", () => {
  assert.equal(medicalDeduction(100000, 0, 5000000).deduction, 0);
  assert.equal(medicalDeduction(99999, 0, 5000000).deduction, 0);
  assert.equal(medicalDeduction(100001, 0, 5000000).deduction, 1);
  assert.equal(medicalDeduction(50000, 0, 5000000).deduction, 0);
});

test("手計算4：上限200万円（2,100,000−100,000 → 2,000,000）と、上限の1円手前", () => {
  assert.equal(medicalDeduction(3000000, 0, 10000000).deduction, 2000000);
  assert.equal(medicalDeduction(2100000, 0, 10000000).deduction, 2000000);
  assert.equal(medicalDeduction(2099999, 0, 10000000).deduction, 1999999);
  assert.equal(refund({ paid: 3000000, income: 10000000, deductions: 2000000 }).med.deduction, 2000000);
});

test("手計算5：補てんが医療費を超えても医療費は負にならず控除0。補てん空欄と0は同じ", () => {
  assert.equal(medicalDeduction(100000, 500000, 5000000).net, 0);
  assert.equal(medicalDeduction(100000, 500000, 5000000).deduction, 0);
  assert.equal(medicalDeduction(300000, 100000, 5000000).net, 200000);
  assert.equal(medicalDeduction(300000, 100000, 5000000).deduction, 100000);
  const a = refund({ paid: 300000, reimbursed: "", income: 5000000, pct: 10 });
  const b = refund({ paid: 300000, reimbursed: 0, income: 5000000, pct: 10 });
  assert.deepEqual(a, b);
  assert.equal(a.med.deduction, 200000);
});

test("手計算6：税率区分をまたぐ。課税所得3,350,000（20%）、控除100,000 → 3,250,000（10%）。還付15,315（単純に20%なら20,420）", () => {
  const r = refund({ paid: 200000, income: 5000000, deductions: 1650000 });
  assert.equal(r.taxable, 3350000);
  assert.equal(r.pct, 20);
  assert.equal(r.med.deduction, 100000);
  // 242,500（3,350,000×20%−427,500）→ 227,500（3,250,000×10%−97,500）。差15,000×1.021=15,315
  assert.equal(r.med.bracket, 15315);
  assert.equal(r.med.simple, 20420);
  assert.equal(r.med.refund, 15315);
  assert.equal(r.med.resident, 10000);
});

test("手計算7：控除額が課税所得を超える。課税所得50,000・控除200,000 → 効くのは50,000まで、還付2,552（2,500×1.021=2,552.5 切り捨て）", () => {
  const r = refund({ paid: 300000, income: 3000000, deductions: 2950000 });
  assert.equal(r.taxable, 50000);
  assert.equal(r.med.deduction, 200000);
  assert.equal(r.med.effective, 50000);
  assert.equal(r.med.bracket, 2552);
  assert.equal(r.med.refund, 2552);
  assert.equal(r.med.resident, 20000); // 住民税の課税所得の目安は 3,000,000−(2,950,000−1,040,000)−430,000＝660,000 で、控除の全部が効く
});

test("手計算8：所得控除が所得を超える（課税所得0）→ 還付0。所得0でも有効", () => {
  const r = refund({ paid: 300000, income: 1000000, deductions: 1500000 });
  assert.equal(r.valid, true);
  assert.equal(r.taxable, 0);
  assert.equal(r.med.refund, 0);
  const z = refund({ paid: 300000, income: 0, deductions: 0 });
  assert.equal(z.valid, true);
  assert.equal(z.med.deduction, 300000);
  assert.equal(z.med.refund, 0);
});

test("手計算9：税率だけ選ぶ（課税所得不明）→ 控除額×税率×1.021 の円未満切り捨て", () => {
  const r = refund({ paid: 200000, income: 5000000, pct: 10 });
  assert.equal(r.med.deduction, 100000);
  assert.equal(r.med.refund, 10210); // 100,000×10%×1.021
  const q = refund({ paid: 215980, reimbursed: 30000, income: 4760000, pct: "10" });
  assert.equal(q.med.refund, 8778); // 85,980×10%×1.021=8,778.5…
  assert.equal(q.pctAuto, false);
  assert.equal(refund({ paid: 200000, income: 5000000, pct: 45 }).med.refund, 45945); // 100,000×45%×1.021
});

test("手計算10：セルフメディケーション。購入額−12,000、上限88,000", () => {
  assert.equal(selfMedDeduction(0), 0);
  assert.equal(selfMedDeduction(12000), 0);
  assert.equal(selfMedDeduction(12001), 1);
  assert.equal(selfMedDeduction(50000), 38000);
  assert.equal(selfMedDeduction(100000), 88000);
  assert.equal(selfMedDeduction(99999), 87999);
  assert.equal(selfMedDeduction(1000000), 88000);
  assert.equal(selfMedDeduction(12000.9), 0);
});

test("手計算11：医療費控除とセルフメディの比較（大きい方、同額は通常）", () => {
  assert.equal(refund({ paid: 180000, income: 5000000, pct: 10, otc: 50000 }).better, "med"); // 80,000 vs 38,000
  const r = refund({ paid: 105000, income: 5000000, pct: 10, otc: 50000 }); // 5,000 vs 38,000
  assert.equal(r.better, "self");
  assert.equal(r.self.deduction, 38000);
  assert.equal(r.self.refund, 3879); // 38,000×10%×1.021=3,879.8
  assert.equal(r.self.resident, 3800);
  assert.equal(refund({ paid: 0, income: 5000000, pct: 10 }).better, "none");
  assert.equal(refund({ paid: 138000, income: 5000000, pct: 10, otc: 50000 }).better, "med"); // 38,000 vs 38,000
});

test("手計算12：給与所得（令和8年分の給与所得控除。No.1410）", () => {
  const f = (rev) => salaryIncome(rev);
  assert.equal(f(0).income, 0);
  assert.equal(f(500000).deduction, 740000);
  assert.equal(f(500000).income, 0);
  assert.equal(f(2200000).deduction, 740000);
  assert.equal(f(2200000).income, 1460000);
  assert.equal(f(2200001).deduction, 740000); // 30%+80,000=740,000.3 → 切り捨て
  assert.equal(f(3000000).deduction, 980000);
  assert.equal(f(3600000).deduction, 1160000);
  assert.equal(f(6000000).deduction, 1640000);
  assert.equal(f(6000000).income, 4360000);
  assert.equal(f(6600000).deduction, 1760000);
  assert.equal(f(7000000).deduction, 1800000);
  assert.equal(f(8500000).deduction, 1950000);
  assert.equal(f(9000000).deduction, 1950000);
  assert.equal(f(9000000).income, 7050000);
  // 区分の境目で連続（段差なし）
  assert.equal(f(3600000).deduction, 3600000 * 0.2 + 440000);
  assert.equal(f(6600000).deduction, 6600000 * 0.1 + 1100000);
  assert.equal(f(8500000).deduction, 8500000 * 0.1 + 1100000);
});

test("空欄・必須・不正値", () => {
  assert.equal(refund().valid, false);
  assert.equal(refund({ income: 5000000, pct: 10 }).valid, false);
  assert.equal(refund({ paid: "", income: 5000000 }).valid, false);
  assert.equal(refund({ paid: 100000, income: "", pct: 10 }).valid, false);
  assert.match(refund({ paid: 100000, income: 5000000 }).reason, /税率|所得控除/);
  assert.equal(refund({ paid: -1, income: 5000000, pct: 10 }).valid, false);
  assert.equal(refund({ paid: 1, reimbursed: -1, income: 5000000, pct: 10 }).valid, false);
  assert.equal(refund({ paid: 1, income: -1, pct: 10 }).valid, false);
  assert.equal(refund({ paid: 1, income: 1, pct: 10, otc: -1 }).valid, false);
  assert.equal(refund({ paid: 1, income: 1, deductions: -1 }).valid, false);
  assert.equal(refund({ paid: "abc", income: 5000000, pct: 10 }).valid, false);
  assert.equal(refund({ paid: 1, income: 1, pct: 15 }).valid, false);
  assert.equal(refund({ paid: 0, income: 5000000, pct: 10 }).valid, true);
  assert.equal(salaryIncome("").valid, false);
  assert.equal(salaryIncome(-1).valid, false);
  assert.equal(salaryIncome("x").valid, false);
});

test("effect：住民税は控除額×10%の円未満切り捨て。税率だけのとき bracket は NaN", () => {
  assert.equal(effect(85980, 10, NaN).resident, 8598);
  assert.equal(effect(85985, 10, NaN).resident, 8598);
  assert.equal(effect(9, 10, NaN).resident, 0);
  assert.equal(effect(100000, 5, NaN).simple, 5105);
  assert.ok(Number.isNaN(effect(100000, 5, NaN).bracket));
});

test("極端な値：医療費10億円・所得10億円 → 控除200万円、45%、還付 2,000,000×45%×1.021 = 918,900", () => {
  const r = refund({ paid: 1e9, income: 1e9, deductions: 0 });
  assert.equal(r.med.deduction, 2000000);
  assert.equal(r.pct, 45);
  assert.equal(r.med.refund, 918900);
  assert.ok(Number.isFinite(r.med.resident));
});

test("修正確認：課税所得が分かるときは、税率を選んでも課税所得からの自動判定を優先（表示と計算が一致）", () => {
  const q = refund({ paid: 215980, reimbursed: 30000, income: 4760000, deductions: 1500000, pct: 20 });
  assert.equal(q.pct, 10);
  assert.equal(q.pctAuto, true);
  assert.equal(q.med.refund, 8780);
});

test("修正確認：総所得金額等 1,999,999円 → 差し引く額の表示は 100,000円（切り上げ）、控除額は切り捨てで矛盾しない", () => {
  const m = medicalDeduction(200000, 0, 1999999);
  assert.equal(m.threshold, 100000);
  assert.equal(m.deduction, 100000); // 200,000 − 99,999.95 = 100,000.05 → 100,000
});

test("早見表（静的HTML）と冒頭の答えが計算と一致", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/iryouhi-koujo/" + f, import.meta.url), "utf8");
  const run = (paid, pct) => refund({ paid, reimbursed: 0, income: 2000000, pct }).med;
  const yen = (n) => n.toLocaleString("en-US") + "円";
  const rows = [...read("body.html").matchAll(/<tr data-paid="(\d+)"><td[^>]*>(\d+)万円<\/td>(.*?)<\/tr>/g)];
  assert.deepEqual(rows.map((r) => Number(r[1])), [150000, 200000, 300000, 500000]);
  for (const [, p, man, cells] of rows) {
    const paid = Number(p);
    assert.equal(Number(man) * 10000, paid);
    const got = [...cells.matchAll(/>([\d,]+)</g)].map((g) => g[1] + "円");
    assert.ok(read("body.html").includes(`${man}万円で${run(paid, 5).deduction / 10000}万円`));
    assert.deepEqual(got, [run(paid, 5).refund, run(paid, 10).refund, run(paid, 20).refund, run(paid, 5).resident].map(yen));
  }
  const { lead, description } = JSON.parse(read("meta.json"));
  for (const s of [lead, description]) assert.ok(s.includes("約" + yen(run(200000, 10).refund)) && s.includes("約" + yen(run(200000, 10).resident)));
  assert.ok(lead.includes("約" + yen(run(300000, 10).refund)) && lead.includes("約" + yen(run(300000, 10).resident)));
});
