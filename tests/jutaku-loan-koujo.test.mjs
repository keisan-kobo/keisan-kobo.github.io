import test from "node:test";
import assert from "node:assert/strict";
import { RATE, RESIDENT_RATE, RESIDENT_CAP, YEARS, limitOf, estimate } from "../src/tools/jutaku-loan-koujo/calc.js";

// 根拠：国税庁 No.1211-1（新築等）・1211-3（中古）の表（画像を取得して全セルを目視照合。令和8年4月1日現在法令等）、総務省（住民税 5%・97,500円）
const M = 10000;

test("定数：0.7%、住民税 5%・97,500円、居住年 2024〜2030", () => {
  assert.equal(RATE, 0.007);
  assert.equal(RESIDENT_RATE, 0.05);
  assert.equal(RESIDENT_CAP, 97500);
  assert.deepEqual(YEARS, [2024, 2025, 2026, 2027, 2028, 2029, 2030]);
});

test("新築の表（No.1211-1）を全セル照合：認定・ZEH・省エネ基準（通常／特例対象個人）", () => {
  for (const y of YEARS) {
    for (const young of [false, true]) {
      assert.deepEqual(pick(limitOf({ year: y, kind: "cert", young })), [(young ? 5000 : 4500) * M, 13], `cert ${y} ${young}`);
      assert.deepEqual(pick(limitOf({ year: y, kind: "zeh", young })), [(young ? 4500 : 3500) * M, 13], `zeh ${y} ${young}`);
    }
  }
  // 省エネ基準適合：令和6・7年 3,000(4,000)、令和8・9年 2,000(3,000)
  for (const y of [2024, 2025]) {
    assert.deepEqual(pick(limitOf({ year: y, kind: "eco" })), [3000 * M, 13]);
    assert.deepEqual(pick(limitOf({ year: y, kind: "eco", young: true })), [4000 * M, 13]);
  }
  for (const y of [2026, 2027]) {
    assert.deepEqual(pick(limitOf({ year: y, kind: "eco" })), [2000 * M, 13]);
    assert.deepEqual(pick(limitOf({ year: y, kind: "eco", young: true })), [3000 * M, 13]);
  }
});

function pick(r) {
  assert.equal(r.ok, true);
  return [r.limit, r.years];
}

test("新築：省エネ基準適合の令和10年以後・その他の住宅は原則対象外。経過措置は 2,000万円・10年（上乗せなし）", () => {
  for (const y of [2028, 2029, 2030]) {
    assert.equal(limitOf({ year: y, kind: "eco" }).ok, false);
    assert.deepEqual(pick(limitOf({ year: y, kind: "eco", transitional: true, young: true })), [2000 * M, 10]);
  }
  for (const y of YEARS) {
    assert.equal(limitOf({ year: y, kind: "other" }).ok, false, `other ${y}`);
    assert.deepEqual(pick(limitOf({ year: y, kind: "other", transitional: true, young: true })), [2000 * M, 10]);
  }
});

test("中古の表（No.1211-3）を全セル照合", () => {
  for (const y of [2024, 2025]) for (const k of ["cert", "zeh", "eco"]) {
    assert.deepEqual(pick(limitOf({ year: y, kind: k, used: true, young: true })), [3000 * M, 10], `${k} ${y}`);
  }
  for (const y of [2026, 2027, 2028, 2029, 2030]) {
    for (const young of [false, true]) {
      assert.deepEqual(pick(limitOf({ year: y, kind: "cert", used: true, young })), [(young ? 4500 : 3500) * M, 13]);
      assert.deepEqual(pick(limitOf({ year: y, kind: "zeh", used: true, young })), [(young ? 4500 : 3500) * M, 13]);
      assert.deepEqual(pick(limitOf({ year: y, kind: "eco", used: true, young })), [(young ? 3000 : 2000) * M, 13]);
    }
  }
  for (const y of YEARS) for (const young of [false, true]) assert.deepEqual(pick(limitOf({ year: y, kind: "other", used: true, young })), [2000 * M, 10]);
});

test("範囲外の居住年・不明な種類は ok:false", () => {
  assert.equal(limitOf({ year: 2023, kind: "cert" }).ok, false);
  assert.equal(limitOf({ year: 2031, kind: "cert" }).ok, false);
  assert.equal(limitOf({ year: 2026, kind: "xx" }).ok, false);
});

