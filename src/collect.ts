import { mkdir, writeFile } from "node:fs/promises";
import { lookupChannels, lookupProgs, lookupTitles, FLAG, type Prog } from "./syoboi.ts";
import { serviceOf } from "./services.ts";
import { addDays, nowJst, parseSyoboiTime, rangeStamp, seasonLabel, to30h, DAY_BOUNDARY_HOUR, pad } from "./time.ts";
import type { Schedule, ServiceKey, Slot } from "./types.ts";

// 取得範囲：今日の5:00から14日分（初回が来週の新番組も拾うため2週間）
const RANGE_DAYS = 14;

// 番組枠の一覧から、ページ用の「毎週の枠」を組み立てる（ネットワーク非依存・テスト対象）
export function buildSlots(
  progs: Prog[],
  serviceByCh: Map<number, ServiceKey>,
  titles: Map<number, string>,
): Slot[] {
  type Pick = { prog: Prog; service: ServiceKey; day: number; time: string; date: string };
  // (作品, サービス) ごとに、範囲内で最も早い回を「毎週の枠」とみなす
  const earliest = new Map<string, Pick>();
  // 作品ごとの新番組初回日
  const firstNew = new Map<number, string>();

  for (const p of progs) {
    if (p.deleted || p.flag & FLAG.RERUN) continue;
    const service = serviceByCh.get(p.chId);
    if (!service) continue;
    const { day, time, date } = to30h(parseSyoboiTime(p.stTime));
    if (p.flag & FLAG.NEW) {
      const cur = firstNew.get(p.tid);
      if (!cur || date < cur) firstNew.set(p.tid, date);
    }
    const key = `${p.tid}:${service}`;
    const cur = earliest.get(key);
    if (!cur || p.stTime < cur.prog.stTime) earliest.set(key, { prog: p, service, day, time, date });
  }

  // 同じ作品・同じ曜日・同じ時刻のサービスを1枠にまとめる
  const slots = new Map<string, Slot>();
  for (const e of earliest.values()) {
    const key = `${e.prog.tid}:${e.day}:${e.time}`;
    const s = slots.get(key);
    if (s) {
      if (!s.services.includes(e.service)) s.services.push(e.service);
      continue;
    }
    const startDate = firstNew.get(e.prog.tid);
    slots.set(key, {
      tid: e.prog.tid,
      title: titles.get(e.prog.tid) ?? `TID ${e.prog.tid}`,
      day: e.day,
      time: e.time,
      services: [e.service],
      isNew: Boolean(startDate),
      startDate,
      count: e.prog.count,
    });
  }

  const minutes = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  return [...slots.values()].sort((a, b) => a.day - b.day || minutes(a.time) - minutes(b.time) || a.title.localeCompare(b.title, "ja"));
}

async function main() {
  const now = nowJst();
  // 5時前なら前日を起点にする
  const base = now.h < DAY_BOUNDARY_HOUR ? addDays(now.y, now.mo, now.d, -1) : { y: now.y, mo: now.mo, d: now.d };
  const end = addDays(base.y, base.mo, base.d, RANGE_DAYS);
  const range = `${rangeStamp(base.y, base.mo, base.d, DAY_BOUNDARY_HOUR)}-${rangeStamp(end.y, end.mo, end.d, DAY_BOUNDARY_HOUR)}`;

  const channels = await lookupChannels();
  const serviceByCh = new Map<number, ServiceKey>();
  for (const c of channels) {
    const s = serviceOf(c.name);
    if (s) serviceByCh.set(c.chId, s);
  }
  console.log(`配信系チャンネル: ${serviceByCh.size}件`, channels.filter((c) => serviceByCh.has(c.chId)).map((c) => `${c.chId}:${c.name}`).join(", "));
  if (!serviceByCh.size) throw new Error("配信系チャンネルが見つからない（ChLookup の形式が変わった可能性）");

  const progs = await lookupProgs([...serviceByCh.keys()], range);
  console.log(`番組枠: ${progs.length}件 (${range})`);
  const titles = await lookupTitles([...new Set(progs.map((p) => p.tid))]);
  const slots = buildSlots(progs, serviceByCh, titles);
  console.log(`ページ用の枠: ${slots.length}件`);
  if (!slots.length) throw new Error("枠が0件。前回のデータを残すため書き込まない");

  const schedule: Schedule = {
    generatedAt: `${now.y}-${pad(now.mo)}-${pad(now.d)}T${pad(now.h)}:${pad(now.mi)}:00+09:00`,
    season: seasonLabel(now),
    range: { from: `${base.y}-${pad(base.mo)}-${pad(base.d)}`, to: `${end.y}-${pad(end.mo)}-${pad(end.d)}` },
    slots,
    sources: ["https://cal.syoboi.jp/"],
  };
  await mkdir("data", { recursive: true });
  await writeFile("data/schedule.json", JSON.stringify(schedule, null, 2) + "\n");
}

// 直接実行されたときだけ動かす（テストからの import では動かさない）
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
