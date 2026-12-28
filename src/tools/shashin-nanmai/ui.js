import { num, fmt, live, setText, setHTML, escapeHTML, $ } from "/assets/common.js";
import { near } from "/assets/near.js";
import { nanmai, roundPhotos, minutesText, monthsText, PHOTO, VIDEO, USABLE, moveTo, cardShop } from "./calc.js";

const form = $("#calc-form");
// 空欄は 0、数字でない入力は NaN（注意を出す）
const zero = (id) => {
  const el = $("#" + id);
  return el.value.trim() === "" && !el.validity.badInput ? 0 : num(id);
};
// 例を選ぶと大きさが入り、手で直すと「自分で入れる」になる
for (const [sel, id, table] of [["photo-kind", "photo-mb", PHOTO], ["video-kind", "video-mb", VIDEO]]) {
  $("#" + sel).addEventListener("change", (e) => {
    if (table[e.target.value]) $("#" + id).value = table[e.target.value];
  });
  $("#" + id).addEventListener("input", () => ($("#" + sel).value = "own"));
}
// スマホ本体は、使用量にOSなどが入っているので100%。カードなどは90%
$("#place").addEventListener("change", (e) => {
  $("#usable").value = e.target.value === "phone" ? 100 : USABLE;
});
// 単位だけ変えて 128TB にならないよう、数字も入れ直す
$("#cap-unit").addEventListener("change", (e) => {
  const c = num("cap");
  if (e.target.value === "TB" && c >= 32) $("#cap").value = 1;
  if (e.target.value === "GB" && c < 32) $("#cap").value = 128;
});
const gbText = (mb) => (mb >= 1000 ? `約${fmt(Math.round(mb / 100) / 10, 1)}GB` : `約${fmt(Math.round(mb))}MB`);

function update() {
  near(null); // 答えが出たときだけ、下で出す
  const gb = num("cap") * ($("#cap-unit").value === "TB" ? 1000 : 1);
  const r = nanmai({ gb, usedGb: zero("used"), usable: num("usable"), photoMb: num("photo-mb"), videoMb: num("video-mb"), photos: zero("photos"), minutes: zero("minutes") });
  if (!r.valid) {
    setText("r-main", "—");
    setHTML("r-detail", `<p>${escapeHTML(r.reason)}</p>`);
    return;
  }
  // 空きが無いか、1年以内に一杯になるときだけ、移し先を出す
  if (r.full || (r.months !== null && r.months <= 12)) {
    const links = moveTo(zero("used"), r.monthMb);
    const phone = $("#place").value === "phone";
    if (links.length) near({ links, text: phone ? "パソコンを通して移すなら（スマホに直接つなぐときは、端子と対応を先に確かめてください）：" : "写真を移すなら：" });
  } else if ($("#place").value === "card" && zero("used") === 0) near(cardShop(gb)); // これから買う人には、選んだ容量のカード
  if (r.full) {
    setText("r-main", "空きがありません");
    setHTML("r-detail", `<p>もう使っている量が、使える量（約${fmt(Math.floor((gb * num("usable")) / 100))}GB）と同じか、こえています。</p>`);
    return;
  }
  setText("r-main", `写真 約${fmt(roundPhotos(r.photos))}枚`);
  let html = `<dl><dt>動画だけなら</dt><dd>${minutesText(r.minutes)}</dd>
<dt>これから使える量</dt><dd>${gbText(r.freeMb)}</dd>`;
  if (r.months !== null)
    html += `<dt>1か月に増える量</dt><dd>${gbText(r.monthMb)}</dd>
<dt>一杯になるまで</dt><dd>${monthsText(r.months)}${r.months < 1 ? "一杯になります" : ""}</dd>`;
  html += "</dl>";
  if ($("#place").value === "phone" && !(zero("used") > 0)) html += "<p>スマホ本体は、OSやアプリが先に入っています。「もう使っている量」を入れてください。</p>";
  html += `<p class="note">写真の枚数は写真だけ、動画の時間は動画だけを入れた場合です。両方は入りません。大きさは撮る物・機種・設定で変わる目安です。</p>`;
  setHTML("r-detail", html);
}

live(form, update);
