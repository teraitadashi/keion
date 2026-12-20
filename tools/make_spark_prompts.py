#!/usr/bin/env python3
"""Spark（画像生成エージェント）への指示文を作る。
出力: store/spark_prompt_A〜H.txt（Sparkに順番にそのまま貼る用）、store/spark_prompts.md（全画像の一覧と保存名）
画像はすべて新規に作る。最初に「設定画（参考シート）」を作り、以降はそれを見て同じ顔・髪型・制服で描く。
保存先：Googleドライブ「claude」フォルダ内の「spark_keion」フォルダ。取り込み： python3 tools/ingest_assets.py <フォルダ>
保存名の規則（ゲームがこの名前で画像を探す）:
  ヒロイン  <id>_<服>_<表情>.png   服=uniform/casual/swim/yukata/winter/stage  表情=normal/smile/shy/sad/surprise/angry/laugh/wink
  男子      <id>_<表情>.png         表情=normal/smile/angry/sad
  ライブ    live_hero_<ギター>_<ポーズ>.png / live_wide_<ギター>_<1-3>.png / live_bass_<id>_<1-2>.png / live_drum_<id>_<1-2>.png
            live_crowd_<low|mid|high>_<1-2>.png / live_lights_<1-3>.png / live_fever_<1-2>.png / live_fan_<ヒロインid>_<1-2>.png
  背景      bg_<名前>.png    イベントCG cg_<名前>.png
"""
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLE = '日本の青春恋愛アドベンチャーゲームの立ち絵。明るく爽やかなアニメ調、セル塗り、くっきりした線、やわらかい光。'
SAFE = '全年齢向け（中学生以上が安心して見られる健全な表現）。露出は控えめ。体のラインを強調しない。'
NOLOGO = 'ブランドのロゴ・商標・文字は一切描かない（ヘッドストックも無地）。'
UNI_F = '星ヶ丘高校の女子制服（深緑のブレザー・金ボタン2つ・左胸に白い星と音符のエンブレム・白シャツ・赤いリボン・グレーのチェックのプリーツスカート膝丈）'
UNI_M = '星ヶ丘高校の男子制服（深緑のブレザー・金ボタン2つ・左胸に白い星と音符のエンブレム・白シャツ・赤いネクタイ・グレーのチェックのスラックス）'
HOU_F = '鳳凰学園の女子制服（白のブレザー・左胸に赤い鳳凰のエンブレム・赤いリボン・紺のプリーツスカート膝丈）'
HOU_M = '鳳凰学園の男子制服（白のブレザー・左胸に赤い鳳凰のエンブレム・赤いネクタイ・紺のスラックス）'

