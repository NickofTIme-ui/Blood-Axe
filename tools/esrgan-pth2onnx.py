#!/usr/bin/env python3
"""esrgan-pth2onnx.py - turn a Real-ESRGAN RRDBNet .pth (e.g. RealESRGAN_x4plus_anime_6B.pth from
github.com/xinntao/Real-ESRGAN/releases) into an ONNX model, without torch (torch could not be
installed in the cloud box). Needs numpy + onnx. Usage: python3 tools/esrgan-pth2onnx.py in.pth out.onnx
Used for the 2026-12-07 sharpness pass (docs/art-sharpness-audit.md)."""
import sys, zipfile, pickle, numpy as np, onnx
from onnx import helper, TensorProto, numpy_helper
pth, out = sys.argv[1], sys.argv[2]
z = zipfile.ZipFile(pth); pre = z.namelist()[0].split('/')[0]
DT = {'FloatStorage': np.float32, 'HalfStorage': np.float16}
class Storage:
  def __init__(s, name): s.name = name
def rebuild(storage, offset, size, stride, *a):
  buf = np.frombuffer(z.read(f'{pre}/data/{storage[2]}'), dtype=DT[storage[0]])
  n = int(np.prod(size)) if size else 1
  return np.lib.stride_tricks.as_strided(buf[offset:], shape=size, strides=[s * buf.itemsize for s in stride]).copy() if size else buf[offset:offset+1].copy()
class U(pickle.Unpickler):
  def find_class(s, mod, name):
    if name == '_rebuild_tensor_v2': return rebuild
    if mod == 'collections' and name == 'OrderedDict':
      import collections; return collections.OrderedDict
    if name.endswith('Storage'): return name
    raise pickle.UnpicklingError(f'{mod}.{name}')
  def persistent_load(s, pid): return (pid[1], pid[2], pid[2] and pid[2]) if False else (pid[1], None, pid[2])
sd = U(__import__('io').BytesIO(z.read(f'{pre}/data.pkl'))).load()
if 'params_ema' in sd: sd = sd['params_ema']
elif 'params' in sd: sd = sd['params']
nb = 1 + max(int(k.split('.')[1]) for k in sd if k.startswith('body.'))
nodes, inits = [], []
for k, v in sd.items(): inits.append(numpy_helper.from_array(v.astype(np.float32), k))
cnt = [0]
def nm(p='t'): cnt[0] += 1; return f'{p}{cnt[0]}'
def conv(x, w):
  o = nm(); nodes.append(helper.make_node('Conv', [x, w + '.weight', w + '.bias'], [o], pads=[1, 1, 1, 1], kernel_shape=[3, 3])); return o
def lrelu(x):
  o = nm(); nodes.append(helper.make_node('LeakyRelu', [x], [o], alpha=0.2)); return o
def cat(xs):
  o = nm(); nodes.append(helper.make_node('Concat', xs, [o], axis=1)); return o
def add(a, b):
  o = nm(); nodes.append(helper.make_node('Add', [a, b], [o])); return o
inits.append(numpy_helper.from_array(np.array(0.2, np.float32), 'k02'))
def mul02(a):
  o = nm(); nodes.append(helper.make_node('Mul', [a, 'k02'], [o])); return o
inits.append(numpy_helper.from_array(np.array([1, 1, 2, 2], np.float32), 'sc2'))
def up(x):
  o = nm(); nodes.append(helper.make_node('Resize', [x, '', 'sc2'], [o], mode='nearest')); return o
def rdb(x, p):
  x1 = lrelu(conv(x, p + '.conv1')); x2 = lrelu(conv(cat([x, x1]), p + '.conv2'))
  x3 = lrelu(conv(cat([x, x1, x2]), p + '.conv3')); x4 = lrelu(conv(cat([x, x1, x2, x3]), p + '.conv4'))
  x5 = conv(cat([x, x1, x2, x3, x4]), p + '.conv5'); return add(mul02(x5), x)
f = conv('input', 'conv_first'); h = f
for i in range(nb):
  r = h
  for j in (1, 2, 3): r = rdb(r, f'body.{i}.rdb{j}')
  h = add(mul02(r), h)
f = add(f, conv(h, 'conv_body'))
f = lrelu(conv(up(f), 'conv_up1')); f = lrelu(conv(up(f), 'conv_up2'))
o = conv(lrelu(conv(f, 'conv_hr')), 'conv_last')
nodes.append(helper.make_node('Identity', [o], ['output']))
g = helper.make_graph(nodes, 'rrdb', [helper.make_tensor_value_info('input', TensorProto.FLOAT, [1, 3, None, None])], [helper.make_tensor_value_info('output', TensorProto.FLOAT, [1, 3, None, None])], inits)
m = helper.make_model(g, opset_imports=[helper.make_opsetid('', 13)]); m.ir_version = 8
onnx.save(m, out); print('blocks', nb, 'ok')
