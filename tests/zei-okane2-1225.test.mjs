import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { depreciate, under10In } from "../src/tools/genka-shoukyaku/calc.js";
import { newTax, newTaxChild, categoryTax, estimateLife } from "../src/tools/seimei-hoken-koujo/calc.js";
import { estimateQuake } from "../src/tools/jishin-hoken-koujo/calc.js";

// 税とお金2組目の点検（2026-12-25）の直し。期待値は国税庁の表からの手計算
const read = (p) => readFileSync(new URL("../src/tools/" + p, import.meta.url), "utf8");

test("減価償却：10万円未満は使い始めた年に全額、ほかの年は0（No.2100）", () => {
  const at = (o) => depreciate({ price: 80000, year: 2026, month: 6, life: 4, ...o });
  assert.equal(under10In(at({}), 2026), 80000);
  assert.equal(under10In(at({ ratio: 50 }), 2026), 40000);
  assert.equal(under10In(at({ price: 99999, year: 2025 }), 2026), 0);
  assert.equal(under10In(at({ price: 99999, year: 2025 }), 2025), 99999);
  assert.equal(under10In(at({ year: 2027 }), 2026), 0);
  assert.equal(under10In(at({ price: 100000 }), 2026), 0); // 10万円ちょうどは対象外
});

test("生命保険：23歳未満の扶養親族がいる人の表の境界（No.1140）", () => {
  for (const [x, d] of [[0, 0], [30000, 30000], [30002, 30001], [30001, 30001], [60000, 45000], [60004, 45001], [80000, 50000], [120000, 60000], [120001, 60000], [1e9, 60000]]) assert.equal(newTaxChild(x), d, String(x));
  for (let x = 0; x <= 200000; x += 777) assert.ok(newTaxChild(x) >= newTax(x), String(x));
});

test("生命保険：新旧の両方がある一般の区分は、旧の額にかかわらず合計（最高6万円）", () => {
  assert.equal(categoryTax(10000, 100000, true), 60000); // 10,000＋50,000
  assert.equal(categoryTax(5000, 70000, true), 47500); // 5,000＋(17,500＋25,000)。旧が6万円超でも足す
  assert.equal(categoryTax(5000, 70000), 42500); // いないときは旧だけ
  assert.equal(categoryTax(30000, 30000, true), 57500); // 30,000＋27,500
  assert.equal(categoryTax(0, 100000, true), 50000); // 旧だけなら最高5万円
});

test("生命保険：チェックは一般の区分だけに効く。合計は12万円まで。チェックなしは今までどおり", () => {
  const p = { newGeneral: 80000, newCare: 80000, newPension: 80000, oldPension: 10000 };
  const a = estimateLife(p), b = estimateLife({ ...p, child: true });
  assert.deepEqual([a.general.tax, a.care.tax, a.pension.tax, a.tax], [40000, 40000, 40000, 120000]);
  assert.deepEqual([b.general.tax, b.care.tax, b.pension.tax, b.sumTax, b.tax], [50000, 40000, 40000, 130000, 120000]);
  assert.equal(estimateLife({ newGeneral: 80000, child: true }).tax, 50000);
  assert.equal(estimateLife({ newGeneral: 120001, child: true }).tax, 60000);
  assert.equal(estimateLife({ newGeneral: 80000 }).tax, 40000);
  const c = estimateLife({ newGeneral: 1, oldGeneral: 1, child: true });
  assert.deepEqual([c.bothChild, c.bothOldNew], [true, false]);
  assert.ok(!/特例[^<]*扱いません/.test(read("seimei-hoken-koujo/body.html")));
});

test("地震保険：同じ契約のときの額（大きい方だけ。No.1145）", () => {
  const r = estimateQuake({ quake: 30000, long: 15000 });
  assert.deepEqual([r.tax, r.both, r.oneSide], [42500, true, 30000]);
  assert.equal(estimateQuake({ quake: 5000, long: 30000 }).oneSide, 15000);
  assert.equal(estimateQuake({ quake: 30000, long: 0 }).both, false);
});

test("対象でない人への文がページにある", () => {
  for (const [p, w] of [
    ["kaji-anbun/ui.js", "会社員などの在宅勤務の家賃・電気代・通信費は、経費にできません"],
    ["gensen-choushu/ui.js", "従業員に給料を払っていない個人のときは、源泉徴収はされません"],
    ["jikyu-nenshu/ui.js", "正社員の4分の3以上"],
    ["jikyu-nenshu/body.html", "正社員の4分の3以上"],
    ["otc-ruiji-futan/ui.js", "厚生労働省のリストの薬だけです"],
    ["kojin-jigyouzei/ui.js", "法律で決まった業種に当たらない仕事"],
    ["gensen-hyou-2027/body.html", "「扶養控除等申告書」を出している会社の、毎月の給料が対象です"],
    ["nisa-waku/body.html", "前年までの売却の欄は空にします"],
  ]) assert.ok(read(p).includes(w), p);
});
