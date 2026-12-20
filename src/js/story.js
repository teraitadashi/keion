/* ===== ストーリー本編：36ヶ月（高1の4月〜高3の3月）・大会・季節イベント・エンディング =====
   月のはじめ(start)に日常と準備、月の終わり(end)に本番（コンテスト・ライブ・季節イベント）。
   台本の書式：'id:表情:せりふ'（id＝登場人物ID、m＝主人公、n＝地の文）。背景と服装は bg() と outfitFor() で自動的に揃う */
RIVALS.milky = { name: 'ミルキーウェイ', school: '星ヶ丘高校（軽音部の仲間）', power: 0.8, color: '#ff8fa8', ace: 'hinata' };
var Story = (function () {
  var FAKE = ['北斗学院 ノースライト', '青葉台高校 グリーンルーム', '緑ヶ丘高校 ミドリノヒカリ', '朝霧高校 モーニングミスト', '夕凪高校 サンセットレコード', '桜町高校 チェリーボム', '海風高校 ウェーブスコア', '白鷺高校 スワンソング', '雷鳴高校 サンダーベル', '陽だまり高校 ひなたぼっこ', '東雲高校 アカツキ', '銀河学園 コスモナッツ', '月影高校 ムーンシャドウ', '岬ヶ丘高校 カナリア', '紅葉高校 レッドリーフ', '風花高校 スノーフレーク', '星影高校 スターダスト', '明星学院 ベガ'];
  async function R(lines) {
    for (var i = 0; i < lines.length; i++) {
      var p = lines[i].split(':'), id = p[0];
      if (id === 'n') await nar(p.slice(1).join(':'));
      else if (id === 'm') await me(p.slice(1).join(':'));
      else { var exp = p[1], t = p.slice(2).join(':'); await say(id, t, exp); }
    }
  }
  function appear(ids) { ids.forEach(function (g) { if (GIRLS.indexOf(g) >= 0) S.met[g] = 1; }); }
  /* ---------- 点数・順位 ---------- */
  function rivalScore(key, y, boost) { var rv = RIVALS[key]; var p = rv ? rv.power : 0.7; return Math.round(12 + p * 30 + y * 17 + (boost || 0) + rnd(-4, 4)); }
  function fieldOf(keys, size) {
    var f = keys.map(function (k) { return { key: k, name: RIVALS[k].name, school: RIVALS[k].school }; }), i = 0;
    var pool = shuffle(FAKE); while (f.length < size - 1) { f.push({ key: null, name: pool[i % pool.length], school: '' }); i++; }
    return f;
  }
  async function contest(o) {
    bg(o.bg); UI.hide(); var y = yearOf();
    var songs = o.songs; if (!songs) { var sid = await chooseSong('🎵 演奏する曲を選ぶ', o.title + '。本番で演奏する曲を選んでください。'); songs = [sid]; }
    await Events.bandSay('start');
    var r = await playLive({ title: o.title, songs: songs, bg: o.bg });
    var f = fieldOf(o.field, o.size || 8), board = f.map(function (b) { var key = b.key, sc = key ? rivalScore(key, y, o.boost) : Math.round(16 + rnd(0, 24) + y * 15 + (o.boost || 0) * 0.5); return { name: b.name, school: b.school, s: sc, me: false }; });
    if (o.beatKey) { board.forEach(function (x) { if (x.name === RIVALS[o.beatKey].name) x.s = Math.max(x.s, Math.min(100, r.score + 1 + Math.floor(Math.random() * 3))); }); } // 無課金のときは、この相手が必ず1点以上上回る
    board.push({ name: bandName(), school: SCHOOL.name, s: r.score, me: true });
    board.sort(function (a, b) { return b.s - a.s || (a.me ? 1 : -1); });
    var rank = board.findIndex(function (x) { return x.me; }) + 1, pass = rank <= o.passRank;
    var rows = board.slice(0, Math.max(6, o.passRank + 1)).map(function (x, i) { return '<div class="gcard" style="' + (x.me ? 'border-color:#ffc83d;background:rgba(255,200,61,.14)' : '') + '"><span class="av" style="display:flex;align-items:center;justify-content:center;font-weight:900;font-size:20px;background:#2a1a5a">' + (i + 1) + '</span><span class="t"><b>' + esc(x.name) + '</b><small>' + esc(x.school) + '</small></span><b style="font-size:20px">' + x.s + '</b></div>'; }).join('');
    var tail = rank > Math.max(6, o.passRank + 1) ? '<div class="gcard" style="border-color:#ffc83d;background:rgba(255,200,61,.14)"><span class="av" style="display:flex;align-items:center;justify-content:center;font-weight:900;background:#2a1a5a">' + rank + '</span><span class="t"><b>' + esc(bandName()) + '</b><small>' + SCHOOL.name + '</small></span><b style="font-size:20px">' + r.score + '</b></div>' : '';
    await UI.sheet('<h2>📋 ' + esc(o.title) + ' 結果</h2><div class="sub">あなたの得点 <b style="color:#ffc83d">' + r.score + '</b>（' + r.grade + 'ランク）　順位：<b style="color:#ffc83d">' + rank + '位</b> / ' + board.length + '組' + (pass ? '　<span class="tag">' + (o.passText || '通過') + '</span>' : '') + '</div><div class="gl">' + rows + tail + '</div>', [{ id: 'ok', t: 'つづける', cls: 'gold c' }]);
    return { rank: rank, pass: pass, score: r.score, board: board, grade: r.grade, size: board.length };
  }
  function ordinal(n) { return n + '位'; }
  /* ---------- 練習の場面（変化をつける） ---------- */
  var PRAC = {
    guitar: [
      ['bg:clubroom', 'n:放課後の部室。ひとりでアンプの前に座り、同じフレーズを何度も弾き込んだ。', 'm:指が痛い。…でも、昨日より少しだけ速く動く。'],
      ['bg:clubroom', 'n:チューニングを合わせ直して、コードチェンジの練習をした。', 'm:C、G、Am、F。…何度も、何度も。'],
      ['bg:music', 'n:音楽室の隅で、メトロノームに合わせてスケール練習をした。', 'm:リズムが、少しずつ体に入ってくる気がする。'],
      ['bg:roof', 'n:屋上で、アンプなしでギターをつま弾いた。風の音が、ほどよいリズムになる。', 'm:ここで弾くと、音が空に抜けていくみたいだ。'],
      ['bg:clubroom', 'n:新曲のリフを練習した。何度も弾くうちに、指が勝手に動き始めた。', 'm:よし、今のは悪くない。'],
      ['bg:music', 'n:音楽室のピアノでコードを確かめながら、ギターのアレンジを考えた。', 'm:この音、ここで一拍抜いたほうが映えるな。'],
      ['bg:clubroom', 'n:好きなバンドの曲を、耳コピした。ヘッドホンを片耳に、何度も巻き戻す。', 'm:…ここのスライド、こういう指使いか。'],
      ['bg:roof', 'n:屋上で、夕日を見ながらアルペジオを弾いた。', 'm:音が、空に溶けていくみたいだ。'],
      ['bg:clubroom', 'n:ピックの持ち方を変えてみた。音の粒が、少しだけ揃った気がする。', 'm:握りすぎてたのか。…力、抜こう。'],
      ['bg:gate', 'n:早朝、誰もいない校門前でギターを背負ったまま、指のストレッチをした。', 'm:一番乗りは、気持ちがいい。']
    ],
    vocal: [
      ['bg:riverside', 'n:放課後の河川敷。川に向かって、腹から声を出した。', 'm:ア、エ、イ、ウ、エ、オ、ア、オ！ …喉、あったまってきた。'],
      ['bg:roof', 'n:屋上で、歌詞を声に出して読み込んだ。伝えたい言葉を、何度も口の中で確かめる。', 'm:歌は、言葉が先だ。…気持ちを乗せろ。'],
      ['bg:riverside', 'n:ロングトーンの練習。息が続かなくて、何度もやり直した。', 'm:はあ…はあ…。もう一回！'],
      ['bg:music', 'n:音楽室で、ピアノの音に合わせて音程の練習をした。', 'm:半音ずれてる。…もう一回。'],
      ['bg:roof', 'n:屋上で、息を吸って、お腹から声を出した。風が声を運んでいく。', 'm:遠くまで届け。…もっと、遠くまで。'],
      ['bg:riverside', 'n:河川敷で、好きな曲を最初から最後まで歌い切った。', 'm:息が続かない…。サビの前に、もう少し溜めよう。'],
      ['bg:clubroom', 'n:部室で、録音した自分の声を聴き返した。', 'm:ここの音程、甘い。…恥ずかしいけど、これが今の俺だ。'],
      ['bg:music', 'n:音楽室で、ささやくように歌って、声の強弱をつけた。', 'm:大きい声だけが、歌じゃない。']
    ],
    studio: [
      ['bg:studio', 'n:街のスタジオで、ベース・ドラムとセッション。', 'bm:banter', 'n:三人で音を合わせると、さっきまでの練習とは全然違う迫力が生まれた。'],
      ['bg:studio', 'n:スタジオで、新しいアレンジを試した。ドラムが入ると、一気に曲が動き出す。', 'bm:cheer', 'm:これだ。この感じだ。'],
      ['bg:clubroom', 'n:部室で、通し練習。曲の頭から最後まで止まらずに弾き切った。', 'bm:good', 'm:最後まで走り切れた。…確実に、バンドになってきてる。'],
      ['bg:studio', 'n:スタジオの鏡の前で、立ち位置と動きを確認した。', 'bm:banter', 'm:ステージで見せることも、音楽のうちだ。'],
      ['bg:studio', 'n:スタジオで、曲の頭からお尻までを三回通した。三回目は、誰も止めなかった。', 'bm:good', 'm:合ってる。…確かに、合ってる。'],
      ['bg:clubroom', 'n:部室で、テンポを落としてじっくり合わせた。', 'bm:cheer', 'm:ゆっくりやると、ズレがよくわかる。'],
      ['bg:studio', 'n:スタジオの休憩中、三人で次のライブの曲順を相談した。', 'bm:banter', 'm:ラストはやっぱり、あの曲だな。'],
      ['bg:studio', 'n:音の大きさのバランスを、何度も調整した。', 'bm:start', 'm:歌がちゃんと立つ位置を、探そう。']
    ],
    run: [
      ['bg:riverside', 'n:河川敷を、ランニング。息が上がるたびに、肺が熱くなる。', 'm:ライブは体力勝負。…最後まで声を出し切るために。'],
      ['bg:roof', 'n:屋上で腹筋と背筋。ボーカルは腹筋が命だ。', 'm:ぐっ…これで、ロングトーンが安定するはず。'],
      ['bg:gate', 'n:朝の校門前。軽くジョギングしてから、登校した。', 'm:朝の空気が、喉に気持ちいい。'],
      ['bg:riverside', 'n:河川敷で、ダッシュを十本。最後の一本は、気持ちで走った。', 'm:もう一本！ …いや、これで終わり。限界だ。'],
      ['bg:roof', 'n:屋上で、階段ダッシュのあと、息を整えながら空を見た。', 'm:空が高いな。…まだ、もう少しやれる。'],
      ['bg:gate', 'n:校門から部室まで、ギターを背負ったまま走ってみた。', 'm:ステージも、これくらい動けないと。']
    ]
  };
  async function practiceScene(kind) {
    var sc = pick(PRAC[kind]); UI.hide();
    for (var i = 0; i < sc.length; i++) {
      var l = sc[i];
      if (l.indexOf('bg:') === 0) bg(l.slice(3));
      else if (l.indexOf('bm:') === 0) await Events.bandSay(l.slice(3));
      else { await R([l]); }
    }
    // 近くにいた子が声をかけてくる。好感度の高い子が来やすく、せりふも好感度で変わる（同じ言葉が続かない）
    if (Math.random() < 0.42) {
      var cand = metGirls().filter(function (g) { return g !== 'shizuku' && !(g === 'kotori' && !S.flags.kotoriJoined) && PRAC_CAMEO[g]; });
      if (cand.length) {
        var fav = cand.slice().sort(function (a, b) { return (S.aff[b] || 0) - (S.aff[a] || 0); })[0];
        var g = ((S.aff[fav] || 0) >= 30 && Math.random() < 0.6) ? fav : pick(cand);
        var of = Talk.outfitFor(UI.bgName(), {}); S.outfit[g] = of; UI.hide();
        var pool = ((S.aff[g] || 0) >= 45 ? PRAC_CAMEO[g].hi : PRAC_CAMEO[g].lo), line = pick(pool);
        await say(g, line[1], line[0]); addAff(g, 1, true);
        delete S.outfit[g];
      }
    }
    if (kind === 'studio' || kind === 'guitar') { if (S.flags.bandFormed && Math.random() < 0.15) await Events.bandSay('cheer'); }
  }
  /* ---------- ライブ出演（対バン） ---------- */
  function gigOpponents(y) { return [{ key: 'kaze', score: BAL.gigScore[0] + y * 12 }, { key: 'nanamachi', score: BAL.gigScore[1] + y * 12 }, { key: 'lunar', score: BAL.gigScore[2] + y * 12 }]; }
  async function beforeGig(key) {
    bg('livehouse'); UI.hide(); var rv = RIVALS[key];
    await nar('街のライブハウス。今夜の対バン相手は「' + rv.name + '」（' + rv.school + '）。');
    await Events.bandSay('start'); await nar('ステージの照明が、ゆっくりと明るくなった。');
  }
  async function gigResult(mine, rival, key, win) {
    await UI.sheet('<h2>🎤 対バンの結果</h2><div class="sub">あなたの得点 <b style="color:#ffc83d">' + mine + '</b>　' + esc(RIVALS[key].name) + ' <b>' + rival + '</b></div><div class="big">' + (win ? '勝ち！' : '負け…') + '</div>', [{ id: 'ok', t: 'つづける', cls: 'gold c' }], true);
  }
  async function afterGig(win, key) {
    bg('livehouse_out'); UI.hide();
    if (win) { await Events.bandSay('good'); await nar('客席から、大きな拍手が起きた。ライブハウスの外に出ても、耳の奥でまだ歓声が鳴っている。'); }
    else { await Events.bandSay('bad'); await nar('悔しさを胸に、機材を片づけた。次は、もっといい音を鳴らす。'); }
    S.fans += win ? 12 : 4;
  }
  /* ---------- 日常（月のはじめに入る小さな場面。学年と季節に合わせる） ---------- */
  var EVERYDAY = [
    { y: [0, 2], mon: [4, 5], L: ['bg:clubroom', 'n:部室のホワイトボードに、こはるの丸い字で今週の予定が書かれている。', 'm:今週もやることがいっぱいだな。'] },
    { y: [0, 2], mon: [6], L: ['bg:clubroom', 'n:梅雨の部室。湿気でギターのネックが少し動く。', 'm:こまめにチューニングしないと。'] },
    { y: [0, 2], mon: [7, 8], L: ['bg:clubroom', 'n:蝉の声が窓の外から聞こえる。扇風機が、ぬるい風を回している。', 'm:暑い…。でも、この暑さがライブ前の熱気みたいだ。'] },
    { y: [0, 2], mon: [9, 10, 11], L: ['bg:clubroom', 'n:窓から入る風が、少しだけ秋の匂いを運んできた。', 'm:音が澄む季節だ。いい曲が書けそうな気がする。'] },
    { y: [0, 2], mon: [12, 1, 2], L: ['bg:clubroom', 'n:部室のストーブの前に、みんなが寄り添っている。', 'm:指がかじかむ…。ストーブの前から離れられない。'] },
    { y: [0, 2], mon: [3], L: ['bg:clubroom', 'n:春の気配が近づく部室。窓の外の桜は、まだ蕾だ。', 'm:もうすぐ、新しい季節が来る。'] },
    { y: [0, 2], mon: [4, 5, 6, 9, 10, 11], L: ['bg:roof', 'n:昼休みの屋上。空が高い。', 'm:ここで弾くと、風が音をさらっていく。'] }
  ];
  async function everyday() {
    var mon = monOf(), y = yearOf(); var list = EVERYDAY.filter(function (e) { return e.mon.indexOf(mon) >= 0 && y >= e.y[0] && y <= e.y[1]; });
    var sc = list.length ? pick(list) : null; if (!sc) return; await R(sc.L.map(function (l) { return l; }).filter(function (l) { if (l.indexOf('bg:') === 0) { bg(l.slice(3)); return false; } return true; }));
  }
  /* ---------- 月ごとの本編 ---------- */
  var M = {};
  // ===== 高1 =====
  M[0] = { // 4月：入学・入部・最初の演奏（チュートリアル）
    start: async function () {
      bg('gate'); UI.hide(); appear(['koharu']);
      await R(['n:4月。県立星ヶ丘高校の入学式の朝。桜並木を抜ける風に、まだ新しい制服の袖が揺れた。', 'm:今日から高校生。…そして、ずっと憧れていた軽音部に入る日だ。', 'koharu:smile:%ME%くん、おはよう！ 同じクラスだね！', 'm:こはる。おまえも星ヶ丘か。', 'koharu:smile:もう、知ってたでしょ？ 幼なじみなんだから。', 'koharu:normal:…軽音部、本当に入るの？', 'm:入る。家でずっとギターは弾いてきたけど、人前で歌ったことはまだない。', 'koharu:smile:ふふ。%ME%くんなら、きっと大丈夫。', 'koharu:shy:あのね。私も、マネージャーとして入部届を出すつもり。', 'm:マネージャー？', 'koharu:normal:放っておけないもん。…%ME%くん、すぐ無茶するから。']);
      S.flags.koharuMgr = 1; S.flags.joined = 1;
      bg('clubroom'); appear(['hinata', 'nagi', 'mahiru']); UI.cg('meet');
      await R(['n:放課後。軽音部の部室の扉を開けると、重なり合う楽器の音が、一気に押し寄せてきた。', 'm:…すごい。']);
      UI.cgOff();
      await R(['hinata:smile:あっ、新入生！？ ようこそ軽音部へ！ 私は同じ1年の朝比奈ひなた。キーボードやってるよ！', 'nagi:normal:…霧島凪。ベース。', 'mahiru:laugh:桜庭まひる！ ドラム担当！ よろしくなー！', 'masato:smile:新入生か。部長の南条だ。ギターを弾くんだって？', 'm:は、はい。%FAM%%ME%です。…ボーカルもやりたいです。', 'masato:normal:なるほど、ギターボーカルか。…あっちが顧問の篠原先生だ。', 'shino:normal:%FAM%か。話は聞いてる。…軽音部は、年に二つの大舞台を目指す部活だ。', 'shino:normal:ひとつは、毎年8月の全国高等学校軽音楽コンテスト。もうひとつは、12月の「we are SNEAKER AGES（スニーカーエイジ）」。']);
      await R(['shino:normal:スニーカーエイジは、1校1バンドの代表しか出られない。部内の選考を勝ち抜いて、地区大会を越えて、全国の頂点を目指す。', 'm:…全国の頂点。', 'masato:smile:俺たち3年は今年が最後だ。Starlight Crewで、頂点を狙う。', 'masato:normal:お前の番は、3年になった12月だ。それまでに、最高のバンドを作れ。', 'm:…はい。3年の12月、スニーカーエイジの頂点に立ちます。', 'hinata:laugh:わあ、宣言した！ かっこいい！', 'nagi:normal:…口だけじゃなければ、ね。', 'mahiru:laugh:ははっ、おもしろくなってきた！']);
      await R(['shino:normal:まずは入部テストだ。一曲、全力で弾いてみろ。…「春風ディストーション」。', 'n:ここで操作を説明します。曲に合わせて、下から上がってくるバーが、画面下の丸いターゲットに重なった瞬間に、画面をタップしてください。', 'n:リズムに乗るほど観客が盛り上がり、ライブの映像も切り替わります。']);
      var r = await playLive({ title: '入部テスト', songs: ['haru'], bg: 'clubroom', girl: null });
      bg('clubroom'); UI.hide();
      if (r.acc >= 0.7) await R(['masato:smile:いい演奏だった！ 即戦力だな！', 'hinata:laugh:すごい！ 鳥肌立っちゃった！', 'nagi:normal:…悪くない。…意外と、ちゃんと鳴ってた。', 'mahiru:laugh:カッコよかった！ 今度、一緒に合わせようぜ！']);
      else if (r.acc >= 0.45) await R(['masato:normal:ところどころ走ったな。だが、声は通ってた。', 'hinata:smile:でも、元気いっぱいで、すごくよかったよ！', 'nagi:normal:…これからだね。', 'mahiru:laugh:大丈夫、大丈夫！ 慣れだよ慣れ！']);
      else await R(['masato:normal:緊張したか。…だが、全力は伝わった。', 'hinata:smile:最初はみんな、そうだよ！ 気にしないで！', 'nagi:normal:…練習すれば、変わる。', 'mahiru:smile:ドンマイ！ 次いこ、次！']);
      await R(['shino:normal:合格だ。…今日から、お前も軽音部員だ。', 'koharu:smile:入部届、出してきたよ！ 私も今日から、マネージャーです！', 'm:…よし。ここから、始まるんだ。']);
      S.flags.tutorial = 1; addSp(20, '入部祝い', true);
    },
    end: async function () { await everyday(); }
  };
  M[1] = { // 5月：バンド結成（ベース・ドラムを選ぶ）
    start: async function () {
      bg('clubroom'); UI.hide();
      await R(['n:5月。連休が明けて、部室にもすっかり慣れてきた。', 'shino:normal:%FAM%。そろそろ、バンドを組む時期だ。', 'shino:normal:ギターとボーカルだけでは舞台に立てない。部の仲間から、ベースとドラムを選べ。', 'm:…俺が、選ぶんですか。', 'shino:normal:お前のバンドだ。お前が決める。気に入るまで、じっくり聴け。']);
      // ベース
      await R(['n:まず、ベース候補の3人に、一曲ずつ弾いてもらった。', 'nagi:normal:…霧島凪。ジャンルは、洋楽ロック中心。', 'n:凪のベースは、低く太く、床まで震えさせるような音だった。', 'ren:normal:黒瀬蓮。…俺は堅実に支える。…前には出ない。', 'n:蓮のベースは、正確で、メトロノームのようにブレがなかった。', 'daiki:laugh:白井大輝！ 盛り上げ担当のベースだぜ！ よろしくな！', 'n:大輝のベースは、ノリがよく、聴いている人の体を勝手に揺らす。']);
      var b = await choose([{ t: '凪', s: '洋楽ロック好きのクールなベーシスト（同級生・女子）', v: 'nagi' }, { t: '蓮', s: '正確無比で堅実なリズム隊（同級生・男子）', v: 'ren' }, { t: '大輝', s: 'ノリで観客を揺らす盛り上げ役（同級生・男子）', v: 'daiki' }]);
      S.bass = b;
      await R(['m:…ベースは、' + CH[b].name + 'に頼みたい。', b + ':' + (b === 'nagi' ? 'normal:…わかった。…足を引っ張らないで、ね。' : b === 'ren' ? 'normal:…任せろ。よろしく。' : 'laugh:よっしゃあ！ 任せとけ、%ME%！') ]);
      // ドラム
      await R(['n:次に、ドラム候補の3人の演奏を聴いた。', 'mahiru:laugh:桜庭まひる！ パワーなら誰にも負けねえ！', 'n:まひるのドラムは、爆発的な勢いで、部室の空気を一気に揺さぶった。', 'go:laugh:鬼塚剛だ！ 体はでかいが、リズムは繊細だぜ。', 'n:剛のドラムは、重厚で、ずっしりと腹に響いた。', 'haruto:smile:水谷陽斗。手数と正確さなら、僕が一番だよ。', 'n:陽斗のドラムは、複雑なフィルが、まるで機械のように正確だった。']);
      var d = await choose([{ t: 'まひる', s: '元気いっぱいのパワフルなドラマー（同級生・女子）', v: 'mahiru' }, { t: '剛', s: 'どっしり重厚で頼れるドラマー（同級生・男子）', v: 'go' }, { t: '陽斗', s: '手数と正確さが武器の天才肌（同級生・男子）', v: 'haruto' }]);
      S.drum = d;
      await R(['m:…ドラムは、' + CH[d].name + 'にお願いしたい。', d + ':' + (d === 'mahiru' ? 'laugh:よっしゃあ！ 一緒に最高のバンドにしようぜ！' : d === 'go' ? 'laugh:ガハハ！ 任せとけ！ 背中は俺が押す！' : 'smile:うん。よろしく、%ME%。…最高のリズムを刻むよ。')]);
      S.flags.bandFormed = 1; S.flags.bandName = 'STAR HILLS'; appear(['nagi', 'mahiru']);
      await R(['koharu:smile:じゃあ、バンド名はどうする？ 星ヶ丘だから…。', 'hinata:smile:「STAR HILLS」、とか？ そのまんまだけど、かっこいいよ！', 'm:…STAR HILLS。悪くない。', S.bass + ':' + (S.bass === 'nagi' ? 'normal:…悪くない。' : S.bass === 'ren' ? 'normal:…いいな。' : 'laugh:いいじゃん！'), S.drum + ':' + (S.drum === 'mahiru' ? 'laugh:決まりだな！' : S.drum === 'go' ? 'laugh:ガハハ、決まりだ！' : 'smile:うん、決まりだね。'), 'n:こうして、3人組バンド「STAR HILLS」が結成された。']);
      var left = BASS_CAND.concat(DRUM_CAND).filter(function (x) { return x !== S.bass && x !== S.drum; });
      await nar('選ばれなかった候補たちは、ひなたのバンド「ミルキーウェイ」や、新しいバンドに加わって、それぞれ練習を始めた。');
    },
    end: async function () {
      bg('studio'); UI.hide(); await R(['n:バンド結成の翌週。街のスタジオで、初めての三人合わせをした。']); await Events.bandSay('start');
      var r = await playLive({ title: '初セッション（STAR HILLS）', songs: ['ichi'], bg: 'studio', girl: null });
      bg('studio'); UI.hide();
      if (r.acc >= 0.7) { await Events.bandSay('good'); await nar('音が重なった瞬間、背中に電気が走った。バンドって、こういうことなんだ。'); }
      else { await Events.bandSay('cheer'); await nar('まだバラバラだけど、確かな手応えがあった。ここから、積み上げていこう。'); }
      addSp(30, 'バンド結成', true);
    }
  };
  M[2] = { // 6月：コンテストの知らせ、雫との出会い
    start: async function () {
      bg('clubroom'); UI.hide();
      await R(['n:6月。しとしと雨が降る日々。部室には、湿気とアンプの熱が混じっている。', 'shino:normal:来月は、全国高等学校軽音楽コンテストの地区予選だ。', 'shino:normal:各校代表1組。予選を通過すれば、8月に全国大会に出られる。', 'masato:normal:本気で上を目指すなら、1年でも出る価値はあるぞ。', 'm:…出ます。', 'koharu:smile:エントリー用紙、もう書いておいたよ。', 'm:早いな！']);
    },
    end: async function () {
      bg('livehouse_out'); appear(['shizuku']); UI.hide();
      await R(['n:ある雨上がりの夜。スタジオ帰りに、街のライブハウスの前を通りかかった。', 'm:…中から、すごい声が聞こえる。', 'n:ドアの隙間から、鋭く、透き通ったハイトーンが響いていた。', 'm:これが、高校生の声…？']);
      await R(['shizuku:angry:あっ…ちょっと！ そこ、通れないんだけど！', 'm:あ、すみません！', 'shizuku:normal:…あんた、星ヶ丘の制服ね。…軽音部？', 'm:そうだけど、どうして。', 'shizuku:normal:パンフに載ってた。「STAR HILLS」…来月のコンテストの予選、出るでしょ。', 'shizuku:normal:私は鳳凰学園 Phoenix Rageのボーカル、氷室雫。…あんたたちに負ける気は、ないから。', 'm:…俺は、%FAM%%ME%。こっちこそ。', 'shizuku:shy:…へえ。顔つきは、悪くないじゃない。…ま、せいぜい頑張ることね。', 'n:去っていく雫の背中を見ながら、胸の奥が熱くなった。', 'm:…あいつ、本気だ。俺も、負けてられない。']);
    }
  };
  M[3] = { // 7月：全国高等学校軽音楽コンテスト 地区予選、海
    start: async function () {
      bg('clubroom'); UI.hide(); await R(['n:7月。いよいよ、全国高等学校軽音楽コンテストの地区予選が近づいてきた。', 'koharu:normal:予選は、今月末。1曲、勝負だよ。', 'm:ああ。…最高の演奏をする。']);
    },
    end: async function () { await kcPrelim(); await Events.partnerEvent('beach'); }
  };
  M[4] = { // 8月：合宿、全国大会、夏祭り
    start: async function () { await camp(); },
    end: async function () { await kcNational(); await Events.partnerEvent('festival'); }
  };
  M[5] = { // 9月
    start: async function () {
      bg('clubroom'); UI.hide(); await R(['n:2学期が始まった。教室の空気が少しだけ新しい。', 'koharu:smile:文化祭の実行委員会から、軽音部にもステージ枠の連絡が来たよ！', 'masato:smile:文化祭ライブは、校内最大のイベントだ。全力で盛り上げるぞ。', 'm:…はい！']);
    }, end: async function () { await everyday(); }
  };
  M[6] = { // 10月：文化祭ライブ
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:10月。校内が、文化祭の準備で、そわそわしている。', 'hinata:smile:ミルキーウェイも、新曲、仕上げてるよ！ 負けないからね！', 'm:こっちこそ。']); },
    end: async function () { await schoolFes(); }
  };
  M[7] = { // 11月：スニーカーエイジ地区大会を観に行く（先輩のStarlight Crew）
    start: async function () {
      bg('clubroom'); UI.hide(); await R(['masato:normal:来週、スニーカーエイジの地区グランプリ大会だ。俺たち、Starlight Crewが出る。', 'm:応援に行きます！', 'masato:smile:来てくれるのか。…ありがとな。', 'shino:normal:お前たちも、先輩のステージをしっかり見ておけ。来年、再来年は、お前たちが立つ舞台だ。']);
    },
    end: async function () {
      bg('hall'); UI.hide(); await R(['n:スニーカーエイジ地区グランプリ大会。客席は、各校の部員の熱気で溢れていた。', 'koharu:normal:次、Starlight Crewだよ。', 'n:ステージに、南条部長たちが立った。照明が、オレンジ色に染まる。', 'masato:smile:星ヶ丘高校、Starlight Crewです。…聴いてください。', 'n:全力のギターと、まっすぐな歌声。会場が、ひとつになった。', 'm:…すごい。これが、先輩の音。']);
      await R(['n:結果発表。壇上に、アナウンスが響いた。', 'anno:normal:地区グランプリ…準グランプリ、星ヶ丘高校 Starlight Crew！', 'koharu:surprise:やった！ 全国大会に行けるよ！', 'm:…先輩…！']);
      S.flags.starlightNat = 1; await everyday();
    }
  };
  M[8] = { // 12月：クリスマス、スニーカーエイジ全国大会を観る
    start: async function () { await Events.partnerEvent('xmas'); },
    end: async function () {
      bg('final'); UI.hide(); var g = favGirl(); await R(['n:12月下旬。全国高校軽音楽部大会「we are SNEAKER AGES」全国大会。会場の大ホールは、満員の観客で埋まっていた。', 'm:…これが、頂点の舞台か。']);
      if (g) { var of = 'casual'; if ([12, 1, 2].indexOf(monOf()) >= 0) of = 'winter'; S.outfit[g] = of; var WL = { hinata: 'すごい熱気…。%ME%くんも、来年、ここに立つんだね。', nagi: '…すごい。…あなたも、来年、ここに立つ。…そうでしょう。', mahiru: 'うおお、すげえ熱気！ %ME%、来年はここに立とうぜ！', koharu: 'すごい熱気…。%ME%くんも、来年、ここに立とうね。', shizuku: '…ふん。来年ここに立つのは、私たちよ。…あんたも、来なさいよね。', kotori: 'ふわあ…！ 先輩も、いつかここに立つんですよね！' }; await say(g, Math.random() < 0.5 ? WL[g] || '…鳥肌が止まらないね。' : g === 'kotori' ? '鳥肌が止まらないです…！' : g === 'mahiru' ? '…鳥肌、止まんねえ。' : g === 'shizuku' ? '…鳥肌が立つわね。' : '…鳥肌が止まらないね。', 'surprise'); await me('…ああ。必ず。'); delete S.outfit[g]; }
      await R(['n:Starlight Crewの出番。南条部長のギターが、会場を突き抜けた。', 'm:先輩…！', 'n:結果は、全国で堂々の4位。入賞。優勝は、大阪の「グランドクロス」だった。', 'masato:normal:…負けたよ。でも、悔いはない。', 'masato:smile:来年は、お前たちが、俺たちの先に行け。', 'm:…はい。必ず、頂点に立ちます。']);
    }
  };
  M[9] = { start: async function () { await Events.partnerEvent('shrine'); await R(['n:新年。今年こそ、全国大会で結果を出す。…そう、神社の鈴を鳴らしながら、心に誓った。']); }, end: async function () { await everyday(); } };
  M[10] = { start: async function () { bg('clubroom'); UI.hide(); await R(['n:2月。寒さがピークの部室。ストーブの前で、みんなが身を寄せ合っている。', 'koharu:smile:もうすぐバレンタインだね。…なんか、そわそわする。']); }, end: async function () { await Events.partnerEvent('valentine'); } };
  M[11] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:3月。春の気配が近づいている。', 'masato:normal:俺たち3年の卒業も、もうすぐだ。…最後のライブ、来てくれるか？', 'm:もちろんです。']); },
    end: async function () {
      bg('schoolfes'); UI.hide(); await R(['n:3年生を送る会。体育館のステージで、Starlight Crewが最後の演奏を披露した。', 'masato:smile:今日で、星ヶ丘の軽音部は、お前たちに託す。', 'masato:normal:%FAM%。…来年のスニーカーエイジ、必ず頂点を取れ。', 'm:…はい。約束します。', 'n:先輩たちが去った体育館に、拍手の余韻が長く残った。', 'shino:normal:来年度のバンドの方向性、いまから考えておけよ。']);
      await Events.heartCheck();
    }
  };
  // ===== 高2 =====
  M[12] = {
    start: async function () {
      bg('gate'); UI.hide(); await R(['n:4月。2年生になった。桜並木の下を、新入生たちが、緊張した顔で歩いている。']);
      bg('clubroom'); appear(['kotori']); S.flags.kotoriJoined = 1; S.flags.hinataPres = 1;
      await R(['hinata:smile:今年から、私が部長なんだよ！ 緊張するー！', 'koharu:smile:新入部員、何人か来てくれたよ。', 'kotori:smile:あ、あのっ！ 入部希望の、夢野ことりですっ！ ギター、まだ全然弾けないんですけど…！', 'm:はは、最初はみんなそうだよ。', 'kotori:surprise:あっ！ あなたは…去年の文化祭で歌ってた、%ME%先輩！？', 'kotori:shy:あのとき、すごく感動して…それで、ギターを買ったんです！', 'm:…そうだったのか。', 'kotori:laugh:先輩に、教えてもらいたいです！ お願いしますっ！', 'm:…わかった。基礎から、一緒にやろう。']);
    },
    end: async function () {
      bg('schoolfes'); UI.hide(); await R(['n:新入生歓迎ライブ。体育館のステージで、STAR HILLSが演奏する日だ。']); await Events.bandSay('start');
      var sid = await chooseSong('🎵 新歓ライブの曲', '新入生に聴かせる曲を選んでください。');
      var r = await playLive({ title: '新歓ライブ', songs: [sid], bg: 'schoolfes' }); bg('schoolfes'); UI.hide();
      if (r.score >= 62) { await R(['n:演奏が終わると、体育館が割れんばかりの拍手に包まれた。', 'kotori:laugh:すごいです、すごいです！ 先輩！', 'hinata:smile:新入部員、増えそうだね！']); addSp(20, '新歓ライブ大成功', true); }
      else { await R(['n:演奏は、少し荒削りだったけど、熱意は伝わったようだ。', 'kotori:smile:先輩、すごかったです！ 私、がんばります！']); addSp(8, '新歓ライブ', true); }
    }
  };
  M[13] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:5月。ことりが、毎日部室に一番乗りで来るようになった。', 'kotori:smile:先輩、見てください！ Gコード、できました！', 'm:おお、すごいな。', 'kotori:laugh:先輩のおかげです！ えへへ！']); },
    end: async function () { await everyday(); }
  };
  M[14] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:6月。今年も、全国高等学校軽音楽コンテストの季節がやって来た。', 'hinata:normal:今年は、ミルキーウェイも出るよ。…同じステージで、勝負だね。', 'm:受けて立つ。', 'kotori:surprise:わあ、先輩たちの対決！ 見たいです！']); },
    end: async function () {
      bg('livehouse_out'); UI.hide(); await R(['shizuku:normal:…また会ったわね。', 'm:雫。', 'shizuku:normal:去年の予選で見た、あんたたちの演奏。…まあまあだったわ。', 'shizuku:normal:でも、今年は、私たちが勝つ。…覚悟しておいて。', 'm:こっちこそ。']);
    }
  };
  M[15] = { start: async function () { bg('clubroom'); UI.hide(); await R(['n:7月。コンテストの地区予選は、今月末。', 'kotori:normal:先輩、がんばってください！ 私、全力で応援します！']); }, end: async function () { await kcPrelim(); await Events.partnerEvent('beach'); } };
  M[16] = { start: async function () { await camp(); }, end: async function () { await kcNational(); await Events.partnerEvent('festival'); } };
  M[17] = {
    start: async function () {
      bg('clubroom'); UI.hide(); await R(['n:9月。新学期が始まった。', 'shino:normal:全員、聞け。スニーカーエイジの校内選考を行う。部の代表バンドを決める。', 'hinata:normal:…ミルキーウェイも、STAR HILLSも、候補だね。', 'shino:normal:一発勝負。審査員は、私と、卒業生の南条だ。']);
    },
    end: async function () { await saInternal(1); }
  };
  M[18] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:10月。校内が、文化祭と修学旅行の準備でざわついている。', 'koharu:smile:修学旅行、楽しみだね。京都、行ったことないから！']); },
    end: async function () { await Events.partnerEvent('kyoto'); await schoolFes(); }
  };
  M[19] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:11月。冬の入り口。部室の窓が、うっすらと曇っている。']); },
    end: async function () { await saRegional(1); }
  };
  M[20] = {
    start: async function () { await Events.partnerEvent('xmas'); },
    end: async function () { await saNational(1); }
  };
  M[21] = { start: async function () { await Events.partnerEvent('shrine'); await R(['n:新年。来年の今頃は、卒業が目の前に迫っている。…悔いのない一年にしたい、と鈴を鳴らした。']); }, end: async function () { await everyday(); } };
  M[22] = { start: async function () { bg('clubroom'); UI.hide(); await R(['n:2月。寒い日が続く。', 'kotori:normal:先輩、もうすぐバレンタインですね…。']); }, end: async function () { await Events.partnerEvent('valentine'); } };
  M[23] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:3月。今年度ももうすぐ終わる。', 'shino:normal:来年度は、お前たちが最上級生だ。…最後の一年、悔いなくやれ。', 'm:はい。']); },
    end: async function () {
      bg('schoolfes'); UI.hide(); await R(['n:3年生を送る会。去年の先輩たちと同じように、今年も、先輩たちを見送る。', 'hinata:smile:来年は、私たちが送られる側だね。', 'm:…早いな。', 'koharu:normal:最後の一年、一緒に頑張ろうね。']); await Events.heartCheck();
    }
  };
  // ===== 高3 =====
  M[24] = {
    start: async function () {
      bg('gate'); UI.hide(); await R(['n:4月。高校最後の春。校門の桜は、今年も満開だ。', S.flags.saChampY2 ? 'm:…最後の一年。去年つかんだ頂点を、もう一度。連覇してみせる。' : 'm:…最後の一年。必ず、スニーカーエイジで頂点に立つ。']);
      bg('clubroom'); await R([S.flags.saChampY2 ? 'kotori:smile:先輩！ 今年は連覇ですね！' : 'kotori:smile:先輩！ 今年こそ、頂点ですね！', 'koharu:smile:マネージャーも、全力でサポートするよ！', 'shino:normal:最終学年だ。…迷う暇はない。全力でぶつかれ。']);
      if (S.flags.hinataPres) await R(['hinata:smile:部長として、全力で応援するよ。…でも、ライバルとしても、負けない！']);
    },
    end: async function () {
      bg('schoolfes'); UI.hide(); await R(['n:新入生歓迎ライブ。最後の新歓。']); await Events.bandSay('start');
      var sid = await chooseSong('🎵 新歓ライブの曲', '新入生に聴かせる曲を選んでください。'); var r = await playLive({ title: '新歓ライブ（最後）', songs: [sid], bg: 'schoolfes' }); bg('schoolfes'); UI.hide();
      await R(['n:最後の新歓ライブは、思い出に残る熱いステージになった。']); addSp(r.score >= 66 ? 20 : 8, '新歓ライブ', true);
    }
  };
  M[25] = { start: async function () { bg('clubroom'); UI.hide(); await R(['n:5月。三年生としての最初の夏が、近づいてくる。', 'koharu:normal:私、思うんだ。…このバンドで、最後までやり抜けたらいいなって。']); }, end: async function () { await everyday(); } };
  M[26] = { start: async function () { bg('clubroom'); UI.hide(); await R(['n:6月。最後の全国高等学校軽音楽コンテスト。']); }, end: async function () {
    bg('livehouse_out'); UI.hide(); await R(['shizuku:normal:…最後のコンテスト、ね。', 'shizuku:normal:正々堂々、勝負しましょう。…負けたら、承知しないから。', 'm:当たり前だ。']); } };
  M[27] = { start: async function () { bg('clubroom'); UI.hide(); await R(['n:7月。今月末の予選が、今年の最初の山場だ。']); }, end: async function () { await kcPrelim(); await Events.partnerEvent('beach'); } };
  M[28] = { start: async function () { await camp(); }, end: async function () { await kcNational(); await Events.partnerEvent('festival'); } };
  M[29] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:9月。最後の2学期が始まった。', 'shino:normal:今日、スニーカーエイジの校内選考を行う。…最後の選考だ。', 'hinata:normal:…ミルキーウェイも、本気で行くよ。', 'm:…望むところだ。']); },
    end: async function () { await saInternal(2); }
  };
  M[30] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:10月。文化祭と、スニーカーエイジの動画予選が、同時にやって来た。']); },
    end: async function () { await schoolFes(); if (S.flags.saRep) await saVideo(); }
  };
  M[31] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:11月。冬の気配。地区グランプリ大会が、近づいている。']); },
    end: async function () { if (S.flags.saRep && S.flags.saVid) await saRegional(2); else await everyday(); }
  };
  M[32] = {
    start: async function () { await Events.partnerEvent('xmas'); },
    end: async function () { await saNational(2); }
  };
  M[33] = { start: async function () { await R(['n:1月。年が明けた。…部活動は、引退だ。']); await Events.partnerEvent('shrine'); await R(['n:神社の鈴の音が、冬空に響いた。']); }, end: async function () { await everyday(); } };
  M[34] = { start: async function () { bg('class'); UI.hide(); await R(['n:2月。卒業まで、あとわずか。', 'koharu:normal:最後のテスト、がんばろうね。']); }, end: async function () { await Events.partnerEvent('valentine'); } };
  M[35] = {
    start: async function () { bg('clubroom'); UI.hide(); await R(['n:3月。卒業式の月。…部室の壁には、3年間の思い出が詰まっている。', 'm:…もう、この部室ともお別れか。']); },
    end: async function () { await Events.heartCheck(); }
  };

  /* ---------- 大会 ---------- */
  async function camp() {
    bg('gasshuku'); UI.hide(); S.outfit = {};
    await R(['n:8月。夏休み。山あいの合宿所で、軽音部の夏合宿が始まった。', 'koharu:smile:朝ごはんは、みんなでおにぎりだよ！', 'hinata:laugh:合宿といえば、夜のセッションだよね！', 'n:昼は個人練習とバンド練習、夜は全員でセッション。', 'm:……みんなで音を鳴らす、この時間が、一番好きだ。']);
    await Events.bandSay('banter'); await nar('合宿の締めくくりに、全員で花火を囲んだ。夏の夜空に、打ち上げ花火が咲いた。'); addSp(15, '合宿', true);
  }
  async function kcPrelim() {
    var y = yearOf(); var pass = [5, 4, 3][y];
    bg('hall'); UI.hide(); await R(['n:全国高等学校軽音楽コンテスト 地区予選当日。会場は、各校のバンドの熱気で満ちている。', 'koharu:normal:順番、来たよ。…行ってらっしゃい。']);
    var r = await contest({ title: '全国高等学校軽音楽コンテスト 地区予選', bg: 'hall', field: ['kaze', 'nanamachi', 'kamiya', 'tokiwa', 'sunset', 'phoenix', 'lunar'], size: 8, passRank: pass, passText: '全国大会へ' });
    S.res.kcq[y] = r.rank + '位' + (r.pass ? '（通過）' : '');
    if (r.pass) { await Events.bandSay('good'); await R(['koharu:laugh:やったあ！ 全国大会だよ！', 'm:…ああ。8月、最高のステージにしよう。']); S.flags['kcNat' + y] = 1; }
    else { await Events.bandSay('bad'); await R(['koharu:normal:…悔しいね。でも、まだ終わりじゃない。', 'm:…ああ。来年は、必ず。']); S.flags['kcNat' + y] = 0; }
    await Events.heartCheck();
  }
  async function kcNational() {
    var y = yearOf(); bg('hall'); UI.hide();
    if (S.flags['kcNat' + y]) {
      await R(['n:8月。全国高等学校軽音楽コンテスト 全国大会。…全国のバンドが、ここに集まっている。', 'm:ここが、全国の舞台か。']);
      var r = await contest({ title: '全国高等学校軽音楽コンテスト 全国大会', bg: 'hall', field: ['phoenix', 'grand', 'zenith', 'oni', 'lunar', 'sunset', 'nanamachi', 'kamiya', 'tokiwa', 'kaze', 'milky'].slice(0, 10), size: 12, passRank: 3, passText: '入賞', boost: y === 0 ? 12 : 4 + y * 2 });
      var label = r.rank === 1 ? '最優秀賞' : r.rank <= 3 ? '優秀賞' : r.rank <= 6 ? '入賞' : '出場';
      S.res.kc[y] = label + '（' + r.rank + '位）';
      if (r.rank === 1) { S.flags['kcWin' + y] = 1; await R(['anno:normal:最優秀賞…星ヶ丘高校、STAR HILLS！', 'koharu:surprise:やったあ！ 全国一位だよ！', 'm:……やった。やったぞ！']); SND.fanfare(); }
      else if (r.rank <= 3) await R(['n:壇上で、優秀賞の表彰を受けた。', 'm:…悔しいけど、確かな手応えだ。']);
      else await R(['n:結果は、' + r.rank + '位。全国の壁は、厚かった。', 'm:…来年こそ。']);
      await Events.bandSay(r.rank <= 3 ? 'good' : 'bad');
    } else {
      await R(['n:8月。全国大会の客席から、Phoenix Rageのステージを見た。', 'shizuku:normal:（ステージの上で、鋭い声が会場を貫く）', 'm:…すごい。これが、全国レベルの声。', 'koharu:normal:…悔しいね。', 'm:ああ。来年は、あのステージに立つ。']);
      S.res.kc[y] = '観戦';
    }
    await Events.heartCheck();
  }
  async function schoolFes() {
    bg('schoolfes'); UI.hide(); var y = yearOf();
    await R(['n:文化祭当日。体育館のステージには、幕が下りている。', 'koharu:smile:客席、満員だよ！', 'hinata:smile:先に、ミルキーウェイが行ってくるね。…見ててね！']);
    await Events.bandSay('start');
    var r = await playLive({ title: '文化祭ライブ', songs: [await chooseSong('🎵 文化祭ライブの曲', '全校生徒の前で演奏する曲を選んでください。')], bg: 'schoolfes' }); bg('schoolfes'); UI.hide();
    S.fans += Math.round(r.score / 8);
    if (r.score >= 74) { await R(['n:曲が終わると、体育館が割れんばかりの大歓声。アンコールの声が止まらない。', 'koharu:laugh:すごい…！ 本当に、すごいよ！']); addSp(30, '文化祭ライブ大成功', true); }
    else if (r.score >= 54) { await R(['n:演奏は盛り上がり、客席から大きな拍手が起きた。']); addSp(18, '文化祭ライブ', true); }
    else { await R(['n:粗さは残ったが、全力は伝わったようだ。']); addSp(8, '文化祭ライブ', true); }
    await Events.bandSay(r.score >= 64 ? 'good' : 'cheer'); await Events.heartCheck();
  }
  async function saInternal(y) { // y: 1=高2, 2=高3
    bg('clubroom'); UI.hide(); var milkyBoost = y === 1 ? 4 : 10;
    await R(['n:スニーカーエイジの校内選考。審査員は、篠原先生と卒業生の南条先輩。', 'hinata:normal:…お互い、全力で。']);
    var attempt = 0, win = false, res = null;
    while (attempt < (y === 2 ? 2 : 1)) {
      attempt++;
      var rv = rivalScore('milky', y, milkyBoost);
      var sid = await chooseSong('🎵 校内選考の曲', '代表バンドを決める一発勝負。演奏する曲を選んでください。');
      var r = await playLive({ title: '校内選考（スニーカーエイジ）', songs: [sid], bg: 'clubroom' }); bg('clubroom'); UI.hide();
      win = r.score >= rv; res = { mine: r.score, rival: rv };
      await UI.sheet('<h2>🎼 校内選考の結果</h2><div class="sub">STAR HILLS <b style="color:#ffc83d">' + r.score + '</b>　ミルキーウェイ <b>' + rv + '</b></div><div class="big">' + (win ? '代表に決定！' : '惜しくも敗退…') + '</div>', [{ id: 'ok', t: 'つづける', cls: 'gold c' }], true);
      if (win) break;
      if (y === 2 && attempt < 2) { await R(['shino:normal:…惜しかったな。最終学年だ。もう一度、チャンスをやる。再選考だ。', 'm:…！ ありがとうございます！']); }
    }
    if (y === 1) S.res.saIn = win ? '代表' : '敗退'; else S.res.saIn = win ? '代表' : '敗退';
    S.flags['saRep' + y] = win ? 1 : 0; if (y === 2) S.flags.saRep = win ? 1 : 0; else S.flags.saRepY2 = win ? 1 : 0;
    if (win) { await R(['hinata:smile:…おめでとう。ミルキーウェイの分まで、頂点、取ってきてね。', 'masato:smile:いい演奏だった。…頼んだぞ。', 'm:はい。必ず。']); await Events.bandSay('good'); }
    else { await R(['hinata:shy:…ごめんね。今回は、私たちが代表になっちゃった。', 'm:…いや。おめでとう。応援する。', 'n:悔しさが、胸に残った。…でも、だからこそ、前を向ける。']); await Events.bandSay('bad'); }
    await Events.heartCheck();
  }
  async function saVideo() {
    bg('clubroom'); UI.hide(); await R(['n:スニーカーエイジ 動画予選。部室で一発撮りの演奏動画を提出する。', 'koharu:normal:…カメラ、回すよ。いつでもいいよ。']);
    var sid = await chooseSong('🎵 動画予選の曲', '予選用に撮影する曲を選んでください。');
    var r = await playLive({ title: 'スニーカーエイジ 動画予選', songs: [sid], bg: 'clubroom' }); bg('clubroom'); UI.hide();
    var vidNeed = 56 + yearOf() * 3, pass = r.score >= vidNeed; S.flags.saVid = pass ? 1 : 0;
    await R(['n:数日後。結果発表の日。', pass ? 'koharu:laugh:通過！ 地区グランプリ大会に進出だよ！' : 'koharu:sad:…落ちちゃった…。']);
    if (!pass) { await R(['m:…悔しい。でも、まだ終わりじゃない。', 'shino:normal:再提出の期限は、あと3日だ。…もう一度、撮り直せ。']); var r2 = await playLive({ title: '動画予選（再提出）', songs: [sid], bg: 'clubroom' }); bg('clubroom'); UI.hide(); S.flags.saVid = r2.score >= vidNeed - 5 ? 1 : 0; await R([S.flags.saVid ? 'koharu:laugh:今度は通過だよ！ ギリギリセーフ！' : 'koharu:sad:…また、だめだったみたい…。']); }
    S.res.sagp = S.flags.saVid ? '地区へ' : '動画予選敗退';
  }
  async function saRegional(y) {
    var rep = y === 1 ? S.flags.saRepY2 : S.flags.saRep;
    if (y === 1 && !rep) { bg('hall'); UI.hide(); await R(['n:スニーカーエイジ 地区グランプリ大会。ミルキーウェイが、星ヶ丘高校代表として出場する日だ。', 'hinata:normal:行ってくるね。…見ててね。', 'n:ひなたたちのステージは、会場を明るく照らした。', 'm:…いいな。あの景色。…来年こそ。']); var pa = Math.random() < 0.5; S.flags.saMilkyNat = pa ? 1 : 0; await nar(pa ? 'ミルキーウェイは、準グランプリ。全国大会への切符を手にした。' : 'ミルキーウェイは、惜しくも全国には届かなかった。'); await Events.heartCheck(); return; }
    if (y === 2 && !(rep && S.flags.saVid)) { await everyday(); return; }
    bg('hall'); UI.hide(); await R(['n:スニーカーエイジ 地区グランプリ大会。全国大会への切符は、たった2枠。', 'koharu:normal:…ここを超えれば、頂点が見える。']);
    var sid = await chooseSong('🎵 地区大会の曲', '運命の地区大会。演奏する曲を選んでください。');
    var r = await contest({ title: 'スニーカーエイジ 地区グランプリ大会', bg: 'hall', songs: [sid], field: y === 1 ? ['phoenix', 'lunar', 'sunset', 'kamiya', 'nanamachi'] : ['phoenix', 'lunar', 'sunset', 'kamiya', 'nanamachi', 'oni'], size: 10, passRank: 2, passText: '全国大会へ', boost: y === 1 ? 5 : 8 });
    S.res.sagp = r.rank + '位' + (r.pass ? '（全国へ）' : '');
    S.flags['saNat' + y] = r.pass ? 1 : 0;
    if (r.pass) { await Events.bandSay('good'); await R(['koharu:laugh:全国大会…！ 私たち、全国に行けるよ！', 'm:…ああ。ここからが、本番だ。']); }
    else { await Events.bandSay('bad'); await R(['koharu:sad:…あと、少しだったのに…。', 'm:…ああ。']); }
    await Events.heartCheck();
  }
  async function saNational(y) {
    bg('final'); UI.hide(); var qualified = S.flags['saNat' + y];
    if (y === 1 && !qualified) {
      await R(['n:12月下旬。スニーカーエイジ全国大会。客席から、全国の頂点を見届けた。']);
      if (S.flags.saMilkyNat) { await R(['n:ひなたたちミルキーウェイも、ステージに立っていた。', 'hinata:smile:（ステージの上で、笑顔で鍵盤を弾いている）', 'm:…がんばれ、ひなた。']); }
      S.res.sa = '観戦'; await R(['m:来年こそ。…俺たちが、あのステージに立つ。']); return;
    }
    if (y === 2 && !qualified) {
      await R(['n:12月下旬。スニーカーエイジ全国大会。…俺たちは、客席から、頂点の景色を見つめた。', 'm:…ここに、立ちたかった。', 'koharu:sad:…まだ、終わりじゃないよ。', 'm:…ああ。']);
      S.res.sa = '観戦（届かず）'; S.flags.saChampion = 0; return;
    }
    await R(['n:12月下旬。we are SNEAKER AGES 全国大会。20校のバンドが、最高峰の舞台に集う。', 'm:…ついに、来た。']);
    await R(['n:リハーサルのステージ袖。バンドの三人で、円陣を組んだ。', 'm:…ここまで来られたのは、みんなのおかげだ。', S.bass + ':' + (S.bass === 'nagi' ? 'normal:…ここまで来たら、悔いなく鳴らし切ろう。' : S.bass === 'ren' ? 'normal:…最後まで、支える。' : 'laugh:思いっきり楽しもうぜ！'), S.drum + ':' + (S.drum === 'mahiru' ? 'laugh:全力でドラム、叩き切る！' : S.drum === 'go' ? 'laugh:ガハハ！ 最高の音を出すぞ！' : 'smile:僕のリズムで、会場を揺らすよ。')]);
    var g = favGirl(); if (g) { var cur = S.outfit[g]; await nar('客席では、' + CH[g].name + 'が、手作りのうちわを掲げて待っている。'); }
    var songs = y === 2 ? ['last', 'mirai'] : ['last'];
    var r = await contest({ title: 'we are SNEAKER AGES 全国大会', bg: 'final', songs: songs, field: ['grand', 'zenith', 'oni', 'phoenix', 'lunar', 'sunset', 'nanamachi', 'kamiya', 'milky'], size: 20, passRank: 3, passText: '入賞', boost: y === 2 ? 3 : 15, beatKey: (y === 2 && !isPayer()) ? 'zenith' : null }); // 高3の決勝：無課金は準優勝まで（課金・円でギター購入済みなら優勝できる） // 高3は100円課金（SP+1500）＋腕前85%なら必ず勝てる強さ、高2は課金や高い腕前でやっと届く強さ
    var label = r.rank === 1 ? 'グランプリ' : r.rank === 2 ? '準グランプリ' : r.rank <= 5 ? '入賞' : '出場';
    S.res.sa = label + '（' + r.rank + '位）'; S.flags.saChampion = r.rank === 1 ? 1 : 0;
    if (y === 1) { S.res.saY2 = S.res.sa; S.flags.saChampY2 = r.rank === 1 ? 1 : 0; S.flags.saChampion = 0; }
    if (r.rank === 1) { await R(['anno:normal:第' + (y === 1 ? 5 : 6) + '回 we are SNEAKER AGES 全国大会、グランプリは…', 'anno:normal:県立星ヶ丘高校、STAR HILLS！', 'n:歓声が、ホールを揺らした。', 'koharu:surprise:やった…！ やったよ、%ME%くん！', 'm:……俺たち、頂点に、立ったんだ。']); SND.fanfare(); UI.cg('win'); await wait(window.__auto ? 0 : 1200); UI.cgOff(); }
    else if (r.rank <= 3) await R(['n:結果は、' + label + '。悔しさと、やり切った満足感が、胸の中で混ざり合った。', 'm:…あと一歩、届かなかった。', 'koharu:normal:…でも、最高のステージだったよ。']);
    else await R(['n:結果は、' + r.rank + '位。…全国の壁は、厚かった。', 'm:…それでも、ここに立てたことは、一生の誇りだ。']);
    await Events.bandSay(r.rank <= 3 ? 'good' : 'bad');
    if (y === 2) { await Events.heartCheck(); }
  }

  /* ---------- 次の目標（行動メニューに表示） ---------- */
  function nextTournament(m) {
    var y = Math.floor(m / 12), mon = ((m % 12) + 3) % 12 + 1;
    var T = [['6', '全国高校軽音楽コンテスト 地区予選', '7月'], ['7', '全国高校軽音楽コンテスト 全国大会', '8月']];
    var list = [];
    for (var yy = 0; yy < 3; yy++) {
      list.push({ m: yy * 12 + 3, name: '全国高校軽音楽コンテスト 地区予選', when: '7月末' }); list.push({ m: yy * 12 + 4, name: '全国高校軽音楽コンテスト 全国大会', when: '8月末' }); list.push({ m: yy * 12 + 6, name: '文化祭ライブ', when: '10月末' });
    }
    list.push({ m: 17, name: 'スニーカーエイジ 校内選考', when: '9月末' }); list.push({ m: 19, name: 'スニーカーエイジ 地区大会', when: '11月末' }); list.push({ m: 20, name: 'スニーカーエイジ 全国大会', when: '12月末' });
    list.push({ m: 29, name: 'スニーカーエイジ 校内選考', when: '9月末' }); list.push({ m: 30, name: 'スニーカーエイジ 動画予選', when: '10月末' }); list.push({ m: 31, name: 'スニーカーエイジ 地区大会', when: '11月末' }); list.push({ m: 32, name: 'we are SNEAKER AGES 全国大会（最終目標）', when: '12月末' });
    var F = (S && S.flags) || {}; list = list.filter(function (x) { var yy = Math.floor(x.m / 12); if (x.m === yy * 12 + 4 && F['kcNat' + yy] === 0) return false; if ((x.m === 19 || x.m === 20) && F.saRepY2 === 0) return false; if (x.m === 20 && F.saNat1 === 0) return false; if (x.m >= 30 && F.saRep === 0) return false; if (x.m >= 31 && F.saVid === 0) return false; if (x.m === 32 && F.saNat2 === 0) return false; return true; }); list = list.filter(function (x) { return x.m >= m; }).sort(function (a, b) { return a.m - b.m; }); return list[0] || null;
  }
  /* ---------- 卒業式・告白・エンディング ---------- */
  /* 告白が成功したあとのキスのシーン（ほっぺにそっと。かわいらしく健全な表現） */
  var KISS_L = {
    hinata: ['hinata:shy:…ね、目、つぶって？', 'hinata:shy:……えへへ。しちゃった。…心臓、うるさいね。', 'hinata:smile:大好きだよ、%ME%くん。これからも、ずっと一緒に鳴らそうね。'],
    nagi: ['nagi:shy:…動かないで。…一回しか、言わない。', 'nagi:shy:……。…今のは、忘れなくていい。', 'nagi:smile:…ずっと隣で、あなたの音を聴いてる。…約束。'],
    mahiru: ['mahiru:shy:…な、なあ。目、閉じろよ。…いくぞ。', 'mahiru:shy:……っ！ う、うわ、顔あっつ！ 心臓、ドラムより速い！', 'mahiru:laugh:へへっ！ 最高の彼氏だ！ これからも全力で叩くからな！'],
    koharu: ['koharu:shy:…ずっと、こうしたかったの。…目、閉じて？', 'koharu:shy:……ふふ。幼なじみのままじゃ、できなかったことだね。', 'koharu:smile:これからは、一番近くで、%ME%くんの特別でいさせてね。'],
    shizuku: ['shizuku:shy:…ちょ、ちょっと！ 見ないでよ…目、閉じて！', 'shizuku:shy:……っ！ ば、ばか！ 突然すぎるのよ…！', 'shizuku:smile:…ライバルは、おしまい。…これからは、あんたの隣で、歌わせて。'],
    kotori: ['kotori:shy:せ、先輩…！ 目、つぶってください…っ！', 'kotori:shy:……！ ふわあ…。ど、どうしましょう、顔から火が出そうです…！', 'kotori:smile:先輩、大好きです！ これからも、ずっとずっと、先輩の隣でギターを弾きます！']
  };
  async function kissScene(g) {
    var L = KISS_L[g]; if (!L) return;
    await R(['n:桜の花びらが舞うなか、' + CH[g].name + 'との距離が、ゆっくりと近づいていく。', L[0]]);
    UI.cg('kiss_' + g); var cgEl = $('#cg'); if (cgEl) cgEl.classList.add('kiss');
    SND.heart(); await UI.kiss(g); await R([L[1], 'n:そっと頬に触れた唇は、桜の花びらみたいにやわらかかった。', L[2]]);
    UI.kissOff(); UI.cgOff();
  }
  var CF = { // 告白・エンディングのせりふ（ヒロインごとの口調）
    hinata: { place: 'n:校舎裏の桜の木の下に、ひなたを呼び出した。', call: 'hinata:shy:…どうしたの？ こんなところに呼び出して。', yes: 'hinata:smile:…私も。ずっと、ずっと、好きだったよ。', no: 'hinata:sad:…ごめんね。…気持ちは、すごくうれしい。でも、…まだ、答えられないの。', epi: 'hinata:smile:%ME%くん。…今日も、最高の歌、聴かせてね。' },
    nagi: { place: 'n:校舎裏の桜の木の下に、凪を呼び出した。', call: 'nagi:normal:…話って、なに。', yes: 'nagi:shy:…私も。…ずっと、あなたの音が、好きだった。…あなたのことも。', no: 'nagi:sad:…ごめんなさい。…まだ、自分の気持ちが、わからない。', epi: 'nagi:smile:…今日も、隣で鳴らす。…あなたの歌、聴かせて。' },
    mahiru: { place: 'n:校舎裏の桜の木の下に、まひるを呼び出した。', call: 'mahiru:normal:お、%ME%。どうしたんだよ、こんなとこに呼び出して。', yes: 'mahiru:shy:…あたしも。…ずっと、%ME%のことが好きだった！', no: 'mahiru:sad:…ごめん。…うれしいけど、まだ、答えが出せねえんだ。', epi: 'mahiru:smile:%ME%！ 今日も最高の歌、ぶちかまそうぜ！' },
    koharu: { place: 'n:校舎裏の桜の木の下に、こはるを呼び出した。', call: 'koharu:shy:…%ME%くん？ どうしたの、こんなところに呼び出して。', yes: 'koharu:smile:…私も。小さいころから、ずっと、ずっと、好きだった。', no: 'koharu:sad:…ごめんね。…うれしいよ。でも、…まだ、幼なじみのままでいさせて。', epi: 'koharu:smile:%ME%くん。…今日も、最高の歌、聴かせてね。' },
    shizuku: { place: 'n:卒業式のあと、校門の外の桜並木に、雫を呼び出した。', call: 'shizuku:normal:…なによ。わざわざ呼び出して。…卒業おめでとう、くらいは言ってあげるけど。', yes: 'shizuku:shy:…ば、ばか。…私も、よ。…ずっと、あんたのことばっかり、考えてた。', no: 'shizuku:sad:…ごめん。…あんたとは、まだ、ライバルでいたいの。', epi: 'shizuku:smile:…今日も、私より目立ったら、許さないから。…最高の歌、聴かせなさいよね。' },
    kotori: { place: 'n:校舎裏の桜の木の下に、ことりを呼び出した。', call: 'kotori:shy:せ、先輩？ どうしたんですか、こんなところに…。', yes: 'kotori:smile:…私も。…初めて会った日から、ずっと、ずっと、先輩が好きでした！', no: 'kotori:sad:…ごめんなさい、先輩。…うれしいです。でも、まだ、答えられません…。', epi: 'kotori:smile:先輩！ 今日も、最高の歌、聴かせてくださいね！' }
  };
  var CONFESS_SURE = 70, CONFESS_MIN = 42; // 告白：好感度70以上なら必ず成功。42〜69は確率（40%〜）で成功
  async function ending() {
    bg('sakura'); UI.hide(); S.outfit = {};
    await R(['n:3月。卒業式の日。満開の桜の下、卒業証書を手に、校舎を見上げた。', 'm:3年間、ここで、音を鳴らし続けた。', 'n:…そして、最後に、どうしても伝えたい想いがある。']);
    var cand = metGirls().filter(function (g) { return (S.aff[g] || 0) >= 20; });
    var heard = null;
    if (!cand.length) { await R(['n:…けれど、誰にも想いを伝えられないまま、卒業の日を迎えてしまった。', 'm:…それでも、この3年間は、最高だった。']); }
    else {
      var opts = cand.map(function (g) { return { t: CH[g].full + 'に想いを伝える', s: LV_NAME[affLv(g)], v: g }; }); opts.push({ t: '想いは、胸にしまう', s: '友達のまま卒業する', v: 'none' });
      var g = await choose(opts);
      if (g !== 'none') {
        S.outfit[g] = 'uniform'; var a = S.aff[g] || 0, ok = a >= CONFESS_SURE || (a >= CONFESS_MIN && Math.random() < 0.4 + (a - CONFESS_MIN) * 0.0215);
        await R([CF[g].place, CF[g].call, 'm:…ずっと、言いたかったことがあるんだ。', 'm:' + CH[g].name + '。…俺は、' + CH[g].name + 'のことが、好きだ。']);
        if (ok) { S.gf = g; heard = g; UI.cg('confess_' + g); await R([g + ':shy:…', CF[g].yes, 'n:桜の花びらが、ふたりの周りに舞い落ちた。']); await wait(window.__auto ? 0 : 600); UI.cgOff(); SND.heart(); await kissScene(g); }
        else { S.confessFail[g] = 1; await R([CF[g].no, 'm:…そうか。伝えられただけで、よかった。', 'n:桜の花びらが、静かに、ふたりの足元に降り積もった。']); }
        delete S.outfit[g];
      } else await R(['m:…伝えなくても、いい。…この3年間は、ずっと、宝物だ。']);
    }
    // エンディング
    var champ = !!S.flags.saChampion, wonG = !!S.gf;
    await wait(window.__auto ? 0 : 400);
    if (wonG) {
      UI.cg('end_' + S.gf); var g2 = S.gf, nm = CH[g2].name;
      await R(['n:卒業から数年後。大きなホールのステージの袖で、' + nm + 'が、そっと言った。', CF[g2].epi, 'm:ああ。…ずっと、そばで聴いていてくれ。']);
      if (champ) await R(['n:高3の冬、スニーカーエイジの頂点に立った日のことを、ふたりは今でも、鮮明に覚えている。']);
      else if (S.flags.saChampY2) await R(['n:高2の冬、スニーカーエイジの頂点に立った日のことを、ふたりは今でも、鮮明に覚えている。']);
      else await R(['n:頂点には届かなかったけれど、ふたりで積み上げた毎日が、何よりの宝物になった。']);
      UI.cgOff();
    } else {
      await R(['n:卒業から数年後。街のライブハウスのステージで、' + S.first + 'は、今日もギターを鳴らしている。']);
      if (champ) await R(['n:高3の冬、スニーカーエイジの頂点に立った。…あの日の景色を、忘れたことはない。']);
      else if (S.flags.saChampY2) await R(['n:高2の冬、スニーカーエイジの頂点に立った。…あの日の景色を、忘れたことはない。']);
      else await R(['n:頂点には届かなかったけれど、あの3年間の音は、いまも胸の奥で鳴り続けている。']);
    }
    bg('black'); UI.hide(); var t = '<h2>🎸 THE END</h2><div class="sub">' + esc(S.fam + ' ' + S.first) + 'の3年間の物語は、ここで一区切り。<br>スニーカーエイジ：<b>' + (S.res.sa || '―') + '</b>' + (S.gf ? '<br>恋人：<b>' + CH[S.gf].full + '</b>' : '') + '<br>バンド：' + esc(bandName()) + '（' + CH[S.bass].name + '・' + CH[S.drum].name + '）</div>';
    await UI.sheet(t + '<div class="sub">タイトルに戻ってもう一度遊ぶと、別のヒロインやバンドメンバーを選べます。購入したギターは、そのまま使えます。</div>', [{ id: 'ok', t: 'タイトルへ', cls: 'gold c' }], true);
  }
  return {
    start: async function (m) { UI.hide(); if (M[m] && M[m].start) await M[m].start(); },
    end: async function (m) { UI.hide(); if (M[m] && M[m].end) await M[m].end(); },
    ending: ending, nextTournament: nextTournament, practiceScene: practiceScene, gigOpponents: gigOpponents, beforeGig: beforeGig, gigResult: gigResult, afterGig: afterGig, everyday: everyday, M: M
  };
})();
