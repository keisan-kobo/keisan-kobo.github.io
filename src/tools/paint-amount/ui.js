import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { CAN_SIZES, nearCan, wallArea, paintAmount, cansTable, coverageFromLabel } from "./calc.js";

const form = $("#calc-form");
$("#can-list").innerHTML = CAN_SIZES.map((s) => `<option value="${s}"></option>`).join("");

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const direct = $("#areamode").value === "direct";
  $("#wall-fields").hidden = direct;
  $("#direct-fields").hidden = !direct;
  const deductRaw = $("#deduct").value.trim();
  const area = direct ? num("area") : wallArea({ width: num("width"), height: num("height"), deduct: deductRaw === "" ? 0 : num("deduct") });
  const fromLabel = coverageFromLabel({ areaM2: num("lare"), canL: num("lcan") });
  const coverage = Number.isFinite(fromLabel) ? fromLabel : num("coverage");
  const lossRaw = $("#loss").value.trim();
  const loss = lossRaw === "" ? 0 : num("loss");
  const r = paintAmount({ areaM2: area, coats: num("coats"), coverage, lossPct: loss, canL: num("can") });
  if (!r.ok) {
    setText("r-main", "—");
    setHTML("r-detail", "面積・塗り回数・塗れる面積（0 より大きい数）を入れてください。壁の場合は、塗らない面積が壁の面積より小さい必要があります。");
    setHTML("cans", `<tr><td colspan="4">入力すると表示されます</td></tr>`);
    return;
  }
  setText("r-main", fmt(r.totalL, 2));
  const { can, enough } = nearCan(r.totalL);
  near({ text: enough ? "この量で探すなら：" : `${can}L の缶1つでは足りない量です。${can}L の缶を探すなら：`, links: [{ label: `水性塗料 ${can}L`, q: `水性塗料 ${can}L ${direct ? "" : "屋内 壁"}`.trim() }] });
  let html = `<dl><dt>塗る面積</dt><dd>${fmt(area, 2)} ㎡</dd><dt>ロスなしの量</dt><dd>${fmt(r.netL, 2)} L</dd><dt>1L あたり（1回塗り）</dt><dd>${fmt(coverage, 2)} ㎡/L</dd>`;
  if (r.cans) html += `<dt>${fmt(num("can"), 2)}L の缶</dt><dd>${fmt(r.cans)} 缶（${fmt(r.buyL, 2)} L、余り約 ${fmt(r.leftL, 2)} L）</dd>`;
  html += `</dl><p class="small">缶の表示や下地で変わる目安です。</p>`;
  setHTML("r-detail", html);
  setHTML(
    "cans",
    cansTable(r.totalL)
      .map((c) => `<tr><td>${fmt(c.size, 1)} L</td><td class="num">${fmt(c.cans)} 缶</td><td class="num">${fmt(c.buyL, 1)} L</td><td class="num">${fmt(c.leftL, 2)} L</td></tr>`)
      .join("")
  );
}

live(form, update);
