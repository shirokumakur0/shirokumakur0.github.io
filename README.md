# Mitsuaki Obara — Academic website

[公開サイト](https://shirokumakur0.github.io/) のソースです。[Academic Pages](https://github.com/academicpages/academicpages.github.io) を基に、Jekyll で生成し GitHub Pages へ公開します。

## ローカルで確認する

Node.js 24（[.node-version](.node-version)）、Ruby 3.4（[.ruby-version](.ruby-version)）、Bundler、Python 3.9 以降を用意します。Ruby/Node のバージョン管理ツールを使う場合は、各ファイルに記載されたバージョンを選択してください。

```sh
npm ci
bundle config set --local path vendor/bundle
bundle install
npm run serve
```

ブラウザで <http://localhost:4000> を開きます。Markdown と CSS の変更は自動反映されます。`_config.yml` を変更したらサーバーを再起動してください。JavaScript を変更したときは `npm run build:js` を実行するか、別ターミナルで `npm run watch:js` を起動します。

公開前の確認は次の順に実行します。

```sh
npm run build
npm run check
npm run test:ui
```

`build` は JavaScript と HTML を生成し、`check` は生成済み `_site/` の内部リンク、ページ内リンク、画像・CSS 等の参照を検査します。`test:ui` は生成済みページを DOM 上で開き、ナビゲーションとプロフィールリンクの常時表示・リンクの読み上げ名・論文と News の件数を検査します。外部サイトのリンクは別の GitHub Actions ワークフローで検査します。

既存テーマの Sass には非推奨構文が残っており、ビルド時に警告が表示されます。現在の lockfile の組み合わせではビルドできますが、Sass の大きなバージョン更新時はテーマ側の移行も確認してください。

## 内容を更新する

| 内容 | 編集するファイル |
| --- | --- |
| 所属・自己紹介・連絡先 | `_pages/about.md` |
| CV | `_pages/cv.md` |
| 論文・国際会議論文 | `_publications/*.md` |
| 発表 | `_pages/talks.md` |
| News | `_data/news.yml` |
| プロフィール画像・外部プロフィール・サイト情報 | `_config.yml` |
| ナビゲーション | `_data/navigation.yml` |
| 配色・表示調整 | `assets/css/custom.css` |

配色は OS のライト／ダーク設定に自動追従します。手動の切替欄はなく、以前の選択設定も参照しません。数式のあるページは front matter に `math: true` を指定すると MathJax を読み込みます。未使用のサンプル授業・Markdown デモ・talkmap は `_config.yml` で公開対象から除外しています。

幅925px未満の画面では、プロフィールをトップページだけに表示します。CV・Publications・Talks・Newsなどの下層ページはナビゲーションの直後に本文を表示し、PCでは従来どおり左側にプロフィールを表示します。

### 論文

既存の [`_publications/` のファイル](_publications/) をコピーして追加します。このデータから一覧 `/publications/` を生成します。論文ごとのサイト内ページは生成せず、HTML・XMLのSitemapにも掲載しません。

- `title`、`authors`、`venue`、`details` に原典どおりの情報を記載します。`authors` は表示用 Markdown、`author_names` は機械可読メタデータ用の著者名配列です。両方を同じ著者順で更新してください。
- `category` は `journals` または `conferences`。`order` はカテゴリ内の表示順で、小さい数が先です。
- `year` は刊行年です。年しか判明していない場合に、便宜的な月日を `date` として追加しないでください。
- `description` には書誌に基づく短い説明を記載します。既存の `permalink` は過去の個別ページ用で、現在はページを生成しません。
- `doi` は確認できた DOI のみ。`links` は `label` と `url` の配列で、Journal・arXiv・コード・資料など実在するリンクを追加できます。
- `notes` と `abstract` は任意です。`abstract` を記載すると開閉できる要旨を表示します。

書誌情報は個別ファイルに集約し、一覧用の `_pages/publications.md` を論文追加のたびに編集する必要はありません。

### News

`_data/news.yml` の先頭に新しい項目を追加します。新しい順に並べ、同じ月の表示順も配列で管理します。

```yaml
- date: "2026-03"
  label: "Mar. 2026"
  text: >-
    Received a Ph.D. from The University of Tokyo.
```

`date` は月単位の `YYYY-MM`、`label` は表示する日付、`text` は Markdown または HTML を含む本文です。ホームには先頭の最新5件を通常の一覧で表示し、「View all news」から `/news/` の全件一覧へ移動できます。ホームやアーカイブへ同じ本文を重複して記載しないでください。

`/news/` に `redirect_from: /news` や `/News/` を追加しないでください。大文字小文字を区別しない macOS のファイルシステムでは転送ページが本文を上書きします。旧 `/News/` は GitHub Pages の 404 ページから JavaScript で `/news/` に案内します。

## 検査と公開

GitHub の **Settings → Pages → Build and deployment → Source** を **GitHub Actions** に設定します。

- Pull Request と `master` への push: `.github/workflows/check.yml` でビルドと内部参照を検査します。
- `master` への push: `.github/workflows/pages.yml` が検査に通った生成物を Pages へ公開します。
- 定期実行・手動実行: `.github/workflows/links.yml` が外部リンクを検査します。出版社が自動アクセスを拒否する場合があるため、失敗時はリンク先を確認して判断します。この検査は公開とは独立しています。

`assets/js/main.min.js` は `assets/js/_main.js` から生成するため、直接編集・コミットしません。`_site/`、`node_modules/`、`vendor/bundle/` も生成物です。依存関係は `package-lock.json` と `Gemfile.lock` で揃え、更新時は意図した依存を更新したうえでビルド・検査を実行してください。

## Academic Pages の更新を参照する

今回の比較基準は [Academic Pages の `c433dbd`](https://github.com/academicpages/academicpages.github.io/tree/c433dbd4f9f8295b9c010e33d764699220abf83b)（2026-11-18）です。

今後は upstream の差分を確認し、必要な修正をファイル単位で取り込みます。このサイトでは論文データ、News、配色、ビルド手順を独自に管理しているため、一括マージやテンプレート全体の上書きは避け、取り込み後に `npm run build` と `npm run check`、主要ページの表示確認を行ってください。

Academic Pages および元になった Minimal Mistakes のライセンス・著作権表示は [LICENSE](LICENSE) を参照してください。
