/* ===== 楽曲カタログ＋内蔵バンドサウンド（WebAudioで合成）＋譜面 =====
   ・曲ファイル（Geminiで作った音源。src/audio/<id>.m4a と <id>.json）があればそれを再生し、JSONの譜面を使う
   ・無いときは、下の設定（BPM・コード進行・ドラム/ギターの型）から、ドラム・ベース・ギター・リード（歌）を合成して演奏する
   どちらでも同じ曲IDで遊べる。約15秒の曲。 */
var SONGS = [
  { id: 'haru',   t: '春風ディストーション', bpm: 150, bars: 8, key: 40, prog: [0, 0, 5, 7, 0, 0, 5, 7], drum: 'rock', gtr: 'power', lead: [0, 2, 4, 2, 4, 5, 4, 2], diff: 1, hue: 330, unlock: 0, at: '入部してすぐ、みんなで合わせた最初の一曲' },
  { id: 'ichi',   t: 'はじめの一音',         bpm: 128, bars: 8, key: 45, prog: [0, 5, 3, 4, 0, 5, 3, 4], drum: 'rock', gtr: 'arp',   lead: [4, 4, 5, 4, 2, 2, 0, 2], diff: 1, hue: 200, unlock: 1, at: '一音目を鳴らす勇気の歌' },
  { id: 'blue',   t: 'ブルーアワー・スニーカー', bpm: 140, bars: 8, key: 43, prog: [0, 3, 5, 4, 0, 3, 5, 4], drum: 'rock', gtr: 'power', lead: [2, 4, 5, 7, 5, 4, 2, 4], diff: 2, hue: 220, unlock: 2, at: '夕暮れの帰り道、スニーカーで駆け出す歌' },
  { id: 'houkago', t: '放課後ステージライト', bpm: 160, bars: 9, key: 41, prog: [0, 0, 7, 5, 0, 0, 7, 5, 0], drum: 'punk', gtr: 'power', lead: [4, 5, 7, 5, 4, 2, 4, 5], diff: 3, hue: 40, unlock: 6, at: '放課後の部室から始まる夢の歌' },
  { id: 'natsu',  t: '夏空リバーブ',         bpm: 135, bars: 8, key: 40, prog: [0, 4, 5, 3, 0, 4, 5, 3], drum: 'shuffle', gtr: 'strum', lead: [4, 2, 4, 5, 7, 5, 4, 2], diff: 2, hue: 190, unlock: 3, at: '入道雲と海風のサマーロック' },
  { id: 'himawari', t: 'ひまわりロックンロール', bpm: 170, bars: 9, key: 45, prog: [0, 0, 3, 4, 0, 0, 3, 4, 0], drum: 'punk', gtr: 'power', lead: [7, 5, 4, 5, 7, 9, 7, 5], diff: 3, hue: 50, unlock: 12, at: '太陽に向かって叫ぶ全力ロックンロール' },
  { id: 'namida', t: '涙のチューニング',     bpm: 110, bars: 7, key: 38, prog: [0, 3, 5, 0, 3, 4, 0], drum: 'half', gtr: 'arp', lead: [4, 5, 4, 2, 0, 2, 4, 2], diff: 2, hue: 250, unlock: 18, at: 'うまくいかない夜に音を合わせ直す歌' },
  { id: 'last',   t: 'ラストコーラスまで',   bpm: 145, bars: 8, key: 43, prog: [0, 5, 3, 4, 0, 5, 3, 4], drum: 'rock', gtr: 'power', lead: [4, 7, 9, 7, 5, 4, 5, 7], diff: 4, hue: 10, unlock: 27, at: '最後の一音まで鳴らし切る決意の歌' },
  { id: 'ame',    t: '雨上がりのユニゾン',   bpm: 120, bars: 8, key: 42, prog: [0, 3, 0, 4, 0, 3, 5, 4], drum: 'rock', gtr: 'strum', lead: [2, 4, 5, 4, 2, 4, 7, 5], diff: 2, hue: 160, unlock: 15, at: '雨上がり、声と音が重なる瞬間の歌' },
  { id: 'bunka',  t: '文化祭ファンファーレ', bpm: 175, bars: 9, key: 40, prog: [0, 5, 7, 0, 0, 5, 7, 0, 0], drum: 'punk', gtr: 'power', lead: [7, 7, 9, 7, 5, 7, 4, 5], diff: 3, hue: 20, unlock: 6, at: '文化祭の体育館を揺らすお祭りパンク' },
  { id: 'ryusei', t: '流星ギターソロ',       bpm: 138, bars: 8, key: 40, prog: [0, 0, 3, 5, 0, 0, 3, 7], drum: 'rock', gtr: 'power', lead: [9, 7, 5, 4, 5, 7, 9, 12], diff: 4, hue: 270, unlock: 24, at: '夜空を駆けるギターソロが主役のハードロック' },
  { id: 'mirai',  t: '君と鳴らす未来',       bpm: 152, bars: 8, key: 43, prog: [0, 4, 5, 3, 0, 4, 5, 0], drum: 'rock', gtr: 'power', lead: [4, 5, 7, 9, 7, 5, 7, 9], diff: 5, hue: 340, unlock: 30, at: '仲間と未来へ鳴らす、最高潮のアンセム' }
];
var SONG = {}; SONGS.forEach(function (s) { SONG[s.id] = s; });
/* Geminiの音楽生成に貼る指示文は tools/make_song_prompts.py が store/gemini_music_prompts.md に出力する */

