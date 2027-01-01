// The film as a page: film.draw(t) draws any moment from its time alone.
import * as THREE from 'three';
import { makeLens } from './lens.js';
import * as W from './world.js';
import * as S from './stations.js';
import { take } from './crt.js';
import SRC from './sources.json';
import D from './data.json';
import RECHECK from './recheck.json';
import { FPS, TOTAL, T, CAPTIONS, SEED, TAP, N, MODEL, NET } from './timeline.js';

await Promise.all(['700 40px "Atkinson Hyperlegible"', '400 40px "Atkinson Hyperlegible"', '400 40px "JetBrains Mono"', '700 40px "JetBrains Mono"'].map((f) => document.fonts.load(f)));
const width = 1920, height = 1080;
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), preserveDrawingBuffer: true, antialias: false });
renderer.setSize(width, height, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 200);
const { sun } = W.studio(scene, renderer);
const { ease, out, span, mix } = S;
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const game = (id) => D.games.find((g) => g.id === id);

// ---- the arcade: one cabinet for people, three for programs, a board that counts
const human = W.cabinet({}); scene.add(human);
const bots = ['oddball', 'tracker', 'mover'].map((id, i) => { const c = W.cabinet({ body: W.RED, trim: W.INK, marquee: [id.toUpperCase()], lit: W.INK, ink: W.RED, button: W.INK }); c.scale.setScalar(0.74); c.position.set(1.42 + i * 0.82, 0, -0.1); c.rotation.y = -0.1 - i * 0.05; scene.add(c); c.userData.who = id; return c; });
const board = W.flipBoard(57, 17, 0.04); board.position.set(2.24, 2.18, -0.55); scene.add(board);
const post = W.matte('#101211', 0.6); for (const x of [-0.9, 0.9]) scene.add(W.box(0.05, 1.75, 0.05, post, 2.24 + x, 0.875, -0.6));
const clock = []; for (let k = 0; k <= Math.round(MODEL.loop * 2); k++) clock.push([T.tries + k * 0.5, [(k * 0.5).toFixed(1)], 2]);
board.plan([[15.8, [`${N.oddball}  ${N.tracker}  ${N.mover}`, 'OF 100']], [20.3, ['LUCK', `${N.luck}`]], [24.4, ['']], ...clock,
  [36.6, ['STOPPED', `${MODEL.stopped[0]} OF ${MODEL.stopped[1]}`]], [38.9, ['RUNNING', `${MODEL.running[0]} OF ${MODEL.running[1]}`]], [41.2, [String(MODEL.paused)], 2], [43.7, [String(MODEL.live)], 2]]);
const hand = S.pointer(); scene.add(hand);
const click = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), new THREE.MeshBasicMaterial({ color: W.RED, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); scene.add(click);

// ---- the subnet: games on chain, what they earn
const RX = 6.9;
const rack = S.rack(RX, T.subnet); scene.add(rack);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.2), W.rawMaterial(W.dotText([NET === null ? 'BITTENSOR TESTNET' : `TESTNET SUBNET ${NET}`], { fg: W.YEL, bg: '#0d0f0e', dot: 12, pad: 2, aspect: 2.3 / 0.2 }))); sign.position.set(RX, 2.47, -0.48); scene.add(sign);
scene.add(W.box(2.4, 0.26, 0.04, W.paint('#0d0f0e', { rough: 0.5, env: 0.25 }), RX, 2.47, -0.505, 0.008));
const pay = S.payout(RX, T.pay); pay.visible = false; scene.add(pay);

// ---- the bench: a play is checked, a round is drawn, two things earn nothing
const BX = 10.3, VX = 11.5, black = W.paint('#0d0f0e', { rough: 0.5, clear: 0.3, env: 0.25 });
scene.add(W.box(0.95, 0.78, 0.6, black, BX, 0.39, 0.05, 0.02)); { const c = W.contact(1.9, 1.6, 0.5); c.position.x = BX; scene.add(c); }
const judge = W.cabinet({ marquee: ['VALIDATOR'] }); judge.position.set(VX, 0, 0); judge.rotation.y = -0.12; scene.add(judge);
const slip = S.ticket(JSON.stringify(TAP).replaceAll(',', ', ')); scene.add(slip);
const shell = game('shell'), blk = S.block(shell.evalHash); scene.add(blk);
const seeds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 14, 10), W.paint(W.INK, { rough: 0.3, clear: 0.8, env: 0.4 }), 14); seeds.castShadow = true; scene.add(seeds);
const SX = 12.85; scene.add(W.box(1.25, 0.86, 0.5, black, SX, 0.43, 0.05, 0.02)); { const c = W.contact(2.2, 1.5, 0.5); c.position.x = SX; scene.add(c); }
const ghost = game('ghost'), mover = D.machines.find((m) => m.id === 'mover');
const twin = W.cartridge('Walker', 'the same file, filed again', game('walker').hash); twin.position.set(SX - 0.36, 1.1, 0.12); twin.rotation.x = -0.12; twin.scale.setScalar(1.35); scene.add(twin);
const seen = W.cartridge('mover', `filed after ${ghost.name}`, mover.hash, W.RED); seen.position.set(SX + 0.34, 1.1, 0.12); seen.rotation.x = -0.12; seen.scale.setScalar(1.35); scene.add(seen);
const stampA = S.stampMesh('COPY: 0', 0.44), stampB = S.stampMesh('HAD SEEN IT: 0', 0.56); scene.add(stampA, stampB);

