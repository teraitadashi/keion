/* ===== ライブ（リズムゲーム）＝ 曲に合わせて「一箇所」をタップ ＋ バンド演奏・観客の映像を頻繁に切り替えるライブ演出 =====
   Live.run({title, songs:[id...], venue, kind}) → Promise<{acc, songs:[...], aborted}>
   ・画面の上：ライブ映像（ギター・ボーカル／ベース／ドラム／全景／観客／照明／応援するヒロイン）。ビートごとに切り替わる
   ・画面の下：レーン。合わせるバーが上から落ちてくるので、下の丸いターゲットに重なった瞬間にタップ */
var Live = (function () {
  var WIN = { perfect: 0.05, great: 0.095, good: 0.145 }; // 秒（バンド力で少し広がる）
  var running = false, cfgNow = null;
  function qs(i) { return document.getElementById(i); }
  function build() {
    var r = qs('live'); if (r.firstChild) return;
    r.innerHTML = '<div class="lv" id="lvA"></div><div class="lv" id="lvB"></div><div id="lvFx"></div><div id="lvVig"></div><canvas id="lvC"></canvas>' +
      '<div id="lvTop"><div class="lvT" id="lvTitle"></div><div class="lvScore" id="lvScore">0</div></div>' +
      '<div id="lvTen"><i id="lvTenI"></i><span>観客のノリ</span></div>' +
      '<div id="lvCombo"></div><div id="lvJ"></div><div id="lvShout"></div>' +
      '<div id="lvCard"></div><button id="lvQuit" aria-label="やめる">✕</button>';
  }
  function Session(cfg) {
    this.cfg = cfg; this.q = []; this.cur = 0; this.shown = 0; this.recent = []; this.beat = -1; this.lastKind = ''; this.tension = 0.25; this.combo = 0; this.maxCombo = 0;
    this.stat = { perfect: 0, great: 0, good: 0, miss: 0 }; this.pts = 0; this.n = 0; this.wsum = 0;
  }
  /* ---- ライブ映像の選び方 ---- */
  function pickView(se, song, level, fever) {
    var c = se.cfg, gt = c.gtr || 'strat', r = Math.random, tk = se.tension;
    var kinds;
    if (fever) kinds = ['fever', 'hero', 'wide', 'crowd'];
    else kinds = ['hero', 'hero', 'wide', 'wide', 'bass', 'drum', 'crowd', 'crowd', 'lights'];
    if (c.girl && Art.has && (r() < 0.16 || (tk > 0.6 && r() < 0.12))) kinds = ['fan'];
    var k = kinds[Math.floor(r() * kinds.length)], tries = 0;
    while ((k === se.lastKind || se.recent.indexOf(k) >= 0 && r() < 0.6) && tries++ < 6) k = kinds[Math.floor(r() * kinds.length)];
    var lvl = tk > 0.72 ? 'high' : tk > 0.4 ? 'mid' : 'low', v = { kind: k, gtr: gt, energy: tk, hue: (song.hue + Math.floor(r() * 80) - 20 + 360) % 360, seed: Math.floor(r() * 1e6), n: 1 + Math.floor(r() * 3), level: lvl };
    if (k === 'hero') v.pose = ['play', 'sing', 'jump', 'solo', 'smile'][Math.floor(r() * 5)];
    if (k === 'bass') { v.who = c.bass || 'nagi'; v.n = 1 + Math.floor(r() * 2); }
    if (k === 'drum') { v.who = c.drum || 'mahiru'; v.n = 1 + Math.floor(r() * 2); }
    if (k === 'fan') { v.girl = c.girl; v.n = 1 + Math.floor(r() * 2); }
    if (k === 'fever') v.n = 1 + Math.floor(r() * 2);
    if (k === 'crowd') v.n = 1 + Math.floor(r() * 2);
    if (k === 'lights') v.n = 1 + Math.floor(r() * 3);
    se.lastKind = k; se.recent.push(k); if (se.recent.length > 3) se.recent.shift();
    return v;
  }
  function showShot(se, v, anim) {
    var layers = [qs('lvA'), qs('lvB')]; se.shown = 1 - se.shown; var nxt = layers[se.shown], prv = layers[1 - se.shown];
    nxt.style.backgroundImage = 'url("' + Art.liveShot(v) + '")';
    nxt.className = 'lv on z' + (1 + Math.floor(Math.random() * 4)); prv.className = 'lv out';
    if (anim === 'cut') { prv.className = 'lv'; }
    setTimeout(function () { if (prv.className === 'lv out') prv.className = 'lv'; }, 360);
  }
  function flash(hue, a) { var f = qs('lvFx'); f.style.background = 'radial-gradient(circle at 50% 40%, hsla(' + hue + ',100%,80%,' + a + '), rgba(255,255,255,0) 70%)'; f.classList.remove('f'); void f.offsetWidth; f.classList.add('f'); }
  function popJ(txt, cls) { var j = qs('lvJ'); j.textContent = txt; j.className = 'j ' + cls; void j.offsetWidth; j.classList.add('go'); }
  function shout(txt, ms) { var s = qs('lvShout'); s.textContent = txt; s.classList.add('on'); clearTimeout(s._t); s._t = setTimeout(function () { s.classList.remove('on'); }, ms || 900); }
  var SHOUTS = ['いくぞーーっ！', 'ついてこい！', 'まだまだぁ！', '声出せーー！', 'ラスサビ行くよ！', '最高だ！', 'もっと！もっと！', '全員ジャンプ！'];
  function playSong(se, id) {
    return new Promise(function (resolve) {
      var c = cfgNow, song = SONG[id], gtr = c.gtr || 'strat', ctx = SND.ctx(), out = SND.dest(), cv = qs('lvC'), g = cv.getContext('2d');
      var W = cv.width = Math.round(innerWidth * Math.min(2, devicePixelRatio || 1)), H = cv.height = Math.round(innerHeight * Math.min(2, devicePixelRatio || 1)), K = W / innerWidth;
      var assist = c.assist || 0, win = { perfect: WIN.perfect + assist * 0.012, great: WIN.great + assist * 0.02, good: WIN.good + assist * 0.025 };
      var stat = { perfect: 0, great: 0, good: 0, miss: 0 }, N = 0, pts = 0, wsum = 0, combo = 0, maxCombo = 0, tension = se.tension, notes = [], off = (CFG.offset || 0) / 1000;
      var ts = window.__ts || 1, startPerf = 0, chart, spb = 60 / song.bpm, leadIn = spb * 4, ended = false, lastBeat = -1, fromFile = false, shownFever = -1;
      var card = qs('lvCard'), sc = qs('lvScore'), cb = qs('lvCombo'), ti = qs('lvTenI'), pending = null;
      qs('lvTitle').textContent = '♪ ' + song.t; sc.textContent = '0'; cb.textContent = ''; ti.style.width = (tension * 100) + '%';
      function done(aborted) {
        if (ended) return; ended = true; cancelAnimationFrame(raf); document.removeEventListener('pointerdown', onTap, true);
        if (pending && pending.stop) pending.stop();
        var acc = N ? wsum / N : 0; se.tension = tension; resolve({ id: id, acc: acc, stat: stat, maxCombo: maxCombo, n: N, aborted: !!aborted, score: Math.round(acc * 100), fromFile: fromFile });
      }
      qs('lvQuit').onclick = function (e) { e.stopPropagation(); if (ended) return; if (window.__auto) return; UI.confirm('ライブをやめる？', 'ここでやめるとこの曲は0点になります。', 'やめる', 'つづける').then(function (y) { if (y) done(true); }); };
      // 準備カード（最初のタップで音が出せるようになる）
      card.innerHTML = '<div class="cd1">♪ ' + esc(song.t) + '</div><div class="cd2">' + esc(song.at) + '</div><div class="cd3">難易度 ' + '★'.repeat(song.diff) + '☆'.repeat(5 - song.diff) + '</div><div class="cd4">タップしてスタート</div><div class="cd5">下の丸いターゲットに、バーが重なった瞬間にタップ！</div>';
      card.className = 'on';
      var started = false;
      function begin() {
        if (started) return; started = true; card.className = ''; SND.unlock();
        var ctx2 = SND.ctx(), out2 = SND.dest();
        var p = ctx2 ? Songs.start(ctx2, out2, id, gtr, 0.35) : Promise.resolve({ startAt: 0.35, chart: Songs.get(id).chart, song: song, stop: function () {} });
        p.then(function (pl) {
          pending = pl; chart = pl.chart; fromFile = pl.fromFile; if (fromFile) { spb = 60 / (chart.bpm || song.bpm); leadIn = 0; }
          var now0 = performance.now(), ct0 = ctx2 ? ctx2.currentTime : 0, lat = ctx2 && ctx2.outputLatency ? ctx2.outputLatency : (ctx2 && ctx2.baseLatency ? ctx2.baseLatency : 0);
          startPerf = now0 + (pl.startAt - ct0) * 1000 + lat * 1000;
          notes = chart.notes.map(function (t, i) { return { t: t, i: i, big: false, state: 0 }; });
          chart.big.forEach(function (bt) { notes.forEach(function (nn) { if (Math.abs(nn.t - bt) < 0.001) nn.big = true; }); });
          N = notes.length; notes.forEach(function (n) { if (n.big) N += 0; });
          raf = requestAnimationFrame(frame);
          // 最初の映像
          showShot(se, { kind: 'wide', gtr: gtr, n: 1, energy: tension, hue: song.hue, seed: 7, level: 'low' }, 'cut');
        });
      }
      function songT() { return (performance.now() - startPerf) / 1000 * ts; }
      function judge(t0) {
        var t = (typeof t0 === 'number' ? (t0 - startPerf) / 1000 * ts : songT()) - off, best = null, bd = 9;
        for (var i = 0; i < notes.length; i++) { var n = notes[i]; if (n.state) continue; var d = Math.abs(n.t - t); if (d < bd) { bd = d; best = n; } if (n.t - t > 0.3) break; }
        if (!best || bd > win.good) { return; }
        var k = bd <= win.perfect ? 'perfect' : bd <= win.great ? 'great' : 'good';
        best.state = k; stat[k]++; combo++; if (combo > maxCombo) maxCombo = combo; var w = k === 'perfect' ? 1 : k === 'great' ? 0.75 : 0.45; wsum += w;
        pts += Math.round(w * 1000 * (1 + Math.min(combo, 50) / 50)); sc.textContent = pts;
        tension = Math.min(1, tension + (k === 'perfect' ? 0.045 : k === 'great' ? 0.035 : 0.02)); ti.style.width = (tension * 100) + '%';
        popJ(k === 'perfect' ? 'PERFECT!!' : k === 'great' ? 'GREAT!' : 'GOOD', k);
        cb.textContent = combo >= 2 ? combo + ' COMBO' : ''; cb.classList.remove('b'); void cb.offsetWidth; cb.classList.add('b');
        SND.tap(); if (k === 'perfect') SND.perfect(); Platform.haptic('light');
        qs('lvA').parentNode.classList.remove('pulse'); void qs('lvA').offsetWidth; qs('lvA').parentNode.classList.add('pulse');
        best.hitAt = t; best.fx = 1;
        if (combo > 0 && combo % 10 === 0 && shownFever !== combo) { shownFever = combo; var v = pickView(se, song, 0, true); showShot(se, v); flash(song.hue, 0.7); shout(SHOUTS[Math.floor(Math.random() * SHOUTS.length)], 900); }
      }
      function onTap(ev) {
        if (ended) return; var tg = ev.target; if (tg && tg.id === 'lvQuit') return;
        ev.preventDefault();
        if (!started) { begin(); return; }
        if (!startPerf) return;
        judge(ev.timeStamp > 1e9 ? performance.now() : (typeof ev.timeStamp === 'number' && ev.timeStamp > 0 ? ev.timeStamp : performance.now()));
      }
      document.addEventListener('pointerdown', onTap, true);
      window.__liveTap = function () { onTap({ target: {}, preventDefault: function () {}, timeStamp: performance.now() }); };
      window.__liveJudgeNow = function (dt) { judge(performance.now() + (dt || 0) * 1000 / ts); };
      window.__liveNotes = function () { return notes; }; window.__liveT = songT;
      var raf = 0;
      function frame() {
        if (ended) return;
        var t = songT(), hitY = H * 0.8, topY = H * 0.46, app = 1.7 - (CFG.noteSpeed || 0) * 0.2, i;
        // ミス判定
        for (i = 0; i < notes.length; i++) { var n = notes[i]; if (!n.state && t - off - n.t > win.good + 0.02) { n.state = 'miss'; stat.miss++; combo = 0; cb.textContent = ''; tension = Math.max(0, tension - 0.11); ti.style.width = (tension * 100) + '%'; popJ('MISS', 'miss'); SND.miss(); } }
        // ビートで映像切替
        var bt = Math.floor((t - leadIn) / spb);
        if (t >= 0 && bt !== lastBeat) {
          lastBeat = bt;
          if (t < leadIn) { var cn = Math.floor(t / spb) + 1; if (cn >= 1 && cn <= 4) { shout(['ワン！', 'ツー！', 'スリー！', 'フォー！'][cn - 1], spb * 900); } }
          else if (bt >= 0 && bt % 2 === 0) { showShot(se, pickView(se, song, 0, false)); if (bt % 4 === 0) flash(song.hue + 30, 0.28 + tension * 0.3); }
          if (bt > 0 && bt === Math.floor(song.bars * 4 * 0.5) ) shout('サビいくよ！', 900);
        }
        // 描画
        g.clearRect(0, 0, W, H);
        var cx = W / 2, near = W * 0.54, far = W * 0.2;
        // レーン
        g.save(); var lg = g.createLinearGradient(0, topY, 0, H); lg.addColorStop(0, 'rgba(10,6,30,0)'); lg.addColorStop(0.35, 'rgba(10,6,30,.55)'); lg.addColorStop(1, 'rgba(10,6,30,.82)'); g.fillStyle = lg; g.beginPath(); g.moveTo(cx - far / 2, topY); g.lineTo(cx + far / 2, topY); g.lineTo(cx + near * 0.62, H); g.lineTo(cx - near * 0.62, H); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2 * K; g.beginPath(); g.moveTo(cx - far / 2, topY); g.lineTo(cx - near * 0.62, H); g.moveTo(cx + far / 2, topY); g.lineTo(cx + near * 0.62, H); g.stroke(); g.restore();
        // 拍の線
        for (i = 0; i < 14; i++) { var bl = Math.ceil((t - 0.2) / spb) + i, tt = bl * spb, p = (tt - t) / app; if (p < 0 || p > 1) continue; var y = hitY - p * (hitY - topY), ww = far + (near - far) * (1 - p); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(cx - ww / 2, y, ww, 2 * K); }
        // ノーツ
        for (i = notes.length - 1; i >= 0; i--) {
          var n2 = notes[i], p2 = (n2.t - (t - off)) / app;
          if (n2.state && n2.state !== 'miss') { if (n2.fx && t - off - n2.t < 0.4) { var fr = Math.min(1, (t - n2.hitAt - 0 ) / 0.4 + 0.0); g.save(); g.globalAlpha = 1 - fr; g.strokeStyle = n2.state === 'perfect' ? '#ffe45a' : n2.state === 'great' ? '#7affb0' : '#8ac8ff'; g.lineWidth = 5 * K; g.beginPath(); g.arc(cx, hitY, 44 * K + fr * 70 * K, 0, 7); g.stroke(); g.restore(); } continue; }
          if (p2 > 1.05 || p2 < -0.2) continue; var y2 = hitY - p2 * (hitY - topY), w2 = far + (near - far) * (1 - Math.max(0, p2)), h2 = (14 + (1 - Math.max(0, p2)) * 16) * K;
          g.save(); if (n2.state === 'miss') g.globalAlpha = 0.28; var bg2 = g.createLinearGradient(0, y2 - h2, 0, y2 + h2); var hu = n2.big ? '#ff7ac8' : '#5ad2ff'; bg2.addColorStop(0, '#ffffff'); bg2.addColorStop(0.5, hu); bg2.addColorStop(1, '#2a3a9a'); g.fillStyle = bg2; g.shadowColor = hu; g.shadowBlur = 16 * K; var rr = h2; g.beginPath(); g.moveTo(cx - w2 * 0.5 + rr, y2 - h2 * 0.5); g.lineTo(cx + w2 * 0.5 - rr, y2 - h2 * 0.5); g.quadraticCurveTo(cx + w2 * 0.5, y2 - h2 * 0.5, cx + w2 * 0.5, y2); g.quadraticCurveTo(cx + w2 * 0.5, y2 + h2 * 0.5, cx + w2 * 0.5 - rr, y2 + h2 * 0.5); g.lineTo(cx - w2 * 0.5 + rr, y2 + h2 * 0.5); g.quadraticCurveTo(cx - w2 * 0.5, y2 + h2 * 0.5, cx - w2 * 0.5, y2); g.quadraticCurveTo(cx - w2 * 0.5, y2 - h2 * 0.5, cx - w2 * 0.5 + rr, y2 - h2 * 0.5); g.fill(); g.restore();
        }
        // ターゲット（ここをタップ）
        var pulse = 1 + 0.05 * Math.sin(t * Math.PI * 2 / spb), R = 46 * K * pulse;
        g.save(); g.shadowColor = '#7a5aff'; g.shadowBlur = 30 * K; g.lineWidth = 8 * K; g.strokeStyle = 'rgba(255,255,255,.95)'; g.fillStyle = 'rgba(122,90,255,.25)'; g.beginPath(); g.arc(cx, hitY, R, 0, 7); g.fill(); g.stroke(); g.restore();
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3 * K; g.beginPath(); g.moveTo(cx - near * 0.62, hitY); g.lineTo(cx + near * 0.62, hitY); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.9)'; g.font = 'bold ' + 14 * K + 'px sans-serif'; g.textAlign = 'center'; g.fillText('TAP', cx, hitY + 5 * K);
        // 終了
        if (chart && t > chart.dur + 0.4) { done(false); return; }
        raf = requestAnimationFrame(frame);
      }
      if (window.__auto) { setTimeout(begin, 0); }
    });
  }
  function resultCard(se, r) {
    return new Promise(function (resolve) {
      var card = qs('lvCard'), grade = r.acc >= 0.9 ? 'S' : r.acc >= 0.8 ? 'A' : r.acc >= 0.65 ? 'B' : r.acc >= 0.5 ? 'C' : 'D';
      card.innerHTML = '<div class="cd1">♪ ' + esc(SONG[r.id].t) + '</div><div class="grade g' + grade + '">' + grade + '</div><div class="cd3">PERFECT ' + r.stat.perfect + '　GREAT ' + r.stat.great + '　GOOD ' + r.stat.good + '　MISS ' + r.stat.miss + '</div><div class="cd3">最大コンボ ' + r.maxCombo + '</div><div class="cd4">タップでつづける</div>';
      card.className = 'on res'; if (grade !== 'D') SND.fanfare();
      showShot(se, { kind: grade === 'S' || grade === 'A' ? 'fever' : 'crowd', gtr: cfgNow.gtr, energy: 0.8, hue: SONG[r.id].hue, seed: 5, n: 1, level: 'high' });
      flash(SONG[r.id].hue, 0.8);
      var go = function () { card.removeEventListener('pointerdown', go); card.className = ''; resolve(grade); };
      if (window.__auto) { setTimeout(go, 0); return; }
      setTimeout(function () { card.addEventListener('pointerdown', go); }, 500);
    });
  }
  /* メイン：1曲または複数曲を続けて演奏 */
  function run(cfg) {
    cfgNow = cfg; build(); var tt = document.getElementById('toast'); if (tt) tt.className = ''; var root = qs('live'); root.classList.add('on'); SND.stopBgm(); UI.hideMsg(); UI.hud(false);
    var se = new Session(cfg), results = [], i = 0;
    root.dataset.hue = '';
    return new Promise(function (resolve) {
      function next() {
        if (i >= cfg.songs.length) { finish(); return; }
        playSong(se, cfg.songs[i]).then(function (r) {
          results.push(r); i++;
          if (r.aborted) { finish(true); return; }
          resultCard(se, r).then(function () { next(); });
        });
      }
      function finish(ab) {
        root.classList.remove('on'); qs('lvA').className = 'lv'; qs('lvB').className = 'lv'; qs('lvCard').className = '';
        var tot = 0, nn = 0; results.forEach(function (r) { tot += r.acc; nn++; });
        UI.hud(true); SND.refresh();
        resolve({ songs: results, acc: nn ? tot / Math.max(1, cfg.songs.length) : 0, aborted: !!ab, grade: tot / Math.max(1, cfg.songs.length) >= 0.9 ? 'S' : tot / Math.max(1, cfg.songs.length) >= 0.8 ? 'A' : tot / Math.max(1, cfg.songs.length) >= 0.65 ? 'B' : tot / Math.max(1, cfg.songs.length) >= 0.5 ? 'C' : 'D' });
      }
      next();
    });
  }
  return { run: run };
})();
