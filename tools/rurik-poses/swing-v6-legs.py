"""Rurik swing v6: lay ChatGPT's new legs (stances from Cloud's Buster Sword combo, art/rurik-poses/swing-v6/)
under the existing upper body of the V5 swing poses. Above CUT the old pose is kept (hands, arms, sword never
drift); below it the new legs; feathered band. Poses whose blade crosses the legs only get the Graveoath side
here; their starter-sword legs come from their own ChatGPT picture (chatgpt-steel-swing<n>.png) if present."""
import io
import os
import subprocess
import numpy as np
from PIL import Image

CUT = {4: 870, 5: 885, 9: 885}
BAND = 40
BASE = '2fdd9531'  # the poses as they were before v6


def old_pose(path):
    raw = subprocess.run(['git', 'show', f'{BASE}:{path}'], capture_output=True, check=True).stdout
    return np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')).astype(np.float32)


def lay(old, new, cut):
    w = np.clip((np.arange(new.shape[0]) - (cut - BAND / 2)) / BAND, 0, 1)[:, None, None]
    ww = np.where((new.min(2, keepdims=True) > 235) & (w > 0), 1.0, w)
    return Image.fromarray((old * (1 - ww) + new * ww).round().astype(np.uint8))


for n, cut in CUT.items():
    for d, src in (('v5', f'chatgpt-swing{n}.png'), ('v5-steel', f'chatgpt-steel-swing{n}.png')):
        src = f'art/rurik-poses/swing-v6/{src}'
        if d == 'v5-steel' and not os.path.exists(src):
            if n == 9:  # blade crosses the legs: needs its own picture
                continue
            src = f'art/rurik-poses/swing-v6/chatgpt-swing{n}.png'
        path = f'art/rurik-poses/{d}/pose{n}.png'
        new = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
        lay(old_pose(path), new, cut).save(path)
        print('wrote', path)
