"""驗收第一批圖：底圖海岸線要對得上，小圖要透明背景。用法：python scripts/check_art.py"""
import os, sys
import numpy as np
from PIL import Image
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
bad = []
def need(p):
    if not os.path.exists(p): bad.append(f'缺檔 {p}'); return None
    return Image.open(p)
b = need('art/base.png')
if b:
    w, h = b.size
    if w < 1024 or abs(w/h - 2/3) > .01: bad.append(f'base 尺寸 {w}x{h}，要直式 2:3、寬至少 1024')
    a = np.asarray(b.convert('RGB').resize((1024, 1536))).astype(int)
    sea = a[..., 2] - a[..., 0] > 15                       # 偏藍＝海
    real = np.asarray(Image.open('data/sea-mask.png')) > 128
    iou = (sea & real).sum()/(sea | real).sum()
    print('海岸線吻合度', round(float(iou), 3))
    if iou < .9: bad.append('海岸線吻合度低於 0.9')
for n in ['gongtian', 'xinpu', 'flyingcow']:
    i = need(f'art/spot/{n}.png')
    if not i: continue
    if i.mode != 'RGBA': bad.append(f'{n} 沒有透明背景'); continue
    al = np.asarray(i)[..., 3]; clear = (al < 10).mean()
    print(n, i.size, '透明比例', round(float(clear), 2))
    if min(i.size) < 700: bad.append(f'{n} 太小')
    if clear < .2 or al[0, 0] or al[0, -1] or al[-1, 0] or al[-1, -1]: bad.append(f'{n} 背景不透明')
print('\n'.join(bad) if bad else 'PASS art-1'); sys.exit(bool(bad))
