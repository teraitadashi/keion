// App Store 用スクリーンショットのうち、恋愛シーン（デート・告白）を撮る。 node tools/store_shots_romance.js <出力フォルダ>
// ゲームを開始して最初のメッセージ待ちで止め、画面（背景・ヒロイン・セリフ）を組み立ててから撮影する。
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const SCENES = [
  { f: 'r1_festival', bg: 'festival', who: 'hinata', e: 'smile', o: 'yukata', t: '花火、きれいだね。……いっしょに見られて、よかった。' },
  { f: 'r2_shrine', bg: 'shrine', who: 'koharu', e: 'shy', o: 'winter', t: '初詣、来年もいっしょに来ようね。……約束だよ？' },
  { f: 'r3_confess', cg: 'confess_hinata', who: 'hinata', t: '……私も。ずっと、ずっと、好きだった。' },
  { f: 'r4_cafe', bg: 'cafe', who: 'shizuku', e: 'smile', o: 'casual', t: '今日は練習の話はなし。ふたりだけの時間にしよ？' },
];
(async () => {
  const out = process.argv[2] || '/tmp/store_romance'; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3 }); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => { localStorage.setItem('kst_cfg_v1', JSON.stringify({ sound: false, bgm: false, speed: 0, guitar: 'strat', offset: 0 })); });
  await page.goto('file://' + path.resolve(__dirname, '../www/index.html')); await page.waitForTimeout(800);
  await page.click('#tNew'); await page.waitForTimeout(300);
  for (let i = 0; i < 60; i++) {
    const k = await page.evaluate(() => { const on = s => document.querySelector(s) && document.querySelector(s).classList.contains('on'); if (on('#sheet')) return 'sheet'; if (on('#msg')) return 'msg'; return 'other'; });
    if (k === 'msg') break;
    if (k === 'sheet') await page.evaluate(() => { const bs = [...document.querySelectorAll('#sheetBox .btn, #sheetBox button')].filter(b => !b.classList.contains('dis')); const pick = bs.find(b => /この名前|つづける|とじる|はい|ok/.test(b.textContent)) || bs[0]; if (pick) pick.click(); });
    await page.waitForTimeout(150);
  }
  for (const s of SCENES) {
    await page.evaluate(s => { UI.cgOff(); if (s.cg) { UI.cg(s.cg); UI.hide(); } else { bg(s.bg); UI.show(s.who, s.e, s.o); } UI.say(s.who, s.t); }, s);
    await page.waitForTimeout(2600);
    await page.screenshot({ path: out + '/' + s.f + '.png' });
  }
  console.log('done', 'errors', errs.slice(0, 3)); await b.close();
})();
