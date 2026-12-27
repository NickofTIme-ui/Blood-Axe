"""Rurik jump v6: lay ChatGPT's new legs (painted from Blasphemous's jump, art/rurik-poses/jump-v6/)
under the existing upper body of the rise/fall poses, for both swords.
Above CUT the old pose is kept (sword, arms, face never drift); below it the new legs; feathered band."""
import io
import subprocess
import numpy as np
from PIL import Image

CUT = {'rise': 880, 'fall': 870}
BAND = 40

for pose, cut in CUT.items():
    new = np.asarray(Image.open(f'art/rurik-poses/jump-v6/chatgpt-{pose}.png').convert('RGB')).astype(np.float32)
    w = np.clip((np.arange(new.shape[0]) - (cut - BAND / 2)) / BAND, 0, 1)[:, None, None]
    for d in ('v5-air', 'v5-air-steel'):
        path = f'art/rurik-poses/{d}/pose{pose}.png'
        # the pose as it was before v6 (commit a672a7a5), so reruns don't stack
        raw = subprocess.run(['git', 'show', f'a672a7a5:{path}'], capture_output=True, check=True).stdout
        old = Image.open(io.BytesIO(raw))
        old = np.asarray(old.convert('RGB')).astype(np.float32)
        # in the band, keep the new picture's white where its legs are gone (no ghost of the old stance)
        ww = np.where((new.min(2, keepdims=True) > 235) & (w > 0), 1.0, w)
        out = old * (1 - ww) + new * ww
        Image.fromarray(out.round().astype(np.uint8)).save(path)
        print('wrote', path)
