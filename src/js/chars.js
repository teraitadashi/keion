/* ===== 登場人物 =====
   主人公：ギター＆ボーカル（名前は入力）。ヒロイン6人（全員女子）。
   ベースとドラムは同じ軽音部から選ぶ（ベース候補：凪・蓮・大輝／ドラム候補：まひる・剛・陽斗）。
   見た目は Spark の画像指示（store/spark_prompts_*.txt）と同じ設定。画像が届くまでは簡易イラストで表示する */
var SCHOOL = { name: '県立星ヶ丘高校', short: '星ヶ丘', club: '軽音部', color: '#1f6a4a' };
var GIRLS = ['hinata', 'nagi', 'mahiru', 'koharu', 'shizuku', 'kotori'];
var CH = {
  // ---- ヒロイン ----
  hinata: { name: 'ひなた', full: '朝比奈 ひなた', role: '同級生・軽音部のキーボード', color: '#ff8fa8', hair: '#c9788a', hairStyle: 'half', eye: '#b8743a', acc: '#e0303a', skin: '#fbe0d0',
    like: 'いちごオレ・猫・鍵盤', bday: '5月5日', intro: '明るくて人懐っこい同級生。別バンド「ミルキーウェイ」のキーボード。', gift: { love: ['ichigo', 'cat', 'sweets'], like: ['flower', 'cd'], dislike: ['coffee'] } },
  nagi: { name: '凪', full: '霧島 凪', role: '同級生・軽音部のベース', color: '#8aa0d8', hair: '#14141c', hairStyle: 'long', eye: '#8a98a8', acc: '#8a98a8', skin: '#f4e2d6',
    like: 'ブラックコーヒー・洋楽・深夜ラジオ', bday: '12月2日', intro: 'クールで口数が少ない、腕利きのベーシスト。音への妥協がない。', gift: { love: ['coffee', 'cd', 'pick'], like: ['book', 'flower'], dislike: ['sweets'] } },
  mahiru: { name: 'まひる', full: '桜庭 まひる', role: '同級生・軽音部のドラム', color: '#ffb02e', hair: '#c9922e', hairStyle: 'short', eye: '#c8742a', acc: '#2e86ff', skin: '#f8dcc4',
    like: 'ラーメン・筋トレ・太鼓の達人', bday: '8月8日', intro: '元気いっぱいのパワフルドラマー。体力と声量は部内トップ。', gift: { love: ['ramen', 'towel', 'sweets'], like: ['cd', 'pick'], dislike: ['book'] } },
  koharu: { name: 'こはる', full: '一ノ瀬 こはる', role: '幼なじみ・軽音部マネージャー', color: '#ffc8a0', hair: '#c8a07a', hairStyle: 'wave', eye: '#8a5a3a', acc: '#ffffff', skin: '#fbe4d2',
    like: '手作りクッキー・星空・日記', bday: '3月3日', intro: '隣の家に住む世話焼きの幼なじみ。軽音部のマネージャーとして主人公を支える。', gift: { love: ['cookie', 'flower', 'cat'], like: ['sweets', 'book'], dislike: ['ramen'] } },
  shizuku: { name: '雫', full: '氷室 雫', role: '鳳凰学園・Phoenix Rageのボーカル', color: '#7a9cff', hair: '#1a2a5a', hairStyle: 'ponyhigh', eye: '#3a64c8', acc: '#e0303a', skin: '#f6e0d4', rival: true,
    like: 'ライブ・洋楽ロック・（こっそり）甘いもの', bday: '11月11日', intro: '全国レベルのボーカリスト。強気で負けず嫌い。主人公を一方的にライバル視している。', gift: { love: ['sweets', 'cd', 'pick'], like: ['coffee', 'flower'], dislike: ['towel'] } },
  kotori: { name: 'ことり', full: '夢野 ことり', role: '1学年下・軽音部のギター', color: '#ffd45a', hair: '#9a6a44', hairStyle: 'twin', eye: '#a8742a', acc: '#ff7aa8', skin: '#fbe2d0',
    like: 'パンケーキ・ゆるキャラ・ギター', bday: '9月9日', intro: 'Y2の春に入部する後輩。ギター初心者で、主人公の大ファン。', gift: { love: ['pancake', 'cat', 'pick'], like: ['sweets', 'cd'], dislike: ['coffee'] } },
  // ---- 軽音部の仲間・先生 ----
  ren: { name: '蓮', full: '黒瀬 蓮', role: '同級生・ベース志望', color: '#8fb0ff', male: true, hair: '#15151c', hairStyle: 'center', skin: '#f3d6bc' },
  daiki: { name: '大輝', full: '白井 大輝', role: '同級生・ベース志望', color: '#ffd07a', male: true, hair: '#b8803a', hairStyle: 'fluffy', skin: '#f2d2b2' },
  go: { name: '剛', full: '鬼塚 剛', role: '同級生・ドラム志望', color: '#a8e0a0', male: true, hair: '#1c1c1c', hairStyle: 'buzz', skin: '#e7bf98' },
  haruto: { name: '陽斗', full: '水谷 陽斗', role: '同級生・ドラム志望', color: '#cfd8ff', male: true, hair: '#222', hairStyle: 'spiky', skin: '#f5dcc6' },
  masato: { name: '南条部長', full: '南条 雅人', role: '3年（Y1）・軽音部部長', color: '#ffe08a', male: true, hair: '#8a5a32', hairStyle: 'side', skin: '#f0cfae', glasses: true },
  shino: { name: '篠原先生', full: '篠原 洋', role: '軽音部顧問・元プロドラマー', color: '#ffb46a', male: true, hair: '#4a3a30', hairStyle: 'crop', skin: '#e2b894', old: true },
  leo: { name: '鳳', full: '鳳 レオ', role: '鳳凰学園・Phoenix Rageのギター', color: '#ff6a5a', male: true, hair: '#a8302a', hairStyle: 'spiky', skin: '#eec8a4' },
  // ---- その他 ----
  mob: { name: 'クラスメイト', color: '#ccc' },
  mom: { name: '母', color: '#ccc' },
  anno: { name: 'アナウンス', color: '#ccc' },
  fan: { name: '観客', color: '#ccc' }
};
var BASS_CAND = ['nagi', 'ren', 'daiki'], DRUM_CAND = ['mahiru', 'go', 'haruto'];
var LV_NAME = ['顔見知り', '友達', '仲良し', '気になる人', '特別な人'];
function affLv(g) { var a = (S && S.aff[g]) || 0; return a >= 92 ? 4 : a >= 70 ? 3 : a >= 45 ? 2 : a >= 20 ? 1 : 0; }
function inBand(id) { return !!S && (S.bass === id || S.drum === id); }

