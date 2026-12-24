import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { ratedWatts, batteryWh, runtimeMinutes, requiredWh, formatMinutes, VAS, fitVa } from "./calc.js";

const form = $("#calc-form");
const modeSel = $("#rated-mode");

function pct(id) {
  const v = num(id);
  return Number.isFinite(v) ? v / 100 : NaN;
}

const SINE = "パソコンやNASには正弦波出力の物を：";
const ups = (va) => ({ label: `UPS ${va}VA`, q: `UPS 無停電電源装置 ${va}VA 正弦波` });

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
    setText("r-main", "約 " + formatMinutes(r.minutes) + "（計算上）");
    const va = fitVa(loadW, byVa ? num("pf") : 0.6);
    // 売り場の大きさに収まらない合計のときは、何も出さない
    if (!va) near(null);
    else if (!(r.loadRatio < 0.8)) near({ text: "機器の合計に合う大きさ。" + SINE, links: [ups(va)] });
    else near({ text: "UPSを探すなら、" + SINE, links: [byVa && VAS.includes(num("va")) && num("va") >= va ? ups(num("va")) : { label: "UPS（無停電電源装置）", q: "UPS 無停電電源装置 正弦波" }] });
    let html = `<p>この式の目安は、メーカーのバックアップ時間表より長く出ることがあります（重い負荷では2倍以上の例もあります）。シャットダウンまでの時間は、買う機種の表で決めてください。</p><dl><dt>バッテリー容量</dt><dd>${fmt(wh, 1)} Wh</dd>`;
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
