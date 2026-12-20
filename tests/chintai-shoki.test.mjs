import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { moveInDays, chintaiShoki, nextMonthFirst } from "../src/tools/chintai-shoki/calc.js";

// 根拠：昭和45年建設省告示第1552号 第四（貸借の媒介）。合計で借賃1月分×1.1以内、居住用は承諾がなければ一方から借賃×0.55以内。
const item = (r, k) => r.items.find((x) => x.key === k).amount;

test("入居日の日数（入居日を含む）", () => {
  assert.deepEqual(moveInDays("2027-02-15"), { days: 14, dim: 28, y: 2027, m: 2, d: 15 });
  assert.equal(moveInDays("2028-02-29").days, 1); // うるう年
  assert.equal(moveInDays("2028-02-29").dim, 29);
  assert.equal(moveInDays("2027-02-30"), null);
  assert.equal(moveInDays("abc"), null);
});

test("本文の例：合計 409,000円・約5.1か月分", () => {
  const r = chintaiShoki({ rent: 80000, mgmt: 5000, depositMonths: 1, keyMonths: 1, broker: "half", moveIn: "2027-02-15", advance: true, guaranteePct: 50, insurance: 15000, keyFee: 20000 });
  assert.equal(item(r, "deposit"), 80000);
  assert.equal(item(r, "keyMoney"), 80000);
  assert.equal(item(r, "broker"), 44000);
  assert.equal(item(r, "prorata"), 42500);
  assert.equal(item(r, "advance"), 85000);
  assert.equal(item(r, "guarantee"), 42500);
  assert.equal(r.total, 409000);
  assert.ok(Math.abs(r.months - 5.1125) < 1e-9);
  assert.equal(r.refundable, 80000);
});

test("仲介手数料：0.5か月＋税／1か月＋税／なし", () => {
  assert.equal(chintaiShoki({ rent: 80000, broker: "half" }).items[2].amount, 44000);
  assert.equal(chintaiShoki({ rent: 80000, broker: "full" }).items[2].amount, 88000);
  assert.equal(chintaiShoki({ rent: 80000, broker: "none" }).items[2].amount, 0);
  const r = chintaiShoki({ rent: 65500, broker: "half" }); // 32,750＋3,275
  assert.equal(r.items[2].amount, 36025);
  assert.equal(r.brokerLimitFull, 72050);
});

test("仲介手数料の端数：円未満切り捨て（上限を超えない側）", () => {
  const r = chintaiShoki({ rent: 33333, broker: "half" }); // 16,666＋1,666
  assert.equal(r.items[2].amount, 18332);
  assert.ok(r.items[2].amount <= 33333 * 0.55); // 告示の上限 18,333.15 以下
  assert.equal(chintaiShoki({ rent: 33333, broker: "full" }).items[2].amount, 33333 + 3333); // 36,666 ≦ 36,666.3
});

test("日割り家賃：月初・月末・うるう年・端数切り捨て", () => {
  const f = (d) => item(chintaiShoki({ rent: 80000, mgmt: 5000, moveIn: d }), "prorata");
  assert.equal(f("2027-02-01"), 85000); // 28/28
  assert.equal(f("2027-02-28"), 3035); // 85,000×1/28 = 3,035.71
  assert.equal(f("2028-02-29"), 2931); // 85,000×1/29 = 2,931.03
  assert.equal(f("2027-01-31"), 2741); // 85,000×1/31 = 2,741.93
  assert.equal(f("2027-04-16"), 42500); // 15/30
  assert.equal(f(""), 0);
});

test("空欄・0：家賃だけ（敷金・礼金なし、仲介 0.5か月＋税）", () => {
  const r = chintaiShoki({ rent: 100000 });
  assert.equal(r.total, 55000);
  assert.equal(chintaiShoki({ rent: 100000, broker: "none" }).total, 0);
});

test("小数のか月数・保証会社の割合", () => {
  const r = chintaiShoki({ rent: 80000, mgmt: 5000, depositMonths: 1.5, keyMonths: 0.5, broker: "none", guaranteePct: 30 });
  assert.equal(item(r, "deposit"), 120000);
  assert.equal(item(r, "keyMoney"), 40000);
  assert.equal(item(r, "guarantee"), 25500);
});

test("極端な値：家賃1,000万円", () => {
  const r = chintaiShoki({ rent: 10000000, depositMonths: 2, keyMonths: 2, broker: "full" });
  assert.equal(r.total, 20000000 + 20000000 + 11000000);
});

test("入力エラー", () => {
  assert.equal(chintaiShoki({ rent: "" }).valid, false);
  assert.equal(chintaiShoki({ rent: 0 }).valid, false);
  assert.equal(chintaiShoki({ rent: -1 }).valid, false);
  assert.equal(chintaiShoki({ rent: 80000, moveIn: "2027-02-30" }).valid, false);
  assert.equal(chintaiShoki({ rent: 80000, mgmt: -5 }).valid, false);
});