test("本文の例：2026年・新築省エネ基準・残高3,500万・所得税15万 → 毎年14万円、13年で182万円", () => {
  const r = estimate({ year: 2026, kind: "eco", balance: 35000000, repay: 1000000, incomeTax: 150000, taxable: 3000000 });
  assert.equal(r.limit, 20000000);
  assert.equal(r.years, 13);
  assert.equal(r.maxPerYear, 140000);
  assert.ok(r.rows.every((x) => x.full === 140000 && x.fromIncome === 140000 && x.fromResident === 0));
  assert.equal(r.total, 1820000);
  assert.equal(r.totalLost, 0);
});

test("本文の例：所得税10万円 → 所得税10万＋住民税4万（上限97,500円内）、13年で住民税 52万", () => {
  const r = estimate({ year: 2026, kind: "eco", balance: 35000000, repay: 1000000, incomeTax: 100000, taxable: 3000000 });
  assert.equal(r.residentCap, 97500); // 300万×5%=15万 → 97,500
  assert.equal(r.rows[0].fromIncome, 100000);
  assert.equal(r.rows[0].fromResident, 40000);
  assert.equal(r.totalIncome, 1300000);
  assert.equal(r.totalResident, 520000);
  assert.equal(r.totalLost, 0);
});

test("住民税の上限：課税所得100万→5万、150万→75,000、195万→97,500、200万→97,500", () => {
  const cap = (t) => estimate({ year: 2026, kind: "cert", balance: 20000000, taxable: t }).residentCap;
  assert.equal(cap(1000000), 50000);
  assert.equal(cap(1500000), 75000);
  assert.equal(cap(1950000), 97500);
  assert.equal(cap(2000000), 97500);
  assert.equal(cap(0), 0);
  assert.equal(cap(1999999), 97500); // 99,999.95 → 97,500 の上限で頭打ち
  assert.equal(cap(999999), 49999); // 49,999.95 の円未満切り捨て
});

test("引ききれない分：所得税5万・課税所得100万（住民税上限5万）・控除可能14万 → 毎年4万が残る", () => {
  const r = estimate({ year: 2026, kind: "eco", balance: 20000000, incomeTax: 50000, taxable: 1000000 });
  assert.equal(r.rows[0].fromIncome, 50000);
  assert.equal(r.rows[0].fromResident, 50000);
  assert.equal(r.rows[0].lost, 40000);
  assert.equal(r.totalLost, 520000);
});

test("0.7%・100円未満切り捨て：残高12,345,678円 → 86,419.7→86,400。ぴったりの値は崩れない", () => {
  assert.equal(estimate({ year: 2026, kind: "cert", balance: 12345678, incomeTax: 1e7 }).rows[0].full, 86400);
  assert.equal(estimate({ year: 2026, kind: "cert", balance: 10000000, incomeTax: 1e7 }).rows[0].full, 70000);
  assert.equal(estimate({ year: 2026, kind: "cert", balance: 14285714, incomeTax: 1e7 }).rows[0].full, 99900); // 99,999.998
  assert.equal(estimate({ year: 2026, kind: "cert", balance: 14285715, incomeTax: 1e7 }).rows[0].full, 100000); // 100,000.005
  assert.equal(estimate({ year: 2026, kind: "cert", balance: 14285, incomeTax: 1e7 }).rows[0].full, 0); // 99.995
});

test("借入限度額で頭打ち：認定・特例対象個人 2026年・残高6,000万 → 5,000万×0.7%＝35万", () => {
  const r = estimate({ year: 2026, kind: "cert", young: true, balance: 60000000, incomeTax: 1e7 });
  assert.equal(r.rows[0].base, 50000000);
  assert.equal(r.rows[0].full, 350000);
  assert.equal(r.maxPerYear, 350000);
  assert.equal(r.years, 13);
});

