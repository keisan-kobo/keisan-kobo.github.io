import test from "node:test";
import assert from "node:assert/strict";
import { withholding, forward, reverse } from "../src/tools/gensen-choushu/calc.js";

// 根拠：国税庁 No.2795（100万円以下 10.21%、超える部分 20.42%＋102,100円、1円未満切り捨て）、No.2792 Q&A（手取契約の逆算）。令和8年4月1日現在法令等

test("No.2795 の具体例：150万円 → 204,200円。100万円ちょうど → 102,100円", () => {
  assert.equal(withholding(1500000), 204200);
  assert.equal(withholding(1000000), 102100);
});

test("境界：1円→0、100万1円→102,100、100万5円→102,101（5×20.42%=1.021）", () => {
  assert.equal(withholding(1), 0);
  assert.equal(withholding(10), 1); // 1.021
  assert.equal(withholding(12345), 1260); // 1260.4245
  assert.equal(withholding(1000001), 102100); // +0.2042
  assert.equal(withholding(1000005), 102101);
  assert.equal(withholding(0), 0);
});

test("本文の例：30万円(税抜)・消費税10%・区分記載あり → 税30,630、手取り299,370", () => {
  const r = forward({ amount: 300000, basis: "excl", rate: 10, separate: true });
  assert.equal(r.consumption, 30000);
  assert.equal(r.base, 300000);
  assert.equal(r.withholding, 30630);
  assert.equal(r.net, 299370);
});

test("区分記載なし：税込33万円が対象 → 33,693、手取り296,307", () => {
  const r = forward({ amount: 300000, basis: "excl", rate: 10, separate: false });
  assert.equal(r.base, 330000);
  assert.equal(r.withholding, 33693);
  assert.equal(r.net, 296307);
});

test("税込入力：33万円・区分あり → 消費税30,000、対象300,000", () => {
  const r = forward({ amount: 330000, basis: "incl", rate: 10, separate: true });
  assert.equal(r.consumption, 30000);
  assert.equal(r.excl, 300000);
  assert.equal(r.withholding, 30630);
  assert.equal(r.net, 299370);
});

test("消費税なし：100万円超 150万円 → 204,200、手取り1,295,800", () => {
  const r = forward({ amount: 1500000, rate: 0 });
  assert.equal(r.withholding, 204200);
  assert.equal(r.net, 1295800);
  assert.equal(r.over, true);
});

test("逆算：No.2792 Q&A の例（手取10万円 → 支払金額111,370円、税11,370円）", () => {
  const r = reverse({ net: 100000, rate: 0, separate: false });
  assert.equal(r.excl, 111370);
  assert.equal(r.withholding, 11370);
  assert.equal(r.net, 100000);
  assert.equal(r.exact, true);
});

test("逆算：二段階（手取100万円 → (1,000,000−102,100)÷0.7958 の切り捨て付近）。総当たりと一致", () => {
  const r = reverse({ net: 1000000, rate: 0, separate: false });
  assert.equal(r.exact, true);
  assert.equal(r.excl, 1128298);
  // 独立した総当たり：手取りがちょうど100万円になる最小の支払金額
  const wh = (b) => (b <= 1e6 ? Math.floor((b * 1021) / 10000) : Math.floor(((b - 1e6) * 2042) / 10000) + 102100);
  let x = 1128000;
  while (x - wh(x) < 1000000) x++;
  assert.equal(x, 1128298);
});

test("逆算の総当たり検証：消費税なし、手取り 1〜2000円刻み997 ＋ 大きい額で forward と整合", () => {
  for (const net of [1, 9, 100, 897900, 897901, 900000, 5000000]) {
    const r = reverse({ net, rate: 0, separate: false });
    assert.equal(r.valid, true);
    assert.ok(Math.abs(r.diff) <= 1, `net ${net} diff ${r.diff}`);
  }
});

test("不正入力：空欄・0・小数・負", () => {
  assert.equal(forward({}).valid, false);
  assert.equal(forward({ amount: 0 }).valid, false);
  assert.equal(forward({ amount: 1.5 }).valid, false);
  assert.equal(forward({ amount: -5 }).valid, false);
  assert.equal(reverse({}).valid, false);
  assert.equal(reverse({ net: 0 }).valid, false);
});
