// アイコン(1024)とスプラッシュ(2732)をPNGで書き出す
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.goto('file://' + path.resolve(__dirname, 'icon.html') + '#1024'); await p.waitForTimeout(300);
  await (await p.$('#c')).screenshot({ path: path.resolve(__dirname, 'icon_rgb.png') });
  const s = await b.newPage({ viewport: { width: 1366, height: 1366 }, deviceScaleFactor: 2 });
  await s.setContent(`<html><body style="margin:0;width:1366px;height:1366px;background:linear-gradient(#1a0a4a,#7a2aa8);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Hiragino Sans','Noto Sans CJK JP',sans-serif"><img src="file://${path.resolve(__dirname, 'icon_rgb.png')}" style="width:300px;border-radius:66px"><div style="color:#fff;font-size:64px;font-weight:900;margin-top:40px;letter-spacing:.1em">軽音部ストーリー</div><div style="color:#ffd6f0;font-size:28px;font-weight:800;margin-top:10px;letter-spacing:.3em">頂点のステージへ</div></body></html>`);
  await s.waitForTimeout(300); await s.screenshot({ path: path.resolve(__dirname, 'splash_rgb.png') });
  await b.close();
})();
