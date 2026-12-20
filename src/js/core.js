/* ===== 端末まわり（保存・触覚・クリップボード）。iPhoneアプリ版は native.js(BZNative) を使う ===== */
var Platform = {
  get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: function (k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
  native: function () { return !!(window.BZNative && BZNative.isNative); },
  haptic: function (kind) { try { if (window.BZNative && BZNative.haptic) BZNative.haptic(kind === 'heavy' ? 'HEAVY' : 'LIGHT'); else if (navigator.vibrate) navigator.vibrate(kind === 'heavy' ? 40 : 12); } catch (e) {} },
  copy: function (t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(function () { return Platform.copyFallback(); });
    return Platform.copyFallback();
  },
  copyFallback: function () { return new Promise(function (res, rej) { try { var ta = document.getElementById('bk'); if (ta) { ta.focus(); ta.select(); document.execCommand('copy'); res(); } else rej(new Error('コピーできませんでした')); } catch (e) { rej(e); } }); },
  paste: function () { if (navigator.clipboard && navigator.clipboard.readText) return navigator.clipboard.readText(); return Promise.reject(new Error('貼り付けが使えません')); }
};
function $(q) { return document.querySelector(q); }
function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function rint(a, b) { return Math.floor(rnd(a, b + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

/* ===== 効果音（WebAudioで合成。素材ファイル不要） ===== */
var SND = (function () {
  var ctx = null, on = true, bgmT = null, bgmGain = null, bgmKind = null, out = null, bgmWant = null, bgmPaused = false;
  var VOL = 3.2; // スマホのスピーカーでも聞こえるよう、合成音の音量を大きめにする
  var lostSince = 0, lastMake = 0;
  /* AudioContext を新しく作る。古いものは必ず閉じる（作りっぱなしにすると、iPhoneは数個で上限に達して音が出なくなる） */
  function make() {
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    if (ctx) { try { ctx.close(); } catch (e) {} }
    ctx = new C(); bgmGain = null; lastMake = Date.now(); lostSince = 0;
    out = ctx.createGain(); out.gain.value = 1; var comp = ctx.createDynamicsCompressor(); out.connect(comp); comp.connect(ctx.destination);
    return ctx;
  }
  function ac(force) {
    if (!on && !force) return null;
    try {
      if (!ctx || ctx.state === 'closed') { if (!make()) return null; }
      else if (ctx.state !== 'running') {
        var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {});
        // 止まった（suspended / interrupted）状態が2.5秒を超えたら作り直す（ただし1秒に1回まで）
        if (!lostSince) lostSince = Date.now();
        if (Date.now() - lostSince > 2500 && Date.now() - lastMake > 1000) make();
      } else lostSince = 0;
    } catch (e) { return null; }
    return ctx;
  }
  /* 他のアプリや広告から戻った時：まず再開を試し、動かなければ作り直す。BGMも再開する */
  function recover() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
    try { if (ctx && ctx.state !== 'running') { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); } } catch (e) {}
    // 戻った直後は動き出すのが遅いことがあるので、数回見直す。動かなければ作り直す（作り直したあとも見直す）
    [250, 700, 1500, 2600, 4000].forEach(function (ms, i) {
      setTimeout(function () {
        if (!ctx || ctx.state === 'running') return;
        try { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
        if (i >= 1 && ctx.state !== 'running') { try { make(); } catch (e) {} }
      }, ms);
    });
    var k = bgmKind || (bgmPaused ? null : bgmWant); if (k && CFG.bgm) { bgmKind = null; clearInterval(bgmT); bgmT = null; bgm(k); }
  }
  /* 他のアプリへ移る・ロックするとき：音を止めておく（ロック画面に再生表示を出さない）。戻ったら recover() で再開 */
  function goBackground() { try { if (ctx && ctx.state === 'running') { var pr = ctx.suspend(); if (pr && pr.catch) pr.catch(function () {}); } } catch (e) {} }
  function tone(f, d, type, vol, when, glide) {
    var c = ac(); if (!c) return; var t = c.currentTime + (when || 0);
    var o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.min(0.6, (vol || 0.15) * VOL), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
  }
  function noise(d, vol, when, hp) {
    var c = ac(); if (!c) return; var t = c.currentTime + (when || 0);
    var b = c.createBuffer(1, Math.floor(c.sampleRate * d), c.sampleRate), a = b.getChannelData(0); for (var i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length);
    var s = c.createBufferSource(); s.buffer = b; var f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800; var g = c.createGain(); g.gain.value = Math.min(0.6, (vol || 0.1) * VOL);
    s.connect(f); f.connect(g); g.connect(out); s.start(t);
  }
  var BGM = {
    home: [[523, 659, 784, 659], [440, 523, 659, 523], [349, 440, 523, 440], [392, 494, 587, 494]],
    love: [[659, 784, 988, 784], [587, 740, 880, 740], [523, 659, 784, 659], [587, 740, 880, 1047]],
    hot: [[330, 392, 494, 587], [294, 370, 440, 587], [262, 330, 392, 523], [294, 370, 440, 494]],
    sad: [[440, 523, 659, 523], [392, 466, 587, 466], [349, 440, 523, 440], [330, 415, 494, 415]]
  };
  function bgm(kind) {
    if (kind) { bgmWant = kind; bgmPaused = false; }
    if (bgmKind === kind) return; bgmKind = kind; clearInterval(bgmT); bgmT = null;
    if (!kind || !on || !CFG.bgm) return;
    var seq = BGM[kind] || BGM.home, step = 0, spd = kind === 'hot' ? 0.16 : kind === 'sad' ? 0.34 : 0.24;
    bgmT = setInterval(function () {
      var c = ac(); if (!c || document.hidden) return; var ch = seq[Math.floor(step / 8) % seq.length]; var n = ch[step % 4];
      tone(n, spd * 1.6, 'triangle', 0.035); if (step % 4 === 0) tone(ch[0] / 2, spd * 3.6, 'sine', 0.05); if (kind === 'hot' && step % 2 === 0) noise(0.04, 0.025, 0, 5000);
      step++;
    }, spd * 1000);
  }
  return {
    ctx: function (force) { return ac(force); },
    dest: function (force) { ac(force); return out; },
    /* 曲の再生前：AudioContextが running になるまで待つ（最長約3秒）。止まったままなら作り直す。効果音オフでも曲は鳴らす */
    ready: function () {
      return new Promise(function (res) {
        var c = ac(true); if (!c) { res(null); return; } var t0 = Date.now(), remade = false;
        (function chk() {
          c = ctx; if (!c) { res(null); return; }
          if (c.state === 'running') { res(c); return; }
          if (Date.now() - t0 > 1500) { if (!remade) { remade = true; try { make(); } catch (e) {} t0 = Date.now(); setTimeout(chk, 30); return; } res(ctx); return; }
          try { var pr = c.resume(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
          setTimeout(chk, 30);
        })();
      });
    },
    isOn: function () { return on; },
    tone: tone, noise: noise,
    unlock: function () { var c = ac(true); if (c && out) { try { var b = c.createBuffer(1, 1, 22050), sr = c.createBufferSource(); sr.buffer = b; sr.connect(out); sr.start(0); } catch (e) {} } },
    setOn: function (v) { on = v; if (!v) { clearInterval(bgmT); bgmT = null; bgmKind = null; } },
    bgm: bgm,
    stopBgm: function () { clearInterval(bgmT); bgmT = null; bgmKind = null; bgmPaused = true; }, // 一時停止（広告・ライブ中）。refresh()で、止める前のBGMに戻る
    recover: recover, goBackground: goBackground,
    /* 広告やライブのあと：広告プラグインが後からWebの音声を再開するので、少し待ってから立て直す */
    refresh: function () { bgmPaused = false; setTimeout(recover, 700); },
    click: function () { tone(880, 0.06, 'square', 0.04); },
    next: function () { tone(1320, 0.04, 'sine', 0.03); },
    good: function () { tone(784, 0.12, 'triangle', 0.12); tone(1047, 0.18, 'triangle', 0.12, 0.1); },
    heart: function () { tone(988, 0.12, 'sine', 0.1); tone(1319, 0.22, 'sine', 0.1, 0.12); tone(1568, 0.3, 'sine', 0.08, 0.26); },
    bad: function () { tone(330, 0.2, 'sawtooth', 0.06); tone(247, 0.3, 'sawtooth', 0.06, 0.15); },
    sp: function () { tone(1047, 0.07, 'square', 0.05); tone(1397, 0.1, 'square', 0.05, 0.07); },
    whistle: function () { tone(2600, 0.35, 'sine', 0.08, 0, 2500); },
    dribble: function () { noise(0.05, 0.12, 0, 200); noise(0.05, 0.12, 0.28, 200); noise(0.05, 0.12, 0.56, 200); },
    swish: function () { noise(0.25, 0.08, 0, 3000); },
    cheer: function () { noise(1.2, 0.05, 0, 600); },
    tap: function () { noise(0.03, 0.1, 0, 3000); },
    perfect: function () { tone(1568, 0.07, 'sine', 0.07); },
    miss: function () { tone(180, 0.12, 'sawtooth', 0.05); },
    fanfare: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.25, 'triangle', 0.12, i * 0.14); }); tone(1047, 0.8, 'triangle', 0.12, 0.6); }
  };
})();

