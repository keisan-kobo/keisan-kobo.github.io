import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { ASPECTS, DIAG_MIN_INCH, DIAG_MAX_INCH, MIN_VIEW_DISTANCE_CM, screenSize, pixelDensity, ratioOfResolution, inchToCm, cmToInch, soldMonitor } from "./calc.js";

const form = $("#calc-form");
$("#aspect").innerHTML =
  ASPECTS.map((x) => `<option value="${x.key}">${escapeHTML(x.label)}</option>`).join("") +
  `<option value="res">解像度の比率を使う（下の解像度から）</option>`;

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const unit = $("#unit").value;
  const d = num("diag");
  const diagInch = unit === "cm" ? cmToInch(d) : d;
  const resW = num("resw");
  const resH = num("resh");
  let a, b, aspectNote = "";
  if ($("#aspect").value === "res") {
    const r = ratioOfResolution(resW, resH);
    a = r ? r.a : NaN;
    b = r ? r.b : NaN;
    if (r) aspectNote = `解像度の比率 ${r.a}:${r.b} で計算`;
  } else {
    const x = ASPECTS.find((y) => y.key === $("#aspect").value);
    a = x.a;
    b = x.b;
  }
  const s = screenSize(diagInch, a, b);
  if (!s.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `対角は ${DIAG_MIN_INCH}〜${DIAG_MAX_INCH}インチ（${fmt(inchToCm(DIAG_MIN_INCH), 1)}〜${fmt(inchToCm(DIAG_MAX_INCH))}cm）の範囲で入れてください。「解像度の比率を使う」のときは整数の解像度が必要です。`);
    return;
  }
  setText("r-main", `${fmt(s.widthCm, 1)} × ${fmt(s.heightCm, 1)}`);
  const m = soldMonitor(diagInch, a, b);
  if (m) near({ links: [{ label: `${m.word}${m.inch}インチ モニター`, q: `${m.word}モニター ${m.inch}インチ` }] });
  let html = `<dl><dt>画面の幅 × 高さ</dt><dd>${fmt(s.widthCm, 1)} cm × ${fmt(s.heightCm, 1)} cm</dd><dt>対角</dt><dd>${fmt(diagInch, 1)} インチ ＝ ${fmt(s.diagCm, 1)} cm</dd>`;
  const p = pixelDensity(resW, resH, diagInch);
  if (p.valid) html += `<dt>画素密度（${resW}×${resH} の場合）</dt><dd>約 ${fmt(p.ppi, 1)} ppi（ドットピッチ約 ${fmt(p.pitchMm, 3)} mm）</dd>`;
  html += `<dt>視距離の目安</dt><dd>${MIN_VIEW_DISTANCE_CM}cm 以上（厚生労働省のガイドライン解説）</dd></dl>`;
  html += `<p class="note">${aspectNote ? escapeHTML(aspectNote) + "。" : ""}画面の表示部分の寸法です。外枠（ベゼル）やスタンドを含む本体の幅・高さは、これより大きくなります。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
