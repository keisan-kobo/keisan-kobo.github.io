import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { feeFromPrice, priceFromNet } from "./calc.js";

const form = $("#calc-form");
const val = (id) => {
  const n = num(id);
  return Number.isNaN(n) ? "" : n;
};

function update() {
  const mode = form.querySelector('input[name="mode"]:checked').value;
  $("#mode-fwd").style.display = mode === "fwd" ? "" : "none";
  $("#mode-rev").style.display = mode === "rev" ? "" : "none";
  if (mode === "fwd") {
    setText("r-title", "手取り額の目安");
    const r = feeFromPrice(val("price"));
    if (!r.valid) {
      setText("r-main", "—");
      setHTML("r-detail", escapeHTML(r.reason));
      return;
    }
    setText("r-main", fmt(r.net));
    setHTML(
      "r-detail",
      `<dl><dt>販売価格</dt><dd>${fmt(r.price)} 円</dd><dt>サービス利用料</dt><dd>${fmt(r.fee)} 円（価格の ${fmt(r.ratio * 100, 1)}%）</dd><dt>手取り</dt><dd>${fmt(r.net)} 円</dd></dl>` +
        `<p class="note">${r.price === 0 ? "価格 0 円は手数料 0 円として計算しています。" : "5.6%＋45円、小数点以下切り上げ（2026-12-02 確認）。振込手数料は含みません。"}${r.negative ? "手数料が価格を上回っています。" : ""}</p>`
    );
  } else {
    setText("r-title", "必要な販売価格の目安");
    const r = priceFromNet(val("target"));
    if (!r.valid) {
      setText("r-main", "—");
      setHTML("r-detail", escapeHTML(r.reason));
      return;
    }
    setText("r-main", fmt(r.price));
    setHTML(
      "r-detail",
      `<dl><dt>受け取りたい額</dt><dd>${fmt(r.target)} 円</dd><dt>販売価格</dt><dd>${fmt(r.price)} 円</dd><dt>サービス利用料</dt><dd>${fmt(r.fee)} 円</dd><dt>手取り</dt><dd>${fmt(r.net)} 円</dd></dl>` +
        `<p class="note">手取りが指定額以上になる最小の価格です。</p>`
    );
  }
}

live(form, update);
