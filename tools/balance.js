// 大会の勝ちやすさを、プレイヤーの正確さ(acc)とSPごとに何度も試して集計する（演奏そのものは省略）。 node tools/balance.js
// 使い方: 先に python3 build.py。 出力：各大会で「優勝・3位以内・通過」になった割合
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 430, height: 932 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(() => { localStorage.setItem('kst_cfg_v1', JSON.stringify({ sound: false, bgm: false, speed: 0 })); });
  await page.goto('file://' + path.resolve(__dirname, '../www/index.html')); await page.waitForTimeout(500);
  const res = await page.evaluate(async () => {
    window.__auto = true; var out = [];
    var EV = [ // [ラベル, 月, 学年, SP] 学年ごとの「ふつうの貯まり具合」
      ['高1 地区予選', 3, 0], ['高1 全国大会', 4, 0], ['高2 地区予選', 15, 1], ['高2 全国大会', 16, 1], ['高2 校内選考', 17, 1], ['高2 SA地区', 19, 1], ['高2 SA全国', 20, 1],
      ['高3 地区予選', 27, 2], ['高3 全国大会', 28, 2], ['高3 校内選考', 29, 2], ['高3 SA動画', 30, 2], ['高3 SA地区', 31, 2], ['高3 SA全国', 32, 2]];
    var SPS = { low: [60, 120, 200], mid: [150, 400, 700], high: [300, 800, 1400] };
    var ACCS = [0.6, 0.75, 0.85, 0.92, 0.97, 1.0];
    for (var e of EV) for (var spk of ['low', 'mid', 'high']) for (var acc of ACCS) {
      var win = 0, top3 = 0, pass = 0, n = 25, sc = 0;
      for (var i = 0; i < n; i++) {
        S = newState('早川', '奏太'); S.m = e[1]; S.sp = SPS[spk][e[2]]; S.bass = 'nagi'; S.drum = 'mahiru'; S.flags.bandFormed = 1; S.met = { hinata: 1, koharu: 1 };
        S.flags.kcNat0 = S.flags.kcNat1 = S.flags.kcNat2 = 1; S.flags.saRep = S.flags.saRepY2 = 1; S.flags.saVid = 1; S.flags.saNat1 = S.flags.saNat2 = 1;
        var last = null; window.playLive = async function () { var a = Math.max(0, Math.min(1, acc + (Math.random() - 0.5) * 0.05)); var s = liveScore(a, false); last = s; return { acc: a, score: s, grade: 'A', aborted: false, songs: [{ acc: a }] }; };
        var before = JSON.stringify(S.res); S.__rank = null;
        try { await Story.end(e[1]); } catch (er) { out.push('ERR ' + e[0] + ' ' + er.message); break; }
        sc += last || 0;
        var txt = JSON.stringify(S.res) + JSON.stringify(S.flags);
        var r = S.res; var label = '';
        if (e[0].indexOf('地区予選') >= 0) { label = r.kcq[e[2]] || ''; if (/通過/.test(label)) win++; }
        else if (e[0].indexOf('全国大会') >= 0) { label = r.kc[e[2]] || ''; if (/最優秀/.test(label)) win++; if (/最優秀|優秀/.test(label)) top3++; }
        else if (e[0].indexOf('校内選考') >= 0) { label = r.saIn || ''; if (/代表/.test(label)) win++; }
        else if (e[0].indexOf('動画') >= 0) { label = String(S.flags.saVid); if (S.flags.saVid) win++; }
        else if (e[0].indexOf('SA地区') >= 0) { label = r.sagp || ''; if (/全国へ/.test(label)) win++; }
        else if (e[0].indexOf('SA全国') >= 0) { label = r.sa || ''; if (/グランプリ（/.test(label) && !/準/.test(label)) win++; if (/グランプリ|準グランプリ/.test(label)) top3++; }
      }
      out.push([e[0], spk, acc, 'score~' + Math.round(sc / n), 'win/pass ' + Math.round(win / n * 100) + '%', 'top3 ' + Math.round(top3 / n * 100) + '%']);
    }
    return out;
  });
  const by = {}; res.forEach(r => { if (typeof r === 'string') { console.log(r); return; } (by[r[0]] = by[r[0]] || []).push(r); });
  for (const k in by) { console.log('■', k); by[k].filter(r => r[1] === 'mid').forEach(r => console.log('   mid SP  acc', r[2], r[3], r[4], r[5])); const lo = by[k].filter(r => r[1] === 'low' && r[2] === 1.0)[0], hi = by[k].filter(r => r[1] === 'high' && r[2] === 1.0)[0]; console.log('   acc1.0 lowSP:', lo[3], lo[4], lo[5], '／ highSP:', hi[3], hi[4], hi[5]); }
  console.log('errors', errs.slice(0, 3)); await b.close();
})();
