// 檢查調研結果：node scripts/check_guides.mjs <c|d|e> [--fetch]。--fetch 會打開每個來源，看內文有沒有提到這個地方（驗收用）
import fs from 'node:fs';
const g = process.argv[2], read = f => JSON.parse(fs.readFileSync(f, 'utf8')), places = new Map(read('data/places.json').map(p => [p.id, p]));
const want = read(`data/research/in-${g}.json`), { guides, none } = read(`data/research/${g}.json`), bad = [], need = (ok, m) => { if (!ok) bad.push(m); };
const text = v => typeof v === 'string' && v.trim() !== '', web = u => /^https?:\/\/[^\s]+$/.test(u) && !/google\.[a-z.]+\/maps|maps\.app|goo\.gl/.test(u);
const ids = [...guides, ...none].map(x => x.id); for (const id of want) need(ids.filter(x => x === id).length === 1, `${id}：要剛好出現一次`); for (const id of ids) need(want.includes(id), `${id}：不是這組的`);
for (const x of none) need(text(x.tried), `${x.id}：缺 tried`);
for (const x of guides) {
  const n = `${x.id} ${places.get(x.id)?.name}`, len = x.intro?.join('').length;
  need(text(x.tag) && x.tag.length <= 8, `${n}：tag`); need(x.intro?.length >= 1 && x.intro.length <= 2 && x.intro.every(text) && len >= 40 && len <= 220, `${n}：intro ${len} 字`);
  need(Array.isArray(x.highlights) && x.highlights.length <= 3 && x.highlights.every(h => text(h) && h.length <= 25), `${n}：highlights`);
  need(Array.isArray(x.facts) && x.facts.length <= 5 && x.facts.every(f => text(f.k) && text(f.v) && web(f.source) && text(f.date)), `${n}：facts`);
  need(x.sources?.length && x.sources.every(web), `${n}：sources`); need(Array.isArray(x.conflicts), `${n}：conflicts`);
  for (const w of ['必訪', '絕美', '秘境', '打卡', '必吃', '美食天堂', '網友']) need(!JSON.stringify([x.intro, x.highlights]).includes(w), `${n}：有「${w}」`);
}
if (process.argv.includes('--fetch')) for (const x of guides) {
  const name = places.get(x.id).name.replace(/[（(].*/, ''), keys = [name, ...(name.length > 3 ? [name.slice(0, 3), name.slice(-3)] : [])], out = [];
  for (const u of new Set([...x.sources, ...x.facts.map(f => f.source)])) {
    try { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) }), t = await r.text(); out.push(r.ok ? (keys.some(k => t.includes(k)) ? '有提到' : '沒提到') + (t.includes('通霄') ? '' : '、沒有通霄') : r.status); } catch (e) { out.push('打不開'); }
  }
  if (!out.includes('有提到')) console.log('要看', x.id, places.get(x.id).name, out.join(' '), x.sources.join(' '));
}
for (const b of bad) console.log(b); console.log(`guides ${guides.length}、none ${none.length}`); console.log(bad.length ? `FAIL ${bad.length}` : `PASS ${g}`); process.exit(bad.length ? 1 : 0);
