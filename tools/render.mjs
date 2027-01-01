// Draws the film frame by frame in headless Chrome and pipes the frames to FFmpeg, in short pieces.
//   node tools/render.mjs [--samples=24] [--fps=30] [--workers=2] [--part=3/20] [--redo=12-20] [--force] [--out=build/video.mp4] [--tag=name]
// A piece already on disk is kept unless it overlaps --redo (seconds) or --force is given.
// --part=i/n draws only the i-th of n equal shares of the film (for many machines at once) and does not join.
// SOFT=1 draws without a graphics card. CHROME=/path sets the browser.
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { chromePath, serve, GPU } from './lib.mjs';
const FFMPEG = process.env.FFMPEG || (existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg');
const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const { TOTAL } = await import('../film/timeline.bundle.js');
const FPS = Number(opt.fps ?? 30), SAMPLES = Number(opt.samples ?? 24), N = Math.round(TOTAL * FPS), PIECE = 2 * FPS;
const dir = `build/seg/${opt.tag ?? `s${SAMPLES}f${FPS}`}`; mkdirSync(dir, { recursive: true });
const redo = String(opt.redo ?? '').split(',').filter(Boolean).map((r) => r.split('-').map(Number));
const only = String(opt.only ?? '').split(',').filter(Boolean).map((r) => r.split('-').map(Number));     // --only=0-48,134-143: draw just these seconds, and do not join
let pieces = [];
for (let a = 0; a < N; a += PIECE) { const b = Math.min(N, a + PIECE), file = `${dir}/p-${String(a).padStart(5, '0')}.mp4`; pieces.push({ a, b, file, todo: opt.force || redo.some(([x, y]) => a / FPS < y && b / FPS > x) || !existsSync(file) }); }
let mine = pieces;
if (opt.part) { const [i, n] = String(opt.part).split('/').map(Number); mine = pieces.filter((_, k) => k % n === i - 1); }
if (only.length) mine = pieces.filter((p) => only.some(([x, y]) => p.a / FPS < y && p.b / FPS > x));
const queue = mine.filter((p) => p.todo);
console.log(`${N} frames at ${FPS} fps, ${SAMPLES} samples; ${pieces.length} pieces, ${queue.length} to draw here`);
const COLOUR = ['-pix_fmt', 'yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
function encoder(p) {
  const tmp = p.file.replace('.mp4', '.part.mp4');
  const ff = spawn(FFMPEG, ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', String(opt.crf ?? 16), '-g', String(PIECE), '-bf', '2', ...COLOUR, tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  return { ff, done: new Promise((ok, no) => ff.on('close', (c) => (c === 0 ? (renameSync(tmp, p.file), ok()) : no(new Error(`ffmpeg ${c} on ${p.file}`))))) };
}
const srv = await serve(); let drawn = 0; const started = Date.now();
async function worker(id) {
  const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--mute-audio', ...GPU] });
  const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', (e) => console.log(`[w${id} pageerror]`, e.message.slice(0, 400)));
  await page.goto(`${srv.url}/film/index.html?x=1${process.env.SHADOW ? '&shadow=' + process.env.SHADOW : ''}${opt.query ? '&' + opt.query : ''}`); await page.waitForFunction('!!window.film', null, { timeout: 180000 });
  if (opt.release && (await page.evaluate(() => film.notForRelease))) { console.log('refusing: this build is marked not for release'); process.exit(3); }
  for (let p; (p = queue.shift()); ) {
    const { ff, done } = encoder(p);
    for (let f = p.a; f < p.b; f++) {
      const buf = Buffer.from(await page.evaluate(([t, s]) => film.shot(t, s), [(f + 0.5) / FPS, SAMPLES]), 'base64');   // the page hands over the finished frame
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      drawn++;
    }
    ff.stdin.end(); await done;
    const left = queue.reduce((a, q) => a + q.b - q.a, 0), rate = drawn / ((Date.now() - started) / 1000);
    console.log(`w${id} ${p.file.split('/').pop()}  ${rate.toFixed(2)} fps, about ${(left / rate / 60).toFixed(1)} min left`);
  }
  await browser.close();
}
await Promise.all(Array.from({ length: Math.min(Number(opt.workers ?? 2), Math.max(1, queue.length)) }, (_, i) => worker(i + 1)));
srv.close();
if (!opt.part && !only.length) {
  const out = opt.out ?? 'build/video.mp4';
  writeFileSync(`${dir}/list.txt`, pieces.map((p) => `file '${p.file.split('/').pop()}'`).join('\n'));
  const r = spawnSync(FFMPEG, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-c', 'copy', '-movflags', '+faststart', out], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(1);
  console.log(`wrote ${out} in ${((Date.now() - started) / 1000).toFixed(0)} s`);
}
