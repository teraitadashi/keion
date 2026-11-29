// 画面を実際に操作してスクリーンショットを撮る（iPhone 14 Pro Max 430x932）。 node tools/smoke.js <出力フォルダ> [最大枚数]
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const out = process.argv[2] || '/tmp/shots'; const maxShots = +process.argv[3] || 16; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1 }); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('kst_cfg_v1', JSON.stringify({ sound: false, bgm: false, speed: 0, guitar: new URLSearchParams(location.search).get('g') || 'strat', offset: 0 }));
    setInterval(function () { try { if (!window.__liveNotes) return; var n = window.__liveNotes(), t = window.__liveT(); for (var i = 0; i < n.length; i++) { var x = n[i]; if (x.state) continue; if (x.t - t < 0.02 && x.t - t > -0.04) { window.__liveJudgeNow(x.t - t + (Math.random() - 0.5) * 0.06); break; } } } catch (e) {} }, 6);
  });
  await page.goto('file://' + path.resolve(__dirname, '../www/index.html') + (process.argv[4] || '')); await page.waitForTimeout(600);
  await page.screenshot({ path: out + '/00_title.png' }); await page.click('#tNew'); await page.waitForTimeout(300); await page.screenshot({ path: out + '/01_name.png' });
  let shots = 2, step = 0, lastKind = '', seen = {};
  async function kind() { return page.evaluate(() => { const on = s => document.querySelector(s) && document.querySelector(s).classList.contains('on'); if (on('#live')) return on('#lvCard') ? 'livecard' : 'live'; if (on('#sheet')) return 'sheet'; if (on('#choice')) return 'choice'; if (on('#msg')) return 'msg'; return 'other'; }); }
  while (shots < maxShots && step < 900) {
    step++; const k = await kind();
    const key = k + ':' + (await page.evaluate(() => (document.querySelector('#bg') || {}).style && document.querySelector('#bg').style.backgroundImage.slice(-30)));
    if (!seen[k] || (step % 40 === 0)) { seen[k] = (seen[k] || 0) + 1; if (seen[k] <= 3) { await page.screenshot({ path: out + '/' + String(shots).padStart(2, '0') + '_' + k + '.png' }); shots++; } }
    if (k === 'sheet') { await page.evaluate(() => { const bs = [...document.querySelectorAll('#sheetBox .btn, #sheetBox button')].filter(b => !b.classList.contains('dis')); const pick = bs.find(b => /この名前|つづける|とじる|はい|ok/.test(b.textContent)) || bs[0]; if (pick) pick.click(); }); }
    else if (k === 'choice') { await page.evaluate(() => { const b = document.querySelector('#choice button:not(.dis)'); if (b) b.click(); }); }
    else if (k === 'msg') { await page.evaluate(() => { document.querySelector('#tap').click(); }); await page.waitForTimeout(30); }
    else if (k === 'livecard') { await page.evaluate(() => { const c = document.getElementById('lvCard'); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }); await page.waitForTimeout(400); }
    else if (k === 'live') { await page.waitForTimeout(900); }
    else await page.waitForTimeout(120);
  }
  console.log('shots', shots, 'errors', errs.slice(0, 3)); await b.close();
})();
