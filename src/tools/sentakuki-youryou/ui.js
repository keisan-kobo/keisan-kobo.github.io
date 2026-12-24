import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { washer } from "./calc.js";

const form = $("#calc-form");
const f = (n) => fmt(Math.round(n * 10) / 10, 1);

const shop = (label) => near({ links: [{ label, q: label }] });

function update() {
  const people = num("people");
  const times = num("times");
  const extraBlank = $("#extra").value.trim() === "" && !$("#extra").validity.badInput;
  const extra = extraBlank ? 0 : num("extra");
  const r = washer({ people, times, extra, blanket: $("#blanket").checked });
  if (!r.valid) {
    setText("r-title", "結果");
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    near(null);
    return;
  }
  setText("r-title", `${people}人で、週に${times}回まわすなら`);
  setText("r-main", r.size ? `${r.size}kg以上` : `週${r.enough}回に増やす`);
  // 12kgでも1日に2回より多くまわす量なら、すすめる物がない
  if (r.size || r.enough <= 14) shop(r.size ? `洗濯機 ${r.size}kg` : "洗濯機 12kg");
  else near(null);
  let html = `<dl><dt>1回に洗う量</dt><dd>約${f(r.load)}kg<br><span class="small">洗濯物 約${f(r.clothes)}kg${extra ? ` ＋ 余裕 ${f(extra)}kg` : ""}</span></dd>
<dt>1週間の洗濯物</dt><dd>約${f(r.week)}kg</dd></dl>`;
  if (!r.size) html += `<p>1回の量が12kgを超えます。週${r.enough}回まわせば、12kgの洗濯機で1回に約${f(r.week / r.enough + extra)}kgになります。${r.enough > 7 ? "1日に2回以上まわす日があります。" : ""}</p>`;
  else if (r.byBlanket) html += "<p>普段の洗濯物だけなら、もっと小さくても足ります。毛布や敷パッドを洗うため、8kgにしています。</p>";
  if (people === 4 && times === 7 && r.size && r.size < 8) html += "<p><strong>パナソニックは、4人家族で毎日洗うなら8kgをすすめています。</strong>東芝は、4人家族で7kg以上です。</p>";
  if (people === 2 && times <= 2) html += "<p>パナソニックは、2人暮らしで週末のまとめ洗いが多い場合に、8kg以上、できれば10kgをすすめています。何回に分けて洗う想定かは書かれていません。</p>";
  if ($("#blanket").checked) html += "<p>ドラム式は、毛布の大きさや重さによって、別売の洗濯キャップが要る機種があります。仕様で確かめてください。</p>";
  html += "<p>乾燥まで続けて使うなら、乾燥の容量を別に確かめてください。洗濯12kg・乾燥6kgの機種があります。</p>";
  html += `<p class="note">1人1日約1.5kgという、メーカーの目安から計算しています。着替えの多い家や、雨でためる日がある家では増えるので、区切りぎりぎりなら1つ大きい容量も見てください。</p><p>買う前に、防水パン・蛇口の高さ・運び入れる通り道を測ってください。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
