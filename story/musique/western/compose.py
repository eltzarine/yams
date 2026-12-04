"""Musique western du Yam's Club (saison Wanted) — synthétisée par programme, aucune reprise ni échantillon.
Sortie : entree.wav, match.wav (boucle 30 s + 1 s avant / 1 s après), victoire.wav, defaite.wav"""
import numpy as np, wave, sys, os
SR = 44100
rng = np.random.default_rng(7)
OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BPM = 128.0
BEAT = 60.0 / BPM

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)

def env_adsr(n, a=.005, d=.08, s=.6, r=.08):
    t = np.arange(n) / SR
    e = np.ones(n) * s
    na, nd, nr = int(a * SR), int(d * SR), int(r * SR)
    na = max(1, min(na, n)); e[:na] = np.linspace(0, 1, na)
    nd2 = max(0, min(nd, n - na)); e[na:na + nd2] = np.linspace(1, s, nd2) if nd2 else e[na:na + nd2]
    if nr and n > nr: e[-nr:] *= np.linspace(1, 0, nr)
    return e

def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / np.sqrt(1 + (f / fc) ** 4); return np.fft.irfft(X, len(x))

def bandpass(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= (1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / np.sqrt(1 + (f / hi) ** 4)); return np.fft.irfft(X, len(x))

def pluck(freq, dur, bright=.5, decay=.996):
    """Karplus-Strong par blocs d'une période (guitare twang)"""
    n = int(dur * SR); N = max(2, int(SR / freq))
    y = np.zeros(n + N + 1)
    exc = rng.uniform(-1, 1, N)
    exc = bright * exc + (1 - bright) * np.convolve(exc, np.ones(4) / 4, "same")
    y[:N] = exc
    k = N
    while k < n + N:
        m = min(N, n + N - k)
        prev = y[k - N:k - N + m]; prev2 = y[k - N + 1:k - N + 1 + m]
        y[k:k + m] = decay * .5 * (prev + prev2)
        k += m
    out = y[N:N + n]
    out *= np.linspace(1, 0, n) ** .3 if n else 1
    return out

def twang(m, dur, vol=.5):
    f = mtof(m)
    s = pluck(f, dur + .4, bright=.8, decay=.9975) + .35 * pluck(f * 2.0, dur + .4, bright=.9, decay=.994)
    t = np.arange(len(s)) / SR
    s *= 1 + .18 * np.sin(2 * np.pi * 6.2 * t)          # trémolo d'ampli
    s = np.tanh(2.2 * s) / np.tanh(2.2)                 # un peu de grain
    r = int(.06 * SR); s[-r:] *= np.linspace(1, 0, r)
    return vol * s

def whistle(m, dur, vol=.35, slide=True):
    n = int(dur * SR); t = np.arange(n) / SR; f0 = mtof(m)
    vib_depth = .006 + .014 * np.clip(t / .5, 0, 1)
    f = f0 * (1 + vib_depth * np.sin(2 * np.pi * 5.6 * t))
    if slide: f *= 1 - .03 * np.exp(-t / .035)        # attaque par en dessous
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + .08 * np.sin(2 * ph)
    br = bandpass(rng.normal(0, 1, n), f0 * .8, f0 * 1.3) * .06
    e = env_adsr(n, a=.04, d=.1, s=.85, r=min(.12, dur * .4))
    return vol * (s + br) * e

def harmonica(m, dur, vol=.25):
    n = int(dur * SR); t = np.arange(n) / SR; f0 = mtof(m)
    f = f0 * (1 + .004 * np.sin(2 * np.pi * 4.5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = sum((.6 ** k) * np.sign(np.sin(k * ph)) * (1 if k % 2 else .5) for k in range(1, 4))
    s = lowpass(s, 2400)
    return vol * s * env_adsr(n, a=.03, d=.1, s=.8, r=.15)

def bass(m, dur, vol=.5):
    f = mtof(m); n = int(dur * SR); t = np.arange(n) / SR
    s = pluck(f, dur, bright=.3, decay=.997)
    s += .6 * np.sin(2 * np.pi * f * t) * np.exp(-t / .25)
    r = min(n, int(.02 * SR)); s[-r:] *= np.linspace(1, 0, r)
    return vol * s

def woodblock(vol=.25, pitch=1.0):
    n = int(.07 * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * 1050 * pitch * t) * np.exp(-t / .012) + .5 * np.sin(2 * np.pi * 1720 * pitch * t) * np.exp(-t / .008)
    return vol * s

def kick(vol=.6):
    n = int(.25 * SR); t = np.arange(n) / SR
    f = 50 + 70 * np.exp(-t / .03)
    return vol * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .09)

def brush(vol=.12):
    n = int(.12 * SR); t = np.arange(n) / SR
    return vol * bandpass(rng.normal(0, 1, n), 2500, 9000) * np.exp(-t / .04)

def whip(vol=.5):
    n = int(.35 * SR); t = np.arange(n) / SR
    nz = rng.normal(0, 1, n)
    swoosh = bandpass(nz, 800, 5000) * np.clip(t / .22, 0, 1) ** 3 * (t < .24)
    crack = bandpass(rng.normal(0, 1, n), 2000, 12000) * np.exp(-np.maximum(t - .24, 0) / .012) * (t >= .24)
    return vol * (.25 * swoosh + 1.6 * crack)

def bell(m, dur=1.6, vol=.25):
    n = int(dur * SR); t = np.arange(n) / SR; f = mtof(m)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / d) for a, r, d in [(1, 1, .9), (.5, 2.76, .4), (.3, 5.4, .2), (.2, 8.9, .1)])
    return vol * s

