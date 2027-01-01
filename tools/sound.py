# The soundtrack. Nothing is played aloud: everything is written to files.
#   python3 tools/sound.py          reads out/events.json, writes out/sound.wav
# Two layers. The room's own sounds are made here from the film's events: the cabinet's square
# waves, the clatter of the flip-dot board, cartridges, coins. The band is a real sampled electric
# bass, guitar and strings (this Mac's Logic instruments, through tools/play) playing notes written
# below, with drums made here. 120 beats a minute, so the board's half-second clock sits on the beat.
import json, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile

SR = 48000
ev = json.load(open('out/events.json')); TOTAL = ev['total']; N = int((TOTAL + 0.8) * SR)
rng = np.random.default_rng(11)
bus = {k: np.zeros((N, 2)) for k in ('cab', 'fx', 'drum')}
def filt(x, kind, f, o=2): return sosfilt(butter(o, np.array(f) / (SR / 2), kind, output='sos'), x)
def put(b, x, t, vol=1.0, pan=0.0):
    i = int(max(0, t) * SR); x = x[: max(0, N - i)]; a = (pan + 1) * np.pi / 4
    bus[b][i:i + len(x), 0] += x * vol * np.cos(a); bus[b][i:i + len(x), 1] += x * vol * np.sin(a)
def tt(d): return np.arange(int(d * SR)) / SR
def norm(x): return x / (np.abs(x).max() + 1e-9)

# ---- the cabinet: a square wave, rounded off like a small speaker in a wooden box
def sq(f, d, duty=0.5, decay=9.0):
    t = tt(d); ph = (f * t) % 1.0; x = np.where(ph < duty, 1.0, -1.0); x = filt(x, 'low', 4200); x = filt(x, 'high', 180)
    env = np.minimum(1, t / 0.003) * np.exp(-t * decay) * np.minimum(1, (d - t) / 0.006); return x * env
def seq(notes, each, duty=0.5, gap=0.0, decay=9.0):
    out = np.zeros(int((len(notes) * (each + gap) + 0.3) * SR))
    for i, f in enumerate(notes):
        s = sq(f, each + 0.12 * (i == len(notes) - 1), duty, decay); j = int(i * (each + gap) * SR); out[j:j + len(s)] += s
    return out
BLIP = sq(988, 0.05, 0.5, 30)
PASS = seq([659.3, 830.6, 987.8, 1318.5], 0.075, 0.5, 0.0, 7)
FAIL = seq([196.0, 146.8], 0.16, 0.25, 0.02, 5)
FAIL_LONG = seq([196.0, 174.6, 146.8, 110.0], 0.17, 0.25, 0.02, 4)
place = {'person': -0.35, 'program': 0.3, 'model': -0.35}
for k in ev['taps']: put('cab', BLIP, k['t'], 0.32, place[k['who']])
for k in ev['verdicts']:
    x = PASS if k['pass'] else (FAIL_LONG if k['who'] == 'model' else FAIL)
    put('cab', x, k['t'], 0.34 if k['pass'] else 0.34, place[k['who']])
put('cab', PASS, ev['scenes']['end'] + 3.0, 0.3, 0.0)                       # the cabinet has the last word
# before anyone plays, the cabinet ticks each time INSERT HUMAN lights up, and chirps when a round starts
for k in range(0, 3): put('cab', sq(1568, 0.03, 0.5, 60), k * 1.3, 0.1, -0.35)
put('cab', seq([523.3, 784.0], 0.06, 0.5, 0.0, 12), ev['scenes']['round'], 0.22, -0.35)
put('cab', seq([523.3, 784.0], 0.06, 0.5, 0.0, 12), ev['scenes']['tries'], 0.2, -0.35)

# ---- the flip-dot board: every dot that turns over is one small click
def flip():
    n = int(0.012 * SR); t = np.arange(n) / SR
    x = filt(rng.normal(size=n), 'band', (1800, 6500), 1) * np.exp(-t * 900) + 0.5 * np.sin(2 * np.pi * rng.uniform(260, 380) * t) * np.exp(-t * 320)
    return x
