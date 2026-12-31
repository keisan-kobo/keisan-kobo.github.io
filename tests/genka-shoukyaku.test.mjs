import test from "node:test";
import assert from "node:assert/strict";
import { straightLineRate, specialLimit, depreciate } from "../src/tools/genka-shoukyaku/calc.js";

// 根拠：耐用年数省令 別表第八（e-Gov 340M50000040015 を取得して照合）、国税庁 No.2100 / 2106（令和8年4月1日現在法令等）

// 別表第八（平成19年4月1日以後取得・定額法）2〜50年。e-Gov の本文から転記
const HYO8 = {2:0.5,3:0.334,4:0.25,5:0.2,6:0.167,7:0.143,8:0.125,9:0.112,10:0.1,11:0.091,12:0.084,13:0.077,14:0.072,15:0.067,16:0.063,17:0.059,18:0.056,19:0.053,20:0.05,21:0.048,22:0.046,23:0.044,24:0.042,25:0.04,26:0.039,27:0.038,28:0.036,29:0.035,30:0.034,31:0.033,32:0.032,33:0.031,34:0.03,35:0.029,36:0.028,37:0.028,38:0.027,39:0.026,40:0.025,41:0.025,42:0.024,43:0.024,44:0.023,45:0.023,46:0.022,47:0.022,48:0.021,49:0.021,50:0.02};

test("償却率：2〜50年の全部が別表第八と一致。範囲外は NaN", () => {
  for (const [n, r] of Object.entries(HYO8)) assert.equal(straightLineRate(Number(n)), r, `耐用年数 ${n}`);
  for (const bad of [1, 51, 0, -3, 4.5, NaN]) assert.ok(Number.isNaN(straightLineRate(bad)), String(bad));
});

test("本文の例：25万円・4年・2026年6月（手計算）", () => {
  // 年62,500。2026年は 62,500÷12×7=36,458.3→36,458。2027〜29年は62,500。29年末 250,000−36,458−187,500=26,042。2030年は26,041で残1円
  const r = depreciate({ price: 250000, year: 2026, month: 6, life: 4 });
  assert.equal(r.normal.annual, 62500);
  assert.deepEqual(r.normal.rows.map((x) => [x.year, x.months, x.dep, x.end]), [
    [2026, 7, 36458, 213542], [2027, 12, 62500, 151042], [2028, 12, 62500, 88542], [2029, 12, 62500, 26042], [2030, 12, 26041, 1],
  ]);
  assert.equal(r.normal.total, 249999);
  assert.equal(r.normal.forTarget.expense, 36458);
});

test("取得年の月割り：1月＝12か月、12月＝1か月、使い始めた月を含む", () => {
  assert.equal(depreciate({ price: 250000, year: 2026, month: 1, life: 4 }).normal.rows[0].dep, 62500);
  assert.equal(depreciate({ price: 250000, year: 2026, month: 12, life: 4 }).normal.rows[0].dep, 5208); // 62,500÷12=5,208.3
  assert.equal(depreciate({ price: 250000, year: 2026, month: 7, life: 4 }).normal.rows[0].months, 6);
});

test("国税庁 No.2106 の例：100万円・10年は9年目まで10万円、10年目は99,999円（残1円）", () => {
  const r = depreciate({ price: 1000000, year: 2026, month: 1, life: 10 });
  assert.equal(r.normal.rate, 0.1);
  assert.equal(r.normal.rows.length, 10);
  assert.ok(r.normal.rows.slice(0, 9).every((x) => x.dep === 100000));
  assert.equal(r.normal.rows[9].dep, 99999);
  assert.equal(r.normal.rows[9].end, 1);
});

test("耐用年数3年（償却率0.334）：30万円・2026年6月", () => {
  // 年100,200。初年 100,200×7/12=58,450。以降 100,200、100,200→残41,150、最後は41,149
  const r = depreciate({ price: 300000, year: 2026, month: 6, life: 3 });
  assert.deepEqual(r.normal.rows.map((x) => x.dep), [58450, 100200, 100200, 41149]);
  assert.equal(r.normal.rows.at(-1).end, 1);
});

test("耐用年数50年・100万円（0.020）：年20,000、行数51、合計999,999", () => {
  const r = depreciate({ price: 1000000, year: 2026, month: 6, life: 50 });
  assert.equal(r.normal.annual, 20000);
  assert.equal(r.normal.rows[0].dep, 11666); // 20,000×7/12=11,666.7
  assert.equal(r.normal.rows.length, 51);
  assert.equal(r.normal.rows.at(-1).dep, 8333);
  assert.equal(r.normal.total, 999999);
});

test("事業割合：60% → 初年 36,458×60%=21,874.8→21,874。0%は経費0、空欄は100%", () => {
  assert.equal(depreciate({ price: 250000, year: 2026, month: 6, life: 4, ratio: 60 }).normal.rows[0].expense, 21874);
  assert.equal(depreciate({ price: 250000, year: 2026, month: 6, life: 4, ratio: 0 }).normal.rows[0].expense, 0);
  assert.equal(depreciate({ price: 250000, year: 2026, month: 6, life: 4 }).ratio, 100);
  // 償却費そのもの（帳簿価額）は事業割合の影響を受けない
  assert.equal(depreciate({ price: 250000, year: 2026, month: 6, life: 4, ratio: 60 }).normal.rows[0].dep, 36458);
});

