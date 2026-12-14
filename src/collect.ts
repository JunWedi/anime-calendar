import { mkdir, readFile, writeFile } from "node:fs/promises";
import { collectDanime } from "./sources/danime.ts";
import { collectAnimatetimes } from "./sources/animatetimes.ts";
import { nowJst, pad, seasonLabel } from "./time.ts";
import type { Kind, Schedule, Slot } from "./types.ts";

// 表記ゆれを吸収した作品キー（全角半角・空白・記号の違いを無視）
export const titleKey = (t: string) =>
  t.normalize("NFKC").toLowerCase()
    .replace(/^(tv|テレビ)?アニメ/, "")                 // 「TVアニメ『…』」のような前置き
    .replace(/【[^】]*(版|ver\.?)】/gi, "")              // 【オンエア版】などの版表記
    .replace(/[\s・･:：!！?？「」『』【】()（）\[\]〜~ー―-]/g, "");

const KIND_RANK: Kind[] = ["独占", "先行", "最速", "無料"];

// 同じ作品・同じ曜日・同じ時刻の枠をまとめる（ソースが違っても1枚のカードにする）
export function mergeSlots(slots: Slot[]): Slot[] {
  // 正確な時刻の枠を先に処理し、時刻が「放送時刻」の枠はあとで寄せる
  const ordered = [...slots].sort((a, b) => Number(Boolean(a.approx)) - Number(Boolean(b.approx)));
  const map = new Map<string, Slot>();
  for (const s of ordered) {
    let cur = map.get(`${titleKey(s.title)}|${s.day}|${s.time}`);
    // 放送時刻で代用した枠は、同じ作品・同じ曜日に正確な時刻の枠があればそこへまとめる
    if (!cur && s.approx) {
      cur = [...map.values()].find((x) => !x.approx && x.day === s.day && titleKey(x.title) === titleKey(s.title));
    }
    if (!cur) { map.set(`${titleKey(s.title)}|${s.day}|${s.time}`, { ...s, services: [...s.services] }); continue; }
    for (const sv of s.services) if (!cur.services.includes(sv)) cur.services.push(sv);
    if (s.kind && (!cur.kind || KIND_RANK.indexOf(s.kind) < KIND_RANK.indexOf(cur.kind))) cur.kind = s.kind;
    cur.approx = Boolean(cur.approx && s.approx); // どちらかが正確な時刻なら正確
    if (s.startDate && (!cur.startDate || s.startDate < cur.startDate)) cur.startDate = s.startDate;
  }
  const min = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  return [...map.values()].sort((a, b) => a.day - b.day || min(a.time) - min(b.time) || a.title.localeCompare(b.title, "ja"));
}

// 今の月から、dアニメストアのシーズンページ名（今期と来期）を決める
function danimeSeasons(mo: number): string[] {
  const names = ["winter", "spring", "summer", "fall"];
  const i = Math.floor((mo - 1) / 3);
  return [names[i], names[(i + 1) % 4]];
}

async function main() {
  const now = nowJst();
  const config = JSON.parse(await readFile("data/sources.json", "utf8")) as { animatetimes: string[] };
  let prev: Schedule | undefined;
  try { prev = JSON.parse(await readFile("data/schedule.json", "utf8")); } catch { /* 初回 */ }

  const all: Slot[] = [];
  const errors: string[] = [];
  const sources: string[] = [];

  // ソースごとに取得。失敗したら、そのソースの前回分を引き継ぐ
  const run = async (label: string, prefix: string, fn: () => Promise<Slot[]>) => {
    try {
      const slots = await fn();
      console.log(`${label}: ${slots.length}件`);
      if (!slots.length) throw new Error("0件");
      all.push(...slots);
      sources.push(prefix);
    } catch (e) {
      const msg = `${label}: ${(e as Error).message}`;
      console.error(msg);
      errors.push(msg);
      const carried = (prev?.slots ?? []).filter((s) => s.source.startsWith(prefix));
      all.push(...carried);
      if (carried.length) console.log(`  → 前回分 ${carried.length}件を引き継ぎ`);
    }
  };

  // dアニメは今期・来期のページを読み、作品IDで重ねる（来期ページの方が新しい情報なので上書き）。
  // どちらか取れれば成功とする（時期によって片方は未公開）
  await run("dアニメストア", "https://animestore.docomo.ne.jp/animestore/CF/", async () => {
    const byId = new Map<string, Slot>();
    for (const s of danimeSeasons(now.mo)) {
      try {
        const got = await collectDanime(s);
        console.log(`  dアニメ ${s}: ${got.length}件`);
        for (const { workId, ...slot } of got) byId.set(workId, slot);
      } catch (e) { console.log(`  dアニメ ${s}: ${(e as Error).message}（スキップ）`); }
    }
    return [...byId.values()];
  });
  for (const url of config.animatetimes) {
    await run(`アニメイトタイムズ`, url, () => collectAnimatetimes(url));
  }

  const slots = mergeSlots(all);
  console.log(`ページ用の枠: ${slots.length}件`);
  if (!slots.length) throw new Error("枠が0件。前回のデータを残すため書き込まない");

  const schedule: Schedule = {
    generatedAt: `${now.y}-${pad(now.mo)}-${pad(now.d)}T${pad(now.h)}:${pad(now.mi)}:00+09:00`,
    season: seasonLabel(now),
    slots,
    sources,
    errors,
  };
  await mkdir("data", { recursive: true });
  await writeFile("data/schedule.json", JSON.stringify(schedule, null, 2) + "\n");
}

// 直接実行されたときだけ動かす（テストからの import では動かさない）
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
