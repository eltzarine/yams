"""Noël d'horreur du Yam's Club (phase 2 : le Père Noël colosse) — synthétisé par programme, aucun échantillon.
Mélodie du domaine public : Jingle Bells (J. L. Pierpont, 1857), d'abord en 8-bit joyeux puis en mineur, sur une boîte à musique désaccordée.
Sortie : rage.wav (animation de la transformation, calée dessus), entree.wav, match.wav (boucle 30 s + 1 s avant / 1 s après),
victoire.wav, defaite.wav"""
import numpy as np, wave, sys, os
SR = 44100
rng = np.random.default_rng(13)
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BPM = 128.0
BEAT = 60.0 / BPM
def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def env(n, a=.005, r=.05):
    e = np.ones(n); na = max(1, min(int(a * SR), n)); e[:na] = np.linspace(0, 1, na)
    nr = min(int(r * SR), n); e[n - nr:] *= np.linspace(1, 0, nr) if nr else 1
    return e
def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (f / fc) ** 4); return np.fft.irfft(X, len(x))
def bandpass(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / np.sqrt(1 + (f / hi) ** 4)); return np.fft.irfft(X, len(x))
# ---------- voix ----------
def square(m, dur, vol=.18, duty=.5):           # 8-bit joyeux
    n = int(dur * SR); t = np.arange(n) / SR; ph = (mtof(m) * t) % 1
    return vol * np.where(ph < duty, 1., -1.) * env(n, .003, .03) * np.exp(-t / max(.08, dur))
def tri(m, dur, vol=.25):
    n = int(dur * SR); t = np.arange(n) / SR; ph = (mtof(m) * t) % 1
    return vol * (4 * np.abs(ph - .5) - 1) * env(n, .003, .03)
def jingle(vol=.12):                             # grelots
    n = int(.18 * SR); t = np.arange(n) / SR
    return vol * bandpass(rng.normal(0, 1, n), 5000, 11000) * np.exp(-t / .045)
def musicbox(m, dur=2.2, vol=.3, detune=.0):    # boîte à musique un peu fausse, qui tremble
    n = int(dur * SR); t = np.arange(n) / SR; f = mtof(m) * (1 + detune) * (1 + .004 * np.sin(2 * np.pi * .7 * t + rng.uniform(0, 6)))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t / .9) + .45 * np.sin(3.01 * ph) * np.exp(-t / .3) + .2 * np.sin(5.43 * ph) * np.exp(-t / .12)
    return vol * s * env(n, .002, .05)
def bell(m, dur=2.5, vol=.25):                   # cloche grave et dissonante
    n = int(dur * SR); t = np.arange(n) / SR; f = mtof(m)
    return vol * sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) for a, r, d in [(1, 1, 1.4), (.6, 2.41, .7), (.4, 3.17, .5), (.3, 5.93, .25), (.2, 8.2, .12)])
def drone(m, dur, vol=.18, cut=320):             # nappe grave qui respire
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for d in (-.012, 0, .009):
        s += 2 * ((mtof(m) * (1 + d) * t) % 1) - 1
    s = lowpass(s, cut) * (.75 + .25 * np.sin(2 * np.pi * .25 * t))
    return vol * s * env(n, .8, .8)
def strings(ms, dur, vol=.07):                   # accord grinçant (cordes sul ponticello)
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        f = mtof(m) * (1 + .006 * np.sin(2 * np.pi * 5.5 * t)); s += 2 * ((np.cumsum(f) / SR) % 1) - 1
    return vol * bandpass(s, 600, 5000) * env(n, .4, .5)
def heart(vol=.6):                               # battement de cœur (deux coups sourds)
    n = int(.6 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for o, a in ((0, 1), (.22, .7)):
        tt = np.maximum(t - o, 0); s += a * np.sin(2 * np.pi * np.cumsum(45 + 30 * np.exp(-tt / .02)) / SR) * np.exp(-tt / .07) * (t >= o)
    return vol * s
def boom(vol=.9, dur=3.):                        # gros impact de la transformation
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * np.cumsum(30 + 90 * np.exp(-t / .08)) / SR) * np.exp(-t / .9)
    s += .5 * lowpass(rng.normal(0, 1, n), 900) * np.exp(-t / .25)
    return vol * np.tanh(2 * s)
