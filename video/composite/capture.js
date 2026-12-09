// node capture.js stills t1,t2,...   |  node capture.js video <from> <to> <out.mp4>
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const FPS = 30;
const DIR = process.env.VID_DIR || __dirname;
(async () => {
  const [mode, a, b, out] = process.argv.slice(2);
  const tl = JSON.parse(fs.readFileSync(path.join(DIR, 'timeline.json')));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(DIR, 'scene.html'));
  await page.evaluate(tl => init(tl), tl);
  // warm fonts: render many times so every glyph subset is requested
  for (let t = 0; t < tl.total; t += 0.25) await page.evaluate(t => render(t), t);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  const stage = await page.$('#stage');
  if (mode === 'stills') {
    for (const t of a.split(',').map(Number)) {
      await page.evaluate(t => render(t), t);
      await stage.screenshot({ path: path.join(DIR, 'stills', `t${t.toFixed(1)}.png`) });
    }
  } else {
    const from = Number(a), to = Number(b);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const n0 = Math.round(from * FPS), n1 = Math.round(to * FPS);
    for (let n = n0; n < n1; n++) {
      await page.evaluate(t => render(t), n / FPS);
      const buf = await stage.screenshot({ type: 'jpeg', quality: 93 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (n % 300 === 0) console.error(out, n, '/', n1);
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
  }
  await browser.close();
})();
