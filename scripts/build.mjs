// けいさん工房のビルド。依存なし（Node 標準のみ）。日本語（/）と英語（/en/）の2言語。
//   src/tools/<slug>/        … 日本語ツール：meta.json / body.html / calc.js / ui.js
//   src/en/tools/<slug>/     … 英語ツール（meta.json に "ja": "<日本語slug>"）
//   src/pages/<name>.html    … 日本語の固定ページ（1行目に <!-- title: ... | description: ... -->）
//   src/en/pages/<name>.html … 英語の固定ページ
//   public/ … そのままコピー
// 出力は dist/。品質チェックに落ちたら終了コード1で止まる（壊れたページを公開しないため）。
// 英語ツールが1本も無い（publishedEn が空で PREVIEW も無い）ときは /en/ を一切出さない。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { site, siteEn, categories, categoriesEn, groupSites, booth, gumroad, published, publishedEn } from "../src/site.mjs";
import { stampVersions } from "./version.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// OUT=フォルダー名 で出力先を変えられる（社員が並行して確認ビルドするとき用）
const dist = path.join(root, process.env.OUT || "dist");
// PREVIEW=slug1,slug2（または all）で未公開ツールも確認用にビルドする。公開（CI）では使わない
// 英語は "en/<slug>"（または "en/all"）。例：PREVIEW=en/power-station-runtime
const previewAll = (process.env.PREVIEW || "").split(",").map((s) => s.trim()).filter(Boolean);
const previewOf = (code) =>
  code === "en" ? previewAll.filter((s) => s.startsWith("en/")).map((s) => s.slice(3)) : previewAll.filter((s) => !s.startsWith("en/"));
const errors = [];
const today = new Date().toISOString().slice(0, 10);
fs.rmSync(dist, { recursive: true, force: true });

const ORIGIN = site.url; // https://keisan-kobo.github.io

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function write(rel, content) {
  const file = path.join(dist, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function copyDir(src, dst, filter = () => true) {
  if (!fs.existsSync(src)) return;
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d, filter);
    else if (filter(e.name)) {
      fs.mkdirSync(dst, { recursive: true });
      fs.copyFileSync(s, d);
    }
  }
}

