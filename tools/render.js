// render.js — film each scene headlessly, frame by frame, into its own mp4.
// usage: node tools/render.js <outDir> <scene> [scene ...]
// Needs playwright and ffmpeg. Every run produces the identical clip.
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');

async function film(browser, scene, outDir) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto((process.env.BASE || 'file://' + path.resolve(__dirname, '..')) + '/index.html' + `?scene=${scene}&capture=1`);
  await page.waitForFunction(() => typeof M !== 'undefined' && M.scene && document.querySelector('canvas'));

  const tmp = path.join(outDir, `${scene}.tmp.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise((res) => ff.on('close', res));

  let r;
  let frames = 0;
  do {
    r = await page.evaluate(() => {
      const s = stepFrame();
      return { ...s, jpg: document.querySelector('canvas').toDataURL('image/jpeg', 0.92) };
    });
    const buf = Buffer.from(r.jpg.split(',')[1], 'base64');
    if (!ff.stdin.write(buf)) await new Promise((res) => ff.stdin.once('drain', res));
    frames++;
  } while (!r.done && !r.problem && frames < 900);
  ff.stdin.end();
  const code = await closed;
  const notes = await page.evaluate(() => M.notes);
  await page.close();
  if (code !== 0 || r.problem || errors.length) throw new Error(`${scene}: ${r.problem || errors.join('; ') || 'ffmpeg failed'}`);
  fs.renameSync(tmp, path.join(outDir, `${scene}.mp4`));
  fs.writeFileSync(path.join(outDir, `${scene}.json`), JSON.stringify({ scene, frames, notes }));
  console.log(`${scene}: ${frames} frames, ${(frames / 30).toFixed(2)} s, ${notes.length} notes`);
}

(async () => {
  const [outDir, ...scenes] = process.argv.slice(2);
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  for (const s of scenes) await film(browser, s, outDir);
  await browser.close();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
