import { mkdir, readFile, writeFile, access } from "node:fs/promises";
import type { Schedule } from "./types.ts";

// data/schedule.json（なければ sample.json）を読み、テンプレートに差し込んで dist/index.html を出力する

const useSample = process.argv.includes("--sample");

async function exists(p: string) {
  try { await access(p); return true; } catch { return false; }
}

// <script> 内に安全に埋め込むため、< と U+2028/2029 をエスケープ
const embed = (v: unknown) =>
  JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const md = (iso?: string) => {
  if (!iso) return undefined;
  const [, m, d] = iso.split("-").map(Number);
  return `${m}/${d}`;
};

async function main() {
  const sample = useSample || !(await exists("data/schedule.json"));
  const path = sample ? "data/sample.json" : "data/schedule.json";
  const sch: Schedule = JSON.parse(await readFile(path, "utf8"));

  // 今日（JST、5時前は前日）。新番組表示の判定に使う
  const jst = new Date(Date.now() + 9 * 3600e3 - 5 * 3600e3);
  const today = jst.toISOString().slice(0, 10);
  const weekAgo = new Date(jst.getTime() - 6 * 86400e3).toISOString().slice(0, 10);

  // テンプレートが使う短いキーに変換
  // s=開始日（まだ始まっていない作品だけ表示）、n=新番組（初回が直近1週間以内か未来）、a=時刻が放送基準
  const data = sch.slots.map((x) => ({
    d: x.day,
    t: x.time,
    ttl: x.title,
    svc: x.services,
    k: x.kind,
    s: x.startDate && x.startDate > today ? md(x.startDate) : undefined,
    n: x.startDate && x.startDate >= weekAgo ? 1 : undefined,
    a: x.approx ? 1 : undefined,
  }));
  const g = sch.generatedAt.match(/^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  const meta = {
    season: sch.season,
    updated: g ? `${Number(g[1])}/${Number(g[2])} ${Number(g[3])}:${g[4]}` : "",
    sample,
    errors: sch.errors ?? [],
  };

  const tpl = await readFile("template/index.html", "utf8");
  const html = tpl
    .replace("/*__DATA__*/[]", embed(data))
    .replace("/*__META__*/{}", embed(meta));
  if (html === tpl) throw new Error("テンプレートの差し込み位置が見つからない");

  await mkdir("dist", { recursive: true });
  await writeFile("dist/index.html", html);
  await writeFile("dist/.nojekyll", "");
  // 検索エンジンに載せない
  await writeFile("dist/robots.txt", "User-agent: *\nDisallow: /\n");
  console.log(`dist/index.html を出力（${path}、${data.length}件）`);
}

main().catch((e) => { console.error(e); process.exit(1); });
