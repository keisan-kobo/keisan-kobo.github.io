import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { restoration, PARTS, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};
const show = (id, on) => {
  $("#" + id).style.display = on ? "" : "none";
};
const ym = (m) => `${Math.floor(m / 12)}年${m % 12 ? `${m % 12}か月` : ""}`;

// 単価の初期値は国の計算例（クロス1,200円、フローリング15,000円）。手で書き換えた単価は上書きしない
const DEFAULT_PRICE = { cloth: 1200, floorAll: 15000 };
let lastPart = $("#part").value;
let autoPrice = String(DEFAULT_PRICE[lastPart] ?? "");
// 入居年数と築年数は別の数字なので、行き来しても混ぜない（築年数の初めは空欄）
let otherAge = ["", ""];

function update() {
  const part = $("#part").value;
  if (part !== lastPart) {
    if (String($("#price").value) === autoPrice) {
      autoPrice = String(DEFAULT_PRICE[part] ?? "");
      $("#price").value = autoPrice;
    }
    if ((part === "floorAll") !== (lastPart === "floorAll")) {
      const now = [$("#years").value, $("#months").value];
      [$("#years").value, $("#months").value] = otherAge;
      otherAge = now;
    }
    lastPart = part;
  }
  const life = PARTS[part].life;
  const isBuilding = life === "building";
  show("age", life !== null);
  show("before-field", life !== null && !isBuilding);
  show("structure-field", isBuilding);
  setText("age-label", isBuilding ? "退去時の建物の築年数" : "入居していた年数");

  if (form.querySelector('input[name="cause"]:checked').value === "normal") {
    setText("r-main", "0");
    setHTML(
      "r-detail",
      `<p><strong>ふつうに暮らしていて付いた傷みは、原則として借主の負担ではありません。</strong>家具を置いた床のへこみ、日照によるクロスや畳の変色、冷蔵庫の後ろの黒ずみ、下地の張替えが要らない程度の画びょうの穴などです。</p>` +
        `<p class="note">契約に特約がある場合は、別の判断になることがあります。釘やネジの穴で下地の張替えが要る場合や、手入れをせずに広がったカビ・油汚れは、借主の負担になることがあるので、上の「不注意・手入れ不足・わざと」で計算してください。</p>`
    );
    return;
  }
  const r = restoration({ part, years: v("years"), months: v("months"), before: v("before"), structure: $("#structure").value, area: v("area"), price: v("price") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  setText("r-main", fmt(r.burden));
  const age = r.ageUsed
    ? `<dt>借主の負担割合</dt><dd>${r.expired ? "ほぼ 0%（最低の1円）" : `${fmt(roundTo(r.ratio * 100, 1), 1)}%`}</dd><dt>経過年数／耐用年数</dt><dd>${ym(r.elapsedMonths)}／${r.lifeYears}年</dd>`
    : `<dt>借主の負担割合</dt><dd>100%（経過年数を考えない）</dd>`;
  setHTML(
    "r-detail",
    `<p class="note">国のガイドラインの考え方で出した目安です。実際の額は、契約の内容（特約）と貸主との話し合いで変わります。</p>` +
      `<dl><dt>張替え・補修の費用（全額）</dt><dd>${fmt(r.total)} 円</dd>${age}<dt>貸主の負担の目安</dt><dd>${fmt(r.owner)} 円</dd></dl>` +
      (r.ageUsed && !isBuilding && !(num("before") > 0) && !r.expired ? `<p class="note">入居したときに新品だったとして計算しています。古かった場合、負担はもっと小さくなります。</p>` : "") +
      (part === "cloth" ? `<p class="note">傷のない面まで張り替える費用は、たばこのヤニなどで部屋全体が傷んだ場合を除いて、量に入れません。</p>` : "") +
      (r.expired ? `<p class="note">耐用年数を過ぎていても、わざと付けた落書きを消す費用などは、借主の負担になることがあります。</p>` : "")
  );
}

live(form, update, {}, { price: 100 });
