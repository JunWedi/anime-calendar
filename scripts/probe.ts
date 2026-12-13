// 調査用（3回目）：dアニメストアのシーズンページが作品データを読む REST API を特定する。
const UA = "Mozilla/5.0 (compatible; anime-calendar-probe/0.3; +https://github.com/JunWedi/anime-calendar)";
const BASE = "https://animestore.docomo.ne.jp";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "ja", Referer: `${BASE}/animestore/CF/winter` } });
  const body = await res.text();
  await sleep(2000);
  return { status: res.status, ct: res.headers.get("content-type"), body };
}

// 1. ページHTMLから、JS が参照する設定値（apiUrl, jsonCmsUrl など）を探す
const page = await get(`${BASE}/animestore/CF/winter`);
for (const m of page.body.matchAll(/(apiUrl|jsonCmsUrl|RESTAPI|getTvProgram|data-[a-z-]*(?:cours|season|tv)[a-z-]*)[^;\n]{0,200}/gi)) console.log(`[page] ${m[0].slice(0, 220)}`);
for (const m of page.body.matchAll(/<div[^>]+id="[^"]*(?:mon|tue|wed|thu|fri|sat|sun|week|program|list)[^"]*"[^>]*>/gi)) console.log(`[page-div] ${m[0].slice(0, 200)}`);

// 2. common.js から RESTAPI_ENDPOINT の定義を探す
const commonSrc = /src="([^"]*\/js\/cms\/common\.js[^"]*)"/.exec(page.body)?.[1] ?? "/js/cms/common.js";
const common = await get(new URL(commonSrc, BASE).toString());
console.log(`[common] ${common.status} ${common.body.length}B`);
for (const m of common.body.matchAll(/(RESTAPI_ENDPOINT|getTvProgram|apiUrl|jsonCmsUrl|restGet)[\s\S]{0,300}/g)) {
  console.log(`[common] ${m[0].replace(/\s+/g, " ").slice(0, 320)}`);
}

// 3. new_tv_renewal_winter.js 内の getTvProgram 呼び出し周辺
const jsSrc = /src="([^"]*new_tv_renewal_winter[^"]*)"/.exec(page.body)?.[1];
if (jsSrc) {
  const js = await get(new URL(jsSrc, BASE).toString());
  for (const m of js.body.matchAll(/[\s\S]{0,400}getTvProgram[\s\S]{0,600}/g)) console.log(`[tv-js] ${m[0].replace(/\s+/g, " ")}`);
  for (const m of js.body.matchAll(/[\s\S]{0,200}jsonCmsUrl[\s\S]{0,400}/g)) console.log(`[tv-js-cms] ${m[0].replace(/\s+/g, " ")}`);
}
