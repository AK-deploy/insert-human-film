// Takes the real pages the film shows. node tools/capture.mjs [site url]
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { chromePath } from './lib.mjs';
const SITE = process.argv[2] || 'https://insert-human.pages.dev', REPO = process.env.IH_REPO || new URL('../../insert-human', import.meta.url).pathname;
const EPOCH = process.argv[3] ? new URL('../' + process.argv[3], import.meta.url).pathname : null;      // a stored epoch to score again; without one, the site's own build
const b = await chromium.launch({ executablePath: chromePath(), headless: true, args: ['--mute-audio'] });
const shot = async (url, file, { w = 1440, h = 900, wait = 2500, clip } = {}) => {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3 })).newPage();
  await p.goto(url, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {}); await p.waitForTimeout(wait);
  writeFileSync(file, await p.screenshot({ type: 'png', clip })); await p.context().close(); console.log(file);
};
await shot(SITE + '/chain/', 'film/cap/chain.png', { w: 880, h: 550 });
await shot(SITE + '/unsolved/', 'film/cap/unsolved.png', { w: 880, h: 550 });
await shot(SITE + '/machines/', 'film/cap/machines.png', { w: 880, h: 550 });
await shot('https://github.com/AK-deploy/insert-human/actions/workflows/validator.yml', 'film/cap/actions.png', { w: 1012, h: 632, wait: 4000 });
await b.close();
// the real words of the check anyone can run
const out = execFileSync('node', EPOCH ? ['tools/recheck.mjs', EPOCH] : ['tools/recheck.mjs', 'site/data/epoch.json', 'site/pool'], { cwd: REPO, encoding: 'utf8', timeout: 600000 });
writeFileSync('film/recheck.json', JSON.stringify({ cmd: EPOCH ? 'node tools/recheck.mjs epoch.json' : 'node tools/recheck.mjs site/data/epoch.json site/pool', out: out.trim().split('\n') }));
console.log(out.trim());