# id: (氏名, 外見, 制服, {服: 内容})
GIRLS = {
 'hinata': ('朝比奈 ひなた', '高校1年の女の子、身長157cm。ピンクがかった茶色のふわふわミディアムヘア、左側に赤いヘアクリップ。ヘーゼル色の大きな瞳。明るく人懐っこい雰囲気（軽音部のキーボード）', UNI_F,
   {'casual': '白いふんわりブラウスに赤いチェックのスカート（膝丈）、ベージュのカーディガン', 'swim': 'コーラルピンクのスカート付きワンピース水着（白い水玉のフレア）に、白いショート丈パーカーを肩に羽織る、髪は低い位置で結ぶ', 'yukata': '淡いピンク地に苺柄の浴衣、赤い帯、髪は低めのお団子にまとめる', 'winter': '赤いダッフルコートに白いマフラー、ベージュの手袋', 'stage': 'ピンクと白のフリルのステージ衣装（キーボード奏者風。膝上丈のフレアスカート、胸元に赤いリボン、スパンコール）'}),
 'nagi': ('霧島 凪', '高校1年の女の子、身長165cm。腰まで届く黒髪ロングストレート、前髪は眉の上で揃える。灰青色の切れ長の瞳。クールで大人びた雰囲気（軽音部のベーシスト）', UNI_F,
   {'casual': '黒いタートルネックにブラックデニム、黒のライダース風ジャケット', 'swim': '紺色の長袖ラッシュガード（鎖骨まで前を閉じる・細い銀のライン）に黒いボードショーツ', 'yukata': '紺地に白い月柄の浴衣、銀色の帯、髪は下ろしたまま', 'winter': '黒いロングコートに灰色のマフラー、黒い手袋', 'stage': '黒のレザー風ジャケットに黒のショートパンツ、黒タイツ、シルバーのアクセサリー（ロックな衣装）'}),
 'mahiru': ('桜庭 まひる', '高校1年の女の子、身長160cm。金茶色のショートヘア、前髪に青い×印のヘアピン。オレンジがかった琥珀色の大きな瞳。健康的に日焼けした肌。元気いっぱいの雰囲気（軽音部のドラマー）', UNI_F,
   {'casual': '黄色のTシャツに青いパーカー、デニムのショートパンツ（膝上・露出控えめ）、スニーカー', 'swim': 'オレンジの半袖スポーツ水着（脇に青いパネル）と青いスポーツショーツ', 'yukata': 'オレンジ地に金魚柄の浴衣、青い帯、髪はそのまま', 'winter': '青いダウンジャケットに黄色のマフラー', 'stage': '青と白のスポーティなノースリーブトップス、黒のショートパンツ、リストバンド（ドラマー衣装）'}),
 'koharu': ('一ノ瀬 こはる', '高校1年の女の子、身長154cm。ミルクティー色のふんわりウェーブのセミロング、左側に小さな編み込みと白いリボン。たれ目の優しい茶色の瞳。世話焼きで家庭的な雰囲気（幼なじみ・軽音部のマネージャー）', UNI_F,
   {'casual': 'クリーム色のニットに白のロングスカート', 'swim': 'ミントグリーンのフリルスカート付きワンピース水着に、白いリボンのつば広麦わら帽子', 'yukata': '生成り地に桜柄の浴衣、桃色の帯、髪は編み込みアップ', 'winter': 'ベージュのコートに手編みの白いマフラー', 'stage': '軽音部マネージャーの衣装：白いスタッフTシャツ（無地）、首から下げたスタッフパス、エプロン、ポーチ'}),
 'shizuku': ('氷室 雫', '高校1年の女の子、身長163cm。青みがかった黒髪のハイポニーテール、赤いリボン。青い瞳。強気でクールな雰囲気（鳳凰学園・Phoenix Rageのボーカル）', HOU_F,
   {'casual': '黒のTシャツに赤いチェックのシャツを腰に巻く、ブラックデニム', 'swim': '白いハイネックのノースリーブワンピース水着（脇に太い赤ライン）に黒いスイムショーツ', 'yukata': '黒地に赤い牡丹柄の浴衣、赤い帯、ポニーテールのまま', 'winter': '白いロングコートに青いマフラー', 'stage': '黒のジャケットに赤いフレアスカートの鳳凰モチーフのステージ衣装（ボーカル）'}),
 'kotori': ('夢野 ことり', '高校1年の女の子（主人公の1学年下の後輩）、身長152cm。ブラウンのハーフツインテール、黄色いリボン。丸く大きな琥珀色の瞳。元気いっぱいで小動物のような雰囲気（軽音部のギター初心者）', UNI_F,
   {'casual': '黄色のパーカーにデニムのスカート', 'swim': '黄色いギンガムチェックのスカート付きワンピース水着（胸元に小さなピンクのリボン）、小さなピンクの浮き輪を持つ', 'yukata': '黄色地にひまわり柄の浴衣、赤い帯、ハーフツインを低めにまとめる', 'winter': '黄色のダッフルコートに茶色のマフラー', 'stage': '黄色とオレンジのフリルのステージ衣装（膝上丈のフレアスカート）'}),
}
EXPR = {'normal': '穏やかに微笑む（口は閉じる）', 'smile': '満面の笑顔（目を細めて口を開けて笑う）', 'shy': '頬を赤らめて照れる（目線を少しそらす）', 'sad': '眉を下げて悲しげ（涙はなし）',
        'surprise': '目を丸くして驚く（口を小さく開ける）', 'angry': '頬をふくらませてぷんぷん怒る（かわいい怒り方）', 'laugh': '口を大きく開けて笑い転げる（目を閉じる）', 'wink': '片目をつぶってウインクし、軽く微笑む'}
OUTFIT_JP = {'uniform': '制服', 'casual': '私服', 'swim': '水着', 'yukata': '浴衣', 'winter': '冬服', 'stage': 'ステージ衣装'}
EXPR_SETS = {'uniform': ['normal', 'smile', 'shy', 'sad', 'surprise', 'angry', 'laugh', 'wink'], 'casual': ['normal', 'smile', 'shy', 'laugh'], 'swim': ['normal', 'smile', 'shy', 'surprise', 'laugh'],
             'yukata': ['normal', 'smile', 'shy', 'laugh'], 'winter': ['normal', 'smile', 'shy', 'laugh'], 'stage': ['normal', 'smile', 'laugh']}
