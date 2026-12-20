"""Block / parry sounds from REAL recordings (Nick 2026-12-19: "please for the love of god cant
you find a better sound on the whole internet"). Source: "Medieval sound effects - Weapon
impacts" by Still North Media (Ben Jaszczak & Brian Nelson), CC0, opengameart.org/node/146863
(192 kHz recordings of real weapons striking each other). Credit is not required; it's in
assets/audio/sfx/CREDITS-recorded.txt anyway.

  python tools/sfx-gen/guard-recorded.py <folder of the pack's .wav files> <old synth wav folder>

Each sound is one take cut out of the long recordings (found by onset), pitched, layered and
written over the code-made file of the same name (core/Sfx.js keys unchanged, no new files).
"""
import sys, os, wave
import numpy as np
from scipy.signal import resample_poly

SRC, OLD = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'audio', 'sfx')
SR = 44100

def read(f):
    w = wave.open(f); n = w.getnframes(); raw = w.readframes(n); sw = w.getsampwidth(); sr = w.getframerate()
    if sw == 3:
        a = np.frombuffer(raw, np.uint8).reshape(-1, 3)
        v = a[:, 0].astype(np.int32) | (a[:, 1].astype(np.int32) << 8) | (a[:, 2].astype(np.int32) << 16)
        v = np.where(v >= 1 << 23, v - (1 << 24), v) / float(1 << 23)
    else:
        v = np.frombuffer(raw, np.int16) / 32768.0
    if w.getnchannels() > 1: v = v.reshape(-1, w.getnchannels()).mean(1)
    return v, sr

def take(name, k, length=1.0):
    """the k-th hit in a recording (onsets 0.35 s apart, as tools found them)"""
    x, sr = read(os.path.join(SRC, name + '.wav'))
    w = int(sr * 0.003)
    env = np.convolve(np.abs(x), np.ones(w) / w, 'same')
    thr = max(0.05, env.max() * 0.25); hits = []; i = 0
    while i < len(env):
        if env[i] > thr: hits.append(i); i += int(sr * 0.35)
        else: i += 1
    h = hits[k]
    return x[max(0, h - int(sr * 0.004)): h + int(sr * length)], sr

def to44(x, sr, semis=0.0):
    # pitch by playing it back slower/faster, then resample to 44.1 kHz
    ratio = 2 ** (semis / 12)
    eff = sr * ratio
    from math import gcd
    up, down = SR, int(round(eff))
    g = gcd(up, down)
    return resample_poly(x, up // g, down // g)

def fade(x, hold, ms):
    n = len(x); t = np.arange(n) / SR
    env = np.where(t < hold, 1, np.exp(-(t - hold) / (ms / 1000)))
    return x * env

def mix(*parts):
    n = max(len(p) for p, _ in parts)
    out = np.zeros(n)
    for p, g in parts: out[:len(p)] += p * g
    return out

def write(name, x, peak=0.9):
    x = x / max(1e-6, np.abs(x).max()) * peak
    x = x[: int(np.nonzero(np.abs(x) > 1e-3)[0][-1]) + 200]
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())
    print(name, round(len(x) / SR, 2), 's')

def old(name):
    x, sr = read(os.path.join(OLD, name)); return x if sr == SR else to44(x, sr)

def lowboost(x, amt=0.6, hz=180):
    # a one-pole low-pass added back in: more body under the steel
    a = np.exp(-2 * np.pi * hz / SR); y = np.zeros_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return x + y * amt * 4

# A PLAIN BLOCK: a heavy steel-on-steel hit, dropped two semitones, the haft knock under it
blade, sr = take('Axe Norse Sword Blade on Blade', 1, 0.8)
haft, sr2 = take('Mace Axe Blade and Haft', 5, 0.8)
write('guard-thud.wav', fade(lowboost(mix((to44(blade, sr, -2), 1), (to44(haft, sr2, -4), 0.7))), 0.08, 160))
# A PARRY: the brightest, longest-ringing blade-on-blade take, left to ring
ring, sr = take('Sabre Norse Sword Blade on Blade', 5, 1.2)
write('parry-ring.wav', fade(to44(ring, sr, 0), 0.25, 380))
# A HERO'S BLOW ON AN ENEMY'S GUARD: steel on a wooden haft, dull and short
clank, sr = take('Axe Sabre Haft on Blade', 4, 0.6)
write('guard-clank.wav', fade(to44(clank, sr, -1), 0.05, 110))
# A GUARD CAVING: the heaviest mace-on-blade take, dropped low, over the old crack and thump
brk, sr = take('Mace Norse Sword Blade', 0, 1.0)
write('guard-shatter.wav', fade(mix((lowboost(to44(brk, sr, -5), 0.8), 1), (old('guard-shatter.wav'), 0.45)), 0.12, 300))
# THE RIPOSTE: a big blade-on-blade take dropped low with the old crunch under it
rip, sr = take('Axe Katana Blade on Blade', 0, 0.9)
write('riposte-crunch.wav', fade(mix((lowboost(to44(rip, sr, -6), 0.9), 1), (old('riposte-crunch.wav'), 0.6)), 0.1, 260))
