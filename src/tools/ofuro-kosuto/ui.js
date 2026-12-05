import { num, fmt, live, setText, setHTML, escapeHTML, $, $$ } from "/assets/common.js";
import { bathCost, DEFAULTS, SOURCES, roundTo } from "./calc.js";

const form = $("#calc-form");
const v = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

let lastSrc = "citygas";

function applySource(src) {
  // 熱源に合わせて、関係する入力欄だけ見せる
  for (const el of $$("[data-src]", form)) {
    el.style.display = el.dataset.src.split(" ").includes(src) ? "" : "none";
  }
  // 効率の初期値は熱源ごとに違う（目安・仮定）。切り替えたときだけ入れ替える
  if (src !== lastSrc && DEFAULTS.eff[src] !== undefined) {
    $("#eff").value = DEFAULTS.eff[src];
  }
  const hint = {
    citygas: "ガス給湯器の初期値 80% は目安（仮定）。高効率型は高くなります。機種の仕様で書き換えてください",
    lpg: "ガス給湯器の初期値 80% は目安（仮定）。高効率型は高くなります。機種の仕様で書き換えてください",
    denki: "電気温水器は電気がほぼ熱になるとして 100% を初期値にした目安（仮定）。タンクからの放熱は含みません",
  }[src];
  if (hint) setText("eff-hint", hint);
  lastSrc = src;
}

$("#calc-form").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-wp]");
  if (!b) return;
  $("#wp").value = b.dataset.wp;
  update();
});

const yenR = (n) => fmt(roundTo(n, 0)) + " 円";

function update() {
  const src = form.querySelector('input[name="src"]:checked').value;
  applySource(src);
  const r = bathCost({
    source: src,
    volumeL: v("vol"),
    waterTemp: v("wt"),
    hotTemp: v("ht"),
    eff: v("eff"),
    cop: v("cop"),
    gasPrice: v("gp"),
    gasHeat: v("gh"),
    lpgPrice: v("lp"),
    lpgKgPerM3: v("lk"),
    lpgHeatMjKg: v("lh"),
    elecPrice: v("ep"),
    waterPrice: v("wp"),
    reheatRise: v("rr"),
    showerLpm: v("slpm"),
    showerMin: v("smin"),
    showerTemp: v("st"),
    times: v("times"),
  });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", escapeHTML(r.reason));
    return;
  }
  const name = SOURCES.find((s) => s.key === src).name;
  const energyLabel = r.unit === "m³" ? `${name}代` : "電気代";
  const used = r.unit === "m³" ? `${fmt(roundTo(r.usedTotal, 2), 2)} m³` : `${fmt(roundTo(r.usedTotal, 2), 2)} kWh`;
  setText("r-main", r.total === null ? fmt(roundTo(r.energyTotal, 0)) : fmt(roundTo(r.total, 0)));
  const parts = [
    `<dt>${energyLabel}（風呂のお湯）</dt><dd>約 ${yenR(r.energyBath)}（熱量 ${fmt(roundTo(r.kjBath, 0))} kJ ≒ ${fmt(roundTo(r.kwhBath, 2), 2)} kWh）</dd>`,
  ];
  if (r.kjReheat > 0) parts.push(`<dt>${energyLabel}（追い焚き）</dt><dd>約 ${yenR(r.energyReheat)}</dd>`);
  if (r.kjShower > 0) parts.push(`<dt>${energyLabel}（シャワー）</dt><dd>約 ${yenR(r.energyShower)}</dd>`);
  parts.push(`<dt>${energyLabel} 合計</dt><dd>約 ${yenR(r.energyTotal)}（使用量 約 ${used}）</dd>`);
  if (r.hasWater) {
    parts.push(`<dt>水道代（風呂 ${fmt(roundTo(r.bathWaterM3 * 1000, 0))}L）</dt><dd>約 ${yenR(r.waterBath)}</dd>`);
    if (r.showerWaterM3 > 0) parts.push(`<dt>水道代（シャワー ${fmt(roundTo(r.showerWaterM3 * 1000, 0))}L）</dt><dd>約 ${yenR(r.waterShower)}</dd>`);
    parts.push(`<dt>1回の合計</dt><dd>約 ${yenR(r.total)}</dd>`);
    parts.push(`<dt>1か月（${fmt(r.times)}回）</dt><dd>約 ${yenR(r.month)}</dd>`);
  } else {
    parts.push(`<dt>水道代</dt><dd>水道料金（円/m³）を入れると足します</dd>`);
    parts.push(`<dt>1か月（${fmt(r.times)}回、${energyLabel}のみ）</dt><dd>約 ${yenR(r.monthEnergy)}</dd>`);
  }
  setHTML("r-detail", `<dl>${parts.join("")}</dl><p class="note">放熱や保温のロスは含めない目安です。効率・COP・単価は入力値のとおりに計算しています（初期値の給湯器効率 80%・COP 3 などは目安の仮定です）。</p>`);
}

live(form, update);
