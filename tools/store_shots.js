// App Store 用スクリーンショット（iPhone 6.7インチ 1290x2796）を、実際のゲーム画面から撮る。
// 使い方: node tools/store_shots.js <出力フォルダ>   例: node tools/store_shots.js /tmp/store_all
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const out = process.argv[2] || '/tmp/store_all'; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 3 }); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => {
    localStorage.setItem('kst_cfg_v1', JSON.stringify({ sound: false, bgm: false, speed: 0, guitar: 'strat', offset: 0 }));
    setInterval(function () { try { if (!window.__liveNotes) return; var n = window.__liveNotes(), t = window.__liveT(); for (var i = 0; i < n.length; i++) { var x = n[i]; if (x.state) continue; if (x.t - t < 0.02 && x.t - t > -0.04) { window.__liveJudgeNow(x.t - t + (Math.random() - 0.5) * 0.06); break; } } } catch (e) {} }, 6);
  });
  await page.goto('file://' + path.resolve(__dirname, '../www/index.html')); await page.waitForTimeout(800);
  await page.screenshot({ path: out + '/t00_title.png' });
  await page.click('#tNew'); await page.waitForTimeout(300);
  async function kind() { return page.evaluate(() => { const on = s => document.querySelector(s) && document.querySelector(s).classList.contains('on'); if (on('#live')) return on('#lvCard') ? 'livecard' : 'live'; if (on('#sheet')) return 'sheet'; if (on('#choice')) return 'choice'; if (on('#msg')) return 'msg'; return 'other'; }); }
  let n = 0, liveShots = 0, msgShots = 0, step = 0, lastBg = '', liveT0 = 0;
  while (step < 1500 && (liveShots < 5 || msgShots < 10)) {
    step++; const k = await kind();
    if (k === 'msg') {
      const bg = await page.evaluate(() => { const e = document.querySelector('#bg'); return e ? e.style.backgroundImage.slice(-40) : ''; });
      if (bg !== lastBg && msgShots < 10) { lastBg = bg; await page.waitForTimeout(500); await page.screenshot({ path: out + '/m' + String(msgShots++).padStart(2, '0') + '_msg.png' }); }
      await page.evaluate(() => { document.querySelector('#tap').click(); }); await page.waitForTimeout(30);
    } else if (k === 'sheet') { await page.evaluate(() => { const bs = [...document.querySelectorAll('#sheetBox .btn, #sheetBox button')].filter(b => !b.classList.contains('dis')); const pick = bs.find(b => /この名前|つづける|とじる|はい|ok/.test(b.textContent)) || bs[0]; if (pick) pick.click(); }); await page.waitForTimeout(60);
    } else if (k === 'choice') { if (msgShots < 10 && step % 7 === 0) await page.screenshot({ path: out + '/c' + String(n++).padStart(2, '0') + '_choice.png' }); await page.evaluate(() => { const b = document.querySelector('#choice button:not(.dis)'); if (b) b.click(); }); await page.waitForTimeout(60);
    } else if (k === 'livecard') { await page.screenshot({ path: out + '/l_card.png' }); await page.evaluate(() => { const c = document.getElementById('lvCard'); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }); await page.waitForTimeout(400);
    } else if (k === 'live') { if (!liveT0) liveT0 = Date.now(); if (liveShots < 5 && Date.now() - liveT0 > 1800 + liveShots * 2100) { await page.screenshot({ path: out + '/l' + String(liveShots++).padStart(2, '0') + '_live.png' }); } await page.waitForTimeout(250);
    } else { if (step % 50 === 0 && n < 8) await page.screenshot({ path: out + '/o' + String(n++).padStart(2, '0') + '_other.png' }); await page.waitForTimeout(120); }
    if (k !== 'live') liveT0 = liveT0 && k === 'livecard' ? 0 : liveT0;
  }
  console.log('msg', msgShots, 'live', liveShots, 'errors', errs.slice(0, 3)); await b.close();
})();
