// けいさん工房のビルド。依存なし（Node 標準のみ）。
//   src/tools/<slug>/ … meta.json / body.html / calc.js / ui.js
//   src/pages/<name>.html … 固定ページ（1行目に <!-- title: ... | description: ... -->）
//   public/ … そのままコピー
// 出力は dist/。品質チェックに落ちたら終了コード1で止まる（壊れたページを公開しないため）。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { site, categories, groupSites, booth, published } from "../src/site.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// OUT=フォルダー名 で出力先を変えられる（社員が並行して確認ビルドするとき用）
const dist = path.join(root, process.env.OUT || "dist");
// PREVIEW=slug1,slug2（または all）で未公開ツールも確認用にビルドする。公開（CI）では使わない
const preview = (process.env.PREVIEW || "").split(",").map((s) => s.trim()).filter(Boolean);
const errors = [];
const today = new Date().toISOString().slice(0, 10);
fs.rmSync(dist, { recursive: true, force: true });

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

// ---------- ツールの読み込み ----------
const toolsDir = path.join(root, "src", "tools");
const tools = fs
  .readdirSync(toolsDir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith("_"))
  .filter((e) => {
    if (published.includes(e.name)) return true;
    if (preview.includes("all") || preview.includes(e.name)) {
      console.log(`👀 ${e.name} は未公開だが PREVIEW でビルド`);
      return true;
    }
    console.log(`ℹ️ ${e.name} は未公開（src/site.mjs の published に無い）`);
    return false;
  })
  .map((e) => {
    const dir = path.join(toolsDir, e.name);
    const metaPath = path.join(dir, "meta.json");
    if (!fs.existsSync(metaPath)) {
      errors.push(`${e.name}: meta.json がありません`);
      return null;
    }
    const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
    if (meta.draft) return null;
    for (const f of ["body.html", "calc.js", "ui.js"]) {
      if (!fs.existsSync(path.join(dir, f))) errors.push(`${e.name}: ${f} がありません`);
    }
    for (const k of ["title", "h1", "description", "category", "updated"]) {
      if (!meta[k]) errors.push(`${e.name}: meta.json に ${k} がありません`);
    }
    if (meta.category && !categories.some((c) => c.key === meta.category))
      errors.push(`${e.name}: 不明な category "${meta.category}"`);
    const body = fs.existsSync(path.join(dir, "body.html")) ? fs.readFileSync(path.join(dir, "body.html"), "utf8") : "";
    return { slug: e.name, dir, meta, body };
  })
  .filter(Boolean)
  .sort((a, b) => (a.meta.order ?? 99) - (b.meta.order ?? 99));

const toolBySlug = Object.fromEntries(tools.map((t) => [t.slug, t]));
for (const s of published) if (!toolBySlug[s]) errors.push(`published にある ${s} のツールが見つかりません`);

// ---------- 共通部品 ----------
function amazonUrl(q) {
  const u = new URL("https://www.amazon.co.jp/s");
  u.searchParams.set("k", q);
  if (site.amazonTag) u.searchParams.set("tag", site.amazonTag);
  return u.toString();
}

function layout({ title, description, pathName, body, jsonLd = [], scripts = "", noindex = false }) {
  const canonical = site.url + pathName;
  const fullTitle = pathName === "/" ? `${site.name}｜${site.tagline}` : `${title}｜${site.name}`;
  return `<!doctype html>
<html lang="${site.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ""}<meta property="og:type" content="${pathName === "/" ? "website" : "article"}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta name="twitter:card" content="summary">
<meta name="theme-color" content="#0f766e">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
${jsonLd.map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join("\n")}
</head>
<body>
<header class="site-header"><div class="wrap">
<a class="logo" href="/"><img src="/favicon.svg" alt="" width="28" height="28">${esc(site.name)}</a>
<nav><a href="/#tools">ツール一覧</a><a href="/about/">運営者</a></nav>
</div></header>
<main class="wrap">
${body}
</main>
<footer class="site-footer"><div class="wrap">
<p class="small">入力した値はお使いのブラウザの中だけで計算し、外部に送信しません。計算結果は目安です。重要な判断の前には公式情報や専門家にご確認ください。</p>
<p class="small">当サイトは Amazon.co.jp を宣伝しリンクすることによってサイトが紹介料を獲得できる手段を提供することを目的に設定されたアフィリエイトプログラムである、Amazonアソシエイト・プログラムの参加者です。</p>
<nav class="foot-nav"><a href="/">トップ</a><a href="/about/">運営者情報</a><a href="/privacy/">プライバシーポリシー</a><a href="/contact/">お問い合わせ</a></nav>
<p class="small">© ${new Date().getFullYear()} ${esc(site.name)}</p>
</div></footer>
${scripts}
</body>
</html>
`;
}

