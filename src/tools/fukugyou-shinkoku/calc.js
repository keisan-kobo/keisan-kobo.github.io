// 副業の確定申告が必要かの目安判定（純粋関数）
// 根拠：国税庁 タックスアンサー No.1900（給与所得者で確定申告が必要な人）・No.1906（給与所得者がネットオークション等により副収入を得た場合）
// 所得＝収入−経費。金額は円。判定はあくまで目安。

export const LIMIT = 200000; // 20万円
export const SALARY_LIMIT = 1500000; // 給与を2か所以上から受ける場合の例外の判定額（150万円）
export const BIG_SALARY = 20000000; // 給与の年間収入が2,000万円超

const empty = (v) => v === undefined || v === null || v === "";
const NG = (reason) => ({ valid: false, reason });
const nn = (v, def = 0) => {
  if (empty(v)) return def;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};

/**
 * @param {object} p
 * @param {"one"|"two"} p.kind   "one"=給与1か所（年末調整済み）、"two"=給与を2か所以上から受けている
 * @param {number} p.revenue     副業の収入金額（給与以外の収入）
 * @param {number} [p.expense]   副業の必要経費（空欄=0）
 * @param {number} [p.sub]       2か所目の給与の収入金額（kind="two" のとき。年末調整されなかった給与）
 * @param {number} [p.salaryTotal] 給与の収入金額の合計（kind="two"、例外の判定用。空欄なら判定しない）
 * @param {number} [p.deductions]  所得控除の合計（雑損・医療費・寄附金・基礎控除を除く。空欄=0）
 * @param {boolean} [p.refund]   医療費控除・ふるさと納税などで還付申告をする（したい）
 * @param {boolean} [p.over20m]  給与の年間収入が2,000万円を超える
 * @param {boolean} [p.noWithholding] 勤務先で年末調整を受けていない、または源泉徴収されていない給与がある
 */
export function judge(p = {}) {
  const kind = p.kind === "two" ? "two" : "one";
  const revenue = nn(p.revenue, 0);
  const expense = nn(p.expense, 0);
  const sub = nn(p.sub, 0);
  const deductions = nn(p.deductions, 0);
  const salaryTotal = empty(p.salaryTotal) ? null : nn(p.salaryTotal, NaN);
  if ([revenue, expense, sub, deductions].some(Number.isNaN) || Number.isNaN(salaryTotal))
    return NG("0 以上の数で入れてください。");
  if (kind === "one" && empty(p.revenue)) return NG("副業の収入金額を入れてください。");
  if (kind === "two" && empty(p.revenue) && empty(p.sub)) return NG("2か所目の給与か、給与以外の収入を入れてください。");

  const other = Math.max(0, revenue - expense); // 給与以外の所得（赤字は 0 とみなす目安）
  const reasons = [];
  let needIncomeTax = false;
  let level = "no"; // no=不要の見込み / yes=必要 / maybe=要確認

  if (p.over20m) {
    needIncomeTax = true;
    reasons.push("給与の年間収入が 2,000万円を超える人は、確定申告が必要です。");
  }
  if (p.noWithholding) {
    needIncomeTax = true;
    reasons.push("年末調整を受けていない給与や、源泉徴収されていない給与がある場合は、この判定の対象外です。税務署に確認してください。");
    level = "maybe";
  }

  let base; // 20万円と比べる額
  if (kind === "one") {
    base = other;
    if (other > LIMIT) {
      needIncomeTax = true;
      reasons.push(`給与以外の所得（収入 − 経費）が ${other.toLocaleString("ja-JP")} 円で、20万円を超えています。`);
    } else {
      reasons.push(`給与以外の所得（収入 − 経費）は ${other.toLocaleString("ja-JP")} 円で、20万円以下です。`);
    }
  } else {
    base = sub + other;
    const over = base > LIMIT;
    const exception = salaryTotal !== null && salaryTotal - deductions <= SALARY_LIMIT && other <= LIMIT;
    if (over && !exception) {
      needIncomeTax = true;
      reasons.push(
        `年末調整されなかった給与（${sub.toLocaleString("ja-JP")} 円）と給与以外の所得（${other.toLocaleString("ja-JP")} 円）の合計が ${base.toLocaleString("ja-JP")} 円で、20万円を超えています。`
      );
    } else if (over && exception) {
      reasons.push(
        `合計は 20万円を超えますが、給与の収入金額の合計から所得控除を引いた額が 150万円以下で、給与以外の所得が 20万円以下のため、申告は不要とされる場合に当たります。`
      );
    } else {
      reasons.push(`年末調整されなかった給与と給与以外の所得の合計は ${base.toLocaleString("ja-JP")} 円で、20万円以下です。`);
    }
    if (over && !exception && salaryTotal === null) {
      reasons.push("給与の合計額を入れると、150万円以下の例外に当たるか確かめられます。");
      level = level === "no" ? "maybe" : level;
    }
  }

  if (p.over20m) level = "yes"; // 2,000万円超は他の条件にかかわらず申告が必要
  let verdict;
  if (needIncomeTax) {
    verdict = level === "maybe" ? "maybe" : "yes";
  } else if (p.refund) {
    verdict = "refund";
    reasons.push("医療費控除やふるさと納税（ワンストップ特例を使わない場合）などで還付を受けるなら、確定申告をします。このとき給与以外の所得は、20万円以下でも申告に含めます。");
  } else {
    verdict = "no";
  }
  if (!needIncomeTax && level === "maybe") verdict = "maybe";

  return {
    valid: true,
    kind,
    other,
    base,
    verdict, // yes=所得税の確定申告が必要 / no=原則不要 / refund=不要だが還付申告をするなら含める / maybe=要確認
    needIncomeTax: verdict === "yes" || verdict === "maybe",
    // 所得税の申告が不要でも、住民税は別（市区町村への申告）。副業の所得があれば原則必要とされる。
    residentNote: other > 0 || sub > 0,
    reasons,
  };
}