def stab(vol=.35):                               # « PIC ! »
    n = int(.4 * SR); t = np.arange(n) / SR
    return vol * (np.sin(2 * np.pi * 2093 * t) + .7 * np.sin(2 * np.pi * 2217 * t)) * np.exp(-t / .08)
def growl(dur=1.6, vol=.4):                      # grognement du colosse (rugissement grave)
    n = int(dur * SR); t = np.arange(n) / SR
    f = 70 + 25 * np.sin(2 * np.pi * 9 * t) + 15 * rng.normal(0, 1, n).cumsum() / np.sqrt(n)
    s = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (1 + .6 * lowpass(rng.normal(0, 1, n), 300))
    s = bandpass(s, 80, 1400) * env(n, .08, .5)
    return vol * np.tanh(1.5 * s)
def reverb(x, wet=.3):
    out = np.zeros(len(x))
    for d, g in [(1931, .84), (2213, .83), (1709, .85), (2477, .82)]:
        y = np.copy(x)
        for k in range(d, len(y), d):
            m = min(d, len(y) - k); y[k:k + m] += g * y[k - d:k - d + m]
        out += y
    return (1 - wet) * x + wet * out / 4
class Track:
    def __init__(self, sec): self.buf = np.zeros(int((sec + 6) * SR)); self.L = int(sec * SR)
    def at(self, sec, sig):
        o = int(round(sec * SR)); self.buf[o:o + len(sig)] += sig[:max(0, len(self.buf) - o)]
    def beat(self, b, sig): self.at(b * BEAT, sig)
    def render(self, trim=True):
        b = self.buf
        if not trim: return b
        nz = np.nonzero(np.abs(b) > 1e-4)[0]; return b[:nz[-1] + 1] if len(nz) else b
def master(x, peak=.89, wet=.3):
    x = reverb(x, wet); x = np.tanh(1.2 * x / (np.max(np.abs(x)) + 1e-9)); return x / np.max(np.abs(x)) * peak
def save(name, x):
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())
# ---------- Jingle Bells (refrain), en temps (noires) et notes ----------
JB = [(0, 1, 64), (1, 1, 64), (2, 2, 64), (4, 1, 64), (5, 1, 64), (6, 2, 64), (8, 1, 64), (9, 1, 67), (10, 1.5, 60), (11.5, .5, 62), (12, 4, 64),
      (16, 1, 65), (17, 1, 65), (18, 1.5, 65), (19.5, .5, 65), (20, 1, 65), (21, 1, 64), (22, 1, 64), (23, .5, 64), (23.5, .5, 64),
      (24, 1, 64), (25, 1, 62), (26, 1, 62), (27, 1, 64), (28, 2, 62), (30, 2, 67)]
MINOR = {64: 63, 69: 68, 71: 70, 76: 75, 57: 56, 59: 58}       # do majeur → do mineur
def minor(notes, tr=0): return [(s, d, MINOR.get(m, m) + tr) for s, d, m in notes]

# ===================== RAGE : animation de 7,6 s (K.O. 1,5 s, PIC 2,9 s, transformation 4,3 s) =====================
happy = Track(3)
bp = 60 / 168
for s, d, m in JB[:13]:
    happy.at(s * bp, square(m + 12, d * bp * .9, .16)); happy.at(s * bp, tri(m - 12, d * bp * .8, .2))
for k in range(0, 16): happy.at(k * bp, jingle(.07 if k % 2 else .1))
h = happy.render(False)[:int(2.4 * SR)]
# bande qui ralentit puis s'arrête à partir de 1,45 s (le K.O.)
t0 = int(1.45 * SR); n2 = int(.8 * SR)
speed = np.concatenate([np.ones(t0), np.linspace(1, 0, n2) ** 1.3])
pos = np.cumsum(speed); pos = pos[pos < len(h) - 1]
tape = np.interp(pos, np.arange(len(h)), h); tape[t0:] *= np.linspace(1, .2, len(tape) - t0)
tr = Track(9)
tr.at(0, tape)
tr.at(2.0, drone(36, 6.5, .2, 260)); tr.at(2.0, drone(37, 6.5, .1, 200))        # demi-ton qui frotte
tr.at(2.3, musicbox(75, 1.6, .18, -.01))
tr.at(2.9, stab(.35)); tr.at(2.92, bell(84, 1.2, .12))
for k, s in enumerate(np.cumsum([.55, .45, .36, .28, .22, .17, .13])): tr.at(3.0 + s - .55, heart(.5 + .05 * k))
tr.at(3.1, strings([60, 61, 66, 67], 1.25, .06)); tr.at(3.6, strings([72, 73, 78], .75, .06))
tr.at(4.3, boom(1.0)); tr.at(4.3, bell(36, 3.5, .35)); tr.at(4.3, strings([48, 54, 60, 63, 66], 2.5, .08))
tr.at(4.85, growl(1.4, .45))
for s, d, m in minor(JB[:13], 12):                                                 # le même air, en mineur, sur la boîte à musique fêlée
    if s > 8: break
    tr.at(5.6 + s * .33, musicbox(m, 1.8, .2, rng.uniform(-.012, .012)))
