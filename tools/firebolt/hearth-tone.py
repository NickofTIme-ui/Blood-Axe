# The Hearthfire Bolt (Rurik's Oathkeeper Wakes) from the Firebolt's own painting: the same fire
# burnt hotter, white-gold. python3 -I tools/firebolt/hearth-tone.py <firebolt strip> <out>
# Each pixel's brightness is laid on a white-gold ramp (deep amber, gold, pale gold, white);
# the dark smoke keeps its own paint.
import sys
import numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32)
rgb, al = a[..., :3] / 255, a[..., 3:]
l = (rgb * [0.5, 0.4, 0.1]).sum(2)           # (warm brightness: red and gold count most)
stops = np.array([0.0, 0.18, 0.4, 0.62, 0.85])
cols = np.array([[0.10, 0.05, 0.02], [0.55, 0.26, 0.05], [0.95, 0.62, 0.16], [1.0, 0.86, 0.46], [1.0, 0.98, 0.88]])
ramp = np.stack([np.interp(l, stops, cols[:, i]) for i in range(3)], -1)
sat = rgb.max(2) - rgb.min(2)
k = np.clip(sat * 3, 0, 1)[..., None]       # (fire is saturated, smoke is grey: smoke kept)
out = rgb * (1 - k) + ramp * k
Image.fromarray(np.dstack([np.clip(out, 0, 1) * 255, al]).round().astype(np.uint8)).save(sys.argv[2])
print(sys.argv[2])
