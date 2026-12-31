import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { rateOf } from "../src/tools/iryouhi-koujo/calc.js";
import { limitFromResident, limitFromIncome, SELF_PAY, SPECIAL_CAP, TAX_RATES } from "../src/tools/furusato-jougen/calc.js";

// 根拠：総務省 ふるさと納税ポータル（控除の仕組み）。上限＝所得割額×20%÷(90%−所得税率×1.021)＋2,000円。手計算は検証担当が独立に作成。

test("定数：自己負担2,000円、税率は速算表の7区分", () => {
  assert.equal(SELF_PAY, 2000);
  assert.deepEqual(TAX_RATES, [5, 10, 20, 23, 33, 40, 45]);
});

test("本文の例：所得割 235,500円・5% → 57,480円（47,100÷0.84895＋2,000）", () => {
  const r = limitFromResident(235500, 5);
  assert.equal(r.valid, true);
  assert.equal(r.limit, 57480);
});

test("所得割 235,500円・10% → 61,029円（47,100÷0.7979＝59,029.95…＋2,000、切り捨て）", () => {
  assert.equal(limitFromResident(235500, 10).limit, 61029);
});

test("所得割 100,000円・20% → 30,743円（20,000÷0.6958＝28,743.4…＋2,000）", () => {
  assert.equal(limitFromResident(100000, 20).limit, 30743);
});

test("所得割 0円 → 上限0円。小さな所得割でも最低は2,000円超", () => {
  const z = limitFromResident(0, 5);
  assert.equal(z.valid, true);
  assert.equal(z.limit, 0);
  assert.equal(limitFromResident(1, 5).limit, 2000); // 0.2÷0.849 を足して 2,000.23 → 2,000
});

test("入力チェック：空欄・負数・文字・表にない税率（15%）は無効、0%は有効", () => {
  assert.equal(limitFromResident("", 5).valid, false);
  assert.equal(limitFromResident(-1, 5).valid, false);
  assert.equal(limitFromResident("abc", 5).valid, false);
  assert.equal(limitFromResident(100000, 15).valid, false);
  assert.equal(limitFromResident(100000, 0).valid, true); // 修正後：所得税の課税所得0の人向けに0%を受け付ける
});

test("最高税率45%：分母 0.9−0.45945＝0.44055（誤差は1円まで許容）", () => {
  // 440,550×0.2÷0.44055＝200,000.000…＋2,000＝202,000（浮動小数点で201,999になる。指摘）
  const r = limitFromResident(440550, 45);
  assert.equal(r.limit, 202000); // 修正後は丸めて正確に出る
});

test("年収500万円・独身・社保空欄 → 57,480円（所得税5%・所得割235,500円）", () => {
  const r = limitFromIncome({ revenue: 5000000 });
  assert.equal(r.valid, true);
  assert.equal(r.est.shotokuwari, 235500);
  assert.equal(r.est.pct, 5);
  assert.equal(r.limit, 57480);
});

test("年収300万円・独身 → 28,267円（所得割111,500円・5%）", () => {
  // 給与所得202万、社保45万、住民税課税所得114万→114,000−2,500＝111,500。22,300÷0.84895＝26,267.7…
  const r = limitFromIncome({ revenue: 3000000 });
  assert.equal(r.est.shotokuwari, 111500);
  assert.equal(r.limit, 28267);
});

test("年収700万円・独身 → 108,208円（所得税20%・所得割369,500円）", () => {
  // 給与所得 700−180＝520万、社保105万、所得税課税所得 520−105−62＝353万(20%)。住民税 520−105−43＝372万→372,000−2,500
  const r = limitFromIncome({ revenue: 7000000 });
  assert.equal(r.est.taxable, 3480000);
  assert.equal(r.est.pct, 20);
  assert.equal(r.est.shotokuwari, 369500);
  assert.equal(r.limit, 108208);
});

