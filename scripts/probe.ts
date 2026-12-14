// 調査用：dアニメの各シーズンページが使う API クエリの違いを確認する
const UA = "Mozilla/5.0 (compatible; anime-calendar-probe/0.5; +https://github.com/JunWedi/anime-calendar)";
const BASE = "https://animestore.docomo.ne.jp";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const get = async (u: string, ref?: string) => { const r = await fetch(u, { headers: { "User-Agent": UA, ...(ref ? { Referer: ref } : {}) } }); const t = await r.text(); await sleep(1500); return { s: r.status, t }; };

for (const season of ["summer", "fall", "winter"]) {
  const pageUrl = `${BASE}/animestore/CF/${season}`;
  const page = await get(pageUrl);
  const scripts = [...page.t.matchAll(/<script[^>]+src="([^"]+)"/gi)].map((m) => m[1]).filter((s) => !/jquery|gtm|analytics/i.test(s));
  console.log(`\n=== ${season} ${page.s} ${page.t.length}B scripts: ${scripts.join(" | ")}`);
  for (const src of scripts.filter((s) => /new_tv|cours|season|tv_|anime_/i.test(s))) {
    const js = await get(new URL(src, BASE).toString(), pageUrl);
    const u = js.t.replace(/\\x3d/g, "=").replace(/\\x26/g, "&");
    console.log(`  [js] ${src} ${js.t.length}B`);
    for (const m of u.matchAll(/(WS\d{6}[^"'\s]*|getTvProgram[^;]{0,200}|cours[^;,]{0,80}|[a-z_]+\.json)/gi)) console.log(`    ${m[0].slice(0, 220)}`);
  }
}
// cours を変えて API を直接試す
for (const c of ["202607", "202610", "202701"]) {
  const r = await get(`${BASE}/animestore/rest/WS000118?cours=${c}&includeOthersFlag=1&tvProgramFlag=1&vodTypeList=svod_tvod`, `${BASE}/animestore/CF/winter`);
  let n = "?"; try { const j = JSON.parse(r.t); n = `${j?.resultCd} works=${j?.data?.workList?.length}`; } catch {}
  console.log(`\n[api] cours=${c} ${r.s} ${n} ${r.t.slice(0, 160)}`);
}
