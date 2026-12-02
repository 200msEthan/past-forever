const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
// Records the README's playground.gif frames. Run from the repo root:
//   node media/recorder/rec.js [width] [scale] && python3 media/recorder/make_gif.py
// Frames go to media/recorder/frames/ (git-ignored).
const OUT = path.join(__dirname, 'frames');
fs.mkdirSync(OUT, { recursive: true });
const PAGE = 'file://' + path.resolve(__dirname, '..', '..', 'docs', 'index.html');
const W = +process.argv[2] || 760, DSF = +process.argv[3] || 1;
const frames = []; let n = 0;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: 2600 }, deviceScaleFactor: DSF });
  await p.goto(PAGE); await p.waitForTimeout(1500);
  await p.addStyleTag({ content: '.kbd-hint,#own>details,#answers .gloss,.report,.copyl{display:none!important} textarea{caret-color:#f2b880;min-height:112px!important} details.how{display:none!important} body{padding-bottom:700px!important}' });
  // Long loops run in a worker; #run reads Stop until the answer is in, then Run again.
  const done = () => p.waitForFunction(() => document.getElementById('run').textContent === 'Run', null, { timeout: 30000 });
  await p.click('#ownb'); await p.waitForTimeout(800);
  // measure layout with the taller scene, then start clean
  await p.fill('#code', 'x = 1 / 7\nshow x\nshow x × 7'); await p.click('#run'); await done();
  const top = await p.locator('#code').boundingBox(), ans = await p.locator('#answers').boundingBox(), own = await p.locator('#own').boundingBox();
  
  const sy = await p.evaluate(() => scrollY);
  const clip = { x: own.x - 12, y: top.y - 14, width: own.width + 24, height: Math.ceil(ans.y + ans.height - top.y + 26) };
  console.log(JSON.stringify(clip));
  const shot = async (ms) => { const f = `f_${String(n++).padStart(3, '0')}.png`; await p.screenshot({ path: path.join(OUT, f), clip }); frames.push([f, ms]); };
  const reset = async () => { await p.evaluate(() => { document.getElementById('answers').hidden = true; const c = document.getElementById('code'); c.value = ''; c.dispatchEvent(new Event('input')); }); };
  const scene = async (src, hold) => {
    await reset(); await p.focus('#code'); await shot(600);
    for (const ch of src) { await p.keyboard.type(ch); if (ch !== ' ') await shot(ch === '\n' ? 220 : 70); }
    await shot(450);
    const r = await p.locator('#run').boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await shot(140); await p.mouse.up();
    await done(); await p.waitForTimeout(300); await shot(hold);
  };
  await scene('x = 1 / 7\nshow x\nshow x × 7', 2900);
  await scene('x = 5\nforever: x = x × x\nshow x', 3300);
  fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify(frames));
  await b.close();
})();
