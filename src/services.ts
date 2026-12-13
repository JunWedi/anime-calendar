import type { ServiceKey } from "./types.ts";

// しょぼいカレのチャンネル名 → 配信サービスの対応。
// ChID は固定せず、毎回 ChLookup の名前で判定する（チャンネル追加に追従するため）。
export const SERVICE_PATTERNS: [ServiceKey, RegExp][] = [
  ["danime", /dアニメ/i],
  ["abema", /abema/i],
  ["unext", /u-?next/i],
  ["dmm", /dmm\s*tv/i],
  ["nico", /ニコニコ|ニコ生|niconico/i],
  ["netflix", /netflix/i],
  ["prime", /prime\s*video|amazon/i],
  ["hulu", /hulu/i],
  ["disney", /disney/i],
  ["bandai", /バンダイチャンネル/],
  ["lemino", /lemino/i],
  ["fod", /^FOD|フジテレビオンデマンド/i],
];

export function serviceOf(chName: string): ServiceKey | undefined {
  return SERVICE_PATTERNS.find(([, re]) => re.test(chName))?.[0];
}
