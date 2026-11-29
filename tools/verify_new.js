// 今回の修正（ギター画面・キスのシーン・紫のふち・水色のバー）を画面で確認する。 node tools/verify_new.js <出力フォルダ>
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const out = process.argv[2] || '/tmp/verify'; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1 }); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => { localStorage.setItem('kst_cfg_v1', JSON.stringify({ sound: false, bgm: false, speed: 0, guitar: 'strat', offset: 0 })); });
  await page.goto('file://' + path.resolve(__dirname, '../www/index.html')); await page.waitForTimeout(700);
  await page.click('#tNew'); await page.waitForTimeout(300);
  for (let i = 0; i < 60; i++) {
    const k = await page.evaluate(() => { const on = s => document.querySelector(s) && document.querySelector(s).classList.contains('on'); if (on('#sheet')) return 'sheet'; if (on('#msg')) return 'msg'; return 'other'; });
    if (k === 'msg') break;
    if (k === 'sheet') await page.evaluate(() => { const bs = [...document.querySelectorAll('#sheetBox .btn, #sheetBox button')].filter(b => !b.classList.contains('dis')); const pick = bs.find(b => /この名前|つづける|とじる|はい|ok/.test(b.textContent)) || bs[0]; if (pick) pick.click(); });
    await page.waitForTimeout(150);
  }
  // 1) 人物の縁（紫のふち取りが無いか）：水色の背景に立ち絵を出す
  await page.evaluate(() => { UI.cgOff(); bg('sakura'); UI.show('hinata', 'smile', 'uniform'); UI.say('hinata', '縁の確認。'); }); await page.waitForTimeout(1500);
  await page.screenshot({ path: out + '/1_portrait.png' });
  // 2) ギター画面
  await page.evaluate(() => { S.sp = 400; UI.hideMsg(); window.__g = guitarMenu(); }); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/2_guitar.png' });
  await page.evaluate(() => { document.querySelectorAll('#sheetBox .btn')[1].click(); }); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/3_guitar_buy.png' });
  await page.evaluate(() => { [...document.querySelectorAll('#sheetBox .btn')].find(b => /SPで買う/.test(b.textContent)).click(); }); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/4_guitar_after.png' });
  const st = await page.evaluate(() => ({ sp: S.sp, g: CFG.guitar, own: S.gtrSp }));
  await page.evaluate(() => { [...document.querySelectorAll('#sheetBox .btn')].pop().click(); }); await page.waitForTimeout(300);
  // 3) 設定画面
  await page.evaluate(() => { window.__c = cfgMenu(); }); await page.waitForTimeout(300); await page.screenshot({ path: out + '/5_cfg.png' });
  await page.evaluate(() => { [...document.querySelectorAll('#sheetBox .btn')].pop().click(); }); await page.waitForTimeout(300);
  // 4) 行動メニューにギターショップがあるか／プレゼント・デートの値段
  await page.evaluate(() => { window.__a = actionMenu(); }); await page.waitForTimeout(400); await page.screenshot({ path: out + '/6_action.png' });
  const hasShop = await page.evaluate(() => /ギターショップ/.test(document.querySelector('#sheetBox').textContent));
  await page.evaluate(() => { [...document.querySelectorAll('#sheetBox .btn')].find(b => /プレゼント/.test(b.textContent)).click(); }); await page.waitForTimeout(400); await page.screenshot({ path: out + '/7_gift.png' });
  // 5) キスのシーン（エンディング）
  await page.evaluate(() => { window.__auto = true; S.sp = 100; S.met = { hinata: 1, nagi: 1, mahiru: 1, koharu: 1 }; S.aff = { hinata: 95 }; S.bass = 'nagi'; S.drum = 'mahiru'; S.flags.bandFormed = 1; S.res.sa = 'グランプリ（1位）'; S.flags.saChampion = 1; window.__pickChoice = function (o) { for (var i = 0; i < o.length; i++) if (/ひなた/.test(o[i].t)) return i; return 0; }; window.__shots = []; window.__end = Story.ending(); });
  let kiss = 0; for (let i = 0; i < 80 && kiss < 2; i++) { await page.waitForTimeout(250); const k = await page.evaluate(() => { const c = document.querySelector('#cg'); return c && c.classList.contains('on') ? c.style.backgroundImage.slice(-30) + (c.classList.contains('kiss') ? ' KISS' : '') : ''; }); if (/kiss/i.test(k) && /KISS/.test(k)) { await page.screenshot({ path: out + '/8_kiss' + kiss + '.png' }); kiss++; await page.waitForTimeout(600); } }
  console.log(JSON.stringify({ st, hasShop, kissShots: kiss, errors: errs.slice(0, 5) })); await b.close();
})();
