import test from "node:test";
import assert from "node:assert/strict";
import { estimateTedori, standardMonthly, PREF } from "../src/tools/tedori-nenshu/calc.js";

// 根拠：協会けんぽ 令和8年度保険料額表（https://www.kyoukaikenpo.or.jp/assets/R8_13tokyo.pdf）、料率ページ（.../g7/cat330/sb3130/r08/260216/）、
// 日本年金機構 厚生年金保険料額表（.../ryogakuhyo/20200825.files/R08ryougaku.pdf）、厚労省 令和8年度雇用保険料率。手計算は検証担当が独立に作成。

test("標準報酬月額：協会けんぽ 令和8年度表の全区切り（50等級）", () => {
  const std = [58000,68000,78000,88000,98000,104000,110000,118000,126000,134000,142000,150000,160000,170000,180000,190000,200000,220000,240000,260000,280000,300000,320000,340000,360000,380000,410000,440000,470000,500000,530000,560000,590000,620000,650000,680000,710000,750000,790000,830000,880000,930000,980000,1030000,1090000,1150000,1210000,1270000,1330000,1390000];
  const upper = [63000,73000,83000,93000,101000,107000,114000,122000,130000,138000,146000,155000,165000,175000,185000,195000,210000,230000,250000,270000,290000,310000,330000,350000,370000,395000,425000,455000,485000,515000,545000,575000,605000,635000,665000,695000,730000,770000,810000,855000,905000,955000,1005000,1055000,1115000,1175000,1235000,1295000,1355000];
  assert.equal(std.length, 50);
  assert.equal(upper.length, 49);
  assert.equal(standardMonthly(0), 58000);
  upper.forEach((u, i) => {
    assert.equal(standardMonthly(u - 1), std[i], `${u - 1}`);
    assert.equal(standardMonthly(u), std[i + 1], `${u}`);
  });
  assert.equal(standardMonthly(99999999), 1390000);
});

test("都道府県別の健康保険料率：令和8年度（協会けんぽ公表値、47件）", () => {
  const off = {北海道:10.28,青森県:9.85,岩手県:9.51,宮城県:10.10,秋田県:10.01,山形県:9.75,福島県:9.50,茨城県:9.52,栃木県:9.82,群馬県:9.68,埼玉県:9.67,千葉県:9.73,東京都:9.85,神奈川県:9.92,新潟県:9.21,富山県:9.59,石川県:9.70,福井県:9.71,山梨県:9.55,長野県:9.63,岐阜県:9.80,静岡県:9.61,愛知県:9.93,三重県:9.77,滋賀県:9.88,京都府:9.89,大阪府:10.13,兵庫県:10.12,奈良県:9.91,和歌山県:10.06,鳥取県:9.86,島根県:9.94,岡山県:10.05,広島県:9.78,山口県:10.15,徳島県:10.24,香川県:10.02,愛媛県:9.98,高知県:10.05,福岡県:10.11,佐賀県:10.55,長崎県:10.06,熊本県:10.08,大分県:10.08,宮崎県:9.77,鹿児島県:10.13,沖縄県:9.44};
  assert.equal(Object.keys(PREF).length, 47);
  for (const [k, v] of Object.entries(off)) assert.equal(PREF[k], v, k);
});

test("年収300万円・東京・30歳・賞与なし：手計算 手取り 2,399,924円", () => {
  // 月25万→標準報酬26万。健保 260000×10.08%÷2=13,104×12=157,248、厚年 260000×18.3%÷2=23,790×12=285,480、雇用 15,000。社保457,728
  // 給与所得202万→課税522,000→5%=26,100×1.021=26,648。住民税 課税1,132,000→113,200−2,500+5,000=115,700
  const r = estimateTedori({ revenue: 3000000 });
  assert.deepEqual([r.std, r.health, r.pension, r.employment, r.social, r.incomeTax, r.residentTax, r.takeHome],
    [260000, 157248, 285480, 15000, 457728, 26648, 115700, 2399924]);
});

test("年収500万円・東京・30歳・賞与なし：手計算 手取り 3,942,067円（本文の例）", () => {
  // 標準報酬41万。健保 20,664×12=247,968、厚年 37,515×12=450,180、雇用25,000、社保723,148
  // 課税所得 3,560,000−723,148−1,040,000=1,796,852→1,796,000→89,800×1.021=91,685。住民税 2,406,000→240,600−2,500+5,000=243,100
  const r = estimateTedori({ revenue: 5000000 });
  assert.deepEqual([r.std, r.health, r.pension, r.social, r.incomeTax, r.residentTax, r.takeHome],
    [410000, 247968, 450180, 723148, 91685, 243100, 3942067]);
  assert.equal(r.monthly, 328505);
});

