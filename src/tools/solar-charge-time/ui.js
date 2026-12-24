import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { WEATHER, ORIENTATION, combinedCoef, chargeAmountWh, solarPower, chargeHours, dailyEnergyWh, chargeDays } from "./calc.js";

// 日射の強い時間帯の換算時間（h/日）の参考値
const PSH_PICKS = [
  { label: "3.4 h＝年平均（天候込み・当サイトが年間値から逆算した目安）", v: 3.4 },
  { label: "5 h＝晴れた日の例（EcoFlow の計算例）", v: 5 },
  { label: "5.5 h＝晴れた日の例（Jackery の計算例）", v: 5.5 },
];

const weatherSel = $("#weather");
const orientSel = $("#orient");
const pshPick = $("#psh-pick");
weatherSel.innerHTML = WEATHER.map((w, i) => `<option value="${i}">${escapeHTML(w.label)}</option>`).join("");
orientSel.innerHTML = ORIENTATION.map((o, i) => `<option value="${i}">${escapeHTML(o.label)}</option>`).join("");
pshPick.innerHTML = `<option value="">選んで入力欄に反映…</option>` + PSH_PICKS.map((p, i) => `<option value="${i}">${escapeHTML(p.label)}</option>`).join("");
pshPick.addEventListener("change", () => {
  if (pshPick.value !== "") {
    $("#psh").value = PSH_PICKS[Number(pshPick.value)].v;
    pshPick.value = "";
    update();
  }
});

const form = $("#calc-form");

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const loss = num("loss") / 100;
  const weather = WEATHER[Number(weatherSel.value)].factor;
  const orient = ORIENTATION[Number(orientSel.value)].factor;
  const coef = combinedCoef(loss, weather, orient);
  setText("coef-note", Number.isFinite(coef) ? `係数 ＝ ${fmt(loss, 2)} × ${fmt(weather, 2)} × ${fmt(orient, 2)} ＝ ${fmt(coef, 3)}（パネルの定格のうち実際に出る割合の目安）` : "損失係数は 1〜100% で入れてください。");

  const limitRaw = num("limit");
  const sp = solarPower(num("rated"), Number.isNaN(num("count")) ? "" : num("count"), coef, Number.isNaN(limitRaw) ? "" : limitRaw);
  const wh = chargeAmountWh(num("cap"), num("from"), num("to"));
  if (!sp.ok || !Number.isFinite(wh)) {
    setText("r-hours", "—");
    setHTML("r-detail", "パネルの定格出力（W）・枚数（1以上）、損失係数（1〜100%）、電源の容量、残量（0〜100%）、入力の上限（空欄か 0 より大きい値）を入れてください。");
    return;
  }
  const hours = chargeHours(wh, sp.usedW);
  const pshRaw = num("psh");
  // 1日の発電量・日数は天気係数を掛けない（日射時間の側に天候が含まれるため）
  const spDaily = solarPower(num("rated"), Number.isNaN(num("count")) ? "" : num("count"), combinedCoef(loss, orient), Number.isNaN(limitRaw) ? "" : limitRaw);
  const daily = spDaily.ok ? dailyEnergyWh(spDaily.usedW, pshRaw) : NaN;
  const days = chargeDays(wh, daily);
  setText("r-hours", wh === 0 ? "0" : fmt(hours, 1));
  const w = num("rated");
  const size = [60, 100, 120, 160, 200, 220, 400].includes(w) ? ` ${w}W` : "";
  // 入力の上限で余るときと、充電に1週間より長くかかるときは、そのパネルをすすめない
  if (wh > 0 && !sp.limited && !(days > 7)) near({ text: "お持ちの電源の端子と入力電圧（V）に合うか確かめてから：", links: [{ label: `ソーラーパネル${size || "（ポータブル電源用）"}`, q: `ソーラーパネル${size} ポータブル電源` }] });
  let h = `<dl><dt>充電したい量</dt><dd>${fmt(wh, 1)} Wh</dd><dt>パネルの出力（係数あり）</dt><dd>約 ${fmt(sp.panelW, 1)} W</dd><dt>電源に入る電力</dt><dd>約 ${fmt(sp.usedW, 1)} W</dd>`;
  if (Number.isFinite(daily)) {
    h += `<dt>1日の発電量の目安</dt><dd>約 ${fmt(daily)} Wh/日</dd>`;
    if (wh > 0) h += `<dt>充電しきるまで</dt><dd>約 ${fmt(days, 1)} 日分の発電</dd>`;
  }
  h += `</dl>`;
  if (sp.limited) {
    h += `<p class="note">パネルの出力（約 ${fmt(sp.panelW, 1)}W）が電源のソーラー入力の上限を超えているため、超えた約 ${fmt(sp.wastedW, 1)}W は充電に使われない計算です。上限に合わせて、枚数を減らしても充電時間はほぼ同じです。</p>`;
  }
  if (sp.limited || num("count") >= 2) h += `<p><strong>つなぐ前に、合計の電圧が電源の入力電圧の範囲内か、説明書で確かめてください（直列は電圧が足し算になります）。</strong></p>`;
  if (weather !== 1) h += `<p class="note">充電時間は、選んだ天気の強さで発電し続けた場合の時間です。1日の発電量・日数には天気は反映せず、日射時間（下の欄）を使います。</p>`;
  h += `<p class="note">天候・季節・向き・温度で大きく変わる目安です。メーカーの公表時間はテスト条件の値です。</p>`;
  setHTML("r-detail", h);
}

live(form, update);
