"""把「你自己整理的投資學題目」中，官方題庫（bank-inv）找不到的題目，獨立成「補充題｜投資學」(inv-extra)。
比對方法：題幹＋選項的字元 n-gram 相似度；題幹相似度低但選項幾乎相同者，也視為官方已有。"""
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
mine = load('inv'); off = [q for _, _, q in load('bank-inv')]
for q in off:
    q['_n'] = norm(q['stem']); q['_g'] = grams(q['_n'], 3); q['_o3'] = grams(norm(''.join(q['opts'])), 3); q['_o2'] = grams(norm(''.join(q['opts'])), 2)
idx = collections.defaultdict(set)
for i, q in enumerate(off):
    for g in q['_g']: idx[g].add(i)
VARIANT_KEYS = [  # 你自己改過數字或選項的變化題（官方沒有同一題）
    '轉換價格為 200 元', '小魚以 95,000 元買進', '標的債券之存續期間為 3.2 年', '折現因子（Discount Factor）為 0.97',
    '票面利率為 4%，面額 2,000 元', '已發放現金股利 10,000 元', '股利殖利率 3%', 'W 公司資產負債表中', '收盤價為 90 元，若盈餘轉增資配股率',
    '每股發放股利 2 元，在股利零成長', '友好公司預期明年', '因子 1 之貝它係數為 0.7', '下列何者最「不可能」是兩檔股票報酬率之間的相關係數',
    '預期報酬率為 6.5%、標準差為 23%', '有關選擇權之敘述，何者「正確」', '小真支付 5 元之權利金', '釋出強力貨幣 125 億元',
    '新臺幣對美元貶值，以美元表示之本國 GDP', '下列何者「不」屬於領先指標', '6 日移動平均線為 60 元', '下列敘述何者為非？',
]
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
    is_variant = any(k in strip(q['stem']) for k in VARIANT_KEYS)
    if best >= 0.4 and not is_variant: continue
    ob = max((len(o2 & w['_o2']) / max(1, len(o2 | w['_o2'])) for w in off), default=0)
    if ob >= 0.75 and len(o2) >= 6 and not is_variant: continue
    unmatched.append((fn, d, q))
print('補充題', len(unmatched))
ids = [q['id'] for _, _, q in unmatched]
json.dump(ids, open(os.path.dirname(os.path.abspath(__file__)) + '/extra_ids.json', 'w'), ensure_ascii=False, indent=0)
# 依原章節分檔（保留原章節鍵，錯題記錄與各章統計才不會對不上）
cat = json.load(open(ROOT + 'data/catalog.json', encoding='utf-8'))
inv = [s for s in cat['subjects'] if s['id'] == 'inv'][0]
titles = {c['id']: c for c in inv['chapters']}
os.makedirs(ROOT + 'data/inv-extra', exist_ok=True)
by = collections.defaultdict(list)
for fn, d, q in unmatched:
    q = {k: v for k, v in q.items() if not k.startswith('_') and k != 'sec'}
    by[(fn, d['oldKey'])].append(q)
chapters = []
for (fn, oldKey), qs in sorted(by.items()):
    cid = fn[:-5]
    json.dump({'id': 'inv-extra/' + cid, 'oldKey': oldKey, 'items': qs, 'examples': []}, open(ROOT + 'data/inv-extra/' + fn, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    chapters.append({'id': cid, 'oldKey': oldKey, 'title': titles[cid]['title'], 'hasContent': False, 'qCount': len(qs), 'exCount': 0})
cat['subjects'] = [s for s in cat['subjects'] if s['id'] != 'inv-extra']
cat['subjects'].append({'id': 'inv-extra', 'title': '補充題｜投資學', 'level': '高業', 'chapters': chapters})
json.dump(cat, open(ROOT + 'data/catalog.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print([(c['title'], c['qCount']) for c in chapters])
