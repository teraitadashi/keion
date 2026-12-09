/* ===== 画面（会話ウィンドウ・選択肢・シート・トースト） ===== */
var UI = (function () {
  var tapRes = null, typing = null, skipType = false, curChr = null, curId = null, curBg = null;
  function onTap() {
    if (typing) { skipType = true; return; }
    if (tapRes) { var r = tapRes; tapRes = null; $('#tap').classList.remove('on'); SND.next(); r(); }
  }
  document.addEventListener('DOMContentLoaded', function () {
    $('#tap').addEventListener('click', onTap); $('#msg').addEventListener('click', onTap);
  });
  function typeText(html) {
    var tx = $('#mTx'); var spd = [0, 34, 20, 9][CFG.speed]; if (spd == null) spd = 20;
    if (!spd) { tx.innerHTML = html; return Promise.resolve(); }
    // タグを壊さずに1文字ずつ出す
    var parts = html.split(/(<[^>]+>)/), out = '', pi = 0, ci = 0; skipType = false;
    return new Promise(function (res) {
      typing = setInterval(function () {
        if (skipType) { tx.innerHTML = html; clearInterval(typing); typing = null; res(); return; }
        while (pi < parts.length && parts[pi].charAt(0) === '<') { out += parts[pi]; pi++; ci = 0; }
        if (pi >= parts.length) { tx.innerHTML = out; clearInterval(typing); typing = null; res(); return; }
        var p = parts[pi]; var n = 1 + (CFG.speed >= 3 ? 1 : 0);
        out += p.substr(ci, n); ci += n; if (ci >= p.length) { pi++; ci = 0; }
        tx.innerHTML = out;
      }, spd);
    });
  }
  function fmt(t) { return esc(t).replace(/\{(.+?)\}/g, '<em>$1</em>').replace(/\n/g, '<br>'); }
  return {
    bg: function (n) { if (curBg !== n) { curBg = n; curChr = null; $('#chr').innerHTML = ''; } Art.bg(n); },
    bgName: function () { return curBg; },
    show: function (id, expr, outfit) {
      var box = $('#chr'); var key = id + expr + outfit;
      if (curChr === key) return; var prevId = curChr && box.firstChild ? curId : null; curChr = key; curId = id;
      box.innerHTML = ''; if (!id) return; var im = Art.portrait(id, expr, outfit); im.className = (prevId === id && (expr === 'smile' || expr === 'shy')) ? 'pop' : 'in'; box.appendChild(im);
    },
    kiss: function (g) { $('#chr').classList.add('kz'); var f = document.createElement('div'); f.id = 'kfx'; var h = ['💗','💕','💖','🌸','💗']; var x = '<u></u><b>💋 ちゅっ</b>'; for (var i = 0; i < 16; i++) x += '<i style="left:' + Math.round(Math.random() * 92) + '%;font-size:' + (18 + Math.round(Math.random() * 26)) + 'px;animation-delay:' + (Math.random() * 1.2).toFixed(2) + 's">' + h[i % h.length] + '</i>'; f.innerHTML = x; ($('#app') || document.body).appendChild(f); return new Promise(function (r) { setTimeout(function () { f.remove(); r(); }, window.__auto ? 0 : 2800); }); },
    kissOff: function () { $('#chr').classList.remove('kz'); $('#cg').classList.remove('kiss'); UI.cgOff(); },
    hide: function () { curChr = null; $('#chr').innerHTML = ''; },
    cg: function (name) { var u = Art.cg(name); var c = $('#cg'); if (!u) { c.classList.remove('on'); return false; } c.style.backgroundImage = 'url("' + u + '")'; c.classList.add('on'); return true; },
    cgOff: function () { $('#cg').classList.remove('on'); },
    say: function (who, text) {
      var nm = who === 'me' ? (S ? S.first : '奏太') : who === 'n' ? '' : (CH[who] ? CH[who].name : who);
      var col = who === 'me' ? '#2a6a8a' : (CH[who] && CH[who].color) ? CH[who].color : '#1d3a8a';
      var n = $('#mNm'); n.textContent = nm; n.style.background = who === 'me' ? '#2a6a8a' : (CH[who] && !CH[who].male && GIRLS.indexOf(who) >= 0 ? col : '#1d3a8a');
      if (GIRLS.indexOf(who) >= 0) n.style.color = '#2a1020'; else n.style.color = '#fff';
      $('#msg').classList.add('on');
      var body = who === 'n' || who === 'me' ? fmt(text) : fmt('「' + text + '」');
      if (who === 'me') body = fmt('「' + text + '」');
      if (who === 'n') body = fmt(text);
      return typeText(body).then(function () { if (window.__auto) return Promise.resolve(); return new Promise(function (r) { tapRes = r; $('#tap').classList.add('on'); }); });
    },
    hideMsg: function () { $('#msg').classList.remove('on'); $('#mTx').innerHTML = ''; $('#mNm').textContent = ''; },
    choose: function (opts) {
      // opts: [{t, s(小さい説明), v, dis}]
      return new Promise(function (res) {
        var c = $('#choice'); c.innerHTML = '';
        opts.forEach(function (o, i) {
          var b = el('button', o.dis ? 'dis' : '', esc(nameTok(o.t)) + (o.s ? '<small>' + esc(o.s) + '</small>' : ''));
          b.onclick = function () { if (o.dis) { if (o.why) UI.toast(o.why); return; } SND.click(); c.classList.remove('on'); c.innerHTML = ''; res(o.v != null ? o.v : i); };
          c.appendChild(b);
        });
        c.classList.add('on');
        if (window.__auto) setTimeout(function () { var en = opts.map(function (o, i) { return { o: o, b: c.children[i] }; }).filter(function (x) { return !x.o.dis; }); var k = window.__pickChoice ? window.__pickChoice(en.map(function (x) { return x.o; })) : Math.floor(Math.random() * en.length); (en[k] || en[0]).b.click(); }, 0);
      });
    },
    /* 下から出るシート。html と ボタン定義 [{id, html|t, cls}] → 押されたid */
    sheet: function (html, btns, mid) {
      return new Promise(function (res) {
        var s = $('#sheet'), b = $('#sheetBox'); s.className = 'sheet on' + (mid ? ' mid' : '');
        b.innerHTML = html; var wrap = el('div', 'gl'); wrap.style.marginTop = '10px'; var made = [];
        (btns || []).forEach(function (o) {
          var e = el('button', 'btn ' + (o.cls || ''), o.html || esc(o.t)); if (o.dis) e.classList.add('dis');
          e.onclick = function () { if (o.dis) { if (o.why) UI.toast(o.why); return; } SND.click(); if (o.keep) { o.keep(e); return; } s.className = 'sheet'; res(o.id); };
          (o.into ? b.querySelector(o.into) : wrap).appendChild(e); made.push({ o: o, e: e });
        });
        b.appendChild(wrap); b.scrollTop = 0;
        if (window.__auto) setTimeout(function () { var en = made.filter(function (x) { return !x.o.dis && !x.o.keep; }); if (!en.length) return; var id = window.__pickSheet ? window.__pickSheet(en.map(function (x) { return x.o.id; }), html) : en[0].o.id; var t = en.filter(function (x) { return x.o.id === id; })[0] || en[0]; t.e.click(); }, 0);
      });
    },
    closeSheet: function () { $('#sheet').className = 'sheet'; },
    toast: function (t, cls) { var e = $('#toast'); e.innerHTML = esc(t).replace(/\n/g, '<br>'); e.className = 'on ' + (cls || ''); clearTimeout(e._t); e._t = setTimeout(function () { e.className = ''; }, 2600); },
    confirm: function (title, msg, yes, no) {
      return UI.sheet('<h2>' + esc(title) + '</h2><div class="sub">' + msg + '</div>', [{ id: 'y', t: yes || 'はい', cls: 'gold c' }, { id: 'n', t: no || 'いいえ', cls: 'c' }], true).then(function (r) { return r === 'y'; });
    },
    hud: function (on) { $('#hud').classList.toggle('off', !on); },
    status: function () {
      if (!S) return;
      var d = monthInfo(S.m);
      $('#hDate').textContent = d.label + (S.slot < 3 ? '・' + ['上旬', '中旬', '下旬'][S.slot] : '');
      $('#hSp').innerHTML = 'SP <b>' + S.sp + '</b>';
      $('#hPow').innerHTML = 'バンド力 <b>' + bandPower() + '</b>';
    },
    fade: function (on) { $('#fade').classList.toggle('on', !!on); return wait(420); }
  };
})();
// 台本用の短い書き方
function bg(n) { UI.bg(n); }
function show(id, e, o) { UI.show(id, e, o); }
function hide() { UI.hide(); }
function nameTok(t) { return String(t).replace(/%ME%/g, S ? S.first : '奏太').replace(/%FAM%/g, S ? S.fam : '早川'); }
function curOutfit(who) {
  var forced = S && S.outfit && S.outfit[who]; var mon = S ? monOf() : 4, bgn = UI.bgName(), o = outfitFor(bgn, mon, forced);
  if (o === 'stage' && !forced && GIRLS.indexOf(who) >= 0) { // ステージ衣装は、その場で演奏する子だけ（ほかの子は客席の服）
    var plays = inBand(who) || (who === 'shizuku' && bgn !== 'schoolfes') || (who === 'hinata' && (bgn === 'schoolfes' || bgn === 'hall'));
    if (!plays) o = who === 'shizuku' ? outfitFor('street', mon) : 'uniform';
  }
  return o;
}
function say(who, t, e) {
  t = nameTok(t);
  if (who !== 'me' && who !== 'n' && CH[who] && !CH[who].male && GIRLS.indexOf(who) < 0) UI.hide();
  else if (e && who !== 'me' && who !== 'n') { var o = curOutfit(who); if (window.__sceneLog) window.__sceneLog.push({ who: who, bg: UI.bgName(), mon: S ? monOf() : 0, m: S ? S.m : -1, outfit: o, e: e, t: t.slice(0, 24) }); UI.show(who, e, o); }
  return UI.say(who, t);
}
function me(t) { return UI.say('me', nameTok(t)); }
function nar(t) { return UI.say('n', nameTok(t)); }
function choose(o) { return UI.choose(o); }
