import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { PURPOSES, MHLW, OFFICE_DESK_CM, deskPlan, standingDeskTop, monitorTopMax, validHeight, deskShop } from "./calc.js";

const form = $("#calc-form");

$("#purpose").innerHTML = Object.entries(PURPOSES)
  .map(([k, p]) => `<option value="${k}">${escapeHTML(p.label)}</option>`)
  .join("");

const cm = (x, d = 1) => `${fmt(x, d)} cm`;
const range = (a, b) => (Math.abs(a - b) < 0.05 ? cm(a) : `${fmt(a, 1)}〜${fmt(b, 1)} cm`);
const orBlank = (n) => (Number.isNaN(n) ? "" : n);

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const height = num("height");
  const r = deskPlan({
    height,
    sitting: orBlank(num("sitting")),
    lowerLeg: orBlank(num("leg")),
    shoe: orBlank(num("shoe")),
    purpose: $("#purpose").value,
    deskHeight: orBlank(num("desk")),
  });

  if (!r.valid) {
    setText("r-desk", "—");
    setText("r-seat", "—");
    setHTML(
      "r-detail",
      !validHeight(height)
        ? "身長（100〜230cm）を入れてください。"
        : "入力を確認してください。座高・下腿高は身長に近すぎる／離れすぎる値、靴底は 0〜10cm、机の高さは 40〜130cm の範囲で入れてください。"
    );
  } else {
    setText("r-desk", range(r.deskMin, r.deskMax).replace(" cm", ""));
    setText("r-seat", cm(r.seat).replace(" cm", ""));
    // 手持ちの机が合うなら出さない。高すぎる机には、足台を先に出す
    const standing = { label: "昇降デスク（電動）", q: "昇降デスク 電動" };
    const buy = deskShop(r);
    const need = `高さを変えられる机なら（いちばん低くして${fmt(Math.floor(r.deskMax))}cm以下になる機種）：`;
    if (buy.footrest) near({ text: buy.standing ? `足元で合わせるなら（昇降デスクは、いちばん低くして${fmt(Math.floor(r.deskMax))}cm以下になる機種）：` : "足元で合わせるなら：", links: [{ label: "フットレスト", q: "フットレスト デスク 足置き" }, ...(buy.standing ? [standing] : [])] });
    else if (buy.standing) near({ text: need, links: [standing] });
    let h = `<dl><dt>座面の高さ（下腿高${r.shoe > 0 ? "＋靴底" : ""}）</dt><dd>${cm(r.seat)}</dd>`;
    h += `<dt>差尺（座面から天板まで）</dt><dd>${range(r.diffMin, r.diffMax)}</dd>`;
    h += `<dt>座高</dt><dd>${cm(r.sitting)}（${r.sittingEstimated ? "身長 × 0.53 の推定" : "入力値"}）</dd>`;
    h += `<dt>下腿高</dt><dd>${cm(r.lowerLeg)}（${r.lowerLegEstimated ? "身長 × 0.25 の推定" : "入力値"}）</dd></dl>`;
    h += `<p class="note">厚生労働省の解説では、椅子の座面の高さは ${MHLW.seat.min}〜${MHLW.seat.max}cm 程度（座って、クッションが2〜3cm 縮んだ状態）で調整できることが望ましいとされています。`;
    h += r.seatInMhlwRange ? "今回の座面の高さはこの範囲内です。" : "今回の座面の高さはこの範囲の外です。椅子の調整範囲やフットレストを確認してください。";
    h += `</p>`;
    h += `<p class="note">厚生労働省の解説では、高さを調整できない机は ${MHLW.deskFixed.min}〜${MHLW.deskFixed.max}cm 程度、調整できる机は ${MHLW.deskAdjustable.min}〜${MHLW.deskAdjustable.max}cm 程度の範囲が望ましいとされています（日本オフィス家具協会は事務机 ${OFFICE_DESK_CM}cm を推奨）。</p>`;
    if (r.desk) {
      const d = r.desk;
      h += `<dl><dt>手持ちの机 ${cm(d.height)} に合う座面</dt><dd>${cm(d.seatNeeded)}</dd>`;
      if (d.footrest >= 0.5) h += `<dt>足が床に着かないぶん</dt><dd>フットレストの高さ 約 ${cm(d.footrest)}</dd>`;
      h += `</dl>`;
      if (d.tooLow) h += `<p class="note">この机は低めです。座面を下げると膝が上がるので、机を高くできるか確認してください。</p>`;
      else if (d.footrest < 0.5) h += `<p class="note">この机の高さは、上の計算結果とほぼ合っています。</p>`;
    }
    setHTML("r-detail", h);
  }

  // 立ち作業
  const top = standingDeskTop(num("elbow"));
  setHTML(
    "stand-detail",
    Number.isFinite(top)
      ? `<dl><dt>立って使う天板の高さの目安</dt><dd>${cm(top)}（立ったときの肘の高さ）</dd></dl><p class="note">肘の高さなら、キーボードを打つときの上腕と前腕の角度は 90度になります（厚生労働省の解説では 90度以上が好ましい姿勢）。靴を履いて使うなら、靴を履いた状態で測ってください。</p>`
      : "立ったときの肘の高さ（床から、60〜150cm）を入れると表示されます。"
  );

  // モニター
  const eye = monitorTopMax(num("eye"));
  setHTML(
    "mon-detail",
    Number.isFinite(eye)
      ? `<dl><dt>ディスプレイ画面の上端</dt><dd>${cm(eye)} 以下（目の高さとほぼ同じか、やや下）</dd></dl>`
      : "座ったときの目の高さ（床から、80〜150cm）を入れると表示されます。"
  );
}

live(form, update);
live($("#stand-form"), update);
live($("#mon-form"), update);