test("早見表（静的HTML）と冒頭の答えが計算と一致", () => {
  const read = (f) => fs.readFileSync(new URL("../src/tools/chintai-shoki/" + f, import.meta.url), "utf8");
  const run = (rent, m, broker) => chintaiShoki({ rent, depositMonths: m, keyMonths: m, broker, advance: true, guaranteePct: 50, insurance: 15000, keyFee: 20000 });
  const yen = (n) => n.toLocaleString("en-US") + "円";
  const body = read("body.html");
  const rows = [...body.matchAll(/<tr data-rent="(\d+)"><td[^>]*>(\d+)万円<\/td>(.*?)<\/tr>/g)];
  assert.deepEqual(rows.map((r) => Number(r[1])), [50000, 60000, 70000, 80000, 100000]);
  for (const [, rent, man, cells] of rows) {
    assert.equal(Number(man) * 10000, Number(rent));
    const got = [...cells.matchAll(/<strong>([\d,]+円)<\/strong><br>約([\d.]+)か月分<br><span class="small">仲介1か月なら<br>([\d,]+円)/g)];
    assert.equal(got.length, 2);
    got.forEach((g, i) => {
      const r = run(Number(rent), 1 - i, "half");
      assert.equal(g[1], yen(r.total));
      assert.ok(Math.abs(Number(g[2]) - r.months) <= 0.05 + 1e-9);
      assert.equal(g[3], yen(run(Number(rent), 1 - i, "full").total));
    });
  }
  const meta = JSON.parse(read("meta.json"));
  for (const s of [meta.lead, meta.description]) for (const m of [1, 0]) assert.ok(s.includes(yen(run(70000, m, "half").total)));
  assert.equal(run(70000, 1, "full").total - run(70000, 1, "half").total, 38500);
  assert.ok(meta.lead.includes("38,500円") && body.includes("38,500円"));
  // FAQ「敷金・礼金なしの物件の初期費用は？」の額
  const faq = meta.faq.find((f) => f.q.includes("敷金・礼金なし")).a;
  for (const [man, rent] of [["5万円", 50000], ["7万円", 70000], ["10万円", 100000]]) assert.ok(faq.includes(man + "で" + yen(run(rent, 0, "half").total)));
  assert.ok(faq.includes("家賃7万円で" + yen(run(70000, 0, "full").total)));
  // 本文と FAQ の「約4.4〜4.8か月分」「約2.4〜2.8か月分」
  assert.deepEqual([run(100000, 1).months, run(50000, 1).months, run(100000, 0).months, run(50000, 0).months], [4.4, 4.75, 2.4, 2.75]);
});

test("入居日の初めの値は、開いた日の次の月の1日（年末・月末も）", () => {
  const f = (y, m, d) => nextMonthFirst(new Date(y, m - 1, d));
  assert.deepEqual([f(2026, 12, 21), f(2027, 1, 31), f(2027, 2, 15), f(2027, 11, 30), f(2027, 12, 31)], ["2027-01-01", "2027-02-01", "2027-03-01", "2027-12-01", "2028-01-01"]);
  assert.equal(moveInDays(f(2027, 1, 31)).days, 28);
});

test("画面の初めの合計（来月1日に入居・前家賃なし）と、本文の2つの計算例が合う", () => {
  const html = fs.readFileSync(new URL("../src/tools/chintai-shoki/body.html", import.meta.url), "utf8");
  assert.match(html, /<input type="checkbox" id="adv"> /); // 初めはチェックなし
  assert.ok(html.includes("月の途中から入居するときは、翌月分も請求されることが多い"));
  const v = (id) => Number(html.match(new RegExp(`id="${id}"[^>]* value="([\\d.]+)"`))[1]);
  const base = { rent: v("rent"), mgmt: v("mgmt"), depositMonths: v("dep"), keyMonths: v("key"), broker: "half", guaranteePct: v("gp"), insurance: v("ins"), keyFee: v("keyfee") };
  for (const moveIn of ["2027-01-01", "2027-02-01", "2028-02-01"]) assert.equal(chintaiShoki({ ...base, moveIn, advance: false }).total, 366500);
  assert.equal(Math.round(chintaiShoki({ ...base, moveIn: "2027-02-01", advance: false }).months * 10) / 10, 4.6);
  assert.equal(chintaiShoki({ ...base, moveIn: "2027-02-15", advance: true }).total, 409000);
  assert.ok(html.includes("366,500円（家賃の約4.6か月分）") && html.includes("409,000円（家賃の約5.1か月分）"));
});
