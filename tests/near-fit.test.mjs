// 買う物の1行：極端な入力で、合わない物をすすめないこと（2026-12-24 の点検）
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { powerPick } from "../public/assets/near.js";
import * as teiden from "../src/tools/teiden-sonae/calc.js";
import * as portable from "../src/tools/portable-power-capacity/calc.js";
import { recommend, shopRows } from "../src/tools/aircon-tatami/calc.js";
import { fitVa, VAS } from "../src/tools/ups-runtime/calc.js";
import { deskPlan, deskShop } from "../src/tools/desk-height/calc.js";
import { ledSaving, worthLed } from "../src/tools/led-denkidai/calc.js";
import { soldMonitor } from "../src/tools/monitor-size/calc.js";
import { moveTo } from "../src/tools/shashin-nanmai/calc.js";

const src = (p) => readFileSync(new URL(`../src/tools/${p}`, import.meta.url), "utf8");
const word = (p) => p.near?.links[0].label ?? null;

test("ケトル1,400Wを6分（175Wh）：300Wh をすすめず、定格出力の文だけ出す", () => {
  const p = powerPick((1400 * 0.1) / 0.8, 1400);
  assert.equal(p.near, null);
  assert.match(p.msg, /容量より先に、定格出力が1,400W以上の機種/);
  assert.equal(word(powerPick(175, 600)), "ポータブル電源 300Wh"); // 600W ちょうどは出す
  assert.equal(powerPick(175, 601).near, null);
});

test("容量と定格出力：どのクラスでも、そのクラスの定格の上限を超えたら出さない", () => {
  for (const [wh, max] of [[300, 600], [500, 1000], [700, 1000], [1100, 1800], [2200, 3000], [5000, 3600]]) {
    assert.ok(powerPick(wh, max).near, `${wh} ${max}`);
    assert.equal(powerPick(wh, max + 1).near, null, `${wh} ${max + 1}`);
  }
  assert.match(powerPick(10240, 100).near.text, /対応する本体/);
  assert.doesNotMatch(powerPick(2200, 100).near.text, /対応する本体/);
  const huge = powerPick(4500000, 100);
  assert.equal(huge.near, null);
  assert.match(huge.msg, /1台/);
  assert.deepEqual(powerPick(0, 100), { near: null, msg: "" });
});

for (const [name, m] of [["teiden-sonae", teiden], ["portable-power-capacity", portable]]) {
  test(`${name}：冷蔵庫の定格出力は500Wで数え、電力量は35Wのまま`, () => {
    const p = m.PRESETS.find((x) => x.name.includes("冷蔵庫"));
    assert.equal(p.w, m.FRIDGE_AVG_W);
    assert.deepEqual(m.ratedOutput([p]), { ratedW: 500, fridge: "avg" });
    for (const w of [1, 34, 100, 149.9]) assert.deepEqual(m.ratedOutput([{ ...p, w }]), { ratedW: 500, fridge: "avg" }, String(w)); // 150W未満は平均とみなす
    assert.deepEqual(m.ratedOutput([{ ...p, w: 150 }]), { ratedW: 150, fridge: "own" });
    assert.deepEqual(m.ratedOutput([{ ...p, name: p.name + "（例）", count: "2" }]), { ratedW: 1000, fridge: "avg" });
    assert.deepEqual(m.ratedOutput([p, { name: "電気毛布", w: 55, hours: 8, count: "" }]), { ratedW: 555, fridge: "avg" });
    assert.deepEqual(m.ratedOutput([{ ...p, w: 200 }]), { ratedW: 200, fridge: "own" }); // 書きかえたら、その値
    assert.deepEqual(m.ratedOutput([{ ...p, count: "0" }]), { ratedW: 0, fridge: "" });
    assert.deepEqual(m.ratedOutput([{ name: "ランプ", w: 35, hours: 5 }]), { ratedW: 35, fridge: "" });
    assert.deepEqual(m.ratedOutput([{ name: "冷蔵庫", w: NaN, hours: 5 }]), { ratedW: 0, fridge: "" });
    const wh = m.needEnergy ? m.needEnergy([p], 1, 0.8).requiredWh : m.requiredCapacity([p], 0.8, 1).requiredWh;
    assert.equal(wh, 1050);
    for (const k of ["avg", "own"]) assert.match(m.fridgeNote(k), /150〜500W.*停電の前に試してください/);
    assert.equal(m.fridgeNote(""), "");
  });
  test(`${name}：停電中の食品の目安（農林水産省）が、注意点と出典にある`, () => {
    assert.match(src(`${name}/body.html`), /冷蔵庫で約4時間、冷凍庫で約1〜2日/);
    assert.match(src(`${name}/meta.json`), /foodpois_flooding/);
  });
}

