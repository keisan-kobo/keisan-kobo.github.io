import test from "node:test";
import assert from "node:assert/strict";
import { APPLIANCES, DEFAULT_TARIFF, DEFAULT_MONTH_DAYS, DEFAULT_YEAR_DAYS, applianceCost, energyCost, roundTo } from "../src/tools/denkidai/calc.js";

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
// ui.js と同じ表示（common.js の fmt）
const fmt = (n, d = 0) => n.toLocaleString("ja-JP", { maximumFractionDigits: d, minimumFractionDigits: 0 });
const yenFmt = (n, d = 0) => fmt(roundTo(n, d), d);
const app = (key) => APPLIANCES.find((a) => a.key === key);

test("既定値：31円/kWh（全国家庭電気製品公正取引協議会 目安単価）・30日・365日", () => {
  assert.equal(DEFAULT_TARIFF, 31);
  assert.equal(DEFAULT_MONTH_DAYS, 30);
  assert.equal(DEFAULT_YEAR_DAYS, 365);
});

test("手計算1（ページ初期値・本文の例）：500W×4h×30日、31円 → 0.5kWh/h・2kWh/日・60kWh/月・730kWh/年、31円/62円/1,860円/22,630円", () => {
  const r = applianceCost({ watts: 500, hoursPerDay: 4, tariff: 31, monthDays: 30, yearDays: 365 });
  assert.equal(r.valid, true);
  close(r.kwhHour, 0.5);
  close(r.kwhDay, 2);
  close(r.kwhMonth, 60);
  close(r.kwhYear, 730);
  close(r.hour, 15.5);
  close(r.day, 62);
  close(r.month, 1860);
  close(r.year, 22630);
  assert.equal(r.zero, false);
  assert.equal(fmt(Math.round(r.month)), "1,860");
});

test("手計算2：1000W を 1時間 = 1kWh = 31円。24時間なら 744円/日", () => {
  const r = applianceCost({ watts: 1000, hoursPerDay: 1, tariff: 31 });
  close(r.kwhHour, 1);
  close(r.hour, 31);
  close(r.day, 31);
  const full = applianceCost({ watts: 1000, hoursPerDay: 24, tariff: 31 });
  close(full.day, 744);
  close(full.kwhDay, 24);
});

test("手計算3：電気毛布 54W×8h×30日 = 0.432kWh/日・12.96kWh/月 → 1.674円/h・13.392円/日・401.76円/月", () => {
  const r = applianceCost({ watts: 54, hoursPerDay: 8, tariff: 31, monthDays: 30 });
  close(r.kwhHour, 0.054);
  close(r.kwhDay, 0.432);
  close(r.kwhMonth, 12.96);
  close(r.hour, 1.674);
  close(r.day, 13.392);
  close(r.month, 401.76);
  assert.equal(yenFmt(r.hour, 2), "1.67");
  assert.equal(yenFmt(r.day, 1), "13.4");
  assert.equal(fmt(Math.round(r.month)), "402");
});

test("手計算4：セラミックファンヒーター 1200W / 600W を 4h×30日 → 4,464円 / 2,232円（電気代は W に比例）", () => {
  const hi = applianceCost({ watts: 1200, hoursPerDay: 4, monthDays: 30 });
  const lo = applianceCost({ watts: 600, hoursPerDay: 4, monthDays: 30 });
  close(hi.month, 4464);
  close(lo.month, 2232);
  close(hi.month, 2 * lo.month);
});

test("手計算5：単価を変える（22円・40円）。500W×4h×30日 → 1,320円 / 2,400円。冬だけ使う（年120日）= 7,440円", () => {
  close(applianceCost({ watts: 500, hoursPerDay: 4, tariff: 22 }).month, 1320);
  close(applianceCost({ watts: 500, hoursPerDay: 4, tariff: 40 }).month, 2400);
  close(applianceCost({ watts: 500, hoursPerDay: 4, yearDays: 120 }).year, 7440); // 240kWh × 31
});

