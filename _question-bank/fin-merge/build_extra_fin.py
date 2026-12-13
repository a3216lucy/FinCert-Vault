"""你自己整理的財務分析題（fin/*.json）中，官方題庫（bank-fin）找不到的，獨立成「補充題｜財務分析」(fin-extra)；
並把財務分析科目整併成單一「財務分析」（官方章節＋常用公式頁）。比對方式同投資學。"""
import json, re, glob, collections, os
ROOT = '/Users/Kimi/finance-test/app/public/'
def strip(h): return re.sub(r'<[^>]+>', '', h)
def norm(s): return re.sub(r'[\s,，。.：:；;？?！!、（）()「」『』\[\]【】\-－—＝=×÷%％$＄…·/／]', '', strip(s))
def grams(s, n): return {s[i:i+n] for i in range(max(1, len(s) - n + 1))}
def load(sid):
    out = []
    for f in sorted(glob.glob(ROOT + 'data/%s/*.json' % sid)):
        d = json.load(open(f, encoding='utf-8'))
        for q in d['items']: out.append((os.path.basename(f), d, q))
    return out
mine = load('fin'); off = [q for _, _, q in load('bank-fin')]
for q in off:
    q['_n'] = norm(q['stem']); q['_g'] = grams(q['_n'], 3); q['_o3'] = grams(norm(''.join(q['opts'])), 3); q['_o2'] = grams(norm(''.join(q['opts'])), 2)
idx = collections.defaultdict(set)
for i, q in enumerate(off):
    for g in q['_g']: idx[g].add(i)
unmatched = []
for fn, d, q in mine:
    n = norm(q['stem']); g = grams(n, 3); o3 = grams(norm(''.join(q['opts'])), 3); o2 = grams(norm(''.join(q['opts'])), 2)
    cnt = collections.Counter()
    for x in g:
        for i in idx.get(x, ()): cnt[i] += 1
    best = 0
    for i, c in cnt.most_common(8):
        j = c / max(1, len(g | off[i]['_g'])); oj = len(o3 & off[i]['_o3']) / max(1, len(o3 | off[i]['_o3']))
        best = max(best, 0.65 * j + 0.35 * oj)
    if best >= 0.4: continue
    ob = max((len(o2 & w['_o2']) / max(1, len(o2 | w['_o2'])) for w in off), default=0)
    if ob >= 0.75 and len(o2) >= 6: continue
    unmatched.append((fn, d, q))
print('你的題中官方沒有：', len(unmatched), '／', len(mine))
cat = json.load(open(ROOT + 'data/catalog.json', encoding='utf-8'))
fin = [s for s in cat['subjects'] if s['id'] == 'fin'][0]
titles = {c['id']: c for c in fin['chapters']}
os.makedirs(ROOT + 'data/fin-extra', exist_ok=True)
by = collections.defaultdict(list)
for fn, d, q in unmatched:
    by[(fn, d['oldKey'])].append({k: v for k, v in q.items() if not k.startswith('_') and k != 'sec'})
chapters = []
for (fn, oldKey), qs in sorted(by.items()):
    cid = fn[:-5]
    json.dump({'id': 'fin-extra/' + cid, 'oldKey': oldKey, 'items': qs, 'examples': []}, open(ROOT + 'data/fin-extra/' + fn, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    chapters.append({'id': cid, 'oldKey': oldKey, 'title': titles[cid]['title'], 'hasContent': False, 'qCount': len(qs), 'exCount': 0})
bf = [s for s in cat['subjects'] if s['id'] == 'bank-fin'][0]
bf['title'] = '財務分析'
have = {c['id'] for c in bf['chapters']}
for cid, title in [('ch13-formulas', '13｜常用公式整理')]:
    if cid not in have: bf['chapters'].append({'id': cid, 'oldKey': 'bank-fin/' + cid, 'title': title, 'hasContent': True, 'qCount': 0, 'exCount': 0})
for c in bf['chapters']:
    if c['id'].startswith('ch') and c['id'] != 'ch13-formulas': c['hasContent'] = True
cat['subjects'] = [s for s in cat['subjects'] if s['id'] not in ('fin', 'fin-extra')]
cat['subjects'].append({'id': 'fin-extra', 'title': '補充題｜財務分析', 'level': '高業', 'chapters': chapters})
json.dump(cat, open(ROOT + 'data/catalog.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print([(c['title'], c['qCount']) for c in chapters])
