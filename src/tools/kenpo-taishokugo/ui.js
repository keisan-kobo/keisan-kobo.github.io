import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { kenpoTaishokugo } from "./calc.js";

const form = $("#calc-form");
const yen = (n) => fmt(Math.round(n)) + "円";
const signed = (n) => (n < 0 ? "−" + fmt(-n) : n > 0 ? "+" + fmt(n) : "0") + "円";
const NAMES = { ninni: "任意継続", kokuho: "国民健康保険", fuyou: "家族の扶養に入る場合" };
const radio = (name) => form.querySelector(`input[name="${name}"]:checked`).value;

function update() {
  const nmode = radio("nmode");
  const kmode = radio("kmode");
  $("#ninni-label").textContent = nmode === "zaishoku" ? "在職中の本人負担の健康保険料（月額）" : "任意継続の保険料（月額）";
  $("#ninni-hint").textContent =
    nmode === "zaishoku"
      ? "初めの金額は例です。給与明細の本人負担の健康保険料に書き換えてください（子ども・子育て支援金や介護保険料が別の行で引かれている人は、その分も足した額）。×2 して使います"
      : "初めの金額は例です。自分の額に書き換えてください。協会けんぽ・健康保険組合から届く通知や、窓口で聞いた額を入れます";
  $("#kokuho-label").textContent = kmode === "yearly" ? "国民健康保険の保険料（年額）" : "国民健康保険の保険料（月額）";
  $("#kokuho-unit").textContent = kmode === "yearly" ? "円／年" : "円／月";

  const r = kenpoTaishokugo({
    ninniMode: nmode,
    ninniValue: num("ninni"),
    kokuhoMode: kmode,
    kokuhoValue: num("kokuho"),
    months: num("months"),
    fuyou: $("#fuyou").checked,
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  if (r.empty) {
    setText("r-main", "—");
    setHTML("r-detail", `<p class="small">任意継続か国民健康保険の保険料を入れてください。</p>`);
    return;
  }
  const d = r.diffs.find((x) => x.left === "kokuho" && x.right === "ninni");
  setText("r-main", d ? signed(d.value) : "—");
  const list = r.items
    .map((i) => `<dt>${NAMES[i.key]}</dt><dd>月額 ${yen(i.monthly)}　→　${r.months}か月の合計 <strong>${yen(i.total)}</strong></dd>`)
    .join("");
  const diffs = r.diffs.length
    ? `<dl>${r.diffs.map((x) => `<dt>差（${NAMES[x.left]} − ${NAMES[x.right]}）</dt><dd>${signed(x.value)}</dd>`).join("")}</dl>`
    : `<p class="small">2つ以上の行があると、差が出ます。</p>`;
  // 13か月以上は、同じ国保の額が2年目も続く前提の計算になる
  const secondYear = r.months > 12 && r.items.some((i) => i.key === "kokuho") ? `<p><strong>国保の保険料は毎年変わるので、2年目は目安です。</strong></p>` : "";
  // 任意継続は標準報酬月額に上限があるので、×2 は高めに出ることがある
  const capNote = nmode === "zaishoku" && r.items.some((i) => i.key === "ninni") ? `<p><strong>在職中の保険料が高かった人は、任意継続の保険料に上限があるため、この額より安くなることがあります。</strong>加入していた健保に確かめてから、国保と比べてください。</p>` : "";
  // 国保の月額に年額を入れると、差が12倍になる（15万円は当サイトの目安）
  const yearly = kmode !== "yearly" && num("kokuho") > 150000 ? `<p><strong>国民健康保険の欄は「月額」です。年額を入れていませんか。</strong>年額なら、上で「年額」を選んでください。</p>` : "";
  setHTML(
    "r-detail",
    `${yearly}<dl>${list}</dl>${diffs}${capNote}${secondYear}<p class="small">保険料の目安です。どちらが良いかの判定ではありません。制度は変わることがあり、個別の扱いは協会けんぽ・健康保険組合・市区町村の窓口で確認してください。</p>`
  );
}

// 円の欄に万円のつもりの小さい数：前の組は答えを出さない、後の組は聞くだけ（区切りは当サイトの目安）
live(form, update, {}, { ninni: 1000, kokuho: 1000 });
