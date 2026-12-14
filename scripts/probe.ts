// 調査用：秋・夏ページの追加データJSONの中身
const UA = "Mozilla/5.0 (compatible; anime-calendar-probe/0.6; +https://github.com/JunWedi/anime-calendar)";
const BASE = "https://animestore.docomo.ne.jp";
for (const s of ["fall", "summer"]) {
  const r = await fetch(`${BASE}/js/cms/new_tv_adddata_${s}.json`, { headers: { "User-Agent": UA, Referer: `${BASE}/animestore/CF/${s}` } });
  const t = await r.text();
  let info = "";
  try { const j = JSON.parse(t); info = `items=${j.length} keys=${Object.keys(j[0] ?? {}).join(",")}\n  ${JSON.stringify(j.slice(0, 3)).slice(0, 900)}`; } catch { info = t.slice(0, 300); }
  console.log(`\n=== ${s} ${r.status} ${t.length}B ${info}`);
  // 曜日ごとの件数と workmaintxt のサンプル
  try { const j = JSON.parse(t) as Record<string, string>[]; const c: Record<string, number> = {}; for (const x of j) c[x.workweek ?? "?"] = (c[x.workweek ?? "?"] ?? 0) + 1; console.log(`  week: ${JSON.stringify(c)}`); console.log(`  maintxt: ${j.slice(0, 8).map((x) => x.workmaintxt).join(" | ")}`); } catch {}
  await new Promise((r) => setTimeout(r, 1500));
}
