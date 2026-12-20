/* ===== ゲーム本体：状態・カレンダー・スキルポイント・行動・ライブ・広告・メニュー ===== */
var SAVE_KEY = 'kst_save_v1';
var S = null;
var VERSION = '1.4.0';

/* ---- バランス（数値はここに集約。tools/bot.js のシミュレーションで調整） ---- */
var BAL = {
  startSp: 100,
  practice: [17, 20, 22], practiceRand: 6,
  gigWin: [40, 60, 90], gigLose: 15, // ライブハウスの対バン：相手（格下・互角・格上）に勝ったときのSP
  officialWin: 28,
  baseRating: [1.6, 3.0, 4.6], monthGrow: 0.07, spPerRating: 500, spRatingCap: 3, // SP500で、バンド力の基準(レーティング)が+1（上限+3＝1500SP）
  gigScore: [38, 50, 60], // 対バン相手の得点の目安（学年ごとに +12）
  accW: 50, powW: 50, powFull: 163, // 得点 ＝ 演奏の正確さ(0〜1)×50 ＋ バンド力による加点(最大50)。高3の冬に1500SPで満点（バンド力163）
  talkGain: 2,
  giftGain: { 0: { love: 3, like: 2, normal: 1, dislike: 0 }, 1: { love: 5, like: 4, normal: 2, dislike: 0 }, 2: { love: 8, like: 6, normal: 4, dislike: 1 } } // プレゼントの値段の段階ごと
};
var SLOT_NAME = ['上旬', '中旬', '下旬'];
function monthInfo(m) {
  var y = Math.floor(m / 12), mon = ((m % 12) + 3) % 12 + 1;
  var season = (mon >= 4 && mon <= 5) ? 'spring' : (mon >= 6 && mon <= 8) ? 'summer' : (mon >= 9 && mon <= 11) ? 'autumn' : 'winter';
  return { y: y, mon: mon, season: season, label: '高' + (y + 1) + '・' + mon + '月' };
}
function yearOf() { return monthInfo(S.m).y; }
function monOf() { return monthInfo(S.m).mon; }
/* ---- バンド力：学年の地力＋スキルポイント（SP）。SPを使う（プレゼント・デート）と弱くなる。リズムゲームの判定が少し広がり、得点に上乗せされる ---- */
function homeRating(sp) {
  if (sp == null) sp = S.sp; sp = Math.max(sp, S.paidSp || 0); // 円で補充したSPのぶんのバンド力は、デートやプレゼントで使っても下がらない
  var d = monthInfo(S.m), inYear = S.m % 12;
  return +(BAL.baseRating[d.y] + inYear * BAL.monthGrow + Math.min(BAL.spRatingCap, Math.max(0, sp) / BAL.spPerRating)).toFixed(2);
}
function bandPower(sp) { return Math.round(homeRating(sp) * 20); }
function liveAssist() { return clamp((bandPower() - 30) / 120, 0, 1); }
/* ライブの得点（0〜100）。正確さだけでなく、バンド力（学年の地力＋SP）が加わる。途中でやめたときは加点なし */
function powerPart() { return BAL.powW * clamp((bandPower() - 24) / (BAL.powFull - 24), 0, 1); }
/* 買ったギター（円・SPどちらでも）を使うと、ライブの得点に少し上乗せ（GUITARS[k].bonus） */
function gtrBonus() { try { var k = CFG.guitar; return (k && k !== 'strat' && GUITARS[k] && Store.hasGuitar(k)) ? (GUITARS[k].bonus || 0) : 0; } catch (e) { return 0; } }
/* 課金したことがあるか（広告削除・SP補充・円でのギター購入のどれか） */
function isPayer() { try { return Store.hasFull() || Store.guitarCount() > 0 || !!(S && (S.paidSp > 0 || S.buys > 0)); } catch (e) { return false; } }
function liveScore(acc, aborted) { return Math.min(100, Math.round(acc * BAL.accW + (aborted ? 0 : powerPart() + gtrBonus()))); }

function addSp(n, why, quiet) {
  n = Math.round(n); if (!n) return;
  S.sp = Math.max(0, S.sp + n); if (n > 0) S.spEarned += n; else S.spSpent -= n;
  UI.status(); if (!quiet) { UI.toast((n > 0 ? 'SP +' + n : 'SP ' + n) + (why ? '　' + why : '') + '\nバンド力 ' + bandPower(), n > 0 ? 'gold' : ''); if (n > 0) { SND.sp(); Platform.haptic('light'); } }
}
/* 好感度：1ヶ月に上がる量には上限がある（話す 1.5／デート・プレゼント 2.0／高価なデート・プレゼントでさらに 2.3）。
   好感度が高いほど上がりにくい（45以上×0.8、70以上×0.6）。kind：'talk'（既定）／'spend'（デート・プレゼント・季節イベント）／'lux'（高価なもの：spend＋lux の枠を使う）／'event'（恋愛イベント。枠なし） */
var AFF_CAP = { t: 1.5, s: 2.0, l: 2.3 };
function addAff(g, n, quiet, kind) {
  if (!n) return; var before = affLv(g);
  if (n > 0) {
    var cur = S.aff[g] || 0, mult = cur >= 70 ? 0.6 : cur >= 45 ? 0.8 : 1, g2 = n * mult;
    var pools = kind === 'lux' ? ['s', 'l'] : (kind === 'spend' || kind === true) ? ['s'] : kind === 'event' ? [] : ['t'];
    if (pools.length) {
      S.mAff = S.mAff || {}; var take = 0, want = g2;
      pools.forEach(function (pl) { var key = g + '_' + pl, used = S.mAff[key] || 0, room = Math.max(0, AFF_CAP[pl] * mult - used), t = Math.min(room, want - take); if (t > 0) { S.mAff[key] = used + t; take += t; } });
      if (take <= 0.01) { if (!quiet) UI.toast(CH[g].name + 'との距離は、今月はこれ以上縮まらなさそう…（来月また）'); return; }
      g2 = take;
    }
    n = Math.floor(g2) + (Math.random() < g2 - Math.floor(g2) ? 1 : 0); // 小数の分は確率で+1
    if (n <= 0) { if (!quiet) UI.toast(CH[g].name + 'との距離が、ほんの少し縮まった気がする'); return; }
  }
  S.aff[g] = clamp((S.aff[g] || 0) + n, 0, 100);
  var after = affLv(g);
  if (!quiet) { UI.toast(CH[g].name + ' 好感度 ' + (n > 0 ? '+' : '') + n + (after > before ? '\n♥ 「' + LV_NAME[after] + '」になった！' : '')); if (n > 0) { SND.heart(); Platform.haptic('light'); } }
}

