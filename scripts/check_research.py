"""檢查調研結果：python scripts/check_research.py a|b（格式見 collab/research-1.md）"""
import json, os, re, sys
from PIL import Image
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
G = {'a': ['gongtian', 'salt', 'xinpu', 'qiumao', 'heart'], 'b': ['cihui', 'shrine', 'hutou', 'flyingcow', 'saltpath', 'mfz', 'nianqing', 'santend']}
g = sys.argv[1]; bad = []; n = {'site': 0, 'ref': 0}
def need(ok, msg):
    if not ok: bad.append(msg)
d = json.load(open(f'data/research/{g}.json', encoding='utf8')); S = {s['id']: s for s in d['spots']}
need(set(S) == set(G[g]), f'景點不符：少 {set(G[g])-set(S)}，多 {set(S)-set(G[g])}')
k = 'sunset' if g == 'a' else 'saltpath_access'
need('http' in json.dumps(d.get('extra', {}).get(k, '')), f'extra.{k} 沒寫或沒附網址')
url = lambda u: bool(re.match(r'https?://\S+$', u or ''))
for i, s in S.items():
    L = len(s.get('intro', '')); need(120 <= L <= 220, f'{i} 介紹 {L} 字')
    for w in ('必訪', '絕美', '秘境', '打卡'): need(w not in s.get('intro', ''), f'{i} 介紹有空話「{w}」')
    h = s.get('highlights', []); need(len(h) == 3 and all(0 < len(x) <= 25 for x in h), f'{i} 重點要 3 條、每條 25 字內')
    need(len(s.get('facts', [])) >= 2, f'{i} 事實少於 2 條')
    for f in s.get('facts', []): need(f.get('k') and f.get('v') and url(f.get('source')) and f.get('date'), f'{i} 事實缺欄位：{f.get("k")}')
    need(isinstance(s.get('conflicts'), list) and isinstance(s.get('unknown'), list), f'{i} 缺 conflicts 或 unknown')
    p = s.get('photos', []); want = 4 if i in ('heart', 'saltpath') else 2
    need(len(p) >= want or any('照片' in str(u) for u in s.get('unknown', [])), f'{i} 照片 {len(p)} 張，要 {want} 張')
    for q in p:
        f = q.get('file', ''); need(f.startswith(f'ref/photos/{i}/'), f'{i} 照片路徑不對：{f}')
        need(url(q.get('page')) and q.get('author') and q.get('shows'), f'{f} 缺網頁、作者或說明')
        need(q.get('use') in n, f'{f} use 不對'); n[q.get('use')] = n.get(q.get('use'), 0) + 1
        need(q.get('use') != 'site' or re.search(r'CC|公有領域|Public|開放資料', q.get('license', ''), re.I), f'{f} 標可放網站，但授權是「{q.get("license")}」')
        try: need(max(Image.open(f).size) >= 600, f'{f} 長邊不到 600')
        except Exception as e: bad.append(f'{f} 打不開：{e}')
print('\n'.join(bad)); print('可放網站', n['site'], '張，參考用', n['ref'], '張'); print(('FAIL ' if bad else 'PASS ') + g); sys.exit(bool(bad))
