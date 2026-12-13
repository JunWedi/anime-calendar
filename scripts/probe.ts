// 調査用（4回目）：dアニメストアのシーズン一覧API（ページが使っている WS000118）の応答形式を確認する。
const UA = "Mozilla/5.0 (compatible; anime-calendar-probe/0.4; +https://github.com/JunWedi/anime-calendar)";
const BASE = "https://animestore.docomo.ne.jp";

for (const cours of ["202701", "202610"]) {
  const url = `${BASE}/animestore/rest/WS000118?cours=${cours}&includeOthersFlag=1&tvProgramFlag=1&vodTypeList=svod_tvod`;
  const res = await fetch(url, { headers: { "User-Agent": UA, Referer: `${BASE}/animestore/CF/winter`, Accept: "application/json" } });
  const text = await res.text();
  console.log(`\n=== cours=${cours} ${res.status} ${res.headers.get("content-type")} ${text.length}B`);
  try {
    const json = JSON.parse(text);
    // 構造を把握：トップのキーと、配列の最初の2要素
    const show = (v: unknown, path: string, depth: number): void => {
      if (depth > 3) return;
      if (Array.isArray(v)) {
        console.log(`  ${path}: array(${v.length})`);
        v.slice(0, 2).forEach((x, i) => console.log(`  ${path}[${i}] = ${JSON.stringify(x).slice(0, 900)}`));
      } else if (v && typeof v === "object") {
        for (const [k, x] of Object.entries(v)) show(x, `${path}.${k}`, depth + 1);
      } else console.log(`  ${path} = ${JSON.stringify(v)}`);
    };
    show(json, "$", 0);
  } catch {
    console.log(`  (JSONではない) ${text.slice(0, 500)}`);
  }
  await new Promise((r) => setTimeout(r, 2000));
}

// 追加データ（CMSのJSON）
{
  const url = `${BASE}/js/cms/new_tv_adddata_winter.json`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  const text = await res.text();
  console.log(`\n=== adddata ${res.status} ${text.length}B ${text.slice(0, 1500).replace(/\s+/g, " ")}`);
}
