const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
// Records the guide's zoom.gif frames: the hunt map in the playground, zooming in on the brightest liar three times.
// Run from the repo root:
//   node media/recorder/zoom.js && python3 media/recorder/make_gif.py media/zoom.gif
// Frames go to media/recorder/frames/ (git-ignored), the same place rec.js uses.
const OUT = path.join(__dirname, 'frames');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const PAGE = 'file://' + path.resolve(__dirname, '..', '..', 'docs', 'index.html');
const W = 480, H = 960;
const frames = []; let n = 0;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: 2600 }, deviceScaleFactor: 1 });
  await p.goto(PAGE); await p.waitForTimeout(1500);
  await p.addStyleTag({ content: '.report,.copyl,#answers .gloss,details.how,#tour,.top{display:none!important} body{padding-bottom:900px!important} #cap{font:700 19px/1.3 "JetBrains Mono",monospace;color:#82f6c0;padding:16px 4px 10px} #cap small{display:block;font:400 14px/1.45 "IBM Plex Sans",sans-serif;color:#96d6b8;margin-top:6px}' });
  const done = () => p.waitForFunction(() => document.getElementById('run').textContent === 'Run', null, { timeout: 60000 });
  await p.click('#ownb'); await p.waitForTimeout(500);
  await p.locator('#chips .chip', { hasText: /^hunt$/i }).click();
  await p.click('#run'); await done(); await p.waitForTimeout(400);
  await p.addStyleTag({ content: '.more{display:none!important}' });
  await p.evaluate(() => { const c = document.createElement('div'); c.id = 'cap'; const a = document.getElementById('answers'); a.parentNode.insertBefore(c, a); });
  const cap = (t, s) => p.evaluate(([t, s]) => { const c = document.getElementById('cap'); c.textContent = t; const sm = document.createElement('small'); sm.textContent = s; c.appendChild(sm); }, [t, s]);
  const shot = async (ms) => {
    await p.evaluate(() => { const c = document.getElementById('cap'), a = document.getElementById('answers'); if (c.nextSibling !== a) a.parentNode.insertBefore(c, a); });
    const box = await p.locator('#cap').boundingBox();
    const f = `f_${String(n++).padStart(3, '0')}.png`;
    await p.screenshot({ path: path.join(OUT, f), clip: { x: 0, y: Math.max(0, box.y - 6), width: W, height: H } }); frames.push([f, ms]);
  };
  // the brightest square: the liar that looked calm the longest
  const brightest = () => p.evaluate(() => {
    let best = -1, bi = -1; const sq = [...document.querySelectorAll('#answers .sq')];
    sq.forEach((s, i) => { const o = parseFloat(s.style.opacity || '0'); if (o > best) { best = o; bi = i; } });
    return { i: bi, label: sq[bi].getAttribute('aria-label') };
  });
  await cap('Every square is one number', 'Start at 0. Square it, add the number, and repeat forever. Magenta: it goes wild. Brighter magenta looked calm for longer first.');
  await shot(3200);
  const titles = ['Zoom in on the brightest', 'Zoom in again', 'And again'];
  let last = '';
  for (let k = 0; k < 3; k++) {
    const { i, label } = await brightest();
    await p.locator('#answers .sq').nth(i).click(); await p.waitForTimeout(200); await shot(1600);
    const zb = p.locator('#answers .open', { hasText: 'Zoom in' });
    if (!(await zb.count())) break;
    await zb.click(); await done(); await p.waitForTimeout(400);
    const end = await p.evaluate(() => (document.getElementById('code').value.match(/ends in (\d+)/) || [])[1] || '');
    await cap(titles[k], 'Every number here ends in …' + end + '. The brightest square is the best liar so far.');
    await shot(2400);
    last = label;
  }
  const { i, label } = await brightest();
  await p.locator('#answers .sq').nth(i).click(); await p.waitForTimeout(200);
  const m = label.match(/= (\d+): .*looked calm for (\d+) digits/);
  if (m) await cap(m[1] + ' stays calm for ' + m[2] + ' digits', 'Then it goes wild. Past Forever looks past the calm and catches it.');
  await shot(4200);
  fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify(frames));
  await b.close();
})();
