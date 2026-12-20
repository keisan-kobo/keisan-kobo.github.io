import { num, fmt, live, setText, setHTML, escapeHTML, $, $$ } from "/assets/common.js";
import { burden, unitOf } from "./calc.js";
import { DRUGS } from "./drugs.js";

const form = $("#calc-form");
const ROWS = [1, 2, 3];
const MAX = 60; // 一度に出す候補の数
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const yen = (n) => fmt(n) + " 円";
const show = (id, on) => {
  $("#" + id).style.display = on ? "" : "none";
};

// 検索用：全角→半角、ひらがな→カタカナ、英字は小文字
const norm = (s) =>
  String(s)
    .normalize("NFKC")
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .toLowerCase()
    .replace(/\s+/g, "");
const LIST = Object.entries(DRUGS).flatMap(([ing, a]) => a.map(([name, spec, price, quarter, ext]) => ({ name, spec, price, quarter, ext, key: norm(name + " " + ing) })));

const state = {};
for (const i of ROWS) state[i] = { q: null, pick: null };

// 検索の言葉が変わったら候補を作り直す
function refill(i) {
  const s = state[i];
  const q = norm($(`#q${i}`).value);
  if (q === s.q) return;
  s.q = q;
  const hit = q ? LIST.map((d, n) => [d, n]).filter(([d]) => d.key.includes(q)) : [];
  const opts = hit.slice(0, MAX).map(([d, n]) => `<option value="${n}">${escapeHTML(`${d.name}｜${d.spec}・${d.price}円`)}</option>`);
  const none = !q ? "薬の名前を入れると候補が出ます" : hit.length ? `${hit.length}件${hit.length > MAX ? `（先の${MAX}件だけ表示）` : ""}：選んでください` : "リストに見つかりません";
  $(`#d${i}`).innerHTML = `<option value="">${none}</option>${opts.join("")}<option value="manual">薬価を自分で入れる</option>`;
  $(`#d${i}`).value = hit.length === 1 ? String(hit[0][1]) : ""; // 候補が複数あるときは、本人に選んでもらう
}

function readRow(i) {
  refill(i);
  const s = state[i];
  const val = $(`#d${i}`).value;
  const manual = val === "manual";
  const d = val === "" || manual ? null : LIST[Number(val)];
  show(`m${i}`, manual);
  if (val !== s.pick) {
    s.pick = val;
    if (d) $(`#w${i}`).value = d.ext ? "total" : "daily"; // 内服は1日の量×日数、外用は全部の量
  }
  const way = $(`#w${i}`).value;
  show(`daily${i}`, way === "daily");
  show(`total${i}`, way === "total");
  const u = d ? unitOf(d.spec) : { size: 1, unit: "" };
  for (const id of [`u${i}a`, `u${i}b`]) setText(id, u.unit || "錠・g など");
  setText(`info${i}`, d ? `薬価 ${d.price}円（${u.size === 1 ? "1" : fmt(u.size)}${u.unit}あたり）` : "");
  if (val === "") return null;
  const base = d ? { name: d.name, price: d.price, quarter: d.quarter, size: u.size } : { name: "薬価を入れた薬", price: v(`p${i}`), size: 1 };
  return { ...base, way, perDay: v(`n${i}`), days: v(`t${i}`), total: v(`a${i}`) };
}

function update() {
  const items = ROWS.map(readRow).filter(Boolean);
  const exempt = $$('input[name="ex"]', form).some((c) => c.checked);
  const r = burden({ rate: Number($("#rate").value), exempt, items });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(items.length ? r.reason : "「薬を選ぶ」から、処方された薬を選んでください。"));
    return;
  }
  setText("r-main", fmt(r.newPay));
  const ex = r.exempt
    ? `<p class="note"><strong>チェックした事情に当てはまる場合は、追加の負担がかからないことがあります。</strong>上の額は、追加の負担がない場合の計算です。対象になるかどうかは、診察のときに医師が判断します。</p>`
    : "";
  setHTML(
    "r-detail",
    `${ex}<dl><dt>2027年2月までの薬代</dt><dd>${yen(r.nowPay)}</dd>` +
      `<dt>増える額</dt><dd>${yen(r.diff)}</dd>` +
      (r.exempt
        ? ""
        : `<dt>3月からの内訳</dt><dd>保険の分（${r.rate / 10}割）${yen(r.insured)} ＋ 追加の負担 ${yen(r.special)}</dd>`) +
      `</dl><p class="note"><strong>診察料・処方箋料・薬局の調剤の手数料は含みません。</strong>薬の値段の分だけの目安です。消費税の扱いは決まっていないため、入れていません。</p>`
  );
}

live(form, update);