def strum(chord, dur, vol=.22, down=True):
    notes = chord if down else chord[::-1]
    n = int((dur + .5) * SR); out = np.zeros(n)
    for i, m in enumerate(notes):
        s = pluck(mtof(m), dur + .5 - i * .012, bright=.6, decay=.997)
        o = int(i * .012 * SR); out[o:o + len(s)] += s
    r = int(.08 * SR); out[-r:] *= np.linspace(1, 0, r)
    return vol * out

def reverb(x, wet=.18):
    """Schroeder : 4 peignes + 2 passe-tout (petite salle de saloon)"""
    out = np.zeros(len(x))
    for d, g in [(1557, .78), (1617, .77), (1491, .79), (1422, .76)]:
        y = np.copy(x)
        for k in range(d, len(y), d):
            m = min(d, len(y) - k); y[k:k + m] += g * y[k - d:k - d + m]
        out += y
    out /= 4
    for d, g in [(225, .5), (556, .5)]:
        y = np.zeros(len(out)); buf = out
        # passe-tout par blocs
        for k in range(0, len(out), d):
            m = min(d, len(out) - k)
            xin = buf[k:k + m]
            yprev = y[k - d:k - d + m] if k >= d else np.zeros(m)
            xprev = buf[k - d:k - d + m] if k >= d else np.zeros(m)
            y[k:k + m] = -g * xin + xprev + g * yprev
        out = y
    return (1 - wet) * x + wet * out

class Track:
    def __init__(self, beats, circular=False):
        self.L = int(round(beats * BEAT * SR)); self.circ = circular
        self.buf = np.zeros(self.L + int(4 * SR))
    def add(self, beat, sig, pan=0):
        o = int(round(beat * BEAT * SR)); self.buf[o:o + len(sig)] += sig
    def render(self):
        b = self.buf
        if self.circ:
            loop = b[:self.L].copy(); tail = b[self.L:]
            loop[:len(tail)] += tail[:self.L] if len(tail) <= self.L else tail[:self.L]
            return loop
        nz = np.nonzero(np.abs(b) > 1e-4)[0]
        return b[:nz[-1] + 1] if len(nz) else b

# --- accords (midi) ---
CH = {"Am": [45, 52, 57, 60, 64], "G": [43, 50, 55, 59, 62], "F": [41, 48, 53, 57, 60], "E": [40, 47, 52, 56, 59],
      "Dm": [50, 57, 62, 65], "A": [45, 52, 57, 61, 64], "C": [48, 52, 55, 60, 64]}
ROOT = {"Am": (45, 52), "G": (43, 50), "F": (41, 48), "E": (40, 47), "Dm": (38, 45), "A": (45, 52), "C": (36, 43)}

def gallop(tr, bar0, chords, vol=1.0, drums=True):
    """basse au galop + sabots (bois) + grosse caisse sur 1 et 3, balai sur 2 et 4"""
    for bi, c in enumerate(chords):
        r, f5 = ROOT[c]; b = (bar0 + bi) * 4
        for beat in range(4):
            note = r if beat % 2 == 0 else f5
            tr.add(b + beat, bass(note, BEAT * .45, .42 * vol))
            tr.add(b + beat + .5, bass(note, BEAT * .2, .26 * vol))
            tr.add(b + beat + .75, bass(note, BEAT * .2, .3 * vol))
            if drums:
                tr.add(b + beat, woodblock(.11 * vol, 1.0)); tr.add(b + beat + .5, woodblock(.06 * vol, 1.12)); tr.add(b + beat + .75, woodblock(.08 * vol, 1.12))
                if beat % 2 == 0: tr.add(b + beat, kick(.5 * vol))
                else: tr.add(b + beat, brush(.1 * vol))