/* ---- 状態・セーブ ---- */
function newState(fam, first) {
  return { v: 1, fam: fam, first: first, m: 0, slot: 0, evDone: false, endDone: false, sp: BAL.startSp, aff: {}, met: {}, flags: {}, outfit: {}, bass: null, drum: null,
    res: { kcq: [null, null, null], kc: [null, null, null], saIn: null, sagp: null, sa: null }, gf: null, seen: {}, mTalk: {}, mDate: {}, mAff: {}, gigMonth: -1, adMonth: -1, study: 0, gifts: {}, dates: {}, evStage: {}, confessFail: {}, gtrSp: {},
    spEarned: 0, spSpent: 0, gigs: 0, gigW: 0, buys: 0, practiceN: 0, best: {}, hist: [], fans: 0 };
}
function save(silent) { if (!S) return; var ok = Platform.set(SAVE_KEY, JSON.stringify(S)); if (!silent && !ok) UI.toast('セーブできませんでした'); }
function loadSave() { try { var j = Platform.get(SAVE_KEY); if (!j) return null; var s = JSON.parse(j); return s && s.v === 1 ? s : null; } catch (e) { return null; } }
function showCg(name) { return UI.cg(name); }

/* ---- 1ヶ月の進行 ---- */
async function runGame() {
  UI.hud(true); UI.status(); // 続きから始めた直後も、保存されている月を表示する
  while (true) {
    S.outfit = {}; UI.hide();
    if (!S.evDone) { await adBreak(); await monthTitle(); await Story.start(S.m); S.evDone = true; save(true); }
    while (S.slot < 3) { UI.status(); await actionMenu(); S.slot++; save(true); }
    if (!S.endDone) { await Story.end(S.m); S.endDone = true; save(true); }
    if (S.m >= 35) { await Story.ending(); return backToTitle(); }
    S.m++; S.slot = 0; S.evDone = false; S.endDone = false; S.mTalk = {}; S.mDate = {}; S.mAff = {}; save(true);
  }
}
var MONTH_NAME = { 4: '桜と入部の季節', 5: '新緑とバンド結成', 6: '梅雨とコンテスト', 7: '夏のはじまり', 8: '真夏の全国大会', 9: '残暑と文化祭準備', 10: '秋のステージ', 11: '地区大会の季節', 12: '聖夜とスニーカーエイジ', 1: '新年と初詣', 2: 'バレンタイン', 3: '卒業の春' };
async function monthTitle() {
  var d = monthInfo(S.m); UI.hide(); UI.hideMsg(); UI.status();
  UI.toast(d.label + '　' + MONTH_NAME[d.mon], 'gold'); await wait(window.__auto ? 0 : 600);
}