test("手計算6：kWh モード（本文の冷蔵庫の例）年300kWh÷365日、31円 → 年9,300円、1日 25.479円、30日 764.4円（764円）、平均 34.25W", () => {
  const r = energyCost(300, 365, 31);
  assert.equal(r.valid, true);
  close(r.total, 9300);
  close(r.kwhDay, 300 / 365);
  close(r.day, 9300 / 365);
  close(r.month30, 9300 * 30 / 365);
  assert.equal(Math.round(r.month30), 764); // body.html 65行の「約 765円」は誤り（764円）
  close(r.year365, 9300, 1e-9);
  close(r.avgW, 300 / 365 / 24 * 1000);
  assert.equal(roundTo(r.avgW, 1), 34.2); // 34.246… → 34.2
  assert.equal(fmt(roundTo(r.avgW, 1), 1), "34.2");
});

test("kWh モード：期間が 365 日でないとき（エアコン期間消費電力量 例 1,066kWh ×31円 = 33,046円）", () => {
  const r = energyCost(1066, 365, 31);
  close(r.total, 33046); // Panasonic の例（CS-X406D2）と同じ
  const half = energyCost(100, 30, 31);
  close(half.total, 3100);
  close(half.month30, 3100);
  close(half.year365, 3100 * 365 / 30);
});

test("0：消費電力 0W・使用時間 0h・使用日数 0 は 0円（valid）。0W と単価0 は zero:true", () => {
  const w0 = applianceCost({ watts: 0, hoursPerDay: 4 });
  assert.equal(w0.valid, true);
  assert.equal(w0.month, 0);
  assert.equal(w0.zero, true);
  const h0 = applianceCost({ watts: 500, hoursPerDay: 0 });
  assert.equal(h0.valid, true);
  assert.equal(h0.day, 0);
  assert.equal(h0.zero, false);
  const t0 = applianceCost({ watts: 500, hoursPerDay: 4, tariff: 0 });
  assert.equal(t0.valid, true);
  assert.equal(t0.month, 0);
  assert.equal(t0.zero, true);
  assert.equal(applianceCost({ watts: 500, hoursPerDay: 4, monthDays: 0, yearDays: 0 }).month, 0);
  const k0 = energyCost(0, 365, 31);
  assert.equal(k0.valid, true);
  assert.equal(k0.total, 0);
});

test("空欄・未指定：必須（W・時間・kWh・日数）は valid:false。任意（単価・日数）は既定値 31／30／365", () => {
  assert.equal(applianceCost().valid, false);
  for (const w of ["", undefined, null]) {
    const r = applianceCost({ watts: w, hoursPerDay: 4 });
    assert.equal(r.valid, false);
    assert.match(r.reason, /消費電力/);
    const h = applianceCost({ watts: 500, hoursPerDay: w });
    assert.equal(h.valid, false);
    assert.match(h.reason, /使用時間/);
  }
  const d = applianceCost({ watts: 1000, hoursPerDay: 1, tariff: "", monthDays: "", yearDays: "" });
  assert.equal(d.valid, true);
  assert.equal(d.tariff, 31);
  close(d.month, 31 * 30);
  close(d.year, 31 * 365);
  assert.equal(energyCost("", 365).valid, false);
  assert.equal(energyCost(300, "").valid, false);
  assert.equal(energyCost(300, 365, "").tariff, 31);
  assert.equal(energyCost(300, 365).total, 9300);
});

test("負・数字以外・範囲外：W<0、時間<0 または >24、日数 >31／>366、単価<0 は valid:false", () => {
  const base = { watts: 500, hoursPerDay: 4 };
  for (const patch of [
    { watts: -1 }, { watts: "abc" }, { watts: NaN }, { watts: Infinity },
    { hoursPerDay: -0.1 }, { hoursPerDay: 24.01 }, { hoursPerDay: 25 }, { hoursPerDay: 100 }, { hoursPerDay: "abc" },
    { tariff: -1 }, { tariff: "abc" },
    { monthDays: -1 }, { monthDays: 31.01 }, { monthDays: 32 }, { monthDays: "x" },
    { yearDays: -1 }, { yearDays: 367 }, { yearDays: "x" },
  ]) {
    const r = applianceCost({ ...base, ...patch });
    assert.equal(r.valid, false, JSON.stringify(patch));
    assert.ok(typeof r.reason === "string" && r.reason.length > 0);
  }
  for (const [k, dd, t] of [[-1, 365, 31], [300, 0, 31], [300, -5, 31], [300, 365, -1], ["abc", 365, 31], [300, "abc", 31], [300, 365, "abc"], [NaN, 365, 31]]) {
    assert.equal(energyCost(k, dd, t).valid, false, `${k},${dd},${t}`);
  }
});

