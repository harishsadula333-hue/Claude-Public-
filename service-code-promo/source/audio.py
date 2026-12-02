"""Synthesize music bed + SFX and mix with the cleaned voice track.
Usage: python3 audio.py voice.wav out.wav
All timings come from timeline.py so audio and visuals stay in sync."""
import sys, wave, numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from timeline import INTRO, TOTAL, VOICE_END, SFX

SR = 48000
rng = np.random.default_rng(7)

def t_(d): return np.arange(int(d * SR)) / SR
def env(n, a=0.002, d=0.2):
    t = np.arange(n) / SR
    e = np.exp(-t / d)
    na = max(1, int(a * SR)); e[:na] *= np.linspace(0, 1, na)
    return e
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def norm(x, p=1.0): return x / (np.max(np.abs(x)) + 1e-9) * p
def midi(n): return 440 * 2 ** ((n - 69) / 12)

# ---------------- SFX ----------------
def whoosh(d=0.55, up=True):
    n = int(d * SR); x = rng.standard_normal(n)
    t = np.linspace(0, 1, n)
    out = np.zeros(n); blk = 512
    for i in range(0, n, blk):
        p = t[i] if up else 1 - t[i]
        fc = 300 + 5000 * p ** 2
        seg = x[max(0, i - 2048):i + blk]
        out[i:i + blk] = bp(seg, fc * 0.5, min(fc * 1.6, 20000))[-len(out[i:i + blk]):]
    e = np.sin(np.pi * t) ** 1.5
    return norm(out * e, 0.6)

def pop():
    t = t_(0.12); f = 900 * np.exp(-t * 30) + 180
    ph = 2 * np.pi * np.cumsum(f) / SR
    return norm(np.sin(ph) * env(len(t), 0.001, 0.035), 0.55)

def click():
    n = int(0.03 * SR); x = hp(rng.standard_normal(n), 2500) * env(n, 0.0005, 0.006)
    return norm(x, 0.35)

def ding(base=1320, d=1.2, p=0.4):
    t = t_(d); x = np.zeros_like(t)
    for m, a, dec in [(1, 1, 0.5), (2.0, 0.5, 0.35), (2.76, 0.35, 0.25), (5.4, 0.15, 0.12)]:
        x += a * np.sin(2 * np.pi * base * m * t) * np.exp(-t / dec)
    x[:int(0.002 * SR)] *= np.linspace(0, 1, int(0.002 * SR))
    return norm(x, p)

def cash():
    a = ding(2093, 1.0, 0.35); b = ding(2637, 1.0, 0.35)
    out = np.zeros(int(1.3 * SR))
    out[:len(a)] += a; o = int(0.09 * SR); out[o:o + len(b)] += b
    # coin jingle
    for k in range(10):
        s = int((0.05 + 0.04 * k + rng.uniform(0, 0.02)) * SR)
        c = ding(rng.uniform(3500, 6000), 0.15, 0.12)
        out[s:s + len(c)] += c[:len(out) - s]
    # drawer thunk
    th = lp(rng.standard_normal(int(0.08 * SR)), 400) * env(int(0.08 * SR), 0.001, 0.03)
    out[:len(th)] += norm(th, 0.4)
    return norm(out, 0.55)

def impact():
    t = t_(1.4); f = 90 * np.exp(-t * 3) + 38
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.45)
    n = lp(rng.standard_normal(len(t)), 2500) * np.exp(-t / 0.08)
    return norm(boom + 0.5 * n, 0.85)

def riser(d=2.0):
    t = t_(d); x = rng.standard_normal(len(t)); out = np.zeros_like(x); blk = 1024
    for i in range(0, len(x), blk):
        fc = 400 + 7000 * (i / len(x)) ** 2
        seg = x[max(0, i - 4096):i + blk]
        out[i:i + blk] = bp(seg, fc * 0.6, min(fc * 1.5, 20000))[-len(out[i:i + blk]):]
    f = 200 + 600 * (t / d) ** 2
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25
    return norm((out + tone) * (t / d) ** 2, 0.5)

def sparkle():
    out = np.zeros(int(0.8 * SR))
    for k, n in enumerate([84, 88, 91, 96, 100]):
        c = ding(midi(n), 0.5, 0.25); s = int(k * 0.06 * SR)
        out[s:s + len(c)] += c[:len(out) - s]
    return norm(out, 0.4)

SFX_BANK = dict(whoosh=whoosh(), whoosh_down=whoosh(0.45, False), pop=pop(), click=click(),
                ding=ding(), cash=cash(), impact=impact(), riser=riser(), sparkle=sparkle())

# ---------------- Music (upbeat 112 BPM, G major I-V-vi-IV) ----------------
BPM = 112; beat = 60 / BPM
N = int((TOTAL + 1.5) * SR)
L = np.zeros(N); R = np.zeros(N)

def add(buf, x, t, g=1.0):
    s = int(t * SR)
    if s >= len(buf): return
    e = min(len(buf), s + len(x)); buf[s:e] += x[:e - s] * g

kick_t = t_(0.35); kick = np.sin(2 * np.pi * np.cumsum(110 * np.exp(-kick_t * 25) + 45) / SR) * np.exp(-kick_t / 0.12)
clap = bp(rng.standard_normal(int(0.2 * SR)), 900, 6000) * env(int(0.2 * SR), 0.001, 0.05)
hat = hp(rng.standard_normal(int(0.05 * SR)), 7000) * env(int(0.05 * SR), 0.0005, 0.012)
ohat = hp(rng.standard_normal(int(0.2 * SR)), 6000) * env(int(0.2 * SR), 0.001, 0.07)

