import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { calcKaigoIryou, CATEGORIES, MAX_PERSONS, roundYen } from "./calc.js";

const form = $("#calc-form");
const personsEl = $("#persons");
const yen = (n) => fmt(roundYen(n)) + "円";

function parseNum(s) {
  const t = String(s)
    .trim()
    .replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[,，\s]/g, "");
  if (t === "") return NaN; // 空欄＝未入力
  const n = Number(t);
  return Number.isFinite(n) ? n : Infinity; // 数字でない文字は不正として calc 側でエラーにする
}

const catInputs = (cls) =>
  CATEGORIES.map(
    (c) =>
      `<div class="field"><label>${c.label}</label><div class="unit"><input type="text" class="${cls}" data-k="${c.key}" inputmode="decimal" autocomplete="off"><span>円</span></div></div>`
  ).join("");

for (let i = 0; i < MAX_PERSONS; i++) {
  const div = document.createElement("div");
  div.className = "pblock";
  div.style.cssText = "border-top:1px solid #ddd;padding-top:.6em;margin-top:.6em";
  div.innerHTML = `<div class="field"><label>${i + 1}人目の名前（自由に書き換えられます）</label><input type="text" class="p-name" value="${i === 0 ? "本人" : ""}" maxlength="20" placeholder="${i + 1}人目"></div>
<div class="p-months">${Array.from(
    { length: 12 },
    (_, m) =>
      `<details class="mdetail" data-m="${m}"${m === 0 ? " open" : ""}><summary style="min-height:44px;display:flex;align-items:center">${m + 1}月</summary>${catInputs("m-in")}</details>`
  ).join("")}</div>
<div class="p-avg" hidden><p class="hint">1か月あたりの平均額を入れます。12か月分として集計します。</p>${catInputs("a-in")}</div>`;
  personsEl.appendChild(div);
}

const blocks = [...personsEl.querySelectorAll(".pblock")];

function readRow(container, cls) {
  const o = {};
  container.querySelectorAll("." + cls).forEach((el) => {
    o[el.dataset.k] = parseNum(el.value);
  });
  return o;
}

function layoutMode() {
  const mode = form.querySelector('input[name="mode"]:checked').value;
  const n = Number($("#p-count").value);
  blocks.forEach((b, i) => {
    b.hidden = i >= n;
    b.querySelector(".p-months").hidden = mode !== "monthly";
    b.querySelector(".p-avg").hidden = mode !== "average";
  });
  return mode;
}

function update() {
  const mode = layoutMode();
  const n = Number($("#p-count").value);
  const persons = blocks.slice(0, n).map((b) => ({
    name: b.querySelector(".p-name").value,
    months: [...b.querySelectorAll(".mdetail")].map((d) => readRow(d, "m-in")),
    avg: readRow(b.querySelector(".p-avg"), "a-in"),
  }));
  const r = calcKaigoIryou({ mode, persons });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  setText("r-main", yen(r.annual));
  const cats = r.byCat
    .map(
      (c) =>
        `<dt>${c.label}</dt><dd>${yen(c.amount)}${c.share === null ? "" : `（${c.share.toFixed(1)}%）`}</dd>`
    )
    .join("");
  const months =
    mode === "monthly"
      ? `<p class="small" style="margin:.6em 0 .2em">月ごとの合計</p><dl>${r.monthTotals
          .map((v, i) => `<dt>${i + 1}月</dt><dd>${yen(v)}</dd>`)
          .join("")}</dl>`
      : "";
  const people =
    r.persons.length > 1
      ? `<p class="small" style="margin:.6em 0 .2em">人ごとの年間合計</p><dl>${r.persons
          .map((p) => `<dt>${escapeHTML(p.name)}</dt><dd>${yen(p.annual)}</dd>`)
          .join("")}</dl>`
      : "";
  const entered =
    mode === "monthly" && r.enteredMonths < 12
      ? `<dt>入力のある月（${r.enteredMonths}か月）だけの平均</dt><dd>${yen(r.enteredAvg)}</dd>`
      : "";
  setHTML(
    "r-detail",
    `<dl>
<dt>年間合計</dt><dd><strong>${yen(r.annual)}</strong></dd>
<dt>月平均（年間合計 ÷ 12）</dt><dd><strong>${yen(r.monthlyAvg)}</strong></dd>
${entered}
</dl>
<p class="small" style="margin:.6em 0 .2em">項目別の年間合計と割合</p>
<dl>${cats}</dl>
${people}
${months}`
  );
}

live(form, update);