test("時間 24 の扱い：24 は可（500W → 12kWh/日 = 372円/日）、24 超は不正。日数は 31 まで可（31日 = 11,532円）", () => {
  const r = applianceCost({ watts: 500, hoursPerDay: 24, monthDays: 31 });
  assert.equal(r.valid, true);
  close(r.kwhDay, 12);
  close(r.day, 372);
  close(r.month, 372 * 31);
  assert.equal(applianceCost({ watts: 500, hoursPerDay: 24.0000001 }).valid, false);
  const y = applianceCost({ watts: 500, hoursPerDay: 4, yearDays: 366 });
  assert.equal(y.valid, true);
  close(y.year, 62 * 366);
});

test("小数の入力：0.5h・6.5h、W の小数（12.5W）。0.1h×3 のような小数も有限で一致", () => {
  close(applianceCost({ watts: 100, hoursPerDay: 0.5 }).kwhDay, 0.05);
  close(applianceCost({ watts: 100, hoursPerDay: 6.5 }).day, 0.1 * 6.5 * 31);
  close(applianceCost({ watts: 12.5, hoursPerDay: 8 }).month, 0.0125 * 8 * 30 * 31);
  close(applianceCost({ watts: 12.5, hoursPerDay: 8 }).month, 93);
});

test("文字列の数字（'500' '4'）も数として扱う", () => {
  close(applianceCost({ watts: "500", hoursPerDay: "4", tariff: "31", monthDays: "30" }).month, 1860);
});

test("浮動小数点：月額の四捨五入は roundTo を通せば、整数演算（W×時間×日数×単価÷1000、半分は切り上げ）と全件一致", () => {
  // 正解は整数演算：円 = W × (時間×2) × 日数 × 単価 ÷ 2000（四捨五入）
  const exact = (num, den) => Math.floor((2 * num + den) / (2 * den));
  let n = 0;
  for (let W = 1; W <= 300; W++) {
    for (let h2 = 1; h2 <= 48; h2++) {
      for (const d of [1, 7, 30, 31]) {
        for (const t of [22, 31, 35, 40]) {
          const r = applianceCost({ watts: W, hoursPerDay: h2 / 2, tariff: t, monthDays: d });
          const ex = exact(W * h2 * d * t, 2000);
          if (Math.round(roundTo(r.month, 0)) !== ex) assert.fail(`W=${W} h=${h2 / 2} d=${d} t=${t}: ${r.month} → ${roundTo(r.month, 0)} != ${ex}`);
          n++;
        }
      }
    }
  }
  assert.ok(n > 100000);
});

test("浮動小数点：ちょうど .5 円になる値（2W×15h×30日×35円 = 31.5円）。calc の値は 31.499999999999996、roundTo なら 32", () => {
  const r = applianceCost({ watts: 2, hoursPerDay: 15, tariff: 35, monthDays: 30 });
  close(r.month, 31.5, 1e-9);
  assert.equal(roundTo(r.month, 0), 32);
  // 素の Math.round だと 31 になる（ui.js は表示に Math.round を使っているため、このような境界で 1円小さく出る。指摘事項）
  assert.equal(Math.round(r.month), r.month < 31.5 ? 31 : 32);
});

test("丸め（roundTo）：0.1+0.2、1.005、非有限は NaN（ui の fmt は「—」）", () => {
  assert.equal(roundTo(0.1 + 0.2, 1), 0.3);
  assert.equal(roundTo(1.005, 2), 1.01);
  assert.equal(roundTo(15.5, 1), 15.5);
  assert.ok(Number.isNaN(roundTo(NaN)));
  assert.ok(Number.isNaN(roundTo(Infinity)));
  assert.equal(fmt(NaN), "NaN"); // ※ ui の fmt は非有限を「—」にする。ここでの fmt は丸め確認用の簡易版
});

