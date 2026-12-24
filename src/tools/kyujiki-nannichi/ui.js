import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { kyujiki, daysText, perLiter } from "./calc.js";

const form = $("#calc-form");
const g = (n) => fmt(Math.round(n * 10) / 10, 1);

const NEKO = "https://neko-kaden-lab.github.io/articles/";

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const mode = $("#mode").value;
  $("#box-l").hidden = mode !== "l";
  $("#box-kg").hidden = mode !== "kg";
  const cup = $("#cup-g");
  const cupBlank = cup.value.trim() === "" && !cup.validity.badInput;
  // カップで量った数字があれば、そちらを使う
  const gPerL = cupBlank ? num("g-per-l") : num("cup-g") > 0 && num("cup-ml") > 0 ? perLiter(num("cup-g"), num("cup-ml")) : NaN;
  $("#box-example").hidden = !cupBlank;
  const r = kyujiki({ mode, tank: num(mode === "l" ? "tank-l" : "tank-kg"), gPerL, perCat: num("per-cat"), cats: num("cats"), meals: num("meals"), step: num("step") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(mode === "l" && !cupBlank && !(gPerL > 0) ? "カップの容量と、カップ1杯の重さを、0より大きい数で入れてください。" : r.reason)}</p>`);
    return;
  }
  setText("r-main", daysText(r.days));
  // 1日分も入らない・1回の量が最小より少ないときは、自動給餌器をすすめない
  if (r.days >= 1 && r.down > 0) near({
    links: [{ label: "猫 自動給餌器", q: "猫 自動給餌器" }],
    page: num("cats") > 1 ? { label: "2匹以上の自動給餌器の選び方", url: `${NEKO}neko-jidou-kyujiki-tatougai/` } : { label: "猫の自動給餌器の比較", url: `${NEKO}neko-jidou-kyujiki-hikaku/` },
  });
  let html = `<dl><dt>タンクに入るフード</dt><dd>約${fmt(Math.round(r.totalG))}g${mode === "l" ? `（1L 約${fmt(Math.round(gPerL))}g${cupBlank ? "の例で計算。フードを量ると変わります" : "で計算"}）` : ""}</dd>
<dt>1日に減る量</dt><dd>${g(r.dayG)}g</dd>
<dt>給餌器が1回に出す量${num("cats") > 1 ? `（${num("cats")}匹の合計）` : ""}</dt><dd>${g(r.mealG)}g × ${num("meals")}回</dd></dl>`;
  const step = g(num("step"));
  if (r.fit) html += `<p>1回の量は、${step}g刻みで割り切れます。実際に出る重さはフードで変わるので、量って確かめてください。</p>`;
  else if (r.down === 0) html += `<p>1回の量が、出せる最小の${step}gより少ないので、この回数では合いません。回数を減らすと合うことがあります。</p>`;
  else {
    html += `<p>1回の量は、${step}g刻みではちょうどになりません。</p><ul>`;
    html += `<li>毎回 ${g(r.down)}g：1日に ${g(r.short)}g 足りない</li>`;
    html += `<li>毎回 ${g(r.up)}g：1日に ${g(r.over)}g 多い</li></ul>`;
    if (r.spread) html += "<p>回ごとに量を変えられる機種なら、1日の合計はちょうどにできます。</p>";
  }
  if (mode === "l" && (gPerL < 200 || gPerL > 800)) html += "<p>フード1Lの重さが、例（330〜500g）から大きく離れています。カップの容量と重さを確かめてください。</p>";
  html += `<p class="note"><strong>留守にできる日数ではありません。</strong>フードの量だけの計算です。湿気、詰まり、停電、水とトイレは入っていません。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