BOYS = {
 'ren': ('黒瀬 蓮', '高校1年の男子、身長178cm。黒髪のセンター分けのサラサラヘア、切れ長の目、クールで無口な表情（ベース志望）', UNI_M),
 'daiki': ('白井 大輝', '高校1年の男子、身長176cm。明るい茶髪のふわっとしたミディアムヘア、人懐っこい笑顔のムードメーカー（ベース志望）', UNI_M),
 'go': ('鬼塚 剛', '高校1年の男子、身長187cm、がっしりした体格。短い坊主頭（黒）、太い眉、豪快で温かい表情（ドラム志望）', UNI_M),
 'haruto': ('水谷 陽斗', '高校1年の男子、身長165cm、小柄。黒のツンツンした短髪、鋭いが知的な目、早口でクールな表情（ドラム志望）', UNI_M),
 'masato': ('南条 雅人', '高校3年の男子、身長176cm。ライトブラウンのゆるいサイドパート、細い銀縁メガネ、穏やかで頼れる先輩の表情（軽音部の部長・ギター）', UNI_M),
 'shino': ('篠原 洋', '40代の男性教師、身長178cm。短い黒髪に少し無精ひげ、鋭いが温かい目。黒いTシャツの上に黒いジャケット、首にタオル（軽音部の顧問・元プロドラマー）', '黒いTシャツ＋黒いジャケット、首にタオル'),
 'leo': ('鳳 レオ', '高校1年の男子、身長180cm。赤みがかった茶色のツンツンヘア、自信家で挑発的な表情（鳳凰学園・Phoenix Rageのギター）', HOU_M),
}
BEXPR = {'normal': '落ち着いた表情（口は閉じる）', 'smile': '明るく笑う', 'angry': 'きりっと真剣な（または不機嫌な）表情', 'sad': '悔しそう・悲しそうな表情'}
ME = '主人公の男子（高校生、身長175cm）。黒髪の少しくせのあるミディアムヘア、精悍で優しい目、細身だが引き締まった体'
GTR = {
 'strat': ('ストラトキャスタータイプ', 'ダブルカッタウェイのソリッドボディのエレキギター。3色サンバースト（黄色〜オレンジ〜黒）、白いピックガード、メイプルのネック。' + NOLOGO),
 'tele': ('テレキャスタータイプ', 'シングルカッタウェイのソリッドボディのエレキギター。バタースコッチ（淡い黄色）のボディ、黒いピックガード、メイプルのネック。' + NOLOGO),
 'lespaul': ('レスポールタイプ', '厚みのあるシングルカッタウェイのソリッドボディのエレキギター。チェリーサンバースト（赤〜黒）、杢目のメイプルトップ、ハムバッカー2基、ゴールドのパーツ。' + NOLOGO),
 'mockingbird': ('モッキンバードタイプ', '鋭く尖った非対称ボディのエレキギター。アイボリーホワイトのボディ、ゴールドのパーツ、ブラックのピックガード。' + NOLOGO),
}
BASS = {'nagi': '黒髪ロングの少女ベーシスト（凪）。黒のレザー風ジャケットにショートパンツ。クールな表情', 'ren': '黒髪センター分けの少年ベーシスト（蓮）。黒いTシャツにダークグリーンのシャツ。無口で集中した表情', 'daiki': '明るい茶髪の少年ベーシスト（大輝）。白いTシャツ、満面の笑みでノリノリ'}
DRUM = {'mahiru': '金茶色のショートヘアの少女ドラマー（まひる）。青と白のノースリーブ、全力で笑いながら叩く', 'go': '坊主頭でがっしり体格の少年ドラマー（剛）。黒のタンクトップ、豪快な笑顔', 'haruto': '黒のツンツン短髪で小柄な少年ドラマー（陽斗）。クールな表情で高速フィル'}
BGS = {
 'clubroom': '高校の軽音部の部室。アンプ・ドラムセット・ギタースタンド・ホワイトボード・ポスター（文字なし）、放課後の柔らかい光、人はいない',
 'corridor': '高校の校舎の廊下、窓から差し込む放課後の光、人はいない',
 'studio': '街の音楽スタジオ（リハーサルスタジオ）の内部。防音の壁、アンプとドラムセット、マイクスタンド、人はいない',
 'shop': 'おしゃれな楽器店の店内。壁一面のギターとベース、キーボード、暖かい照明、人はいない（ロゴや文字は描かない）',
 'livehouse': '小さなライブハウスの内部（客席側から見たステージ）。カラフルな照明、アンプ、ドラムセット、薄暗いフロア、人はいない',
 'livehouse_out': '夜の街角にあるライブハウスの入口、ネオンの光、看板は文字のない記号のみ、雨上がりの路面に反射する光、人はいない',
 'hall': '地区大会の中規模ホール。大きなステージと客席、スポットライト、赤い座席、人はいない',
 'final': '全国大会の大ホール。巨大なステージと満員を迎えられる大きな客席、ライティングトラス、LEDスクリーン、人はいない（文字は描かない）',
 'backstage': 'ステージ裏の楽屋。ソファ、鏡、ケーブル、機材ケース、薄暗い照明、人はいない',
 'schoolfes': '文化祭の体育館ステージ。赤い幕、折りたたみ椅子が並ぶフロア、飾り付け（文字なし）、人はいない',
 'gasshuku': '山あいの合宿所の外観と前庭、夏の緑、入道雲、人はいない',
 'nightstreet': '夜の住宅街の通学路、街灯と自動販売機、静かな雰囲気、人はいない',
}
HEROINE_EXTRA = {}
CGS = {}
def init_cgs():
    CGS['title'] = '縦長のキービジュアル。ステージの上で、' + ME + 'が深緑の学生服のシャツ姿でエレキギター（' + GTR['strat'][1] + '）を構え、マイクに向かって歌う瞬間を下から見上げる構図。背後に逆光のベーシストとドラマーのシルエット。光の粒とスポットライト。画面上部3分の1は空けておく'
    CGS['meet'] = '入部初日の軽音部の部室。入口から見た構図で、hinata（朝比奈ひなた・制服）が電子キーボードを弾いている。夕方の光が差し込む。奥に、ベースを抱える黒髪の少女（凪）とドラムの前の金茶ショートの少女（まひる）が小さく見える'
    CGS['win'] = '全国大会の決勝の会場。' + ME + 'がギターを高く掲げ、グランプリのトロフィーを持って歓喜する。後ろでベーシストとドラマーが逆光のシルエットで抱き合う。紙吹雪とスポットライト'
    for g, (nm, look, uni, of) in GIRLS.items():
        sg = g + '（' + nm + '・制服）'
        CGS['confess_' + g] = '告白が成功した瞬間。' + sg + 'が、頬を赤らめて涙ぐみながら微笑む。夕焼けの空の下、向かい合う主人公の後ろ姿が手前に少しだけ見える。桜の花びらが舞う。恋が実った感動的な場面（キスはしない）'
        CGS['kiss_' + g] = 'ほっぺにキスされる瞬間。' + sg + 'が、目を閉じて頬を赤らめる。主人公の横顔が頬に軽く唇を寄せる（口と口は触れない。ほっぺにだけ。かわいらしく健全な表現）。桜吹雪'
        CGS['end_' + g] = '卒業式の日。満開の桜並木の下で、' + sg + 'が、卒業証書の筒を持ち、こちらに手を差し伸べて幸せそうに笑う。桜の花びらが舞う'
