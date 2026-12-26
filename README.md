# reha-checklist-lp

「リハ部門の数字が見えない時に見るチェックリスト」無料配布用 LP。

- React 18 + TypeScript + Vite + Tailwind CSS。外部フォント・計測・外部送信なし
- 1 ページ。ページ内で使える「リハ部門の点検」と、配布資料(PDF・スプレッドシート、Google フォーム)の案内

## ローカル起動

```sh
npm install
npm run dev      # http://localhost:5173
npm run typecheck
npm test         # 点検の計算・保存・入出力の回帰テスト
npm run build && npm run test:e2e  # 保存失敗、受け取り方の説明、印刷(Playwright。ブラウザは環境変数 BROWSER、既定は chromium)
npm run build    # dist/ に静的アセットが出力
npm run preview  # build した成果物のローカル確認
```

## 点検

- 項目は `src/checkup/items.ts`。`id` は保存した回答の鍵なので、変えない・使い回さない
- 計算・読み書きは `src/checkup/logic.ts`(テストは `tests/`)
- 保存先は localStorage の `reha-checklist:v1`。形を変えるときは、旧い形を読み込む処理を必ず足す
- 施設基準の適合判定と採算の計算は入れない

## 配布フォーム

フォームの URL は `src/config.ts` の `cta.formUrl`。受け取り方の説明は `src/components/DownloadSection.tsx`。メール送付はフォーム側の設定で変わるので、ページには書かない。必須項目(お名前・メールアドレス・所属と職種、2026-12-22 に確認)は書いてあるので、フォームを変えたら直す。
プライバシーポリシーへのリンクは、bridge-lp の `legal/reha-checklist-privacy.html` を公開してから足す。

## デプロイ

`npm run build` で `dist/` が出力されます。GitHub Pages, Netlify, Vercel 等にそのまま配置可能。

GitHub Pages のサブパス配下にデプロイする場合は、`vite.config.ts` の `base` を該当パスに設定してください（現状は `'./'` で相対パス）。

## 技術メモ

- `npm run build` は `tsc -b && vite build`。型エラーがあるとビルドが落ちる
