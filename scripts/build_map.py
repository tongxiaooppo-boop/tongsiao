"""產生 data/map.json（道路、河、鐵路、街道、房子、鎮界的 SVG 線條）。只有換 OSM 資料時才要重跑。
來源 data/osm-raw.json、osm-streets.json，OpenStreetMap（ODbL），網站要標示。"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from geo import W, H, xy
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
def rdp(p, e):
    if len(p) < 3: return p
    (x1, y1), (x2, y2) = p[0], p[-1]; L = math.hypot(x2-x1, y2-y1) or 1e-9
    d = [math.hypot(x-x1, y-y1) if L < 1e-6 else abs((x2-x1)*(y1-y)-(x1-x)*(y2-y1))/L for x, y in p[1:-1]]
    i = max(range(len(d)), key=d.__getitem__)
    return [p[0], p[-1]] if d[i] < e else rdp(p[:i+2], e)[:-1] + rdp(p[i+1:], e)
def path(g, e, nd=1):
    p = [xy(a['lat'], a['lon']) for a in g]
    if not any(-40 < x < W+40 and -40 < y < H+40 for x, y in p): return ''
    return 'M' + 'L'.join(f'{round(x, nd):g} {round(y, nd):g}' for x, y in rdp(p, e))
E = json.load(open('data/osm-raw.json', encoding='utf8'))['elements']
S = json.load(open('data/osm-streets.json', encoding='utf8')); S = S['elements'] if isinstance(S, dict) else S
L = {}
for e in E:
    if e['type'] != 'way' or 'geometry' not in e: continue
    t = e['tags']; k = t.get('highway') or ('river' if t.get('waterway') else None)
    if t.get('railway') == 'rail':
        if t.get('service'): continue
        k = 'hsr' if '高鐵' in (t.get('ref', '') + t.get('name', '')) or t.get('highspeed') == 'yes' else 'rail'
    if k: L.setdefault(k, []).append(path(e['geometry'], .35))
for e in S:
    t = e.get('tags', {}); g = e.get('geometry')
    if not g: continue
    if 'building' in t: L.setdefault('house', []).append(path(g, .01, 2) + 'Z')
    elif t.get('highway'): L.setdefault('walk' if t['highway'] in ('footway', 'steps', 'path', 'pedestrian', 'cycleway') else 'street', []).append(path(g, .03, 2))
# 鎮界：把外圈線段接成一圈
segs = [[xy(p['lat'], p['lon']) for p in m['geometry']] for e in E if e['type'] == 'relation' for m in e['members'] if m.get('role') == 'outer' and m.get('geometry')]
ring = segs.pop(0)
while segs:
    q = ring[-1]; b = min(range(len(segs)), key=lambda i: min(math.dist(q, segs[i][0]), math.dist(q, segs[i][-1]))); s = segs.pop(b)
    ring += s if math.dist(q, s[0]) <= math.dist(q, s[-1]) else s[::-1]
town = 'M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in rdp(ring, .8)) + 'Z'
json.dump({'lines': {k: ''.join(v) for k, v in L.items()}, 'town': town}, open('data/map.json', 'w', encoding='utf8'))
print('線條', {k: len(v) for k, v in L.items()}, os.path.getsize('data/map.json')//1024, 'KB')
