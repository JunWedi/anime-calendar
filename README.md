# anime-calendar

今期アニメの配信予定を、月〜日の曜日ごとに時刻順で並べた週間カレンダー。
GitHub Actions が毎朝 5:00（JST）にデータを取り直し、GitHub Pages に出し直す。

## 仕組み

```
GitHub Actions（毎朝 5:00 JST）
  └ npm run collect … しょぼいカレンダー db.php から配信系チャンネルの番組枠を取得
       → data/schedule.json にコミット
  └ npm run build   … template/index.html にデータを差し込み dist/ を出力
  └ GitHub Pages にデプロイ
```

- **取得範囲**: 当日 5:00 から 14 日分。作品×サービスごとに、範囲内でいちばん早い回を「毎週の枠」とみなす
- **30 時制**: 5 時前の配信は前日の 24〜28 時として扱う（例：木 1:30 → 水 25:30）
- **除外**: 再放送フラグ付き、削除済みの枠
- **取得失敗時**: 前回の `data/schedule.json` のままページを出し直す
- **配信サービスの判定**: しょぼいカレのチャンネル名を `src/services.ts` の正規表現で判定（ChID は固定しない）

## データソースと利用方針

- [しょぼいカレンダー](https://cal.syoboi.jp/)：自動取得が許可されている。専用 User-Agent を付け、1 日 1 回・最小限のリクエスト
- Annict は利用規約第 6 条（取得データの第三者提供の禁止）があり、公開リポジトリには置かないため使っていない

## ローカルで動かす

```sh
npm ci
npm test
npm run sample   # サンプルデータで dist/index.html を出力
npm run collect  # 実データを取得（しょぼいカレに接続）
npm run build
```

## 今後

- U-NEXT・Nアニメ（ニコニコ）の公式シーズンページから「最速」「独占」などの区分を補う
- しょぼいカレに配信枠がない Netflix・Prime Video などの補完
