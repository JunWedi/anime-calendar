// 配信サービスのキー（テンプレート側の SVC 定義と一致させる）
export type ServiceKey =
  | "danime" | "abema" | "unext" | "dmm" | "nico"
  | "netflix" | "prime" | "hulu" | "disney" | "bandai" | "lemino" | "fod";

// ページに出す1枠 = 1作品 × 30時制の曜日・時刻（同時刻のサービスはまとめる）
export type Slot = {
  tid: number;            // しょぼいカレンダーの作品ID
  title: string;
  day: number;            // 0=月 … 6=日（30時制での曜日）
  time: string;           // "25:30" のような30時制
  services: ServiceKey[];
  kind?: "最速" | "先行" | "独占" | "無料";
  isNew: boolean;         // 取得範囲内に新番組フラグ付きの回がある
  startDate?: string;     // 新番組の初回日（YYYY-MM-DD、30時制の日付）
  count?: number;         // 直近の話数
};

export type Schedule = {
  generatedAt: string;    // ISO 8601（JST）
  season: string;         // 例: "2027冬"
  range: { from: string; to: string };
  slots: Slot[];
  sources: string[];
};