/* ---- 行動メニュー（1ヶ月に3回） ---- */
function metGirls() { return GIRLS.filter(function (g) { return S.met[g]; }); }
async function actionMenu() {
  var d = monthInfo(S.m); UI.hide(); UI.hideMsg();
  bg(S.flags.bandFormed ? 'clubroom' : 'music');
  var retired = S.m >= 33; // 3月（卒業間近）は部活が終わる
  var gigOk = S.gigMonth !== S.m && !retired && !!S.flags.bandFormed;
  var studyMonth = [6, 7, 11, 12, 1, 2].indexOf(d.mon) >= 0;
  var html = '<h2>' + d.label + '・' + SLOT_NAME[S.slot] + ' <span class="tag">あと' + (3 - S.slot) + '回</span></h2>' +
    '<div class="sub">SP <b style="color:#ffc83d">' + S.sp + '</b>（バンド力 ' + bandPower() + '）　SPは練習とライブの勝利で増え、プレゼントやデートで減ります。SPが多いほど、ライブのタイミング判定が甘くなり得点が伸びます。' + nextGoalText() + '</div>';
  var btns = [
    { id: 'practice', html: '<span class="ic">🎸</span><span class="t">練習する<small>' + (retired ? '部活は終わった' : 'SP +' + BAL.practice[d.y] + '前後') + '</small></span>', dis: retired, why: '部活は引退しました' },
    { id: 'gig', html: '<span class="ic">🎤</span><span class="t">ライブ出演<small>' + (gigOk ? '勝てばSP大幅アップ（月1回）' : (!S.flags.bandFormed ? 'バンド結成後に出られる' : retired ? '部活は終わった' : '今月はもう出演した')) + '</small></span>', dis: !gigOk, why: !S.flags.bandFormed ? 'バンドを組んだら出演できます' : '今月はもう出演しました' },
    { id: 'talk', html: '<span class="ic">💬</span><span class="t">話しかける<small>好感度アップ（SPは減らない）</small></span>' },
    { id: 'date', html: '<span class="ic">💕</span><span class="t">デートに誘う<small>SPを使って好感度大アップ</small></span>' },
    { id: 'gift', html: '<span class="ic">🎁</span><span class="t">プレゼント<small>SPで買って渡す</small></span>' }
  ];
  if (studyMonth) { var lastTestDone = S.m >= 34; btns.push({ id: 'study', html: '<span class="ic">📖</span><span class="t">テスト勉強<small>' + (lastTestDone ? '最後のテストは終わった' : '赤点だと補習で練習できない') + '</small></span>', dis: lastTestDone, why: '最後のテストは終わりました' }); }
  var done; var outer = new Promise(function (resolve) { done = resolve; });
  btns.push({ id: 'gshop', html: '<span class="ic">🎸</span><span class="t">ギターショップ<small>SPでも円でも買える（SPで買った分はこのストーリーだけ）</small></span>', keep: function () { UI.closeSheet(); guitarMenu().then(function () { return actionMenu(); }).then(done); } });
  btns.push({ id: 'shop', html: '<span class="ic">💎</span><span class="t">SPを補充<small>' + Store.price(IAP_SP, IAP_SP_YEN) + 'で +' + IAP_SP_AMOUNT + ' SP</small></span>', cls: 'gold', keep: function () { UI.closeSheet(); spShop().then(function () { return actionMenu(); }).then(done); } });
  btns.push({ id: 'menu', html: '<span class="ic">☰</span><span class="t">メニュー<small>ステータス・ギター・設定</small></span>', keep: function () { UI.closeSheet(); sysMenu().then(function () { return actionMenu(); }).then(done); } });
  (function (resolve) {
    UI.sheet(html + '<div class="grid" id="amg"></div>', btns.map(function (b) { b.into = '#amg'; return b; })).then(async function (id) {
      var r = await doAction(id);
      if (r === 'back') return actionMenu().then(resolve);
      resolve();
    });
  })(done);
  return outer;
}
function nextGoalText() {
  var t = Story.nextTournament(S.m); if (!t) return '';
  return '<br>次のステージ：<b>' + t.name + '</b>（' + t.when + '）';
}
async function doAction(id) {
  if (id === 'practice') return Act.practice();
  if (id === 'gig') return Act.gig();
  if (id === 'talk') return Act.talk();
  if (id === 'date') return Act.date();
  if (id === 'gift') return Act.gift();
  if (id === 'study') return Act.study();
}
function chooseGirl(title, filter, sub) {
  var list = metGirls().filter(filter || function () { return true; });
  var html = '<h2>' + title + '</h2>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '<div class="gl" id="gg"></div>';
  var btns = list.map(function (g) {
    var h = '♥'.repeat(affLv(g)) + '♡'.repeat(4 - affLv(g));
    return { id: g, into: '#gg', html: '<span class="gcard" style="border:0;background:none;padding:0;min-height:0"><span class="av" style="background-image:url(' + Art.avatar(g) + ')"></span><span class="t"><b>' + CH[g].full + '</b>' + (S.gf === g ? ' <span class="tag">恋人</span>' : '') + (inBand(g) ? ' <span class="tag">バンド</span>' : '') + '<small>' + CH[g].role + '</small><span class="hearts">' + h + '</span></span></span>' };
  });
  btns.push({ id: 'back', t: 'やめる', cls: 'c' });
  if (!list.length) return UI.sheet('<h2>' + title + '</h2><div class="sub">いまは誘える相手がいません。話しかけて仲良くなろう（好感度30以上でデートに誘えます）。</div>', [{ id: 'back', t: 'もどる', cls: 'c' }], true);
  return UI.sheet(html, btns);
}
/* ---- 曲を選ぶ ---- */
async function chooseSong(title, sub) {
  var list = SONGS.filter(function (s) { return songUnlocked(s, S.m); });
  var html = '<h2>' + title + '</h2>' + (sub ? '<div class="sub">' + sub + '</div>' : '') + '<div class="gl" id="sg"></div>';
  var btns = list.map(function (s) { var b = S.best[s.id]; return { id: s.id, into: '#sg', html: '<span class="ic">🎵</span><span class="t">' + esc(s.t) + '<small>' + '★'.repeat(s.diff) + '☆'.repeat(5 - s.diff) + (b != null ? '　自己ベスト ' + Math.round(b * 100) + '%' : '　未プレイ') + '</small></span>' }; });
  return UI.sheet(html, btns);
}
/* ---- ライブ（リズムゲーム）を実行して、得点（0〜100＋バンド力ボーナス）を返す ---- */
function favGirl() {
  if (S.gf && S.met[S.gf]) return S.gf;
  var gs = metGirls().filter(function (g) { return (S.aff[g] || 0) >= 25; }); return gs.length ? gs[Math.floor(Math.random() * gs.length)] : null;
}
async function playLive(o) {
  var gt = Store.hasGuitar(CFG.guitar) ? CFG.guitar : 'strat';
  UI.hide(); UI.hideMsg(); bg(o.bg || 'black');
  var r = await Live.run({ title: o.title, songs: o.songs, gtr: gt, bass: S.bass, drum: S.drum, girl: o.girl === undefined ? favGirl() : o.girl, assist: liveAssist() });
  r.score = liveScore(r.acc, r.aborted);
  o.songs.forEach(function (id, i) { var sr = r.songs[i]; if (sr && (S.best[id] == null || sr.acc > S.best[id])) S.best[id] = sr.acc; });
  S.hist.push({ m: S.m, t: o.title, s: r.score }); if (S.hist.length > 80) S.hist.shift();
  Platform.haptic('heavy'); save(true); return r;
}
var Act = {
  practice: async function () {
    var y = yearOf();
    var menu = await UI.sheet('<h2>🎸 練習メニュー</h2><div class="sub">どれを選んでもSPが増えます。仲間との会話も変わります。</div>', [
      { id: 'guitar', html: '<span class="ic">🎸</span><span class="t">ギターの個人練習<small>フレーズを何度も弾き込む</small></span>' },
      { id: 'vocal', html: '<span class="ic">🎤</span><span class="t">ボーカル練習<small>河川敷で腹から声を出す</small></span>' },
      { id: 'studio', html: '<span class="ic">🥁</span><span class="t">スタジオで合わせ練習<small>ベース・ドラムとセッション</small></span>', dis: !S.flags.bandFormed, why: 'バンドを組んだら使えます' },
      { id: 'run', html: '<span class="ic">🏃</span><span class="t">体力づくり<small>ライブは体力勝負。走り込み</small></span>' },
      { id: 'back', t: 'もどる', cls: 'c' }]);
    if (menu === 'back') return 'back';
    await Story.practiceScene(menu);
    var gain = BAL.practice[y] + rint(-BAL.practiceRand, BAL.practiceRand);
    var crit = Math.random() < (menu === 'studio' ? 0.22 : 0.14);
    if (crit) { gain = Math.round(gain * 1.6); await nar('{手応えあり！} 今日は指がよく動いた。'); }
    S.practiceN++; addSp(gain, crit ? '（好調！）' : '練習');
    if (S.met.koharu && S.flags.koharuMgr && Math.random() < 0.35) addAff('koharu', 1, true);
    if (S.met.hinata && Math.random() < 0.2) addAff('hinata', 1, true);
  },
  gig: async function () {
    var y = yearOf(), opts = Story.gigOpponents(y);
    var html = '<h2>🎤 ライブハウスで対バン</h2><div class="sub">勝てばSPが大きく増えます。負けても少しもらえます。（曲を選んでリズムゲームで勝負）</div><div class="gl" id="pmg"></div>';
    var btns = opts.map(function (o, i) { var rv = RIVALS[o.key]; return { id: i, into: '#pmg', html: '<span class="ic">🎸</span><span class="t">' + esc(rv.name) + '（' + ['格下', '互角', '格上'][i] + '）<small>' + rv.school + '／勝てば SP +' + BAL.gigWin[i] + '</small></span>' }; });
    btns.push({ id: 'back', t: 'やめる', cls: 'c' });
    var k = await UI.sheet(html, btns); if (k === 'back') return 'back';
    var o = opts[k];
    var sid = await chooseSong('🎵 演奏する曲', RIVALS[o.key].name + 'との対バン。曲を選んでください。');
    S.gigMonth = S.m; save(true);
    await Story.beforeGig(o.key);
    var r = await playLive({ title: '対バンライブ vs ' + RIVALS[o.key].name, songs: [sid], bg: 'livehouse' });
    var rival = Math.round(o.score + rnd(-5, 5)); var win = r.score >= rival;
    await Story.gigResult(r.score, rival, o.key, win);
    S.gigs++;
    if (win) { S.gigW++; addSp(BAL.gigWin[k], '対バンに勝利'); await Story.afterGig(true, o.key); }
    else { addSp(BAL.gigLose, '対バン（負け）'); await Story.afterGig(false, o.key); }
  },
  talk: async function () {
    var g = await chooseGirl('💬 誰と話す？', null, '同じ月に同じ人と何度も話すと、上がり方が小さくなります。');
    if (g === 'back') return 'back';
    await Talk.run(g);
  },
  date: async function () {
    var g = await chooseGirl('💕 デートに誘う', function (g) { return (S.aff[g] || 0) >= 30 || S.gf === g; }, '好感度30以上の相手を誘えます。行き先でSPを使います（使った分だけバンド力は下がります）。');
    if (g === 'back') return 'back';
    if (S.mDate[g]) { UI.toast('今月はもう' + CH[g].name + 'とデートした'); return 'back'; }
    var places = DatePlaces.filter(function (p) { return (!p.mon || p.mon.indexOf(monOf()) >= 0) && (!p.minY || yearOf() >= p.minY); });
    var html = '<h2>💕 ' + CH[g].name + 'とどこへ行く？</h2><div class="sub">いまのSP <b>' + S.sp + '</b>。使ったSPは戻りません。</div><div class="gl" id="dg"></div>';
    var btns = places.map(function (p) { var can = S.sp >= p.cost; return { id: p.id, into: '#dg', dis: !can, cls: p.lux ? 'gold' : '', why: 'SPが足りません（SP補充で増やせます）', html: '<span class="ic">' + p.ic + '</span><span class="t">' + p.name + '<small>' + (p.cost ? 'SP -' + p.cost : 'SP -0') + '　' + p.note + '</small></span>' }; });
    btns.push({ id: 'back', t: 'やめる', cls: 'c' });
    var pid = await UI.sheet(html, btns); if (pid === 'back') return 'back';
    var pl = DatePlaces.filter(function (p) { return p.id === pid; })[0];
    S.mDate[g] = 1; addSp(-pl.cost, pl.name, true);
    await DateScene.run(g, pl);
  },
  gift: async function () {
    var html = '<h2>🎁 プレゼントを買う</h2><div class="sub">いまのSP <b>' + S.sp + '</b>。SPを使うとバンド力が下がります。相手の好みに合うほど喜ばれます。</div><div class="gl" id="gfg"></div>';
    var btns = ITEMS.map(function (it) { var can = S.sp >= it.cost; return { id: it.id, into: '#gfg', dis: !can, cls: it.lux ? 'gold' : '', why: 'SPが足りません（SP補充で増やせます）', html: '<span class="ic">' + it.ic + '</span><span class="t">' + it.name + (it.lux ? ' ✨' : '') + '<small>SP -' + it.cost + (it.lux ? '　高価：好感度が大きく上がる' : '') + '</small></span>' }; });
    btns.push({ id: 'back', t: 'やめる', cls: 'c' });
    var iid = await UI.sheet(html, btns); if (iid === 'back') return 'back';
    var g = await chooseGirl('🎁 誰に渡す？', null, ITEM[iid].name + 'を渡す相手を選んでください。');
    if (g === 'back') return 'back';
    addSp(-ITEM[iid].cost, ITEM[iid].name, true);
    await Gift.give(g, iid);
  },
  study: async function () {
    S.study++; bg('library');
    var cand = metGirls().filter(function (g) { return g === 'hinata' || g === 'koharu' || g === 'nagi'; });
    if (cand.length && Math.random() < 0.7) { var g = pick(cand); await say(g, pick(Talk.studyLines[g]), pick(['normal', 'smile', 'shy'])); }
    else await nar('図書室で教科書とにらめっこした。…赤点だけは回避したい。');
    UI.toast('テスト勉強をした（' + S.study + '）');
  }
};