test("年収が低く住民税の所得割が0 → 上限0円。年収0・空欄", () => {
  assert.equal(limitFromIncome({ revenue: 1000000, social: 150000 }).limit, 0);
  assert.equal(limitFromIncome({ revenue: 0 }).limit, 0);
  assert.equal(limitFromIncome({}).valid, false);
});

test("所得税の課税所得が0でも住民税の所得割がある人は、税率0%として計算される（修正後）", () => {
  const r = limitFromIncome({ revenue: 1500000 });
  assert.equal(r.est.taxable, 0);
  assert.equal(r.pct, 0);
  assert.equal(r.limit, 3777); // 8,000×0.2÷0.84895＝1,884.6＋2,000。0%なら 1,600÷0.9＝1,777.7＋2,000＝3,777
});

test("早見表（静的HTML）がツールの計算と一致し、総務省の目安表との差が説明どおり", () => {
  const html = fs.readFileSync(new URL("../src/tools/furusato-jougen/body.html", import.meta.url), "utf8");
  const rows = [...html.matchAll(/<tr data-man="(\d+)"><td>([\d,]+)万円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  const n = (s) => Number(s.replaceAll(",", ""));
  // 総務省の目安表（独身又は共働き／夫婦）
  const soumu = { 300: [28000, 19000], 350: [34000, 26000], 400: [42000, 33000], 450: [52000, 41000], 500: [61000, 49000], 550: [69000, 60000], 600: [77000, 69000], 650: [97000, 77000], 700: [108000, 86000], 750: [118000, 109000], 800: [129000, 120000], 900: [151000, 141000], 1000: [176000, 166000] };
  assert.deepEqual(rows.map((r) => r[1]), Object.keys(soumu));
  const big = [];
  for (const [, man, label, single, spouse] of rows) {
    assert.equal(n(label), Number(man));
    const a = limitFromIncome({ revenue: man * 10000 });
    const b = limitFromIncome({ revenue: man * 10000, general: 1 });
    assert.equal(n(single), a.limit);
    assert.equal(n(spouse), b.limit);
    if (Math.abs(a.limit - soumu[man][0]) > 2300) big.push(man + "独身");
    if (Math.abs(b.limit - soumu[man][1]) > 2300) big.push(man + "配偶者");
  }
  // 差が約2,300円を超えるのは、本文で説明している3か所だけ（基礎控除の引き上げで所得税率が1段下がる年収）
  assert.deepEqual(big, ["500独身", "550配偶者", "650独身"]);
  for (const t of ["年収500万円：57,480円（総務省 61,000円）", "年収650万円：85,469円（総務省 97,000円）", "年収550万円：57,362円（総務省 60,000円）"]) assert.ok(html.includes(t), t);
});

test("特例分の税率：地方税法314条の7第11項（住民税の課税所得−人的控除差調整額）で決めても、早見表の年収では同じ税率", () => {
  for (const man of [300, 350, 400, 450, 500, 550, 600, 650, 700, 750, 800, 900, 1000]) {
    for (const general of [0, 1]) {
      const e = limitFromIncome({ revenue: man * 10000, general }).est;
      const base = e.residentTaxable - (50000 + 50000 * general) - Math.max(0, e.basicTax - 480000);
      assert.equal(rateOf(base), e.pct, man + "/" + general);
    }
  }
});

test("ワンストップ特例の期限：2027年1月10日は日曜・12日は火曜。表の4自治体が出典と一致", () => {
  assert.equal(new Date(Date.UTC(2027, 0, 10)).getUTCDay(), 0);
  assert.equal(new Date(Date.UTC(2027, 0, 12)).getUTCDay(), 2);
  const html = fs.readFileSync(new URL("../src/tools/furusato-jougen/body.html", import.meta.url), "utf8");
  const meta = JSON.parse(fs.readFileSync(new URL("../src/tools/furusato-jougen/meta.json", import.meta.url), "utf8"));
  const table = html.match(/<table id="onestop-table">[\s\S]*?<\/table>/)[0];
  const urls = [...table.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(urls.length, 4);
  for (const u of urls) assert.ok(meta.sources.some((s) => s.url === u), u);
});

test("2027年以降の寄附：特例分は所得割の20%と193万円の低いほう（総務省）。所得割965万円が境目", () => {
  assert.equal(SPECIAL_CAP, 1930000);
  assert.equal(limitFromResident(9650000, 45, 2027).capped, false);
  assert.equal(limitFromResident(9650000, 45, 2027).limit, limitFromResident(9650000, 45, 2026).limit);
  assert.equal(limitFromResident(20000000, 45, 2027).capped, true);
  assert.equal(limitFromResident(20000000, 45, 2027).limit, 4382887); // 1,930,000÷0.44055＝4,380,887.5…＋2,000
  assert.equal(limitFromResident(20000000, 45, 2026).limit, 9081559); // 4,000,000÷0.44055＝9,079,559.6…
  // 早見表の年収では、2年とも同じ
  for (let man = 100; man <= 3000; man += 50) assert.equal(limitFromIncome({ revenue: man * 10000, year: 2026 }).limit, limitFromIncome({ revenue: man * 10000, year: 2027 }).limit);
});

// 医療費控除：ツールの部品を使わない別の計算（独身・社会保険料は年収の15%・年収360万〜660万円・合計所得489万円以下）
function byHand(revenue, med) {
  const income = revenue - (revenue / 5 + 440000);
  const base = income - revenue * 0.15 - med;
  const taxable = Math.floor((base - 1040000) / 1000) * 1000;
  const res = Math.floor((base - 430000) / 1000) * 1000;
  const wari = Math.floor((res / 10 - (res > 2000000 ? 2500 : 0)) / 100) * 100; // 200万円を超える人の調整控除は2,500円
  const pct = taxable >= 1950000 ? 10 : 5;
  return { taxable, wari, pct, limit: Math.floor((wari * 20000) / (90000 - pct * 1021)) + 2000 };
}

test("医療費控除：年収500万円・10万円 → 所得割225,500円、上限55,124円（2,356円下がる）。0円・空欄は今までと同じ", () => {
  for (const medical of [undefined, "", 0]) assert.equal(limitFromIncome({ revenue: 5000000, medical }).limit, 57480);
  const r = limitFromIncome({ revenue: 5000000, medical: 100000 });
  assert.equal(r.est.shotokuwari, 225500);
  assert.equal(r.limit, 55124); // 45,100÷0.84895＝53,124.4…＋2,000
  assert.deepEqual(byHand(5000000, 100000), { taxable: 1670000, wari: 225500, pct: 5, limit: 55124 });
  assert.equal(limitFromIncome({ revenue: 5000000, otherTax: 100000 }).limit, 55124); // その他の欄に入れたのと同じ
  assert.equal(limitFromIncome({ revenue: 5000000, otherTax: 40000, medical: 60000 }).limit, 55124);
});

test("医療費控除：税率の境目（年収550万円。課税所得195万円は10%、194万9千円は5%）", () => {
  const a = limitFromIncome({ revenue: 5500000, medical: 145000 });
  const b = limitFromIncome({ revenue: 5500000, medical: 146000 });
  assert.deepEqual([a.est.taxable, a.pct, b.est.taxable, b.pct], [1950000, 10, 1949000, 5]);
  assert.equal(a.limit, byHand(5500000, 145000).limit);
  assert.equal(b.limit, byHand(5500000, 146000).limit);
});

test("医療費控除：負の数・文字・200万円超は止める。その他の欄の負の数も止める", () => {
  for (const medical of [-1, "abc", 2000001]) assert.equal(limitFromIncome({ revenue: 5000000, medical }).valid, false);
  assert.equal(limitFromIncome({ revenue: 5000000, medical: 2000000 }).valid, true);
  assert.equal(limitFromIncome({ revenue: 5000000, otherTax: -10, medical: 100 }).valid, false);
});