test("年収800万円・東京・30歳：厚年は標準報酬65万円で頭打ち、手取り 5,947,601円", () => {
  // 月66.7万→標準報酬68万。健保 34,272×12=411,264、厚年は65万×18.3%÷2=59,475×12=713,700、雇用40,000、社保1,164,964
  // 給与所得610万→基礎控除67万→課税4,265,000→20%−427,500=425,500×1.021=434,435。住民税 4,505,000→450,500−2,500+5,000=453,000
  const r = estimateTedori({ revenue: 8000000 });
  assert.equal(r.std, 680000);
  assert.equal(r.pensionStd, 650000);
  assert.deepEqual([r.health, r.pension, r.social, r.incomeTax, r.residentTax, r.takeHome],
    [411264, 713700, 1164964, 434435, 453000, 5947601]);
});

test("賞与あり・45歳・大阪：年収600万（賞与200万・2回）→ 手取り 4,606,761円", () => {
  // 月給400万÷12=333,333→標準報酬34万。率 10.13+0.23+1.62=11.98%。健保 20,366×12=244,392＋賞与 59,900×2=119,800＝364,192
  // 厚年 31,110×12=373,320＋賞与 91,500×2=183,000＝556,320。雇用30,000。社保950,512。所得税142,327、住民税300,400
  const r = estimateTedori({ revenue: 6000000, bonus: 2000000, bonusCount: 2, age: 45, pref: "大阪府" });
  assert.equal(r.healthRate.toFixed(2), "11.98");
  assert.deepEqual([r.health, r.pension, r.employment, r.social, r.incomeTax, r.residentTax, r.takeHome],
    [364192, 556320, 30000, 950512, 142327, 300400, 4606761]);
});

test("賞与の厚生年金上限：1回300万円は150万円で頭打ち（健保は年573万円まで）", () => {
  // 年収1,000万・賞与300万×1回。月給700万÷12=583,333→標準報酬59万。厚年賞与 1,500,000×18.3%÷2=137,250
  const r = estimateTedori({ revenue: 10000000, bonus: 3000000, bonusCount: 1 });
  assert.equal(r.pension, 590000 * 0.183 / 2 * 12 + 137250); // 月 53,985 ×12 + 137,250
  assert.equal(r.pension, 53985 * 12 + 137250);
  assert.equal(r.health, 29736 * 12 + 151200); // 月 590000×10.08%÷2=29,736、賞与 3,000,000×10.08%÷2=151,200
});

test("介護保険料：39歳なし・40歳あり・64歳あり・65歳なし", () => {
  const rate = (age) => estimateTedori({ revenue: 5000000, age }).healthRate.toFixed(2);
  assert.equal(rate(39), "10.08");
  assert.equal(rate(40), "11.70");
  assert.equal(rate(64), "11.70");
  assert.equal(rate(65), "10.08");
});

test("0円・空欄・不正値", () => {
  const z = estimateTedori({ revenue: 0 });
  assert.equal(z.valid, true);
  assert.equal(z.takeHome, 0);
  assert.equal(estimateTedori({}).valid, false);
  assert.equal(estimateTedori({ revenue: -1 }).valid, false);
  assert.equal(estimateTedori({ revenue: 5000000, age: 70 }).valid, false);
  assert.equal(estimateTedori({ revenue: 5000000, bonus: 6000000 }).valid, false);
  assert.equal(estimateTedori({ revenue: 5000000, pref: "月" }).valid, false);
});

test("極端な高年収（1億円）：社保は上限で頭打ち、手取りは正で収入未満", () => {
  const r = estimateTedori({ revenue: 100000000 });
  assert.equal(r.std, 1390000);
  assert.equal(r.pension, 59475 * 12);
  assert.ok(r.takeHome > 0 && r.takeHome < r.revenue);
});

test("修正後：年収が低く標準報酬が8.8万円未満のとき、厚生年金は8.8万円等級（日本年金機構の表）", () => {
  // 年収90万円：月7.5万→健保78,000。厚年の表では「93,000円未満」は88,000円→ 88,000×18.3%÷2=8,052.0×12=96,624
  const r = estimateTedori({ revenue: 900000 });
  assert.equal(r.pension, 96624);
});

test("健康保険の賞与は年573万円で止める：賞与810万円", () => {
  const f = (bonus, bonusCount) => {
    const r = estimateTedori({ revenue: 12000000 + bonus, bonus, bonusCount });
    const z = estimateTedori({ revenue: 12000000 });
    return r.health - z.health;
  };
  assert.equal(f(8100000, 1), 288792); // 573万×10.08%÷2
  assert.equal(f(8100000, 2), 204120 + 84672); // 405万＋残り168万
  assert.equal(f(8100000, 3), 136080 * 2 + 16632); // 270万×2＋残り33万
  assert.equal(f(5730000, 1), 288792);
  assert.equal(f(5700000, 2), 143640 * 2); // 上限に届かない
});
