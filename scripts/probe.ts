// 調査用：候補ページを「素のHTTP取得」と「ブラウザ描画」の両方で取得し、
// 配信日のデータがどこにあるか（HTML本文 / JS描画 / JSON API）をログに出す。
// 本番の収集には使わない。各URLへのアクセスは1回ずつ。
import { chromium } from "playwright";

const TARGETS: { name: string; url: string }[] = [
  // dアニメストア公式のシーズン一覧
  { name: "danime-winter", url: "https://animestore.docomo.ne.jp/animestore/CF/winter" },
  { name: "danime-fall", url: "https://animestore.docomo.ne.jp/animestore/CF/fall" },
  // 4サービスの配信予定カレンダー（第三者サイト）
  { name: "ap-danime", url: "https://animephilia.net/danimestore-new-animes-calendar/" },
  { name: "ap-netflix", url: "https://animephilia.net/netflix-new-animes-calendar/" },
  { name: "ap-prime", url: "https://animephilia.net/amazon-prime-video-new-animes-calendar/" },
  { name: "ap-disney", url: "https://animephilia.net/disney-plus-anime-arrival-calendar/" },
  // Netflix の月別アニメ配信日（英語）
  { name: "won-jan2027", url: "https://www.whats-on-netflix.com/news/anime/netflix-anime-january-2027-release-dates/" },
  // アニメイトタイムズの来期一覧（作品ごとの配信サービス）
  { name: "animatetimes", url: "https://www.animatetimes.com/news/details.php?id=1795754339" },
];

const UA = "Mozilla/5.0 (compatible; anime-calendar-probe/0.1; +https://github.com/JunWedi/anime-calendar)";
const KEYWORDS = ["配信", "2027", "1月", "曜", "Netflix", "Prime", "Disney", "dアニメ"];
// 日付っぽい行（1/6、1月6日、2027-01-06、January 6 など）
const DATE_RE = /(\d{1,2}\/\d{1,2}|\d{1,2}月\d{1,2}日|20\d\d[-/.]\d{1,2}[-/.]\d{1,2}|(January|February|March|December) \d{1,2})/;

const strip = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/[ \t]+/g, " ")
    .split("\n").map((s) => s.trim()).filter(Boolean);

const hits = (lines: string[]) =>
  KEYWORDS.map((k) => `${k}:${lines.filter((l) => l.includes(k)).length}`).join(" ");

const sampleLines = (lines: string[], n = 12) =>
  lines.filter((l) => DATE_RE.test(l) && l.length < 160).slice(0, n);

async function plain(url: string) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "ja" } });
    const html = await res.text();
    const lines = strip(html);
    const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim();
    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/gi)].map((m) => m[1]).slice(0, 12);
    // HTML内に埋め込まれたJSON（__NEXT_DATA__ など）の有無
    const embedded = ["__NEXT_DATA__", "__NUXT__", "application/ld+json", "window.__INITIAL", "data-json"].filter((k) => html.includes(k));
    console.log(`  [plain] ${res.status} ${html.length}B title="${title?.slice(0, 80)}"`);
    console.log(`  [plain] 本文行数=${lines.length} ${hits(lines)} 埋め込み=${embedded.join(",") || "なし"}`);
    console.log(`  [plain] scripts: ${scripts.join(" | ")}`);
    for (const l of sampleLines(lines)) console.log(`    · ${l}`);
  } catch (e) {
    console.log(`  [plain] ERROR ${(e as Error).message}`);
  }
}

async function rendered(browser: import("playwright").Browser, url: string) {
  const ctx = await browser.newContext({ userAgent: UA, locale: "ja-JP" });
  const page = await ctx.newPage();
  const apis: string[] = [];
  page.on("response", async (r) => {
    const ct = r.headers()["content-type"] ?? "";
    const t = r.request().resourceType();
    if ((t === "xhr" || t === "fetch") && /json|javascript|text/.test(ct)) apis.push(`${r.status()} ${ct.split(";")[0]} ${r.url().slice(0, 160)}`);
  });
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
    const text = await page.evaluate(() => document.body?.innerText ?? "");
    const lines = text.split("\n").map((s) => s.trim()).filter(Boolean);
    // iframe（Googleカレンダー埋め込み等）と表・画像の数
    const info = await page.evaluate(() => ({
      iframes: [...document.querySelectorAll("iframe")].map((f) => f.src).filter(Boolean).slice(0, 5),
      tables: document.querySelectorAll("table").length,
      imgs: document.querySelectorAll("article img, .entry-content img").length,
    }));
    console.log(`  [render] 本文行数=${lines.length} ${hits(lines)} table=${info.tables} 記事内img=${info.imgs}`);
    if (info.iframes.length) console.log(`  [render] iframes: ${info.iframes.join(" | ")}`);
    for (const a of apis.slice(0, 15)) console.log(`  [render] api: ${a}`);
    for (const l of sampleLines(lines)) console.log(`    · ${l}`);
  } catch (e) {
    console.log(`  [render] ERROR ${(e as Error).message.split("\n")[0]}`);
  } finally {
    await ctx.close();
  }
}

const browser = await chromium.launch();
for (const t of TARGETS) {
  console.log(`\n=== ${t.name} ${t.url}`);
  await plain(t.url);
  await rendered(browser, t.url);
  await new Promise((r) => setTimeout(r, 2000));
}
await browser.close();