function breadcrumb(items) {
  // items: [{name, path}]
  const html = `<nav class="crumbs" aria-label="パンくずリスト">${items
    .map((it, i) => (i < items.length - 1 ? `<a href="${it.path}">${esc(it.name)}</a>` : `<span>${esc(it.name)}</span>`))
    .join(" › ")}</nav>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: site.url + it.path })),
  };
  return { html, ld };
}

function toolCard(t) {
  return `<a class="card" href="/tools/${t.slug}/"><strong>${esc(t.meta.short || t.meta.h1)}</strong><span>${esc(t.meta.cardText || t.meta.description)}</span></a>`;
}

// ---------- ツールページ ----------
const internalLinks = []; // [from, href]

for (const t of tools) {
  const m = t.meta;
  const p = `/tools/${t.slug}/`;
  const cat = categories.find((c) => c.key === m.category);
  const bc = breadcrumb([
    { name: "トップ", path: "/" },
    { name: cat?.name ?? "", path: `/#${m.category}` },
    { name: m.short || m.h1, path: p },
  ]);

  // 品質チェック：本文に必須の節があるか
  for (const need of ["計算の考え方", "注意"]) {
    if (!t.body.includes(need)) errors.push(`${t.slug}: body.html に「${need}」の節がありません`);
  }
  if (!/https?:\/\//.test(t.body) && !(m.sources && m.sources.length))
    errors.push(`${t.slug}: 根拠のURL（body.html か meta.sources）がありません`);
  for (const [, href] of t.body.matchAll(/href="(\/[^"#]*)/g)) internalLinks.push([t.slug, href]);

  const extra = [];
  // 根拠
  if (m.sources?.length) {
    extra.push(`<section class="sources"><h2>根拠・参考にした資料</h2><ul>${m.sources
      .map((s) => `<li><a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.name)}</a>${s.note ? `（${esc(s.note)}）` : ""}</li>`)
      .join("")}</ul><p class="small">確認日：${esc(m.checked || m.updated)}</p></section>`);
  }
  // BOOTH
  if (m.booth) {
    const b = booth[m.booth];
    if (!b) errors.push(`${t.slug}: 不明な booth "${m.booth}"`);
    else
      extra.push(`<aside class="promo"><p class="promo-label">Excel 版もあります（自作のシートです）</p><p><strong>${esc(b.name)}</strong></p><p>${esc(m.boothText || "このツールの計算をもとに、比較や記録まで Excel でできるシートを BOOTH で配布しています。まず無料お試し版で使い勝手を確かめられます。")}</p><p><a class="btn" href="${b.free}" rel="noopener" target="_blank">無料お試し版を見る（BOOTH）</a> <a href="${b.paid}" rel="noopener" target="_blank">製品版（${esc(b.price)}）</a></p></aside>`);
  }
  // Amazon（検索リンク）
  if (m.amazon?.length) {
    extra.push(`<aside class="shop"><h2>${esc(m.amazonTitle || "関連する商品を探す")}</h2><ul>${m.amazon
      .map((a) => `<li><a href="${esc(amazonUrl(a.q))}" rel="sponsored noopener" target="_blank">${esc(a.label)}（Amazon）</a></li>`)
      .join("")}</ul><p class="small">※ Amazon のリンクはアフィリエイトリンクです。購入されると当サイトに紹介料が入ることがあります（価格は変わりません）。</p></aside>`);
  }
  // 関連ツール
  const related = (m.related || []).filter((s) => {
    if (!toolBySlug[s]) {
      // まだ無いツールは黙って飛ばす（公開順の都合）
      return false;
    }
    return true;
  });
  if (related.length) extra.push(`<section><h2>関連ツール</h2><div class="cards">${related.map((s) => toolCard(toolBySlug[s])).join("")}</div></section>`);
  // グループサイト
  if (m.group?.length) {
    extra.push(`<section><h2>関連サイト</h2><ul>${m.group
      .map((g) => {
        const gs = groupSites[g];
        if (!gs) {
          errors.push(`${t.slug}: 不明な group "${g}"`);
          return "";
        }
        return `<li><a href="${gs.url}" rel="noopener">${esc(gs.name)}</a></li>`;
      })
      .join("")}</ul><p class="small">同じ運営グループのサイトです。</p></section>`);
  }

  const faqLd = m.faq?.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: m.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      }
    : null;
  const faqHtml = m.faq?.length
    ? `<section class="faq"><h2>よくある質問</h2>${m.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</section>`
    : "";

  const appLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: m.h1,
    description: m.description,
    url: site.url + p,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "JPY" },
  };

  const body = `${bc.html}
<article class="tool">
<h1>${esc(m.h1)}</h1>
<p class="lead">${esc(m.lead || m.description)}</p>
<p class="meta small">更新日：${esc(m.updated)}${m.hasAmazon !== false && m.amazon?.length ? "　｜　このページには広告（Amazonアソシエイト）を含みます" : ""}</p>
${t.body}
${faqHtml}
${extra.join("\n")}
</article>`;

  write(
    `tools/${t.slug}/index.html`,
    layout({
      title: m.title,
      description: m.description,
      pathName: p,
      body,
      jsonLd: [appLd, bc.ld, ...(faqLd ? [faqLd] : [])],
      scripts: `<script type="module" src="/tools/${t.slug}/ui.js"></script>`,
    })
  );
  copyDir(t.dir, path.join(dist, "tools", t.slug), (n) => n.endsWith(".js"));
}

