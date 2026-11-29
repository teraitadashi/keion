#!/usr/bin/env python3
"""Gemini（音楽生成）への指示文を作る。出力: store/gemini_music_prompts.md（1曲ずつ）、store/gemini_music_master.txt（まとめて貼る用）、tools/song_meta.json
曲は全部オリジナル（歌詞・メロディとも新規）。保存先：Googleドライブ「claude」/「keion_songs」に <曲ID>.mp3 で保存。
取り込み： python3 tools/ingest_songs.py <フォルダ>（BPMとノーツ位置を自動解析 → src/audio に m4a と譜面json）"""
import os, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SONGS = [
 # id, 曲名, BPM, 難易度, ジャンル, 雰囲気, 歌詞(日本語・オリジナル)
 ('haru', '春風ディストーション', 150, 1, 'bright pop-punk / melodic rock、Eメジャー、8ビート、明るく疾走感のあるギターリフ', '入部してすぐ、みんなで合わせた最初の一曲。ワクワクと緊張', 'はじまりの音が 春風に溶けて\nぼくらの歌が 走り出す'),
 ('ichi', 'はじめの一音', 128, 1, 'mid-tempo pop rock、Aメジャー、アルペジオのギターと軽快なドラム', '一音目を鳴らす勇気の歌。やさしくまっすぐ', 'ふるえる指で 一音鳴らせば\nなにかが 動き出す'),
 ('blue', 'ブルーアワー・スニーカー', 140, 2, 'energetic alternative rock、Gメジャー、跳ねるベースとカッティングギター', '夕暮れの帰り道、スニーカーで駆け出す', '夕焼けの向こうまで スニーカーで行こう\n鳴らせ 青い時間'),
 ('houkago', '放課後ステージライト', 160, 3, 'fast punk rock、Fメジャー、ツービートのドラム、パワーコード', '放課後の部室から始まる夢の歌。勢いと熱', '放課後の部室が 世界一のステージ\n照らせライト 夢まで'),
 ('natsu', '夏空リバーブ', 135, 2, 'summer rock with shuffle feel、Eメジャー、シャッフルのドラム、爽やかなギター', '入道雲と海風のサマーロック。開放感', '入道雲の下で 声を響かせて\n夏空リバーブ'),
 ('himawari', 'ひまわりロックンロール', 170, 3, 'fast rock and roll / pop-punk、Aメジャー、ハイテンポ、ノリのいいコーラス', '太陽に向かって叫ぶ全力ロックンロール', 'ひまわりみたいに 空を見上げて\nロックンロール 叫べ'),
 ('namida', '涙のチューニング', 110, 2, 'emotional rock ballad (mid-slow)、Dメジャー、ハーフタイムのドラム、切ないギター', 'うまくいかない夜に、音を合わせ直す歌。切なさと希望', 'うまくいかない夜も チューニングし直して\nもう一度 鳴らす'),
 ('last', 'ラストコーラスまで', 145, 4, 'powerful anthemic rock、Gメジャー、ミドルテンポの力強い8ビート、壮大なギター', '最後の一音まで鳴らし切る決意の歌。熱くドラマチック', '最後のコーラスまで 声が枯れても\nぼくらは 鳴らし切る'),
 ('ame', '雨上がりのユニゾン', 120, 2, 'indie rock、F#メジャー、ストロークのギター、ミドルテンポ', '雨上がり、声と音が重なる瞬間の歌。透明感', '雨上がりの空に 声が重なる\nユニゾン きらめく'),
 ('bunka', '文化祭ファンファーレ', 175, 3, 'festival punk rock、Eメジャー、超高速のビート、ホーンのようなギター', '文化祭の体育館を揺らすお祭りパンク。にぎやか', '鳴らせファンファーレ 体育館が揺れる\n今日は 最高の祭り'),
 ('ryusei', '流星ギターソロ', 138, 4, 'hard rock、Eマイナー寄り、ギターソロが主役、重いリフ', '夜空を駆けるギターソロが主役のハードロック。かっこよく激しい', '夜空を駆ける 流星みたいに\nギター 鳴らせ'),
 ('mirai', '君と鳴らす未来', 152, 5, 'epic anthem rock / power pop、Gメジャー、サビで大合唱、ドラマチックなエンディング', '仲間と未来へ鳴らす、最高潮のアンセム。感動と高揚', '君と鳴らす未来が 今 はじまる\n何度でも 届け'),
]
HEAD = ('あなたは音楽生成と保存を自動で最後まで実行するエージェントです。確認や質問はせず、以下の曲を全部作って、Googleドライブの「claude」フォルダ内の「keion_songs」フォルダ（無ければ作成）に、指定のファイル名のmp3で保存してください。\n'
 '・ファイル名は一字一句そのまま。1曲ずつ必ず保存し、最後に保存済みファイルの一覧を出す。失敗した曲は作り直す。\n'
 '・曲はすべて完全オリジナル（既存曲・既存アーティストに似せない）。歌詞も新規。\n')
RULE = ('【共通ルール】\n'
 '・長さは15秒前後（最短で作れる長さで構いません。あとで15秒前後に切り出します）。\n'
 '・0秒の時点からすぐにバンド全員の演奏が始まる（無音・長い前奏・フェードインなし）。ドラムのビートがはっきり聞こえる。\n'
 '・テンポは指定BPMで一定（テンポ変化・ルバートなし）。4拍子。\n'
 '・編成：ディストーションのエレキギター、エレキベース、ドラム、若い男性ボーカル（日本語・伸びやかで熱い声）。ボーカル入り。インストゥルメンタルにしない。\n'
 '・終わりはシンバルとギターの決め（ジャーン）で、スパッと終わる。\n'
 '・高校生の軽音部が演奏するような、青春感のあるバンドサウンド。\n')
def song_text(s):
    sid, t, bpm, d, genre, mood, lyr = s
    return f'ファイル名: {sid}.mp3　曲名「{t}」\n・ジャンル：{genre}\n・テンポ：BPM {bpm}（一定）\n・雰囲気：{mood}\n・歌詞（このまま歌う）：\n' + ''.join('　' + l + '\n' for l in lyr.split('\n'))
def main():
    os.makedirs(f'{ROOT}/store', exist_ok=True)
    md = ['# Gemini 音楽生成プロンプト（12曲・約15秒）\n', '保存先：Googleドライブ「claude」/「keion_songs」に `<曲ID>.mp3`。取り込み： `python3 tools/ingest_songs.py <フォルダ>`\n\n',
          '## まとめて貼る用（`store/gemini_music_master.txt` と同じ）\n```\n' + HEAD + '\n' + RULE + '\n' + '\n'.join(song_text(s) for s in SONGS) + '```\n\n## 1曲ずつ貼る用\n']
    for s in SONGS:
        md.append(f'### {s[0]}.mp3 「{s[1]}」\n```\n{HEAD}{RULE}\n{song_text(s)}```\n\n')
    open(f'{ROOT}/store/gemini_music_prompts.md', 'w', encoding='utf-8').write(''.join(md))
    open(f'{ROOT}/store/gemini_music_master.txt', 'w', encoding='utf-8').write(HEAD + '\n' + RULE + '\n' + '\n'.join(song_text(s) for s in SONGS))
    json.dump({s[0]: {'title': s[1], 'bpm': s[2], 'diff': s[3]} for s in SONGS}, open(f'{ROOT}/tools/song_meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('songs', len(SONGS), 'master chars', len(HEAD + RULE + ''.join(song_text(s) for s in SONGS)))
if __name__ == '__main__': main()
