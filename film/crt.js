// The game screens in the film are the product: the same console, the same games and machines,
// and the same overlay rules as site/assets/screen.js (tap rings, INSERT HUMAN, PASS and FAIL).
// A take is every picture the screen shows, one per thirtieth of a second.
import { open, PALETTE, W } from '../../insert-human/console/console.mjs';
import { compile } from '../../insert-human/console/load.mjs';
import { FONT } from '../../insert-human/site/assets/font.js';

const pal = PALETTE.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
export { PALETTE, FONT, W };

function overlay() {
  const over = new Uint8Array(W * W).fill(255);
  const text = (str, y, scale, colour, box) => {
    const w = (str.length * 6 - 1) * scale, x0 = Math.round((W - w) / 2);
    if (box !== undefined) for (let j = y - 3; j < y + 7 * scale + 3; j++) for (let i = x0 - 4; i < x0 + w + 4; i++) if (i >= 0 && j >= 0 && i < W && j < W) over[j * W + i] = box;
    for (let k = 0; k < str.length; k++) {
      const g = FONT[str[k]] || FONT['?'];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r * 5 + c] === '1')
        for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
          const X = x0 + (k * 6 + c) * scale + dx, Y = y + r * scale + dy;
          if (X >= 0 && Y >= 0 && X < W && Y < W) over[Y * W + X] = colour;
        }
    }
  };
  const ring = (x, y, r, colour) => {
    for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) {
      const d = i * i + j * j;
      if (d <= r * r + r && d >= (r - 1) * (r - 1) - 1) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < W) over[Y * W + X] = colour; }
    }
  };
  const word = (str, x, y, colour) => {
    const w = str.length * 6 - 1; x = Math.max(2, Math.min(W - w - 3, x)); y = Math.max(2, Math.min(W - 10, y));
    for (let j = y - 2; j < y + 9; j++) for (let i = x - 2; i < x + w + 2; i++) over[j * W + i] = 0;
    for (let k = 0; k < str.length; k++) { const g = FONT[str[k]] || FONT['?']; for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r * 5 + c] === '1') over[(y + r) * W + x + k * 6 + c] = colour; }
  };
  return { over, text, ring, word };
}
const paint = (px, over) => { const out = new Uint8ClampedArray(W * W * 4); for (let i = 0; i < W * W; i++) { const c = pal[over[i] === 255 ? px[i] : over[i]]; out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255; } return out; };

// kind: 'replay' (a person's taps, or nobody's), 'machine', 'attract'. speed: ticks per thirtieth of a second.
// hold: how many pictures to keep after the round ends.
export function take({ kind, game, machine, seed, taps = [], speed = 1, who = 'person', frames = 0, hold = 90, blinkFrom = 0, quiet = false }) {
  const g = compile(game), m = machine ? compile(machine) : null;
  const colour = kind === 'machine' || who === 'machine' ? 5 : 1;
  const out = [], marks = [], made = [];
  let ep = open(g, seed), n = 0, li = 0, mem = m && m.reset ? m.reset({ say: g.meta.say, ticks: ep.ticks }) : undefined;
  const tick = () => {
    let tap = null;
    if (kind === 'machine') { const a = m.act(ep.px, ep.t, mem); if (a && typeof a === 'object') tap = { x: a.x | 0, y: a.y | 0 }; }
    else if (kind === 'replay') { while (li < taps.length && taps[li][0] < ep.t) li++; if (li < taps.length && taps[li][0] === ep.t) { tap = { x: taps[li][1], y: taps[li][2] }; li++; } }
    if (tap) { made.push([ep.t, tap.x, tap.y]); marks.push({ x: tap.x, y: tap.y, t: ep.t }); }
    ep.step(tap);
  };
  let held = 0, endAt = -1;
  for (let f = 0; frames ? f < frames : held < hold; f++) {
    for (let k = 0; k < speed && !ep.done; k++) tick();
    if (ep.done && kind === 'attract') { n++; ep = open(g, 'attract-' + n + '-' + seed); }
    const { over, text, ring, word } = overlay();
    for (const k of marks) if (ep.t - k.t < 40 || ep.done) { ring(k.x, k.y, 5, colour); ring(k.x, k.y, 1, colour); }
    if (kind === 'attract' && !quiet && Math.floor(((f + blinkFrom) / 30) * 1000 / 650) % 2 === 0) { text('INSERT', 40, 2, 4, 0); text('HUMAN', 60, 2, 4, 0); text('TAP TO START', 82, 1, 1, 0); }
    if (ep.done && kind !== 'attract') { text(ep.verdict === 1 ? 'PASS' : 'FAIL', 5, 2, colour === 5 ? 5 : ep.verdict === 1 ? 4 : 1, 0); const k = marks[marks.length - 1]; if (k && colour === 1) word('YOU', k.x + 9, k.y - 3, 1); if (endAt < 0) endAt = f; held++; }
    out.push(paint(ep.px, over));
  }
  return { frames: out, pass: ep.verdict === 1, ticks: ep.t, endAt, taps: made, say: g.meta.say, name: g.meta.name };
}
