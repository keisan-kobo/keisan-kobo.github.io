import { fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { carTax, taxMonths, prorate, FISCAL_MONTHS } from "./calc.js";

const form = $("#calc-form");
const radio = (name) => form.querySelector(`input[name="${name}"]:checked`).value;

// 課税される期間の言い方（新規：翌月〜3月、抹消：4月〜その月）
function period(type, month, months) {
  if (months === 0) return "なし";
  const from = type === "new" ? (month % 12) + 1 : 4;
  const to = type === "new" ? 3 : month;
  return from === to ? `${from}月` : `${from}月〜${to}月`;
}

// 早見表は、選んだ車の1年分の税額で書き直す（手続きや月とは関係ない）
function table() {
  const r = carTax({ era: radio("era"), size: $("#size").value, type: "new", month: 4 });
  if (!r.valid) return; // 軽自動車には月割がないので、前の表のまま
  setText("month-title", `1年分が${fmt(r.annual)}円の車（${r.label}）の月別の税額`);
  setHTML(
    "month-rows",
    FISCAL_MONTHS.map((m) => {
      const a = taxMonths("new", m);
      const b = taxMonths("scrap", m);
      return `<tr data-month="${m}"><td>${m}月</td><td class="num">${fmt(prorate(r.annual, a))}円<br><span class="small">${a}か月分</span></td><td class="num">${fmt(prorate(r.annual, b))}円<br><span class="small">${b}か月分</span></td></tr>`;
    }).join("")
  );
}

function update() {
  table();
  const type = radio("type");
  const month = Number($("#month").value);
  setText("month-label", type === "scrap" ? "抹消登録をした月" : type === "new" ? "新規登録した月" : "手続きをした月（税額は変わりません）");
  const r = carTax({ era: radio("era"), size: $("#size").value, type, month });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p><strong>${escapeHTML(r.reason)}</strong></p>`);
    return;
  }
  setText("r-main", fmt(r.tax));
  const note =
    type === "new"
      ? month === 3
        ? "3月の新規登録は、式で計算すると0か月です。次の年度の分は、4月1日の所有者に1年分かかります。"
        : "次の年度からは、4月1日の所有者に1年分かかります。"
      : "抹消登録をした月で数えます。車を業者に渡した日ではありません。お金が戻るのは、1年分を納めたあとに抹消登録をした場合です。未納の税金があると、そちらに充てられます。";
  setHTML(
    "r-detail",
    `<dl><dt>課税される月数</dt><dd>${r.months} か月（${period(type, month, r.months)}）</dd>` +
      `<dt>1年分の税額</dt><dd>${fmt(r.annual)} 円</dd>` +
      `<dt>${type === "scrap" ? "1年分を納めていたら、戻る額の目安" : "1年分との差"}</dt><dd>${fmt(r.diff)} 円</dd></dl><p class="note">${note}</p>`
  );
}

live(form, update);