for b in ev['board']:
    count = int(b['n']);
    if count <= 0: continue
    vol = 0.085 / (1 + count / 260.0)
    for i in range(count):
        put('fx', flip(), b['t'] + rng.uniform(0, 0.22) + rng.uniform(0, 0.16) + 0.07, vol * rng.uniform(0.6, 1.2), 0.25 + rng.uniform(-0.25, 0.25))

# ---- things landing, sliding and being stamped
def thud(f=70, d=0.28, click=0.25):
    t = tt(d); ph = 2 * np.pi * np.cumsum(f * (1 + 0.8 * np.exp(-t * 40))) / SR
    x = np.sin(ph) * np.exp(-t * 16) + click * filt(rng.normal(size=len(t)), 'band', (600, 3200), 1) * np.exp(-t * 90); return norm(x)
def clack():
    t = tt(0.07); return norm(filt(rng.normal(size=len(t)), 'band', (900, 3800), 2) * np.exp(-t * 70) + 0.6 * np.sin(2 * np.pi * 1450 * t) * np.exp(-t * 110))
def chime(f=1318.5, d=0.8):
    t = tt(d); return norm(np.sin(2 * np.pi * f * t) * np.exp(-t * 6) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t) * np.exp(-t * 9) + 0.2 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 14))
def rise(f0, f1, d, rough=0.0):
    t = tt(d); f = f0 + (f1 - f0) * (t / d) ** 0.7; ph = 2 * np.pi * np.cumsum(f) / SR; x = np.sin(ph) + rough * np.sign(np.sin(ph * 0.5))
    return norm(filt(x, 'low', 2400)) * np.sin(np.pi * t / d) ** 0.6
def ting():
    t = tt(0.16); f = rng.uniform(2900, 3500); x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * dcy) for r, a, dcy in ((1, 1, 42), (1.47, 0.6, 55), (2.09, 0.45, 70), (2.93, 0.25, 90)))
    x[:96] += filt(rng.normal(size=96), 'high', 5000) * np.linspace(1, 0, 96) * 0.8; return norm(x)
def sizzle():
    t = tt(0.22); return norm(filt(rng.normal(size=len(t)), 'high', 3800) * np.exp(-t * 26) * (1 + 0.5 * np.sin(2 * np.pi * 38 * t)))
def whoosh(d):
    t = tt(d); x = filt(rng.normal(size=len(t)), 'band', (260, 2400), 1); sweep = filt(rng.normal(size=len(t)), 'band', (900, 5200), 1) * (t / d)
    return norm((x + 0.7 * sweep) * np.sin(np.pi * t / d) ** 1.6)

RX = 0.15
for i, t in enumerate(ev['filed']): put('fx', clack(), t, 0.3, RX - 0.25 + i * 0.1); put('fx', thud(95, 0.2, 0.1), t + 0.01, 0.3, RX)
put('fx', rise(220, 520, 0.95), ev['bars'][0], 0.16, RX); put('fx', rise(160, 340, 0.95, 0.25), ev['bars'][1], 0.14, RX)
put('fx', chime(1318.5), ev['gap'] + 0.2, 0.2, RX); put('fx', chime(1975.5, 0.6), ev['gap'] + 0.32, 0.12, RX + 0.2)
for t in ev['fallen']: put('fx', thud(62, 0.32, 0.5), t, 0.42, RX); put('cab', seq([311.1, 233.1], 0.09, 0.25, 0.0, 8), t + 0.03, 0.16, RX)
for c in ev['coins']:
    if c['pile'] == 2: put('fx', sizzle(), c['t'], 0.1, 0.45 + rng.uniform(-0.1, 0.1))
    else: put('fx', ting(), c['t'], 0.13 * rng.uniform(0.7, 1.15), -0.35 if c['pile'] == 0 else 0.05)
