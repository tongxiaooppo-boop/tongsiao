"""驗收第二批圖：檔案、尺寸、小圖透明背景。角度和內容要用眼睛看。用法：python scripts/check_art2.py [名稱...]，不給名稱就查第 2 批"""
import os, sys
import numpy as np
from PIL import Image
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
bad = []
for n in sys.argv[1:] or ['saltpath', 'sunset']:
    p = f'art/spot/{n}.png'
    if not os.path.exists(p): bad.append(f'缺檔 {p}')
    else:
        i = Image.open(p)
        if i.size != (1024, 1024): bad.append(f'{p} 尺寸 {i.size}，要 1024x1024')
        if i.mode != 'RGBA': bad.append(f'{p} 沒有透明背景')
        else:
            al = np.asarray(i)[..., 3]; clear = (al < 10).mean()
            print(p, i.size, '透明比例', round(float(clear), 2))
            if not .2 <= clear <= .9 or al[0, 0] or al[0, -1] or al[-1, 0] or al[-1, -1]: bad.append(f'{p} 背景不透明或主體太小')
    p = f'art/scene/{n}.png'
    if not os.path.exists(p): bad.append(f'缺檔 {p}'); continue
    i = Image.open(p); w, h = i.size
    print(p, i.size)
    if w < 1536 or abs(w/h - 1.5) > .01: bad.append(f'{p} 尺寸 {w}x{h}，要橫式 3:2、寬至少 1536')
    if i.mode == 'RGBA' and np.asarray(i)[..., 3].min() < 255: bad.append(f'{p} 有透明的地方，要填滿')
print('\n'.join(bad) if bad else 'PASS art-2'); sys.exit(bool(bad))
