/* ===== 画像：Sparkで作った画像（img/*.webp）があればそれを使い、無ければ簡易イラストを描く ===== */
var Art = (function () {
  var LIST = {}; (window.IMG_LIST || []).forEach(function (n) { LIST[n] = 1; });
  function url(n) { if (window.IMG_DATA && IMG_DATA[n]) return IMG_DATA[n]; return LIST[n] ? 'img/' + n + '.webp' : null; }
  function has(n) { return !!LIST[n]; }
  var EXPR_FALL = { laugh: ['smile'], wink: ['smile'], surprise: ['normal'], angry: ['normal'], cry: ['sad'], shy: ['smile'], sad: ['normal'], smile: ['normal'], normal: [] };
  var OUTFITS = { // 簡易イラスト用の服の色 [上, アクセント]
    uniform: { all: ['#1f5a40', '#e0303a'] },
    casual: { hinata: ['#ffffff', '#ff8fa8'], nagi: ['#1a1a24', '#8aa0d8'], mahiru: ['#ffd23a', '#2e86ff'], koharu: ['#ffe6d0', '#c8a07a'], shizuku: ['#2a3a7a', '#ffffff'], kotori: ['#ffe9a0', '#ff7aa8'] },
    swim: { hinata: ['#ff6a8a', '#ffffff'], nagi: ['#1a2a5a', '#ffffff'], mahiru: ['#2e86ff', '#ffd23a'], koharu: ['#ffb08a', '#ffffff'], shizuku: ['#e0303a', '#ffffff'], kotori: ['#ffd45a', '#ff7aa8'] },
    yukata: { hinata: ['#ffb6c8', '#e0303a'], nagi: ['#1a2a5a', '#c8d0ff'], mahiru: ['#ff8a3a', '#2e86ff'], koharu: ['#fff0e0', '#ff8aa0'], shizuku: ['#2a1a4a', '#ff5a8a'], kotori: ['#ffe36b', '#ff7aa8'] },
    winter: { hinata: ['#c8303a', '#ffffff'], nagi: ['#222a3a', '#8aa0d8'], mahiru: ['#2e6adf', '#ffffff'], koharu: ['#e8d0b0', '#ffb0c0'], shizuku: ['#f0f0f8', '#3a64c8'], kotori: ['#ffd45a', '#8a5a3a'] },
    stage: { hinata: ['#ff5a8a', '#ffe36b'], nagi: ['#1a1a2a', '#8aa0d8'], mahiru: ['#2e86ff', '#ffffff'], koharu: ['#ffd0a0', '#ffffff'], shizuku: ['#c8202a', '#1a1a1a'], kotori: ['#ffd45a', '#ffffff'] }
  };
  function hex(c) { return c; }
  function shade(c, k) { c = String(c).replace('#', ''); var r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16); return 'rgb(' + clamp(Math.round(r * k), 0, 255) + ',' + clamp(Math.round(g * k), 0, 255) + ',' + clamp(Math.round(b * k), 0, 255) + ')'; }
  /* 簡易立ち絵（バストアップ） */
  function drawPortrait(id, expr, outfit) {
    var c = CH[id] || CH.mob, W = 400, H = 560, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d');
    var male = !!c.male, cx = W / 2, hy = male ? 175 : 185, hr = male ? 78 : 74, hair = c.hair || '#222', skin = c.skin || '#f5dcc6', st = c.hairStyle;
    var rival = id === 'shizuku' && (outfit === 'uniform' || !outfit);
    g.fillStyle = hair;
    if (!male) {
      if (st === 'long' || st === 'wave' || st === 'half') { var L = st === 'wave' ? 190 : st === 'half' ? 170 : 270; g.beginPath(); g.moveTo(cx - hr - 6, hy - 10); g.quadraticCurveTo(cx - hr - 34, hy + L * 0.8, cx - hr + 6, hy + L); g.lineTo(cx + hr - 6, hy + L); g.quadraticCurveTo(cx + hr + 34, hy + L * 0.8, cx + hr + 6, hy - 10); g.closePath(); g.fill(); }
      if (st === 'ponyhigh') { g.beginPath(); g.ellipse(cx + 18, hy - hr - 24, 26, 90, 0.25, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(cx + 10, hy - hr - 30); g.quadraticCurveTo(cx + 120, hy + 40, cx + 70, hy + 230); g.lineTo(cx + 40, hy + 200); g.quadraticCurveTo(cx + 70, hy + 40, cx + 10, hy - hr - 30); g.fill(); g.fillStyle = c.acc; g.beginPath(); g.arc(cx + 14, hy - hr - 20, 11, 0, Math.PI * 2); g.fill(); g.fillStyle = hair; }
      if (st === 'twin') { [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(cx + s * (hr + 28), hy + 50, 30, 110, s * 0.18, 0, Math.PI * 2); g.fill(); g.fillStyle = c.acc; g.beginPath(); g.arc(cx + s * (hr + 18), hy - 20, 11, 0, Math.PI * 2); g.fill(); g.fillStyle = hair; }); }
      if (st === 'short') { g.beginPath(); g.ellipse(cx, hy + 10, hr + 12, hr + 10, 0, 0, Math.PI * 2); g.fill(); }
    }
    var by = hy + hr + 28, pal = (OUTFITS[outfit] && (OUTFITS[outfit][id] || OUTFITS[outfit].all)) || OUTFITS.uniform.all;
    if (rival) pal = ['#f4f2ea', '#c8202a'];
    if (male) pal = rival ? pal : OUTFITS.uniform.all;
    function body(col) { g.fillStyle = col; g.beginPath(); g.moveTo(cx - 150, H); g.quadraticCurveTo(cx - 150, by + 20, cx - 60, by); g.lineTo(cx + 60, by); g.quadraticCurveTo(cx + 150, by + 20, cx + 150, H); g.closePath(); g.fill(); }
    g.fillStyle = shade(skin, 0.92); g.fillRect(cx - 20, hy + hr - 20, 40, 52);
    if (outfit === 'swim') {
      g.fillStyle = skin; g.beginPath(); g.moveTo(cx - 140, H); g.quadraticCurveTo(cx - 140, by + 20, cx - 60, by); g.lineTo(cx + 60, by); g.quadraticCurveTo(cx + 140, by + 20, cx + 140, H); g.closePath(); g.fill();
      g.fillStyle = pal[0]; g.beginPath(); g.moveTo(cx - 108, H); g.quadraticCurveTo(cx - 106, by + 60, cx - 64, by + 40); g.lineTo(cx + 64, by + 40); g.quadraticCurveTo(cx + 106, by + 60, cx + 108, H); g.closePath(); g.fill();
      g.strokeStyle = pal[1]; g.lineWidth = 8; g.beginPath(); g.moveTo(cx - 30, by + 6); g.lineTo(cx - 52, by + 44); g.moveTo(cx + 30, by + 6); g.lineTo(cx + 52, by + 44); g.stroke();
    } else if (outfit === 'yukata') {
      body(pal[0]); g.fillStyle = pal[1]; g.fillRect(cx - 150, by + 150, 300, 46); g.strokeStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.moveTo(cx - 40, by - 2); g.lineTo(cx + 12, by + 150); g.moveTo(cx + 40, by - 2); g.lineTo(cx - 12, by + 120); g.stroke();
      for (var k = 0; k < 9; k++) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(cx - 120 + (k * 37) % 240, by + 40 + (k * 53) % 260, 9, 0, Math.PI * 2); g.fill(); }
    } else if (outfit === 'stage') {
      body(pal[0]); g.fillStyle = pal[1]; g.fillRect(cx - 150, by + 4, 300, 12); g.fillRect(cx - 10, by, 20, 200); for (var q = 0; q < 6; q++) { g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(cx - 110 + q * 44, by + 60 + (q % 2) * 40, 5, 0, Math.PI * 2); g.fill(); }
    } else if (outfit === 'casual' || outfit === 'winter') {
      body(pal[0]); g.fillStyle = pal[1]; g.beginPath(); g.moveTo(cx - 34, by); g.lineTo(cx, by + 40); g.lineTo(cx + 34, by); g.closePath(); g.fill(); if (outfit === 'winter') { g.fillStyle = pal[1]; g.fillRect(cx - 74, by - 18, 148, 36); g.fillRect(cx - 74, by + 10, 40, 90); }
    } else {
      body(pal[0]); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - 44, by); g.lineTo(cx, by + 120); g.lineTo(cx + 44, by); g.closePath(); g.fill();
      g.fillStyle = shade(pal[0], 0.8); g.beginPath(); g.moveTo(cx - 60, by); g.lineTo(cx - 6, by + 150); g.lineTo(cx - 70, by + 130); g.closePath(); g.fill(); g.beginPath(); g.moveTo(cx + 60, by); g.lineTo(cx + 6, by + 150); g.lineTo(cx + 70, by + 130); g.closePath(); g.fill();
      g.fillStyle = pal[1]; if (male) { g.beginPath(); g.moveTo(cx - 10, by + 6); g.lineTo(cx + 10, by + 6); g.lineTo(cx + 14, by + 100); g.lineTo(cx, by + 116); g.lineTo(cx - 14, by + 100); g.closePath(); g.fill(); } else { g.beginPath(); g.moveTo(cx, by + 22); g.lineTo(cx - 34, by + 8); g.lineTo(cx - 30, by + 40); g.closePath(); g.fill(); g.beginPath(); g.moveTo(cx, by + 22); g.lineTo(cx + 34, by + 8); g.lineTo(cx + 30, by + 40); g.closePath(); g.fill(); g.beginPath(); g.arc(cx, by + 22, 8, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, hy, hr, hr * 1.06, 0, 0, Math.PI * 2); g.fill();
    var ey = hy + 8, ex = male ? 30 : 32, ew = male ? 13 : 17, eh = male ? 13 : 21;
    var closed = (expr === 'smile' || expr === 'laugh') && !male, wink = expr === 'wink';
    [-1, 1].forEach(function (s) {
      var x = cx + s * ex, cl = closed || (wink && s === 1);
      if (cl) { g.strokeStyle = '#2a1a1a'; g.lineWidth = 5; g.beginPath(); g.arc(x, ey + 4, 13, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); return; }
      var hh = expr === 'surprise' ? eh + 5 : eh;
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, ey, ew, hh, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = c.eye || '#3a2a2a'; g.beginPath(); g.ellipse(x, ey + 2, ew * 0.72, hh * 0.8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.ellipse(x, ey + 3, ew * (expr === 'surprise' ? 0.26 : 0.36), hh * 0.42, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 4, ey - 5, 4.5, 0, Math.PI * 2); g.fill();
      if (expr === 'cry' || expr === 'sad') { g.fillStyle = 'rgba(120,190,255,.8)'; g.beginPath(); g.ellipse(x + s * 6, ey + hh + 10, 4, 9, 0, 0, Math.PI * 2); g.fill(); }
    });
    [-1, 1].forEach(function (s) {
      var x = cx + s * ex, by2 = ey - eh - 12; g.lineWidth = male ? 5 : 3; g.strokeStyle = shade(hair, 0.8); g.beginPath();
      if (expr === 'sad' || expr === 'cry') { g.moveTo(x - 14 * s, by2 + 4); g.lineTo(x + 12 * s, by2 - 6); }
      else if (expr === 'angry') { g.moveTo(x - 14 * s, by2 - 4); g.lineTo(x + 14 * s, by2 + 6); }
      else if (expr === 'surprise') { g.moveTo(x - 14, by2 - 8); g.quadraticCurveTo(x, by2 - 14, x + 14, by2 - 8); }
      else { g.moveTo(x - 14, by2); g.quadraticCurveTo(x, by2 - 6, x + 14, by2); }
      g.stroke();
    });
    if (c.glasses) { g.strokeStyle = '#333'; g.lineWidth = 3.5; [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(cx + s * ex, ey, ew + 9, eh + 5, 0, 0, Math.PI * 2); g.stroke(); }); g.beginPath(); g.moveTo(cx - ex + ew + 9, ey); g.lineTo(cx + ex - ew - 9, ey); g.stroke(); }
    if (expr === 'shy' || expr === 'smile' || expr === 'laugh') { g.fillStyle = 'rgba(255,110,140,' + (expr === 'shy' ? 0.5 : 0.3) + ')'; g.beginPath(); g.ellipse(cx - 44, ey + 30, 16, 8, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(cx + 44, ey + 30, 16, 8, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = '#a0404a'; g.lineWidth = 3.5; g.beginPath(); var my = hy + 50;
    if (expr === 'laugh' || expr === 'surprise') { g.fillStyle = '#c04a5a'; g.ellipse(cx, my + 6, expr === 'laugh' ? 16 : 9, expr === 'laugh' ? 13 : 12, 0, 0, Math.PI * 2); g.fill(); }
    else if (expr === 'smile' || expr === 'wink') { g.fillStyle = '#c04a5a'; g.moveTo(cx - 14, my); g.quadraticCurveTo(cx, my + 16, cx + 14, my); g.closePath(); g.fill(); }
    else if (expr === 'sad' || expr === 'cry') { g.moveTo(cx - 10, my + 6); g.quadraticCurveTo(cx, my - 2, cx + 10, my + 6); g.stroke(); }
    else if (expr === 'angry') { g.moveTo(cx - 10, my + 4); g.lineTo(cx + 10, my + 4); g.stroke(); g.fillStyle = '#ff5a5a'; g.fillRect(cx + 56, hy - 60, 6, 22); }
    else if (expr === 'shy') { g.moveTo(cx - 7, my + 2); g.lineTo(cx + 7, my + 2); g.stroke(); }
    else { g.moveTo(cx - 9, my); g.quadraticCurveTo(cx, my + 5, cx + 9, my); g.stroke(); }
    g.fillStyle = hair;
    function top(spikes, len) { g.beginPath(); g.moveTo(cx - hr - 6, hy + 4); g.quadraticCurveTo(cx - hr - 8, hy - hr - 20, cx, hy - hr - 18); g.quadraticCurveTo(cx + hr + 8, hy - hr - 20, cx + hr + 6, hy + 4); for (var i = spikes; i >= 0; i--) { var x = cx - hr + (2 * hr) * i / spikes; g.lineTo(x + hr / spikes, hy - hr * 0.35 + len * (i % 2 ? 1 : 0.55)); g.lineTo(x, hy - hr * 0.42); } g.closePath(); g.fill(); }
    if (male) {
      if (st === 'buzz') { g.beginPath(); g.ellipse(cx, hy - 24, hr + 2, hr * 0.78, 0, Math.PI, Math.PI * 2); g.fill(); }
      else if (st === 'spiky') { g.beginPath(); for (var t = 0; t <= 12; t++) { var a = Math.PI + Math.PI * t / 12, r = (t % 2 ? hr + 36 : hr + 4); g.lineTo(cx + Math.cos(a) * r, hy - 10 + Math.sin(a) * r); } g.closePath(); g.fill(); top(6, 20); }
      else if (st === 'center') { g.beginPath(); g.ellipse(cx, hy - 14, hr + 8, hr + 4, 0, Math.PI, Math.PI * 2); g.fill(); top(5, 34); }
      else { g.beginPath(); g.ellipse(cx, hy - 16, hr + 6, hr * 0.92, 0, Math.PI, Math.PI * 2); g.fill(); top(st === 'fluffy' ? 5 : 7, st === 'fluffy' ? 30 : 16); }
    } else {
      top(st === 'short' ? 6 : 7, 34);
      g.fillRect(cx - hr - 8, hy - 10, 18, st === 'short' ? 70 : 110); g.fillRect(cx + hr - 10, hy - 10, 18, st === 'short' ? 70 : 110);
      g.fillStyle = c.acc || '#fff'; if (id === 'hinata') g.fillRect(cx + 40, hy - hr + 6, 26, 8); if (id === 'mahiru') { g.fillRect(cx - 62, hy - hr + 16, 26, 6); g.fillRect(cx - 58, hy - hr + 26, 26, 6); } if (id === 'koharu') { g.beginPath(); g.arc(cx - 58, hy - hr + 18, 9, 0, Math.PI * 2); g.fill(); } if (id === 'nagi') g.fillRect(cx - hr, hy - hr + 4, 2 * hr, 4);
    }
    if (c.old) { g.strokeStyle = 'rgba(120,80,60,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 40, hy - 40); g.lineTo(cx - 20, hy - 38); g.moveTo(cx + 20, hy - 38); g.lineTo(cx + 40, hy - 40); g.stroke(); g.fillStyle = 'rgba(40,30,24,.6)'; g.fillRect(cx - 28, hy + 40, 56, 14); }
    return cv;
  }
  var cache = {};
  function portrait(id, expr, outfit) {
    expr = expr || 'normal'; var names = [], isGirl = CH[id] && !CH[id].male && GIRLS.indexOf(id) >= 0;
    if (isGirl) {
      var o = outfit || 'uniform', ex = [expr].concat(EXPR_FALL[expr] || [], ['normal']);
      ex.forEach(function (e) { names.push(id + '_' + o + '_' + e); });
      if (o !== 'uniform') ex.forEach(function (e) { names.push(id + '_uniform_' + e); });
    } else { [expr].concat(EXPR_FALL[expr] || [], ['normal']).forEach(function (e) { names.push(id + '_' + e); }); names.push(id); }
    for (var i = 0; i < names.length; i++) { var u = url(names[i]); if (u) { var im = new Image(); im.src = u; im.alt = ''; return im; } }
    var key = id + '|' + expr + '|' + (outfit || ''); if (!cache[key]) cache[key] = drawPortrait(id, expr, outfit || 'uniform').toDataURL('image/png');
    var im2 = new Image(); im2.src = cache[key]; return im2;
  }
  function avatar(id) {
    var im = portrait(id, 'normal', 'uniform'); if (im.src.indexOf('data:') === 0) return im.src; return im.src;
  }
  /* ---- 背景（画像が無ければキャンバスで描く） ---- */
  var BG = {
    gate: ['#8fd0ff', '#ffe4ee', 'sakura'], class: ['#fff2d8', '#d8c3a0', 'room'], roof: ['#7fc0ff', '#e8f4ff', 'roof'], library: ['#f3e3c8', '#8a6a4a', 'room'], music: ['#fff0f6', '#c8a8b8', 'room'],
    clubroom: ['#3a2a4a', '#6a4a5a', 'club'], corridor: ['#e8e0d0', '#a89a80', 'room'], studio: ['#1a1a2a', '#3a3a5a', 'club'], shop: ['#5a3a2a', '#c8985a', 'club'], livehouse: ['#120818', '#4a1a5a', 'stage'], livehouse_out: ['#1a1030', '#6a3a8a', 'night'],
    hall: ['#0a0a22', '#2a2a6a', 'stage'], final: ['#08060e', '#7a1a3a', 'stage'], backstage: ['#2a2230', '#5a4a5a', 'club'], schoolfes: ['#201430', '#8a4a6a', 'stage'], gasshuku: ['#9ad8ff', '#4a8a4a', 'sakura'],
    street: ['#ffcf9a', '#8a6a8a', 'town'], cafe: ['#f8e0c0', '#a0703a', 'room'], beach: ['#6fd0ff', '#ffe8b0', 'sea'], festival: ['#1a1440', '#ff7a3a', 'night'], station: ['#0e1440', '#6a5aff', 'night'],
    nightstreet: ['#0a0e2a', '#3a3a6a', 'night'], aquarium: ['#0a3a6a', '#3ac8ff', 'sea'], amusement: ['#ff9ac0', '#8ad0ff', 'town'], riverside: ['#ff8a5a', '#3a4a7a', 'park'], shrine: ['#c8d8f0', '#ffffff', 'snow'],
    kyoto: ['#ffd8a0', '#a04a2a', 'town'], sakura: ['#ffd8e8', '#9ad0ff', 'sakura'], home: ['#ffe8c8', '#b89a7a', 'room'], black: ['#000', '#000', 'none']
  };
  function bgName(n) { return n; }
  function drawBg(name) {
    var cv = $('#bgc'); var W = cv.width = Math.round(window.innerWidth * 1.2), H = cv.height = Math.round(window.innerHeight * 1.2); var g = cv.getContext('2d');
    var d = BG[name] || BG.class, gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, d[0]); gr.addColorStop(1, d[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    var k = d[2], i;
    if (k === 'stage' || k === 'club') { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, H * 0.7, W, H * 0.3); if (k === 'stage') for (i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,255,255,.1)'; g.beginPath(); g.moveTo(W * (0.1 + i * 0.2), 0); g.lineTo(W * (i * 0.2 - 0.05), H * 0.75); g.lineTo(W * (i * 0.2 + 0.2), H * 0.75); g.closePath(); g.fill(); } else { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(W * 0.06, H * 0.34, W * 0.26, H * 0.4); g.fillRect(W * 0.68, H * 0.4, W * 0.24, H * 0.34); } }
    if (k === 'night') { for (i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.2 + Math.random() * 0.6) + ')'; g.fillRect(Math.random() * W, Math.random() * H * 0.6, 2, 2); } }
    if (k === 'sakura') { for (i = 0; i < 50; i++) { g.fillStyle = 'rgba(255,200,220,.7)'; g.beginPath(); g.arc(Math.random() * W, Math.random() * H, 4 + Math.random() * 6, 0, 7); g.fill(); } }
    if (k === 'sea') { g.fillStyle = 'rgba(255,255,255,.18)'; for (i = 0; i < 7; i++) g.fillRect(0, H * (0.4 + i * 0.07), W, 4); }
    if (k === 'snow') { for (i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(Math.random() * W, Math.random() * H, 2 + Math.random() * 3, 0, 7); g.fill(); } }
    if (k === 'room' || k === 'roof' || k === 'town' || k === 'park') { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, H * 0.72, W, H * 0.28); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(W * 0.1, H * 0.12, W * 0.3, H * 0.28); g.fillRect(W * 0.6, H * 0.12, W * 0.3, H * 0.28); }
  }
  function bg(n) {
    var u = url('bg_' + n), el = $('#bg'), cv = $('#bgc');
    if (u) { el.style.backgroundImage = 'url("' + u + '")'; cv.style.display = 'none'; }
    else { el.style.backgroundImage = 'none'; cv.style.display = 'block'; drawBg(n); }
  }
  function cg(n) { var g = (n === 'win' || n === 'title') && typeof CFG !== 'undefined' && CFG.guitar && CFG.guitar !== 'strat' ? url('cg_' + n + '_' + CFG.guitar) : null; return g || url('cg_' + n); }
  /* ---- ライブ映像（舞台のカット）。画像があれば使い、無ければ簡易イラストを描く ---- */
  var GCOL = { strat: ['#e8a33a', '#f6e8c0'], tele: ['#e9d08a', '#1a1a1a'], lespaul: ['#a8261c', '#f4d890'], mockingbird: ['#f2f2f2', '#2a2a2a'] };
  function drawGuitar(g, x, y, s, rot, type) {
    var c = GCOL[type] || GCOL.strat; g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    g.fillStyle = '#4a2c18'; g.fillRect(40, -6, 240, 12); g.fillStyle = '#222'; g.fillRect(270, -9, 40, 18);
    g.fillStyle = c[0]; g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath();
    if (type === 'mockingbird') { g.moveTo(-70, 40); g.lineTo(-20, -50); g.lineTo(40, -14); g.lineTo(44, 14); g.lineTo(-10, 66); g.closePath(); }
    else if (type === 'tele') { g.moveTo(-60, -10); g.quadraticCurveTo(-60, -52, -10, -50); g.lineTo(30, -16); g.lineTo(40, 16); g.lineTo(0, 52); g.quadraticCurveTo(-62, 60, -60, -10); }
    else if (type === 'lespaul') { g.ellipse(-20, 0, 66, 54, 0, 0, Math.PI * 2); }
    else { g.moveTo(-62, 0); g.quadraticCurveTo(-60, -50, -10, -48); g.lineTo(26, -50); g.lineTo(44, -12); g.lineTo(44, 12); g.lineTo(18, 56); g.quadraticCurveTo(-60, 62, -62, 0); }
    g.fill(); g.stroke(); g.fillStyle = c[1]; g.fillRect(-20, -14, 36, 28); g.fillStyle = '#ddd'; g.fillRect(-10, -4, 8, 8); g.fillRect(6, -4, 8, 8); g.restore();
  }
  function person(g, x, y, s, col, head) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 40 * s, 80 * s, 0, 0, 7); g.fill(); g.fillStyle = head || '#2a2030'; g.beginPath(); g.arc(x, y - 100 * s, 28 * s, 0, 7); g.fill(); }
  function drawLive(view) {
    var W = 540, H = 960, cv = document.createElement('canvas'); cv.width = 270; cv.height = 480; var g = cv.getContext('2d'); g.scale(0.5, 0.5); var r = (function (s) { return function () { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; })(view.seed || 1);
    var hue = view.hue != null ? view.hue : 280, en = view.energy || 0.3, gt = view.gtr || 'strat';
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'hsl(' + hue + ',55%,' + (10 + en * 8) + '%)'); gr.addColorStop(1, 'hsl(' + ((hue + 40) % 360) + ',60%,' + (16 + en * 10) + '%)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    var beams = view.kind === 'lights' ? 9 : 5, i;
    for (i = 0; i < beams; i++) { var bx = W * (0.05 + r() * 0.9), hu = (hue + i * 40 + r() * 60) % 360; var bg2 = g.createLinearGradient(bx, 0, bx + (r() - 0.5) * 200, H * 0.8); bg2.addColorStop(0, 'hsla(' + hu + ',90%,70%,' + (0.5 + en * 0.3) + ')'); bg2.addColorStop(1, 'hsla(' + hu + ',90%,60%,0)'); g.fillStyle = bg2; g.beginPath(); g.moveTo(bx - 14, -20); g.lineTo(bx + 14, -20); g.lineTo(bx + (r() - 0.5) * 360 + 90, H * 0.8); g.lineTo(bx + (r() - 0.5) * 360 - 90, H * 0.8); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, H * 0.62, W, H * 0.38);
    function crowd(n, lift) { for (var j = 0; j < n; j++) { var cx = r() * W, cy = H * (0.74 + r() * 0.26), s = 0.5 + r() * 0.7; g.fillStyle = 'hsl(' + (240 + r() * 60) + ',25%,' + (4 + r() * 10) + '%)'; g.beginPath(); g.ellipse(cx, cy, 34 * s, 56 * s, 0, 0, 7); g.fill(); g.beginPath(); g.arc(cx, cy - 66 * s, 22 * s, 0, 7); g.fill(); if (r() < lift) { g.strokeStyle = g.fillStyle; g.lineWidth = 11 * s; g.beginPath(); g.moveTo(cx + 24 * s, cy - 40 * s); g.lineTo(cx + (r() - 0.3) * 60 * s, cy - 150 * s - r() * 40); g.stroke(); if (r() < 0.5) { g.strokeStyle = 'hsl(' + (r() * 360) + ',100%,65%)'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx + 24 * s, cy - 150 * s); g.lineTo(cx + 30 * s, cy - 205 * s); g.stroke(); } } } }
    var k = view.kind;
    if (k === 'crowd' || k === 'fan') { crowd(34 + Math.floor(en * 30), 0.35 + en * 0.6); if (k === 'fan') { var hid = view.girl; var im = portrait(hid, 'laugh', 'casual'); /* 画像なしの簡易表示 */ g.fillStyle = 'rgba(255,255,255,.9)'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText((CH[hid] ? CH[hid].name : '') + 'が応援している！', W / 2, H * 0.3); } }
    else if (k === 'hero') { var dx = W * 0.5, dy = H * 0.5; person(g, dx, dy + 80, 2.2, '#1f5a40', '#2a1a1a'); g.fillStyle = '#e8c8a8'; g.beginPath(); g.arc(dx, dy - 130, 62, 0, 7); g.fill(); g.fillStyle = '#1a1210'; g.beginPath(); g.ellipse(dx, dy - 160, 70, 46, 0, Math.PI, 0); g.fill(); drawGuitar(g, dx - 60, dy + 70, 1.1, -0.35, gt); g.fillStyle = '#111'; g.fillRect(dx + 140, dy - 330, 8, 520); g.beginPath(); g.arc(dx + 144, dy - 330, 18, 0, 7); g.fill(); crowd(8, 0.7); }
    else if (k === 'bass') { var bx2 = W * 0.5; person(g, bx2, H * 0.55, 2, '#222a44', '#1a1a1a'); g.save(); g.translate(bx2 - 40, H * 0.55); g.rotate(-0.25); g.fillStyle = '#2a4aa8'; g.fillRect(-50, -30, 110, 60); g.fillStyle = '#3a2a1a'; g.fillRect(60, -6, 250, 12); g.restore(); }
    else if (k === 'drum') { var dx2 = W * 0.5; person(g, dx2, H * 0.52, 1.8, '#3a2a44', '#1a1a1a'); for (i = 0; i < 4; i++) { g.fillStyle = '#d8c8a8'; g.beginPath(); g.ellipse(dx2 - 180 + i * 120, H * 0.66 + (i % 2) * 24, 58, 20, 0, 0, 7); g.fill(); g.fillStyle = '#b02a3a'; g.fillRect(dx2 - 238 + i * 120, H * 0.66 + (i % 2) * 24, 116, 56); } g.fillStyle = '#e8d070'; g.beginPath(); g.ellipse(dx2 - 210, H * 0.46, 70, 10, -0.1, 0, 7); g.fill(); g.beginPath(); g.ellipse(dx2 + 210, H * 0.44, 70, 10, 0.1, 0, 7); g.fill(); }
    else if (k === 'lights') { crowd(10, 0.8); }
    else { /* wide / fever */ person(g, W * 0.5, H * 0.5, 1.2, '#1f5a40', '#2a1a1a'); drawGuitar(g, W * 0.5 - 30, H * 0.5 + 40, 0.62, -0.3, gt); person(g, W * 0.2, H * 0.48, 1.0, '#222a44', '#1a1a1a'); person(g, W * 0.82, H * 0.46, 1.0, '#3a2a44', '#1a1a1a'); for (i = 0; i < 3; i++) { g.fillStyle = '#c8b898'; g.beginPath(); g.ellipse(W * 0.78 + i * 18, H * 0.56 + i * 8, 34, 12, 0, 0, 7); g.fill(); } crowd(24, 0.5 + en * 0.5); }
    if (k === 'fever') { g.fillStyle = 'rgba(255,255,255,' + 0.12 + ')'; g.fillRect(0, 0, W, H); for (i = 0; i < 40; i++) { g.fillStyle = 'hsl(' + r() * 360 + ',90%,65%)'; g.fillRect(r() * W, r() * H * 0.8, 8, 14); } }
    return cv.toDataURL('image/jpeg', 0.7);
  }
  /* ライブの映像キー。画像があれば使う（無ければ簡易イラストのdataURL） */
  var liveCache = {};
  function liveShot(view) {
    var names = [];
    if (view.kind === 'hero') names = ['live_hero_' + view.gtr + '_' + view.pose];
    else if (view.kind === 'wide') names = ['live_wide_' + view.gtr + '_' + view.n];
    else if (view.kind === 'bass') names = ['live_bass_' + view.who + '_' + view.n];
    else if (view.kind === 'drum') names = ['live_drum_' + view.who + '_' + view.n];
    else if (view.kind === 'fan') names = ['live_fan_' + view.girl + '_' + view.n];
    else if (view.kind === 'crowd') names = ['live_crowd_' + view.level + '_' + view.n];
    else if (view.kind === 'lights') names = ['live_lights_' + view.n];
    else if (view.kind === 'fever') names = ['live_fever_' + view.n];
    for (var i = 0; i < names.length; i++) { var u = url(names[i]); if (u) return u; }
    var key = [view.kind, view.gtr, view.pose, view.n, view.level, view.girl, view.who, view.hue, Math.round((view.energy || 0) * 4)].join('|');
    if (!liveCache[key]) { var ks = Object.keys(liveCache); if (ks.length > 80) delete liveCache[ks[0]]; liveCache[key] = drawLive(view); }
    return liveCache[key];
  }
  return { url: url, has: has, bg: bg, cg: cg, portrait: portrait, avatar: avatar, liveShot: liveShot, drawGuitar: drawGuitar };
})();
