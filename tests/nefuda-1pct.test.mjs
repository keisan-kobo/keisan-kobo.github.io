import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { addTax, removeTax, convert, parseLine, convertList, toTsv, MODES, MAX_LINES } from "../src/tools/nefuda-1pct/calc.js";
import { fromExcl, fromIncl } from "../src/tools/zeikomi/calc.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/nefuda-1pct/" + f, import.meta.url), "utf8");
const modes = Object.keys(MODES);
const big = { floor: (n, d) => n / d, ceil: (n, d) => (n + d - 1n) / d, round: (n, d) => (2n * n + d) / (2n * d) };

test("国税庁の例：108円→101円、10,800円→10,100円、税抜88円は1%の税が切り捨てで0円（Q&A 問3-11・1-6・2-4）", () => {
  for (const m of modes) {
    assert.deepEqual(convert(108, "incl", m), { excl: 100, exact: true, old: 108, now: 101 });
    assert.equal(convert(10800, "incl", m).now, 10100);
  }
  assert.equal(addTax(88, 1, "floor"), 88);
  assert.equal(addTax(88, 1, "round"), 89);
});

test("手計算：税込148円は切り捨てではちょうどになる税抜がない（137→147、138→149）", () => {
  assert.deepEqual([addTax(137, 8), addTax(138, 8)], [147, 149]);
  assert.deepEqual(convert(148, "incl", "floor"), { excl: 138, exact: false, old: 148, now: 139 });
  assert.equal(addTax(137, 1), 138);
  assert.deepEqual(convert(298, "incl", "floor"), { excl: 276, exact: true, old: 298, now: 278 }); // 276×1.08=298.08、276×1.01=278.76
});

test("税抜1〜30,000円：BigInt の計算・消費税計算ツールと一致し、税込8%にして戻すと元の税抜になる", () => {
  for (const m of modes)
    for (let x = 1; x <= 30000; x++) {
      for (const rate of [8, 1]) {
        const v = addTax(x, rate, m);
        if (BigInt(v) !== big[m](BigInt(x) * BigInt(100 + rate), 100n) || v !== fromExcl(x, rate, m).incl) assert.fail(`${m} ${rate}% ${x}: ${v}`);
      }
      const back = removeTax(addTax(x, 8, m), m);
      if (back.excl !== x || !back.exact) assert.fail(`${m} ${x} → ${back.excl}`);
    }
});

test("税込1〜30,000円：税抜は消費税計算ツールと同じ。※は、総当たりで税抜がない価格と一致し、ずれは1円まで", () => {
  for (const m of modes) {
    const made = new Set();
    for (let x = 0; x <= 30000; x++) made.add(addTax(x, 8, m));
    for (let p = 1; p <= 30000; p++) {
      const r = removeTax(p, m);
      if (r.excl !== fromIncl(p, 8, m).excl || r.exact !== made.has(p) || Math.abs(r.excl - p / 1.08) >= 1) assert.fail(`${m} ${p}`);
    }
  }
});

test("税抜の銭（98.5円など）", () => {
  assert.equal(addTax(98.5, 1, "floor"), 99); // 99.485
  assert.equal(addTax(98.5, 8, "round"), 106); // 106.38
  assert.equal(addTax(1.15, 1, "ceil"), 2);
  assert.equal(addTax(50.5, 1, "ceil"), 52); // 51.005
  assert.equal(addTax(1000000, 1, "ceil"), 1010000);
});

