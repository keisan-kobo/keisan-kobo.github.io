import test from "node:test";
import assert from "node:assert/strict";
import { judge, LIMIT, SALARY_LIMIT } from "../src/tools/fukugyou-shinkoku/calc.js";

// 根拠：国税庁 No.1900 / No.1906（令和8年4月1日現在法令等）。手計算は検証担当が独立に作成。

test("定数：20万円・150万円", () => {
  assert.equal(LIMIT, 200000);
  assert.equal(SALARY_LIMIT, 1500000);
});

test("給与1か所：収入30万−経費12万＝18万 → 原則不要（本文の例）", () => {
  const r = judge({ kind: "one", revenue: 300000, expense: 120000 });
  assert.equal(r.valid, true);
  assert.equal(r.other, 180000);
  assert.equal(r.verdict, "no");
  assert.equal(r.needIncomeTax, false);
  assert.equal(r.residentNote, true);
});

test("給与1か所：収入40万−経費12万＝28万 → 必要（本文の例）", () => {
  const r = judge({ kind: "one", revenue: 400000, expense: 120000 });
  assert.equal(r.other, 280000);
  assert.equal(r.verdict, "yes");
  assert.equal(r.needIncomeTax, true);
});

test("境界：所得ちょうど20万円は不要、20万1円は必要", () => {
  assert.equal(judge({ revenue: 200000 }).verdict, "no");
  assert.equal(judge({ revenue: 200001 }).verdict, "yes");
  assert.equal(judge({ revenue: 320000, expense: 120000 }).verdict, "no");
  assert.equal(judge({ revenue: 320001, expense: 120000 }).verdict, "yes");
});

test("0・赤字・空欄：収入0は不要（住民税の注意なし）、経費超過は所得0、収入空欄は無効", () => {
  const z = judge({ revenue: 0 });
  assert.equal(z.verdict, "no");
  assert.equal(z.residentNote, false);
  const l = judge({ revenue: 100000, expense: 500000 });
  assert.equal(l.other, 0);
  assert.equal(l.verdict, "no");
  assert.equal(judge({}).valid, false);
  assert.equal(judge({ revenue: "" }).valid, false);
  assert.equal(judge({ revenue: -1 }).valid, false);
  assert.equal(judge({ revenue: "abc" }).valid, false);
});

test("還付申告：不要でも還付を受けるなら refund。必要なら yes のまま", () => {
  assert.equal(judge({ revenue: 100000, refund: true }).verdict, "refund");
  assert.equal(judge({ revenue: 500000, refund: true }).verdict, "yes");
});

test("給与2か所：年末調整されなかった給与15万＋所得10万＝25万 → 20万超。合計未入力は要確認", () => {
  const r = judge({ kind: "two", sub: 150000, revenue: 100000 });
  assert.equal(r.base, 250000);
  assert.equal(r.verdict, "maybe");
  assert.equal(r.needIncomeTax, true);
});

test("給与2か所：合計140万・控除0・副業所得10万 → 例外に当たり不要", () => {
  const r = judge({ kind: "two", sub: 150000, revenue: 100000, salaryTotal: 1400000 });
  assert.equal(r.verdict, "no");
});

test("給与2か所の例外の境界：合計−控除が150万円ちょうどは不要、150万1円は必要", () => {
  assert.equal(judge({ kind: "two", sub: 150000, revenue: 100000, salaryTotal: 1600000, deductions: 100000 }).verdict, "no");
  assert.equal(judge({ kind: "two", sub: 150000, revenue: 100000, salaryTotal: 1600000, deductions: 99999 }).verdict, "yes");
});

test("給与2か所：例外でも給与以外の所得が20万円超なら必要", () => {
  assert.equal(judge({ kind: "two", sub: 100000, revenue: 250000, salaryTotal: 1000000 }).verdict, "yes");
});

test("給与2か所：合計が20万円以下なら不要。両方空欄は無効", () => {
  assert.equal(judge({ kind: "two", sub: 100000, revenue: 100000 }).verdict, "no"); // 20万ちょうど
  assert.equal(judge({ kind: "two", sub: 100001, revenue: 100000 }).verdict, "maybe");
  assert.equal(judge({ kind: "two" }).valid, false);
});

test("給与2,000万円超・年末調整なし：必要／要確認", () => {
  assert.equal(judge({ revenue: 0, over20m: true }).verdict, "yes");
  assert.equal(judge({ revenue: 0, noWithholding: true }).verdict, "maybe");
  // 修正後：2,000万円超は年末調整なしのチェックと重なっても「必要」
  assert.equal(judge({ revenue: 0, over20m: true, noWithholding: true }).verdict, "yes");
});
