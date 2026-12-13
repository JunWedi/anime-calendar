// 配信サービスのキー（テンプレート側の SVC 定義と一致させる）
export type ServiceKey = "danime" | "netflix" | "prime" | "disney";
export const SERVICES: ServiceKey[] = ["danime", "netflix", "prime", "disney"];

export type Kind = "最速" | "先行" | "独占" | "無料";

// ページに出す1枠 = 1作品 × 30時制の曜日・時刻（同時刻のサービスはまとめる）
export type Slot = {
  title: string;
  day: number;            // 0=月 … 6=日（30時制での曜日）
  time: string;           // "25:30" のような30時制
  services: ServiceKey[];
  kind?: Kind;
  approx?: boolean;       // 時刻が配信ではなくTV最速放送の時刻（配信時刻が不明）
  startDate?: string;     // 初回日（YYYY-MM-DD、30時制の日付）
  source: string;         // 出典URL
};

export type Schedule = {
  generatedAt: string;    // ISO 8601（JST）
  season: string;         // 例: "2027冬"
  slots: Slot[];
  sources: string[];
  errors: string[];       // 取得に失敗したソース（ページ下部に表示）
};
