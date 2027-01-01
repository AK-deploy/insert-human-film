// Bundles the film page. node tools/build.mjs [epoch.json] [chain.json]
// The games and machines come from the entry's repository as they are; the numbers come from one stored epoch.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const REPO = process.env.IH_REPO || new URL('../../insert-human', import.meta.url).pathname;      // the entry's repository, checked out beside this one
const [epochPath = `${REPO}/site/data/epoch.json`, chainPath = `${REPO}/site/data/chain.json`] = process.argv.slice(2);
const src = {};
for (const g of ['blink', 'ghost', 'chase', 'shell', 'walker', 'mirror']) src[g] = readFileSync(`${REPO}/pool/games/${g}.js`, 'utf8');
for (const m of ['oddball', 'tracker', 'mover', 'blind', 'centre']) src[m] = readFileSync(`${REPO}/pool/machines/${m}.js`, 'utf8');
writeFileSync('film/sources.json', JSON.stringify(src));
const e = JSON.parse(readFileSync(epochPath, 'utf8')), chain = existsSync(chainPath) ? JSON.parse(readFileSync(chainPath, 'utf8')) : { netuid: null };
const slim = { epoch: e.epoch, netuid: e.netuid, block: e.block, blockHash: e.blockHash, local: !!e.local, line: e.line, burn: e.burn, weights: e.weights, pots: e.pots,
  games: e.games.map((g) => ({ id: g.id, name: g.name, born: g.born, hash: g.hash, state: g.state, chance: g.chance, people: g.people, machines: g.machines, gap: g.gap, bits: g.bits, maker: g.maker, filedBlock: g.filedBlock,
    evalHash: ((e.filed && e.filed.games.find((x) => x.hash === g.hash)) || {}).evalHash || e.blockHash })),
  standin: (e.rawPlays || []).some((p) => String(p.session).startsWith('standin') || String(p.seat || '').startsWith('standin')),
  machines: e.machines.map((m) => ({ id: m.id, hash: m.hash, state: m.state, score: m.score, owner: m.owner, filedBlock: m.filedBlock })),
  luck: Object.fromEntries(e.games.map((g) => [g.id, e.input && e.input.blind[g.hash]])), chain: { netuid: chain.netuid, name: chain.name, block: chain.block, uids: chain.uids } };
writeFileSync('film/data.json', JSON.stringify(slim));
await build({ entryPoints: ['film/main.js'], bundle: true, format: 'esm', target: 'es2022', outfile: 'film/bundle.js', logLevel: 'warning' });
await build({ entryPoints: ['film/timeline.js'], bundle: true, format: 'esm', target: 'es2022', outfile: 'film/timeline.bundle.js', logLevel: 'warning' });
console.log('built; epoch', slim.epoch, slim.local ? '(local run)' : 'subnet ' + slim.netuid, 'games', slim.games.map((g) => g.id + ':' + g.state).join(' '));
