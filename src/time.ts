// 日時まわりのユーティリティ。すべて JST の「壁時計」として扱う。

// 深夜何時までを前日扱いにするか（5時 → 29:59 までが前日）
export const DAY_BOUNDARY_HOUR = 5;

export const pad = (n: number) => String(n).padStart(2, "0");

export type Ymd = { y: number; mo: number; d: number };

export function addDays({ y, mo, d }: Ymd, n: number): Ymd {
  const t = new Date(Date.UTC(y, mo - 1, d + n));
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

// 曜日（0=月 … 6=日）
export function weekdayMon0({ y, mo, d }: Ymd): number {
  return (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() + 6) % 7;
}

export const ymdStr = ({ y, mo, d }: Ymd) => `${y}-${pad(mo)}-${pad(d)}`;

// 「日付 + 時刻（24時超えも可）」を30時制の放送日・時刻に正規化する。
// 例: 1/7 1:30 → 1/6 25:30、1/6 25:30 → そのまま、1/6 30:00 → 1/7 6:00
export function normalize30h(date: Ymd, h: number, mi: number): { date: Ymd; day: number; time: string } {
  let dt = date;
  while (h >= 24 + DAY_BOUNDARY_HOUR) { h -= 24; dt = addDays(dt, 1); }
  if (h < DAY_BOUNDARY_HOUR) { h += 24; dt = addDays(dt, -1); }
  return { date: dt, day: weekdayMon0(dt), time: `${h}:${pad(mi)}` };
}

// 曜日と時刻だけ分かる場合（例: 土 0:00 → 金 24:00）
export function weekly30h(day: number, h: number, mi: number): { day: number; time: string } {
  if (h < DAY_BOUNDARY_HOUR) return { day: (day + 6) % 7, time: `${h + 24}:${pad(mi)}` };
  return { day, time: `${h}:${pad(mi)}` };
}

// 現在の JST
export function nowJst(): Ymd & { h: number; mi: number } {
  const t = new Date(Date.now() + 9 * 3600e3);
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes() };
}

// 季節表記（1-3月=冬, 4-6=春, 7-9=夏, 10-12=秋）。クール最終月の18日以降は次クールを表示する
export function seasonLabel({ y, mo, d }: Ymd): string {
  if ([3, 6, 9, 12].includes(mo) && d >= 18) {
    mo += 1;
    if (mo > 12) { mo = 1; y += 1; }
  }
  const s = mo <= 3 ? "冬" : mo <= 6 ? "春" : mo <= 9 ? "夏" : "秋";
  return `${y}${s}`;
}