def melody(tr, bar0, notes, voice, **kw):
    for st, du, m in notes:
        if m is None: continue
        tr.add(bar0 * 4 + st, voice(m, du * BEAT, **kw))

def master(x, peak=.89):
    x = reverb(x, .2)
    x = np.tanh(1.3 * x / (np.max(np.abs(x)) + 1e-9)) ; x = x / np.max(np.abs(x)) * peak
    return x

def save(name, x):
    x16 = (np.clip(x, -1, 1) * 32767).astype(np.int16)
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x16.tobytes())

# ===================== MATCH : 16 mesures à 128 bpm = 30 s =====================
PROG = ["Am", "Am", "G", "G", "F", "F", "E", "E", "Am", "Am", "Dm", "Dm", "F", "G", "E", "E"]
tr = Track(64, circular=True)
gallop(tr, 0, PROG)
for i, c in enumerate(PROG):                       # accords grattés en contretemps, discrets
    tr.add(i * 4 + 1.5, strum(CH[c][1:], BEAT * .3, .07)); tr.add(i * 4 + 3.5, strum(CH[c][1:], BEAT * .3, .06, down=False))
# sifflet : thème (mesures 1 à 8)
W = [(0, 2, 76), (2, 1.5, 81), (3.5, .5, 79), (4, 3, 76),
     (8, 1, 74), (9, .5, 76), (9.5, .5, 74), (10, 2, 71), (12, 3, 67),
     (16, 1, 72), (17, .5, 74), (17.5, .5, 76), (18, 2, 77), (20, 1, 76), (21, 1, 74), (22, 2, 72),
     (24, 2, 71), (26, .5, 72), (26.5, .5, 71), (27, 1, 68), (28, 3.6, 76)]
melody(tr, 0, W, whistle, vol=.3)
# guitare twang : réponse (mesures 9 à 16)
G = [(0, .5, 57), (.5, .5, 57), (1, .5, 60), (1.5, .5, 64), (2, 1, 69), (3, 1, 67), (4, 2, 64), (6, 1, 60), (7, 1, 62),
     (8, .5, 62), (8.5, .5, 62), (9, .5, 65), (9.5, .5, 69), (10, 1, 74), (11, 1, 72), (12, 2, 69), (14, 1, 65), (15, 1, 69),
     (16, 1, 72), (17, .5, 69), (17.5, .5, 72), (18, 1, 77), (19, .5, 74), (19.5, .5, 71), (20, 1, 67), (21, 1, 71), (22, 2, 74),
     (24, 1.5, 76), (25.5, .5, 74), (26, 1, 71), (27, 1, 68), (28, 1, 64), (29, 1, 68), (30, 1, 71), (31, .5, 74), (31.5, .5, 75)]
melody(tr, 8, G, twang, vol=.32)
tr.add(0, bell(81, 1.4, .07)); tr.add(32, bell(81, 1.4, .07))
raw = tr.render(); Lr = len(raw)
loop = master(np.tile(raw, 3), .85)[Lr:2 * Lr]   # réverbe sur 3 tours : la queue de fin retombe bien au début
pad = int(1 * SR)
save("match.wav", np.concatenate([loop[-pad:], loop, loop[:pad]]))

# ===================== ENTRÉE : coup de fouet + appel au sifflet =====================
tr = Track(16)
tr.add(0, whip(.55))
tr.add(1, strum(CH["Am"], BEAT * 1.5, .3))
melody(tr, 0, [(1, 1.5, 69), (2.5, .5, 76), (3, 2.5, 81)], whistle, vol=.34)
tr.add(3, bell(69, 1.8, .1))
melody(tr, 0, [(5.5, .5, 64), (6, .5, 67), (6.5, .5, 69)], twang, vol=.3)
gallop(tr, 1.75, ["Am"], vol=.9)
tr.add(7, strum(CH["Am"], BEAT * 2, .3)); tr.add(7, kick(.6)); tr.add(7, bell(81, 1.8, .08))
save("entree.wav", master(tr.render(), .89))