/* ===== 軽音部の活動と対バン相手 ===== */
var RIVALS = { // 対戦バンド（全部架空）
  phoenix: { name: 'Phoenix Rage', school: '鳳凰学園', ace: 'shizuku', power: 1.0, color: '#e0303a' },
  starlight: { name: 'Starlight Crew', school: '星ヶ丘高校（先輩）', ace: 'masato', power: 0.6, color: '#ffd45a' },
  lunar: { name: 'ルナティック・ロワイヤル', school: '帝都大附属高校', power: 0.9, color: '#8a6aff' },
  kaze: { name: '風見坂ブルース', school: '風見坂高校', power: 0.5, color: '#4aa8ff' },
  nanamachi: { name: '七町シンフォニア', school: '七町学院', power: 0.7, color: '#4acf9a' },
  sunset: { name: 'サンセット・ドライブ', school: '湘南海風高校', power: 0.8, color: '#ff9a4a' },
  kamiya: { name: '神谷町アンセム', school: '神谷町高校', power: 0.65, color: '#c8c8ff' },
  tokiwa: { name: 'ときわ坂46', school: '常盤坂女子高', power: 0.55, color: '#ff8ab0' },
  grand: { name: 'グランドクロス', school: '大阪桜陵高校', power: 1.1, color: '#ffffff' },
  zenith: { name: 'ZENITH', school: '札幌星北高校', power: 1.15, color: '#8affff' },
  oni: { name: '鬼灯（ほおずき）', school: '京都洛南高校', power: 1.05, color: '#ff5a3a' }
};
/* 登場人物が着られる服（場面ごとに辻褄が合うよう、ここに集約） */
var BG_OUTFIT = { // 背景→着る服（月による例外は outfitFor）
  gate: 'uniform', class: 'uniform', roof: 'uniform', library: 'uniform', music: 'uniform', clubroom: 'uniform', sakura: 'uniform', corridor: 'uniform', schoolfes: 'stage',
  street: 'casual', cafe: 'casual', amusement: 'casual', aquarium: 'casual', riverside: 'casual', kyoto: 'casual', home: 'casual', station: 'casual', shop: 'casual', studio: 'casual',
  beach: 'swim', pool: 'swim', festival: 'yukata', shrine: 'winter', livehouse: 'stage', backstage: 'stage', hall: 'stage', final: 'stage', camp: 'casual', nightstreet: 'casual'
};
function outfitFor(bgName, mon, forceOutfit) {
  if (forceOutfit) return forceOutfit;
  var o = BG_OUTFIT[bgName] || 'uniform';
  var cold = (mon === 12 || mon === 1 || mon === 2 || mon === 3);
  if (o === 'casual' && cold) return 'winter';
  if (o === 'winter' && !cold) return 'casual';
  if (o === 'swim' && !(mon === 7 || mon === 8)) return 'casual';
  if (o === 'yukata' && !(mon === 7 || mon === 8)) return 'casual';
  return o;
}