try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {}
// 画面のどこをさわっても、音声を使える状態に戻す（iPhoneは最初のタッチまで音が出ない／広告や通話のあとも止まる）
['touchstart', 'touchend', 'mousedown', 'click'].forEach(function (ev) { document.addEventListener(ev, function () { SND.unlock(); }, { passive: true, capture: true }); });

/* ===== 設定 ===== */
var CFG_KEY = 'kst_cfg_v1';
var CFG = { sound: true, bgm: true, speed: 2, guitar: 'strat', offset: 0, haptic: true };
try { var _c = JSON.parse(Platform.get(CFG_KEY) || 'null'); if (_c) CFG = Object.assign(CFG, _c); } catch (e) {}
CFG.offset = 0; CFG.noteSpeed = 0; // タイミング調整・バーの速さの設定は廃止（固定）
function saveCfg() { Platform.set(CFG_KEY, JSON.stringify(CFG)); }

/* ===== アプリ内課金：広告削除＋特典（買い切り）／スキルポイント（消耗型） =====
   iPhoneアプリ版は App Store(StoreKit)。Web版は動作確認用の疑似購入。 */
var IAP_PREFIX = 'jp.teraitadashi.keionstory.';
var IAP_FULL = IAP_PREFIX + 'fullgame', IAP_FULL_YEN = 100, FULL_BONUS_SP = 750;
var IAP_SP = IAP_PREFIX + 'sp500', IAP_SP_YEN = 100, IAP_SP_AMOUNT = 1500; // 100円で+1500SP＝バンド力の上限まで一気に届く（腕前85%なら高3の全国大会で必ず優勝できる量）
/* ギター（買い切り・各100円。またはSPで購入＝そのストーリーの間だけ使える）。円での購入は端末のApp Store購入履歴で管理し、ストーリーをやり直しても所有は消えない。SPで買った分はセーブデータ(S.gtrSp)に入り、新しいストーリーには持ち越せない */
var GUITARS = {
  strat: { name: 'ストラトキャスター', short: 'ストラト', yen: 0, pid: null, desc: 'ダブルカッタウェイの定番モデル。明るく抜けるクリアな音。（最初から使えます）', color: '#e8a33a' },
  tele: { name: 'テレキャスター', short: 'テレキャス', yen: 100, sp: 1500, bonus: 3, pid: IAP_PREFIX + 'gtr_tele', desc: 'シンプルなシングルカッタウェイ。歯切れのいいカッティングが得意。', color: '#e9d08a' },
  lespaul: { name: 'レスポール', short: 'レスポール', yen: 100, sp: 1500, bonus: 3, pid: IAP_PREFIX + 'gtr_lespaul', desc: '重厚で太いサウンドの王道ハードロックモデル。', color: '#a8261c' },
  mockingbird: { name: 'モッキンバード', short: 'モッキンバード', yen: 100, sp: 1500, bonus: 3, pid: IAP_PREFIX + 'gtr_mockingbird', desc: '鋭く尖った個性派ボディ。ステージで一番目立つ一本。', color: '#f2f2f2' }
};
var GUITAR_IDS = ['strat', 'tele', 'lespaul', 'mockingbird'];
var Store = (function () {
  var KEY = 'kst_iap_v1', st = { full: false, spBought: 0, tx: [], gtr: {} }, prices = {};
  try { var j = Platform.get(KEY); if (j) { var o = JSON.parse(j); if (o) { st.full = !!o.full; st.spBought = o.spBought | 0; st.tx = Array.isArray(o.tx) ? o.tx.slice(-50) : []; st.pendingSp = o.pendingSp | 0; st.gtr = o.gtr || {}; } } } catch (e) {}
  function persist() { Platform.set(KEY, JSON.stringify(st)); }
  function nat() { return (window.BZNative && BZNative.isNative && BZNative.purchases) ? BZNative.purchases : null; }
  function owned(ids) { var n = 0; ids.forEach(function (pid) { if (pid === IAP_FULL && !st.full) { st.full = true; n++; } GUITAR_IDS.forEach(function (k) { if (GUITARS[k].pid === pid && !st.gtr[k]) { st.gtr[k] = true; n++; } }); }); persist(); return n; }
  function simBuy(title, msg) {
    return new Promise(function (res) {
      UI.confirm(title, msg, '購入したことにする', 'やめる').then(function (ok) { res(ok); });
    });
  }
  return {
    hasFull: function () { return !!st.full; },
    hasGuitar: function (k) { return k === 'strat' || !!st.gtr[k] || !!(typeof S !== 'undefined' && S && S.gtrSp && S.gtrSp[k]); },
    hasGuitarPerm: function (k) { return k === 'strat' || !!st.gtr[k]; },
    guitarCount: function () { return GUITAR_IDS.filter(function (k) { return k !== 'strat' && st.gtr[k]; }).length; },
    price: function (pid, yen) { return prices[pid] || ('¥' + yen); },
    spBought: function () { return st.spBought; },
    init: function () {
      var n = nat(); if (!n) return Promise.resolve();
      return n.getProducts({ productIdentifiers: [IAP_FULL, IAP_SP].concat(GUITAR_IDS.filter(function (k) { return GUITARS[k].pid; }).map(function (k) { return GUITARS[k].pid; })) }).then(function (r) { ((r && r.products) || []).forEach(function (p) { if (p.priceString) prices[p.identifier] = p.priceString; }); }).catch(function () {})
        .then(function () { return n.getPurchases(); }).then(function (r) { owned(((r && r.purchases) || []).filter(function (x) { return !x.revocationDate; }).map(function (x) { return x.productIdentifier; })); }).catch(function () {});
    },
    /* 広告削除＋特典（買い切り）。resolve {ok} / {ok:false,cancel} / {ok:false,msg} */
    buyFull: function () {
      var n = nat();
      if (!n) return simBuy('Web版の動作確認用', 'この購入は疑似的に成功扱いになります（課金は発生しません）。<br>iPhoneアプリ版ではApp Storeの本物の課金になります。').then(function (ok) { if (ok) { owned([IAP_FULL]); return { ok: true }; } return { ok: false, cancel: true }; });
      return n.purchaseProduct({ productIdentifier: IAP_FULL, quantity: 1 }).then(function () { owned([IAP_FULL]); return { ok: true }; }).catch(function (e) {
        var m = String((e && e.message) || e || ''); if (/cancel|キャンセル/i.test(m)) return { ok: false, cancel: true };
        return { ok: false, msg: '購入できませんでした。通信状況を確認して、もう一度お試しください。' };
      });
    },
    /* ギター（買い切り）。resolve {ok} / {ok:false,cancel} / {ok:false,msg} */
    buyGuitar: function (k) {
      var n = nat(), g = GUITARS[k]; if (!g || !g.pid) return Promise.resolve({ ok: false, msg: 'このギターは購入できません' });
      if (!n) return simBuy('Web版の動作確認用', g.name + 'の疑似購入です（課金は発生しません）。<br>iPhoneアプリ版ではApp Storeの本物の課金になります。').then(function (ok) { if (ok) { owned([g.pid]); return { ok: true }; } return { ok: false, cancel: true }; });
      return n.purchaseProduct({ productIdentifier: g.pid, quantity: 1 }).then(function () { owned([g.pid]); return { ok: true }; }).catch(function (e) {
        var m = String((e && e.message) || e || ''); if (/cancel|キャンセル/i.test(m)) return { ok: false, cancel: true };
        return { ok: false, msg: '購入できませんでした。通信状況を確認して、もう一度お試しください。' };
      });
    },
    /* スキルポイント（消耗型・何度でも購入可）。成功したら呼び出し側でSPを加算する */
    buySp: function () {
      var n = nat();
      if (!n) return simBuy('Web版の動作確認用', 'スキルポイント +' + IAP_SP_AMOUNT + ' の疑似購入です（課金は発生しません）。').then(function (ok) { if (ok) { st.spBought++; persist(); return { ok: true }; } return { ok: false, cancel: true }; });
      return n.purchaseProduct({ productIdentifier: IAP_SP, quantity: 1, isConsumable: true }).then(function (t) {
        var id = t && (t.transactionId || t.id); if (id && st.tx.indexOf(id) >= 0) return { ok: false, msg: 'この購入はすでに受け取り済みです。' };
        if (id) st.tx.push(id); st.spBought++; persist(); return { ok: true };
      }).catch(function (e) {
        var m = String((e && e.message) || e || ''); if (/cancel|キャンセル/i.test(m)) return { ok: false, cancel: true };
        if (/pending|承認/i.test(m)) return { ok: false, msg: '購入の承認待ちです。承認されるとスキルポイントが届きます。' };
        return { ok: false, msg: '購入できませんでした。通信状況を確認して、もう一度お試しください。' };
      });
    },
    restore: function () {
      var n = nat(); if (!n) return Promise.resolve({ ok: true, found: st.full ? 1 : 0 });
      return n.restorePurchases().then(function () { return n.getPurchases(); }).then(function (r) { owned(((r && r.purchases) || []).filter(function (x) { return !x.revocationDate; }).map(function (x) { return x.productIdentifier; })); return { ok: true, found: st.full ? 1 : 0 }; })
        .catch(function () { return { ok: false, msg: '復元できませんでした。通信状況とApple IDのサインインを確認してください。' }; });
    }
  };
})();

/* ===== 全画面広告：iPhoneアプリ版はAdMob、Web版は3秒の表示テスト ===== */
var Ads = {
  show: function () {
    var n = (window.BZNative && BZNative.isNative && BZNative.ads) ? BZNative.ads : null;
    if (n) return n.showInterstitial().then(function (ok) { if (!ok && n.lastError) { var why = n.lastError(); if (typeof UI !== 'undefined' && UI.toast) UI.toast('広告を読み込めませんでした' + (why ? '\n（' + why + '）' : '')); } return ok; }).catch(function () { return false; });
    return new Promise(function (res) {
      var m = $('#adSim'), t = 3; $('#adSimT').textContent = t; m.classList.add('on');
      var iv = setInterval(function () { t--; $('#adSimT').textContent = t; if (t <= 0) { clearInterval(iv); m.classList.remove('on'); res(true); } }, 1000);
    });
  }
};