def pluck(freq, d=0.45, bright=3500):
    t = t_(d)
    x = sum(np.sign(np.sin(2 * np.pi * freq * k * t)) / k for k in (1,)) * 0.5 + \
        (2 * ((freq * t) % 1) - 1) * 0.5
    x = lp(x, bright) * env(len(t), 0.003, 0.16)
    return x

def bass(freq, d):
    t = t_(d); x = np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t)
    e = np.minimum(1, t / 0.005) * np.exp(-t / 0.25)
    return lp(x * e, 800)

def pad(freqs, d):
    t = t_(d); x = np.zeros_like(t)
    for f in freqs:
        for det in (-0.12, 0.12):
            x += (2 * ((f * (1 + det / 100) * t + rng.uniform()) % 1) - 1)
    x = lp(x, 1400)
    a = np.minimum(1, t / 0.3) * np.minimum(1, (d - t) / 0.3)
    return x * a / len(freqs)

prog = [(55, [67, 71, 74]), (62, [66, 69, 74]), (64, [67, 71, 76]), (60, [64, 67, 72])]  # G D Em C
bar = 4 * beat
t0 = 0.0; bar_i = 0
music_start_full = INTRO - 2 * beat  # drums kick in just before speaker
while t0 < TOTAL + 1:
    root, chord = prog[bar_i % 4]
    padbuf = pad([midi(n) for n in chord], bar)
    add(L, padbuf, t0, 0.10); add(R, padbuf, t0, 0.10)
    for s in range(16):  # 16th arp
        tt = t0 + s * beat / 4
        if s % 2 == 0 or s in (3, 11):
            n = chord[[0, 1, 2, 1, 2, 0, 1, 2][s // 2]] + (12 if s in (6, 14) else 0)
            p = pluck(midi(n))
            pan = 0.35 if s % 4 == 0 else 0.65
            add(L, p, tt, 0.16 * (1 - pan) * 2); add(R, p, tt, 0.16 * pan * 2)
    full = t0 >= music_start_full - 0.01
    for b in range(4):
        tb = t0 + b * beat
        if full:
            add(L, kick, tb, 0.55); add(R, kick, tb, 0.55)
            if b in (1, 3): add(L, clap, tb, 0.22); add(R, clap, tb, 0.25)
            for h in range(2):
                hh = ohat if h == 1 and b == 3 else hat
                add(L, hh, tb + h * beat / 2, 0.10); add(R, hh, tb + h * beat / 2, 0.13)
            bb = bass(midi(root - 12), beat * 0.9)
            add(L, bb, tb, 0.35); add(R, bb, tb, 0.35)
            add(L, bb, tb + beat / 2, 0.22); add(R, bb, tb + beat / 2, 0.22)
    t0 += bar; bar_i += 1

# simple reverb on music
ir_t = t_(1.2); ir = rng.standard_normal(len(ir_t)) * np.exp(-ir_t / 0.35); ir = lp(ir, 5000); ir /= np.sum(np.abs(ir))
L = L + 0.9 * fftconvolve(L, ir)[:N] * 6; R = R + 0.9 * fftconvolve(R, ir[::-1].copy())[:N] * 6

# fade-in & ending
fin = int(0.3 * SR); L[:fin] *= np.linspace(0, 1, fin); R[:fin] *= np.linspace(0, 1, fin)
end = int(TOTAL * SR); fo = int(1.2 * SR)
for B in (L, R):
    B[end - fo:end] *= np.linspace(1, 0, fo) ** 2; B[end:] = 0
music = np.stack([L, R], 1)
music = music / np.max(np.abs(music)) * 0.9

# ---------------- voice ----------------
w = wave.open(sys.argv[1]); assert w.getframerate() == SR
v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
v = v.reshape(-1, w.getnchannels())
if v.shape[1] == 1: v = np.repeat(v, 2, 1)
voice = np.zeros((N, 2)); s = int(INTRO * SR)
vl = min(len(v), int(VOICE_END * SR)); fade = int(0.08 * SR)
v = v[:vl].copy(); v[-fade:] *= np.linspace(1, 0, fade)[:, None]
voice[s:s + vl] = v

# ---------------- ducking envelope ----------------
tt = np.arange(N) / SR
duck = np.full(N, 0.85)  # music gain outside speech
speech = (tt >= INTRO - 0.15) & (tt <= INTRO + VOICE_END + 0.2)
duck[speech] = 0.17
k = int(0.25 * SR); duck = np.convolve(duck, np.ones(k) / k, 'same')

mix = music * duck[:, None] + voice * 1.0
for name, t, g in SFX:
    x = SFX_BANK[name]
    add(mix[:, 0], x, t, g); add(mix[:, 1], x, t, g)
mix = mix[:int(TOTAL * SR)]
mix = np.tanh(mix * 1.1) / np.tanh(1.1)  # soft clip safety
out = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
o = wave.open(sys.argv[2], 'w'); o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR)
o.writeframes(out.tobytes()); o.close()
print('wrote', sys.argv[2], len(out) / SR, 's')
