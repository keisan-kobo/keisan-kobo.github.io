import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcNenrei, fromWareki, ageTable, isValidDate } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const int = (id) => {
  const n = num(id);
  return Number.isInteger(n) ? n : NaN;
};

// 今日の日付は画面側だけで取る（計算関数は基準日を引数で受ける）
const now = new Date();
$("#ty").value = now.getFullYear();
$("#tm").value = now.getMonth() + 1;
$("#td").value = now.getDate();

function readBirth() {
  const m = int("bm");
  const d = int("bd");
  const y = int("by");
  if (radio("cal") === "wareki") {
    const r = fromWareki($("#era").value, y, m, d);
    return r.valid ? { y: r.y, m: r.m, d: r.d } : { error: r.reason };
  }
  return { y, m, d };
}
const ymd = (y, m, d) => `${y}年${m}月${d}日`;

function update() {
  const wareki = radio("cal") === "wareki";
  $("#era-wrap").hidden = !wareki;
  setText("by-label", wareki ? "年（和暦。元年は 1）" : "年（西暦）");
  const birth = readBirth();
  const today = { y: int("ty"), m: int("tm"), d: int("td") };
  const bad = (msg) => {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(msg));
    setHTML("r-school", "");
  };
  if (birth.error) return bad(birth.error);
  const r = calcNenrei({ birth, today });
  if (isValidDate(today.y, today.m, today.d)) setHTML("r-table", tableHTML(today));
  if (!r.valid) return bad(r.reason);
  setText("r-main", String(r.manAge));
  const nb = r.nextBirthday;
  setHTML(
    "r-detail",
    `<dl><dt>生年月日（西暦・和暦）</dt><dd>${ymd(birth.y, birth.m, birth.d)}${r.wareki ? "（" + r.wareki + "）" : ""}</dd>` +
      `<dt>数え年</dt><dd>${r.kazoe}歳</dd>` +
      `<dt>干支</dt><dd>${r.eto.kanshi}（${r.eto.branch}・${r.eto.animal}）年</dd>` +
      `<dt>今の学年（目安）</dt><dd>${r.grade}</dd>` +
      `<dt>同じ学年の生まれ</dt><dd>${r.cohortRange}</dd>` +
      `<dt>次の誕生日</dt><dd>${ymd(nb.y, nb.m, nb.d)}（${nb.age}歳）</dd></dl>` +
      (r.feb29 ? `<p class="note">2月29日生まれは、うるう年でない年は3月1日に年を取るものとして計算しています。</p>` : "")
  );
  const rows = r.schoolYears
    .map((s) => `<tr><td>${s.step}</td><td class="num">${s.year}年${s.month}月</td><td>${s.wareki}</td></tr>`)
    .join("");
  setHTML(
    "r-school",
    `<h2>入学・卒業の年（目安）</h2><div class="table-wrap"><table><thead><tr><th>区切り</th><th class="num">西暦</th><th>和暦</th></tr></thead><tbody>${rows}</tbody></table></div><p class="small">現役で進学した場合。浪人・留年は含みません。</p>`
  );
}

function tableHTML(today) {
  const rows = ageTable(today, 100)
    .map(
      (r) =>
        `<tr><td class="num">${r.year}</td><td>${r.wareki}</td><td class="num">${r.manBefore === r.manAfter ? r.manAfter : r.manBefore + "→" + r.manAfter}</td><td class="num">${r.kazoe}</td><td>${r.eto}</td></tr>`
    )
    .join("");
  return `<table><thead><tr><th class="num">生まれ年</th><th>和暦</th><th class="num">満年齢（誕生日前→後）</th><th class="num">数え年</th><th>干支</th></tr></thead><tbody>${rows}</tbody></table>`;
}

live(form, update);