// ---------- トップ ----------
{
  const sections = categories
    .map((c) => {
      const list = tools.filter((t) => t.meta.category === c.key);
      if (!list.length) return "";
      return `<section id="${c.key}"><h2>${esc(c.name)}</h2><div class="cards">${list.map(toolCard).join("")}</div></section>`;
    })
    .join("\n");
  const body = `<section class="hero"><h1>${esc(site.name)}</h1><p>${esc(site.tagline)}。登録不要・無料で、スマホでもそのまま使えます。</p><p class="small">入力した値はお使いのブラウザの中だけで計算し、どこにも送信しません。</p></section>
<div id="tools">${sections}</div>
<section class="about-box"><h2>このサイトについて</h2><p>ポータブル電源・3Dプリンター・電動工具・家計など、買う前や使う前に「結局いくつ必要？いくらかかる？」を確かめたい場面の計算ツールを集めています。計算式と前提はそれぞれのページに書き、根拠にした公式資料へのリンクを付けています。</p></section>`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.name,
    url: site.url + "/",
    description: site.description,
    inLanguage: "ja",
  };
  write("index.html", layout({ title: site.name, description: site.description, pathName: "/", body, jsonLd: [ld] }));
}

// ---------- 固定ページ ----------
const pagesDir = path.join(root, "src", "pages");
const pages = [];
for (const f of fs.readdirSync(pagesDir).filter((f) => f.endsWith(".html"))) {
  const raw = fs.readFileSync(path.join(pagesDir, f), "utf8");
  const head = raw.match(/^<!--\s*title:\s*(.+?)\s*\|\s*description:\s*(.+?)\s*-->/);
  if (!head) {
    errors.push(`pages/${f}: 1行目に <!-- title: ... | description: ... --> がありません`);
    continue;
  }
  const name = f.replace(/\.html$/, "");
  const p = name === "404" ? "/404.html" : `/${name}/`;
  let content = raw
    .slice(head[0].length)
    .replaceAll("{{site.name}}", esc(site.name))
    .replaceAll("{{site.url}}", esc(site.url))
    .replaceAll("{{site.since}}", esc(site.since))
    .replaceAll("{{site.contactEmail}}", esc(site.contactEmail))
    .replaceAll("{{today}}", today)
    .replace("<!-- TOOLLIST -->", `<div class="cards">${tools.map(toolCard).join("")}</div>`);
  if (/\{\{[^}]+\}\}/.test(content)) errors.push(`pages/${f}: 置き換えられない {{...}} があります`);
  for (const [, href] of content.matchAll(/href="(\/[^"#]*)/g)) internalLinks.push([`pages/${f}`, href]);
  const bc = breadcrumb([
    { name: "トップ", path: "/" },
    { name: head[1], path: p },
  ]);
  const html = layout({
    title: head[1],
    description: head[2],
    pathName: p,
    body: `${name === "404" ? "" : bc.html}<article class="page">${content}</article>`,
    jsonLd: name === "404" ? [] : [bc.ld],
    noindex: name === "404",
  });
  write(name === "404" ? "404.html" : `${name}/index.html`, html);
  if (name !== "404") pages.push(p);
}

// ---------- public ----------
copyDir(path.join(root, "public"), dist);

// ---------- sitemap / robots ----------
{
  const urls = [
    { loc: "/", lastmod: tools.map((t) => t.meta.updated).sort().at(-1) || today },
    ...tools.map((t) => ({ loc: `/tools/${t.slug}/`, lastmod: t.meta.updated })),
    ...pages.map((p) => ({ loc: p })),
  ];
  write(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${site.url}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`)
      .join("\n")}\n</urlset>\n`
  );
  write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
}

// ---------- 内部リンクのチェック ----------
for (const [from, href] of internalLinks) {
  const clean = href.split("?")[0];
  const target = clean.endsWith("/") ? path.join(dist, clean, "index.html") : path.join(dist, clean);
  if (!fs.existsSync(target)) errors.push(`${from}: 存在しない内部リンク ${href}`);
}

if (errors.length) {
  console.error("❌ ビルドの品質チェックに失敗しました:\n" + errors.map((e) => "  - " + e).join("\n"));
  process.exit(1);
}
console.log(`✅ build OK: ツール ${tools.length} 本 / 固定ページ ${pages.length} 本 → dist/`);