// ---- the wall: real pages, as they were on the day the film was made
const PX = [14.7, 16.6, 18.5, 20.4];
const loader = new THREE.TextureLoader(), page = async (name) => { const t = await loader.loadAsync(`/film/cap/${name}.png`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const term = W.canvasTexture(1600, 1000, (x, w, h) => {
  x.fillStyle = '#0b0d0c'; x.fillRect(0, 0, w, h); x.textBaseline = 'top';
  const cmd = RECHECK.cmd.split(' '); x.fillStyle = '#9a9f9c'; x.font = '400 58px "JetBrains Mono", monospace'; x.fillText('$ ' + cmd.slice(0, 2).join(' '), 70, 110); x.fillText('    ' + cmd.slice(2).join(' '), 70, 190);
  RECHECK.out.forEach((line, i) => { const last = i === RECHECK.out.length - 1; x.fillStyle = last ? W.YEL : '#e9e6da'; x.font = `${last ? 700 : 400} ${last ? 170 : 50}px "JetBrains Mono", monospace`; x.fillText(line, 70, 350 + i * 90 + (last ? 110 : 0)); });
});
const walls = [await page('chain'), await page('actions'), term, await page('unsolved')].map((tex, i) => {
  const p = W.panel(tex, 1.6, 1.0); p.position.set(PX[i], 1.42, -0.1); p.rotation.y = (i % 2 ? -1 : 1) * 0.07; scene.add(p);
  scene.add(W.box(0.07, 0.95, 0.07, post, PX[i], 0.475, -0.16), W.box(0.6, 0.03, 0.34, post, PX[i], 0.015, -0.14)); const c = W.contact(1.6, 1.0, 0.4); c.position.set(PX[i], 0, -0.1); scene.add(c); return p;
});

// ---- what each screen shows, and when
const shellSeed = await sha(`${shell.evalHash}|${shell.hash}|0`);
const takes = {
  idle: take({ kind: 'attract', game: SRC.walker, seed: 'film', frames: 60 }),
  mine: take({ kind: 'replay', game: SRC.walker, seed: SEED, taps: TAP, hold: 700 }),
  bots: bots.map((b) => take({ kind: 'machine', game: SRC.walker, machine: SRC[b.userData.who], seed: SEED, speed: 5, hold: 2 })),
  botIdle: take({ kind: 'replay', game: SRC.walker, seed: SEED, taps: [], frames: 1 }),
  late: take({ kind: 'replay', who: 'machine', game: SRC.mirror, seed: 'film-mirror-2', taps: [], hold: 2 }),
  wait: take({ kind: 'attract', game: SRC.walker, seed: 'bench', frames: 200 }),
  again: take({ kind: 'replay', game: SRC.walker, seed: SEED, taps: TAP, hold: 2 }),
  drawn: take({ kind: 'attract', quiet: true, game: SRC.shell, seed: shellSeed, frames: 420 }),
  endIdle: take({ kind: 'attract', game: SRC.walker, seed: 'end', frames: 300 }),
};
const pick = (tk, from, t) => tk.frames[Math.max(0, Math.min(tk.frames.length - 1, Math.floor((t - from) * FPS + 1e-6)))];
const AGAIN = 85.4, DRAWN = 92.7;
function screens(t) {
  W.show(human.screen, t < T.round ? pick(takes.idle, 0, t) : t < T.tries ? pick(takes.mine, T.round, t) : t < T.end - 2 ? pick(takes.late, T.tries, t) : pick(takes.endIdle, T.end - 2, t));
  bots.forEach((b, i) => { const from = T.machines + 0.7 + i * 0.75; W.show(b.screen, t < from ? takes.botIdle.frames[0] : pick(takes.bots[i], from, t)); });
  W.show(judge.screen, t < AGAIN ? pick(takes.wait, T.proof - 3, t) : t < DRAWN ? pick(takes.again, AGAIN, t) : pick(takes.drawn, DRAWN, t));
}

// ---- things that move
const v = new THREE.Vector3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0);
const slot = new THREE.Vector3(VX + 0.05, 0.5, 0.44), bench = new THREE.Vector3(BX, 0.8, 0.1), glass = new THREE.Vector3(VX, 1.34, 0.22);
function props(t) {
  // the pointer creeps toward the screen and gets there four seconds after the round is over
  const u = span(t, T.tries, MODEL.loop), on = t > T.builder + 0.4 && t < 40.9;
  hand.visible = on; const k = Math.min(1, Math.max(0, u)), e = k * k * (3 - 2 * k);
  hand.position.set(mix(0.78, 0.1, e) + Math.sin(t * 2.1) * 0.006, mix(1.0, 1.39, e) + Math.sin(t * 1.7) * 0.006, mix(1.0, 0.33, e)); hand.rotation.set(-0.183 * e, -0.25 * (1 - e), 0.08);
  const c = span(t, T.tries + MODEL.loop, 0.6); click.visible = c > 0 && c < 1; click.position.set(0.1, 1.39, 0.34); click.rotation.x = -0.183; click.scale.setScalar(0.02 + out(c) * 0.16); click.material.opacity = 0.9 * (1 - c);
  pay.visible = t > T.pay - 0.2;
  // the slip of paper: printed on the bench, then into the validator's slot
  const a = out(span(t, T.proof + 0.5, 0.5)), b = ease(span(t, AGAIN - 1.2, 1.0));
  slip.visible = t > T.proof + 0.45 && b < 1; slip.position.lerpVectors(bench, slot, b); slip.position.y += Math.sin(b * Math.PI) * 0.5 + 0.02; slip.scale.set(Math.max(0.001, a) * (1 - b * 0.75), 1 - b * 0.6, 1); slip.rotation.set(mix(-Math.PI / 2 + 0.25, 0, b), b * -0.12, 0);
  // the block lands on the bench and sends the round across
  const d = span(t, 89.9, 0.55), fell = Math.min(1, Math.max(0, d)), bounce = d > 1 ? Math.abs(Math.sin((d - 1) * 9)) * 0.05 * Math.exp(-(d - 1) * 4) : 0;
  blk.visible = t > 89.85; blk.position.set(BX, 0.78 + 0.21 + (1 - fell * fell) * 2.6 + bounce, 0.06); blk.rotation.y = 0.22 + (1 - fell) * 1.4;
  for (let i = 0; i < 14; i++) { const s = span(t, 91.5 + i * 0.07, 0.9); if (s <= 0 || s >= 1) { m4.compose(zero, q4, zero); } else { v.lerpVectors(blk.position, glass, ease(s)); v.y += Math.sin(s * Math.PI) * 0.45; m4.compose(v, q4, one); } seeds.setMatrixAt(i, m4); }
  seeds.instanceMatrix.needsUpdate = true;
  // two stamps
  [[stampA, twin, 97.0], [stampB, seen, 99.2]].forEach(([st, on2, at]) => { const s = out(span(t, at, 0.16)); st.material.opacity = s; st.position.set(on2.position.x, on2.position.y - 0.085, on2.position.z + 0.07); st.rotation.set(-0.12, 0, -0.1); st.scale.setScalar(1 + (1 - s) * 1.5); });
  const r = out(span(t, 95.2, 0.7)); twin.visible = seen.visible = r > 0; twin.position.y = seen.position.y = 1.1 + (1 - r) * 0.5;
}

// ---- the camera: where it is, what it looks at, how wide, how much falls out of focus
const KEYS = [
  { t: 0, p: [0.05, 1.44, 1.42], l: [0, 1.31, 0.19], fov: 31, ap: 0.004 },
  { t: 4.7, p: [-0.05, 1.46, 1.52], l: [0, 1.31, 0.19], fov: 31, ap: 0.004 },
  { t: 9.6, p: [-1.15, 1.5, 3.25], l: [0.25, 1.12, 0], fov: 30, ap: 0.012 },
  { t: 11.2, p: [-0.6, 1.5, 3.5], l: [0.8, 1.05, 0], fov: 30, ap: 0.012 },
  { t: 15.4, p: [2.35, 1.22, 2.55], l: [2.24, 0.98, 0], fov: 30, ap: 0.01 },
  { t: 19.5, p: [2.5, 1.75, 3.4], l: [2.24, 1.95, -0.5], fov: 28, ap: 0.012 },
  { t: 23.6, p: [2.1, 1.9, 3.1], l: [2.24, 2.12, -0.55], fov: 26, ap: 0.012 },
  { t: 26.0, p: [-0.95, 1.38, 2.5], l: [1.05, 1.44, -0.3], fov: 30, ap: 0.006 },
  { t: 35.4, p: [-0.8, 1.38, 2.3], l: [1.0, 1.44, -0.3], fov: 30, ap: 0.006 },
  { t: 37.0, p: [2.0, 2.0, 3.3], l: [2.24, 2.15, -0.55], fov: 26, ap: 0.012 },
  { t: 46.0, p: [2.6, 2.06, 3.0], l: [2.24, 2.16, -0.55], fov: 26, ap: 0.012 },
  { t: 48.2, p: [RX - 0.2, 1.8, 5.0], l: [RX, 1.58, -0.3], fov: 30, ap: 0.012 },
  { t: 52.6, p: [RX + 0.3, 1.5, 3.5], l: [RX + 0.1, 1.3, -0.1], fov: 30, ap: 0.012 },
  { t: 56.0, p: [RX - 0.5, 1.75, 4.2], l: [RX - 0.1, 1.62, -0.3], fov: 30, ap: 0.012 },
  { t: 60.2, p: [RX + 0.7, 1.85, 3.5], l: [RX + 0.3, 1.78, -0.3], fov: 30, ap: 0.012 },
  { t: 65.6, p: [RX + 1.0, 1.8, 3.2], l: [RX + 0.55, 1.75, -0.3], fov: 30, ap: 0.012 },
  { t: 67.2, p: [RX - 0.3, 1.5, 3.1], l: [RX - 0.1, 1.42, -0.1], fov: 30, ap: 0.012 },
  { t: 70.4, p: [RX - 0.2, 1.45, 3.4], l: [RX, 1.3, 0.2], fov: 30, ap: 0.012 },
  { t: 72.0, p: [RX - 0.6, 1.45, 3.9], l: [RX - 0.2, 1.02, 0.75], fov: 30, ap: 0.012 },
  { t: 77.0, p: [RX + 0.4, 1.3, 3.3], l: [RX + 0.1, 0.98, 0.75], fov: 30, ap: 0.012 },
  { t: 82.2, p: [RX + 0.7, 1.28, 3.15], l: [RX + 0.2, 0.98, 0.75], fov: 30, ap: 0.012 },
  { t: 84.0, p: [10.15, 1.25, 2.1], l: [10.45, 0.95, 0.1], fov: 30, ap: 0.01 },
  { t: 85.0, p: [10.5, 1.3, 2.5], l: [10.9, 0.95, 0.15], fov: 30, ap: 0.01 },
  { t: 86.8, p: [11.25, 1.45, 2.25], l: [VX, 1.28, 0.18], fov: 30, ap: 0.008 },
  { t: 89.4, p: [11.3, 1.46, 2.15], l: [VX, 1.29, 0.18], fov: 30, ap: 0.008 },
  { t: 90.6, p: [10.35, 1.35, 2.6], l: [10.75, 1.08, 0.1], fov: 30, ap: 0.01 },
  { t: 92.4, p: [10.5, 1.4, 2.8], l: [10.95, 1.15, 0.12], fov: 30, ap: 0.01 },
  { t: 95.4, p: [11.1, 1.45, 2.5], l: [11.3, 1.25, 0.15], fov: 30, ap: 0.01 },
  { t: 97.0, p: [SX - 0.1, 1.36, 2.3], l: [SX, 1.08, 0.14], fov: 30, ap: 0.01 },
  { t: 102.3, p: [SX + 0.25, 1.34, 2.1], l: [SX + 0.05, 1.09, 0.14], fov: 30, ap: 0.01 },
  { t: 104.0, p: [PX[0] - 0.15, 1.5, 3.1], l: [PX[0], 1.42, -0.1], fov: 30, ap: 0.01 },
  { t: 108.7, p: [PX[0] + 0.2, 1.47, 2.55], l: [PX[0], 1.44, -0.1], fov: 30, ap: 0.01 },
  { t: 110.2, p: [PX[1] - 0.15, 1.5, 2.9], l: [PX[1], 1.42, -0.1], fov: 30, ap: 0.01 },
  { t: 114.3, p: [PX[1] + 0.15, 1.48, 2.6], l: [PX[1], 1.44, -0.1], fov: 30, ap: 0.01 },
  { t: 115.8, p: [PX[2] - 0.15, 1.5, 2.9], l: [PX[2], 1.42, -0.1], fov: 30, ap: 0.01 },
  { t: 120.5, p: [PX[2] + 0.15, 1.48, 2.6], l: [PX[2], 1.44, -0.1], fov: 30, ap: 0.01 },
  { t: 122.2, p: [PX[3] - 0.15, 1.5, 2.9], l: [PX[3], 1.42, -0.1], fov: 30, ap: 0.01 },
  { t: 127.4, p: [PX[3] + 0.15, 1.48, 2.6], l: [PX[3], 1.44, -0.1], fov: 30, ap: 0.01 },
  { t: 129.6, p: [10.4, 5.6, 19.5], l: [10.2, 1.0, 0], fov: 34, ap: 0.02, sh: 14 },
  { t: 134.3, p: [9.6, 5.1, 18.6], l: [10.0, 1.0, 0], fov: 34, ap: 0.02, sh: 14 },
  { t: 136.6, p: [0.06, 1.83, 1.62], l: [0, 1.79, 0.37], fov: 30, ap: 0.006 },
  { t: TOTAL, p: [-0.03, 1.82, 1.36], l: [0, 1.79, 0.37], fov: 30, ap: 0.006 },
];
const look = new THREE.Vector3(); let aperture = 0.01, shadowHalf = 7;
function cam(t) {
  let i = 0; while (i + 2 < KEYS.length && KEYS[i + 1].t <= t) i++;
  const a = KEYS[i], b = KEYS[i + 1], u = ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
  const sway = [Math.sin(t * 0.47) * 0.022, Math.sin(t * 0.61 + 1) * 0.012, Math.cos(t * 0.43) * 0.022];   // it never quite stands still
  camera.position.set(mix(a.p[0], b.p[0], u) + sway[0], mix(a.p[1], b.p[1], u) + sway[1], mix(a.p[2], b.p[2], u) + sway[2]);
  look.set(mix(a.l[0], b.l[0], u), mix(a.l[1], b.l[1], u), mix(a.l[2], b.l[2], u));
  camera.fov = mix(a.fov, b.fov, u); camera.lookAt(look); aperture = mix(a.ap, b.ap, u); shadowHalf = mix(a.sh || 7, b.sh || 7, u);
}
function pose(t) { cam(t); board.pose(t); rack.pose(t); pay.pose(t); props(t); }

// ---- words: painted into the frame itself, over the picture, so a frame is one finished image
// A build from stand-in data is marked on every frame. So is one from a run that is not on chain, except in
// the teaser (?teaser=1), which stops before the subnet is shown and so says nothing about the chain or about people.
const TEASER = new URLSearchParams(location.search).has('teaser');
const TAG = D.standin ? 'STAND-IN DATA. NOT FOR RELEASE' : D.local && !TEASER ? 'LOCAL RUN. NOT FOR RELEASE' : '';
const sheet = document.createElement('canvas'); sheet.width = width; sheet.height = height; const pen = sheet.getContext('2d');
const BIG = '700 58px "Atkinson Hyperlegible"', SMALL = '400 30px "Atkinson Hyperlegible"';
function wrap(text, font, max) { pen.font = font; const out = []; let line = ''; for (const w of text.split(' ')) { const next = line ? line + ' ' + w : w; if (line && pen.measureText(next).width > max) { out.push(line); line = w; } else line = next; } if (line) out.push(line); return out; }
function words(t) {
  pen.textBaseline = 'alphabetic'; pen.textAlign = 'left';
  const c = CAPTIONS.find(([a, b]) => t >= a && t < b);
  if (c) {
    const big = wrap(c[2], BIG, 1440), small = c[3] ? wrap(c[3], SMALL, 1440) : [];
    pen.font = BIG; const wide = Math.max(...big.map((l) => pen.measureText(l).width), ...small.map((l) => { pen.font = SMALL; return pen.measureText(l).width; }));
    const h = 18 + big.length * 65 + (small.length ? 8 + small.length * 36 : 0) + 20, x = 96, y = height - 84 - h;
    pen.fillStyle = '#0b0d0c'; pen.fillRect(x, y, wide + 60, h);
    pen.fillStyle = '#ffd23f'; pen.font = BIG; big.forEach((l, i) => pen.fillText(l, x + 30, y + 18 + i * 65 + 50));
    pen.font = SMALL; pen.globalAlpha = 0.86; small.forEach((l, i) => pen.fillText(l, x + 30, y + 18 + big.length * 65 + 8 + i * 36 + 27)); pen.globalAlpha = 1;
  }
  if (TAG) { pen.font = '700 30px "Atkinson Hyperlegible"'; const w = pen.measureText(TAG).width + 38, x = width - 96 - w; pen.fillStyle = '#0b0d0c'; pen.fillRect(x, 72, w, 56); pen.fillStyle = '#ffd23f'; pen.fillRect(x + 3, 75, w - 6, 50); pen.fillStyle = '#0b0d0c'; pen.fillText(TAG, x + 19, 111); }
}

// The look: bright parts roll off by their brightest channel, so yellow stays yellow instead of turning green.
const lens = makeLens({ renderer, scene, camera, width, height, finish: 'float m = max(c.r, max(c.g, c.b)); float a = .78; float r = m > a ? a + (1. - a) * (1. - exp(-(m - a) / (1. - a))) : m; c *= m > 0. ? r / m : 1.; vec2 q = v - .5; c *= 1. - dot(q, q) * .16;' });
// every moment the sound needs, in seconds
const endOf = (tk, from) => from + tk.endAt / FPS, tapsOf = (tk, from, speed = 1) => tk.taps.map(([tick]) => from + tick / speed / FPS);
const events = () => ({
  total: TOTAL, scenes: T,
  board: board.flipsAt(),
  taps: [...tapsOf(takes.mine, T.round).map((t) => ({ t, who: 'person' })), ...bots.flatMap((b, i) => tapsOf(takes.bots[i], T.machines + 0.7 + i * 0.75, 5).map((t) => ({ t, who: 'program' }))), ...tapsOf(takes.again, AGAIN).map((t) => ({ t, who: 'person' }))],
  verdicts: [{ t: endOf(takes.mine, T.round), pass: takes.mine.pass, who: 'person' }, ...bots.map((b, i) => ({ t: endOf(takes.bots[i], T.machines + 0.7 + i * 0.75), pass: takes.bots[i].pass, who: 'program' })),
    { t: endOf(takes.late, T.tries), pass: takes.late.pass, who: 'model' }, { t: endOf(takes.again, AGAIN), pass: takes.again.pass, who: 'person' }],
  click: T.tries + MODEL.loop,
  filed: rack.slots.map((k, i) => T.subnet + rack.at.file + i * 0.5 + 0.7),
  bars: [T.subnet + rack.at.people, T.subnet + rack.at.machines], gap: T.subnet + rack.at.gap,
  fallen: rack.slots.map((k, i) => (k.game.state === 'fallen' ? T.subnet + rack.at.fall + i * 0.25 + 0.5 : null)).filter((x) => x !== null),
  coins: pay.lands, print: T.proof + 0.5, slot: AGAIN - 0.25, block: 89.9 + 0.55, seeds: 91.5, stamps: [97.16, 99.36],
  moves: KEYS.slice(1).map((k, i) => ({ from: KEYS[i].t, to: k.t, far: Math.hypot(k.p[0] - KEYS[i].p[0], k.p[1] - KEYS[i].p[1], k.p[2] - KEYS[i].p[2]) })).filter((m) => m.far / (m.to - m.from) > 1.6),
});
window.film = {
  FPS, TOTAL, events,
  notForRelease: !!TAG,
  // one finished frame as JPEG (base64): the picture, then the words over it
  shot(t, samples = 24, quality = 0.96) { film.draw(t, samples); pen.drawImage(renderer.domElement, 0, 0); words(t); return sheet.toDataURL('image/jpeg', quality).slice(23); },
  draw(t, samples = 24) {
    screens(t); pose(t);
    const sc = sun.shadow.camera; if (sc.right !== shadowHalf) { sc.left = -shadowHalf; sc.right = shadowHalf; sc.top = shadowHalf * 0.86; sc.bottom = -shadowHalf * 0.72; sc.updateProjectionMatrix(); }
    sun.target.position.set(look.x, 0, 0); sun.position.set(look.x - 8.5, 7.5, 3.2); sun.target.updateMatrixWorld();   // low and from the left, so shadows run long across the floor
    lens(t, { pose, focus: () => look, aperture, shutter: 1 / 60, lights: [{ light: sun, size: 0.9 }], samples });
  },
};
film.draw(0, 2);
