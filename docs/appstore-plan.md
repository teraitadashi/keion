# App Store公開 進捗メモ

- アプリ名（ストア）: 軽音部 青春ストーリー（ホーム画面：軽音部ストーリー）/ バンドルID: jp.teraitadashi.keionstory
  - 実在の大会名（全国高等学校軽音楽コンテスト／we are SNEAKER AGES）と楽器の商品名は、ストア名・サブタイトル・掲載文・キーワードに入れない（ゲーム内の大会名はそのまま）。
  - 「けいおん」はキーワード欄に入れてある（ユーザー指定）。ガイドライン2.3.7（商標語のキーワード）で指摘された場合は外す。
- 公開形態: 前作「冬の頂点へ」と同じ。全編無料（広告つき：7月から毎月1回の全画面広告）＋ 広告削除＋特典 ¥100（買い切り）＋ スキルポイント+500 ¥100（消耗型）
  - 追加：ギター3種（テレキャスター／レスポール／モッキンバード）各 ¥100（買い切り）。デフォルトはストラトキャスター（無料）。購入はApple IDの購入履歴で管理し、物語をやり直しても所有を維持（購入復元あり）。
- 配信: 日本のみ・日本語・iPhone専用・手動リリース
- 手数料(日本): Small Business Program加入で 10% + Apple決済 5%（2026-11-29確認: Apple Developer「Payment options on the App Store in Japan」）
- サポート: https://teraitadashi.github.io/keion/ ／ プライバシー: https://teraitadashi.github.io/keion/privacy.html

## 工程
- [x] ゲーム本体（リズムゲーム・ライブ演出・36ヶ月のストーリー・会話・恋愛イベント・課金・広告）、自動プレイでデバッグ
- [x] Spark画像プロンプト（296枚）・Gemini曲プロンプト（12曲）の作成
- [ ] 画像・曲の取り込み（本人がSpark/Geminiで生成 → Claudeが取り込み）
- [ ] リポジトリSecrets登録（ASC_KEY_ID / ASC_ISSUER_ID / ASC_KEY_P8 / APPLE_TEAM_ID / REVIEW_PHONE）
- [ ] App Store Connectで新規App作成（本人）／AdMobでアプリ追加・インタースティシャル広告ユニット作成（本人）→ IDを native/ads-config.js と Info.plist に反映（いまはテスト用ID）
- [ ] GitHub Actionsの予算（無料枠100%到達）を解消 → ios-build でTestFlightへ
- [ ] 総合デバッグ → TestFlight確認 → 説明文・スクリーンショットを本人が確認 → asc-prepare → 事前チェック → 審査提出
