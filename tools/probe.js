// probe.js — run a scene headlessly, report timing, and save check frames.
// usage: node tools/probe.js <scene> [outDir] [frame,frame,...]
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

(async () => {
  const scene = process.argv[2];
  const out = process.argv[3] || '/tmp/probe';
  const want = (process.argv[4] || '').split(',').filter(Boolean).map(Number);
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const url = (process.env.BASE || 'file://' + path.resolve(__dirname, '..')) + '/index.html' + `?scene=${scene}&capture=1` + (process.env.DEBUG ? '&debug=1' : '');
  await page.goto(url);
  await page.waitForTimeout(500);
  if (errors.length) console.log('ERRORS', errors);
  await page.waitForFunction(() => typeof M !== 'undefined' && M.scene && document.querySelector('canvas'));
  const pathPts = [];
  let r;
  for (let i = 0; i < 700; i++) {
    r = await page.evaluate(() => {
      const s = stepFrame();
      return { ...s, x: M.x, y: M.y, state: M.state };
    });
    pathPts.push([Math.round(r.x), Math.round(r.y), r.state]);
    if (want.includes(i) || (want.length === 0 && i % 30 === 0)) {
      const b64 = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', 0.9));
      fs.writeFileSync(path.join(out, `${scene}-${String(i).padStart(4, '0')}.jpg`), Buffer.from(b64.split(',')[1], 'base64'));
    }
    if (r.done || r.problem) break;
  }
  const notes = await page.evaluate(() => M.notes);
  const caught = pathPts.findIndex((p) => p[2] !== 'run');
  console.log(JSON.stringify({ scene, frames: r.frame, seconds: +(r.frame / 30).toFixed(2), problem: r.problem, caughtAt: +(caught / 30).toFixed(2), notes: notes.length, errors }));
  console.log(pathPts.filter((_, i) => i % 6 === 0).map((p) => p.slice(0, 2).join(',')).join(' '));
  await browser.close();
})();
