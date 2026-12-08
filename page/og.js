// node page/og.js -> docs/og.png and docs/sing.png, the pictures shown when someone shares a link (needs Playwright)
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(__dirname, 'og.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(__dirname, '..', 'docs', 'og.png') }); console.log('built docs/og.png');
  // sing.png: the real roll page, title on the left and the roll scaled up on the right, at rest before the first note
  const q = await b.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 2 });
  await q.goto('file://' + path.join(__dirname, '..', 'docs', 'sing.html')); await q.evaluate(() => document.fonts.ready);
  // the page's own <style> comes later than an added tag, so these need !important
  await q.addStyleTag({ content: 'body{padding:0!important;overflow:hidden!important;height:640px!important}main{max-width:none!important;margin:0!important}main>*:not(h1):not(.machine){display:none!important}h1{position:absolute!important;left:80px!important;top:150px!important;width:500px!important;font-size:54px!important}.machine{position:absolute!important;left:630px!important;top:84px!important;width:354px!important;max-width:none!important;transform:scale(1.6)!important;transform-origin:0 0!important}' });
  await q.evaluate(() => window.dispatchEvent(new Event('resize'))); await q.waitForTimeout(800);
  await q.evaluate(() => window.setT(9.3)); await q.waitForTimeout(300);
  await q.screenshot({ path: path.join(__dirname, '..', 'docs', 'sing.png'), scale: 'css' }); console.log('built docs/sing.png');
  await b.close();
})();