# ===================== VICTOIRE : passage en La majeur, sifflet triomphant =====================
tr = Track(20)
gallop(tr, 0, ["A", "D" if False else "A"], vol=.8)
melody(tr, 0, [(0, 1, 69), (1, .5, 73), (1.5, .5, 76), (2, 2, 81), (4, 1, 78), (5, .5, 76), (5.5, .5, 73), (6, 2, 76)], whistle, vol=.32)
melody(tr, 0, [(2, .5, 64), (2.5, .5, 69), (6, .5, 61), (6.5, .5, 64)], twang, vol=.22)
tr.add(8, strum(CH["A"], BEAT * 3, .32)); tr.add(8, kick(.6)); tr.add(8, bell(81, 2.2, .1))
melody(tr, 0, [(8, 3.5, 81)], whistle, vol=.3)
tr.add(8.02, whip(.3))
save("victoire.wav", master(tr.render(), .89))

# ===================== DÉFAITE : guitare qui descend, harmonica =====================
tr = Track(16)
melody(tr, 0, [(0, 1, 64), (1, 1, 63), (2, 1, 62), (3, 2.5, 61)], harmonica, vol=.3)
melody(tr, 0, [(0, 1, 52), (1, 1, 51), (2, 1, 50), (3, 1.5, 49)], twang, vol=.25)
tr.add(5, strum([40, 47, 52, 55, 59, 64], BEAT * 2.5, .28)); tr.add(5, kick(.4))
melody(tr, 0, [(5, 2.8, 52)], harmonica, vol=.22)
save("defaite.wav", master(tr.render(), .85))
print("ok")

# ===================== DUEL : présentation de la saison, calée sur l'animation (wanted.js, duel()) =====================
# 0–1,6 s : les deux cowboys marchent (guitare en trémolo, pas) · 1,6–2,7 s : face à face (sifflet qui monte, cœur qui bat)
# 2,7 s : le coup de feu · 3,2 s : l'étoile tombe · 3,5–4,5 s : le gagnant marche jusqu'à elle · 4,7 s : il la ramasse · 4,9 s : fanfare
def gunshot(vol=.9):
    n = int(.9 * SR); t = np.arange(n) / SR
    crack = bandpass(rng.normal(0, 1, n), 800, 9000) * np.exp(-t / .03)
    boom = np.sin(2 * np.pi * np.cumsum(45 + 90 * np.exp(-t / .04)) / SR) * np.exp(-t / .18)
    tail = lowpass(rng.normal(0, 1, n), 900) * np.exp(-t / .35) * .5
    return vol * (1.2 * crack + .9 * boom + tail)

def ding(m, vol=.18):
    n = int(.6 * SR); t = np.arange(n) / SR; f = mtof(m)
    return vol * (np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.01 * t)) * np.exp(-t / .18)

def at(tr, sec, sig): tr.add(sec / BEAT, sig)

tr = Track(16)
for k in range(9):                                     # trémolo de guitare sur la marche (La mineur, grave)
    at(tr, .1 + k * .18, twang(45 if k % 2 == 0 else 52, .2, .14))
for k in range(4): at(tr, .25 + k * .36, woodblock(.07, .8)); at(tr, .43 + k * .36, woodblock(.05, .75))   # les pas
at(tr, 1.6, bell(57, 2.0, .14))
w = whistle(76, 1.05, .3); w *= np.linspace(.4, 1, len(w)); at(tr, 1.62, w)   # le sifflet monte pendant le face-à-face
for s in [1.7, 2.0, 2.25, 2.45, 2.6]: at(tr, s, kick(.45))                  # le cœur qui bat, de plus en plus vite
at(tr, 2.7, gunshot(.95))
at(tr, 3.2, ding(88, .14)); at(tr, 3.32, ding(91, .08))                    # l'étoile touche le sol
for k, m in enumerate([57, 60, 62, 64, 67]): at(tr, 3.5 + k * .2, twang(m, .22, .2))   # il marche jusqu'à l'étoile
for k, m in enumerate([81, 85, 88, 93]): at(tr, 4.7 + k * .06, ding(m, .1))          # il la ramasse
at(tr, 4.95, strum(CH["A"], 1.6, .3)); at(tr, 4.95, kick(.55)); at(tr, 4.95, bell(81, 2.2, .1))
for s, d, m in [(4.95, .25, 69), (5.2, .25, 73), (5.45, .25, 76), (5.7, 1.2, 81)]: at(tr, s, whistle(m, d, .3))
gallop(tr, 4.95 / BEAT / 4, ["A"], vol=.55, drums=True)
save("duel.wav", master(tr.render(), .89))
print("duel ok")