init_cgs()

def girl_prompts():
    out = []
    for g, (nm, look, uni, of) in GIRLS.items():
        for outfit, exprs in EXPR_SETS.items():
            cloth = uni if outfit == 'uniform' else of[outfit]
            for e in exprs:
                out.append((f'{g}_{outfit}_{e}.png', f'{g}（{nm}）｜{OUTFIT_JP[outfit]}｜{EXPR[e]}'))
    return out
def boy_prompts():
    out = []
    for b, (nm, look, uni) in BOYS.items():
        for e in BEXPR:
            out.append((f'{b}_{e}.png', f'{b}（{nm}）｜{BEXPR[e]}'))
    return out
def live_prompts():
    out = []
    poses = {'play': 'ステージ上でギターを弾きながらマイクで歌う。スポットライト、汗、真剣な表情、ややローアングル',
             'sing': 'マイクスタンドに顔を寄せて目を閉じて熱唱する。ギターは肩にかけたまま、ライトの逆光',
             'jump': 'ジャンプしながらギターをかき鳴らす決めポーズ。ステージライトの逆光、舞う汗と光の粒',
             'solo': 'ギターソロ。ネックを握る左手と弾く右手、真剣な横顔のアップ。青いステージライト',
             'smile': '演奏の合間に観客へ笑顔を向け、片手を挙げる。ギターを構えたまま、まぶしい照明'}
    for gk, (gn, gd) in GTR.items():
        for p, d in poses.items():
            out.append((f'live_hero_{gk}_{p}.png', f'主人公（me）が{gn}（{gk}）を持って、{d}。暗いステージと客席の背景（透過せず、シーンとして描く）'))
        for n, d in {1: 'ステージ全景を客席の正面から。中央に主人公（ギターボーカル）、左奥にベーシスト、右奥にドラマー。', 2: 'ステージ全景を斜め上から見下ろす俯瞰。中央に主人公、後方にバンドメンバー、客席の手と頭のシルエット。', 3: 'ステージの袖から見た構図。主人公の背中越しに、光あふれる客席が広がる。'}.items():
            out.append((f'live_wide_{gk}_{n}.png', f'{d}主人公（me）は{gn}（{gk}）を持つ。ベーシストとドラマーは逆光のシルエットで、顔や性別が分からない描き方。色とりどりのスポットライト、スモーク'))
    for b, d in BASS.items():
        for n in (1, 2):
            out.append((f'live_bass_{b}_{n}.png', f'ステージ上でベースを弾く{d}。{"低いアングルから迫力ある構図" if n == 1 else "横から手元と顔が見える構図"}。スポットライト、暗い背景'))
    for b, d in DRUM.items():
        for n in (1, 2):
            out.append((f'live_drum_{b}_{n}.png', f'ドラムセットを叩く{d}。{"スティックが振り下ろされる瞬間" if n == 1 else "シンバルが揺れ、汗が飛ぶ瞬間"}。スポットライト、暗い背景'))
    for lv, d in {'low': 'まばらに立つ観客が控えめに手拍子をしている', 'mid': 'ノリ始めた観客が手を挙げて体を揺らしている', 'high': '大熱狂の観客。ペンライトと無数の手が一面に揺れ、紙吹雪が舞う'}.items():
        for n in (1, 2):
            out.append((f'live_crowd_{lv}_{n}.png', f'ステージから客席を見た構図。{d}。観客は後ろ姿やシルエットで、顔は細かく描かない。強い照明が客席を照らす'))
    for n, d in {1: '青と紫のレーザービームが交差するステージ照明', 2: '赤とオレンジのスポットライトが扇状に広がるステージ照明', 3: '白い閃光とスモークの中を走る金色のライト'}.items():
        out.append((f'live_lights_{n}.png', f'{d}。人物は描かない（ステージのシルエットのみ）'))
    for n, d in {1: '花火のような白い閃光と金色の紙吹雪が舞うステージ全景。中央に主人公のシルエット', 2: 'クライマックス。虹色のライトと大量の紙吹雪、ステージ全体が光に包まれる。バンド三人のシルエット'}.items():
        out.append((f'live_fever_{n}.png', f'{d}'))
    for g, (nm, look, uni, of) in GIRLS.items():
        for n in (1, 2):
            out.append((f'live_fan_{g}_{n}.png', f'客席の最前列で、{g}（{nm}）が私服（casual）で応援している。' + ('手作りの応援うちわ（文字なしのハートと星）を掲げて満面の笑顔で叫ぶ' if n == 1 else 'ペンライトを両手に持って、目を輝かせてステージを見つめる') + '。後ろにステージの強い光'))
    return out
