// The places the camera visits after the arcade: the rack where games are filed and paid,
// the bench where a play is checked, and the wall of real pages.
import * as THREE from 'three';
import * as W from './world.js';
import D from './data.json';

const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const out = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.pow(1 - u, 3));
const span = (t, a, d) => (t - a) / d;
const mix = (a, b, u) => a + (b - a) * u;

// ---- a pointer, the kind a program clicks with
export function pointer() {
  const s = new THREE.Shape([[0, 0], [0, -1], [0.24, -0.78], [0.4, -1.16], [0.55, -1.1], [0.39, -0.72], [0.7, -0.72]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.Group();
  // white with a black edge, like the arrow on any screen: it has to show against the red cabinets it passes
  const red = W.mesh(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }), W.paint('#f4f1e6', { rough: 0.35, clear: 0.6, env: 0.5 }));
  const rim = W.mesh(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), W.paint(W.INK, { rough: 0.5 })); rim.scale.set(1.2, 1.13, 1); rim.position.set(-0.055, 0.065, 0.02);
  g.add(rim, red); g.scale.setScalar(0.23); return g;
}

// ---- the rack: one slot per game on chain, two bars behind each
export function rack(x0, T0) {
  const g = new THREE.Group(); g.position.set(x0, 0, -0.35);
  const games = D.games, n = games.length, pitch = 0.64, left = -((n - 1) * pitch) / 2, black = W.paint('#0d0f0e', { rough: 0.5, clear: 0.3, env: 0.25 });
  const wide = n * pitch + 0.5;
  g.add(W.box(wide, 0.14, 0.5, black, 0, 0.93, 0.1, 0.02), W.box(wide, 1.32, 0.05, black, 0, 1.66, -0.16, 0.01));
  for (const sx of [-1, 1]) g.add(W.box(0.09, 0.86, 0.4, black, sx * (wide / 2 - 0.2), 0.43, 0.1));
  g.add(W.contact(wide + 1.2, 1.8, 0.5));
  // the line that says how high 100 in 100 is
  const rule = new THREE.Mesh(new THREE.PlaneGeometry(wide - 0.3, 0.006), new THREE.MeshBasicMaterial({ color: '#4a4f4c' })); rule.position.set(0, 1.1 + 1.0, -0.133); g.add(rule);
  const legend = new THREE.Mesh(new THREE.PlaneGeometry(wide - 0.3, 0.13), W.rawMaterial(W.canvasTexture(2048, 72, (x, w, h) => {
    x.fillStyle = '#0d0f0e'; x.fillRect(0, 0, w, h); x.font = '700 50px "Atkinson Hyperlegible", sans-serif'; x.textBaseline = 'middle';
    x.fillStyle = W.YEL; x.fillRect(12, 20, 32, 32); x.fillText('people', 60, 38); x.fillStyle = W.RED; x.fillRect(300, 20, 32, 32); x.fillText('best machine', 348, 38);
    x.fillStyle = '#9a9f9c'; x.textAlign = 'right'; x.fillText('passes in 100 rounds', w - 12, 38);
  }))); legend.position.set(0, 2.235, -0.133); g.add(legend);
  const slots = games.map((game, i) => {
    const x = left + i * pitch, c = W.cartridge(game.name, game.born || '', game.hash), home = new THREE.Vector3(x, 1.2, 0.14);
    c.scale.setScalar(1.42); g.add(c);
    const people = game.people && game.people.n ? game.people.k / game.people.n : null;
    const best = Math.max(game.chance || 0, ...((game.machines || []).map((m) => m.k / m.n)));
    const bar = (colour, dx) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1, 0.03), W.matte(colour, 0.6)); b.position.set(x + dx, 1.1, -0.125); b.castShadow = true; g.add(b); return b; };
    const pb = bar(W.YEL, -0.09), mb = bar(W.RED, 0.09);
    const white = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    const gap = new THREE.Group(), stem = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 1), white), capA = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.022), white), capB = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.022), white);
    gap.add(stem, capA, capB); gap.position.set(x, 0, -0.1); gap.userData = { stem, capA, capB, white }; g.add(gap);
    const stamp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.09), new THREE.MeshBasicMaterial({ map: W.label('FALLEN', { w: 384, h: 112, size: 80, fg: '#fff', bg: W.RED }), transparent: true, opacity: 0 })); stamp.rotation.z = -0.12; g.add(stamp);
    return { game, c, home, people, best, pb, mb, gap, stamp, x };
  });
  const setBar = (b, v) => { const h = Math.max(0.001, v); b.scale.y = h; b.position.y = 1.1 + h / 2; };
  // times, measured from T0: cartridges arrive one by one, then people's bars, then machines', then the gap
  const at = { file: 0.6, people: 6.5, machines: 9.0, gap: 13.5, fall: 19.5 };
  g.at = at; g.slots = slots;
  g.pose = (t) => {
    const s = t - T0;
    slots.forEach((k, i) => {
      const u = out(span(s, at.file + i * 0.5, 0.75));
      k.c.position.set(k.home.x, k.home.y + (1 - u) * 1.3, k.home.z + (1 - u) * 1.6); k.c.rotation.set((1 - u) * -0.9, (1 - u) * (i % 2 ? 0.7 : -0.7), 0); k.c.visible = u > 0;
      setBar(k.pb, k.people === null ? 0 : k.people * ease(span(s, at.people + i * 0.12, 0.9)));
      setBar(k.mb, k.best * ease(span(s, at.machines + i * 0.12, 0.9)));
      const standing = k.game.state === 'standing', fallen = k.game.state === 'fallen';
      // the gap flashes on the games that are still standing
      const lo = 1.1 + k.best, hi = 1.1 + (k.people || 0), show = standing && hi > lo ? ease(span(s, at.gap + i * 0.1, 0.5)) : 0;
      const G = k.gap.userData; G.stem.scale.y = Math.max(0.001, hi - lo); G.stem.position.y = (lo + hi) / 2; G.capA.position.y = lo; G.capB.position.y = hi; G.white.opacity = show * (0.82 + 0.18 * Math.sin(s * 5));
      // a game a machine has passed drops out of its slot
      const f = fallen ? ease(span(s, at.fall + i * 0.25, 0.7)) : 0;
      if (f > 0) { k.c.position.y = k.home.y - f * 0.09; k.c.rotation.z = f * (i % 2 ? 0.28 : -0.28); }
      k.stamp.position.set(k.x, k.home.y + 0.02, 0.2); k.stamp.material.opacity = fallen ? out(span(s, at.fall + 0.45 + i * 0.25, 0.18)) : 0; k.stamp.scale.setScalar(fallen ? 1 + 1.4 * (1 - out(span(s, at.fall + 0.45 + i * 0.25, 0.18))) : 1);
    });
  };
  return g;
}

