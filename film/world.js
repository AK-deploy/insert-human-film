// The things in the film's world: cabinets, a flip-dot board, cartridges, coins, panels.
// Everything is built once; main.js moves it as a function of time.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { FONT } from './crt.js';

export const INK = '#0b0d0c', YEL = '#ffd23f', RED = '#e23a2e', PAPER = '#f3f0e4';
const col = (c) => new THREE.Color(c);

// ---- surfaces, painted in code so nothing is one flat colour
function grain(size, base, amount, seed = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), img = x.createImageData(size, size);
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < size * size; i++) { const v = base + (rnd() - 0.5) * amount; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = Math.max(0, Math.min(255, v)); img.data[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  // a few soft blotches so the surface has wear, not only noise
  for (let k = 0; k < 40; k++) { const r = 8 + rnd() * 60, g = x.createRadialGradient(0, 0, 0, 0, 0, r); const d = rnd() < 0.5 ? 255 : 0; g.addColorStop(0, `rgba(${d},${d},${d},${0.05 + rnd() * 0.06})`); g.addColorStop(1, `rgba(${d},${d},${d},0)`); x.save(); x.translate(rnd() * size, rnd() * size); x.fillStyle = g; x.fillRect(-r, -r, 2 * r, 2 * r); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
let ROUGH_A, ROUGH_B, FLOOR_R;
export function paint(color, { rough = 0.5, clear = 0.5, metal = 0, repeat = 2, env = 0.5 } = {}) {
  ROUGH_A ||= grain(256, 150, 70, 3);
  const m = new THREE.MeshPhysicalMaterial({ color: col(color), roughness: rough, metalness: metal, clearcoat: clear, clearcoatRoughness: 0.3, roughnessMap: ROUGH_A, envMapIntensity: env });
  m.roughnessMap.repeat.set(repeat, repeat); return m;
}
export function matte(color, rough = 0.9) { ROUGH_B ||= grain(256, 215, 50, 7); return new THREE.MeshStandardMaterial({ color: col(color), roughness: rough, roughnessMap: ROUGH_B }); }

export const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
export const box = (w, h, d, mat, x, y, z, r = 0) => mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);

// ---- a picture that goes to the film exactly as it is (alpha 0 tells the lens to leave it alone)
export function rawMaterial(texture, gain = 1) {
  return new THREE.ShaderMaterial({ uniforms: { map: { value: texture }, gain: { value: gain } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform sampler2D map; uniform float gain; varying vec2 v; void main(){ gl_FragColor = vec4(texture2D(map, v).rgb * gain, 0.); }' });
}
export function canvasTexture(w, h, drawFn, { pixel = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (drawFn) drawFn(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (pixel) { t.magFilter = THREE.NearestFilter; t.generateMipmaps = true; }
  t.userData = { canvas: c, ctx: x }; return t;
}
// Words in the site's own dot font, as a texture.
export function dotText(lines, { fg = INK, bg = YEL, dot = 10, pad = 2, round = true, aspect = 0 } = {}) {
  let cols = Math.max(...lines.map((l) => l.length * 6 - 1)) + pad * 2, rows = lines.length * 8 - 1 + pad * 2;
  if (aspect) { if (cols / rows < aspect) cols = Math.ceil(rows * aspect); else rows = Math.ceil(cols / aspect); }   // fill the sign's shape, letters in the middle
  const top = Math.floor((rows - (lines.length * 8 - 1)) / 2);
  return canvasTexture(cols * dot, rows * dot, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg;
    lines.forEach((line, li) => { const x0 = Math.floor((cols - (line.length * 6 - 1)) / 2);
      [...line.toUpperCase()].forEach((ch, k) => { const g = FONT[ch] || FONT['?'];
        for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r * 5 + c] === '1') { const cx = (x0 + k * 6 + c + 0.5) * dot, cy = (top + li * 8 + r + 0.5) * dot; x.beginPath(); round ? x.arc(cx, cy, dot * 0.42, 0, 7) : x.rect(cx - dot * 0.45, cy - dot * 0.45, dot * 0.9, dot * 0.9); x.fill(); } }); });
  });
}
export function label(text, { w = 512, h = 128, size = 64, fg = INK, bg = YEL, weight = 700, align = 'center', pad = 24, lines = null } = {}) {
  return canvasTexture(w, h, (x) => {
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    x.fillStyle = fg; x.font = `${weight} ${size}px "Atkinson Hyperlegible", sans-serif`; x.textBaseline = 'middle'; x.textAlign = align;
    const ls = lines || [text]; ls.forEach((l, i) => x.fillText(l, align === 'center' ? w / 2 : pad, h / 2 + (i - (ls.length - 1) / 2) * size * 1.15));
  });
}

// ---- an arcade cabinet. The screen shows whatever is drawn to .screen (a 512 canvas).
const PROFILE = [[-0.40, 0], [0.40, 0], [0.40, 0.86], [0.50, 0.92], [0.50, 0.98], [0.22, 1.06], [0.12, 1.60], [0.36, 1.66], [0.36, 1.93], [-0.40, 1.93]];
export function cabinet({ body = INK, trim = YEL, marquee = ['INSERT', 'HUMAN'], lit = YEL, ink = INK, button = YEL } = {}) {
  const g = new THREE.Group(), w = 0.66, skin = paint(body, { rough: 0.42, clear: 0.7, env: body === INK ? 0.22 : 0.45 }), dark = matte('#050606', 0.8);
  const shape = new THREE.Shape(PROFILE.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const side of [-1, 1]) {
    const panel = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 }), skin);
    panel.rotation.y = -Math.PI / 2; panel.position.x = side > 0 ? w / 2 + 0.035 : -w / 2; g.add(panel);
    const rim = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false }), paint(trim, { rough: 0.35, clear: 0.6 }));
    rim.rotation.y = -Math.PI / 2; rim.scale.set(1.012, 1.008, 1); rim.position.set(side > 0 ? w / 2 + 0.0245 : -w / 2 - 0.0105, -0.006, -0.004); g.add(rim);
  }
  g.add(box(w, 0.86, 0.02, skin, 0, 0.43, 0.39), box(w, 0.07, 0.02, skin, 0, 0.945, 0.49), box(w, 0.02, 0.76, skin, 0, 1.92, -0.02), box(w, 1.93, 0.02, skin, 0, 0.965, -0.39), box(w - 0.01, 1.89, 0.44, dark, 0, 0.955, -0.16));
  const deck = box(w, 0.02, 0.295, skin, 0, 1.02, 0.36); deck.rotation.x = 0.278; g.add(deck);
  const under = box(w, 0.02, 0.25, dark, 0, 1.63, 0.24); under.rotation.x = -0.245; g.add(under);
  const knob = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.03, 40), paint(button, { rough: 0.25, clear: 1 }), 0, 1.045, 0.37); knob.rotation.x = 0.278; g.add(knob);
  const ring = mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.012, 40), dark, 0, 1.032, 0.366); ring.rotation.x = 0.278; g.add(ring);
  // coin door, with a slot that takes people
  g.add(box(0.2, 0.26, 0.012, paint('#141716', { rough: 0.5, clear: 0.3 }), 0, 0.46, 0.402, 0.004), box(0.012, 0.09, 0.006, paint(lit, { rough: 0.3 }), 0, 0.5, 0.41));
  // the face that holds the screen, leaning back
  const face = new THREE.Group(); face.position.set(0, 1.33, 0.17); face.rotation.x = -0.183; g.add(face);
  face.add(box(w, 0.55, 0.02, dark, 0, 0, 0));
  const screen = canvasTexture(512, 512, (x) => { x.fillStyle = INK; x.fillRect(0, 0, 512, 512); }, { pixel: true });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.47), rawMaterial(screen)); glass.position.z = 0.0125; face.add(glass);
  // a raised frame round the glass
  const lip = paint('#1a1d1c', { rough: 0.4, clear: 0.5 });
  face.add(box(0.5, 0.016, 0.018, lip, 0, 0.243, 0.014), box(0.5, 0.016, 0.018, lip, 0, -0.243, 0.014), box(0.016, 0.5, 0.018, lip, -0.243, 0, 0.014), box(0.016, 0.5, 0.018, lip, 0.243, 0, 0.014));
  // the marquee: a lit box with dot letters
  const sign = dotText(marquee, { fg: ink, bg: lit, dot: 14, pad: 2, aspect: (w - 0.03) / 0.245 });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.03, 0.245), rawMaterial(sign, 1)); front.position.set(0, 1.795, 0.3665); g.add(front);
  g.add(box(w, 0.27, 0.02, dark, 0, 1.795, 0.355));
  const glow = new THREE.PointLight(lit, 0.25, 1.6, 2); glow.position.set(0, 1.79, 0.55); g.add(glow);
  const wash = new THREE.PointLight('#cfe0ff', 0.12, 1.2, 2); wash.position.set(0, 1.3, 0.5); g.add(wash);
  g.add(contact(1.5, 1.7, 0.55));
  return Object.assign(g, { screen, face, glass, wash, sign });
}
export function contact(w, d, strength = 0.5) {
  const t = canvasTexture(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, `rgba(40,26,0,${strength})`); g.addColorStop(0.55, `rgba(40,26,0,${strength * 0.45})`); g.addColorStop(1, 'rgba(40,26,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.003; m.renderOrder = 1; return m;
}
export function show(screenTexture, rgba) {       // one 128 x 128 picture onto a cabinet's glass
  const { canvas, ctx } = screenTexture.userData;
  if (!show.tmp) { show.tmp = document.createElement('canvas'); show.tmp.width = show.tmp.height = 128; }
  show.tmp.getContext('2d').putImageData(new ImageData(rgba, 128, 128), 0, 0);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(show.tmp, 0, 0, canvas.width, canvas.height); screenTexture.needsUpdate = true;
}

// ---- a flip-dot board: every dot is a small disc, yellow on one side and black on the other
export function flipBoard(cols, rows, pitch = 0.04) {
  const g = new THREE.Group(), n = cols * rows, W = cols * pitch, H = rows * pitch;
  g.add(box(W + 0.12, H + 0.12, 0.05, paint('#0d0f0e', { rough: 0.55, clear: 0.2 }), 0, 0, -0.03, 0.008));
  const geo = new THREE.CylinderGeometry(pitch * 0.43, pitch * 0.43, 0.004, 20); geo.rotateX(Math.PI / 2);
  const disc = new THREE.InstancedMesh(geo, [paint('#111312', { rough: 0.6, clear: 0 }), matte(YEL, 0.55), matte('#0e100f', 0.7)], n);
  disc.castShadow = false; disc.receiveShadow = true; g.add(disc);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), axis = new THREE.Vector3(1, 0, 0);
  const bits = (lines, z = 1) => { const b = new Uint8Array(n); lines.forEach((line, li) => { const x0 = Math.floor((cols - (line.length * 6 - 1) * z) / 2), y0 = Math.floor((rows - (lines.length * 8 - 1) * z) / 2) + li * 8 * z;
    [...String(line).toUpperCase()].forEach((ch, k) => { const gl = FONT[ch] || FONT['?']; for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (gl[r * 5 + c] === '1') for (let dy = 0; dy < z; dy++) for (let dx = 0; dx < z; dx++) { const X = x0 + (k * 6 + c) * z + dx, Y = y0 + r * z + dy; if (X >= 0 && Y >= 0 && X < cols && Y < rows) b[Y * cols + X] = 1; } }); }); return b; };
  const delay = Float32Array.from({ length: n }, (_, i) => ((i * 2654435761) % 1000) / 1000 * 0.22 + (i % cols) / cols * 0.16);
  let states = [{ t: -1e9, b: new Uint8Array(n) }];
  // states: [[time, [lines]]...]; each dot turns over a little after its own delay
  g.plan = (list) => { states = [{ t: -1e9, b: new Uint8Array(n) }, ...list.map(([t, lines, z]) => ({ t, b: bits(lines, z || 1) }))]; };
  g.flipsAt = () => states.slice(1).map((s, i) => ({ t: s.t, n: s.b.reduce((a, v, j) => a + (v !== states[i].b[j] ? 1 : 0), 0) }));
  g.pose = (t) => {
    let k = 0; while (k + 1 < states.length && states[k + 1].t <= t) k++;
    const now = states[k], was = states[Math.max(0, k - 1)];
    for (let i = 0; i < n; i++) {
      const u = Math.min(1, Math.max(0, (t - now.t - delay[i]) / 0.16)), e = u * u * (3 - 2 * u);
      const a = was.b[i] + (now.b[i] - was.b[i]) * e;               // 0 black side out, 1 yellow side out
      p.set((i % cols - (cols - 1) / 2) * pitch, ((rows - 1) / 2 - Math.floor(i / cols)) * pitch, 0.004);
      q.setFromAxisAngle(axis, (1 - a) * Math.PI); m.compose(p, q, one); disc.setMatrixAt(i, m);
    }
    disc.instanceMatrix.needsUpdate = true;
  };
  g.size = [W, H]; return g;
}