def bg_cg_prompts():
    out = []
    for k, d in BGS.items(): out.append((f'bg_{k}.png', f'縦長（9:16、1080×1920）の背景イラスト。{d}。日本の青春恋愛アドベンチャーゲームの背景、明るく美しいアニメ調、人物は描かない。'))
    for k, d in CGS.items(): out.append((f'cg_{k}.png', f'縦長（9:16）のイベントCG。{d}。{STYLE}'))
    return out

RULE_PORTRAIT = ('・背景は必ず純粋なマゼンタ #FF00FF の単色（影・床・文字・枠線なし）。\n・縦長（2:3、1024×1536以上）。腰から上のバストアップ、正面〜やや斜め、画面中央、頭の上に少し余白。\n・' + STYLE + '\n・' + SAFE + '\n・同じ人物は、どの画像でも顔・髪型・髪色・瞳の色・体格をまったく同じにする（設定画どおり）。制服の細部（エンブレム・ボタン・リボン）も統一。')
RULE_SCENE = ('・縦長（9:16、1080×1920以上）。人物の顔やロゴの細部は崩さない。文字・看板・ロゴは描かない。\n・' + STYLE + '\n・' + SAFE)
HEAD = 'あなたは画像生成と保存を自動で最後まで実行するエージェントです。確認や質問はせず、以下を全部作って、Googleドライブの「claude」フォルダ内の「spark_keion」フォルダ（無ければ作成）に、指定の保存名のPNGで保存してください。\n・保存名は一字一句そのまま。1枚ずつ必ず保存し、最後に保存済みファイルの一覧を出す。失敗した画像は作り直す。\n'