// ---- pay: a hundred coins, shared as the epoch shared the emission
export function payout(x0, T0) {
  const top = new THREE.Group(); top.position.set(x0, 0, 0.75);
  const g = new THREE.Group(); g.position.y = 0.62; top.add(g);
  const share = { makers: D.pots ? D.pots.makers : 0, machines: D.pots ? D.pots.machines : 0, burn: D.burn };
  const count = { makers: Math.round(share.makers * 100), machines: Math.round(share.machines * 100) }; count.burn = 100 - count.makers - count.machines;
  const cols = [['makers', -0.62, W.YEL, W.INK], ['machines', 0, W.RED, '#fff'], ['burn', 0.62, '#111312', W.RED]];
  const black = W.paint('#0d0f0e', { rough: 0.5, clear: 0.3, env: 0.25 });
  g.add(W.box(2.0, 0.1, 0.56, black, 0, 0.05, 0, 0.02)); top.add(W.box(1.7, 0.62, 0.42, black, 0, 0.31, 0, 0.02), W.contact(2.8, 1.5, 0.45));
  const names = { makers: 'MAKERS', machines: 'MACHINES', burn: 'BURNED' };
  const plates = {};
  for (const [key, x, bg, fg] of cols) {
    const tex = W.canvasTexture(512, 160, null); plates[key] = { tex, bg, fg };
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.1625), W.rawMaterial(tex)); plate.position.set(x, 0.19, 0.285); plate.rotation.x = -0.5; g.add(plate);
    g.add(W.box(0.24, 0.012, 0.24, key === 'burn' ? W.paint('#2a0a06', { rough: 0.6 }) : W.matte('#1b1e1d', 0.7), x, 0.106, -0.02));
  }
  // the burn slot glows
  const ember = new THREE.PointLight('#ff4a20', 0, 1.4, 2); ember.position.set(0.62, 0.3, 0); g.add(ember);
  const { geo, mat } = W.coin(); geo.scale(1.25, 1.25, 1.25); const coins = new THREE.InstancedMesh(geo, mat, 100); coins.castShadow = true; coins.receiveShadow = true; g.add(coins);
  const order = []; let a = 0, b = 0, c = 0;                      // deal the coins in turn, so the three piles grow together
  for (let i = 0; i < 100; i++) { const need = [count.makers - a, count.machines - b, count.burn - c], left = 100 - i; const r = (i * 0.61803) % 1; let pick = r < need[0] / left ? 0 : r < (need[0] + need[1]) / left ? 1 : 2; if (need[pick] <= 0) pick = need.indexOf(Math.max(...need)); order.push(pick); if (pick === 0) a++; else if (pick === 1) b++; else c++; }
  const nth = [0, 0, 0], slot = order.map((p) => nth[p]++);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(0, 0, 0);
  const start = 0.4, every = 0.075, fall = 0.55;
  g.count = count; g.share = share; g.lands = order.map((pk, i) => ({ t: T0 + start + i * every + fall, pile: pk }));
  const drawPlate = (key, nShown) => { const { tex, bg, fg } = plates[key], { ctx } = tex.userData; ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 160); ctx.fillStyle = fg; ctx.textBaseline = 'middle'; ctx.font = '700 58px "Atkinson Hyperlegible", sans-serif'; ctx.textAlign = 'left'; ctx.fillText(names[key], 24, 82); ctx.textAlign = 'right'; ctx.font = '700 84px "Atkinson Hyperlegible", sans-serif'; ctx.fillText(String(nShown), 490, 84); tex.needsUpdate = true; };
  let last = '';
  g.pose = (t) => {
    const s = t - T0, shown = [0, 0, 0];
    for (let i = 0; i < 100; i++) {
      const u = span(s, start + i * every, fall), pile = order[i], x = cols[pile][1];
      if (u <= 0) { m.compose(none, q.identity(), none); coins.setMatrixAt(i, m); continue; }
      const k = Math.min(1, u), y0 = 1.7, rest = 0.118 + slot[i] * 0.0102, y = pile === 2 ? mix(y0, 0.02, k * k) : mix(y0, rest, k * k);
      if (k >= 1) shown[pile]++;
      if (pile === 2 && k >= 1) { m.compose(none, q.identity(), none); coins.setMatrixAt(i, m); continue; }   // into the fire
      const wob = (1 - k) * 2.2;
      p.set(x + Math.sin(i * 12.9) * 0.012 * (k >= 1 ? 1 : 0.3), y, -0.02 + Math.cos(i * 7.3) * 0.012 * (k >= 1 ? 1 : 0.3)); e.set(wob * Math.sin(i), i * 0.7, wob * Math.cos(i * 1.7)); q.setFromEuler(e); m.compose(p, q, one); coins.setMatrixAt(i, m);
    }
    coins.instanceMatrix.needsUpdate = true;
    const burning = s > start && s < start + 100 * every + fall + 0.4; ember.intensity = burning ? 0.9 + 0.5 * Math.sin(s * 23) * Math.sin(s * 7.1) : 0.25;
    const key = shown.join(','); if (key !== last) { last = key; drawPlate('makers', shown[0]); drawPlate('machines', shown[1]); drawPlate('burn', shown[2]); }
  };
  top.pose = g.pose; top.count = count; top.lands = g.lands;
  return top;
}

