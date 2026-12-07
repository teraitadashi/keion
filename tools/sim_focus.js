// 「1人の女の子だけを狙う」プレイを自動で何十回も遊んで、全国制覇（SA優勝）と告白成功の割合を調べる（無課金）
// 使い方: python3 build.py のあと  node tools/sim_focus.js <回数> <腕前0〜1> <狙う子> [並列数]   例: node tools/sim_focus.js 24 0.85 hinata 6
const { chromium } = require('playwright'); const path = require('path');
const N = +process.argv[2] || 12, SKILL = parseFloat(process.argv[3] || '0.85'), FOCUS = process.argv[4] || 'hinata', PAR = +process.argv[5] || 6, PBEST = parseFloat(process.env.PBEST || '0.6'), WTS = process.env.WTS || '{"practice":0.34,"gig":0.2,"talk":0.36,"date":0.06,"gift":0.04}';
(async () => {
  const b = await chromium.launch(); const out = [];
  async function one(idx) {
    const ctx = await b.newContext({ viewport: { width: 430, height: 932 } }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(([skill, focus, pbest, wts]) => {
      localStorage.setItem('kst_cfg_v1', JSON.stringify({ sound: false, bgm: false, speed: 0, guitar: 'strat', offset: 0 }));
      window.__auto = true; window.__ts = 40; window.__skill = skill; window.__focus = focus;
      window.__pickSheet = function (ids) {
        var ok = ids.filter(function (i) { return ['back', 'menu', 'shop', 'gshop', 'buy', 'restore', 'full'].indexOf(i) < 0; }); if (!ok.length) return ids[0];
        if (ids.indexOf('hinata') >= 0 || ids.indexOf('nagi') >= 0 || ids.indexOf('koharu') >= 0) { return ok.indexOf(focus) >= 0 ? focus : ok[Math.floor(Math.random() * ok.length)]; }
        if (ids.indexOf('practice') >= 0) {
          var w = JSON.parse(wts); var r = Math.random() * 1.0, a = 0;
          for (var k in w) { if (ok.indexOf(k) < 0) continue; a += w[k]; if (r < a) return k; } return ok.indexOf('study') >= 0 && Math.random() < .5 ? 'study' : ok[0];
        }
        if (ids.indexOf('go') >= 0) return 'go';
        return ok[Math.floor(Math.random() * ok.length)];
      };
      window.__pickChoice = function (opts) {
        var best = -1, bi = 0;
        for (var i = 0; i < opts.length; i++) { var t = opts[i].t || ''; if (/想いを伝える/.test(t) && t.indexOf(CH[focus].full) >= 0) return i; }
        var sc = opts.map(function (o) { return window.__scoreMap && window.__scoreMap[o.t] != null ? window.__scoreMap[o.t] : -1; });
        if (Math.random() < pbest) { for (var j = 0; j < sc.length; j++) if (sc[j] > best) { best = sc[j]; bi = j; } return bi; }
        return Math.floor(Math.random() * opts.length);
      };
      setInterval(function () { try { if (!window.__liveNotes) return; var n = window.__liveNotes(), t = window.__liveT(); for (var i = 0; i < n.length; i++) { var x = n[i]; if (x.state) continue; if (x.t - t < 0.02 && x.t - t > -0.05) { if (Math.random() < window.__skill) window.__liveJudgeNow(x.t - t + (Math.random() - 0.5) * 0.08); break; } } } catch (e) {} }, 8);
    }, [SKILL, FOCUS, PBEST, WTS]);
    await page.goto('file://' + path.resolve(__dirname, '../www/index.html')); await page.waitForTimeout(400);
    await page.evaluate((skill) => { window.playLive = async function (o) { var a = Math.max(0, Math.min(1, skill + (Math.random() - 0.5) * 0.1)); var sc = liveScore(a, false); S.hist.push({ m: S.m, t: o.title, s: sc }); return { acc: a, score: sc, grade: 'A', aborted: false, songs: o.songs.map(function () { return { acc: a }; }) }; }; window.backToTitle = function () { window.__done = true; }; window.__scoreMap = {}; try { for (var g in Talk.data) Talk.data[g].forEach(function (s) { s.Q.forEach(function (q) { window.__scoreMap[q[0]] = Math.max(window.__scoreMap[q[0]] || 0, q[2]); }); }); } catch (e) {} }, SKILL);
    await page.click('#tNew'); const t0 = Date.now();
    while (Date.now() - t0 < 900000) { await page.waitForTimeout(700); const st = await page.evaluate(() => ({ d: !!window.__done, e: window.__err || null })); if (st.d || st.e) { if (st.e) errs.push('game ' + st.e); break; } }
    const r = await page.evaluate((f) => ({ champ: !!S.flags.saChampion, gf: S.gf, aff: Math.round(S.aff[f] || 0), sp: S.sp, m: S.m, res: S.res, hist: (S.hist || []).filter(function (h) { return /コンテスト|スニーカー|選考/.test(h.t); }).map(function (h) { return h.t.slice(0, 12) + ':' + h.s; }), kcq: S.res.kcq }), FOCUS);
    r.errs = errs.slice(0, 2); await ctx.close(); return r;
  }
  let next = 0; await Promise.all(Array.from({ length: PAR }, async () => { while (next < N) { const i = next++; try { out.push(await one(i)); } catch (e) { out.push({ err: String(e) }); } } }));
  const ok = out.filter(r => r.m != null);
  const champ = ok.filter(r => r.champ).length, love = ok.filter(r => r.gf === FOCUS).length, both = ok.filter(r => r.champ && r.gf === FOCUS).length;
  const affs = ok.map(r => r.aff).sort((a, c) => a - c);
  console.log(JSON.stringify({ games: ok.length, skill: SKILL, focus: FOCUS, champ: (champ / ok.length * 100).toFixed(0) + '%', confess: (love / ok.length * 100).toFixed(0) + '%', both: (both / ok.length * 100).toFixed(0) + '%', affs: affs.join(","), affMedian: affs[Math.floor(affs.length / 2)], affMin: affs[0], affMax: affs[affs.length - 1], sp: ok.map(r => r.sp).sort((a, c) => a - c)[Math.floor(ok.length / 2)], sas: ok.map(r => (r.res.sa || "").slice(0, 3)).join(","), errs: ok.flatMap(r => r.errs).slice(0, 3) }));
  await b.close();
})();