// ---------- 言語別の設定と文言 ----------
const LANGS = {
  ja: {
    code: "ja",
    site,
    base: "",
    categories,
    published,
    toolsDir: path.join(root, "src", "tools"),
    pagesDir: path.join(root, "src", "pages"),
    locale: "ja_JP",
    needSections: ["計算の考え方", "注意"],
    t: {
      home: "トップ",
      crumbs: "パンくずリスト",
      navTools: "ツール一覧",
      navAbout: "運営者",
      footPrivacy: "入力した値はお使いのブラウザの中だけで計算し、外部に送信しません。計算結果は目安です。重要な判断の前には公式情報や専門家にご確認ください。",
      footAmazon: "当サイトは Amazon.co.jp を宣伝しリンクすることによってサイトが紹介料を獲得できる手段を提供することを目的に設定されたアフィリエイトプログラムである、Amazonアソシエイト・プログラムの参加者です。",
      footNav: [["", "トップ"], ["about/", "運営者情報"], ["privacy/", "プライバシーポリシー"], ["contact/", "お問い合わせ"]],
      sources: "根拠・参考にした資料",
      checked: "確認日：",
      related: "関連ツール",
      group: "関連サイト",
      groupNote: "同じ運営者のサイトです。",
      faq: "よくある質問",
      updated: "更新日：",
      adsNote: "　｜　このページには広告（Amazonアソシエイト）を含みます",
      amazonTitle: "関連する商品を探す",
      amazonItem: (l) => `${l}（Amazon）`,
      amazonNotice: "※ Amazon のリンクはアフィリエイトリンクです。購入されると当サイトに紹介料が入ることがあります（価格は変わりません）。",
      aboutBoxH: "このサイトについて",
      heroSub: (s) => `${s.tagline}。登録不要・無料で、スマホでもそのまま使えます。`,
      heroSmall: "入力した値はお使いのブラウザの中だけで計算し、どこにも送信しません。",
      aboutBox: "ポータブル電源・3Dプリンター・電動工具・家計など、買う前や使う前に「結局いくつ必要？いくらかかる？」を確かめたい場面の計算ツールを集めています。計算式と前提はそれぞれのページに書き、根拠にした公式資料へのリンクを付けています。",
      title: (t, s) => `${t}｜${s.name}`,
      homeTitle: (s) => `${s.name}｜${s.tagline}`,
      // 共有画像（1200×630）。元の HTML は scripts/og/
      ogImage: "/assets/og-ja.png",
      ogImageAlt: (s) => `${s.name}：${s.tagline}`,
      currency: "JPY",
      switchLabel: "日本語",
    },
  },
  en: {
    code: "en",
    site: siteEn,
    base: "/en",
    categories: categoriesEn,
    published: publishedEn,
    toolsDir: path.join(root, "src", "en", "tools"),
    pagesDir: path.join(root, "src", "en", "pages"),
    locale: "en_US",
    needSections: ["How it works", "Notes"],
    t: {
      home: "Home",
      crumbs: "Breadcrumb",
      navTools: "Tools",
      navAbout: "About",
      footPrivacy: "Everything you enter stays in your browser; nothing is sent to a server. Results are estimates. Check official information or a professional before important decisions.",
      footAmazon: "As an Amazon Associate I earn from qualifying purchases.",
      footOperator: "Run by an independent, individually operated group based in Japan.",
      footNav: [["", "Home"], ["about/", "About"], ["privacy/", "Privacy Policy"], ["contact/", "Contact"]],
      sources: "Sources",
      checked: "Checked: ",
      related: "Related tools",
      group: "More from us",
      groupNote: "Sites from the same operator.",
      faq: "FAQ",
      updated: "Updated: ",
      adsNote: " | This page contains affiliate links (Amazon Associates)",
      amazonTitle: "Find related products",
      amazonItem: (l) => `${l} (Amazon)`,
      amazonNotice: "Amazon links are affiliate links. We may earn a commission on qualifying purchases at no extra cost to you.",
      aboutBoxH: "About this site",
      heroSub: (s) => `${s.tagline}. Free, no sign-up, works on your phone.`,
      heroSmall: "Everything you enter stays in your browser; nothing is sent to a server.",
      aboutBox: "Calculators for the questions that come up before you buy or build: how much capacity do I need, what will it cost, how long will it last. Each page shows the formula and assumptions and links to the sources behind them.",
      title: (t, s) => `${t} | ${s.name}`,
      homeTitle: (s) => `${s.name} | ${s.tagline}`,
      ogImage: "/assets/og-en.png",
      ogImageAlt: (s) => `${s.name}: ${s.tagline}`,
      currency: "USD",
      switchLabel: "English",
    },
  },
};

// ---------- ツールの読み込み ----------
function loadTools(L) {
  if (!fs.existsSync(L.toolsDir)) return [];
  const preview = previewOf(L.code);
  const tag = L.code === "en" ? "[en] " : "";
  return fs
    .readdirSync(L.toolsDir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith("_"))
    .filter((e) => {
      if (L.published.includes(e.name)) return true;
      if (preview.includes("all") || preview.includes(e.name)) {
        console.log(`👀 ${tag}${e.name} は未公開だが PREVIEW でビルド`);
        return true;
      }
      console.log(`ℹ️ ${tag}${e.name} は未公開（src/site.mjs の ${L.code === "en" ? "publishedEn" : "published"} に無い）`);
      return false;
    })
    .map((e) => {
      const dir = path.join(L.toolsDir, e.name);
      const metaPath = path.join(dir, "meta.json");
      if (!fs.existsSync(metaPath)) {
        errors.push(`${tag}${e.name}: meta.json がありません`);
        return null;
      }
      const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
      if (meta.draft) return null;
      for (const f of ["body.html", "ui.js"].concat(L.code === "ja" ? ["calc.js"] : [])) {
        if (!fs.existsSync(path.join(dir, f))) errors.push(`${tag}${e.name}: ${f} がありません`);
      }
      const need = ["title", "h1", "description", "category", "updated"].concat(L.code === "en" ? ["short", "lead"] : []);
      for (const k of need) {
        if (!meta[k]) errors.push(`${tag}${e.name}: meta.json に ${k} がありません`);
      }
      if (meta.category && !L.categories.some((c) => c.key === meta.category))
        errors.push(`${tag}${e.name}: 不明な category "${meta.category}"`);
      const body = fs.existsSync(path.join(dir, "body.html")) ? fs.readFileSync(path.join(dir, "body.html"), "utf8") : "";
      return { slug: e.name, dir, meta, body, L };
    })
    .filter(Boolean)
    .sort((a, b) => (a.meta.order ?? 99) - (b.meta.order ?? 99));
}

