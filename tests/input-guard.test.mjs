// 極端な入力と入れまちがい（2026-12-24 の20ページの点検）
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { yenSlip } from "../public/assets/common.js";
import { capacityW, judge } from "../src/tools/power-strip/calc.js";
import { dryOdd, tooYoung } from "../src/tools/cat-calorie/calc.js";
import { limitFromIncome, socialLooksMonthly } from "../src/tools/furusato-jougen/calc.js";
import { runtimeMinutes } from "../src/tools/ups-runtime/calc.js";
import { shitsugyouTeate, wageUnitOdd } from "../src/tools/shitsugyou-teate/calc.js";
import { calcItem } from "../src/tools/rolling-stock/calc.js";

const root = new URL("../src/tools/", import.meta.url);
const src = (p) => readFileSync(new URL(p, root), "utf8").replace(/\r\n/g, "\n");
const meta = (s) => JSON.parse(src(`${s}/meta.json`));

test("円の欄に万円の数字：小さすぎる数だけ止める", () => {
  assert.equal(yenSlip("家賃（月額）", 8, 10000), "「家賃」は円で入れてください（8万円なら 80,000）。本当に8円なら、額が小さすぎて、このツールの対象外です。");
  assert.equal(yenSlip("給与の年収（源泉徴収票の「支払金額」）", 500, 10000), "「給与の年収」は円で入れてください（500万円なら 5,000,000）。本当に500円なら、額が小さすぎて、このツールの対象外です。");
  assert.equal(yenSlip("家賃", 7.35, 10000), "「家賃」は円で入れてください（7.35万円なら 73,500）。本当に7.35円なら、額が小さすぎて、このツールの対象外です。");
  assert.equal(yenSlip("住民税の所得割額（調整控除のあと）", 800, 1000, true), "「住民税の所得割額」は円で入れていますか（800万円なら 8,000,000）。本当に800円なら、このままで大丈夫です。");
  for (const v of [0, -5, NaN, 10000, 80000]) assert.equal(yenSlip("家賃", v, 10000), "", String(v));
});

// ui.js の live(form, update, { … }) を読み出す
const guards = readdirSync(root)
  .filter((s) => existsSync(new URL(`${s}/ui.js`, root)))
  .map((s) => [s, src(`${s}/ui.js`).match(/^live\(form, update, (\{.*\}(?:, \{.*\})?)\);$/m)?.[1]])
  .filter(([, g]) => g)
  .map(([s, g]) => [s, new Function("radio", `return [${g}]`)(() => "annual")]);

test("万円の確認：入れたページの数", () => assert.equal(guards.length, 49));

// 答えを消してよいのは、その欄だけで主な収入・家賃・借入・値段になる物だけ
const MAIN = /年収|支払金額|月給|給料|手取りの額|家賃|借入|ローン残高|物件価格|車両の支払額|退職金|収入金額|課税売上|標準報酬|収入|^価格|^金額/;
test("止める欄は主な額だけ。足し引きの小さな欄は聞くだけ", () => {
  for (const [slug, [stop]] of guards)
    for (const key of Object.keys(stop)) {
      if (slug === "jikyu-nenshu") continue; // 時給・月給・年収の欄（見出しは ui.js が書く）
      const label = src(`${slug}/body.html`).match(new RegExp(`<label[^>]*for="${key}"[^>]*>(.*?)</label>`))[1];
      assert.match(label, MAIN, `${slug} ${key} ${label}`);
    }
  const askOf = (s) => Object.keys(guards.find(([x]) => x === s)[1][1] ?? {});
  for (const [s, ks] of [["furusato-jougen", ["social", "medical", "shotokuwari"]], ["aoiro-koujo", ["income", "other"]], ["nenkin-zei", ["other"]], ["shotokuzei", ["social", "other"]], ["fukugyou-shinkoku", ["revenue", "sub", "total", "ded"]], ["kojin-jigyouzei", ["income", "special"]], ["iryouhi-koujo", ["paid", "income", "ded"]], ["haigusha-koujo", ["sp", "taxable"]], ["nisa-waku", ["thisT", "thisG", "prevG"]]])
    assert.deepEqual(askOf(s), ks, s);
});

for (const [slug, [stop, ask]] of guards) {
  const g = { ...stop, ...ask };
  test(`${slug}：万円の確認の欄が本当にあり、初めの値は止めない`, () => {
    const body = src(`${slug}/body.html`);
    for (const [key, m] of Object.entries(g)) {
      const min = typeof m === "function" ? m() : m;
      assert.ok(min > 0, key);
      if (key.startsWith(".")) {
        const ui = src(`${slug}/ui.js`);
        assert.ok(ui.includes(`class="${key.slice(1)}"`) || ui.includes(`toggle("${key.slice(1)}"`), key);
        continue;
      }
      const input = body.match(new RegExp(`<input[^>]*\\bid="${key}"[^>]*>`))?.[0];
      assert.ok(input, `${key} の欄がない`);
      assert.match(body, new RegExp(`<label[^>]*for="${key}"`));
      const v = Number(input.match(/value="([^"]*)"/)?.[1] ?? 0);
      if (typeof m !== "function") assert.equal(yenSlip(key, v, min), "", `${key}=${v}`);
    }
    assert.match(body, /id="r-detail"/); // 理由を出す場所
  });
}

