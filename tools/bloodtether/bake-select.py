# Vexa's character-select figure and bust with the Bloodtether, from ChatGPT's raws.
# usage: python3 tools/bloodtether/bake-select.py   (reads art/bloodtether/raw/, writes assets/ui/)
import numpy as np
from PIL import Image
from scipy import ndimage

a = np.asarray(Image.open('art/bloodtether/raw/select.png').convert('RGB')).astype(np.float32)
mn = a.min(2)
was = np.array(Image.open('art/bloodtether/old/hero-rogue-hd.png').getchannel('A')) / 255.   # a gap is a gap if it was one in the old figure
lab, n = ndimage.label(mn > 200)              # the white around her, and the gaps in her cloak and chains (not the glints on steel)
idx = range(1, n + 1)
size = ndimage.sum(np.ones_like(mn), lab, idx)
was[670:870, 900:] = 1                       # (but the front blade is new there: its glints stay)
solid = ndimage.mean(was, lab, idx)
edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])
bg = np.r_[False, [(i in edge) or (size[i-1] > 6 and solid[i-1] < 0.5) for i in idx]][lab]
near = ndimage.binary_dilation(bg, iterations=2)
al = np.where(near, np.clip((252 - mn) / 205, 0, 1), 1)
rgb = np.clip((a - (1 - al[..., None]) * 255) / np.maximum(al[..., None], 0.05), 0, 255)   # the white mixed into her edge taken out
Image.fromarray(np.dstack([rgb, al * 255]).astype(np.uint8), 'RGBA').save('assets/ui/hero-rogue-hd.png')
Image.open('art/bloodtether/raw/portrait.png').convert('RGB').resize((334, 347), Image.LANCZOS).save('assets/ui/select/portrait-rogue.jpg', quality=92)