test("残高が減って限度額を下回る：残高1,500万・返済100万・省エネ基準 → 年1目 10.5万、13年目 3万…", () => {
  const r = estimate({ year: 2026, kind: "eco", balance: 15000000, repay: 1000000, incomeTax: 1e7 });
  assert.equal(r.rows[0].full, 105000); // 1,500万×0.7%
  assert.equal(r.rows[12].balance, 3000000);
  assert.equal(r.rows[12].full, 21000);
  assert.equal(r.total, [...Array(13).keys()].reduce((s, k) => s + Math.floor(((15000000 - 1000000 * k) * 0.007) / 100) * 100, 0));
  // 手計算：残高15,14,…,3（百万円）→ 0.7%の合計 = 0.7%×(15+…+3)百万 = 0.7%×117百万 = 819,000（100円未満の端数なし）
  assert.equal(r.total, 819000);
});

test("残高が尽きる：残高300万・返済200万・10年（中古その他）→ 21,000／7,000／0…", () => {
  const r = estimate({ year: 2026, kind: "other", used: true, balance: 3000000, repay: 2000000, incomeTax: 1e7 });
  assert.equal(r.years, 10);
  assert.deepEqual(r.rows.slice(0, 3).map((x) => [x.balance, x.full]), [[3000000, 21000], [1000000, 7000], [0, 0]]);
  assert.equal(r.total, 28000);
});

test("0・空欄：残高0は控除0、所得税0・課税所得0は全額が引ききれない、repay空欄は残高据え置き", () => {
  assert.equal(estimate({ year: 2026, kind: "cert", balance: 0 }).total, 0);
  const a = estimate({ year: 2026, kind: "eco", balance: 20000000 });
  assert.equal(a.total, 0);
  assert.equal(a.totalLost, 140000 * 13);
  assert.equal(a.rows[12].balance, 20000000);
});

test("対象外・不正入力", () => {
  const n = estimate({ year: 2026, kind: "other", balance: 30000000, incomeTax: 100000 });
  assert.equal(n.valid, true);
  assert.equal(n.eligible, false);
  const t = estimate({ year: 2026, kind: "other", transitional: true, balance: 30000000, incomeTax: 1e6 });
  assert.equal(t.eligible, true);
  assert.equal(t.years, 10);
  assert.equal(t.maxPerYear, 140000);
  for (const p of [{ balance: "" }, { balance: -1 }, { incomeTax: -1 }, { taxable: -1 }, { repay: -1 }, { balance: "x" }]) {
    assert.equal(estimate({ year: 2026, kind: "eco", balance: 1000000, ...p }).valid, false, JSON.stringify(p));
  }
});

test("極端な値：残高100億円・認定・2030年 → 4,500万×0.7%＝31.5万を13年", () => {
  const r = estimate({ year: 2030, kind: "cert", balance: 10000000000, incomeTax: 1e9 });
  assert.equal(r.rows.length, 13);
  assert.equal(r.total, 315000 * 13);
  assert.equal(r.rows[12].year, 2042);
});

test("2026年と2027年の入居は、どの区分でも借入限度額と控除期間が同じ（題名と冒頭の説明）", () => {
  for (const kind of ["cert", "zeh", "eco", "other"]) for (const used of [false, true]) for (const young of [false, true]) for (const transitional of [false, true])
    assert.deepEqual(limitOf({ year: 2026, kind, used, young, transitional }), limitOf({ year: 2027, kind, used, young, transitional }));
});

test("2025年までの入居：基礎控除の引き上げ分（−48万円）を足して住民税の上限を出す", () => {
  const base = { kind: "cert", balance: 35000000, incomeTax: 72250, taxable: 1445000 };
  for (const year of [2024, 2025]) {
    const r = estimate({ ...base, year });
    assert.equal(r.residentCap, 97500); // (1,445,000＋560,000)×5%=100,250 → 97,500
    assert.equal(r.total, 2206750); // (72,250＋97,500)×13
  }
  const y26 = estimate({ ...base, year: 2026 });
  assert.equal(y26.residentCap, 72250);
  assert.equal(y26.residentAdd, 0);
  const cap = (taxable, income) => estimate({ ...base, year: 2025, taxable, income }).residentCap;
  assert.equal(cap(1000000, 4890000), 78000); // 156万×5%
  assert.equal(cap(1000000, 6550000), 59500); // 119万×5%
  assert.equal(cap(1000000, 6550001), 57000); // 114万×5%
  assert.equal(cap(1390000), 97500);
  assert.equal(cap(1389999), 97499);
  assert.equal(cap("", 4890000), 0); // 空欄は、住民税からの控除なし
});