/* ---- SPの補充（アプリ内課金・消耗型） ---- */
async function spShop() {
  var html = '<h2>💎 スキルポイント（SP）を補充</h2><div class="sub">SPが多いほどバンド力が上がり、リズムゲームの判定が甘く、得点が伸びます。円で補充したSPのぶんのバンド力は、プレゼントやデートでSPを使っても下がりません。<br>いまのSP <b>' + S.sp + '</b>（バンド力 ' + bandPower() + '）</div>';
  var r = await UI.sheet(html, [{ id: 'buy', html: '<span class="ic">💎</span><span class="t">SP +' + IAP_SP_AMOUNT + '<small>' + Store.price(IAP_SP, IAP_SP_YEN) + '（何回でも購入できます）</small></span>', cls: 'gold' }, { id: 'back', t: 'もどる', cls: 'c' }], true);
  if (r !== 'buy') return;
  UI.toast('購入手続き中…');
  var res = await Store.buySp();
  if (res.ok) { S.buys++; S.paidSp = (S.paidSp || 0) + IAP_SP_AMOUNT; addSp(IAP_SP_AMOUNT, '補充しました！ありがとう！'); save(true); }
  else if (!res.cancel) UI.toast(res.msg || '購入できませんでした');
}
/* ---- 広告（高1の7月から毎月はじめに1回。前に広告削除の案内） ---- */
var ADS_FROM_MONTH = 3;
async function adBreak() {
  if (Store.hasFull() || !S || S.m < ADS_FROM_MONTH || S.adMonth === S.m) return;
  var r = await UI.sheet('<h2>📺 広告のお知らせ</h2><div class="sub">このあと広告が1本流れます（毎月はじめに1回）。<br><b>「広告削除＋特典」</b>（買い切り ' + Store.price(IAP_FULL, IAP_FULL_YEN) + '）を買うと、広告が出なくなり、SP+' + FULL_BONUS_SP + 'がもらえます。</div>',
    [{ id: 'buy', html: '<span class="ic">✨</span><span class="t">広告を消す（広告削除＋特典 ' + Store.price(IAP_FULL, IAP_FULL_YEN) + '）<small>買い切り・追加の料金なし</small></span>', cls: 'gold' }, { id: 'restore', t: '購入を復元', cls: 'c' }, { id: 'go', t: '広告を見て進む', cls: 'c' }], true);
  S.adMonth = S.m; save(true);
  if (r === 'buy') { var b = await Store.buyFull(); if (b.ok) { grantFullBonus(); return; } if (!b.cancel) UI.toast(b.msg || '購入できませんでした'); }
  if (r === 'restore') { var rs = await Store.restore(); if (Store.hasFull()) { UI.toast('購入を復元しました。広告は表示されません', 'gold'); grantFullBonus(); return; } UI.toast(rs.ok ? '復元できる購入が見つかりませんでした' : rs.msg); }
  SND.stopBgm(); await Ads.show(); SND.refresh();
}
function grantFullBonus() { UI.toast('広告削除＋特典を購入しました！ ありがとう！', 'gold'); if (S && !S.flags.fullBonus) { S.flags.fullBonus = 1; addSp(FULL_BONUS_SP, '特典'); save(true); } }

