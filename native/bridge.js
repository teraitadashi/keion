// Capacitorのネイティブ機能（課金・触覚）をゲーム本体から使うための橋渡し（IIFEにまとめてwww/native.jsへ）
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { AdMob, InterstitialAdPluginEvents } from '@capacitor-community/admob';
import { ADMOB_INTERSTITIAL_ID, ADMOB_IS_TEST } from './ads-config.js';

var adsReady = null, adReady = false, adReadyAt = 0, adLoading = null, adErr = '';
function tmo(p, ms, tag) { return Promise.race([p, new Promise(function (res) { setTimeout(function () { res({ __timeout: tag || 'timeout' }); }, ms); })]); }
function errText(e) { var m = String((e && (e.message || e.errorMessage)) || e || ''); var c = e && (e.code || e.errorCode); return (c != null ? c + ' ' : '') + m.slice(0, 60); }
function adsInit() {
  if (adsReady) return adsReady;
  adsReady = (async function () {
    // アプリを開いてすぐ「トラッキング許可（ATT）」を聞く。広告の準備(AdMob初期化)より先に行う（拒否しても広告は表示される）。返事待ちで止まらないよう、時間で区切る
    try { var st = await tmo(AdMob.trackingAuthorizationStatus(), 3000, 'att-status'); if (st && st.status === 'notDetermined') await tmo(AdMob.requestTrackingAuthorization(), 90000, 'att'); } catch (e) {}
    try { var r = await tmo(AdMob.initialize({}), 12000, 'init'); if (r && r.__timeout) adErr = 'init-timeout'; } catch (e) { adErr = 'init ' + errText(e); }
    preloadAd();
  })();
  return adsReady;
}
// 全画面広告を先に読み込んでおく（出すときにすぐ出せる）。読み込みに失敗したら、何度かやり直す
function loadAd(tries) {
  return tmo(AdMob.prepareInterstitial({ adId: ADMOB_INTERSTITIAL_ID, isTesting: ADMOB_IS_TEST }), 15000, 'load-timeout').then(function (r) {
    if (r && r.__timeout) throw new Error(r.__timeout);
    adReady = true; adReadyAt = Date.now();
  }).catch(function (e) {
    adReady = false; adErr = 'load ' + errText(e);
    if (tries > 1) return new Promise(function (res) { setTimeout(res, 1500); }).then(function () { return loadAd(tries - 1); });
    throw e;
  });
}
function preloadAd() {
  if (adLoading) return adLoading;
  adLoading = loadAd(3).catch(function () {}).then(function () { adLoading = null; });
  return adLoading;
}
// 全画面広告を1本表示し、閉じられるまで待つ（失敗しても先へ進める。失敗の理由は lastError() で見られる）
function showInterstitial() {
  return adsInit().then(function () {
    return new Promise(function (resolve) {
      var done = false, hs = [], shown = false;   // done=true のあとは、遅れて広告を出さない（後から突然出るのを防ぐ）
      function fin(ok, why) { if (done) return; done = true; hs.forEach(function (h) { try { h.remove(); } catch (e) {} }); if (!ok && why) adErr = why; adReady = false; resolve(ok); setTimeout(preloadAd, 1500); }
      Promise.all([
        AdMob.addListener(InterstitialAdPluginEvents.Showed, function () { shown = true; }),
        AdMob.addListener(InterstitialAdPluginEvents.Dismissed, function () { fin(true); }),
        AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, function (e) { fin(false, 'show ' + errText(e)); })
      ]).then(function (a) { hs = a; if (done) hs.forEach(function (h) { try { h.remove(); } catch (e) {} }); });
      // 読み込み済みで新しければそのまま出す。読み込み中なら待つ。古い・無ければ読み込み直す（読み込み済みの広告は1時間で期限切れ）
      (adLoading || Promise.resolve()).then(function () { if (done) return null; var fresh = adReady && (Date.now() - adReadyAt) < 45 * 60 * 1000; return fresh ? null : loadAd(3); })
        .then(function () { if (done) return null; return AdMob.showInterstitial(); })
        .catch(function (e) { fin(false, 'show ' + errText(e)); });
      setTimeout(function () { if (!shown) fin(false, 'not-shown'); }, 25000);   // 25秒たっても出なければあきらめる
      setTimeout(function () { fin(false, 'timeout'); }, 120000);
    });
  });
}

var isNative = false;
try { isNative = Capacitor.isNativePlatform(); } catch (e) {}

window.BZNative = {
  isNative: isNative,
  haptic: function (style) {
    try { Haptics.impact({ style: style === 'HEAVY' ? ImpactStyle.Heavy : ImpactStyle.Light }); } catch (e) {}
  },
  ads: isNative ? { init: adsInit, showInterstitial: showInterstitial, lastError: function () { return adErr; } } : null,
  purchases: isNative ? {
    getProducts: function (o) { return NativePurchases.getProducts({ productIdentifiers: o.productIdentifiers, productType: PURCHASE_TYPE.INAPP }); },
    purchaseProduct: function (o) { return NativePurchases.purchaseProduct({ productIdentifier: o.productIdentifier, productType: PURCHASE_TYPE.INAPP, quantity: o.quantity || 1 }); },
    restorePurchases: function () { return NativePurchases.restorePurchases(); },
    getPurchases: function () { return NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP }); }
  } : null
};