test("エアコン：範囲外と、条件で表の最大を超えるときは、買う物を出さない", () => {
  const at = (value, structure, conditions = []) => shopRows(recommend({ value, unit: "tatami", structure, conditions })).map((r) => r.tatami);
  const kw = (value, conditions = []) => shopRows(recommend({ value, unit: "tatami", structure: "wood", conditions })).map((r) => r.kw);
  assert.deepEqual(kw(14), [5.6, 6.3]);
  assert.deepEqual(kw(25), [9]);
  assert.deepEqual(kw(25.1), []);
  assert.deepEqual(kw(22, ["west"]), []); // 2つ上が表に無い
  for (let v = 0.5; v <= 40; v += 0.5) for (const r of shopRows(recommend({ value: v, unit: "tatami", structure: "wood" }))) assert.ok(r.wood >= v, String(v));
  assert.deepEqual(at(8, "rc"), [8, 10]);
  assert.deepEqual(at(12, "rc", ["west"]), [14, 18]);
  assert.deepEqual(at(29, "rc"), [29]);
  assert.deepEqual(at(29, "rc", ["highCeiling"]), []);
  assert.deepEqual(at(26, "rc", ["west"]), []); // 2つ上が表に無い
  assert.deepEqual(at(23, "rc", ["west"]), [26, 29]);
  assert.deepEqual(at(30, "rc"), []);
});

test("UPS：力率を大きく入れても0.6で見る。1,500VAでも足りない合計では出さない", () => {
  assert.equal(fitVa(200, 1), 550);
  assert.equal(fitVa(300, 1), 750);
  assert.equal(fitVa(720, 0.9), 1500);
  assert.equal(fitVa(721, 1), null);
  assert.equal(fitVa(10000), null);
  for (let w = 1; w <= 720; w++) assert.ok(fitVa(w) * 0.6 * 0.8 >= w - 1e-6);
  assert.equal(VAS.length, 5);
});

test("机：低すぎる天板に昇降デスクを、15cmを超える差に足置きをすすめない", () => {
  const p = (height, deskHeight = "") => deskShop(deskPlan({ height, sitting: "", lowerLeg: "", shoe: "", purpose: "long", deskHeight }));
  const plan = (height, deskHeight = "") => deskPlan({ height, sitting: "", lowerLeg: "", shoe: "", purpose: "long", deskHeight });
  for (let h = 100; h <= 230; h++) {
    const r = plan(h);
    assert.equal(r.valid, true);
    assert.equal(p(h).standing, r.deskMax >= 60, String(h));
    for (const d of [40, 60, 70, 80, 100, 130]) {
      const x = plan(h, d);
      if (x.valid && deskShop(x).footrest) assert.ok(x.desk.footrest >= 0.5 && x.desk.footrest <= 15);
    }
  }
});

test("LED：元が取れるのが寿命より先なら、すすめない", () => {
  const base = { oldW: 60, ledW: 8, count: 1, hoursPerDay: 5, price: 500, tariff: 31, ledLife: 40000, oldLife: 1000 };
  assert.equal(worthLed(ledSaving(base)), true);
  assert.equal(worthLed(ledSaving({ ...base, price: 1000000 })), false);
  assert.equal(worthLed(ledSaving({ ...base, price: "" })), true);
  assert.equal(worthLed(ledSaving({ ...base, ledW: 70 })), false);
});

test("モニター：売り場に無い大きさと比率の組み合わせは出さない", () => {
  assert.deepEqual(soldMonitor(27, 16, 9), { word: "", inch: 27 });
  assert.deepEqual(soldMonitor(34, 3440, 1440), { word: "ウルトラワイド ", inch: 34 });
  assert.deepEqual(soldMonitor(49, 32, 9), { word: "スーパーウルトラワイド ", inch: 49 });
  for (const [d, a, b] of [[24, 21, 9], [34, 16, 9], [27, 4, 3], [34, 32, 9], [27, 9, 16], [100, 16, 9]]) assert.equal(soldMonitor(d, a, b), null, `${d} ${a}:${b}`);
});

test("写真の移し先：いまの量＋1年分が収まる大きさだけ", () => {
  const l = (u, m) => moveTo(u, m).map((x) => x.label);
  assert.deepEqual(l(100, 5000), ["外付け SSD 1TB", "外付けHDD 2TB"]);
  assert.deepEqual(l(1500, 0), ["外付け SSD 2TB", "外付けHDD 2TB"]);
  assert.deepEqual(l(5000, 0), ["外付けHDD 6TB"]);
  assert.deepEqual(l(20000, 0), []);
});

test("安全の文：灯油・暖房・ボンベ・夜の電池", () => {
  const t = src("toyu-nissuu/body.html");
  assert.match(t, /昨シーズンから持ち越した灯油は使わないでください/);
  assert.match(t, /寝るときや出かけるときは必ず消火/);
  assert.match(src("toyu-nissuu/meta.json"), /灯油用（推奨マーク付き）のポリタンクと給油ポンプ：/);
  assert.match(src("danbou-hikaku/body.html"), /寝るときや出かけるときは、必ず消してください/);
  for (const s of ["cassette-stove-jikan", "cassette-bombe-nanbon", "bousai-bichiku"]) assert.match(src(`${s}/meta.json`), /指定の(ボンベ|もの)/);
  assert.match(src("teiden-sonae/ui.js"), /夜は電池だけで動くので、一晩分の容量は別に必要です/);
});
