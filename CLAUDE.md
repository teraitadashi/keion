# 運用ルール
- 通常時のPush禁止：本人が「Pushして」「TestFlightに送って」と指示するまで `git push` しない。作業は `git commit` まで。
- まとめ買い：修正が複数あるときは、すべて終わってから1回にまとめてPushする。
- TestFlight配信：「TestFlightに送って」と言われたら、コミット・Pushしたうえで `deploy-YYYYMMDD-HHMM` のタグを作ってPushする（ビルドが起動する）。「Pushして」だけならタグは付けない。
- Push／タグの前に、構文エラーなど明らかな失敗要因がないかローカルで確認する。