const jaTools = loadTools(LANGS.ja);
const enTools = loadTools(LANGS.en);
for (const s of published) if (!jaTools.some((t) => t.slug === s)) errors.push(`published にある ${s} のツールが見つかりません`);
for (const s of publishedEn) if (!enTools.some((t) => t.slug === s)) errors.push(`publishedEn にある ${s} のツールが見つかりません`);

const enBuilt = enTools.length > 0;
const enPageNames = fs.existsSync(LANGS.en.pagesDir)
  ? fs.readdirSync(LANGS.en.pagesDir).filter((f) => f.endsWith(".html")).map((f) => f.replace(/\.html$/, ""))
  : [];
const enByJa = Object.fromEntries(enTools.filter((t) => t.meta.ja).map((t) => [t.meta.ja, t]));
const jaBySlug = Object.fromEntries(jaTools.map((t) => [t.slug, t]));
for (const t of enTools) {
  if (t.meta.ja && !jaBySlug[t.meta.ja]) errors.push(`[en] ${t.slug}: ja "${t.meta.ja}" の日本語ツールがビルドされていません（hreflang の相手がありません）`);
}

// ---------- 共通部品 ----------
const homePath = (L) => (L.base ? L.base + "/" : "/");

function amazonUrl(L, q) {
  const u = new URL(L.code === "en" ? "https://www.amazon.com/s" : "https://www.amazon.co.jp/s");
  u.searchParams.set("k", q);
  if (L.site.amazonTag) u.searchParams.set("tag", L.site.amazonTag);
  return u.toString();
}

// 英語は amazonTag が入るまで Amazon を一切出さない。日本語は従来どおり（タグが空でも検索リンクを出す）
const showAmazon = (L) => (L.code === "en" ? Boolean(L.site.amazonTag) : true);

function layout({ L, title, description, pathName, body, jsonLd = [], scripts = "", noindex = false, alternates = [], langSwitch = null }) {
  const s = L.site;
  const t = L.t;
  const canonical = ORIGIN + pathName;
  const isHome = pathName === homePath(L);
  const fullTitle = isHome ? t.homeTitle(s) : t.title(title, s);
  const alt = alternates.map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${esc(a.href)}">`).join("\n");
  const sw = langSwitch ? `<a href="${esc(langSwitch.href)}" hreflang="${langSwitch.lang}" lang="${langSwitch.lang}">${esc(langSwitch.label)}</a>` : "";
  const foot = t.footNav.map(([p, n]) => `<a href="${L.base}/${p}">${esc(n)}</a>`).join("");
  return `<!doctype html>
<html lang="${s.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${alt ? alt + "\n" : ""}${noindex ? '<meta name="robots" content="noindex">\n' : ""}<meta property="og:type" content="${isHome ? "website" : "article"}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(s.name)}">
<meta property="og:locale" content="${L.locale}">
<meta property="og:image" content="${esc(ORIGIN + t.ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(t.ogImageAlt(s))}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0f766e">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
${jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join("\n")}
</head>
<body>
<header class="site-header"><div class="wrap">
<a class="logo" href="${homePath(L)}"><img src="/favicon.svg" alt="" width="28" height="28">${esc(s.name)}</a>
<nav><a href="${homePath(L)}#tools">${esc(t.navTools)}</a><a href="${L.base}/about/">${esc(t.navAbout)}</a>${sw}</nav>
</div></header>
<main class="wrap">
${body}
</main>
<footer class="site-footer"><div class="wrap">
<p class="small">${esc(t.footPrivacy)}</p>
${t.footOperator ? `<p class="small">${esc(t.footOperator)}</p>\n` : ""}${showAmazon(L) && (L.code === "ja" || s.amazonTag) ? `<p class="small">${esc(t.footAmazon)}</p>\n` : ""}<nav class="foot-nav">${foot}</nav>
<p class="small">© ${new Date().getFullYear()} ${esc(s.name)}</p>
</div></footer>
${scripts}
</body>
</html>
`;
}

