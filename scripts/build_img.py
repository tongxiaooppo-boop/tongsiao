"""產生 src/img/：底圖、解說頁大圖 <圖>.webp、白邊貼紙 <圖>-s.webp、去背小圖 <圖>-c.webp。換圖或加圖時跑一次，結果進 git。
圖的代號就是 places.json 的 pic、spots.json 的 hero／pics。加參數 poster：只產生海報用的大尺寸貼紙 art/poster/。
來源順序：art/spot、art/food（透明底）→ 火車逛逛（米色底，程式去背）；大圖：art/scene → 火車逛逛。"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
TRIPS = 'D:/ok/train/public/trips/'; OUT = 'src/img/'; os.makedirs(OUT, exist_ok=True)
TRAIN = {'gongtian': '2150A-2', 'salt': '2150A-5', 'qiumao': '2150A-6', 'xinpu': '2150A-7', 'cihui': '2170A-2', 'shrine': '2170A-7', 'hutou': '2170A-8', 'flyingcow': '2170B-1', 'mfz': '2170A-3',
         'nianqing': '2170A-9', 'santend': '2170B-6', 'lantern': '2170A-5', 'cow2': '2170B-2', 'sheep': '2170B-4', 'beefnoodle': '2150A-4', 'baishatun-station': '2150A-1'}
def cut(im):  # 去掉米色底：與底色的距離當透明度，只去掉從邊緣連進來的部分
    a = np.asarray(im.convert('RGB')).astype(float); bg = np.median(np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3)]), 0)
    near = Image.fromarray(((np.sqrt(((a-bg)**2).sum(-1)) < 34)*255).astype('uint8'))
    pad = Image.new('L', (im.width+2, im.height+2), 255); pad.paste(near, (1, 1)); ImageDraw.floodfill(pad, (0, 0), 128)
    out = np.asarray(pad.crop((1, 1, im.width+1, im.height+1))) == 128
    m = Image.fromarray(np.where(out, 0, 255).astype('uint8')).filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1)); r = im.convert('RGBA'); r.putalpha(m); return r
def trim(r): return r.crop(r.getchannel('A').point(lambda v: 255*(v > 40)).getbbox())
def sticker(r, w=360, edge=9):  # 白邊貼紙
    r = trim(r); r.thumbnail((w, w)); b = Image.new('RGBA', (r.width+edge*2+4, r.height+edge*2+4), (255, 255, 255, 0))
    b.paste(r, (edge+2, edge+2)); A = np.asarray(b.getchannel('A')); m = Image.fromarray(((A > 70)*255).astype('uint8'))
    m = m.filter(ImageFilter.MaxFilter(edge*2+1)).filter(ImageFilter.GaussianBlur(3)).point(lambda v: max(0, min(255, (v-110)*8)))
    o = Image.new('RGBA', b.size, (255, 255, 255, 255)); o.putalpha(m); o.alpha_composite(b); return o
load = lambda f: json.load(open(f'data/{f}.json', encoding='utf8'))
small = {p['pic'] for p in load('places') if p['pic']}; big = {k for s in load('spots') for k in [s['hero'], *s['pics']]}
def source(k):
    f = next((f for f in (f'art/spot/{k}.png', f'art/food/{k}.png', f'art/decor/{k}.png') if os.path.exists(f)), None)
    if f: return Image.open(f).convert('RGBA')
    im = Image.open(TRIPS+{**TRAIN, 'duck': '2170B-5'}[k]+'.webp').convert('RGB'); d = ImageDraw.Draw(im); bg = im.getpixel((2, 2))   # 塗掉連到別張圖的金線、羊那張右上角的手和草
    for q in {'sheep': [[(0, 0), (152, 0), (152, 46), (140, 72), (80, 76), (0, 80)], [(351, 0), (480, 0), (480, 88), (392, 88), (384, 108), (345, 98)], [(50, 246), (140, 262), (140, 288), (50, 288)]], 'duck': [[(215, 0), (290, 0), (262, 26), (236, 50), (222, 50)], [(268, 221), (300, 238), (400, 228), (480, 205), (480, 261), (268, 261)]]}.get(k, []): d.polygon(q, fill=bg)
    return cut(im)
if 'poster' in sys.argv:
    os.makedirs('art/poster', exist_ok=True)
    for k in sorted(small | {'sheep', 'duck'} | {f[:-4] for f in os.listdir('art/decor')}): sticker(source(k), 760, 17).save(f'art/poster/{k}.webp', quality=90)
    sys.exit()
for k in sorted(small):
    src = source(k)
    sticker(src).save(f'{OUT}{k}-s.webp', quality=88); c = trim(src); c.thumbnail((420, 420)); c.save(f'{OUT}{k}-c.webp', quality=88)
for k in sorted(big):
    f = f'art/scene/{k}.png'; im = Image.open(f if os.path.exists(f) else TRIPS+TRAIN[k]+'.webp').convert('RGB'); im.thumbnail((1200, 1200)); im.save(f'{OUT}{k}.webp', quality=84)
Image.open('art/base.png').convert('RGB').save(OUT+'base.webp', quality=86)
want = {f'{k}-{t}.webp' for k in small for t in 'sc'} | {f'{k}.webp' for k in big} | {'base.webp'}
for f in set(os.listdir(OUT)) - want: print('沒用到，可刪：', f)
print('圖', len(want), '張', sum(os.path.getsize(OUT+f) for f in want)//1024, 'KB')
