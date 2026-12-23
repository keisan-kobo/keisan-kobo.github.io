// 録画は何日分（純粋関数。ブラウザと Node の両方で使う）
//   1時間のデータ量（GB）＝ Mbps × 3600 ÷ 8 ÷ 1000 × カメラの数
//   録画できる時間       ＝ カードの容量 × 使える割合 ÷ 1時間のデータ量
//   何日分               ＝ 録画できる時間 ÷ 1日に録画する時間
//   必要な容量           ＝ 残したい日数 × 1日の時間 × 1時間のデータ量 ÷ 使える割合

export const USABLE = 90; // %。128GBの表の逆算で、キオクシアは91〜92%、i-PRO は82〜93%（ビットレートが高いほど小さい）。間を取った目安
// Honda の公式の時間（32GB・10Mbps・前だけで最大360分）から逆算した割合：27GB ÷ 32GB
export const USABLE_DRIVE = 84.4;
export const CARDS = [32, 64, 128, 256, 512];

// 見守りカメラ：TP-Link の表（15fps・24時間録画）の 128GB の時間。Mbps は、この表の時間になるように逆算した平均
export const TPLINK_128 = { "2mp": 384, "3mp": 256, "4mp": 192, "5mp": 144, "8mp": 96 };
const back = (h) => (128 * (USABLE / 100) * 8000) / (h * 3600);
export const PRESETS = {
  "2mp": { mbps: back(384) },
  "3mp": { mbps: back(256) },
  "4mp": { mbps: back(192) },
  "5mp": { mbps: back(144) },
  "8mp": { mbps: back(96) },
  drfhd: { mbps: 10, drive: true }, // Honda 純正ドライブレコーダーの標準画質（1920×1080）
  drhd: { mbps: 5.2, drive: true }, // 同 長時間画質（1280×720）
};

export const gbPerHour = (mbps, cams = 1) => (mbps * 3600 * cams) / 8 / 1000;

const ok = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;

/** @param {{gb:number, mbps:number, hours:number, cams:number, usable?:number, wantDays?:number|""}} p */
export function rokuga({ gb, mbps, hours, cams, usable = USABLE, wantDays = "" }) {
  const NG = (reason) => ({ valid: false, reason });
  if (!ok(gb)) return NG("カードの容量を、0より大きい数で入れてください。");
  if (!ok(mbps)) return NG("ビットレートを、0より大きい数で入れてください。");
  if (!ok(hours) || hours > 24) return NG("1日に録画する時間を、0より大きく24以下で入れてください。");
  if (!ok(cams) || !Number.isInteger(cams)) return NG("カメラの数を、1以上の整数で入れてください。");
  if (!ok(usable) || usable > 100) return NG("使える割合を、0より大きく100以下で入れてください。");
  const perHour = gbPerHour(mbps, cams);
  const totalHours = (gb * (usable / 100)) / perHour;
  const r = { valid: true, perHour, perDay: perHour * hours, totalHours, days: totalHours / hours, need: null, card: null, wantBad: false };
  if (wantDays !== "") {
    if (ok(wantDays)) {
      r.need = (wantDays * r.perDay) / (usable / 100);
      // 16日＝128GB ちょうど、のような境目で計算の誤差により1つ上のカードを出さない
      r.card = CARDS.find((c) => c >= r.need - 1e-6) ?? null;
    } else r.wantBad = true;
  }
  return r;
}

/** 何日分・何時間分の書き方。2日未満は時間で、それ以上は日で。切り捨て（長く見せない） */
export function spanText(totalHours, hours) {
  const days = totalHours / hours;
  const f1 = (n) => Math.floor(n * 10 + 1e-6) / 10;
  if (days >= 100) return `約${Math.floor(days + 1e-6).toLocaleString("ja-JP")}日分`;
  if (days >= 2) return `約${f1(days)}日分`;
  return `約${f1(totalHours)}時間分`;
}