var Songs = (function () {
  var FILES = window.SONG_FILES || {}; // {id:{audio:'audio/xx.m4a', notes:[秒...], dur:秒, big:[秒...]}}
  var bufCache = {};
  var PAT = { // 8分音符8個/小節。x=譜面のノーツ
    1: ['x...x...', 'x...x.x.', 'x.x.x...', 'x...x..x'],
    2: ['x.x.x.x.', 'x...x.xx', 'x.x...x.', 'x..xx.x.'],
    3: ['x.xxx.x.', 'xx.xx.x.', 'x.x.xxx.', 'xx.x.xx.'],
    4: ['xxx.xx.x', 'x.xxxx.x', 'xx.xxxx.', 'xxxx.xx.'],
    5: ['xxxxxx.x', 'xx.xxxxx', 'xxx.xxxx', 'xxxxxxxx']
  };
  function seedRand(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return function () { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; }; }
  function spb(s) { return 60 / s.bpm; }
  function leadIn(s) { return spb(s) * 4; } // 1小節のカウントイン
  function dur(s) { return leadIn(s) + s.bars * 4 * spb(s) + spb(s) * 0.5; }
  /* 内蔵曲の譜面（秒）。最終小節はフィルで密に */
  function chartOf(s) {
    var r = seedRand(s.id), out = [], big = [], b = spb(s), base = leadIn(s);
    var d = Math.min(5, s.diff);
    for (var bar = 0; bar < s.bars; bar++) {
      var dd = d; if (bar >= s.bars - 2) dd = Math.min(5, d + 1);
      if (bar === 0 && d >= 2) dd = d - 1;
      var pats = PAT[dd], p = pats[Math.floor(r() * pats.length)];
      if (bar === s.bars - 1) p = 'x.x.xxxx';
      for (var i = 0; i < 8; i++) if (p.charAt(i) === 'x') out.push(+(base + (bar * 4 + i / 2) * b).toFixed(4));
      if (bar % 4 === 0) big.push(+(base + bar * 4 * b).toFixed(4));
    }
    return { notes: out, big: big, dur: dur(s) };
  }
  function get(id) {
    var s = SONG[id], f = FILES[id];
    if (f && f.notes && f.notes.length) return { song: s, file: f, chart: { notes: f.notes, big: f.big || [], dur: f.dur || 16, bpm: f.bpm || s.bpm } };
    return { song: s, file: null, chart: chartOf(s) };
  }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];
  /* ---- 合成バンド ---- */
  function makeDist(c, amt) { var n = 256, cv = new Float32Array(n); for (var i = 0; i < n; i++) { var x = i * 2 / n - 1; cv[i] = Math.tanh(x * amt); } var w = c.createWaveShaper(); w.curve = cv; w.oversample = '2x'; return w; }
  var GTR = { // ギターごとの音色（見た目だけでなく音もほんの少し変わる）
    strat: { f: 3400, q: 0.8, amt: 4, det: 6, wave: 'sawtooth' },
    tele: { f: 4600, q: 1.2, amt: 3, det: 3, wave: 'sawtooth' },
    lespaul: { f: 2400, q: 0.7, amt: 7, det: 8, wave: 'sawtooth' },
    mockingbird: { f: 3000, q: 1.6, amt: 6, det: 10, wave: 'square' }
  };
  function schedule(c, out, s, t0, gtrType) {
    var b = spb(s), base = t0 + leadIn(s), g = GTR[gtrType] || GTR.strat, nodes = [];
    function env(node, t, a, d, peak) { node.gain.setValueAtTime(0.0001, t); node.gain.exponentialRampToValueAtTime(peak, t + a); node.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
    function kick(t) { var o = c.createOscillator(), gn = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); env(gn, t, 0.004, 0.2, 0.9); o.connect(gn); gn.connect(out); o.start(t); o.stop(t + 0.3); }
    function nz(t, d, hp, peak, type) { var len = Math.floor(c.sampleRate * d), buf = c.createBuffer(1, len, c.sampleRate), a = buf.getChannelData(0); for (var i = 0; i < len; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / len); var sr = c.createBufferSource(); sr.buffer = buf; var f = c.createBiquadFilter(); f.type = type || 'highpass'; f.frequency.value = hp; var gn = c.createGain(); gn.gain.value = peak; sr.connect(f); f.connect(gn); gn.connect(out); sr.start(t); }
    function snare(t) { nz(t, 0.16, 1500, 0.55); var o = c.createOscillator(), gn = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.08); env(gn, t, 0.002, 0.1, 0.5); o.connect(gn); gn.connect(out); o.start(t); o.stop(t + 0.15); }
    function hat(t, open) { nz(t, open ? 0.2 : 0.05, 7000, open ? 0.22 : 0.16); }
    function crash(t) { nz(t, 1.2, 4000, 0.4); }
    function bass(t, m, d) { var o = c.createOscillator(), o2 = c.createOscillator(), gn = c.createGain(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = hz(m - 12); o2.frequency.value = hz(m - 24); env(gn, t, 0.006, d, 0.5); o.connect(gn); o2.connect(gn); gn.connect(out); o.start(t); o2.start(t); o.stop(t + d + 0.05); o2.stop(t + d + 0.05); }
    var dist = makeDist(c, g.amt), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = g.f; lp.Q.value = g.q; var gmix = c.createGain(); gmix.gain.value = 0.2; dist.connect(lp); lp.connect(gmix); gmix.connect(out); nodes.push(dist, lp, gmix);
    function chord(t, m, d, st) { [0, 7, 12].forEach(function (iv, k) { [-g.det, g.det].forEach(function (dt) { var o = c.createOscillator(), gn = c.createGain(); o.type = g.wave; o.frequency.value = hz(m + iv + (k === 2 ? 0 : 0)); o.detune.value = dt; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(st ? 0.6 : 0.45, t + 0.005); gn.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(gn); gn.connect(dist); o.start(t); o.stop(t + d + 0.05); }); }); }
    function pluck(t, m, d) { var o = c.createOscillator(), gn = c.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(m + 12); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.5, t + 0.004); gn.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(gn); gn.connect(dist); o.start(t); o.stop(t + d + 0.05); }
    function lead(t, m, d) { var o = c.createOscillator(), o2 = c.createOscillator(), lf = c.createOscillator(), lg = c.createGain(), gn = c.createGain(), bp = c.createBiquadFilter(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = hz(m); o2.frequency.value = hz(m + 12); lf.frequency.value = 5.5; lg.gain.value = 5; lf.connect(lg); lg.connect(o.detune); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.8; gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(0.34, t + 0.03); gn.gain.setValueAtTime(0.34, t + d * 0.7); gn.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(bp); o2.connect(bp); bp.connect(gn); gn.connect(out); o.start(t); o2.start(t); lf.start(t); o.stop(t + d + 0.05); o2.stop(t + d + 0.05); lf.stop(t + d + 0.05); }
    // カウントイン（スティック）
    for (var i = 0; i < 4; i++) nz(t0 + i * b, 0.03, 3500, 0.5, 'bandpass');
    for (var bar = 0; bar < s.bars; bar++) {
      var root = s.key + MAJ[s.prog[bar % s.prog.length] % MAJ.length], bt = base + bar * 4 * b;
      if (bar === 0 || bar === 4) crash(bt);
      for (var e = 0; e < 8; e++) {
        var t = bt + e * b / 2;
        // ドラム
        if (s.drum === 'rock') { if (e % 4 === 0 || (e === 6 && bar % 2)) kick(t); if (e === 2 || e === 6) snare(t); hat(t, e === 7); }
        else if (s.drum === 'punk') { if (e % 2 === 0 && e !== 2 && e !== 6) kick(t); if (e === 2 || e === 6) snare(t); hat(t, false); if (e % 2) hat(t + 0.001, false); }
        else if (s.drum === 'shuffle') { if (e === 0 || e === 3 || e === 4) kick(t); if (e === 2 || e === 6) snare(t); hat(t, e % 3 === 2); }
        else { if (e === 0 || e === 5) kick(t); if (e === 4) snare(t); if (e % 2 === 0) hat(t, false); }
        // ベース
        bass(t, root, b * 0.45);
        // ギター
        if (s.gtr === 'power') { if (e % 2 === 0 || e === 7) chord(t, root + 12, b * 0.42, e === 0); }
        else if (s.gtr === 'strum') { if (e === 0 || e === 3 || e === 4 || e === 6 || e === 7) chord(t, root + 12, b * 0.4, e === 0); }
        else { pluck(t, root + [0, 7, 12, 7, 4, 7, 12, 7][e] , b * 0.5); }
        // リード（歌）
        if (bar >= 1 && e % 2 === 0) { var li = (bar * 4 + e / 2) % s.lead.length; if ((bar + e) % 5 !== 4) lead(t, s.key + 12 + MAJ[Math.min(s.lead[li], 9)] + (s.lead[li] >= 7 ? 0 : 0), b * 0.9); }
      }
    }
    crash(base + s.bars * 4 * b); chord(base + s.bars * 4 * b, s.key + 12, b * 1.4, true); kick(base + s.bars * 4 * b);
    return nodes;
  }
  function loadBuf(c, id) {
    var f = FILES[id]; if (!f) return Promise.resolve(null);
    if (bufCache[id]) return Promise.resolve(bufCache[id]);
    return fetch(f.audio).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return new Promise(function (res, rej) { c.decodeAudioData(ab, res, rej); }); }).then(function (b) { bufCache[id] = b; return b; }).catch(function () { return null; });
  }
  /* 再生開始：ctx, out(出力ノード), id, gtr → {startAt, stop()} 。startAtはctx時間での曲の頭(カウントイン開始) */
  function start(c, out, id, gtrType, delay) {
    var g = get(id), t0 = c.currentTime + (delay || 0.6), stopFns = [];
    return loadBuf(c, id).then(function (buf) {
      t0 = Math.max(t0, c.currentTime + 0.3);
      if (buf && g.file) { var src = c.createBufferSource(); src.buffer = buf; var gn = c.createGain(); gn.gain.value = 1.0; src.connect(gn); gn.connect(out); src.start(t0 + (g.file.lead || 0)); stopFns.push(function () { try { src.stop(); } catch (e) {} }); }
      else if (c) { schedule(c, out, g.song, t0, gtrType); }
      var useFile = !!(buf && g.file), chart = useFile ? g.chart : (g.file ? chartOf(g.song) : g.chart);
      return { startAt: t0, chart: chart, song: g.song, fromFile: useFile, stop: function () { stopFns.forEach(function (f) { f(); }); } };
    });
  }
  return { get: get, start: start, dur: dur, chartOf: chartOf, spb: spb, leadIn: leadIn };
})();
function songUnlocked(s, m) { return m >= s.unlock; }