/* ---- メニュー ---- */
async function sysMenu() {
  while (true) {
    var r = await UI.sheet('<h2>☰ メニュー</h2><div class="sub">' + esc(S.fam + ' ' + S.first) + '・' + monthInfo(S.m).label + '　セーブは自動です。</div><div class="grid" id="mg"></div>', [
      { id: 'status', into: '#mg', html: '<span class="ic">📊</span><span class="t">ステータス</span>' },
      { id: 'girls', into: '#mg', html: '<span class="ic">💗</span><span class="t">ヒロイン</span>' },
      { id: 'band', into: '#mg', html: '<span class="ic">🎸</span><span class="t">バンド</span>' },
      { id: 'songs', into: '#mg', html: '<span class="ic">🎵</span><span class="t">曲リスト</span>' },
      { id: 'guitar', into: '#mg', html: '<span class="ic">🎸</span><span class="t">ギター<small>' + GUITARS[CFG.guitar].short + '</small></span>' },
      { id: 'shop', into: '#mg', html: '<span class="ic">🛒</span><span class="t">ショップ</span>' },
      { id: 'backup', into: '#mg', html: '<span class="ic">💾</span><span class="t">バックアップ</span>' },
      { id: 'cfg', into: '#mg', html: '<span class="ic">⚙</span><span class="t">設定</span>' },
      { id: 'title', into: '#mg', html: '<span class="ic">🏠</span><span class="t">タイトルへ</span>' },
      { id: 'back', t: 'とじる', cls: 'c' }]);
    if (r === 'back') return;
    if (r === 'status') await showStatus();
    if (r === 'girls') await showGirls();
    if (r === 'band') await showBand();
    if (r === 'songs') await showSongs();
    if (r === 'guitar') await guitarMenu();
    if (r === 'shop') await shopMenu();
    if (r === 'backup') await backupMenu();
    if (r === 'cfg') await cfgMenu();
    if (r === 'title') { if (await UI.confirm('タイトルへ戻る', 'ここまでの進み具合は保存されています（今月のはじめから再開）。', '戻る', 'やめる')) { location.reload(); return new Promise(function () {}); } }
  }
}
function resTxt(v) { return v == null ? '―' : v; }
async function showStatus() {
  var rows = ['<span>名前</span><b>' + esc(S.fam + ' ' + S.first) + '</b>', '<span>時期</span><b>' + monthInfo(S.m).label + '</b>', '<span>SP</span><b>' + S.sp + '</b>', '<span>バンド力</span><b>' + bandPower() + '</b>',
    '<span>対バン</span><b>' + S.gigs + '回（' + S.gigW + '勝）</b>', '<span>練習した回数</span><b>' + S.practiceN + '回</b>', '<span>集めたSP / 使ったSP</span><b>' + S.spEarned + ' / ' + S.spSpent + '</b>', '<span>恋人</span><b>' + (S.gf ? CH[S.gf].full : 'なし') + '</b>'];
  var tour = [0, 1, 2].map(function (y) { return '<span>高' + (y + 1) + '</span><b>全国コンテスト 地区予選 ' + resTxt(S.res.kcq[y]) + '／全国大会 ' + resTxt(S.res.kc[y]) + '</b>'; });
  tour.push('<span>スニーカーエイジ（高3）</span><b>校内 ' + resTxt(S.res.saIn) + '／地区 ' + resTxt(S.res.sagp) + '／全国 ' + resTxt(S.res.sa) + '</b>');
  await UI.sheet('<h2>📊 ステータス</h2><div class="stat">' + rows.join('') + '</div><h2 style="margin-top:12px">🏆 大会成績</h2><div class="stat">' + tour.join('') + '</div>', [{ id: 'ok', t: 'とじる', cls: 'c' }]);
}
async function showGirls() {
  var list = GIRLS.map(function (g) {
    if (!S.met[g]) return '<div class="gcard"><span class="av"></span><span class="t"><b>？？？</b><small>まだ出会っていない</small></span></div>';
    var a = S.aff[g] || 0;
    return '<div class="gcard"><span class="av" style="background-image:url(' + Art.avatar(g) + ')"></span><span class="t"><b>' + CH[g].full + '</b>' + (S.gf === g ? ' <span class="tag">恋人</span>' : '') + (inBand(g) ? ' <span class="tag">バンド</span>' : '') + '<small>' + CH[g].role + '／好き：' + CH[g].like + '</small><span class="hearts">' + '♥'.repeat(affLv(g)) + '♡'.repeat(4 - affLv(g)) + '　' + LV_NAME[affLv(g)] + '</span><div class="bar"><i style="width:' + a + '%"></i></div></span></div>';
  });
  await UI.sheet('<h2>💗 ヒロイン</h2><div class="gl">' + list.join('') + '</div>', [{ id: 'ok', t: 'とじる', cls: 'c' }]);
}
async function showBand() {
  var rows = [{ id: 'me', nm: S.fam + ' ' + S.first, role: 'ギター＆ボーカル（' + GUITARS[CFG.guitar].name + '）' }];
  if (S.bass) rows.push({ id: S.bass, nm: CH[S.bass].full, role: 'ベース' }); if (S.drum) rows.push({ id: S.drum, nm: CH[S.drum].full, role: 'ドラム' });
  var h = rows.map(function (r) { return '<div class="gcard"><span class="av" style="background-image:url(' + (r.id === 'me' ? '' : Art.avatar(r.id)) + ')"></span><span class="t"><b>' + esc(r.nm) + '</b><small>' + r.role + '</small></span></div>'; }).join('');
  await UI.sheet('<h2>🎸 ' + (S.flags.bandFormed ? esc(bandName()) : 'バンド未結成') + '</h2><div class="sub">' + SCHOOL.name + ' 軽音部　顧問：篠原 洋</div><div class="gl">' + h + '</div>', [{ id: 'ok', t: 'とじる', cls: 'c' }]);
}
function bandName() { return S && S.flags.bandName ? S.flags.bandName : 'STAR HILLS'; }
async function showSongs() {
  var rows = SONGS.map(function (s) { var un = songUnlocked(s, S.m), b = S.best[s.id]; return '<div class="gcard"><span class="av" style="background:#2a1a5a;display:flex;align-items:center;justify-content:center;font-size:22px">' + (un ? '🎵' : '🔒') + '</span><span class="t"><b>' + (un ? esc(s.t) : '？？？') + '</b><small>' + (un ? '★'.repeat(s.diff) + '☆'.repeat(5 - s.diff) + (b != null ? '　自己ベスト ' + Math.round(b * 100) + '%' : '　未プレイ') : 'まだ演奏できない') + '</small></span></div>'; }).join('');
  await UI.sheet('<h2>🎵 曲リスト</h2><div class="gl">' + rows + '</div>', [{ id: 'ok', t: 'とじる', cls: 'c' }]);
}
/* ---- ギター（デフォルト：ストラトキャスター）。円で買うと「ずっと」使える（新しく始めても残る）。SPで買うと、このストーリーの間だけ使える ---- */
function guitarSvg(k) { // ギターだけのイラスト。画像（gtricon_*）があればそれを使い、無ければ簡易な絵
  var u = Art.url('gtricon_' + k); if (u) return '<img src="' + u + '" alt="">';
  var C = { strat: ['#e8a33a', '#f6efe0', '#c8782a'], tele: ['#e9d08a', '#1a1a1a', '#b89a4a'], lespaul: ['#a8261c', '#e8c860', '#5a1010'], mockingbird: ['#f2f2f2', '#1a1a1a', '#9a9aa8'] }[k] || ['#999', '#fff', '#666'];
  var body = { strat: 'M30 56 C20 54 12 58 11 66 C10 72 15 74 14 79 C8 85 7 99 15 107 C22 114 38 114 45 107 C53 99 52 85 46 79 C45 74 50 72 49 66 C48 58 40 54 30 56Z',
    tele: 'M22 58 L38 58 C46 60 51 67 50 76 C54 81 53 92 50 101 C47 111 40 115 30 115 C20 115 13 111 10 101 C7 92 6 81 10 76 C9 67 14 60 22 58Z',
    lespaul: 'M23 60 C15 60 10 67 10 76 C10 83 15 85 13 91 C10 102 18 115 30 115 C42 115 50 102 47 91 C45 85 50 83 50 76 C50 67 45 60 37 60Z',
    mockingbird: 'M30 54 L39 62 L55 80 L44 90 L51 114 L30 106 L9 114 L16 90 L5 80 L21 62Z' }[k];
  var neckTop = k === 'mockingbird' ? 54 : 56;
  return '<svg viewBox="0 0 60 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<rect x="26.5" y="14" width="7" height="' + (neckTop - 8) + '" rx="1" fill="#6b4a2a"/><rect x="25" y="2" width="10" height="15" rx="3" fill="#2a1a10"/>' +
    '<g fill="#d8d8e0"><circle cx="22.5" cy="6" r="1.5"/><circle cx="22.5" cy="11" r="1.5"/><circle cx="37.5" cy="6" r="1.5"/><circle cx="37.5" cy="11" r="1.5"/></g>' +
    '<g stroke="#e0e0e8" stroke-width=".5"><path d="M28 14V' + (neckTop + 4) + 'M30 14V' + (neckTop + 4) + 'M32 14V' + (neckTop + 4) + '"/></g>' +
    '<path d="' + body + '" fill="' + C[0] + '" stroke="' + C[2] + '" stroke-width="1.6" stroke-linejoin="round"/>' +
    (k === 'strat' ? '<path d="M18 74 Q30 70 42 74 L40 96 Q30 100 20 96Z" fill="' + C[1] + '" opacity=".9"/>' : '') +
    (k === 'tele' ? '<path d="M20 72 L40 72 L41 92 Q30 96 19 92Z" fill="' + C[1] + '"/>' : '') +
    '<rect x="24" y="' + (k === 'mockingbird' ? 74 : 70) + '" width="12" height="4" rx="1.2" fill="' + (k === 'lespaul' ? C[1] : '#2a2a30') + '"/>' +
    '<rect x="24" y="' + (k === 'mockingbird' ? 87 : 84) + '" width="12" height="4" rx="1.2" fill="' + (k === 'lespaul' ? C[1] : '#2a2a30') + '"/>' +
    '<rect x="22" y="100" width="16" height="3" rx="1" fill="#c8c8d0"/><circle cx="40" cy="104" r="1.8" fill="#d8d8e0"/><circle cx="20" cy="104" r="1.8" fill="#d8d8e0"/></svg>';
}
function guitarCard(k) { // 1本ぶんを1つのカード（イラスト・名前・説明・値段・押すとできること）にまとめる
  var g = GUITARS[k], perm = Store.hasGuitarPerm(k), sp = !!(S && S.gtrSp && S.gtrSp[k]), own = perm || sp, sel = CFG.guitar === k;
  var act = own ? (sel ? '✔ 使用中' : '使う') : '購入 ▶';
  var info = own ? (perm ? '所有済み（ずっと使える）' : 'SPで購入済み（このストーリーのみ）') : '<b>' + g.sp + ' SP</b>（このストーリーのみ）／<b>' + Store.price(g.pid, g.yen) + '</b>（ずっと）';
  return { id: k, into: '#gtrList', cls: 'gtrcard' + (sel ? ' sel' : own ? '' : ' buy'), html: '<span class="gtrsvg">' + guitarSvg(k) + '</span><span class="t"><b>' + g.name + '</b><small>' + g.desc + (g.bonus ? '　<b>ライブの得点 +' + g.bonus + '</b>' : '') + '</small><small class="gp">' + info + '</small></span><span class="gact">' + act + '</span>' };
}
async function guitarMenu() {
  while (true) {
    if (S) S.gtrSp = S.gtrSp || {};
    var btns = GUITAR_IDS.map(guitarCard); btns.push({ id: 'restore', t: '購入を復元', cls: 'c' }); btns.push({ id: 'back', t: 'もどる', cls: 'c' });
    var r = await UI.sheet('<h2>🎸 ギター</h2><div class="sub">使うギターで、ライブ中の主人公の姿が変わり、ライブの得点も少し上がります。<br>・円で買う：新しく物語を始めても、ずっと使えます。<br>・SPで買う：いまの物語のあいだだけ使えます（次の物語には持ち越せません）。' + (S ? '　いまのSP <b>' + S.sp + '</b>' : '') + '</div><div class="gl gtrlist" id="gtrList"></div>', btns);
    if (r === 'back') return;
    if (r === 'restore') { var rs = await Store.restore(); UI.toast(rs.ok ? '購入を復元しました（円で買ったギター ' + (Store.guitarCount() + 1) + '本）' : rs.msg); continue; }
    if (Store.hasGuitar(r)) { CFG.guitar = r; saveCfg(); UI.toast(GUITARS[r].name + 'に持ち替えた'); continue; }
    var g = GUITARS[r], canSp = !!S && S.sp >= g.sp;
    var how = await UI.sheet('<h2>🎸 ' + g.name + '</h2><div class="sub"><span class="gtrsvg big">' + guitarSvg(r) + '</span>' + g.desc + '<br>どちらで買いますか？</div>', [
      { id: 'sp', t: S ? (canSp ? g.sp + ' SPで買う（このストーリーのみ）' : g.sp + ' SPで買う（SPが足りません）') : g.sp + ' SPで買う（ゲーム中に買えます）', cls: 'gold c', dis: !canSp, why: S ? 'SPが足りません（練習やライブで貯めよう）' : 'ゲームをはじめると、SPで買えます' },
      { id: 'yen', t: Store.price(g.pid, g.yen) + 'で買う（ずっと使える）', cls: 'pink c' }, { id: 'no', t: 'やめる', cls: 'c' }], true);
    if (how === 'sp') { addSp(-g.sp, g.name, true); S.gtrSp[r] = 1; CFG.guitar = r; saveCfg(); save(true); UI.toast(g.name + 'を手に入れた！（このストーリーのみ）', 'gold'); SND.fanfare(); }
    else if (how === 'yen') {
      UI.toast('購入手続き中…'); var b = await Store.buyGuitar(r);
      if (b.ok) { CFG.guitar = r; saveCfg(); UI.toast(g.name + 'を手に入れた！ ありがとう！', 'gold'); SND.fanfare(); } else if (!b.cancel) UI.toast(b.msg || '購入できませんでした');
    }
  }
}
async function shopMenu() {
  var r = await UI.sheet('<h2>🛒 ショップ</h2><div class="sub">広告つきで最後まで無料で遊べます。</div>', [
    S ? { id: 'sp', html: '<span class="ic">💎</span><span class="t">SP +' + IAP_SP_AMOUNT + '<small>' + Store.price(IAP_SP, IAP_SP_YEN) + '・何回でも購入可（消耗型）</small></span>', cls: 'gold' } : { id: 'x', html: '<span class="ic">💎</span><span class="t">SP +' + IAP_SP_AMOUNT + '<small>ゲーム中に購入できます</small></span>', dis: true, why: 'ゲームをはじめるとSPを購入できます' },
    Store.hasFull() ? { id: 'x2', html: '<span class="ic">✨</span><span class="t">広告削除＋特典<small>購入済み・ありがとう！</small></span>', dis: true, why: '購入済みです' } : { id: 'full', html: '<span class="ic">✨</span><span class="t">広告削除＋特典<small>' + Store.price(IAP_FULL, IAP_FULL_YEN) + '・買い切り（SP+' + FULL_BONUS_SP + '）</small></span>', cls: 'pink' },
    { id: 'gtr', html: '<span class="ic">🎸</span><span class="t">ギター<small>テレキャスター・レスポール・モッキンバード（各100円／SPでも購入可）</small></span>' },
    { id: 'restore', t: '購入を復元', cls: 'c' }, { id: 'back', t: 'もどる', cls: 'c' }], true);
  if (r === 'sp') await spShop();
  if (r === 'gtr') await guitarMenu();
  if (r === 'full') { var b = await Store.buyFull(); if (b.ok) grantFullBonus(); else if (!b.cancel) UI.toast(b.msg); }
  if (r === 'restore') { var rs = await Store.restore(); if (Store.hasFull() || Store.guitarCount()) { UI.toast('購入を復元しました', 'gold'); if (S && Store.hasFull()) grantFullBonus(); } else UI.toast(rs.ok ? '復元できる購入が見つかりませんでした' : rs.msg); }
}
async function backupMenu() {
  var data = btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  var r = await UI.sheet('<h2>💾 バックアップ</h2><div class="sub">機種変更などに備えて、セーブデータを文字でコピーして保存できます（メモアプリなどに貼り付け）。購入したギターや広告削除は、Apple IDの購入履歴から「購入を復元」で戻せます。</div><textarea class="bk" id="bk">' + data + '</textarea>', [{ id: 'copy', t: 'コピーして保存', cls: 'gold c' }, { id: 'paste', t: '貼り付けて復元', cls: 'c' }, { id: 'back', t: 'もどる', cls: 'c' }], true);
  if (r === 'copy') { try { await Platform.copy(data); UI.toast('コピーしました。メモアプリなどに貼り付けて保存してください'); } catch (e) { UI.toast('コピーできませんでした。文字を長押しで選んでコピーしてください'); } }
  if (r === 'paste') {
    var t = ''; try { t = await Platform.paste(); } catch (e) { t = ($('#bk') || {}).value || ''; }
    try { var o = JSON.parse(decodeURIComponent(escape(atob(String(t).trim())))); if (!o || o.v !== 1) throw 0; if (await UI.confirm('復元しますか？', '今のセーブデータは上書きされます。', '復元する', 'やめる')) { Platform.set(SAVE_KEY, JSON.stringify(o)); location.reload(); return new Promise(function () {}); } }
    catch (e) { UI.toast('復元できませんでした。コピーした文字を確認してください'); }
  }
}
async function cfgMenu() {
  var r = await UI.sheet('<h2>⚙ 設定</h2>', [
    { id: 'snd', t: '効果音：' + (CFG.sound ? 'オン' : 'オフ'), cls: 'c' }, { id: 'bgm', t: 'BGM：' + (CFG.bgm ? 'オン' : 'オフ'), cls: 'c' },
    { id: 'spd', t: '文字の速さ：' + ['一瞬', 'ゆっくり', 'ふつう', 'はやい'][CFG.speed], cls: 'c' },
    { id: 'back', t: 'もどる', cls: 'c' }], true);
  if (r === 'snd') { CFG.sound = !CFG.sound; SND.setOn(CFG.sound); }
  if (r === 'bgm') { CFG.bgm = !CFG.bgm; if (!CFG.bgm) SND.stopBgm(); else SND.bgm('home'); }
  if (r === 'spd') CFG.speed = (CFG.speed + 1) % 4;
  saveCfg(); if (r !== 'back') return cfgMenu();
}
function backToTitle() { location.reload(); }