test("power-strip：合計Wに3000でも、15Aなら1500Wで判定する", () => {
  assert.equal(capacityW({ amps: 15, labelW: 3000 }), 1500);
  assert.equal(capacityW({ amps: 7, labelW: 1500 }), 700);
  assert.equal(capacityW({ labelW: 1200 }), 1200);
  assert.equal(judge(2200, capacityW({ amps: 15, labelW: 3000 })).level, "over");
  const ui = src("power-strip/ui.js");
  assert.equal(ui.match(/別の場所の壁のコンセント（できれば別の回路）/g).length, 2);
  assert.match(ui, /上限は2口の合計で、ふつう1500W/);
  assert.doesNotMatch(ui, /別のコンセント/);
});

test("watt-ampere：クランプメーターをすすめない", () => assert.doesNotMatch(src("watt-ampere/meta.json"), /クランプ/));

test("ups-runtime：注意の文の数字（計算は約14分）と、正弦波", () => {
  const r = runtimeMinutes({ batteryWh: 204, loadW: 600, usable: 0.8, efficiency: 0.85, health: 1, ratedW: NaN });
  assert.equal(Math.round(r.minutes), 14);
  const ui = src("ups-runtime/ui.js");
  assert.match(ui, /（計算上）/);
  assert.match(ui, /時間表より長く出ることがあります/);
  assert.equal(ui.match(/ 正弦波[`"]/g).length, 2);
  assert.match(src("ups-runtime/body.html"), /5\.5分[\s\S]*矩形波[\s\S]*正弦波出力/);
  assert.match(meta("ups-runtime").amazonNear.text, /正弦波/);
});

test("solar-charge-time：端子と電圧を先に確かめる", () => {
  const ui = src("solar-charge-time/ui.js");
  assert.match(ui, /端子と入力電圧（V）に合うか/);
  assert.match(ui, /sp\.limited \|\| num\("count"\) >= 2\)/);
  assert.match(meta("solar-charge-time").amazonNear.text, /入力電圧/);
});

test("rolling-stock：期限切れと今日までを分け、「先に食べる」とは書かない", () => {
  assert.equal(calcItem({ stock: 1, date: "2024-12-01" }, "2026-12-24").days < 0, true);
  assert.equal(calcItem({ stock: 1, date: "2026-12-24" }, "2026-12-24").days, 0);
  const ui = src("rolling-stock/ui.js");
  assert.match(ui, /x\.days < 0 \?[^\n]*「消費期限」が過ぎた物は食べないで[^\n]*今日が期限です/);
  assert.doesNotMatch(ui, /先に食べるか/);
});

test("curtain-size：高さ31m超の防炎", () => {
  for (const f of ["ui.js", "body.html"]) assert.match(src(`curtain-size/${f}`), /高さ31m超（およそ11階建て以上）のマンションは、何階の部屋でも「防炎」/);
  for (const f of ["ui.js", "meta.json"]) assert.match(src(`curtain-size/${f}`), /防炎の表示を確認/);
});

test("cat-calorie：0.8kg未満の子猫とフード欄の単位", () => {
  assert.deepEqual([0.3, 0.79, 0.8, 2].map((k) => tooYoung("kitten", k)), [true, true, false, false]);
  assert.equal(tooYoung("neutered", 0.5), false);
  assert.deepEqual([3800, 601, 600, 380, 200, 199, 0].map(dryOdd), [true, true, false, false, false, true, false]);
  assert.match(src("cat-calorie/ui.js"), /妊娠中・授乳中、病気や療法食の猫には、この値は使えません/);
});

test("paint-amount：塗る場所を先に確かめ、屋内の壁用で探させない", () => {
  assert.match(src("paint-amount/ui.js"), /塗る場所に使える塗料かを缶で確かめて/);
  assert.doesNotMatch(src("paint-amount/ui.js"), /屋内 壁/);
  assert.doesNotMatch(meta("paint-amount").amazonNear.links[0].q, /屋内/);
});

test("furusato-jougen：社会保険料に月の額を入れたら聞く。高年収と1年分の額には聞かない", () => {
  assert.equal(socialLooksMonthly(5000000, 62500), true);
  assert.equal(socialLooksMonthly(5000000, 750000), false);
  assert.equal(socialLooksMonthly(5000000, 400000), false); // 8%ちょうど
  assert.equal(socialLooksMonthly(5000000, 0), false);
  assert.equal(socialLooksMonthly(5000000, NaN), false);
  assert.equal(socialLooksMonthly(15000000, 1000000), true);
  assert.equal(socialLooksMonthly(15000001, 1000000), false);
  assert.ok(limitFromIncome({ revenue: 5000000, social: 62500 }).limit - limitFromIncome({ revenue: 5000000, social: 750000 }).limit > 20000);
  assert.match(src("furusato-jougen/body.html"), /通知書の額は、前の年の収入の分です/);
});

test("shitsugyou-teate：加入が足りないときは金額より前に終わる", () => {
  const p = { wage6: 1800000, age: 35, reason: "jiko", jikoCount: 0, leaveDate: "2026-12-24" };
  assert.equal(shitsugyouTeate({ ...p, months: 1 }).eligible, false);
  assert.equal(shitsugyouTeate({ ...p, months: 11 }).eligible, false);
  assert.equal(shitsugyouTeate({ ...p, months: 12 }).eligible, true);
  assert.equal(shitsugyouTeate({ ...p, months: 5, reason: "kaisha" }).needMonths, 6);
  assert.equal(shitsugyouTeate({ ...p, wage6: 30 * 6, months: 24 }).clamp, "wageMin");
  assert.equal(shitsugyouTeate({ ...p, wage6: 3600000 * 6, months: 24 }).clamp, "wageMax");
  const ui = src("shitsugyou-teate/ui.js");
  const stop = ui.indexOf("if (!r.eligible)");
  assert.ok(stop > 0 && stop < ui.indexOf("r.benefitDaily"));
  assert.doesNotMatch(ui.slice(stop, ui.indexOf("return;", stop)), /yen\(/);
  assert.match(ui, /WHO \+\n {4}`<dl>/); // 条件は表の上
});

test("chintai-shoki・tedori-nenshu・kuruma-kounyu-hikaku・mah-wh の文", () => {
  assert.match(src("chintai-shoki/ui.js"), /引越し代・家具家電は入っていません/);
  assert.match(src("tedori-nenshu/ui.js"), /r\.revenue < 1500000/);
  assert.match(src("kuruma-kounyu-hikaku/ui.js"), /月額を入れてください/);
  assert.match(src("mah-wh/ui.js"), /toWh && v < 500/);
});

test("shitsugyou-teate：受け取れる人に「足りない」と出さない（辞めた理由ごとの加入月数。ハローワーク 2026-12-24）", () => {
  const f = (o) => shitsugyouTeate({ wage6: 1800000, age: 35, months: 6, leaveDate: "2026-12-24", ...o });
  // [離職理由, 就職困難者の辞めた理由, 要る月数, 給付制限]
  for (const [reason, konnanWhy, need, limit] of [
    ["jiko", undefined, 12, 1], ["teinen", undefined, 12, 0], ["seito", undefined, 6, 0], ["kaisha", undefined, 6, 0], ["koushin", undefined, 6, 0],
    ["konnan", "jiko", 12, 1], ["konnan", "teinen", 12, 0], ["konnan", "rokkagetsu", 6, 0],
    ["juseki", undefined, 12, 3], ["konnan", "juseki", 12, 3],
  ]) {
    const n = `${reason} ${konnanWhy}`;
    assert.equal(f({ reason, konnanWhy, months: need }).eligible, true, n);
    assert.equal(f({ reason, konnanWhy, months: need - 1 }).eligible, false, n);
    assert.equal(f({ reason, konnanWhy }).needMonths, need, n);
    assert.equal(f({ reason, konnanWhy }).limitMonths, limit, n);
  }
  assert.equal(f({ reason: "konnan", konnanWhy: "jiko", jikoCount: 2 }).limitMonths, 3);
  assert.equal(f({ reason: "konnan", konnanWhy: "rokkagetsu" }).days, 150);
  assert.equal(f({ reason: "seito", months: 120 }).days, 120); // 日数は一般の表
  assert.equal(f({ reason: "jiko", konnanWhy: "rokkagetsu" }).needMonths, 12); // 就職困難者のときだけ使う
  const ui = src("shitsugyou-teate/ui.js"), body = src("shitsugyou-teate/body.html");
  assert.match(ui, /needMonths === 12 && total >= 6/);
  for (const v of ["seito", "rokkagetsu", "juseki"]) assert.match(body, new RegExp(`value="${v}"`));
  assert.match(body, /11日以上（または80時間以上）/);
});

test("shitsugyou-teate：上限・下限に当たる正しい月給には、単位を聞かない", () => {
  for (const [m, odd] of [[30, true], [74999, true], [75000, false], [95000, false], [500000, false], [999999, false], [1000000, true], [5000000, true]]) assert.equal(wageUnitOdd(m * 6), odd, String(m));
});

test("点検の「あとで」の文が入っている", () => {
  for (const [f, re] of [
    ["watt-ampere/ui.js", /volts === 100 && r\.amps > 15/], ["portable-power-jumyou-cost/ui.js", /リコール情報/], ["sentakuki-youryou/ui.js", /防水パン/],
    ["nas-raid/ui.js", /誤って消した・ウイルス・火災/], ["poe-kyuuden/ui.js", /版の違いに注意/], ["protein/ui.js", /付加量/], ["furusato-jougen/body.html", /70歳以上の親/],
    ["tedori-nenshu/ui.js", /国民健康保険・国民年金を自分で払う人には使えません/], ["loan-hensai/ui.js", /実質年率/], ["kuruma-kounyu-hikaku/ui.js", /維持費は入れていません/],
    ["mah-wh/ui.js", /機内では、モバイルバッテリーへの充電/],
  ]) assert.match(src(f), re, f);
});
