// 調査用（2回目）：パーサー設計のため、有望な3ソースの本文構造を詳しくログに出す。
// 本番の収集には使わない。各URLへのアクセスは1回ずつ。

const UA = "Mozilla/5.0 (compatible; anime-calendar-probe/0.2; +https://github.com/JunWedi/anime-calendar)";

const strip = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ").split("\n").map((s) => s.trim()).filter(Boolean);

async function get(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "ja" } });
  const html = await res.text();
  await new Promise((r) => setTimeout(r, 2000));
  return html;
}

// 指定パターンに一致した行の前後を出す
function around(lines: string[], re: RegExp, before: number, after: number, max: number) {
  let n = 0;
  for (let i = 0; i < lines.length && n < max; i++) {
    if (!re.test(lines[i])) continue;
    console.log(`  --- #${++n} (行${i})`);
    for (const l of lines.slice(Math.max(0, i - before), i + after + 1)) console.log(`    ${l.slice(0, 150)}`);
    i += after;
  }
}

// HTML のマークアップ構造（作品1件分のブロック）を見るため、生HTMLの一部を出す
function rawAround(html: string, needle: string, len = 1500) {
  const i = html.indexOf(needle);
  if (i < 0) return console.log(`  [raw] "${needle}" なし`);
  console.log(`  [raw] ${html.slice(Math.max(0, i - 300), i + len).replace(/\s+/g, " ")}`);
}

// 1. dアニメストア 冬・秋
for (const s of ["winter", "fall"]) {
  const url = `https://animestore.docomo.ne.jp/animestore/CF/${s}`;
  console.log(`\n=== danime-${s} ${url}`);
  const html = await get(url);
  const lines = strip(html);
  console.log(`  本文 ${lines.length}行。先頭80行:`);
  for (const l of lines.slice(0, 80)) console.log(`    ${l.slice(0, 150)}`);
  around(lines, /曜|配信開始|\d{1,2}:\d{2}/, 2, 3, 15);
  rawAround(html, "曜");
  // 作品データを読み込む JS 内の API URL
  const js = /src="([^"]*new_tv_renewal_[^"]+)"/.exec(html)?.[1];
  if (js) {
    const code = await get(new URL(js, url).toString());
    console.log(`  [js] ${js} ${code.length}B`);
    for (const m of code.matchAll(/["'`]([^"'`]*(?:api|json|rest|\.php|\/CF\/)[^"'`]*)["'`]/gi)) console.log(`    url候補: ${m[1].slice(0, 160)}`);
    console.log(`  [js] 先頭: ${code.slice(0, 1200).replace(/\s+/g, " ")}`);
  }
}

// 2. What's on Netflix 1月分
{
  const url = "https://www.whats-on-netflix.com/news/anime/netflix-anime-january-2027-release-dates/";
  console.log(`\n=== won ${url}`);
  const lines = strip(await get(url));
  around(lines, /Netflix Release Date|New Episodes|Finale Date/, 4, 2, 25);
}

// 3. アニメイトタイムズ 2027冬 一覧
{
  const url = "https://www.animatetimes.com/news/details.php?id=1795754339";
  console.log(`\n=== animatetimes ${url}`);
  const html = await get(url);
  const lines = strip(html);
  around(lines, /Netflix|Prime|プライム|Disney|ディズニー|dアニメ/, 6, 3, 20);
  rawAround(html, "最速配信", 2500);
}