def char_sheet():
    t = '【参考シート（設定画）】先に次の4枚を作って保存し、以降の画像はこれを見て同じ人物を描く。\n'
    t += '・ref_heroines.png：6人の女の子（hinata, nagi, mahiru, koharu, shizuku, kotori）の設定画（全身・正面・横並び、白背景、文字なし）\n・ref_boys.png：男子7人＋主人公の設定画（上半身・正面・2段、白背景、文字なし）\n・ref_guitars.png：4本のエレキギター（strat, tele, lespaul, mockingbird）の設定画（正面、白背景、文字・ロゴなし）\n'
    t += '\n【人物設定】\n'
    for g, (nm, look, uni, of) in GIRLS.items():
        t += f'・{g}＝{nm}：{look}。制服：{uni}。' + ''.join(f'{OUTFIT_JP[k]}({k})＝{v}。' for k, v in of.items()) + '\n'
    for b, (nm, look, uni) in BOYS.items(): t += f'・{b}＝{nm}：{look}。服装：{uni}。\n'
    t += f'・me＝主人公：{ME}。星ヶ丘高校の男子制服、ステージではシャツ姿。\n'
    t += '\n【ギター設定】\n' + ''.join(f'・{k}＝{v[0]}：{v[1]}\n' for k, v in GTR.items())
    return t

def chunk(items, n):
    return [items[i:i + n] for i in range(0, len(items), n)]

