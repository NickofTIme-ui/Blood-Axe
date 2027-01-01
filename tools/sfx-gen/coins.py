"""coins.py - the coins' own sounds (Nick, 2026-12-31: "the coins need to be satisfying").
The strike is cut from Kenney's CC0 handle_coins (assets/audio/sfx/coins-1.mp3); under it rings a
small struck disc, three uneven partials dying away, tuned so that coins taken in a row can climb
a scale (view/ShopView.js). Writes coin-silver, coin-gold, coin-crown and coin-drop-1..2.
  python3 tools/sfx-gen/coins.py     (needs ffmpeg and numpy)
"""
import os, subprocess
import numpy as np
R = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/audio/sfx/')
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', OUT + 'coins-1.mp3', '-ac', '1', '-ar', str(R), '-f', 's16le', '-'], capture_output=True, check=True).stdout
src = np.frombuffer(raw, '<i2') / 32768
near = int(0.15 * R) + int(np.argmax(np.abs(src[int(0.15 * R):int(0.19 * R)])))
strike = src[near - 60:near + int(0.05 * R)].copy()
strike *= np.exp(-np.arange(len(strike)) / (0.012 * R)) / np.abs(strike).max()

def coin(name, f0, ring, body, hit, late=0, peak=0.8):
    n = int(R * (ring * 5 + 0.05)); t = np.arange(n) / R
    y = np.zeros(n)
    for ratio, amp, d in ((1, 1, 1), (1.006, 0.5, 0.9), (2.32, 0.55, 0.55), (4.1, 0.22, 0.3)):
        if f0 * ratio < 17000: y += amp * np.exp(-t / (ring * d)) * np.sin(2 * np.pi * f0 * ratio * t)
    y *= body * np.minimum(1, t / 0.0008)
    y[:len(strike)] += strike * hit
    if late:  # a big one answers itself: a second, softer touch
        k = int(late * R); z = np.zeros(n); z[k:] = y[:n - k] * 0.45; y = y + z
    y *= np.minimum(1, (n - np.arange(n)) / (0.02 * R)); y *= peak / np.abs(y).max()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-codec:a', 'libmp3lame', '-q:a', '3', OUT + name + '.mp3'], input=(y * 32767).astype('<i2').tobytes(), check=True)

coin('coin-silver', 2637, 0.055, 0.35, 0.6)
coin('coin-gold', 1976, 0.10, 0.5, 0.6)
coin('coin-crown', 1318.5, 0.20, 0.6, 0.6, late=0.07)
coin('coin-drop-1', 3100, 0.022, 0.25, 0.8, peak=0.6)
coin('coin-drop-2', 3700, 0.018, 0.22, 0.8, peak=0.6)
