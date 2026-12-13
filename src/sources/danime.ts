// dアニメストア：公式シーズンページ（/animestore/CF/{season}）が読み込んでいる JSON を使う。
//  - WS000118 … シーズンの TV 連動作品一覧（曜日 workWeek・時刻 workTime）
//  - new_tv_adddata_{season}.json … 新作の初回配信日時（"2027/01/04&nbsp;22:00"、30時制）
// どちらも公開ページがログインなしで取得しているもの。1日1回・各1リクエストに抑える。
import { fetchText } from "../http.ts";
import { normalize30h, weekly30h, ymdStr } from "../time.ts";
import type { Slot } from "../types.ts";

const BASE = "https://animestore.docomo.ne.jp";
// HTML 実体参照を戻す（タイトルに &nbsp; などが入っている）
const decode = (t: string) =>
  t.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();

const WEEK: Record<string, number> = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };

type Work = { workId: string; workInfo: { workTitle: string; workWeek?: string; workTime?: string; vodType?: string } };
type Add = { workid: string; workttl: string; workweek?: string; workmaintxt?: string; vodType?: string };

// シーズンページの JS から、API のクエリ（cours=YYYYMM 等）と追加データの JSON 名を読み取る
async function pageConfig(season: string) {
  const page = await fetchText(`${BASE}/animestore/CF/${season}`);
  const jsPath = /src="([^"]*new_tv_renewal_[a-z]+\.js[^"]*)"/.exec(page)?.[1];
  if (!jsPath) throw new Error(`dアニメ: ${season} のJSが見つからない`);
  const js = await fetchText(new URL(jsPath, BASE).toString());
  const unescaped = js.replace(/\\x3d/g, "=").replace(/\\x26/g, "&");
  const query = /WS000118\?[^"']*/.exec(unescaped)?.[0] ?? /getTvProgram\+"\?([^"]+)"/.exec(unescaped)?.[1];
  const add = /new_tv_adddata_[a-z]+\.json/.exec(unescaped)?.[0];
  if (!query) throw new Error(`dアニメ: ${season} のAPIクエリが見つからない`);
  return { query: query.startsWith("WS000118") ? query : `WS000118?${query}`, add };
}

export async function collectDanime(season: string): Promise<Slot[]> {
  const pageUrl = `${BASE}/animestore/CF/${season}`;
  const { query, add } = await pageConfig(season);

  const api = JSON.parse(await fetchText(`${BASE}/animestore/rest/${query}`, { Referer: pageUrl, Accept: "application/json" }));
  const works: Work[] = api?.data?.workList ?? [];
  const adds: Add[] = add ? JSON.parse(await fetchText(`${BASE}/js/cms/${add}`, { Referer: pageUrl })) : [];

  const slots = new Map<string, Slot>();

  // 新作：初回日時が分かる
  for (const a of adds) {
    const m = /(\d{4})\/(\d{1,2})\/(\d{1,2})(?:&nbsp;|\s)+(\d{1,2}):(\d{2})/.exec(a.workmaintxt ?? "");
    if (!m) continue;
    const [, y, mo, d, h, mi] = m.map(Number);
    const n = normalize30h({ y, mo, d }, h, mi);
    slots.set(a.workid, {
      title: decode(a.workttl), day: n.day, time: n.time, services: ["danime"],
      startDate: ymdStr(n.date), source: pageUrl,
    });
  }

  // 一覧：曜日と時刻（新作と重なるものは初回日時の方を優先）
  for (const w of works) {
    if (slots.has(w.workId)) continue;
    const day = WEEK[w.workInfo.workWeek ?? ""];
    const tm = /^(\d{1,2}):(\d{2})$/.exec(w.workInfo.workTime ?? "");
    if (day === undefined || !tm) continue;
    const { day: d30, time } = weekly30h(day, Number(tm[1]), Number(tm[2]));
    slots.set(w.workId, { title: decode(w.workInfo.workTitle), day: d30, time, services: ["danime"], source: pageUrl });
  }

  return [...slots.values()];
}
