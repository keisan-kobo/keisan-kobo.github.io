// 年齢・学年の早見。Date を使わず年月日の数値だけで計算する（タイムゾーン・夏時間の影響なし）。
// 満年齢：「年齢計算ニ関スル法律」により、誕生日の前日の終わり（誕生日の午前0時）に1つ年を取る。
// 学年：4月2日〜翌年4月1日生まれが同じ学年（学校教育法17条の「満6歳に達した日の翌日以後における最初の学年の初め」）。

export const MIN_YEAR = 1868;
export const MAX_YEAR = 2300;

export const ERAS = [
  { name: "明治", start: [1868, 9, 8], maxYear: 45 },
  { name: "大正", start: [1912, 7, 30], maxYear: 15 },
  { name: "昭和", start: [1926, 12, 25], maxYear: 64 },
  { name: "平成", start: [1989, 1, 8], maxYear: 31 },
  { name: "令和", start: [2019, 5, 1], maxYear: 300 },
];
const E = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const ANIMAL = ["ねずみ", "うし", "とら", "うさぎ", "たつ", "へび", "うま", "ひつじ", "さる", "とり", "いぬ", "いのしし"];
const STEM = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

export function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
export function daysInMonth(y, m) {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
export function isValidDate(y, m, d) {
  return [y, m, d].every(Number.isInteger) && y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}
const key = (y, m, d) => y * 10000 + m * 100 + d;
const label = (n) => (n === 1 ? "元年" : `${n}年`);

// 西暦の年月日 → 和暦の文字列（範囲外は ""）
export function warekiOf(y, m, d) {
  let era = null;
  for (const e of ERAS) if (key(y, m, d) >= key(...e.start)) era = e;
  return era ? `${era.name}${label(y - era.start[0] + 1)}` : "";
}
// 西暦の年だけ → 和暦（改元の年は「昭和64年・平成元年」）
export function warekiOfYear(y) {
  const out = [];
  ERAS.forEach((e, i) => {
    const next = ERAS[i + 1];
    const endYear = next ? next.start[0] : Infinity;
    if (y >= e.start[0] && y <= endYear) {
      // 次の元号の初日が1月1日なら、その年は前の元号に含まれない（該当なし）
      if (next && y === next.start[0] && next.start[1] === 1 && next.start[2] === 1) return;
      out.push(`${e.name}${label(y - e.start[0] + 1)}`);
    }
  });
  return out.join("・");
}

// 和暦 → 西暦（年月日）。範囲外・改元日の前後の不整合は valid:false
export function fromWareki(era, year, month, day) {
  const e = ERAS.find((x) => x.name === era);
  if (!e) return { valid: false, reason: "元号を選んでください。" };
  if (!Number.isInteger(year) || year < 1 || year > e.maxYear) return { valid: false, reason: `${era}の年は 1〜${e.maxYear} で入れてください。` };
  const y = e.start[0] + year - 1;
  if (!isValidDate(y, month, day)) return { valid: false, reason: "実在しない日付です。" };
  if (warekiOf(y, month, day) !== `${era}${label(year)}`) return { valid: false, reason: `${era}${label(year)}${month}月${day}日はありません（改元日の前後です）。` };
  return { valid: true, y, m: month, d: day };
}

// 干支（暦の年で計算。立春では切り替えない）
export function eto(y) {
  const b = (((y - 4) % 12) + 12) % 12;
  const s = (((y - 4) % 10) + 10) % 10;
  return { branch: E[b], animal: ANIMAL[b], kanshi: STEM[s] + E[b] };
}

// 満年齢の誕生日（その年の）。2月29日生まれの平年は3月1日として扱う（民法143条の考え方）
export function birthdayIn(y, bm, bd) {
  if (bm === 2 && bd === 29 && !isLeap(y)) return [3, 1];
  return [bm, bd];
}
export function manAge(birth, today) {
  const [m, d] = birthdayIn(today.y, birth.m, birth.d);
  return today.y - birth.y - (key(0, today.m, today.d) < key(0, m, d) ? 1 : 0);
}

// 学年の「同学年グループ」の基準年 c：4月2日〜翌4月1日生まれ → 4月2日の年。小1の入学は c+7年4月
export function cohortYear(birth) {
  return birth.m < 4 || (birth.m === 4 && birth.d === 1) ? birth.y - 1 : birth.y;
}
export function gradeAt(c, today) {
  const fy = today.m >= 4 ? today.y : today.y - 1; // 4月1日から新年度
  const n = fy - c; // 7 = 小1
  if (n < 7) return `未就学（小学校入学まであと${7 - n}年度）`;
  if (n <= 12) return `小学${n - 6}年生`;
  if (n <= 15) return `中学${n - 12}年生`;
  if (n <= 18) return `高校${n - 15}年生`;
  if (n <= 22) return `大学${n - 18}年生（4年制・現役の場合）`;
  return "学校卒業後（大学4年制・現役の場合）";
}
export function schoolYears(c) {
  return [
    { step: "小学校 入学", year: c + 7, month: 4 },
    { step: "小学校 卒業", year: c + 13, month: 3 },
    { step: "中学校 入学", year: c + 13, month: 4 },
    { step: "中学校 卒業", year: c + 16, month: 3 },
    { step: "高校 入学", year: c + 16, month: 4 },
    { step: "高校 卒業", year: c + 19, month: 3 },
    { step: "大学（4年制）入学", year: c + 19, month: 4 },
    { step: "大学（4年制）卒業", year: c + 23, month: 3 },
  ].map((r) => ({ ...r, wareki: warekiOfYear(r.year) }));
}

// 生年月日と基準日から一覧を作る
export function calcNenrei({ birth, today }) {
  const ok = (p) => p && isValidDate(p.y, p.m, p.d) && p.y >= MIN_YEAR && p.y <= MAX_YEAR;
  if (!ok(birth)) return { valid: false, reason: `生年月日は ${MIN_YEAR}〜${MAX_YEAR}年の実在する日付で入れてください。` };
  if (!ok(today)) return { valid: false, reason: "基準日が正しくありません。" };
  if (key(birth.y, birth.m, birth.d) > key(today.y, today.m, today.d)) return { valid: false, reason: "基準日より後の生年月日です。基準日を生年月日より後にしてください。" };
  const age = manAge(birth, today);
  const c = cohortYear(birth);
  const [bm2, bd2] = birthdayIn(today.y, birth.m, birth.d);
  const passed = key(0, today.m, today.d) >= key(0, bm2, bd2);
  const nextY = passed ? today.y + 1 : today.y;
  const [nm, nd] = birthdayIn(nextY, birth.m, birth.d);
  return {
    valid: true,
    manAge: age,
    kazoe: today.y - birth.y + 1,
    eto: eto(birth.y),
    wareki: warekiOf(birth.y, birth.m, birth.d),
    nextBirthday: { y: nextY, m: nm, d: nd, age: age + 1 },
    cohortYear: c,
    cohortRange: `${c}年4月2日〜${c + 1}年4月1日生まれ`,
    grade: gradeAt(c, today),
    schoolYears: schoolYears(c),
    feb29: birth.m === 2 && birth.d === 29,
  };
}

// 早見表：基準日の時点で、生まれ年ごとの年齢（誕生日が来る前／来た後）
export function ageTable(today, count = 100) {
  const rows = [];
  for (let y = today.y; y > today.y - count && y >= MIN_YEAR; y--) {
    const after = today.y - y;
    rows.push({
      year: y,
      wareki: warekiOfYear(y),
      manBefore: Math.max(after - 1, 0),
      manAfter: after,
      kazoe: after + 1,
      eto: eto(y).kanshi + "（" + eto(y).branch + "）",
      // この年の4/2〜翌4/1生まれの小1入学年度・大学卒業年
      enter: y + 7,
      graduate: y + 23,
    });
  }
  return rows;
}

// 早見表の HTML。最初から body.html に書いてある 2027年の表と、画面で描き直す表の両方がこれを使う
export function ageTableHTML(today) {
  const rows = ageTable(today, 100)
    .map(
      (r) =>
        `<tr><td class="num">${r.year}</td><td>${r.wareki}</td><td class="num">${r.manBefore === r.manAfter ? r.manAfter : r.manBefore + "→" + r.manAfter}</td><td class="num">${r.kazoe}</td><td>${r.eto}</td></tr>`
    )
    .join("\n");
  return `<table><thead><tr><th class="num">生まれ年</th><th>和暦</th><th class="num">満年齢（誕生日前→後）</th><th class="num">数え年</th><th>干支</th></tr></thead><tbody>\n${rows}\n</tbody></table>`;
}

/** 年度の学年の表（小学1年〜大学4年）。学年の年齢は、その年度（4月2日〜翌年4月1日）に迎える年齢 */
export function gradeRowsHTML(fy) {
  const rows = [];
  for (let n = 7; n <= 22; n++) {
    const c = fy - n;
    const name = gradeAt(c, { y: fy, m: 4, d: 1 }).replace("（4年制・現役の場合）", "");
    rows.push(`<tr><td>${name}</td><td>${c}年4月2日〜${c + 1}年4月1日</td><td class="num">${n}歳</td></tr>`);
  }
  return rows.join("\n");
}
