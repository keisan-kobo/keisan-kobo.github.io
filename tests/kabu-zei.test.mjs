import test from "node:test";
import assert from "node:assert/strict";
import { estimate, taxOn, INCOME_RATE, FUKKO_RATE, RESIDENT_RATE, CARRY_YEARS } from "../src/tools/kabu-zei/calc.js";

// 根拠：国税庁 No.1463（所得税15%・住民税5%・復興特別所得税2.1%）、No.1474（損益通算・3年繰越）、No.1476（源泉徴収15.315%）。手計算は検証担当が独立に作成。

test("定数：15%・2.1%・5%・繰越3年", () => {
  assert.equal(INCOME_RATE, 0.15);
  assert.equal(FUKKO_RATE, 0.021);
  assert.equal(RESIDENT_RATE, 0.05);
  assert.equal(CARRY_YEARS, 3);
});

test("taxOn：100万円＝所得税150,000＋復興3,150、住民税50,000。端数・負・1円", () => {
  assert.deepEqual(taxOn(1000000), { income: 153150, resident: 50000, total: 203150 });
  assert.deepEqual(taxOn(1000007), { income: 153151, resident: 50000, total: 203151 }); // 150,001＋3,150(3150.02)
  assert.deepEqual(taxOn(7), { income: 1, resident: 0, total: 1 });
  assert.deepEqual(taxOn(1), { income: 0, resident: 0, total: 0 });
  assert.deepEqual(taxOn(-5), { income: 0, resident: 0, total: 0 });
});

test("本文の例：源泉あり+30万円、別口座−50万円 → 通算−20万円、税0、取り戻せる 60,945円、繰越20万円", () => {
  const r = estimate({ gainWithheld: 300000, gainOther: -500000 });
  assert.equal(r.valid, true);
  assert.equal(r.pool, -200000);
  assert.equal(r.tax.total, 0);
  assert.equal(r.withheld.income, 45945); // 45,000＋945
  assert.equal(r.withheld.resident, 15000);
  assert.equal(r.incomeDiff, 45945);
  assert.equal(r.residentDiff, 15000);
  assert.equal(r.totalDiff, 60945);
  assert.equal(r.carryOut, 200000);
});

test("源泉ありの利益のみ（100万円）：申告しても同額で差0", () => {
  const r = estimate({ gainWithheld: 1000000 });
  assert.equal(r.withheld.total, 203150);
  assert.equal(r.tax.total, 203150);
  assert.equal(r.totalDiff, 0);
  assert.equal(r.carryOut, 0);
});

test("繰越損失の控除：+50万円、繰越30万円 → 課税20万円（税 30,630＋10,000）、取り戻せる 76,575+25,000−40,630＝60,945", () => {
  const r = estimate({ gainWithheld: 500000, carry: 300000 });
  assert.equal(r.taxable, 200000);
  assert.equal(r.tax.income, 30630); // 30,000＋630
  assert.equal(r.tax.resident, 10000);
  assert.equal(r.withheld.income, 76575);
  assert.equal(r.totalDiff, 60945);
  assert.equal(r.carryOut, 0);
});

test("繰越が大きい：+10万円、繰越25万円 → 課税0、全額戻る 20,315円（15,315＋5,000）、繰越は残り15万円", () => {
  const r = estimate({ gainWithheld: 100000, carry: 250000 });
  assert.equal(r.taxable, 0);
  assert.equal(r.totalDiff, 20315);
  assert.equal(r.carryOut, 150000);
});

test("源泉なし口座の利益が、源泉あり口座の損失と通算：g1=−10万、g2=+30万 → 源泉0、申告で追加 40,630円", () => {
  const r = estimate({ gainWithheld: -100000, gainOther: 300000 });
  assert.equal(r.withheld.total, 0);
  assert.equal(r.tax.total, 40630);
  assert.equal(r.totalDiff, -40630);
});

test("配当：口座外の配当10万（源泉20,315）＋売却損−30万 → 通算−20万で全額戻る。口座内なら源泉0で差0", () => {
  const a = estimate({ gainWithheld: -300000, dividend: 100000 });
  assert.equal(a.withheld.total, 20315);
  assert.equal(a.tax.total, 0);
  assert.equal(a.totalDiff, 20315);
  assert.equal(a.carryOut, 200000);
  const b = estimate({ gainWithheld: -300000, dividend: 100000, dividendInAccount: true });
  assert.equal(b.withheld.total, 0);
  assert.equal(b.totalDiff, 0);
});

test("空欄はすべて0で有効。数字でない・配当や繰越が負は無効", () => {
  const z = estimate({});
  assert.equal(z.valid, true);
  assert.equal(z.totalDiff, 0);
  assert.equal(z.carryOut, 0);
  assert.equal(estimate({ gainWithheld: "abc" }).valid, false);
  assert.equal(estimate({ dividend: -1 }).valid, false);
  assert.equal(estimate({ carry: -1 }).valid, false);
});

// 指摘（要修正）：国税庁「確定申告の手引き（令和7年分 株式等の譲渡所得等の申告のしかた）」は、第三表の上場株式等の
// 「課税される所得金額」を1,000円未満切り捨てとする。現行の calc.js は切り捨てておらず、申告後の税額が最大約200円多く出る。
// 修正後に通るよう todo で残す（修正されるまで全体の合否には影響しない）。
test("端数：申告の課税対象123,456円 → 123,000円（千円未満切捨）で所得税 18,450＋387、住民税 6,150", () => {
  const r = estimate({ gainOther: 123456 });
  assert.equal(r.tax.income, 18837);
  assert.equal(r.tax.resident, 6150);
});
