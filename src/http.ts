// 共通の HTTP 取得。専用 User-Agent を付け、アクセスの間隔を空ける。
const UA = "Mozilla/5.0 (compatible; anime-calendar/0.2; +https://github.com/JunWedi/anime-calendar)";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchText(url: string, headers: Record<string, string> = {}): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "ja", ...headers } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  const body = await res.text();
  await sleep(1500);
  return body;
}
