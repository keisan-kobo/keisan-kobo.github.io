import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { curtain } from "./calc.js";

const form = $("#calc-form");
const f = (n) => fmt(Math.round(n * 10) / 10, 1);

const shop = (label, q) => near({ text: "この大きさで探すなら（高層の住まいは防炎の表示を確認）：", links: [{ label, q }] });
const order = () => shop("オーダーカーテン", "オーダーカーテン 1cm単位");

function update() {
  const type = $("#type").value;
  const koshi = type === "koshi";
  setText("h-label", koshi ? "ランナーの下から窓枠の下までの長さ" : "ランナーの下から床までの長さ");
  const height = num("height");
  const r = curtain({ type, rail: num("rail"), height, ease: Number($("#ease").value) });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    near(null);
    return;
  }
  const goal = koshi ? `${f(r.lo)}〜${f(r.hi)}cm` : `${f(r.lo)}cm`;
  const where = koshi ? "窓枠の下" : "床";
  const gap = (d) =>
    koshi ? (d >= 0 ? `窓枠の下より${f(d)}cm長い` : `窓枠の下より${f(-d)}cm短い`) : d > 0 ? `床に${f(d)}cm引きずる` : d === 0 ? "床にちょうど付く" : `床から${f(-d)}cm上`;
  let html = "<dl>";
  if (r.width === null) {
    setText("r-title", "幅が、既製の2枚では足りません");
    setText("r-main", "オーダー");
    html += `<dt>必要な幅（左右の合計）</dt><dd>約${f(r.need)}cm</dd><dt>丈の目標</dt><dd>${goal}</dd></dl>
<p>ニトリの既製の基本サイズは、幅150cmを2枚で合計300cmまでです。</p>`;
    order();
  } else {
    const n = r.panels === 1 ? "1枚" : "2枚";
    if (r.fit !== null) {
      setText("r-title", "買うカーテン（ニトリの既製の基本サイズ）");
      setText("r-main", `幅${r.width}×丈${r.fit}cmを${n}`);
      shop(`カーテン 幅${r.width}×丈${r.fit}cm`, `カーテン ${r.width}×${r.fit} ${r.panels === 2 ? "2枚組" : "1枚"}`);
    } else {
      setText("r-title", `幅は${r.width}cmを${n}。丈は、`);
      setText("r-main", "合う既製サイズなし");
      order();
    }
    html += `<dt>幅</dt><dd>1枚の幅が${r.width}cm${r.panels === 2 ? `、2枚の合計で${r.total}cm` : "（片開き）"}<br><span class="small">必要な幅は合計で約${f(r.need)}cm</span></dd>
<dt>丈の目標</dt><dd>${goal}</dd>`;
    if (r.fit !== null) html += `<dt>丈${r.fit}cmにすると</dt><dd>${gap(r.fitDiff)}</dd>`;
    else {
      html += `<dt>短いほう</dt><dd>${r.shorter ? `丈${r.shorter.len}cm（${gap(r.shorter.diff)}）` : "なし"}</dd>
<dt>長いほう</dt><dd>${r.longer ? `丈${r.longer.len}cm（${gap(r.longer.diff)}）` : "なし"}</dd>`;
    }
    html += "</dl>";
    if (r.panels === 2) html += `<p><strong>幅${r.width}cmは、1枚の幅です。</strong>「2枚組」と書かれた商品なら1組、1枚売りなら2枚買います。</p>`;
    else html += "<p>1枚を片側に寄せて開ける形です。左右に開けたいときは、幅100cmを2枚にします。</p>";
    if (r.fit === null) {
      const small = (x) => x && Math.min(Math.abs(x.len - r.lo), Math.abs(x.len - r.hi)) <= 2;
      if (!r.longer) html += "<p>足りる丈の既製サイズがありません。1cm単位で作れるオーダーにします。</p>";
      else if (!koshi) html += "<p>長いほうは床に付くので、そのままではすすめません。長いほうを買ってすそ上げするか、1cm単位で作れるオーダーにします。</p>";
      else html += "<p>長いほうは、床や家具に当たらないか測ってください。当たるなら、すそ上げかオーダーにします。</p>";
      if (r.shorter) {
        if (!koshi) html += "<p>短いほうは、床とのすき間が気にならなければ使えます。</p>";
        else if (r.shorter.diff < 0) html += "<p>短いほうは窓枠に届かず、下が開きます。</p>";
        else html += "<p>短いほうは、目安の15cmより重なりが少なくなります。</p>";
      }
      if (small(r.shorter) || small(r.longer)) html += "<p>目標との差が1〜2cmなら、付属のアジャスターフックで合わせられる商品もあります。何cm動くかは商品ごとに違うので、オーダーの前に確かめてください。</p>";
    }
    if (r.panels === 2 && r.total / num("rail") >= 1.25) html += `<p>レールの幅に比べて、${f(r.total - r.need)}cmほど幅が余ります。閉めたときに、ひだが多めに寄ります。</p>`;
  }
  html += `<p class="note">高さ31m超（およそ11階建て以上）のマンションは、何階の部屋でも「防炎」の表示があるカーテンが必要です。</p>`;
  html += `<p class="note">ニトリの既製の基本サイズで選んでいます。ほかの店や、同じ店でも商品によって大きさは違うので、買う商品のサイズを見てください。丈は${where}までの長さから計算しています。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