test("貼り付けの読み取り：空白・カンマ・円・全角・表計算（タブ）", () => {
  const ok = [
    ["食パン 108", "食パン", 108],
    ["たまご 10個 298", "たまご 10個", 298],
    ["卵10個入り298円", "卵10個入り", 298],
    ["お米5kg　2,160円（税込）", "お米5kg", 2160],
    ["りんご,1,980", "りんご", 1980],
    ["りんご,198", "りんご", 198],
    ["コーラ1.5L ¥160", "コーラ1.5L", 160],
    ["牛乳１Ｌ：２１６円", "牛乳１Ｌ", 216],
    ["緑茶、1,080", "緑茶", 1080],
    ["A-100 540", "A-100", 540],
    ["540", "", 540],
    ["食パン\t108", "食パン", 108],
    ["パン\t食パン 6枚切\t¥1,080", "パン 食パン 6枚切", 1080],
    ["\t\t食パン\t108\t", "食パン", 108],
    ["パイの実 98.5", "パイの実", 98.5],
  ];
  for (const [line, name, price] of ok) assert.deepEqual(parseLine(line), { name, price, many: false }, line);
  assert.deepEqual(parseLine("4901234567894\t食パン\t80\t108"), { name: "食パン", price: 108, many: true });
  for (const bad of ["食パン", "食パン\t", "割引 -100", "割引−100", "無料 0", "4901234567894", "食パン\t時価", "あ".repeat(301) + " 100"]) assert.ok(parseLine(bad).reason, bad);
});

test("一覧：見出しと空行は飛ばし、読めない行は理由つきで残す。入力の誤り", () => {
  const r = convertList({ text: "商品名\t価格\r\n食パン\t108\r\n\r\n牛乳\t148\r\nサービス品\t時価\r\n", kind: "incl", mode: "floor" });
  assert.deepEqual(r.rows.map((x) => [x.line, x.name, x.excl, x.now]), [[2, "食パン", 100, 101], [4, "牛乳", 138, 139]]);
  assert.deepEqual(r.skipped, [{ line: 5, text: "サービス品\t時価", reason: "価格が見つかりません" }]);
  assert.deepEqual([r.inexact, r.modeDiff, r.many], [1, 1, 0]);
  assert.equal(toTsv(r.rows), "商品名\t税抜\t税込8%\t税込1%\n食パン\t100\t108\t101\n牛乳\t138\t148\t139");
  assert.equal(convertList({ text: "食パン 100", kind: "excl" }).rows[0].old, 108);
  assert.equal(convertList({ text: "食パン 98.5" }).skipped[0].reason, "税込の価格に小数があります");
  assert.equal(convertList({ text: "食パン 98.555", kind: "excl" }).valid, false);
  for (const p of [{ text: "" }, { text: "\n \n" }, { text: "食パン" }, { text: "食パン 1", mode: "x" }, { text: "食パン 1", kind: "x" }]) assert.equal(convertList(p).valid, false);
  assert.equal(convertList({ text: Array(MAX_LINES).fill("パン 108").join("\n") }).rows.length, MAX_LINES);
  assert.equal(convertList({ text: Array(MAX_LINES + 1).fill("パン 108").join("\n") }).valid, false);
});

test("説明の数字が計算と一致し、判定・値下げの決めつけ・外への送信がない", () => {
  const html = read("body.html"), m = JSON.parse(read("meta.json")), ui = read("ui.js"), all = html + JSON.stringify(m) + ui;
  assert.ok(html.includes("税抜137円の8%税込は147円、税抜138円では149円") && html.includes("139円か138円かで1円違います"));
  assert.ok(m.lead.includes("税込108円（8%）の商品は101円（1%）") && m.description.includes("税込108円→101円"));
  assert.ok(html.includes("税込1,080円なら、税抜1,000円、1%の税込は1,010円"));
  assert.ok(html.includes("本体の価格はお店が決めるもの") && html.includes("判定しません"));
  for (const w of ["値下げしなければ", "値下げが必要", "値下げして", "便乗", "義務違反"]) assert.ok(!all.includes(w), w);
  assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie/.test(ui + read("calc.js")));
  for (const w of ["2027年2月1日〜3月31日", "2027年4月1日〜5月31日", "両方", "問3-11"]) assert.ok(html.includes(w), w);
  assert.equal(m.booth, undefined);
});

test("近いページと互いにリンクしている", () => {
  for (const s of ["shokuhin-shouhizei-1pct", "zeikomi"]) {
    assert.ok(read("body.html").includes(`href="/tools/${s}/"`));
    assert.ok(read(`../${s}/body.html`).includes('href="/tools/nefuda-1pct/"'), s);
  }
});