save("rage.wav", master(tr.render(), .89, .28))

# ===================== MATCH : 16 mesures à 128 bpm = 30 s, refrain en mineur à demi-vitesse =====================
tr = Track(30)
mel = minor(JB)
for s, d, m in mel: tr.beat(s * 2, musicbox(m + 12, 2.4, .2, rng.uniform(-.01, .01)))
for s, d, m in mel[::3]: tr.beat(s * 2 + .02, musicbox(m, 2.6, .07, .015))       # écho plus grave, faux
for bar in range(16):
    root = [36, 36, 32, 32, 34, 34, 31, 31, 36, 36, 32, 32, 29, 31, 30, 31][bar]
    tr.beat(bar * 4, drone(root, 4 * BEAT + .3, .16, 280))
    tr.beat(bar * 4, heart(.45)); tr.beat(bar * 4 + 2, heart(.3))
    if bar % 2: tr.beat(bar * 4 + 3, jingle(.05)); tr.beat(bar * 4 + 3.5, jingle(.035))
for b, ch in ((14, [60, 66, 67]), (30, [62, 68, 69]), (46, [60, 63, 66]), (62, [59, 65, 66])): tr.beat(b, strings(ch, 2 * BEAT, .05))
tr.beat(0, bell(36, 3, .2)); tr.beat(32, bell(35, 3, .2))
raw = tr.render(False); L = tr.L
loop = raw[:L].copy(); loop[:len(raw) - L] += raw[L:L + L][:len(raw) - L]
Lr = len(loop); m3 = master(np.tile(loop, 3), .85, .3)[Lr:2 * Lr]
pad = SR
save("match.wav", np.concatenate([m3[-pad:], m3, m3[:pad]]))

# ===================== ENTRÉE (écran VS) =====================
tr = Track(5)
tr.at(0, boom(.8, 2.5)); tr.at(0, bell(36, 3, .3)); tr.at(.6, growl(1.2, .4))
for i, (s, d, m) in enumerate(minor(JB[:5], 12)): tr.at(1.3 + s * .3, musicbox(m, 1.6, .2, .008))
tr.at(1.3, drone(36, 3, .14))
save("entree.wav", master(tr.render(), .89))

# ===================== VICTOIRE (le joueur bat le colosse) : l'horreur s'effondre, le vrai Noël revient =====================
tr = Track(6)
tr.at(0, growl(1.0, .4)); tr.at(.2, boom(.6, 2))
bp = 60 / 168
for s, d, m in JB[:13]: tr.at(1.2 + s * bp, square(m + 12, d * bp * .9, .15)); tr.at(1.2 + s * bp, tri(m - 12, d * bp * .8, .18))
for k in range(16): tr.at(1.2 + k * bp, jingle(.08))
tr.at(1.2 + 16 * bp, bell(72, 2, .15))
save("victoire.wav", master(tr.render(), .89, .22))

# ===================== DÉFAITE (le colosse gagne) : rire grave et boîte à musique qui se meurt =====================
tr = Track(6)
for k in range(4): tr.at(k * .32, growl(.28, .35))
tr.at(1.3, drone(36, 4, .16)); tr.at(1.3, drone(30, 4, .1))
mel = minor(JB[:13], 12)
for i, (s, d, m) in enumerate(mel):
    if s > 8: break
    tr.at(1.4 + s * .38 * (1 + i * .05), musicbox(m - i * .25, 1.8, .2, -.004 * i))
tr.at(4.6, bell(30, 3, .3))
save("defaite.wav", master(tr.render(), .85))
