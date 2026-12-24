import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { restoration, PARTS, STRUCTURES, roundTo } from "../src/tools/genjou-kaifuku-futan/calc.js";

const read = (f) => fs.readFileSync(new URL("../src/tools/genjou-kaifuku-futan/" + f, import.meta.url), "utf8");
const yen = (n) => n.toLocaleString("ja-JP");
const pct = (r) => roundTo(r.ratio * 100, 1).toFixed(1);
const burden = (p) => {
  const r = restoration(p);
  assert.equal(r.valid, true, r.reason);
  return r.burden;
};

// 国土交通省 参考資料（令和5年3月）の計算例
const KUNI = [
  { p: { part: "cloth", years: 4, area: 20, price: 1200 }, want: 8000, page: 18, label: "クロス 20㎡ × 1,200円、入居4年" },
  { p: { part: "cloth", years: 4, area: 15, price: 1200 }, want: 6000, page: 23, label: "クロス 15㎡ × 1,200円、入居4年" },
  { p: { part: "floorAll", structure: "wood", years: 14, area: 13, price: 15000 }, want: 70909, page: 21, label: "フローリング全面 13㎡ × 15,000円、木造・築14年" },
  { p: { part: "floorAll", structure: "rc", years: 20, area: 10, price: 15000 }, want: 86170, page: 23, label: "フローリング全面 10㎡ × 15,000円、鉄筋コンクリート造・新築から20年" },
  { p: { part: "noAge", area: 2, price: 15000 }, want: 30000, page: 21, label: "フローリングの部分補修 2㎡ × 15,000円" },
];