test("区分の境界（2026年6月）：10万円未満／一括償却／少額特例40万円未満", () => {
  const at = (price) => depreciate({ price, year: 2026, month: 6, life: 4 });
  assert.equal(at(99999).underTen, true);
  assert.equal(at(99999).lumpOk, false);
  assert.equal(at(99999).specialOk, false);
  assert.equal(at(100000).underTen, false);
  assert.equal(at(100000).lumpOk, true);
  assert.equal(at(100000).specialOk, true);
  assert.equal(at(199999).lumpOk, true);
  assert.equal(at(200000).lumpOk, false);
  assert.equal(at(399999).specialOk, true);
  assert.equal(at(400000).specialOk, false);
});

test("少額特例の上限と期限：令和8年3月以前は30万円未満、4月以後は40万円未満、令和11年3月末まで", () => {
  assert.deepEqual(specialLimit(2026, 3), { limit: 300000, expired: false });
  assert.deepEqual(specialLimit(2026, 4), { limit: 400000, expired: false });
  assert.deepEqual(specialLimit(2025, 12), { limit: 300000, expired: false });
  assert.deepEqual(specialLimit(2029, 3), { limit: 400000, expired: false });
  assert.deepEqual(specialLimit(2029, 4), { limit: 0, expired: true });
  assert.equal(depreciate({ price: 300000, year: 2026, month: 3, life: 4 }).specialOk, false);
  assert.equal(depreciate({ price: 299999, year: 2026, month: 3, life: 4 }).specialOk, true);
  assert.equal(depreciate({ price: 300000, year: 2029, month: 4, life: 4 }).specialOk, false);
});

test("一括償却資産：19万円＝63,333／63,333／63,334（3年均等、月割りなし）、事業割合50%", () => {
  const r = depreciate({ price: 190000, year: 2026, month: 11, life: 4, ratio: 50 });
  assert.deepEqual(r.lump.rows.map((x) => [x.year, x.dep, x.expense]), [[2026, 63333, 31666], [2027, 63333, 31666], [2028, 63334, 31667]]);
  assert.equal(r.lump.rows.reduce((s, x) => s + x.dep, 0), 190000);
  assert.equal(depreciate({ price: 250000, year: 2026, month: 6, life: 4 }).lump, null);
});

test("少額特例・10万円未満は全額（事業割合を反映）", () => {
  const a = depreciate({ price: 350000, year: 2026, month: 6, life: 4, ratio: 70 });
  assert.deepEqual(a.special, { year: 2026, dep: 350000, expense: 245000 });
  const b = depreciate({ price: 80000, year: 2026, month: 6, life: 4 });
  assert.deepEqual(b.under10, { year: 2026, dep: 80000, expense: 80000 });
  assert.deepEqual(a.options, ["special", "normal"]);
});

test("入力チェック：空欄・0・範囲外・小数", () => {
  const ok = { price: 250000, year: 2026, month: 6, life: 4 };
  for (const bad of [{ price: "" }, { price: 0 }, { price: -5 }, { year: 2006 }, { year: 2031 }, { month: 0 }, { month: 13 }, { month: 1.5 }, { life: 1 }, { life: 51 }, { life: 4.5 }, { ratio: 101 }, { ratio: -1 }]) {
    assert.equal(depreciate({ ...ok, ...bad }).valid, false, JSON.stringify(bad));
  }
  assert.equal(depreciate({ ...ok, price: 1 }).valid, true);
  assert.equal(depreciate({ ...ok, price: 1 }).normal.rows.length, 0); // 1円は備忘価額のまま償却なし
});

// 指摘（要修正）：price×rate の浮動小数点誤差で1円ずれる。手計算 665,000×0.143＝95,095
test("償却率の掛け算の浮動小数点誤差（665,000円・7年）", () => {
  assert.equal(depreciate({ price: 665000, year: 2026, month: 1, life: 7 }).normal.annual, 95095);
  assert.equal(depreciate({ price: 1662000, year: 2026, month: 1, life: 7 }).normal.annual, 237666);
});

test("令和8年分と令和9年分を並べる。使い始めが2027年なら令和9・10年分", () => {
  const a = depreciate({ price: 250000, year: 2026, month: 6, life: 4 });
  assert.deepEqual([a.showYear, a.normal.forTarget.dep, a.normal.forNext.dep], [2026, 36458, 62500]);
  const b = depreciate({ price: 250000, year: 2027, month: 1, life: 4 });
  assert.deepEqual([b.showYear, b.normal.forTarget.year, b.normal.forTarget.dep, b.normal.forNext.year], [2027, 2027, 62500, 2028]);
  const c = depreciate({ price: 250000, year: 2023, month: 1, life: 4 }); // 2026年で償却が終わる
  assert.deepEqual([c.normal.forTarget.dep, c.normal.forNext], [62499, null]);
});