for i in range(16):                                                           # the slip of paper, printed a line of dots at a time
    x = filt(rng.normal(size=int(0.018 * SR)), 'band', (1500, 5200), 1) * np.hanning(int(0.018 * SR)); put('fx', x, ev['print'] + i * 0.03, 0.2, -0.3)
put('fx', clack(), ev['slot'], 0.3, 0.2); put('fx', thud(80, 0.2, 0.2), ev['slot'] + 0.02, 0.3, 0.2)
put('fx', thud(52, 0.4, 0.35), ev['block'], 0.42, -0.2); put('fx', thud(60, 0.2, 0.3), ev['block'] + 0.33, 0.16, -0.2)
for i in range(14): put('cab', sq(700 + i * 70, 0.035, 0.5, 40), ev['seeds'] + i * 0.07 + 0.85, 0.12, -0.2 + i * 0.04)
for t in ev['stamps']: put('fx', thud(58, 0.3, 0.6), t, 0.45, 0.1)
for d in (0.0, 0.085): put('fx', clack(), ev['click'] + d, 0.26, -0.3)           # the click that came too late
for m in ev['moves']: put('fx', whoosh(m['to'] - m['from'] + 0.2), m['from'] - 0.1, 0.12 + 0.02 * min(6, m['far'] / 3), 0.0)

# ---- drums, made here
def kick():
    t = tt(0.32); ph = 2 * np.pi * np.cumsum(46 + 90 * np.exp(-t * 38)) / SR; return norm(np.sin(ph) * np.exp(-t * 11) + 0.12 * filt(rng.normal(size=len(t)), 'band', (1500, 4000), 1) * np.exp(-t * 220))
def snare():
    t = tt(0.2); return norm(filt(rng.normal(size=len(t)), 'band', (1100, 7000), 1) * np.exp(-t * 24) + 0.5 * np.sin(2 * np.pi * 186 * t) * np.exp(-t * 30))
def rim():
    t = tt(0.06); return norm(np.sin(2 * np.pi * 820 * t) * np.exp(-t * 80) + 0.6 * filt(rng.normal(size=len(t)), 'band', (2000, 6000), 1) * np.exp(-t * 130))
def hat(open_=False):
    t = tt(0.16 if open_ else 0.045); return norm(filt(rng.normal(size=len(t)), 'high', 7200) * np.exp(-t * (22 if open_ else 95)))
h = lambda s=0.004: abs(rng.normal(0, s))
BAR = 2.0
def drums(t0, t1, level='full'):
    t = t0
    while t < t1 - 0.01:
        for e in range(8):                                   # eighths
            s = t + e * 0.25
            if s >= t1 - 0.01: break
            if level != 'none': put('drum', hat(e == 7 and level == 'full'), s + h(), (0.2 if e % 2 == 0 else 0.11) * (0.7 if level == 'hats' else 1), 0.3)
            if level in ('full', 'kick') and e in (0, 4): put('drum', kick(), s, 0.72, 0)
            if level == 'full' and e == 3 and int((t - t0) / BAR) % 2 == 1: put('drum', kick(), s + 0.125, 0.45, 0)
            if level == 'full' and e in (2, 6): put('drum', snare(), s + h(0.003), 0.42, -0.1)
            if level == 'light' and e in (2, 6): put('drum', rim(), s + h(0.003), 0.3, -0.2)
            if level == 'light' and e in (0, 4): put('drum', kick(), s, 0.5, 0)
        t += BAR
S = ev['scenes']
drums(7.0, S['machines'], 'hats'); drums(S['machines'], S['builder'], 'full')
drums(36.6, S['others'], 'hats'); drums(S['others'], S['subnet'] - 1.0, 'kick')
for i in range(8): put('drum', snare(), S['subnet'] - 1.0 + i * 0.125, 0.16 + i * 0.04, -0.1)      # a short roll into the subnet
drums(S['subnet'], S['pay'], 'full'); drums(S['pay'], S['proof'], 'hats'); drums(S['proof'], S['live'], 'light'); drums(S['live'], S['honest'], 'full')

