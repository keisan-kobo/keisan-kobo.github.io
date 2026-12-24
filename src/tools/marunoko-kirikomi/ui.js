import { num, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { marunoko, cellText, mm } from "./calc.js";

const form = $("#calc-form");
for (const b of document.querySelectorAll("[data-thick]"))
  b.addEventListener("click", () => {
    $("#thick").value = b.dataset.thick;
    update();
  });

// 直角の深さのまま45°を見て「届く」と取り違えないよう、角度を変えたら消す
$("#angle").addEventListener("change", () => ($("#own").value = ""));

const WORD = {
  ok: "計算上は1回で届く",
  zero: "計算上は届くが余りなし。切り残しやすい",
  no: "この深さの機種では1回で切れない",
};

const SHOP = { 57: "丸ノコ 165mm", 66: "丸ノコ 165mm 深切り", 68: "丸ノコ 190mm" };

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const angle = Number($("#angle").value);
  const thick = num("thick");
  const o = $("#own");
  const blank = o.value.trim() === "" && !o.validity.badInput;
  setText("own-label", `自分の機種の、${angle === 90 ? "直角（90°）" : "45°"}の最大切込み深さ（なくてもよい）`);
  const r = marunoko({ thick, angle, own: blank ? "" : num("own") });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  // 余りのあるクラスだけ。57mm で足りるなら、それだけを出す。自分の機種で届くときと、どれも届かないときは出さない
  const ok = r.classes.filter((c) => c.state === "ok").map((c) => c.id);
  const ids = ok.includes("57") ? ["57"] : ok;
  if (ids.length && r.own?.state !== "ok") near({ links: ids.map((id) => ({ label: SHOP[id], q: SHOP[id] })) });
  const what = `厚さ${mm(thick)}mm・${angle === 90 ? "直角（90°）" : "刃の傾き45°"}`;
  if (r.own) {
    setText("r-title", `${what}：自分の機種（深さ${mm(r.own.depth)}mm）では`);
    setText("r-main", r.own.state === "ok" ? `計算上は届く（余り${mm(r.own.margin)}mm）` : r.own.state === "zero" ? "届くが余りなし" : "1回で切れない");
  } else {
    setText("r-title", `${what}で切るのに足りる深さは`);
    setText("r-main", r.okNames.length === 3 ? "3つのクラスとも届く" : r.okNames.length ? `${r.okNames.join(" か ")} のクラス` : r.zeroNames.length ? "余りなし。切り残しやすい" : "1回で切れない");
  }
  const unit = "<p><strong>厚さの単位は mm です。</strong>3.8cm なら 38、8.9cm なら 89 と入れてください。</p>";
  let html = (thick < 10 ? unit : "") + "<dl>";
  for (const c of r.classes) html += `<dt>${c.name}<br><span class="small">${c.blade}</span></dt><dd>${cellText(c)}<br><span class="small">${WORD[c.state]}</span></dd>`;
  html += "</dl>";
  const none = r.own ? r.own.state === "no" : !r.okNames.length && !r.zeroNames.length;
  if (r.own?.state === "zero") html += `<p>${WORD.zero}です。</p>`;
  if (none) html += "<p>1回で切れません。取扱説明書に従い、無理に切らないでください。</p>";
  if (thick > 300) html += unit;
  html += `<p class="note">「余り」は、刃をそれだけ下に出すという意味ではありません。切る前に、取扱説明書に従って、深さを材の厚さに合わせて浅くしてください。仕様の数字だけの比べです。刃の減り、材のそりや厚さのばらつきで、実際に切れる深さは変わります。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