// ---- a game cartridge
export function cartridge(name, born, hash, colour = INK) {
  const g = new THREE.Group();
  g.add(box(0.26, 0.32, 0.05, paint(colour, { rough: 0.45, clear: 0.5 }), 0, 0, 0, 0.012), box(0.2, 0.03, 0.054, paint('#1b1e1d', { rough: 0.6, clear: 0 }), 0, -0.135, 0));
  const art = canvasTexture(416, 352, (x, w, h) => {
    x.fillStyle = YEL; x.fillRect(0, 0, w, h); x.fillStyle = INK; x.font = '700 92px "Atkinson Hyperlegible", sans-serif'; x.textBaseline = 'alphabetic'; x.fillText(name, 26, 112);
    x.font = '400 40px "Atkinson Hyperlegible", sans-serif'; x.fillText(born, 28, 170); x.fillRect(26, 206, w - 52, 6);
    x.font = '400 34px "JetBrains Mono", monospace'; x.fillText(hash.slice(0, 12), 28, 268); x.font = '400 30px "Atkinson Hyperlegible", sans-serif'; x.fillText('sha256', 28, 312);
  });
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.178), new THREE.MeshStandardMaterial({ map: art, roughness: 0.6 })); sticker.position.set(0, 0.035, 0.0256); sticker.receiveShadow = true; g.add(sticker);
  return g;
}

