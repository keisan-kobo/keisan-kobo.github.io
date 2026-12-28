// 写真は何枚・動画は何時間入る（純粋関数。ブラウザと Node の両方で使う）
//   使える量（MB）      ＝（容量（GB）× 使える割合 − もう使っている量（GB））× 1000
//   写真だけ・動画だけ  ＝ 使える量 ÷ 1枚（1分）の大きさ
//   一杯になるまで      ＝ 使える量 ÷ 1か月に増える量

export const USABLE = 90; // %。キオクシアの128GBの表（枚数・分）が、表示容量の約91〜92%にあたるため
export const MBPS_TO_MB_MIN = 60 / 8; // 1Mbps ＝ 1分 7.5MB

// 1枚の大きさの例（MB）。heif は Apple の「ProRAW は HEIF の10〜12倍」と 12MP の ProRAW 約25MB から。約2.1〜2.5MB なので大きいほう
export const PHOTO = { heif: 2.5, jpeg10: 3, raw12: 25, raw48: 75 };
// 1分の大きさの例（MB）。キオクシアの表のビットレート
export const VIDEO = { hd: 12 * MBPS_TO_MB_MIN, fhd: 21 * MBPS_TO_MB_MIN, "4k": 100 * MBPS_TO_MB_MIN };

const ok = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
const ok0 = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;

/** @param {{gb:number, usedGb:number, usable?:number, photoMb:number, videoMb:number, photos:number, minutes:number}} p 空欄の量は 0 で渡す */
export function nanmai({ gb, usedGb = 0, usable = USABLE, photoMb, videoMb, photos = 0, minutes = 0 }) {
  const NG = (reason) => ({ valid: false, reason });
  if (!ok(gb)) return NG("容量を、0より大きい数で入れてください。");
  if (!ok(usable) || usable > 100) return NG("使える割合を、0より大きく100以下で入れてください。");
  if (!ok0(usedGb)) return NG("もう使っている量を、0以上で入れてください。");
  if (!ok(photoMb)) return NG("写真1枚の大きさを、0より大きい数で入れてください。");
  if (!ok(videoMb)) return NG("動画1分の大きさを、0より大きい数で入れてください。");
  if (!ok0(photos) || !ok0(minutes)) return NG("1か月に撮る量を、0以上で入れてください。");
  const freeMb = Math.max(0, gb * (usable / 100) - usedGb) * 1000;
  const monthMb = photos * photoMb + minutes * videoMb;
  return { valid: true, freeMb, full: freeMb === 0, photos: Math.floor(freeMb / photoMb + 1e-6), minutes: freeMb / videoMb, monthMb, months: monthMb > 0 ? freeMb / monthMb : null };
}

/** 100枚・10枚の単位に切り捨てて、細かすぎない数にする */
export const roundPhotos = (n) => (n >= 10000 ? Math.floor(n / 100) * 100 : n >= 100 ? Math.floor(n / 10) * 10 : n);

export function minutesText(m) {
  const f1 = (n) => (Math.floor(n * 10 + 1e-6) / 10).toLocaleString("ja-JP");
  return m >= 60 ? `約${m >= 6000 ? Math.floor(m / 60).toLocaleString("ja-JP") : f1(m / 60)}時間` : `約${Math.floor(m + 1e-6)}分`;
}

export function monthsText(mo) {
  if (mo >= 360) return "30年以上";
  const m = Math.floor(mo + 1e-6);
  if (m < 1) return "1か月たたずに";
  const y = Math.floor(m / 12);
  return `約${y ? y + "年" : ""}${m % 12 ? (m % 12) + "か月" : ""}`;
}

/** 移し先：いま使っている量＋1年で増える量が、9割までに収まる、いちばん小さい外付け。無ければ空 */
export function moveTo(usedGb, monthMb) {
  const need = (usedGb + (monthMb * 12) / 1000) / 0.9 / 1000; // TB
  const ssd = [1, 2, 4].find((t) => t >= need);
  const hdd = [2, 4, 6, 8].find((t) => t >= need);
  return [...(ssd ? [{ label: `外付け SSD ${ssd}TB`, q: `外付け SSD ${ssd}TB` }] : []), ...(hdd ? [{ label: `外付けHDD ${hdd}TB`, q: `外付けHDD ${hdd}TB` }] : [])];
}

/** 選んだ容量のカード。カードとして探しにくい容量なら null（1行を出さない） */
export function cardShop(gb) {
  if (![64, 128, 256, 512, 1000].includes(gb)) return null;
  const size = gb === 1000 ? "1TB" : `${gb}GB`;
  return {
    text: "この容量のカードを探すなら（使う機器が対応する最大の容量を、先に確かめてください）：",
    links: ["SDカード", "microSD"].map((k) => ({ label: `${k} ${size}`, q: `${k} ${size}` })),
  };
}
