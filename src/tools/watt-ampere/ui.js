import { num, fmt, live, setText, setHTML, $ } from "/assets/common.js";
import { convert, displayDigits } from "./calc.js";

const form = $("#calc-form");

function update() {
  const mode = $("#mode").value;
  const custom = num("vcustom");
  const volts = Number.isFinite(custom) && custom > 0 ? custom : Number($("#volts").value);
  const isW = mode === "w2a";
  setText("value-label", isW ? "消費電力" : "電流");
  setText("value-unit", isW ? "W" : "A");
  const pfRaw = num("pf");
  const pf = Number.isNaN(pfRaw) ? ($("#pf").value.trim() === "" ? 1 : NaN) : pfRaw;
  const r = convert({ mode, volts, value: num("value"), pf });
  setText("r-label", isW ? "電流（目安）" : "消費電力（目安）");
  setText("r-unit", isW ? "A" : "W");
  if (!r.ok) {
    setText("r-main", "—");
    const msg = { value: "値を 0 より大きい数で入れてください。", pf: "力率は 0 より大きく 1 以下で入れてください。", volts: "電圧を確認してください。" };
    setHTML("r-detail", msg[r.error] || "入力を確認してください。");
    return;
  }
  const main = isW ? r.amps : r.watts;
  setText("r-main", fmt(main, displayDigits(main)));
  const f = (x) => fmt(x, displayDigits(x));
  const pfShown = pf === 1 ? "1（既定）" : fmt(pf, 3);
  let html = `<dl><dt>消費電力（有効電力）</dt><dd>${f(r.watts)} W（${f(r.kw)} kW）</dd><dt>電流</dt><dd>${f(r.amps)} A</dd><dt>皮相電力</dt><dd>${f(r.va)} VA（${f(r.kva)} kVA）</dd><dt>計算に使った値</dt><dd>電圧 ${fmt(volts, 2)} V、力率 ${pfShown}</dd></dl>`;
  if (volts === 100 && r.amps > 15) html += `<p><strong>一般のコンセント・タップは15A（1500W）までです。</strong>これを超える機器は、1つのコンセントでは使えません。</p>`;
  html += `<p class="small">機種や運転状態で変わる目安です。本体ラベルの値を優先してください。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