test("比較表の金額幅（ui.js renderSeason と同じ式）：4時間・30日・31円。弱〜強の 1時間／1か月の円", () => {
  const row = (a, t = 31, h = 4, md = 30) => {
    const hourLo = (a.lo / 1000) * t, hourHi = (a.hi / 1000) * t;
    return {
      hour: `${yenFmt(hourLo, 1)}〜${yenFmt(hourHi, 1)}`,
      month: `${fmt(Math.round(hourLo * h * md))}〜${fmt(Math.round(hourHi * h * md))}`,
    };
  };
  // 手計算：W÷1000×31 = 円/h、×4×30 = 円/月
  const expected = {
    blanket: ["0.6〜1.7", "74〜201"], // 20W:0.62/h 74.4、54W:1.674/h 200.88
    kotatsu: ["4.7〜15.5", "558〜1,860"], // 150W:4.65/h 558、500W:15.5/h 1860（4.65 → 小数1桁は 4.7）
    hotcarpet: ["6.2〜18", "744〜2,158"], // 580W:17.98/h → 18、2157.6
    ceramic: ["18.6〜37.2", "2,232〜4,464"],
    oil: ["15.5〜37.2", "1,860〜4,464"],
    aircon: ["6.2〜18.6", "744〜2,232"],
    fan: ["0.6〜1.2", "74〜149"], // 20W 74.4、40W 148.8
    circulator: ["0.5〜1.2", "56〜149"], // 15W:0.465/h → 0.5、55.8
  };
  assert.deepEqual(APPLIANCES.map((a) => a.key).sort(), Object.keys(expected).sort());
  for (const [key, [hr, mo]] of Object.entries(expected)) {
    const got = row(app(key));
    assert.equal(got.hour, hr, `${key} 1時間`);
    assert.equal(got.month, mo, `${key} 1か月`);
  }
  // applianceCost と同じ値になる（表の弱・強ボタンで W が入ったときの本体結果との整合）
  for (const a of APPLIANCES) {
    close(applianceCost({ watts: a.lo, hoursPerDay: 4, monthDays: 30 }).month, (a.lo / 1000) * 31 * 4 * 30);
    close(applianceCost({ watts: a.hi, hoursPerDay: 4, monthDays: 30 }).month, (a.hi / 1000) * 31 * 4 * 30);
  }
});

test("比較表：単価・時間・日数を変えた場合（ヒーター 1200W、6h、20日、27円 → 3,888円）", () => {
  const a = app("ceramic");
  close((a.hi / 1000) * 27 * 6 * 20, 3888);
});

test("比較表の W データの整合：弱 < 強、名前・key 重複なし、公式確認済みの値（毛布54 / カーペット580 / ヒーター600・1200 / オイル500・1200）", () => {
  assert.equal(new Set(APPLIANCES.map((a) => a.key)).size, APPLIANCES.length);
  assert.equal(new Set(APPLIANCES.map((a) => a.name)).size, APPLIANCES.length);
  for (const a of APPLIANCES) {
    assert.ok(a.lo > 0 && a.hi > a.lo, a.key);
    assert.ok(a.note.length > 0, a.key);
    assert.equal(typeof a.verified, "boolean", a.key);
  }
  // 公式の仕様ページで確認した値（docs/verify/denkidai.md）
  assert.equal(app("blanket").hi, 54);
  assert.equal(app("hotcarpet").hi, 580);
  assert.equal(app("ceramic").lo, 600);
  assert.equal(app("ceramic").hi, 1200);
  assert.equal(app("oil").lo, 500);
  assert.equal(app("oil").hi, 1200);
  // 公式で確認できていないもの（一般的な目安）
  assert.deepEqual(APPLIANCES.filter((a) => !a.verified).map((a) => a.key).sort(), ["aircon", "circulator", "fan", "kotatsu"]);
});

test("極端な値：100kW×24h×31日×1,000円、kWh 1e9 でも有限（NaN・Infinity なし）", () => {
  const r = applianceCost({ watts: 1e5, hoursPerDay: 24, tariff: 1000, monthDays: 31, yearDays: 366 });
  assert.equal(r.valid, true);
  for (const k of ["kwhDay", "kwhMonth", "kwhYear", "hour", "day", "month", "year"]) assert.ok(Number.isFinite(r[k]), k);
  close(r.month, 100 * 24 * 31 * 1000);
  const e = energyCost(1e9, 0.5, 1000);
  assert.equal(e.valid, true);
  for (const k of ["total", "day", "month30", "year365", "avgW"]) assert.ok(Number.isFinite(e[k]), k);
  assert.ok(Number.isFinite(roundTo(e.year365, 0)));
});
