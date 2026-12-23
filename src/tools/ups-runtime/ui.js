import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { ratedWatts, batteryWh, runtimeMinutes, requiredWh, formatMinutes } from "./calc.js";

const form = $("#calc-form");
const modeSel = $("#rated-mode");

function pct(id) {
  const v = num(id);
  return Number.isFinite(v) ? v / 100 : NaN;
}

// 売り場でよく見る VA の区切り。機器の合計が定格の80%に収まる、いちばん小さいもの
const VAS = [550, 750, 1000, 1200, 1500];
const ups = (va) => ({ label: `UPS ${va}VA`, q: `UPS 無停電電源装置 ${va}VA` });

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const byVa = modeSel.value === "va";
  $("#mode-w").hidden = byVa;
  $("#mode-va").hidden = !byVa;

  const rated = byVa ? ratedWatts(num("va"), num("pf")) : num("ratedw");
  const ratedW = Number.isFinite(rated) && rated > 0 ? rated : NaN;
  const wh = batteryWh({ wh: num("bwh"), volt: num("bv"), ah: num("bah"), count: num("bc") });
  const loadW = num("load");
  const usable = pct("usable");
  const efficiency = pct("eff");
  const health = Number($("#health").value) / 100;

  const r = runtimeMinutes({ batteryWh: wh, loadW, usable, efficiency, health, ratedW });
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", r.reason);
  } else {
    setText("r-main", "約 " + formatMinutes(r.minutes));
    if (r.overloaded || r.loadRatio >= 0.8) {
      const pf = byVa ? num("pf") : 0.6;
      const va = VAS.find((x) => x * pf * 0.8 >= loadW - 1e-9);
      if (va) near({ text: "機器の合計に合う大きさ：", links: [ups(va)] });
    } else near({ text: "UPSを探すなら：", links: [byVa && VAS.includes(num("va")) ? ups(num("va")) : { label: "UPS（無停電電源装置）", q: "UPS 無停電電源装置" }] });
    let html = `<dl><dt>バッテリー容量</dt><dd>${fmt(wh, 1)} Wh</dd>`;
    if (Number.isFinite(ratedW)) {
      html += `<dt>定格出力</dt><dd>${fmt(ratedW, 0)} W（負荷は ${fmt(r.loadRatio * 100, 0)}%）</dd>`;
    }
    html += `</dl>`;
    if (r.overloaded) {
      html += `<p><strong>警告：接続機器の合計（${fmt(loadW, 0)} W）が UPS の定格出力（${fmt(ratedW, 0)} W）を超えています。</strong>このままでは使えません。機器を減らすか、定格の大きい UPS を選んでください。</p>`;
    } else if (r.loadRatio >= 0.8) {
      html += `<p>負荷が定格の 80% 以上です。余裕を持たせるなら、定格の大きい UPS も検討してください。</p>`;
    }
    setHTML("r-detail", html);
  }

  const need = requiredWh({ loadW, minutes: num("target"), usable, efficiency, health });
  if (!Number.isFinite(need)) {
    setHTML("t-detail", "合計 W と、持たせたい時間を入れてください。");
  } else {
    setHTML(
      "t-detail",
      `<dl><dt>必要なバッテリー容量</dt><dd>約 ${fmt(Math.ceil(Math.round(need * 1e6) / 1e6), 0)} Wh 以上</dd></dl>` +
        `<p class="small">上の係数（使える割合・効率・状態）を見込んだ目安です。実際の UPS はメーカーの表で確認してください。</p>`
    );
  }
}

live(form, update);
live($("#t-form"), update);
