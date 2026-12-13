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

  // テンプレートが使う短いキーに変換
  const data = sch.slots.map((s) => ({
    d: s.day,
    t: s.time,
    ttl: s.title,
    svc: s.services,
    k: s.kind,
    s: s.isNew ? md(s.startDate) : undefined,
    e: s.count ? `第${s.count}話` : undefined,
    n: s.isNew ? 1 : undefined,
  }));
  const g = sch.generatedAt.match(/^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  const meta = {
    season: sch.season,
    updated: g ? `${Number(g[1])}/${Number(g[2])} ${Number(g[3])}:${g[4]}` : "",
    sample,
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
