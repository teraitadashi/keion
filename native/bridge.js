// Capacitorのネイティブ機能（課金・触覚）をゲーム本体から使うための橋渡し（IIFEにまとめてwww/native.jsへ）
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { AdMob, InterstitialAdPluginEvents } from '@capacitor-community/admob';
import { ADMOB_INTERSTITIAL_ID, ADMOB_IS_TEST } from './ads-config.js';

var adsReady = null;
function adsInit() {
  if (adsReady) return adsReady;
  adsReady = (async function () {
    // アプリを開いてすぐ「トラッキング許可（ATT）」を聞く。広告の準備(AdMob初期化)より先に行う（拒否しても広告は表示される）
    try { var st = await AdMob.trackingAuthorizationStatus(); if (st && st.status === 'notDetermined') await AdMob.requestTrackingAuthorization(); } catch (e) {}
    try { await AdMob.initialize({}); } catch (e) {}
  })();
  return adsReady;
}
// 全画面広告を1本表示し、閉じられるまで待つ（失敗しても60秒で先へ進む）
function showInterstitial() {
  return adsInit().then(function () {
    return new Promise(function (resolve) {
      var done = false, hs = [];
      function fin(ok) { if (done) return; done = true; hs.forEach(function (h) { try { h.remove(); } catch (e) {} }); resolve(ok); }
      Promise.all([
        AdMob.addListener(InterstitialAdPluginEvents.Dismissed, function () { fin(true); }),
        AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, function () { fin(false); }),
        AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, function () { fin(false); })
      ]).then(function (a) { hs = a; });
      AdMob.prepareInterstitial({ adId: ADMOB_INTERSTITIAL_ID, isTesting: ADMOB_IS_TEST })
        .then(function () { return AdMob.showInterstitial(); })
        .catch(function () { fin(false); });
      setTimeout(function () { fin(false); }, 60000);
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
  ads: isNative ? { init: adsInit, showInterstitial: showInterstitial } : null,
  purchases: isNative ? {
    getProducts: function (o) { return NativePurchases.getProducts({ productIdentifiers: o.productIdentifiers, productType: PURCHASE_TYPE.INAPP }); },
    purchaseProduct: function (o) { return NativePurchases.purchaseProduct({ productIdentifier: o.productIdentifier, productType: PURCHASE_TYPE.INAPP, quantity: o.quantity || 1 }); },
    restorePurchases: function () { return NativePurchases.restorePurchases(); },
    getPurchases: function () { return NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP }); }
  } : null
};