// ---- a screen on a stand, for real pages of the site
export function panel(texture, w, h) {
  const g = new THREE.Group();
  g.add(box(w + 0.05, h + 0.05, 0.03, paint('#0d0f0e', { rough: 0.4, clear: 0.6 }), 0, 0, -0.016, 0.01));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), rawMaterial(texture)); pic.position.z = 0.0005; g.add(pic);
  return Object.assign(g, { pic });
}

export function coin() {
  const geo = new THREE.CylinderGeometry(0.035, 0.035, 0.008, 28);
  return { geo, mat: [paint('#e8b91f', { rough: 0.3, clear: 0.2, metal: 0.6 }), paint(YEL, { rough: 0.35, clear: 0.3, metal: 0.4 }), paint(YEL, { rough: 0.35, clear: 0.3, metal: 0.4 })] };
}

// ---- the studio: a yellow floor that runs up into a yellow wall, and light to reflect
export function studio(scene, renderer) {
  FLOOR_R ||= grain(512, 205, 46, 11);
  const floorMat = new THREE.MeshStandardMaterial({ color: col(YEL), roughness: 0.82, roughnessMap: FLOOR_R }); floorMat.roughnessMap.repeat.set(30, 30);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.set(10, 0, 0); floor.receiveShadow = true; scene.add(floor);
  // a polished floor: it shows a faint picture of whatever stands on it (?floor=0 leaves this out)
  const shine = Number(new URLSearchParams(location.search).get('floor') ?? 0.2);
  if (shine > 0) {
    const mirror = new Reflector(new THREE.PlaneGeometry(120, 80), { textureWidth: 1920, textureHeight: 1080, clipBias: 0.002 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(10, 0.0015, 0);
    mirror.material.transparent = true; mirror.material.depthWrite = false; mirror.material.uniforms.shine = { value: shine };
    mirror.material.fragmentShader = mirror.material.fragmentShader.replace('uniform vec3 color;', 'uniform vec3 color; uniform float shine;')
      .replace('gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );', 'gl_FragColor = vec4( base.rgb, shine );');
    scene.add(mirror);
  }
  // the wall curves up behind everything, like a photographer's sweep
  const sweep = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 120, 48, 1, true, Math.PI, Math.PI / 2), new THREE.MeshStandardMaterial({ color: col(YEL), roughness: 0.9, side: THREE.BackSide }));
  sweep.rotation.z = Math.PI / 2; sweep.position.set(10, 6, -7); sweep.receiveShadow = true; scene.add(sweep);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(120, 40), new THREE.MeshStandardMaterial({ color: col(YEL), roughness: 0.9 })); wall.position.set(10, 26, -13); scene.add(wall);
  scene.background = col(YEL);
  // what shiny things see: a yellow room with two long white lamps and a cool window
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ color: col('#6b5410'), side: THREE.BackSide })));
  const lamp = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  lamp(14, 5, -6, 12, 8, '#fff6e0', 9); lamp(10, 3, 9, 9, 6, '#ffffff', 6); lamp(6, 9, -14, 5, -2, '#dfe9ff', 3); lamp(30, 30, 0, -10, 0, '#ffd23f', 0.9);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(room, 0.03).texture; scene.environmentIntensity = 0.4;
  const sun = new THREE.DirectionalLight('#fff3dc', 3.3); sun.position.set(-5, 9, 7); sun.castShadow = true; const size = Number(new URLSearchParams(location.search).get('shadow')) || 4096; sun.shadow.mapSize.set(size, size);   // ?shadow=2048 for machines that draw without a graphics card sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0002;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -5, near: 1, far: 40 }); sun.shadow.camera.updateProjectionMatrix(); scene.add(sun, sun.target);
  const sky = new THREE.HemisphereLight('#fff7e6', '#ffcf3a', 0.6); scene.add(sky);
  return { sun, floor };
}