# ---- the band: notes for real sampled instruments
LOGIC = '/Library/Application Support/Logic/Sampler Instruments/'
INSTR = {'bass': LOGIC + '02 Bass/02 Electric Bass/Fingerstyle Electric Bass.exs', 'gtr': LOGIC + '08 Guitars/Vintage Strat.exs', 'str': LOGIC + '09 Orchestral/09 Strings/String Ensemble.exs'}
parts = {k: [] for k in INSTR}
def note(p, t, n, v, d): parts[p].append({'t': round(max(0, t + rng.normal(0, 0.004)), 4), 'n': int(n), 'v': int(max(1, min(127, v + rng.normal(0, 5)))), 'd': round(d, 3)})
CH = {'Em': (28, [52, 55, 59, 62]), 'C': (24, [48, 52, 55, 59]), 'G': (31, [50, 55, 59, 62]), 'D': (26, [50, 54, 57, 60]), 'Am': (33, [52, 57, 60, 64]), 'B': (35, [51, 54, 59, 63]), 'E': (28, [52, 56, 59, 64])}
def riff(t, chord, v=1.0, busy=True):
    r = CH[chord][0] + (12 if CH[chord][0] < 28 else 0)
    lead = 10 if chord in ('Em', 'Am', 'D') else 9         # the last note: a seventh under minor and dominant chords, a sixth under the major ones (a seventh there would rub against the guitar)
    for e, dn, vel, d in ((0, 0, 104, 0.24), (1.5, 0, 62, 0.1), (3, 12, 88, 0.12), (4, 0, 98, 0.22), (5.5, 7, 82, 0.12), (7, lead, 86, 0.2)):
        if busy or e in (0, 4): note('bass', t + e * 0.25, r + dn, vel * v, d)
def chops(t, chord, v=1.0):
    for e, vel in ((3, 72), (5, 44), (7, 66)):
        for i, n in enumerate(CH[chord][1]): note('gtr', t + e * 0.25 + i * 0.006, n, vel * v, 0.07)
def pad(t, chord, d, v=46):
    for n in CH[chord][1][:3]: note('str', t, n, v, d)
    note('str', t, CH[chord][1][0] - 12, v - 6, d)