def write_parts():
    os.makedirs(f'{ROOT}/store', exist_ok=True)
    for f in os.listdir(f'{ROOT}/store'):
        if f.startswith('spark_prompt_') and f.endswith('.txt'): os.remove(f'{ROOT}/store/{f}')
    gp, bp, lp, bc = girl_prompts(), boy_prompts(), live_prompts(), bg_cg_prompts()
    parts = []
    def sel(key): return [x for x in gp if key in x[0]]
    parts.append(('A', 'ヒロイン6人・制服（8表情）', sel('_uniform_'), True)); parts.append(('B', 'ヒロイン6人・私服と水着', sel('_casual_') + sel('_swim_'), True)); parts.append(('C', 'ヒロイン6人・浴衣と冬服', sel('_yukata_') + sel('_winter_'), True))
    parts.append(('D', 'ヒロイン6人・ステージ衣装＋男子7人', sel('_stage_') + bp, True))
    hero = [x for x in lp if x[0].startswith('live_hero_') or x[0].startswith('live_wide_')]; rest = [x for x in lp if x not in hero]
    parts.append(('E', 'ライブ映像：主人公×4本のギター', hero, False)); parts.append(('F', 'ライブ映像：ベース・ドラム・観客・照明・応援するヒロイン', rest, False))
    parts.append(('G', '背景（新規12）とイベントCG', bc, False))
    # 0：設定ファイルと設定画
    chars = char_sheet()
    t0 = HEAD + '\n【このパートの仕事】\n1) 次の「人物・ギター設定」を、そのまま spark_characters.txt（テキスト）として保存する。\n2) 設定を見て、設定画3枚（ref_heroines.png / ref_boys.png / ref_guitars.png）を作って保存する。以降のパートは、この3枚と spark_characters.txt を見て、同じ人物・同じギターで描く。\n\n===== spark_characters.txt ここから =====\n' + chars.split('\n', 4)[-1] + '\n===== ここまで =====\n\n【設定画の指示】\n・ref_heroines.png：6人の女の子（hinata, nagi, mahiru, koharu, shizuku, kotori）の設定画（全身・正面・横並び、白背景、文字なし）\n・ref_boys.png：男子7人（ren, daiki, go, haruto, masato, shino, leo）＋主人公（me）の設定画（上半身・正面・2段、白背景、文字なし）\n・ref_guitars.png：4本のエレキギター（strat, tele, lespaul, mockingbird）の設定画（正面、白背景、文字・ロゴなし）\n'
    open(f'{ROOT}/store/spark_prompt_00_設定.txt', 'w', encoding='utf-8').write(t0)
    idx = ['# Spark用 画像プロンプト一覧（自動生成）\n', '保存先：Googleドライブ「claude」/「spark_keion」。順番（00→A→…→G）にSparkへ貼る。\n', '\n## 00 設定（spark_characters.txt と設定画3枚）\n']
    files = [('00_設定', len(t0))]; total = 0
    for k, title, items, portrait in parts:
        head = HEAD + '\n【共通ルール】\n' + (RULE_PORTRAIT if portrait else RULE_SCENE) + '\n・最初に、Googleドライブ「claude」/「spark_keion」の spark_characters.txt（人物・ギター設定）と ref_heroines.png / ref_boys.png / ref_guitars.png を読み込み、設定どおりの人物・ギターで描く。\n\n'
        chunks, cur, size = [], [], len(head)
        for it in items:
            l = len(it[0]) + len(it[1]) + 12
            if cur and size + l > 9500: chunks.append(cur); cur = []; size = len(head)
            cur.append(it); size += l
        if cur: chunks.append(cur)
        n = 0
        for ci, ch in enumerate(chunks):
            name = k + (str(ci + 1) if len(chunks) > 1 else '')
            txt = head + f'【パート{name}：{title}（{len(ch)}枚）】\n' + ''.join(f'{i + 1}. 保存名 {f} ＝ {d}\n' for i, (f, d) in enumerate(ch))
            open(f'{ROOT}/store/spark_prompt_{name}.txt', 'w', encoding='utf-8').write(txt); files.append((name, len(txt)))
            idx.append(f'\n## パート{name}：{title}（{len(ch)}枚）\n' + ''.join(f'- `{f}`\n' for f, d in ch)); n += len(ch)
        total += n
    open(f'{ROOT}/store/spark_prompts.md', 'w', encoding='utf-8').write(''.join(idx))
    # ワンプロンプト版（全部まとめて1回で貼る）
    al = HEAD + '\n以下を【手順1〜】の順に、途中で止まらず全部実行してください（合計約300枚）。\n\n【人物・ギター設定】（spark_characters.txt としても保存する）\n' + chars.split('\n', 4)[-1] + '\n'
    al += '\n【手順0】設定画3枚を作って保存：ref_heroines.png（6人の女の子 hinata, nagi, mahiru, koharu, shizuku, kotori の全身・正面・横並び、白背景、文字なし）／ref_boys.png（男子7人 ren, daiki, go, haruto, masato, shino, leo＋主人公 me の上半身・正面・2段、白背景、文字なし）／ref_guitars.png（4本のエレキギター strat, tele, lespaul, mockingbird の正面、白背景、文字・ロゴなし）。以降は、この3枚と上の設定どおりの人物・ギターで描く。\n'
    for k, title, items, portrait in parts:
        al += f'\n【手順{k}：{title}（{len(items)}枚）】\n' + ('共通ルール：\n' + RULE_PORTRAIT if portrait else '共通ルール：\n' + RULE_SCENE) + '\n' + ''.join(f'{i + 1}. 保存名 {f} ＝ {d}\n' for i, (f, d) in enumerate(items))
    al += '\n【最後に】保存したファイルの一覧を出し、足りない保存名があれば作り直して保存する。\n'
    open(f'{ROOT}/store/spark_prompt_ALL.txt', 'w', encoding='utf-8').write(al); files.append(('ALL', len(al)))
    return files, total

EXTRA_NAMES = ['cg_win_tele', 'cg_win_lespaul', 'cg_win_mockingbird']

def all_names():
    return [f[:-4] for f, _ in girl_prompts() + boy_prompts() + live_prompts() + bg_cg_prompts()] + EXTRA_NAMES

if __name__ == '__main__':
    files, total = write_parts()
    for k, n in files: print('spark_prompt_' + k + '.txt', n, '文字')
    print('合計', total, '枚（＋設定画3枚）')
