import test from "node:test";
import assert from "node:assert/strict";
import { calcBuntan, allocate, settle, MAX_ROWS } from "../src/tools/seikatsuhi-buntan/calc.js";

const sum = (a) => a.reduce((x, y) => x + y, 0);
const base = (o = {}) => ({
  people: 2, method: "income", names: ["", ""], incomes: [300000, 200000], ratios: [60, 40],
  expenses: [{ name: "家賃", amount: 90000 }, { name: "光熱費", amount: 15000 }, { name: "食費", amount: 50000 }],
  paid: [{ payer: 0, amount: 90000 }, { payer: 1, amount: 65000 }], ...o,
});

test("収入比：手計算（155,000円を3:2）と精算", () => {
  const r = calcBuntan(base());
  assert.equal(r.valid, true);
  assert.equal(r.total, 155000);
  assert.deepEqual(r.names, ["A", "B"]);
  assert.deepEqual(r.shares, [93000, 62000]);
  assert.deepEqual(r.balances, [-3000, 3000]);
  assert.deepEqual(r.transfers.map(({ from, to, amount }) => ({ from, to, amount })), [{ from: 0, to: 1, amount: 3000 }]);
});

test("折半：2人・3人、端数は端数が同じなら先の人へ", () => {
  let r = calcBuntan(base({ method: "equal", paid: [], expenses: [{ name: "x", amount: 10001 }] }));
  assert.deepEqual(r.shares, [5001, 5000]);
  assert.equal(r.paidNote, "none");
  r = calcBuntan(base({ people: 3, names: ["", "", ""], method: "equal", paid: [], expenses: [{ name: "x", amount: 100 }] }));
  assert.deepEqual(r.shares, [34, 33, 33]);
  r = calcBuntan(base({ people: 3, names: ["", "", ""], method: "equal", paid: [], expenses: [{ name: "x", amount: 101 }] }));
  assert.deepEqual(r.shares, [34, 34, 33]);
});

test("割合：最大剰余法（端数の大きい人に1円）", () => {
  // 1001円を 50.5 : 49.5 → 505.505 / 495.495 → floor 505,495 → 残1円は端数 .505 の A
  const r = calcBuntan(base({ method: "ratio", ratios: [50.5, 49.5], paid: [], expenses: [{ name: "x", amount: 1001 }] }));
  assert.deepEqual(r.shares, [506, 495]);
  // 端数が B の方が大きい例：101円を 70:30 → 70.7 / 30.3 → floor 70,30 → 残1 は A(.7)
  assert.deepEqual(calcBuntan(base({ method: "ratio", ratios: [70, 30], paid: [], expenses: [{ name: "x", amount: 101 }] })).shares, [71, 30]);
  // 101円を 30:70 → 30.3 / 70.7 → B
  assert.deepEqual(calcBuntan(base({ method: "ratio", ratios: [30, 70], paid: [], expenses: [{ name: "x", amount: 101 }] })).shares, [30, 71]);
});

test("負担の合計は常に共通費の合計と一致（総当たり気味）", () => {
  for (const total of [1, 2, 7, 99, 100, 12345, 999999999]) {
    for (const inc of [[1, 1, 1], [1, 2, 3], [333, 333, 334], [0, 5, 7], [1000003, 999, 17]]) {
      const r = calcBuntan({ people: 3, method: "income", incomes: inc, expenses: [{ name: "x", amount: total }] });
      assert.equal(sum(r.shares), total);
      r.shares.forEach((s) => assert.ok(Number.isInteger(s) && s >= 0));
    }
  }
  assert.equal(sum(allocate(30000000000, [999999999, 1, 123456789])), 30000000000);
});

test("収入0の人は負担0", () => {
  const r = calcBuntan(base({ incomes: [0, 200000], paid: [] }));
  assert.deepEqual(r.shares, [0, 155000]);
});

