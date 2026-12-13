import { XMLParser } from "fast-xml-parser";

// しょぼいカレンダー db.php クライアント
// 仕様: https://docs.cal.syoboi.jp/spec/db.php/
// 利用方針: 自動取得は許可されている。専用の User-Agent を付け、1日1回・最小限のリクエストにする。

const BASE = "https://cal.syoboi.jp/db.php";
const UA = "anime-calendar/0.1 (+https://github.com/JunWedi/anime-calendar)";

const parser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false, // 数値も文字列のまま受け取り、こちらで変換する
  isArray: (name) => ["ChItem", "ProgItem", "TitleItem"].includes(name),
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(params: Record<string, string>): Promise<unknown> {
  const url = `${BASE}?${new URLSearchParams(params)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  const xml = await res.text();
  await sleep(1000); // 連続アクセスを避ける
  return parser.parse(xml);
}

// XML のどこにあっても指定タグの配列を拾う（ルート要素名の違いに強くする）
function findItems(obj: unknown, tag: string): Record<string, string>[] {
  if (!obj || typeof obj !== "object") return [];
  const o = obj as Record<string, unknown>;
  if (Array.isArray(o[tag])) return o[tag] as Record<string, string>[];
  for (const v of Object.values(o)) {
    const found = findItems(v, tag);
    if (found.length) return found;
  }
  return [];
}

export type Channel = { chId: number; name: string };
export type Prog = {
  pid: number; tid: number; chId: number;
  stTime: string; count?: number; subTitle?: string;
  flag: number; deleted: boolean;
};

export async function lookupChannels(): Promise<Channel[]> {
  const xml = await get({ Command: "ChLookup", Fields: "ChID,ChName" });
  return findItems(xml, "ChItem").map((c) => ({ chId: Number(c.ChID), name: String(c.ChName ?? "") }));
}

export async function lookupProgs(chIds: number[], range: string): Promise<Prog[]> {
  const xml = await get({
    Command: "ProgLookup",
    ChID: chIds.join(","),
    Range: range,
    Fields: "PID,TID,ChID,StTime,Count,SubTitle,Flag,Deleted",
  });
  return findItems(xml, "ProgItem").map((p) => ({
    pid: Number(p.PID),
    tid: Number(p.TID),
    chId: Number(p.ChID),
    stTime: String(p.StTime),
    count: p.Count ? Number(p.Count) : undefined,
    subTitle: p.SubTitle || undefined,
    flag: Number(p.Flag || 0),
    deleted: p.Deleted === "1",
  }));
}

export async function lookupTitles(tids: number[]): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  // TID は1回100件まで
  for (let i = 0; i < tids.length; i += 100) {
    const xml = await get({ Command: "TitleLookup", TID: tids.slice(i, i + 100).join(","), Fields: "TID,Title" });
    for (const t of findItems(xml, "TitleItem")) map.set(Number(t.TID), String(t.Title));
  }
  return map;
}

// Flag のビット（https://docs.cal.syoboi.jp/spec/proginfo-flag/）
export const FLAG = { NOTE: 1, NEW: 2, FINAL: 4, RERUN: 8 } as const;
