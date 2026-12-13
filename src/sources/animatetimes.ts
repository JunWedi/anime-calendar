// アニメイトタイムズの「今期アニメ 最速放送＆放送日順一覧」から、Netflix・Prime Video・Disney+ の作品を拾う。
// 取り出すのは事実（作品名・日付・時刻・配信サービス名）だけで、記事の文章や画像は使わない。
//
// 記事本文は次の並び（HTML をテキスト化した行）:
//   2027年01月05日（火）            ← 日付見出し
//   作品名
//   【最速放送】
//   22:00～　TOKYO MX               ← TV最速放送（配信が最速なら "17:00～　Disney+"）
//   【配信サービス】
//   ABEMA、Amazon Prime Video、…
//   ※2027年1月6日（水）22:30～dアニメストア、ABEMAにて地上波1週間先行・見放題独占配信   ← 注記（任意）
//   関連記事
import { fetchText } from "../http.ts";
import { normalize30h, ymdStr } from "../time.ts";
import type { Kind, ServiceKey, Slot } from "../types.ts";

const TARGETS: [ServiceKey, RegExp][] = [
  ["netflix", /netflix/i],
  ["prime", /prime\s*video|プライム\s*ビデオ/i],
  ["disney", /disney\s*\+|ディズニープラス/i],
];

const servicesIn = (s: string) => TARGETS.filter(([, re]) => re.test(s)).map(([k]) => k);

export function toLines(html: string): string[] {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "\n")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;/g, "'").replace(/&quot;/g, '"')
    .split("\n").map((s) => s.replace(/[ \t　]+/g, " ").trim()).filter(Boolean);
}

const DATE_HEAD = /^(\d{4})年(\d{1,2})月(\d{1,2})日[（(].[）)]$/;
const TIME = /^(\d{1,2}):(\d{2})/;
// 注記内の日時：2027年1月6日（水）22:30～ / 2026年12月30日(水)～ / 1月9日（金）23時30分より
const NOTE_DT = /(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日[（(].[）)]\s*(?:(\d{1,2})[:時](\d{2})分?)?/;

function kindOf(note: string): Kind | undefined {
  if (/独占/.test(note)) return "独占";
  if (/先行/.test(note)) return "先行";
  if (/最速/.test(note)) return "最速";
  if (/無料/.test(note)) return "無料";
  return undefined;
}

export function parseAnimatetimes(lines: string[], source: string): Slot[] {
  const out: Slot[] = [];
  let date: { y: number; mo: number; d: number } | undefined;

  for (let i = 0; i < lines.length; i++) {
    const dh = DATE_HEAD.exec(lines[i]);
    if (dh) { date = { y: +dh[1], mo: +dh[2], d: +dh[3] }; continue; }
    if (lines[i] !== "【最速放送】" || !date) continue;

    const title = lines[i - 1];
    const air = lines[i + 1] ?? "";
    const t = TIME.exec(air);
    // 【配信サービス】と注記を「関連記事」まで集める
    let svcLine = "";
    const notes: string[] = [];
    for (let j = i + 2; j < Math.min(lines.length, i + 12); j++) {
      const l = lines[j];
      if (l === "関連記事" || l === "【最速放送】" || DATE_HEAD.test(l)) break;
      if (l === "【配信サービス】") { svcLine = lines[j + 1] ?? ""; j++; continue; }
      if (l.startsWith("※")) notes.push(l);
    }

    // 対象サービス：最速放送が配信そのもの（例「17:00～　Disney+」）＋配信サービス欄
    const fastest = servicesIn(air);
    const listed = servicesIn(svcLine);
    const wanted = new Set<ServiceKey>([...fastest, ...listed]);
    if (!wanted.size) continue;

    // 注記に「日時＋サービス名＋にて」があれば、そのサービスは注記の日時を使う（先行配信など）
    for (const note of notes) {
      const seg = note.split(/にて|で配信/)[0];
      const svc = servicesIn(seg);
      const m = NOTE_DT.exec(seg);
      if (!svc.length || !m) continue;
      const y = m[1] ? +m[1] : (+m[2] < date.mo - 6 ? date.y + 1 : date.y);
      const hasTime = m[4] !== undefined;
      const n = normalize30h({ y, mo: +m[2], d: +m[3] }, hasTime ? +m[4] : (t ? +t[1] : 0), hasTime ? +m[5] : (t ? +t[2] : 0));
      out.push({
        title, day: n.day, time: n.time, services: svc, kind: kindOf(note),
        approx: !hasTime, startDate: ymdStr(n.date), source,
      });
      svc.forEach((s) => wanted.delete(s));
    }

    if (!wanted.size || !t) continue;
    const n = normalize30h(date, +t[1], +t[2]);
    out.push({
      title, day: n.day, time: n.time, services: [...wanted],
      // 最速放送が配信サービス自身なら時刻は正確、TV局なら配信時刻は不明（放送時刻で代用）
      approx: !fastest.length,
      kind: fastest.length ? "最速" : undefined,
      startDate: ymdStr(n.date), source,
    });
  }
  return out;
}

export async function collectAnimatetimes(url: string): Promise<Slot[]> {
  const html = await fetchText(url);
  return parseAnimatetimes(toLines(html), url);
}
