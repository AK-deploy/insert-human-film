// Writes out/events.json: every moment the soundtrack needs, read from the film page itself.
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromePath, serve, GPU } from './lib.mjs';
mkdirSync('out', { recursive: true });
const srv = await serve(), b = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--mute-audio', ...GPU] });
const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
p.on('pageerror', (e) => console.log('PAGE', e.message.slice(0, 600)));
await p.goto(srv.url + '/film/index.html'); await p.waitForFunction(() => window.film, null, { timeout: 45000 });
const ev = await p.evaluate(() => film.events()); writeFileSync('out/events.json', JSON.stringify(ev, null, 1));
await b.close(); srv.close();
console.log('board changes', ev.board.length, 'taps', ev.taps.length, 'verdicts', ev.verdicts.map((v) => `${v.t.toFixed(2)} ${v.who} ${v.pass ? 'PASS' : 'FAIL'}`).join(' | '), 'coins', ev.coins.length, 'fast moves', ev.moves.map((m) => m.from + '-' + m.to).join(' '));