test("国土交通省の計算例と一致する（本文の表も同じ値）", () => {
  const rows = [...read("body.html").match(/<table id="kuni-table">([\s\S]*?)<\/table>/)[1].matchAll(/<tr><td>(.*?)<\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  assert.equal(rows.length, KUNI.length);
  KUNI.forEach((k, i) => {
    assert.equal(burden(k.p), k.want, k.label);
    assert.deepEqual([rows[i][1], rows[i][2]], [k.label, yen(k.want)]);
  });
  // 喫煙で居室全体を張り替える例（18ページ）：40㎡ → 借主16,000円・貸主32,000円
  const r = restoration({ part: "cloth", years: 4, area: 40, price: 1200 });
  assert.deepEqual([r.total, r.burden, r.owner], [48000, 16000, 32000]);
  // 木造・14年の例の貸主の負担 124,091円
  assert.equal(restoration(KUNI[2].p).owner, 124091);
});

test("国の資料の割合：3年で50%、4年8か月で約22%（1−56/72）、6年以上は1円", () => {
  const c = (o) => restoration({ part: "cloth", area: 10, price: 1200, ...o });
  assert.equal(pct(c({ years: 3 })), "50.0");
  assert.equal(roundTo(c({ years: 4, months: 8 }).ratio * 100), 22);
  for (const y of [6, 7, 30]) assert.deepEqual([c({ years: y }).burden, c({ years: y }).expired], [1, true]);
  assert.equal(c({ years: 5, months: 11 }).expired, false);
  assert.equal(c({ years: 0 }).burden, 12000);
  // 入居時に3年経っていたら、入居年数に3年を足す（17ページ）
  assert.equal(c({ years: 1, before: 3 }).burden, c({ years: 4 }).burden);
  assert.equal(c({ years: 3, before: 3 }).burden, 1);
});

test("耐用年数：部位と建物の構造（参考資料 4ページ）、入力欄の表示", () => {
  for (const k of ["cloth", "carpet", "cushion"]) assert.equal(PARTS[k].life, 6);
  assert.deepEqual(Object.fromEntries(Object.entries(STRUCTURES).map(([k, s]) => [k, s.life])), { wood: 22, mortar: 20, rc: 47, brick: 38, steel34: 34, steel27: 27, steel19: 19 });
  const html = read("body.html");
  const opts = [...html.match(/<select id="structure">(.*?)<\/select>/)[1].matchAll(/<option value="(\w+)"[^>]*>[^<]*（(\d+)年）<\/option>/g)];
  assert.deepEqual(opts.map((o) => [o[1], Number(o[2])]), Object.entries(STRUCTURES).map(([k, s]) => [k, s.life]));
  assert.deepEqual([...html.match(/<select id="part">(.*?)<\/select>/)[1].matchAll(/value="(\w+)"/g)].map((m) => m[1]), Object.keys(PARTS));
});

test("フローリング全面は「入居時に経っていた年数」を使わず、部分補修は年数を使わない", () => {
  const a = { part: "floorAll", structure: "rc", years: 20, area: 10, price: 15000 };
  assert.equal(burden({ ...a, before: 5 }), burden(a));
  assert.equal(burden({ part: "noAge", area: 2, price: 15000, years: "", before: 99 }), 30000);
});

test("入力チェックと端数", () => {
  const ok = { part: "cloth", years: 4, months: 0, before: 0, area: 10, price: 1200 };
  assert.equal(restoration({ ...ok, months: "", before: "" }).valid, true);
  for (const bad of [{ part: "x" }, { years: "" }, { years: -1 }, { years: 1.5 }, { years: 101 }, { months: 12 }, { months: -1 }, { before: -1 }, { before: 0.5 }, { area: 0 }, { area: "" }, { area: 1001 }, { price: 0 }, { price: "" }, { price: 1000001 }, { part: "floorAll", structure: "" }])
    assert.equal(restoration({ ...ok, ...bad }).valid, false, JSON.stringify(bad));
  // どの入力でも 1円 ≦ 借主 ≦ 全額、借主＋貸主＝全額
  for (let y = 0; y <= 8; y++)
    for (let m = 0; m < 12; m++)
      for (const area of [0.5, 3.3, 10, 27.45]) {
        const r = restoration({ ...ok, years: y, months: m, area });
        assert.ok(Number.isInteger(r.burden) && r.burden >= 1 && r.burden <= r.total);
        assert.equal(r.burden + r.owner, r.total);
      }
});

test("早見表（静的HTML）がツールの計算と一致する", () => {
  const html = read("body.html");
  const a = [...html.matchAll(/<tr data-years="(\d)"><td>(\d)年(以上)?<\/td><td class="num">(.*?)<\/td><td class="num">([\d,]+)円<\/td><\/tr>/g)];
  assert.deepEqual(a.map((r) => r[1]), ["1", "2", "3", "4", "5", "6"]);
  for (const [, y, label, , ratio, v] of a) {
    const r = restoration({ part: "cloth", years: Number(y), area: 10, price: 1200 });
    assert.equal(y, label);
    assert.equal(ratio, r.expired ? "ほぼ0%" : pct(r) + "%");
    assert.equal(v, yen(r.burden));
  }
  assert.match(html, /<tr data-years="6">.*\n<\/tbody>\n<\/table><\/div>\n<p>6年を過ぎても、わざと付けた落書きを消す費用などは、借主の負担になることがあります。<\/p>/);
  const b = [...html.matchAll(/<tr data-built="(\d+)"><td>(\d+)年<\/td><td class="num">([\d.]+)%<br>([\d,]+)円<\/td><td class="num">([\d.]+)%<br>([\d,]+)円<\/td><\/tr>/g)];
  assert.deepEqual(b.map((r) => r[1]), ["5", "10", "15", "20"]);
  for (const [, y, label, ...v] of b) {
    assert.equal(y, label);
    const want = ["wood", "rc"].flatMap((structure) => {
      const r = restoration({ part: "floorAll", structure, years: Number(y), area: 10, price: 15000 });
      return [pct(r), yen(r.burden)];
    });
    assert.deepEqual(v, want);
  }
});

test("冒頭の答え：先に「契約と話し合いで変わる」と書き、数字が計算と一致する", () => {
  const m = JSON.parse(read("meta.json"));
  assert.ok(m.lead.startsWith("実際の負担は契約の内容と貸主との話し合いで変わります"));
  const r = restoration({ part: "cloth", years: 4, area: 10, price: 1200 });
  assert.ok(m.lead.includes(`入居4年で費用の約${roundTo(r.ratio * 100)}%`) && m.lead.includes(`入居4年で約${yen(r.burden)}円`) && m.lead.includes(`${yen(r.total)}円（10㎡）`));
  const html = read("body.html");
  assert.ok(html.indexOf("特約") < html.indexOf("<form"));
  assert.ok(html.includes("法律の助言ではありません"));
});

test("画面：普通の傷みは0円、築年数の初めは空欄、新品として計算したことを答えの下に書く", () => {
  const ui = read("ui.js");
  assert.match(ui, /value === "normal"\) \{\s*setText\("r-main", "0"\)/);
  assert.match(ui, /let otherAge = \["", ""\]/);
  assert.ok(ui.includes("入居したときに新品だったとして計算しています"));
  assert.match(read("body.html"), /name="cause" value="fault" checked/);
});
