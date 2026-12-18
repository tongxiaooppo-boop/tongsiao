"""驗收第四批小吃圖案，並拼一張總覽（含 48 像素縮圖）。用法：python scripts/check_art4.py [只檢查這幾個代號…]"""
import os, sys
import numpy as np
from PIL import Image
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
N = sys.argv[1:] or 'jianbao noodle drynoodle migao stinkytofu pastry stirfry baozi turkeyrice ducknoodle pho luwei lambhotpot bento driedflower scallionpancake luroufan aicaoguo zongzi'.split()
bad = []; sheet = Image.new('RGB', (6*240, 4*240), '#b9d98c')
for k, n in enumerate(N):
    p = next((f for f in (f'art/food/{n}.png', f'art/spot/{n}.png', f'art/decor/{n}.png') if os.path.exists(f)), f'art/food/{n}.png')
    if not os.path.exists(p): bad.append(f'缺檔 {p}'); continue
    i = Image.open(p); w, h = i.size; need = 1024 if n == 'jianbao' else 512
    if w != h or w < need: bad.append(f'{p} 尺寸 {w}x{h}，要正方形、至少 {need}')
    if i.mode != 'RGBA': bad.append(f'{p} 沒有透明背景'); continue
    al = np.asarray(i)[..., 3]; clear = (al < 10).mean()
    if not .15 <= clear <= .85: bad.append(f'{p} 透明比例 {clear:.2f}，背景沒去乾淨或主體太小')
    if max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max()) > 10: bad.append(f'{p} 碰到邊緣，可能被切到或有殘邊')
    for s, dx, dy in ((180, 4, 4), (48, 188, 188)):
        t = i.resize((s, s), Image.LANCZOS); sheet.paste(t, (k % 6*240+dx, k//6*240+dy), t)
os.makedirs('.cache', exist_ok=True); sheet.save('.cache/food-sheet.png')
print('\n'.join(bad) if bad else f'PASS art-4 {len(N)}'); sys.exit(bool(bad))