// ---- a strip of paper with a play written on it
export function ticket(text) {
  const tex = W.canvasTexture(1024, 256, (x, w, h) => { x.fillStyle = W.PAPER; x.fillRect(0, 0, w, h); x.fillStyle = W.INK; x.font = '700 120px "JetBrains Mono", monospace'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(text, w / 2, h / 2 + 6); x.fillStyle = '#c9c4b3'; for (let i = 0; i < 40; i++) x.fillRect(i * 26 + 4, 8, 12, 12), x.fillRect(i * 26 + 4, h - 20, 12, 12); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.23, 0.003), [W.matte(W.PAPER), W.matte(W.PAPER), W.matte(W.PAPER), W.matte(W.PAPER), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), W.matte(W.PAPER)]);
  m.castShadow = true; return m;
}
// ---- a block of the chain, with its hash on the front
export function block(hash) {
  const g = new THREE.Group();
  g.add(W.box(0.42, 0.42, 0.42, W.paint('#101211', { rough: 0.35, clear: 0.8, env: 0.35 }), 0, 0, 0, 0.03));
  const tex = W.dotText([hash.slice(0, 5), hash.slice(5, 10), hash.slice(10, 15)].map((s) => s.toUpperCase()), { fg: W.YEL, bg: '#101211', dot: 12, pad: 2, aspect: 1 });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), W.rawMaterial(tex)); f.position.z = 0.2105; g.add(f);
  return g;
}
export function stampMesh(text, w = 0.5) {
  const tex = W.label(text, { w: 768, h: 160, size: 104, fg: '#fff', bg: W.RED });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 160 / 768), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false })); m.renderOrder = 3; return m;
}
export { ease, out, span, mix };