test("3人の精算：差引の合計0、送金で全員0になる", () => {
  const r = calcBuntan({
    people: 3, method: "equal", names: ["太郎", "花子", "次郎"],
    expenses: [{ name: "家賃", amount: 90000 }, { name: "食費", amount: 30000 }],
    paid: [{ payer: 0, amount: 90000 }, { payer: 1, amount: 30000 }],
  });
  assert.deepEqual(r.shares, [40000, 40000, 40000]);
  assert.deepEqual(r.balances, [50000, -10000, -40000]);
  assert.equal(sum(r.balances), 0);
  assert.deepEqual(r.transfers.map(({ from, to, amount }) => ({ from, to, amount })), [
    { from: 2, to: 0, amount: 40000 }, { from: 1, to: 0, amount: 10000 },
  ]);
  assert.equal(r.transfers[0].fromName, "次郎");
});

test("精算の適用後に全員の差引が0（ランダム風）", () => {
  for (const b of [[5, -2, -3], [-7, 3, 4], [10, 10, -20], [0, 0, 0], [1, -1, 0], [-1, -1, 2]]) {
    const left = [...b];
    const t = settle(b);
    for (const x of t) { left[x.from] += x.amount; left[x.to] -= x.amount; }
    assert.deepEqual(left, [0, 0, 0]);
    assert.ok(t.length <= 2);
  }
});

test("立替が不要・不一致・なし", () => {
  assert.equal(calcBuntan(base({ paid: [{ payer: 0, amount: 93000 }, { payer: 1, amount: 62000 }] })).transfers.length, 0);
  const m = calcBuntan(base({ paid: [{ payer: 0, amount: 100000 }] }));
  assert.equal(m.valid, true);
  assert.equal(m.paidNote, "mismatch");
  assert.equal(m.paidDiff, -55000);
  assert.equal(m.balances, null);
  assert.equal(calcBuntan(base({ paid: [{ payer: 0, amount: NaN }] })).paidNote, "none");
});

test("名前：空欄は既定、重複はエラー", () => {
  assert.deepEqual(calcBuntan(base({ names: [" 花 ", ""] })).names, ["花", "B"]);
  assert.equal(calcBuntan(base({ names: ["あ", "あ"] })).valid, false);
});

test("エラー入力", () => {
  const bads = [
    base({ people: 4 }), base({ method: "x" }),
    base({ incomes: [NaN, 1] }), base({ incomes: [0, 0] }), base({ incomes: [1.5, 1] }), base({ incomes: [-1, 1] }),
    base({ method: "ratio", ratios: [60, 30] }), base({ method: "ratio", ratios: [60, NaN] }), base({ method: "ratio", ratios: [110, -10] }),
    base({ method: "ratio", ratios: [33.333, 66.667] }),
    base({ expenses: [] }), base({ expenses: [{ name: "a", amount: 0 }] }), base({ expenses: [{ name: "a", amount: -5 }] }),
    base({ expenses: [{ name: "a", amount: 1.5 }] }), base({ expenses: [{ name: "a", amount: 2e9 }] }), base({ expenses: [{ name: "a", amount: Infinity }] }),
    base({ expenses: Array(MAX_ROWS + 1).fill({ name: "a", amount: 1 }) }),
    base({ paid: [{ payer: 2, amount: 100 }] }), base({ paid: [{ payer: 0, amount: -1 }] }),
  ];
  for (const b of bads) assert.equal(calcBuntan(b).valid, false, JSON.stringify(b).slice(0, 80));
  assert.equal(calcBuntan(undefined).valid, false);
});

test("割合の小数：33.33+33.33+33.34", () => {
  const r = calcBuntan({ people: 3, method: "ratio", ratios: [33.33, 33.33, 33.34], expenses: [{ name: "x", amount: 10000 }] });
  assert.deepEqual(r.shares, [3333, 3333, 3334]);
});

test("金額が空欄の行は無視、費目名なしは補う", () => {
  const r = calcBuntan(base({ expenses: [{ name: "", amount: 1000 }, { name: "メモ", amount: NaN }], paid: [] }));
  assert.equal(r.total, 1000);
  assert.equal(r.expenses.length, 1);
  assert.equal(r.expenses[0].name, "（費目名なし）");
});