def groove(t0, t1, chords, bass=1.0, gtr=0.0, strings=0):
    t = t0; i = 0
    while t < t1 - 0.01:
        c = chords[(i // 2) % len(chords)]                        # each chord lasts two bars
        riff(t, c, bass)
        if gtr: chops(t, c, gtr)
        if strings and i % 2 == 0: pad(t, c, min(4.0, t1 - t) - 0.15, strings)
        t += BAR; i += 1
groove(5.0, S['machines'], ['Em'], 0.9)
groove(S['machines'], S['builder'], ['Em'], 1.0, 0.9)
for t in np.arange(S['builder'], 36.0, 2.0): note('bass', t, 28, 78, 1.2)          # waiting: one low note a bar
for i, n in enumerate((40, 39, 38, 37, 36, 35, 34)): note('bass', ev['verdicts'][4]['t'] + 0.72 + i * 0.09, n, 92 - i * 3, 0.1)   # after the model fails, the bass walks down
groove(36.6, S['others'], ['Em'], 0.85)
groove(S['others'], S['subnet'], ['Em'], 1.0, 0.7)
groove(S['subnet'], S['pay'], ['Em', 'C', 'G', 'D'], 1.0, 0.95, 44)
groove(S['pay'], S['proof'], ['Em', 'C'], 0.9, 0.0, 40)
groove(S['proof'], S['live'], ['Em', 'G'], 0.95, 0.8)
groove(S['live'], S['honest'], ['Em', 'C', 'G', 'D'], 1.0, 0.95, 44)
for t, c, d in ((121.0, 'Em', 4), (125.0, 'C', 4), (129.0, 'Am', 2), (131.0, 'D', 2), (133.0, 'B', 3.4)):      # slower, then leaning toward home
    pad(t, c, d - 0.1, 52); note('bass', t, CH[c][0] + (12 if CH[c][0] < 28 else 0), 84, min(d, 1.8))
E = S['end'] + 1.6                                                                 # home, in the major
pad(E, 'E', 6.2, 60); note('bass', E, 28, 106, 3.0)
for i, n in enumerate((40, 47, 52, 56, 59, 64)): note('gtr', E + i * 0.022, n, 84, 3.0)
os.makedirs('out/band', exist_ok=True)
song = {'total': TOTAL + 0.8, 'parts': [{'name': k, 'file': INSTR[k], 'notes': sorted(v, key=lambda x: x['t'])} for k, v in parts.items()]}
json.dump(song, open('out/band/song.json', 'w'))
subprocess.run(['tools/play', 'out/band/song.json', 'out/band/'], check=True)
def load(name):
    sr, x = wavfile.read(f'out/band/{name}.wav'); assert sr == SR, sr
    x = x.astype(float) / (32768.0 if x.dtype == np.int16 else 1.0)
    if x.ndim == 1: x = np.stack([x, x], 1)
    x = np.pad(x, ((0, max(0, N - len(x))), (0, 0)))[:N]; return x
band = {k: load(k) for k in INSTR}
for k, x in band.items(): print(k, 'peak', np.abs(x).max().round(3))
band['bass'] = np.stack([filt(band['bass'][:, c], 'low', 2600) for c in range(2)], 1)
band['gtr'] = np.stack([filt(band['gtr'][:, c], 'high', 260) for c in range(2)], 1)

# ---- one small room for everything, a very quiet floor under it, and the mix
L = int(0.7 * SR); ir = np.stack([filt(rng.normal(size=L), 'band', (240, 6000), 1) * np.exp(-np.arange(L) / SR * 9.5) for _ in range(2)], 1); ir[: int(0.006 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
wet = lambda x: np.stack([fftconvolve(x[:, c], ir[:, c])[:N] for c in range(2)], 1)
peak = lambda x: np.abs(x).max() + 1e-9
music = 0.95 * band['bass'] / peak(band['bass']) + 0.36 * band['gtr'] / peak(band['gtr']) + 0.3 * band['str'] / peak(band['str']) + 0.5 * bus['drum']
things = 1.0 * bus['cab'] + 0.95 * bus['fx']
tone = np.stack([filt(rng.normal(size=N), 'low', 300) for _ in range(2)], 1) * 0.0009
out = 0.6 * music + 0.1 * wet(music) + things + 0.14 * wet(things) + tone
out = np.stack([filt(out[:, c], 'high', 30) for c in range(2)], 1)
out *= 0.2 / np.sqrt((out ** 2).mean()); out = np.tanh(out * 1.1) / 1.1
f = int(0.5 * SR); n = int(TOTAL * SR); out = out[:n]; out[-f:] *= np.linspace(1, 0, f)[:, None]
wavfile.write('out/sound-raw.wav', SR, (out * 32767).astype(np.int16))
# One fixed gain for the whole film (a levelling filter would turn the quiet opening into a hum), then a limiter.
m = subprocess.run(['/opt/homebrew/bin/ffmpeg', '-v', 'info', '-i', 'out/sound-raw.wav', '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
loud = float([l for l in m.split('\n') if l.strip().startswith('I:')][-1].split()[1]); gain = -15.0 - loud
subprocess.run(['/opt/homebrew/bin/ffmpeg', '-v', 'error', '-y', '-i', 'out/sound-raw.wav', '-af', f'volume={gain:.2f}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled', '-ar', '48000', 'out/sound.wav'], check=True)
print('measured', loud, 'LUFS, gain', round(gain, 2), 'dB')
print('wrote out/sound.wav', round(n / SR, 2), 's; peak', np.abs(out).max().round(3))
