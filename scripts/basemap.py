"""產生給畫圖用的參考底圖：collab/art/ref-terrain.png（無字）、ref-labeled.png（有字，給人核對）。
資料：data/osm-raw.json（OpenStreetMap，ODbL）、AWS Terrain Tiles 高程（快取在 .cache/dem）。"""
import io, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
sys.path.insert(0, os.path.dirname(__file__))
from geo import W, H, xy, ll
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
os.makedirs('.cache/dem', exist_ok=True); os.makedirs('collab/art', exist_ok=True)
E = json.load(open('data/osm-raw.json', encoding='utf8'))['elements']
Z = 13; N = 2**Z
def tile(x, y):
    p = f'.cache/dem/{Z}-{x}-{y}.png'
    if not os.path.exists(p):
        open(p, 'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png', timeout=60).read())
    a = np.asarray(Image.open(p).convert('RGB')).astype(float); return a[..., 0]*256 + a[..., 1] + a[..., 2]/256 - 32768
ys, xs = np.mgrid[0:H, 0:W]
lat, lng = ll(xs, ys)
tx = (lng+180)/360*N; r = np.radians(lat); ty = (1-np.log(np.tan(r)+1/np.cos(r))/math.pi)/2*N
x0, x1, y0, y1 = int(tx.min()), int(tx.max()), int(ty.min()), int(ty.max())
dem = np.vstack([np.hstack([tile(x, y) for x in range(x0, x1+1)]) for y in range(y0, y1+1)])
elev = dem[((ty-y0)*256).astype(int), ((tx-x0)*256).astype(int)]
ways = [(e['tags'], [xy(p['lat'], p['lon']) for p in e['geometry']]) for e in E if e['type'] == 'way' and 'geometry' in e]
# 海：畫海岸線後從左上角往外填
m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
for t, g in ways:
    if t.get('natural') == 'coastline': d.line(g, fill=128, width=2)
ImageDraw.floodfill(m, (2, 2), 255); sea = np.asarray(m) == 255
print('海佔比', round(sea.mean(), 3), '最高海拔', elev.max())
m.point(lambda v: 255 if v == 255 else 0).save('data/sea-mask.png')
# 地形配色＋陰影
sm = elev
for _ in range(3): sm = (sm + np.roll(sm, 1, 0) + np.roll(sm, -1, 0) + np.roll(sm, 1, 1) + np.roll(sm, -1, 1))/5
gy, gx = np.gradient(sm)
shade = np.clip(1 - (gx*.5 + gy*.5)*0.035, .7, 1.2)[..., None]
stops = [0, 20, 60, 120, 250, 450]
cols = np.array([[236, 230, 180], [222, 224, 160], [185, 206, 135], [150, 185, 115], [115, 158, 95], [90, 135, 80]], float)
rgb = np.stack([np.interp(elev, stops, cols[:, i]) for i in range(3)], -1)*shade
rgb[sea] = [150, 200, 220]
im = Image.fromarray(np.clip(rgb, 0, 255).astype('uint8'))
rings = [[xy(p['lat'], p['lon']) for p in mb['geometry']] for e in E if e['type'] == 'relation' for mb in e['members'] if mb.get('geometry')]
town = Image.new('L', (W, H), 0); dt = ImageDraw.Draw(town)
for g in rings: dt.line(g, fill=255, width=2)
def roads(d, names):
    for t, g in ways:
        if t.get('waterway'): d.line(g, fill=(95, 160, 200), width=3 if '通霄' in t.get('name', '') or '南勢' in t.get('name', '') else 2)
    S = {'tertiary': ((255, 255, 255), 2), 'secondary': ((255, 225, 130), 4), 'primary': ((245, 170, 70), 5), 'trunk': ((215, 100, 60), 5), 'motorway': ((60, 140, 90), 6)}
    for k, (c, w) in S.items():
        for t, g in ways:
            if t.get('highway') == k: d.line(g, fill=c, width=w, joint='curve')
    for t, g in ways:
        if t.get('railway') == 'rail': d.line(g, fill=(200, 110, 160) if '高鐵' in (t.get('ref') or '') else (40, 40, 40), width=3)
im.save('collab/art/ref-terrain.png')
lab = im.copy(); d = ImageDraw.Draw(lab); roads(d, True); lab.paste((220, 30, 120), mask=town); lab.save('collab/art/ref-roads.png')
f = ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', 15); d = ImageDraw.Draw(lab)
def label(x, y, s, c=(170, 20, 20)):
    d.ellipse((x-4, y-4, x+4, y+4), fill=c); d.text((x+6, y-9), s, font=f, fill=(0, 0, 0), stroke_width=2, stroke_fill='white')
if os.path.exists('data/places.json'):
    for p in json.load(open('data/places.json', encoding='utf8')): label(*xy(p['lat'], p['lng']), p['name'])
lab.save('collab/art/ref-labeled.png')
