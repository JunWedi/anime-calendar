# anime-calendar

今期アニメの配信予定を、月〜日の曜日ごとに時刻順で並べた週間カレンダー。
GitHub Actions が毎朝 5:00（JST）にデータを取り直し、GitHub Pages に出し直す。

## 仕組み

```
GitHub Actions（毎朝 5:00 JST）
  └ npm run collect … 各ソースから配信枠を取得 → data/schedule.json にコミット
  └ npm run build   … template/index.html にデータを差し込み dist/ を出力
  └ GitHub Pages にデプロイ
```

対象サービス：dアニメストア、Netflix、Prime Video、Disney+

| サービス | ソース | 取れるもの |
|---|---|---|
| dアニメストア | 公式シーズンページ（/animestore/CF/{season}）が読み込む JSON | 曜日・配信時刻（正確）、新作の初回日時 |
| Netflix / Prime Video / Disney+ | アニメイトタイムズ「最速放送＆放送日順一覧」記事 | 初回日・配信サービス名。配信が最速なら時刻も正確、そうでなければTV最速放送の時刻で代用（ページに「放送時刻」と表示） |

- **30 時制**: 5 時前の配信は前日の 24〜28 時として扱う（例：木 1:30 → 水 25:30）
- **マージ**: 同じ作品・曜日・時刻の枠は1枚のカードにまとめる（作品名の全角半角・空白の違いは無視）
- **取得失敗時**: 失敗したソースだけ前回のデータを引き継ぎ、ページ上部に失敗したソースを表示
- **アニメイトタイムズの記事URL**: クールごとに変わるので `data/sources.json` に手で追加する

## データソースの利用方針

- 1 日 1 回、各 URL へ 1 リクエストずつ。専用 User-Agent を付ける
- 取り出すのは事実（作品名・日付・時刻・サービス名）だけ。記事の文章や画像は転載しない
- 検索エンジンには載せない（noindex・robots.txt）

## ローカルで動かす

```sh
npm ci
npm test
npm run sample   # サンプルデータで dist/index.html を出力
npm run collect  # 実データを取得
npm run build
```

## 今後

- Netflix・Prime・Disney+ で前クールから続く作品（2クール目）の扱い：前クールの記事URLを sources.json に追加する
- 配信時刻が「放送時刻」の作品を、公式発表から正確な時刻に補正する
