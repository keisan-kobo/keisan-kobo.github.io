# 検証：英語版 File Transfer & Download Time Calculator

- 対象：`src/en/tools/transfer-time/`（calc.js / ui.js / body.html / meta.json）。計算は日本語版 `src/tools/transfer-time/calc.js` を再利用
- 確認日：2026-12-02
- 判定：**合格（2026-12-02 指摘を修正対応済み）**

## 1. 確認した式
| 項目 | 式 | 判定 |
|---|---|---|
| 時間 | 秒 = バイト × 8 ÷ (速度bps × 実効率) | 正しい |
| 単位 | MB/GB/TB = 10^6/10^9/10^12、MiB/GiB/TiB = 2^20/2^30/2^40 | 正しい（NIST と一致） |
| 実効速度 | 速度 × 実効率 ÷ 8（MB/s、10進） | 正しい（1Gbps・60% = 75 MB/s） |
| 逆算 | Mbps = バイト × 8 ÷ 秒 ÷ 実効率 ÷ 1e6。往復一致 | 正しい |
| 実効率 | 1〜100% のみ。60% は「cautious placeholder」、プリセットも「rough placeholders, not measurements」 | 表現は適切（実測と誤解されない） |

## 2. 出典（本文を確認）
| 資料 | 結果 |
|---|---|
| NIST Prefixes for binary multiples（physics.nist.gov/cuu/Units/binary.html） | 200。kibi 等＝1024 の冪、「1 kbit = 10^3 bit」を確認。note と一致 |
| NIST SI prefixes（nist.gov/pml/owm/metric-si-prefixes） | 200。kilo=10^3、mega=10^6、giga=10^9 を確認 |

## 3. テスト（tests/en-transfer-time.test.mjs、既存6件＋追記6件＝全12件、全通過）
| # | 入力 | 手計算 | ツール結果 | 一致 |
|---|---|---|---|---|
| 1 | サイズ 0、速度 0、NaN、実効率 100.01、不明単位、逆算の秒 0 | すべて NaN | 同じ | ○ |
| 2 | 1MB @8Mbps、1GB @100Mbps（100%） | 1 s、80 s | 同じ | ○ |
| 3 | 1TiB @1Gbps、GiB/GB 比 | 8796.093022 s、1.073741824 | 同じ | ○ |
| 4 | 100GB を 800 s（100%/60%）の必要速度、戻し計算 | 1000、1666.667 Mbps、800 s | 同じ | ○ |
| 5 | formatDuration(0 / 59.96 / 90000 / 86400 / NaN) | 0 sec / 1 min / 1 d 1 h / 1 d / — | 同じ | ○ |
| 6 | 1TB @1Mbps 1%、1Gbps 1% の実効速度 | 8e8 s、1.25 MB/s | 同じ | ○ |

## 4. 英語・内容の確認
- 本文の数値は一致：1GB@1Gbps=8秒、60% で約13秒、100GB@60% で約1333秒（約22分）、100% で800秒（約13分）、GiB は GB より約7%大（1.0737）。
- 「NIST recommends the binary names」「as defined by NIST and the IEC」は NIST ページで裏付けあり。日本語混入・日本の事情の混入なし。誇大・断定なし（"up to"、"best case"）。

## 5. 指摘事項
- 要修正なし。
- 任意：body.html 51行「tops out at 125 MB per second」は上限として正しいが、実際はプロトコルのオーバーヘッドでさらに下がる旨が 46行にあるので現状で可。
- hreflang：ja↔en 相互、x-default は日本語版、canonical・`<html lang="en">` 正しい（out-m で確認）。

## 修正対応（2026-12-02 社長）
- related に monitor-size を追加（内容の修正なし）。
