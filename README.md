# 軽音部 青春ストーリー（App Store名：軽音部 青春ストーリー）

軽音部に入った主人公（ギター＆ボーカル）が、同じ部のベース・ドラムとバンドを組み、高校3年間（全36ヶ月）で全国の頂点（12月の全国大会）と恋の成就を目指す青春ストーリー。
ゲームは「曲に合わせて画面の一箇所をタップするリズムゲーム」。演奏中はギター・ベース・ドラム・観客・照明・応援するヒロインの映像が次々に切り替わる。iPhoneアプリ（Capacitor）。

## 構成
- `src/index.src.html` … 画面（HTML/CSS）
- `src/js/` … ゲーム本体
  - `core.js` 保存・効果音・課金（広告削除＋特典／SP+1500／ギター3種）・広告
  - `chars.js` 登場人物・対戦バンド・服装ルール（背景→服） / `art.js` 画像（Spark画像が無ければ簡易イラスト）/ `ui.js` 会話ウィンドウ
  - `songs.js` 曲カタログ＋内蔵バンドサウンド（WebAudio合成）＋譜面 / `live.js` リズムゲーム＋ライブ映像の切り替え
  - `game.js` 進行・SP経済・行動・ライブ・メニュー・ギター選択（数値は `BAL` に集約）
  - `talk.js` ヒロインの会話（時期・場所・好感度・条件つき）・デート・プレゼント
  - `events.js` 恋愛イベント（好感度30/50/70）・季節イベント（海・夏祭り・クリスマス・初詣・バレンタイン・修学旅行）・バンド仲間のせりふ
  - `story.js` 36ヶ月の本編・コンテスト・校内選考・全国大会・エンディング
- `src/img/` … 画像（背景は前作から流用＋Sparkで生成）。`tools/ingest_assets.py` で取り込み
- `src/audio/` … 曲ファイル（Gemini生成）と譜面JSON。無ければ内蔵サウンドで遊べる。`tools/ingest_songs.py` で取り込み
- `build.py` … `www/`（アプリ用）と `dist/single.html`（1ファイル版）を作る

## 画像（Spark）
`tools/make_spark_prompts.py` → `store/spark_prompt_00_設定.txt` → `A`〜`G` の順にSparkへ貼る（計296枚＋設定画3枚）。保存先：Googleドライブ「claude」/「spark_keion」。
取り込み：`python3 tools/ingest_assets.py <フォルダ>` → `python3 build.py`

## 曲（Gemini）
`tools/make_song_prompts.py` → `store/gemini_music_master.txt`（12曲、約15秒）。保存先：Googleドライブ「claude」/「keion_songs」（`<曲ID>.mp3`）。
取り込み：`python3 tools/ingest_songs.py <フォルダ>`（BPM・ノーツ位置を自動解析）→ `python3 build.py`

## テスト
- `node tools/bot.js` … 36ヶ月を自動プレイして、エラー・服装と背景の食い違い・登場時期の矛盾を検査
- `node tools/smoke.js <出力フォルダ>` … 実際に操作してスクリーンショット
