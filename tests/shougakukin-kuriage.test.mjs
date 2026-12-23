import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { compare, schedule } from "../src/tools/shougakukin-kuriage/calc.js";
import { simulate } from "../src/tools/shougakukin-hensai/calc.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/shougakukin-kuriage/" + f, import.meta.url), "utf8");
const EX = { principal: 3000000, rate: 1, count: 180, startYear: 2027, startMonth: 10, afterCount: 36, prepay: 500000, grace: true };

// JASSO「繰上返還例」（2021年7月時点の保存版）：120万円・年1.9333333%・144回。[回, 割賦金, 元金, 利息, 据置利息, 残元金]
const JASSO = [
  [34, 9423, 7816, 1528, 79, 941206], [35, 9423, 7828, 1516, 79, 933378], [36, 9423, 7841, 1503, 79, 925537],
  [37, 9423, 7853, 1491, 79, 917684], [38, 9423, 7866, 1478, 79, 909818], [39, 9423, 7879, 1465, 79, 901939],
  [40, 9423, 7891, 1453, 79, 894048], [41, 9423, 7904, 1440, 79, 886144], [42, 9423, 7917, 1427, 79, 878227],
  [43, 9423, 7930, 1414, 79, 870297], [44, 9423, 7942, 1402, 79, 862355], [45, 9423, 7955, 1389, 79, 854400],
];

test("JASSO の返還例：34〜45回目の元金・利息・据置利息・残元金が全行一致", () => {
  const s = schedule(1200000, 1.9333333, 144, true);
  for (const [m, pay, prin, interest, grace, balance] of JASSO) {
    assert.deepEqual(s.rows[m - 1], { prin, interest, grace, balance }, `${m}回目`);
    assert.equal(prin + interest + grace, pay);
  }
  assert.equal(s.payment, 9423);
});

test("JASSO の返還例：9回分の繰上額 71,620円、かからない利息 13,187円。1円足りなければ8回", () => {
  const p = { principal: 1200000, rate: 1.9333333, count: 144, startYear: 2012, startMonth: 12, afterCount: 34, prepay: 71620, grace: true };
  const r = compare(p);
  assert.deepEqual([r.shortenedCount, r.used, r.unused, r.interestSaved, r.balanceAfter], [9, 71620, 0, 13187, 870297]);
  assert.deepEqual(r.prepayAt, { year: 2015, month: 9 });
  assert.equal(compare({ ...p, prepay: 71619 }).shortenedCount, 8);
  assert.deepEqual([compare({ ...p, prepay: 79000 }).shortenedCount, compare({ ...p, prepay: 79000 }).used], [9, 71620]);
});

test("繰上げなしの合計・毎月の額・最終回は shougakukin-hensai と同じ。据置期間の利息は繰上げで減らない", () => {
  for (const grace of [true, false]) for (const [principal, rate, count] of [[3000000, 1, 180], [4800000, 3, 240], [1000000, 0, 108]]) {
    const p = { ...EX, principal, rate, count, grace };
    const r = compare(p);
    const h = simulate(p);
    assert.deepEqual([r.payment, r.baseInterest, r.last, r.baseEnd, r.graceTotal], [h.payment, h.totalInterest, h.last, h.end, h.graceInterest]);
    assert.ok(r.newInterest >= r.graceTotal);
    // 払う額の合計 ＝ 元金 ＋ 減った後の利息
    const rows = schedule(principal, rate, count, grace).rows;
    const pay = (x) => x.prin + x.interest + x.grace;
    const paid = rows.filter((_, i) => i < 36 || i >= 36 + r.shortenedCount).reduce((a, x) => a + pay(x), 0) + r.used;
    assert.equal(paid, principal + r.newInterest);
  }
});

test("無利子：10万円・10回、3回後に2.5万円 → 2回短縮（2万円だけ使う）、利息の差0、完済 2028年5月", () => {
  for (const grace of [true, false]) {
    const r = compare({ principal: 100000, rate: 0, count: 10, startYear: 2027, startMonth: 10, afterCount: 3, prepay: 25000, grace });
    assert.deepEqual([r.payment, r.shortenedCount, r.used, r.unused, r.interestSaved, r.graceTotal, r.last], [10000, 2, 20000, 5000, 0, 0, 10000]);
    assert.deepEqual(r.newEnd, { year: 2028, month: 5 });
  }
});

test("計算例（初期値）と本文・説明文の数字", () => {
  const r = compare(EX);
  assert.deepEqual([r.shortenedCount, r.used, r.interestSaved], [30, 485997, 55053]);
  assert.deepEqual([r.baseEnd, r.newEnd], [{ year: 2042, month: 9 }, { year: 2040, month: 3 }]);
  const body = read("body.html");
  const yen = (n) => n.toLocaleString("ja-JP");
  for (const s of [`${r.shortenedCount}回分（${yen(r.used)}円）`, `2042年9月から2040年3月`, `利息は${yen(r.interestSaved)}円減る`]) assert.ok(body.includes(s), s);
  for (const [id, v] of [["principal", 3000000], ["rate", 1], ["count", 180], ["sy", 2027], ["sm", 10], ["after", 36], ["prepay", 500000]]) assert.match(body, new RegExp(`id="${id}"[^>]*value="${v}"`));
  assert.match(body, /id="grace" checked/);
  const d = JSON.parse(read("meta.json")).description;
  for (const s of ["300万円（年1％・180回返還の例）", "36回払ったあと50万円まで", `${r.shortenedCount}回（2年6か月）`, `約${(r.interestSaved / 10000).toFixed(1)}万円減る`]) assert.ok(d.includes(s), s);
  const { lead } = JSON.parse(read("meta.json"));
  for (const s of ["300万円・年1%・180回で、36回払った後に50万円まで", `${r.shortenedCount}回短くなり`, `約${(r.interestSaved / 10000).toFixed(1)}万円減ります`]) assert.ok(lead.includes(s), s);
});

test("入力チェックと、1回分に足りない額・残り全部以上の額", () => {
  const ok = { principal: 1000000, rate: 1, count: 24, startYear: 2027, startMonth: 4, afterCount: 6, prepay: 100000, grace: true };
  assert.equal(compare(ok).valid, true);
  for (const x of [{ afterCount: 0 }, { afterCount: 24 }, { prepay: 0 }, { prepay: 1000000 }, { prepay: "" }, { rate: 101 }]) assert.equal(compare({ ...ok, ...x }).valid, false);
  const rows = schedule(1000000, 1, 24, true).rows.slice(6);
  const one = rows[0].prin + rows[0].grace;
  const full = rows.reduce((a, x) => a + x.prin + x.grace, 0);
  assert.equal(compare({ ...ok, prepay: one }).shortenedCount, 1);
  assert.equal(compare({ ...ok, prepay: one - 1 }).valid, false);
  assert.equal(compare({ ...ok, prepay: full }).valid, false);
  assert.equal(compare({ ...ok, prepay: full - 1 }).shortenedCount, 17);
});
