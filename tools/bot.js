// 36ヶ月を自動プレイして、エラー・服装と背景の食い違い・出会う前の登場などを検査する
// 使い方: node tools/bot.js [out.json] [seed]   ※先に python3 build.py
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 1 }); const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const bias = process.env.BIAS || 'mix'; const skill = parseFloat(process.env.SKILL || '0.85');
  await page.addInitScript(([bias, skill]) => {
    localStorage.setItem('kst_cfg_v1', JSON.stringify({ sound: false, bgm: false, speed: 0, guitar: 'strat', offset: 0 }));
    window.__auto = true; window.__ts = 40; window.__sceneLog = []; window.__skill = skill; window.__bias = bias;
    var cnt = 0;
    window.__pickSheet = function (ids, html) {
      var ok = ids.filter(function (i) { return i !== 'back' && i !== 'menu' && i !== 'shop'; }); if (!ok.length) return ids[0];
      if (ids.indexOf('practice') >= 0) { cnt++; var w = bias === 'love' ? { practice: .1, gig: .1, talk: .4, date: .25, gift: .1, study: .05 } : bias === 'music' ? { practice: .55, gig: .3, talk: .08, date: .03, gift: .02, study: .02 } : { practice: .3, gig: .15, talk: .28, date: .13, gift: .09, study: .05 }; var r = Math.random(), a = 0; for (var k in w) { if (ok.indexOf(k) < 0) continue; a += w[k]; if (r < a) return k; } return ok[0]; }
      return ok[Math.floor(Math.random() * ok.length)];
    };
    setInterval(function () { // リズムゲームを自動でタップ
      try { if (!window.__liveNotes) return; var n = window.__liveNotes(), t = window.__liveT(); for (var i = 0; i < n.length; i++) { var x = n[i]; if (x.state) continue; if (x.t - t < 0.02 && x.t - t > -0.05) { if (Math.random() < window.__skill) window.__liveJudgeNow(x.t - t + (Math.random() - 0.5) * 0.08); break; } } } catch (e) {}
    }, 8);
  }, [bias, skill]);
  await page.goto('file://' + path.resolve(__dirname, '../www/index.html')); await page.waitForTimeout(500);
  await page.evaluate(() => { window.backToTitle = function () { window.__done = true; }; });
  await page.screenshot({ path: '/tmp/claude-0/-home-user-keion/c211b761-d0bc-5970-b2e5-c72125c14b9b/scratchpad/shot_title.png' });
  await page.click('#tNew'); const t0 = Date.now();
  while (Date.now() - t0 < 570000) { await page.waitForTimeout(1000); const st = await page.evaluate(() => ({ d: !!window.__done, e: window.__err || null, m: window.S ? S.m : -1 })); if (st.d || st.e) { if (st.e) errs.push('game: ' + st.e); break; } }
  const res = await page.evaluate(() => ({ S: window.S, log: window.__sceneLog }));
  const log = res.log || [], S = res.S || {};
  const viol = [];
  const SCH = { clubroom: 1, music: 1, class: 1, roof: 1, library: 1, corridor: 1, sakura: 1, gate: 1 };
  log.forEach(l => {
    const g = l.who; const o = l.outfit; const mon = l.mon;
    if (o === 'swim' && !(l.bg === 'beach' && (mon === 7 || mon === 8))) viol.push('swim:' + JSON.stringify(l));
    if (o === 'yukata' && !(l.bg === 'festival' && mon === 8)) viol.push('yukata:' + JSON.stringify(l));
    if (o === 'stage' && ['livehouse', 'hall', 'final', 'backstage', 'schoolfes'].indexOf(l.bg) < 0) viol.push('stage:' + JSON.stringify(l));
    if (o === 'winter' && [12, 1, 2, 3].indexOf(mon) < 0) viol.push('winter:' + JSON.stringify(l));
    if (o === 'casual' && SCH[l.bg]) viol.push('casual@school:' + JSON.stringify(l));
    if (o === 'uniform' && ['beach', 'festival'].indexOf(l.bg) >= 0) viol.push('uniform@' + l.bg + ':' + JSON.stringify(l));
    if (g === 'kotori' && l.m < 12) viol.push('kotori-early:' + JSON.stringify(l));
    if (g === 'shizuku' && l.m < 2) viol.push('shizuku-early:' + JSON.stringify(l));
  });
  const per = {}; log.forEach(l => { per[l.who] = (per[l.who] || 0) + 1; });
  console.log(JSON.stringify({ m: S.m, sp: S.sp, aff: S.aff, gf: S.gf, bass: S.bass, drum: S.drum, res: S.res, gigs: S.gigs, practice: S.practiceN, best: S.best, evStage: S.evStage, lines: per, errors: errs.slice(0, 8), violations: viol.slice(0, 15), nviol: viol.length }, null, 1));
  fs.writeFileSync(process.argv[2] || '/tmp/claude-0/-home-user-keion/c211b761-d0bc-5970-b2e5-c72125c14b9b/scratchpad/bot_out.json', JSON.stringify({ S, viol, log: log.length }));
  await b.close();
})();
