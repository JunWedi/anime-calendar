// 日時まわりのユーティリティ。すべて JST の「壁時計」として扱う。

// 深夜何時までを前日扱いにするか（5時 → 29:59 までが前日）
export const DAY_BOUNDARY_HOUR = 5;

export type Wall = { y: number; mo: number; d: number; h: number; mi: number };

// しょぼいカレの "2027-01-06 22:30:00" を分解
export function parseSyoboiTime(s: string): Wall {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s.trim());
  if (!m) throw new Error(`invalid time: ${s}`);
  const [, y, mo, d, h, mi] = m.map(Number);
  return { y, mo, d, h, mi };
}

// 曜日（0=月 … 6=日）
function weekdayMon0(y: number, mo: number, d: number): number {
  return (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() + 6) % 7;
}

function addDays(y: number, mo: number, d: number, n: number) {
  const t = new Date(Date.UTC(y, mo - 1, d + n));
  return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

const pad = (n: number) => String(n).padStart(2, "0");

// 30時制に変換：5時前なら前日の 24〜28 時として扱う
export function to30h(w: Wall): { day: number; time: string; date: string } {
  let { y, mo, d, h } = w;
  if (h < DAY_BOUNDARY_HOUR) {
    ({ y, mo, d } = addDays(y, mo, d, -1));
    h += 24;
  }
  return {
    day: weekdayMon0(y, mo, d),
    time: `${h}:${pad(w.mi)}`,
    date: `${y}-${pad(mo)}-${pad(d)}`,
  };
}

// 現在の JST 壁時計
export function nowJst(): Wall {
  const t = new Date(Date.now() + 9 * 3600e3);
  return {
    y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(),
    h: t.getUTCHours(), mi: t.getUTCMinutes(),
  };
}

// しょぼいカレの Range 形式 "YYYYMMDD_HHMMSS"
export function rangeStamp(y: number, mo: number, d: number, h: number): string {
  return `${y}${pad(mo)}${pad(d)}_${pad(h)}0000`;
}

export { addDays, pad };

// 季節表記（1-3月=冬, 4-6=春, 7-9=夏, 10-12=秋）。月末2週間は次クールを表示する
export function seasonLabel(w: Wall): string {
  let { y, mo } = w;
  if ([3, 6, 9, 12].includes(mo) && w.d >= 18) {
    mo += 1;
    if (mo > 12) { mo = 1; y += 1; }
  }
  const s = mo <= 3 ? "冬" : mo <= 6 ? "春" : mo <= 9 ? "夏" : "秋";
  return `${y}${s}`;
}
