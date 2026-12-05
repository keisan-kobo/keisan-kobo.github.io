// 和暦⇔西暦。Date を使わず、年月日の数値だけで判定する。
// 改元日は政令・詔書の施行日。明治の初日は改元の詔の日付（旧暦の慶応4年9月8日。西暦では1868-10-23）を、便宜上そのまま西暦の 1868-09-08 として扱う。

export const ERAS = [
  { name: "明治", abbr: "M", start: [1868, 9, 8], maxYear: 45 },
  { name: "大正", abbr: "T", start: [1912, 7, 30], maxYear: 15 },
  { name: "昭和", abbr: "S", start: [1926, 12, 25], maxYear: 64 },
  { name: "平成", abbr: "H", start: [1989, 1, 8], maxYear: 31 },
  { name: "令和", abbr: "R", start: [2019, 5, 1], maxYear: 300 },
];
export const MAX_SEIREKI = 2300;

const key = (y, m, d) => y * 10000 + m * 100 + d;
const startKey = (e) => key(...e.start);
export const eraByName = (name) => ERAS.find((e) => e.name === name || e.abbr === name);

export function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
export function daysInMonth(y, m) {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}
export function isValidDate(y, m, d) {
  return [y, m, d].every(Number.isInteger) && y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

export const yearLabel = (n) => (n === 1 ? "元年" : `${n}年`);

// 「元」「令和5」などの入力を数値にする
export function parseEraYear(s) {
  const t = String(s).trim().replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/年$/, "");
  if (t === "元") return 1;
  return /^\d+$/.test(t) ? Number(t) : NaN;
}

// 西暦の年月日 → 和暦
export function toWareki(y, m, d) {
  if (!isValidDate(y, m, d)) return { valid: false, reason: "実在する日付を入れてください。" };
  const k = key(y, m, d);
  let era = null;
  for (const e of ERAS) if (k >= startKey(e)) era = e;
  if (!era) return { valid: false, reason: "1868年9月8日（明治元年）より前は、このツールでは扱いません。" };
  const year = y - era.start[0] + 1;
  if (year > era.maxYear) return { valid: false, reason: "範囲外の日付です。" };
  return {
    valid: true,
    era: era.name,
    abbr: era.abbr,
    year,
    label: `${era.name}${yearLabel(year)}`,
    full: `${era.name}${yearLabel(year)}${m}月${d}日`,
    oldCalendar: k < 18730101, // 明治5年12月2日まで（太陽暦の採用は明治6年1月1日）
    boundaryNote: boundaryNote(y, m, d),
  };
}

function boundaryNote(y, m, d) {
  const k = key(y, m, d);
  const e = ERAS.find((x) => startKey(x) === k);
  if (e) return `この日は${e.name}元年の初日（改元日）です。`;
  const nextDay = ERAS.find((x) => {
    const n = fromSerial(toSerial(...x.start) - 1);
    return key(n.y, n.m, n.d) === k;
  });
  if (nextDay) return `この日は前の元号の最終日です（翌日から改元）。`;
  return "";
}

// 内部用：日付の通し番号（改元前日の算出だけに使う）
function toSerial(y, m, d) {
  const yy = m <= 2 ? y - 1 : y;
  const era = Math.floor(yy / 400);
  const yoe = yy - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  return era * 146097 + yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
}
function fromSerial(n) {
  const z = n;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const dd = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const mm = mp < 10 ? mp + 3 : mp - 9;
  return { y: yoe + era * 400 + (mm <= 2 ? 1 : 0), m: mm, d: dd };
}

// 各元号の最終日 [y,m,d]（令和は null）
export function eraEnd(i) {
  const next = ERAS[i + 1];
  if (!next) return null;
  const p = fromSerial(toSerial(...next.start) - 1);
  return [p.y, p.m, p.d];
}

// 西暦の年だけ → その年に含まれる元号（改元の年は2つ）
export function yearToWareki(y) {
  if (!Number.isInteger(y) || y < 1868 || y > MAX_SEIREKI) {
    return { valid: false, reason: `西暦は 1868〜${MAX_SEIREKI} の整数で入れてください（明治元年は1868年）。` };
  }
  const list = [];
  ERAS.forEach((e, i) => {
    const end = eraEnd(i);
    const from = e.start[0] === y ? e.start : [y, 1, 1];
    const to = end && end[0] === y ? end : [y, 12, 31];
    const inYear = y >= e.start[0] && (!end || y <= end[0]);
    if (!inYear) return;
    const year = y - e.start[0] + 1;
    list.push({
      era: e.name,
      year,
      label: `${e.name}${yearLabel(year)}`,
      from,
      to,
      partial: from[1] !== 1 || from[2] !== 1 || to[1] !== 12 || to[2] !== 31,
    });
  });
  return { valid: true, list };
}

// 和暦 → 西暦。month/day を省略（NaN/null）すると年だけ。
export function fromWareki({ era, year, month, day }) {
  const e = eraByName(era);
  if (!e) return { valid: false, reason: "元号を選んでください。" };
  if (!Number.isInteger(year) || year < 1 || year > e.maxYear) {
    return { valid: false, reason: `${e.name}は ${e.name === "令和" ? "1年以上" : `元年〜${e.maxYear}年`}で入れてください。` };
  }
  const y = e.start[0] + year - 1;
  const hasMd = Number.isInteger(month) || Number.isInteger(day);
  if (!hasMd) {
    const i = ERAS.indexOf(e);
    const end = eraEnd(i);
    const from = year === 1 ? e.start : [y, 1, 1];
    const to = end && end[0] === y ? end : [y, 12, 31];
    return { valid: true, y, dateGiven: false, from, to, label: `${e.name}${yearLabel(year)}` };
  }
  if (!isValidDate(y, month, day)) return { valid: false, reason: "実在しない日付です（月・日を確かめてください）。" };
  const back = toWareki(y, month, day);
  if (!back.valid || back.era !== e.name) {
    const nxt = back.valid ? back.full : "";
    return { valid: false, reason: `${e.name}${yearLabel(year)}${month}月${day}日はありません（改元日の前後です）。${nxt ? `西暦${y}年${month}月${day}日は${nxt}です。` : ""}` };
  }
  return { valid: true, y, m: month, d: day, dateGiven: true, label: `${e.name}${yearLabel(year)}` };
}

// 早見表用：西暦 y の和暦表記（改元の年は「昭和64／平成元」のように）
export function yearLabelShort(y) {
  const r = yearToWareki(y);
  if (!r.valid) return "";
  return r.list.map((x) => x.label.replace("年", "")).join("・");
}
