# GRAVEOATH'S SWING (Nick 2026-12-20): three layers so a blade that big still sounds fast.
#  1. WHOOM: a chest-deep pressure push, a sine falling 78->38 Hz under low-passed noise
#  2. SHWOOSH: the edge cutting air, band-passed noise whose centre sweeps up past the strike
#     and back down (Doppler), with a faint inharmonic steel ring on top
#  3. a gritty low tail: sparse crackle through a 110 Hz resonance, dying away
# Writes assets/audio/sfx/graveoath-swoosh-{1,2,3}.wav (44.1 kHz mono, 16-bit), a little
# different each (speed, pitch, grit). Usage: python3 -I tools/sfx/make-graveoath-swoosh.py
import os, wave, numpy as np
from scipy import signal
SR = 44100
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))

def env(n, a, peak, d):
    t = np.arange(n) / SR
    e = np.where(t < peak, (t / peak) ** a, np.exp(-(t - peak) / d))
    return e

def swoosh(seed, dur=0.78, speed=1.0, pitch=1.0, grit=1.0):
    rng = np.random.default_rng(seed)
    n = int(SR * dur); t = np.arange(n) / SR
    peak = 0.16 / speed
    # 1. WHOOM
    f = 38 + 40 * np.exp(-t / (0.18 / speed))
    ph = 2 * np.pi * np.cumsum(f * pitch) / SR
    sub = np.sin(ph) * env(n, 1.6, peak * 1.1, 0.16)
    lown = signal.sosfilt(signal.butter(4, 140, 'lp', fs=SR, output='sos'), rng.standard_normal(n))
    lown *= env(n, 2.0, peak, 0.12) / (np.abs(lown).max() + 1e-9)
    whoom = 0.9 * sub + 0.7 * lown
    # 2. SHWOOSH: time-varying band-pass, done in short blocks
    noise = rng.standard_normal(n); cut = np.zeros(n); blk = 256
    for s in range(0, n, blk):
        tc = (s + blk / 2) / SR; x = (tc - peak) / (0.09 / speed)
        fc = (900 + 3200 * np.exp(-x * x)) * pitch * (1.0 if tc < peak else 0.85)
        sos = signal.butter(2, [fc * 0.6, min(fc * 1.6, SR / 2 - 100)], 'bp', fs=SR, output='sos')
        seg = noise[max(0, s - 512):s + blk]
        cut[s:s + blk] = signal.sosfilt(sos, seg)[-len(noise[s:s + blk]):]
    cut *= env(n, 2.4, peak, 0.07)
    ring = sum(np.sin(2 * np.pi * fr * pitch * t + rng.uniform(0, 6)) * w for fr, w in ((2130, 1), (3410, .6), (5270, .35)))
    ring *= env(n, 3.0, peak * 1.05, 0.05) * 0.05
    shwoosh = cut / (np.abs(cut).max() + 1e-9) + ring
    # 3. gritty low tail
    imp = (rng.random(n) < 0.004 * grit) * rng.standard_normal(n)
    b, a = signal.iirpeak(110 * pitch, 6, fs=SR)
    crackle = signal.lfilter(b, a, imp) + 0.25 * signal.sosfilt(signal.butter(2, [300, 1800], 'bp', fs=SR, output='sos'), imp)
    tail = np.where(t < peak, 0, np.exp(-(t - peak) / 0.22)) * crackle
    tail /= np.abs(tail).max() + 1e-9
    mix = 0.95 * whoom / (np.abs(whoom).max() + 1e-9) + 0.75 * shwoosh + 0.22 * grit * tail
    fade = np.minimum(1, (n - np.arange(n)) / (0.06 * SR))
    mix *= fade
    mix /= np.abs(mix).max() + 1e-9
    return (mix * 0.89 * 32767).astype(np.int16)

for i, (seed, sp, pi, gr) in enumerate([(11, 1.0, 1.0, 1.0), (23, 1.12, 1.06, 0.8), (37, 0.9, 0.94, 1.2)], 1):
    out = os.path.join(ROOT, f'assets/audio/sfx/graveoath-swoosh-{i}.wav')
    with wave.open(out, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(swoosh(seed, speed=sp, pitch=pi, grit=gr).tobytes())
    print(out)
