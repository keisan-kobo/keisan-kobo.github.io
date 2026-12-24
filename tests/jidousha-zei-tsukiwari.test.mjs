import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { carTax, taxMonths, prorate, RATES, FISCAL_MONTHS } from "../src/tools/jidousha-zei-tsukiwari/calc.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/jidousha-zei-tsukiwari/" + f, import.meta.url), "utf8");
const yen = (n) => n.toLocaleString("ja-JP");
// 宮城県の公表表（PDF から取り出した値そのまま。列は12か月分〜1か月分）
const miyagi = JSON.parse(fs.readFileSync(new URL("./fixtures/miyagi-jidoushazei.json", import.meta.url), "utf8"));

test("宮城県の税額表240個（20通り×12か月）と一致する", () => {
  let n = 0;
  for (const [era, table] of [["after", miyagi.new], ["before", miyagi.old]]) {
    assert.equal(table.length, RATES.length);
    table.forEach((row, i) => {
      assert.equal(row.length, 12);
      assert.equal(RATES[i][era], row[0], RATES[i].label);
      row.forEach((v, c) => {
        assert.equal(prorate(RATES[i][era], 12 - c), v, `${era} ${RATES[i].label} ${12 - c}か月`);
        n++;
      });
    });
  }
  assert.equal(n, 240);
});

test("宮城県の表の見出しどおりに、月と月数が対応する（4月新規＝2月抹消＝11か月 … 2月新規＝4月抹消＝1か月）", () => {
  const pairs = [[4, 2, 11], [5, 1, 10], [6, 12, 9], [7, 11, 8], [8, 10, 7], [9, 9, 6], [10, 8, 5], [11, 7, 4], [12, 6, 3], [1, 5, 2], [2, 4, 1]];
  for (const [nw, sc, m] of pairs) {
    assert.equal(taxMonths("new", nw), m);
    assert.equal(taxMonths("scrap", sc), m);
  }
  assert.equal(taxMonths("new", 3), 0); // 式による計算（公表表に3月新規の欄はない）
  assert.equal(taxMonths("scrap", 3), 12);
});

test("手計算：36,000円・8月新規＝21,000円、2月抹消＝33,000円、30,500円の11か月分＝27,900円", () => {
  const p = { era: "after", size: "2000", type: "new", month: 8 };
  assert.deepEqual(carTax(p), { valid: true, annual: 36000, months: 7, tax: 21000, diff: 15000, label: "1.5L超〜2L以下" });
  assert.equal(carTax({ ...p, type: "scrap", month: 2 }).tax, 33000);
  assert.equal(carTax({ ...p, size: "1500", month: 4 }).tax, 27900);
  assert.equal(carTax({ ...p, era: "before" }).annual, 39500);
});

test("入力チェック", () => {
  const ok = { era: "after", size: "2000", type: "new", month: 8 };
  for (const bad of [{ era: "" }, { size: "999" }, { type: "move" }, { month: 0 }, { month: 13 }, { month: "" }, { month: 1.5 }])
    assert.equal(carTax({ ...ok, ...bad }).valid, false, JSON.stringify(bad));
});

test("早見表・年額の表・選択肢（静的HTML）がツールの計算と一致する", () => {
  const html = read("body.html");
  const rows = [...html.matchAll(/<tr data-month="(\d+)"><td>(\d+)月<\/td><td class="num">([\d,]+)円<br><span class="small">(\d+)か月分<\/span><\/td><td class="num">([\d,]+)円<br><span class="small">(\d+)か月分<\/span><\/td><\/tr>/g)];
  assert.deepEqual(rows.map((r) => Number(r[1])), FISCAL_MONTHS);
  for (const [, m, label, a, am, b, bm] of rows) {
    const c = (type) => carTax({ era: "after", size: "2000", type, month: Number(m) });
    assert.equal(m, label);
    assert.deepEqual([a, Number(am), b, Number(bm)], [yen(c("new").tax), c("new").months, yen(c("scrap").tax), c("scrap").months]);
  }
  const rates = [...html.matchAll(/<tr data-size="(\w+)"><td>(.*?)<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  assert.deepEqual(rates.map((r) => r.slice(1)), RATES.map((r) => [r.key, r.label, yen(r.after), yen(r.before), yen(r.heavy)]));
  const opts = [...html.match(/<select id="size">(.*?)<\/select>/)[1].matchAll(/<option value="(\w+)"[^>]*>(.*?)<\/option>/g)];
  assert.deepEqual(opts.map((o) => [o[1], o[2]]), [...RATES.map((r) => [r.key, r.label]), ["kei", "軽自動車（660cc以下）"]]);
});

test("冒頭の答え・説明文・FAQ の数字がツールの計算と一致する", () => {
  const m = JSON.parse(read("meta.json"));
  const c = (type, month) => carTax({ era: "after", size: "2000", type, month });
  const a = c("new", 8);
  const b = c("scrap", 2);
  assert.ok(m.lead.includes(`1年分${yen(a.annual)}円`) && m.lead.includes(`${yen(a.tax)}円（9月〜3月の${a.months}か月分）`) && m.lead.includes(`${yen(b.tax)}円（4月〜2月の${b.months}か月分）`));
  assert.ok(m.description.includes(`8月の新規登録で${yen(a.tax)}円、2月の廃車で${yen(b.tax)}円`));
  assert.ok(m.faq.find((f) => f.q.includes("3月と4月")).a.includes(`${yen(c("scrap", 4).tax)}円です`));
});

test("東京都の割増し（13年超）の税額表120個（10通り×12か月）と一致する", () => {
  const tokyo = JSON.parse(fs.readFileSync(new URL("./fixtures/tokyo-juuka.json", import.meta.url), "utf8"));
  assert.equal(tokyo.heavy.length, RATES.length);
  tokyo.heavy.forEach((row, i) => {
    assert.equal(RATES[i].before, tokyo.base[i]);
    assert.equal(RATES[i].heavy, row[0]);
    row.forEach((v, c) => assert.equal(prorate(RATES[i].heavy, 12 - c), v, `${RATES[i].label} ${12 - c}か月`));
  });
  assert.equal(carTax({ era: "heavy", size: "2000", type: "scrap", month: 12 }).tax, 34000); // 45,400 × 9 ÷ 12 ＝ 34,050
});

test("軽自動車と名義変更には、月割の額を出さない", () => {
  const p = { era: "before", size: "2000", type: "scrap", month: 8 };
  const kei = carTax({ ...p, size: "kei" });
  assert.equal(kei.valid, false);
  assert.match(kei.reason, /月割がありません/);
  const move = carTax({ ...p, type: "move" });
  assert.equal(move.valid, false);
  assert.match(move.reason, /1年分（39,500円）/);
});