function breadcrumb(L, items) {
  // items: [{name, path}]
  const html = `<nav class="crumbs" aria-label="${esc(L.t.crumbs)}">${items
    .map((it, i) => (i < items.length - 1 ? `<a href="${it.path}">${esc(it.name)}</a>` : `<span>${esc(it.name)}</span>`))
    .join(" › ")}</nav>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: ORIGIN + it.path })),
  };
  return { html, ld };
}

function toolCard(L, t) {
  return `<a class="card" href="${L.base}/tools/${t.slug}/"><strong>${esc(t.meta.short || t.meta.h1)}</strong><span>${esc(t.meta.cardText || t.meta.description)}</span></a>`;
}

// hreflang：自分と相手（ja / en）と x-default（日本語）
function altSet(jaPath, enPath) {
  return [
    { hreflang: "ja", href: ORIGIN + jaPath },
    { hreflang: "en", href: ORIGIN + enPath },
    { hreflang: "x-default", href: ORIGIN + jaPath },
  ];
}
const switchTo = (code, href) => ({ lang: code, label: LANGS[code].t.switchLabel, href });

const internalLinks = []; // [from, href]
const sitemapUrls = [];

// ---------- 言語ごとのビルド ----------
function buildLang(L, tools) {
  const s = L.site;
  const t = L.t;
  const toolBySlug = Object.fromEntries(tools.map((x) => [x.slug, x]));
  const isEn = L.code === "en";
  const otherCode = isEn ? "ja" : "en";

  const sitemapStart = sitemapUrls.length;
  // --- ツールページ ---
  for (const tool of tools) {
    const m = tool.meta;
    const p = `${L.base}/tools/${tool.slug}/`;
    const cat = L.categories.find((c) => c.key === m.category);
    const bc = breadcrumb(L, [
      { name: t.home, path: homePath(L) },
      { name: cat?.name ?? "", path: `${homePath(L)}#${m.category}` },
      { name: m.short || m.h1, path: p },
    ]);

    // 品質チェック：本文に必須の節があるか
    const tag = isEn ? "[en] " : "";
    for (const need of L.needSections) {
      if (!tool.body.includes(need)) errors.push(`${tag}${tool.slug}: body.html に「${need}」の節がありません`);
    }
    if (!/https?:\/\//.test(tool.body) && !(m.sources && m.sources.length))
      errors.push(`${tag}${tool.slug}: 根拠のURL（body.html か meta.sources）がありません`);
    if (isEn && !(m.sources || []).some((x) => /^https?:\/\//.test(x.url || "")))
      errors.push(`[en] ${tool.slug}: meta.sources に URL がありません`);
    for (const [, href] of tool.body.matchAll(/href="(\/[^"#]*)/g)) internalLinks.push([`${tag}${tool.slug}`, href]);
    // ui.js が絶対パスで import するファイルの存在チェック
    const uiFile = path.join(tool.dir, "ui.js");
    if (fs.existsSync(uiFile))
      for (const [, imp] of fs.readFileSync(uiFile, "utf8").matchAll(/from\s+"(\/[^"]+)"/g)) internalLinks.push([`${tag}${tool.slug}/ui.js`, imp]);

    // 英語の calc.js が日本語版の calc.js を相対 import するとき、dist に出るか
    const calcFile = path.join(tool.dir, "calc.js");
    if (isEn && fs.existsSync(calcFile))
      for (const [, jaSlug] of fs.readFileSync(calcFile, "utf8").matchAll(/from\s+"(?:\.\.\/){3}tools\/([^/"]+)\/calc\.js"/g))
        internalLinks.push([`[en] ${tool.slug}/calc.js`, `/tools/${jaSlug}/calc.js`]);

    const extra = [];
    // 根拠
    if (m.sources?.length) {
      extra.push(`<section class="sources"><h2>${t.sources}</h2><ul>${m.sources
        .map((x) => `<li>${x.url ? `<a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(x.name)}</a>` : esc(x.name)}${x.note ? (isEn ? ` (${esc(x.note)})` : `（${esc(x.note)}）`) : ""}</li>`)
        .join("")}</ul><p class="small">${t.checked}${esc(m.checked || m.updated)}</p></section>`);
    }
    // BOOTH（日本語のみ）
    // YouTube の解説動画（グループの YouTube 社。meta.video = { title, url }）
    if (m.video) {
      if (!/^https:\/\/(youtu\.be|(www\.)?youtube\.com)\//.test(m.video.url || "")) errors.push(`${tool.slug}: video.url は YouTube の URL にしてください`);
      else extra.push(`<aside class="promo"><p class="promo-label">${isEn ? "Video" : "解説動画（YouTube）"}</p><p><strong>${esc(m.video.title)}</strong></p><p><a class="btn" href="${esc(m.video.url)}" rel="noopener" target="_blank">${isEn ? "Watch on YouTube" : "YouTube で見る"}</a></p></aside>`);
    }
    // BOOTH（日本語のみ）。booth2 / booth2Text で2つ目の案内も置ける。無料版で試せない内容のときは boothPaidOnly / booth2PaidOnly で製品版だけを出す
    for (const [bk, bt, bl, paidOnly] of [[m.booth, m.boothText, m.boothLabel, m.boothPaidOnly], [m.booth2, m.booth2Text, undefined, m.booth2PaidOnly]]) {
      if (!bk || isEn) continue;
      const b = booth[bk];
      if (!b) errors.push(`${tool.slug}: 不明な booth "${bk}"`);
      else
        extra.push(`<aside class="promo"><p class="promo-label">${esc(bl || "Excel 版もあります（自作のシートです）")}</p><p><strong>${esc(b.name)}</strong></p><p>${esc(bt || "このツールの計算をもとに、比較や記録まで Excel でできるシートを BOOTH で配布しています。まず無料お試し版で使い勝手を確かめられます。")}</p><p>${paidOnly ? `<a class="btn" href="${b.paid}" rel="noopener" target="_blank">製品版を見る（BOOTH・${esc(b.price)}）</a>` : `<a class="btn" href="${b.free}" rel="noopener" target="_blank">無料お試し版を見る（BOOTH）</a> <a href="${b.paid}" rel="noopener" target="_blank">製品版（${esc(b.price)}）</a>`}</p></aside>`);
    }
    // Gumroad（英語のみ。BOOTH 枠と同じ位置・見た目）
    if (m.gumroad && isEn) {
      const g = gumroad[m.gumroad];
      if (!g) errors.push(`[en] ${tool.slug}: 不明な gumroad "${m.gumroad}"`);
      else {
        const text = m.gumroadText || "A spreadsheet version of this calculation, for comparing options and keeping records.";
        const main = g.free
          ? `<a class="btn" href="${esc(g.free)}" rel="noopener" target="_blank">Try the free version (Gumroad)</a> <a href="${esc(g.url)}" rel="noopener" target="_blank">Full version (${esc(g.price)})</a>`
          : `<a class="btn" href="${esc(g.url)}" rel="noopener" target="_blank">See it on Gumroad (${esc(g.price)})</a>`;
        extra.push(`<aside class="promo"><p class="promo-label">${esc(m.gumroadLabel || "Spreadsheet version (made by us)")}</p><p><strong>${esc(g.name)}</strong></p><p>${esc(text)}</p><p>${main}</p></aside>`);
      }
    } else if (m.gumroad && !isEn) errors.push(`${tool.slug}: gumroad は英語ツールのみ`);
    // Amazon（検索リンク）。英語は amazonTag が入るまで出さない
    const hasAmazon = m.amazon?.length && showAmazon(L);
    if (hasAmazon) {
      const rel = isEn ? "sponsored nofollow noopener" : "sponsored noopener";
      const lines = isEn ? `<p class="small">${esc(siteEn.amazonTag ? "As an Amazon Associate I earn from qualifying purchases. " : "")}${esc(t.amazonNotice)}</p>` : `<p class="small">${t.amazonNotice}</p>`;
      extra.push(`<aside class="shop"><h2>${esc(m.amazonTitle || t.amazonTitle)}</h2><ul>${m.amazon
        .map((a) => `<li><a href="${esc(amazonUrl(L, a.q))}" rel="${rel}" target="_blank">${esc(t.amazonItem(a.label))}</a></li>`)
        .join("")}</ul>${lines}</aside>`);
    }
    // 計算結果のすぐ下の商品リンク（1行）。言葉を答えに合わせて変えるページは、ui.js から assets/near.js の near() を呼ぶ。
    // meta.amazonNear = { text, links: [{label, q}], page?: {label, url}（グループの記事を先に置くとき） } と、body.html の <!-- AMAZON_NEAR --> の両方が必要
    const NEAR = "<!-- AMAZON_NEAR -->";
    const nearCount = tool.body.split(NEAR).length - 1;
    if (nearCount !== (m.amazonNear ? 1 : 0)) errors.push(`${tag}${tool.slug}: meta.amazonNear と body.html の ${NEAR} は1つずつ対で置いてください`);
    if (m.amazonNear && (isEn || !hasAmazon)) errors.push(`${tag}${tool.slug}: amazonNear は、amazon（広告の明記つきの枠）がある日本語ツールだけで使えます`);
    const nearHtml = m.amazonNear
      ? `<p class="near-shop" id="near">${m.amazonNear.page ? `<span class="near-page"><a href="${esc(m.amazonNear.page.url)}">${esc(m.amazonNear.page.label)}</a>（同じ運営者の記事・広告を含みます）</span>` : ""}<span class="ad">広告</span><span class="near-text">${esc(m.amazonNear.text)}</span><span class="near-links">${m.amazonNear.links
          .map((a) => `<a href="${esc(amazonUrl(L, a.q))}" rel="sponsored noopener" target="_blank">${esc(t.amazonItem(a.label))}</a>`)
          .join("、")}</span></p>`
      : "";
    // 計算結果のすぐ下の自作シートの案内（1行）。meta.boothNear = { booth, text, label } と、body.html の <!-- BOOTH_NEAR --> の両方が必要
    const BOOTH_NEAR = "<!-- BOOTH_NEAR -->";
    const boothNearCount = tool.body.split(BOOTH_NEAR).length - 1;
    if (boothNearCount !== (m.boothNear ? 1 : 0)) errors.push(`${tag}${tool.slug}: meta.boothNear と body.html の ${BOOTH_NEAR} は1つずつ対で置いてください`);
    if (m.boothNear && (isEn || ![m.booth, m.booth2].includes(m.boothNear.booth))) errors.push(`${tag}${tool.slug}: boothNear は、同じ商品の booth 枠がある日本語ツールだけで使えます`);
    // 答えの下の1行は無料版へのリンクなので、製品版だけを出す商品には使わない
    if (m.boothNear && ((m.booth === m.boothNear.booth && m.boothPaidOnly) || (m.booth2 === m.boothNear.booth && m.booth2PaidOnly))) errors.push(`${tag}${tool.slug}: boothNear は、製品版だけを出す商品には使えません`);
    const boothNearHtml = m.boothNear
      ? `<p class="near-shop" id="booth-near"><span class="ad">自作シート</span>${esc(m.boothNear.text)} → <a href="${esc(booth[m.boothNear.booth]?.free)}" rel="noopener" target="_blank">${esc(m.boothNear.label)}</a></p>`
      : "";
    // 英語の、計算結果のすぐ下の自作シートの案内（1行）。meta.gumroadNear = { product, text, label } と、body.html の <!-- GUMROAD_NEAR --> の両方が必要。
    // 下の gumroad 枠と違う商品でもよい。無料版があれば無料版、なければ製品版へのリンク。製品版だけの商品は label に値段を書く
    const GUMROAD_NEAR = "<!-- GUMROAD_NEAR -->";
    const gn = m.gumroadNear;
    const gnProduct = gn && gumroad[gn.product];
    if (tool.body.split(GUMROAD_NEAR).length - 1 !== (gn ? 1 : 0)) errors.push(`${tag}${tool.slug}: meta.gumroadNear と body.html の ${GUMROAD_NEAR} は1つずつ対で置いてください`);
    if (gn && !isEn) errors.push(`${tag}${tool.slug}: gumroadNear は英語ツールだけで使えます`);
    if (gn && !gnProduct) errors.push(`${tag}${tool.slug}: gumroadNear の商品「${gn.product}」が site.mjs にありません`);
    if (gnProduct && (gn.label.match(/\$[\d.]+/)?.[0] ?? "") !== (gnProduct.free ? "" : gnProduct.price)) errors.push(`${tag}${tool.slug}: gumroadNear の label の値段は、製品版だけの商品なら site.mjs の price と同じ、無料版なら書かないでください`);
    const gumroadNearHtml = gnProduct
      ? `<p class="near-shop" id="sheet-near"><span class="ad">Our sheet</span>${esc(gn.text)} → <a href="${esc(gnProduct.free || gnProduct.url)}" rel="noopener" target="_blank">${esc(gn.label)}</a></p>`
      : "";
    // 関連ツール（まだ無いものは黙って飛ばす）
    const related = (m.related || []).filter((x) => toolBySlug[x]);
    if (related.length) extra.push(`<section><h2>${t.related}</h2><div class="cards">${related.map((x) => toolCard(L, toolBySlug[x])).join("")}</div></section>`);
    // グループサイト
    if (m.group?.length) {
      extra.push(`<section><h2>${t.group}</h2><ul>${m.group
        .map((g) => {
          const gs = groupSites[g];
          if (!gs) {
            errors.push(`${tool.slug}: 不明な group "${g}"`);
            return "";
          }
          return `<li><a href="${gs.url}" rel="noopener">${esc(gs.name)}</a></li>`;
        })
        .join("")}</ul><p class="small">${t.groupNote}</p></section>`);
    }

    const faqLd = m.faq?.length
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: m.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          ...(isEn ? { inLanguage: "en" } : {}),
        }
      : null;
    const faqHtml = m.faq?.length
      ? `<section class="faq"><h2>${t.faq}</h2>${m.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</section>`
      : "";

    const appLd = {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: m.h1,
      description: m.description,
      url: ORIGIN + p,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: t.currency },
      ...(isEn ? { inLanguage: "en" } : {}),
    };

    // hreflang と言語切り替え
    let alternates = [];
    let langSwitch = null;
    if (enBuilt) {
      if (isEn && m.ja) {
        const jaP = `/tools/${m.ja}/`;
        alternates = altSet(jaP, p);
        langSwitch = switchTo("ja", jaP);
      } else if (isEn) {
        // 日本語版の無い英語ツール：hreflang は出さず、切り替えは日本語トップへ
        langSwitch = switchTo("ja", "/");
      } else if (enByJa[tool.slug]) {
        const enP = `${LANGS.en.base}/tools/${enByJa[tool.slug].slug}/`;
        alternates = altSet(p, enP);
        langSwitch = switchTo("en", enP);
      } else {
        langSwitch = switchTo("en", homePath(LANGS.en));
      }
    }

    const body = `${bc.html}
<article class="tool">
<h1>${esc(m.h1)}</h1>
<p class="lead">${esc(m.lead || m.description)}</p>
<p class="meta small">${t.updated}${esc(m.updated)}${m.hasAmazon !== false && hasAmazon ? t.adsNote : ""}</p>
${tool.body.replace(NEAR, () => nearHtml).replace(BOOTH_NEAR, () => boothNearHtml).replace(GUMROAD_NEAR, () => gumroadNearHtml)}
${faqHtml}
${extra.join("\n")}
</article>`;

    write(
      `${p.slice(1)}index.html`,
      layout({
        L,
        title: m.title,
        description: m.description,
        pathName: p,
        body,
        jsonLd: [appLd, bc.ld, ...(faqLd ? [faqLd] : [])],
        scripts: `<script type="module" src="${p}ui.js"></script>`,
        alternates,
        langSwitch,
      })
    );
    copyDir(tool.dir, path.join(dist, p.slice(1)), (n) => n.endsWith(".js"));
    sitemapUrls.push({ loc: p, lastmod: m.updated });
  }

  // --- トップ ---
  {
    const hp = homePath(L);
    const sections = L.categories
      .map((c) => {
        const list = tools.filter((x) => x.meta.category === c.key);
        if (!list.length) return "";
        return `<section id="${c.key}"><h2>${esc(c.name)}</h2><div class="cards">${list.map((x) => toolCard(L, x)).join("")}</div></section>`;
      })
      .join("\n");
    const body = `<section class="hero"><h1>${esc(s.name)}</h1><p>${esc(t.heroSub(s))}</p><p class="small">${esc(t.heroSmall)}</p></section>
<div id="tools">${sections}</div>
<section class="about-box"><h2>${esc(t.aboutBoxH)}</h2><p>${esc(t.aboutBox)}</p></section>`;
    const ld = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: s.name,
      url: ORIGIN + hp,
      description: s.description,
      inLanguage: L.code,
    };
    let alternates = [];
    let langSwitch = null;
    if (enBuilt) {
      alternates = altSet("/", homePath(LANGS.en));
      langSwitch = isEn ? switchTo("ja", "/") : switchTo("en", homePath(LANGS.en));
    }
    write(`${hp.slice(1)}index.html`, layout({ L, title: s.name, description: s.description, pathName: hp, body, jsonLd: [ld], alternates, langSwitch }));
    sitemapUrls.splice(sitemapStart, 0, { loc: hp, lastmod: tools.map((x) => x.meta.updated).sort().at(-1) || today, first: true });
  }

  // --- 固定ページ ---
  if (!fs.existsSync(L.pagesDir)) return;
  for (const f of fs.readdirSync(L.pagesDir).filter((f) => f.endsWith(".html"))) {
    const raw = fs.readFileSync(path.join(L.pagesDir, f), "utf8");
    const head = raw.match(/^<!--\s*title:\s*(.+?)\s*\|\s*description:\s*(.+?)\s*-->/);
    if (!head) {
      errors.push(`${isEn ? "en/" : ""}pages/${f}: 1行目に <!-- title: ... | description: ... --> がありません`);
      continue;
    }
    const name = f.replace(/\.html$/, "");
    const p = name === "404" ? "/404.html" : `${L.base}/${name}/`;
    let content = raw
      .slice(head[0].length)
      .replaceAll("{{site.name}}", esc(s.name))
      .replaceAll("{{site.url}}", esc(s.url))
      .replaceAll("{{site.since}}", esc(s.since))
      .replaceAll("{{site.contactEmail}}", esc(s.contactEmail))
      .replaceAll("{{today}}", today)
      .replace("<!-- TOOLLIST -->", `<div class="cards">${tools.map((x) => toolCard(L, x)).join("")}</div>`)
      // <!-- IF_AMAZON -->…<!-- /IF_AMAZON --> は amazonTag があるときだけ残す
      .replace(/<!-- IF_AMAZON -->([\s\S]*?)<!-- \/IF_AMAZON -->/g, (_, inner) => (showAmazon(L) && (!isEn || s.amazonTag) ? inner : ""));
    if (/\{\{[^}]+\}\}/.test(content)) errors.push(`${isEn ? "en/" : ""}pages/${f}: 置き換えられない {{...}} があります`);
    for (const [, href] of content.matchAll(/href="(\/[^"#]*)/g)) internalLinks.push([`${isEn ? "en/" : ""}pages/${f}`, href]);
    const bc = breadcrumb(L, [
      { name: t.home, path: homePath(L) },
      { name: head[1], path: p },
    ]);
    let alternates = [];
    let langSwitch = null;
    if (enBuilt && name !== "404") {
      const jaP = `/${name}/`;
      const enP = `${LANGS.en.base}/${name}/`;
      if (isEn) {
        alternates = altSet(jaP, enP);
        langSwitch = switchTo("ja", jaP);
      } else if (enPageNames.includes(name)) {
        alternates = altSet(jaP, enP);
        langSwitch = switchTo("en", enP);
      } else {
        langSwitch = switchTo("en", homePath(LANGS.en));
      }
    }
    const html = layout({
      L,
      title: head[1],
      description: head[2],
      pathName: p,
      body: `${name === "404" ? "" : bc.html}<article class="page">${content}</article>`,
      jsonLd: name === "404" ? [] : [bc.ld],
      noindex: name === "404",
      alternates,
      langSwitch: name === "404" ? null : langSwitch,
    });
    write(name === "404" ? "404.html" : `${p.slice(1)}index.html`, html);
    if (name !== "404") sitemapUrls.push({ loc: p });
  }
}

buildLang(LANGS.ja, jaTools);
if (enBuilt) buildLang(LANGS.en, enTools);
const toolCount = jaTools.length;
const pagesCount = sitemapUrls.filter((u) => !u.loc.includes("/tools/") && !u.first).length;

// ---------- public ----------
copyDir(path.join(root, "public"), dist);

// ---------- sitemap / robots ----------
{
  write(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls
      .map((u) => `  <url><loc>${ORIGIN}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`)
      .join("\n")}\n</urlset>\n`
  );
  write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
}

// ---------- 内部リンクのチェック ----------
for (const L of Object.values(LANGS)) internalLinks.push([`共有画像（${L.code}）`, L.t.ogImage]);
for (const [from, href] of internalLinks) {
  const clean = href.split("?")[0];
  const target = clean.endsWith("/") ? path.join(dist, clean, "index.html") : path.join(dist, clean);
  if (!fs.existsSync(target)) errors.push(`${from}: 存在しない内部リンク ${href}`);
}

// ---------- js・css の版の番号 ----------
errors.push(...stampVersions(dist).errors);

if (errors.length) {
  console.error("❌ ビルドの品質チェックに失敗しました:\n" + errors.map((e) => "  - " + e).join("\n"));
  process.exit(1);
}
const enCount = enBuilt ? ` / 英語ツール ${enTools.length} 本` : "";
console.log(`✅ build OK: ツール ${toolCount} 本${enCount} / 固定ページ ${pagesCount} 本（全言語）→ ${path.basename(dist)}/`);