/* ---- タイトル ---- */
async function newGame() {
  var r = await UI.sheet('<h2>主人公の名前</h2><div class="sub">あとから変えられません。ギターとボーカルを担当する主人公です。</div><div class="lbl">名字</div><input class="nm" id="nFam" maxlength="6" value="早川"><div class="lbl">名前（呼ばれる名前）</div><input class="nm" id="nFirst" maxlength="6" value="奏太">', [{ id: 'ok', t: 'この名前ではじめる', cls: 'gold c' }, { id: 'back', t: 'もどる', cls: 'c' }], true);
  if (r !== 'ok') return false;
  var fam = ($('#nFam').value || '早川').trim().slice(0, 6) || '早川', first = ($('#nFirst').value || '奏太').trim().slice(0, 6) || '奏太';
  S = newState(fam, first); if (!Store.hasGuitarPerm(CFG.guitar)) { CFG.guitar = 'strat'; saveCfg(); } if (Store.hasFull()) { S.flags.fullBonus = 1; S.sp += FULL_BONUS_SP; }
  save(true); return true;
}
async function boot() {
  SND.setOn(CFG.sound);
  if (!GUITARS[CFG.guitar]) CFG.guitar = 'strat';
  $('#tVer').textContent = 'ver ' + VERSION;
  // アプリを開いたらすぐ、トラッキング許可（ATT）を聞く（広告の最適化のため。拒否してもゲームも広告も使える）
  if (window.BZNative && BZNative.isNative && BZNative.ads) setTimeout(function () { try { BZNative.ads.init(); } catch (e) {} }, 1200);
  bg('gate'); var u = Art.cg('title'); if (u) UI.cg('title');
  var sv = loadSave();
  if (sv) { $('#tCont').style.display = ''; $('#tCont').textContent = 'つづきから（' + monthInfo(sv.m).label + '）'; }
  Store.init().then(function () { if (!Store.hasGuitarPerm(CFG.guitar) && !(sv && sv.gtrSp && sv.gtrSp[CFG.guitar])) { CFG.guitar = 'strat'; saveCfg(); } if (S && Store.hasFull() && !S.flags.fullBonus) grantFullBonus(); });
  function start() { UI.cgOff(); $('#title').classList.add('off'); SND.unlock(); SND.bgm('home'); runGame().catch(onErr); }
  $('#tCont').onclick = function () { SND.unlock(); S = loadSave(); if (!S) return; S.outfit = {}; if (Store.hasFull() && !S.flags.fullBonus) { S.flags.fullBonus = 1; S.sp += FULL_BONUS_SP; } start(); };
  $('#tNew').onclick = async function () { SND.unlock(); if (sv && !(await UI.confirm('はじめから', '今のセーブデータは消えます（購入したギターや広告削除はそのまま使えます）。よろしいですか？', 'はじめから', 'やめる'))) return; if (await newGame()) start(); };
  $('#tShop').onclick = function () { SND.unlock(); shopMenu(); };
  $('#tCfg').onclick = function () { SND.unlock(); cfgMenu(); };
  $('#homeBtn').onclick = async function () { SND.click(); if ($('#sheet').classList.contains('on')) return; if (await UI.confirm('ホームへ戻る', 'タイトル画面に戻ります。ここまでの進み具合は保存されています（今月のはじめから再開）。', '戻る', 'やめる')) { location.reload(); } };
  $('#menuBtn').onclick = function () { SND.click(); if ($('#sheet').classList.contains('on')) return; sysMenu(); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { SND.recover(); UI.status(); } else { save(true); SND.goBackground(); } });
  window.addEventListener('pageshow', function () { SND.recover(); }); window.addEventListener('focus', function () { SND.recover(); }); window.addEventListener('pagehide', function () { SND.goBackground(); });
  window.addEventListener('pageshow', function () { SND.recover(); UI.status(); });
}
function onErr(e) { console.error(e); UI.toast('エラー：' + (e && e.message || e) + '\nアプリを開き直すと今月のはじめから再開できます'); window.__err = String(e && e.stack || e); }
