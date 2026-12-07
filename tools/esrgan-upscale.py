#!/usr/bin/env python3
"""esrgan-upscale.py - AI-upscale one painting with Real-ESRGAN (onnxruntime, CPU, tiled), then
resize it to --scale times its size (default 4). See docs/art-sharpness-audit.md.
  python3 tools/esrgan-upscale.py in.png out.png --scale 2 [--model anime6b|x4plus] [--models DIR]
The model is DIR/<model>.onnx (made by tools/esrgan-pth2onnx.py; DIR defaults to ~/models).
Alpha is resized separately (Lanczos); the colour runs through the network."""
import sys, numpy as np, onnxruntime as ort
from PIL import Image
args = sys.argv[1:]
import os
model = 'anime6b'; scale = 4; mdir = os.path.expanduser('~/models')
if '--model' in args: i = args.index('--model'); model = args[i+1]; del args[i:i+2]
if '--models' in args: i = args.index('--models'); mdir = args[i+1]; del args[i:i+2]
if '--scale' in args: i = args.index('--scale'); scale = float(args[i+1]); del args[i:i+2]
inp, outp = args
so = ort.SessionOptions(); so.intra_op_num_threads = 4
sess = ort.InferenceSession(os.path.join(mdir, f'{model}.onnx'), so, providers=['CPUExecutionProvider'])
im = Image.open(inp); mode = im.mode
rgba = im.convert('RGBA'); a = np.asarray(rgba).astype(np.float32) / 255
rgb = a[..., :3]; alpha = a[..., 3]
H, W = rgb.shape[:2]; T = 192; P = 12
out = np.zeros((H*4, W*4, 3), np.float32)
for y in range(0, H, T):
  for x in range(0, W, T):
    y0, x0 = max(0, y-P), max(0, x-P); y1, x1 = min(H, y+T+P), min(W, x+T+P)
    t = rgb[y0:y1, x0:x1].transpose(2, 0, 1)[None]
    r = sess.run(None, {'input': np.ascontiguousarray(t)})[0][0].transpose(1, 2, 0)
    oy, ox = (y-y0)*4, (x-x0)*4; th, tw = min(T, H-y)*4, min(T, W-x)*4
    out[y*4:y*4+th, x*4:x*4+tw] = r[oy:oy+th, ox:ox+tw]
out = np.clip(out, 0, 1)
res = Image.fromarray((out*255+0.5).astype(np.uint8), 'RGB')
if mode in ('RGBA', 'LA', 'P') and alpha.min() < 1:
  A = Image.fromarray((alpha*255+0.5).astype(np.uint8), 'L').resize((W*4, H*4), Image.LANCZOS)
  res.putalpha(A)
if scale != 4: res = res.resize((round(W*scale), round(H*scale)), Image.LANCZOS)
res.save(outp); print(inp, (W, H), '->', res.size)
