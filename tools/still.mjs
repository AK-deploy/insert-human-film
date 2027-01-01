// node tools/still.mjs 1,5,9.5 [samples] [scale]   draws those moments, and a contact sheet of them
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { chromePath, serve, GPU } from './lib.mjs';
const times = process.argv[2].split(',').map(Number), samples = Number(process.argv[3] ?? 8);
mkdirSync('out/st', { recursive: true });
const srv = await serve(), b = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--mute-audio', ...GPU] });
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 600))); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 400)); });
await p.goto(srv.url + '/film/index.html?x=1' + (process.env.SHADOW ? '&shadow=' + process.env.SHADOW : '') + (process.env.QUERY ? '&' + process.env.QUERY : '')); await p.waitForFunction(() => window.film, null, { timeout: 45000 });
const names = [];
for (const t of times) { const t0 = Date.now(); const f = `out/st/${t.toFixed(2)}.jpg`; writeFileSync(f, Buffer.from(await p.evaluate(([t, s]) => film.shot(t, s, 0.9), [t, samples]), 'base64')); names.push(f); process.stdout.write(`${t}:${Date.now() - t0}ms `); }
await b.close(); srv.close();
const cols = Math.min(3, names.length), rows = Math.ceil(names.length / cols);
spawnSync('/opt/homebrew/bin/ffmpeg', ['-v', 'error', '-y', ...names.flatMap((n) => ['-i', n]), '-filter_complex', names.map((_, i) => `[${i}:v]scale=640:360[v${i}]`).join(';') + ';' + names.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${names.length}:layout=${names.map((_, i) => `${(i % cols) * 640}_${Math.floor(i / cols) * 360}`).join('|')}` + (names.length === 1 ? '' : ''), 'out/sheet.jpg'], { stdio: 'inherit' });
console.log('\nout/sheet.jpg', cols + 'x' + rows);
