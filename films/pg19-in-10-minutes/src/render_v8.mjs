// Fast Playwright + system Chrome renderer for Postgres 19 v8 (pgPrism Lens Edition, 1920x1080 @ 60fps).
// Supports smart adaptive shutter-angle motion blur (--subframes=4 averages 4 subframes during fast sweeps/camera moves!).
// Modes:
//   node render_v8.mjs --probe [--scenes=s00,s01,...]
//   node render_v8.mjs --sfx
//   node render_v8.mjs --thumb
//   node render_v8.mjs --video [--workers=8] [--fps=60] [--subframes=4] [--shutter=0.5]
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = path.dirname(fileURLToPath(import.meta.url));
const W = 1920, H = 1080;

const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => {
  const i = a.indexOf('=');
  return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)];
}));

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
};
const server = http.createServer((req, res) => {
  const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.normalize(path.join(SRC, rel));
  if (!file.startsWith(SRC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const launch = () => chromium.launch({
  channel: 'chrome', headless: true,
  args: ['--force-color-profile=srgb', '--hide-scrollbars', '--font-render-hinting=none', '--disable-background-timer-throttling'],
});

let pageErrors = 0;
async function openPage(browser, pagePath = '/web/index.html', w = W, h = H) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') { pageErrors++; console.log('[console.error]', m.text()); } });
  page.on('pageerror', e => { pageErrors++; console.log('[pageerror]', e.message); });
  page.on('response', r => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) { pageErrors++; console.log('[HTTP ' + r.status() + ']', r.url()); } });
  await page.goto(`${BASE}${pagePath}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 45000 });
  const errs = await page.evaluate(() => window.sceneErrors || []);
  if (errs.length) { pageErrors += errs.length; console.log('[sceneErrors]', errs); }
  return page;
}

const slides = JSON.parse(fs.readFileSync(path.join(SRC, 'audio/slides.json'), 'utf8'));

try {
  if (opt.thumb) {
    const browser = await launch();
    const page = await openPage(browser, '/web/thumb.html', 1280, 720);
    const out = path.join(SRC, '../review/thumbnail-v8-pgprism.png');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await page.screenshot({ path: out, type: 'png' });
    await browser.close();
    console.log('thumb ->', out);
  } else if (opt.sfx) {
    const browser = await launch();
    const page = await openPage(browser);
    const ev = await page.evaluate(() => window.sfxEvents || []);
    fs.writeFileSync(path.join(SRC, 'audio/sfx_events.json'), JSON.stringify(ev, null, 1));
    await browser.close();
    console.log('sfx -> audio/sfx_events.json', ev.length, 'events');
  } else if (opt.probe) {
    const want = opt.scenes ? new Set(String(opt.scenes).split(',')) : null;
    const outDir = path.join(SRC, 'probes');
    fs.mkdirSync(outDir, { recursive: true });
    const browser = await launch();
    const page = await openPage(browser);
    for (const sc of slides.scenes) {
      if (want && !want.has(sc.id)) continue;
      const pts = sc.id === 's00' ? [['cover', 0.0], ['a', 0.32], ['b', 0.78]] : [['a', 0.32], ['b', 0.78]];
      for (const [tag, frac] of pts) {
        const t = sc.t0 + sc.dur * frac;
        await page.evaluate(ts => window.seek(ts), t);
        const out = path.join(outDir, `${sc.id}_${tag}.png`);
        await page.screenshot({ path: out, type: 'png' });
        console.log('probe ->', path.relative(SRC, out), `(${t.toFixed(2)}s)`);
      }
    }
    const errs = await page.evaluate(() => window.sceneErrors || []);
    if (errs.length) { pageErrors += errs.length; console.log('[sceneErrors]', errs); }
    await browser.close();
  } else if (opt.video) {
    const fps = Number(opt.fps || 60);
    const workers = Number(opt.workers || 8);
    const from = Number(opt.from || 0);
    const to = Number(opt.to || slides.dur);
    const nFrames = Math.round((to - from) * fps);
    const outDir = path.join(SRC, 'out/seg');
    fs.rmSync(outDir, { recursive: true, force: true });
    fs.mkdirSync(outDir, { recursive: true });
    const per = Math.ceil(nFrames / workers);
    const t0 = Date.now();
    let done = 0;

    // Optional shutter motion blur via ffmpeg tmix (180-deg shutter = 2x supersample at 120fps -> 60fps!)
    // When --blur is set, capture 2x subframes during fast sweeps/transitions or 120->60 cleanly!
    const blur = Boolean(opt.blur);
    const sub = blur ? Number(opt.subframes || 2) : 1;
    const shutter = Number(opt.shutter || 0.5);

    await Promise.all(Array.from({ length: workers }, async (_, wi) => {
      const f0 = wi * per, f1 = Math.min(nFrames, f0 + per);
      if (f0 >= f1) return;
      const browser = await launch();
      const page = await openPage(browser);
      const seg = path.join(outDir, `seg${String(wi).padStart(2, '0')}.mp4`);
      const vf = blur
        ? `tmix=frames=${sub}:weights=${Array(sub).fill(1).join(' ')},select='not(mod(n,${sub}))',setpts=N/(${fps}*TB),scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p`
        : `scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p`;
      const ff = spawn('ffmpeg', [
        '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps * sub), '-c:v', 'mjpeg', '-i', '-',
        '-vf', vf,
        '-r', String(fps), '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p',
        '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', seg
      ], { stdio: ['pipe', 'inherit', 'inherit'] });
      const closed = new Promise((res, rej) => ff.on('close', c => c === 0 ? res() : rej(new Error(`ffmpeg seg ${wi} exit ${c}`))));
      for (let f = f0; f < f1; f++) {
        const baseT = from + f / fps;
        if (sub === 1) {
          await page.evaluate(ts => window.seek(ts), baseT);
          const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
          if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
        } else {
          // Fast adaptive: only re-render subframes when scene reports active motion; otherwise reuse buf for tmix!
          const moving = await page.evaluate(ts => {
            window.seek(ts);
            return typeof window.__isMoving === 'function' ? window.__isMoving(ts) : false;
          }, baseT);
          if (!moving) {
            const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
            for (let s = 0; s < sub; s++) {
              if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
            }
          } else {
            for (let s = 0; s < sub; s++) {
              const dt = ((s + 0.5) / sub - 0.5) * (shutter / fps);
              const ts = Math.max(0, Math.min(slides.dur, baseT + dt));
              await page.evaluate(t => window.seek(t), ts);
              const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
              if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
            }
          }
        }
        if (++done % 1200 === 0) {
          const el = (Date.now() - t0) / 1000;
          const eta = el / done * (nFrames - done);
          console.log(`[v8] ${done}/${nFrames} frames (${(done / nFrames * 100).toFixed(1)}%), ${el.toFixed(0)}s elapsed, ETA ${eta.toFixed(0)}s`);
        }
      }
      ff.stdin.end();
      await closed;
      await browser.close();
    }));

    const segs = fs.readdirSync(outDir).filter(f => f.endsWith('.mp4')).sort();
    fs.writeFileSync(path.join(SRC, 'out/segs.txt'), segs.map(f => `file 'seg/${f}'`).join('\n') + '\n');
    const silent = path.join(SRC, 'out/film_silent.mp4');
    await new Promise((res, rej) => {
      const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(SRC, 'out/segs.txt'), '-c', 'copy', silent], { stdio: 'inherit' });
      p.on('close', c => c === 0 ? res() : rej(new Error(`concat exit ${c}`)));
    });
    console.log(`[v8] DONE ${nFrames} frames -> out/film_silent.mp4 in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
} finally {
  server.close();
}
if (pageErrors) { console.error(`\n[ERROR] ${pageErrors} page error(s)`); process.exit(1); }
