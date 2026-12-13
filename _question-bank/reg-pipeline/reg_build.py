"""官方「證券交易相關法規與實務」轉錄 → 網站資料（題目 JSON、章節講義 HTML、catalog）。可重跑（解析重寫結果存在 why_rewrite/ 會自動套用）。"""
import re, glob, json, html, os
from bs4 import BeautifulSoup
e = html.escape
HERE = os.path.dirname(os.path.abspath(__file__))
P = HERE + '/parts/'
OUT = '/Users/Kimi/finance-test/app/public/'
SID = 'bank-reg'
CH = [  # (part, 章次, id, 標題)
    ('A', 1, 'a01-general', '法規篇 1｜總則'), ('A', 2, 'a02-issuance-mgmt', '法規篇 2｜發行市場管理'),
    ('A', 3, 'a03-insider', '法規篇 3｜公開發行公司發行人與內部人之義務'), ('A', 4, 'a04-securities-firms', '法規篇 4｜證券商之管理'),
    ('A', 5, 'a05-trading-mgmt', '法規篇 5｜交易市場管理'), ('A', 6, 'a06-fund-mgmt', '法規篇 6｜基金管理'), ('A', 7, 'a07-arbitration', '法規篇 7｜仲裁'),
    ('B', 1, 'b01-market-overview', '實務篇 1｜證券市場概要'), ('B', 2, 'b02-registration', '實務篇 2｜募集發行有價證券之登錄制度'),
    ('B', 3, 'b03-disclosure', '實務篇 3｜證券市場公開資訊'), ('B', 4, 'b04-underwriting', '實務篇 4｜承銷制度'),
    ('B', 5, 'b05-overseas', '實務篇 5｜發行海外有價證券'), ('B', 6, 'b06-products', '實務篇 6｜證券市場之商品'),
    ('B', 7, 'b07-ownership', '實務篇 7｜股權管理與收購'), ('B', 8, 'b08-share-affairs', '實務篇 8｜股務處理'),
    ('B', 9, 'b09-exchange', '實務篇 9｜集中市場'), ('B', 10, 'b10-otc', '實務篇 10｜店頭市場'),
    ('B', 11, 'b11-margin', '實務篇 11｜信用交易'), ('B', 12, 'b12-funds', '實務篇 12｜基金'), ('B', 13, 'b13-tax-fees', '實務篇 13｜稅賦與必要費用'),
]
CHMAP = {(p, n): (cid, t) for p, n, cid, t in CH}
KPTITLE = {'總則': ('A', 1), '發行市場管理': ('A', 2), '公開發行公司發行人與內部人之義務': ('A', 3), '證券商之管理': ('A', 4), '交易市場管理': ('A', 5),
           '基金管理': ('A', 6), '仲裁': ('A', 7), '證券市場概要': ('B', 1), '募集發行有價證券之登錄制度': ('B', 2), '證券市場公開資訊': ('B', 3),
           '承銷制度': ('B', 4), '發行海外有價證券': ('B', 5), '證券市場之商品': ('B', 6), '股權管理與收購': ('B', 7), '股務處理': ('B', 8),
           '集中市場': ('B', 9), '店頭市場': ('B', 10), '信用交易': ('B', 11), '基金': ('B', 12), '稅賦與必要費用': ('B', 13)}
FILES = sorted(glob.glob(P + 'rg-*-q.txt')) + sorted(glob.glob(P + 'rh-*-q.txt')) + sorted(glob.glob(P + 'ri-*-q.txt')) + sorted(glob.glob(P + 'rj-*-q.txt'))


NUM = re.compile(r'\d|百分之|[一二三四五六七八九十百千萬億兩]+(?:日|個月|年|倍|元|人|席|次|股|成|分之|天|營業日|%)')


def CLEAN(t):
    t = re.sub(r'[（(]承上頁[^）)<]*[）)]\s*[…\.]*', '', t)
    t = re.sub(r'[（(]?[^<>（()）]{0,20}節標題照片中看不到[）)]?', '', t)
    t = re.sub(r'[（(]接續前節[,，]?\s*[）)]', '', t)
    return t


def parse_q():
    out = []
    for f in FILES:
        cur = None
        for line in open(f, encoding='utf-8').read().split('\n'):
            m = re.match(r'### p(\S+) c(\d+) n(\S+) a(\d)', line)
            if m:
                p = int(re.sub(r'\D', '', m[1]) or 0)
                cur = {'p': p, 'c': int(m[2]), 'n': m[3], 'a': int(m[4]), 'lines': [], 'part': 'A' if p < 370 else 'B', 'f': os.path.basename(f)[:5]}
                out.append(cur); continue
            if line.startswith('## '): cur = None; continue
            if cur is not None: cur['lines'].append(line)
    return out


def build_q(q):
    L = list(q['lines'])
    while L and not L[-1].strip(): L.pop()
    stem, opts, why, mode, k = [], {}, [], 's', None
    for l in L:
        if mode in ('s', 'o') and re.match(r'\(([1-4])\)', l): k = int(l[1]); opts[k] = l[3:].strip(); mode = 'o'; continue
        if l.startswith('W:'): mode = 'w'; why.append(l[2:].strip()); continue
        if mode == 's': stem.append(l)
        elif mode == 'o': opts[k] += ' ' + l.strip()
        else: why.append(l)
    q['stem'] = ' '.join(s.strip() for s in stem).replace('[圖]', '').strip()
    q['why'] = ' '.join(w.strip() for w in why if w.strip())
    q['opts'] = {i: v.replace('[圖]', '').strip() for i, v in opts.items()}
    return q


def main():
    Q = [build_q(q) for q in parse_q()]
    by = {}
    seen = set()
    for q in Q:
        key = (q['part'], q['c'], q['n'] if not q['n'].isdigit() else int(q['n']))
        if q['n'] == '計算': key = key + (q['stem'][:20],)
        if key in seen: continue
        seen.add(key); by.setdefault((q['part'], q['c']), []).append(q)
    os.makedirs(OUT + 'data/' + SID, exist_ok=True); os.makedirs(OUT + 'content/' + SID, exist_ok=True)
    rew = {}
    for f in glob.glob(HERE + '/why_rewrite/*.json'):
        rew.update(json.load(open(f, encoding='utf-8')))
    chapters = []; total = 0
    for part, n, cid, title in CH:
        qs = by.get((part, n), [])
        nums = {int(q['n']): q for q in qs if q['n'].isdigit()}
        # 解析參照（同上題、同第N題）
        def resolve(q, depth=0):
            w = q['why']
            m = re.match(r'^同(上題|第\s*(\d+)\s*題)解析[。，]?(.*)$', w)
            if m and depth < 5:
                k = int(q['n']) - 1 if m[1] == '上題' else int(m[2])
                if k in nums:
                    return resolve(nums[k], depth + 1) + ((' ' + m[3].strip()) if m[3].strip() else '')
            return w
        items = []
        for k in sorted(nums):
            q = nums[k]
            assert len(q['opts']) == 4 and 1 <= q['a'] <= 4 and q['stem'], (part, n, k)
            label = '書 p.%d 第 %d 題' % (q['p'], k)
            qid = '%s/%s:%s' % (SID, cid, label)
            why_o = resolve(q)
            r = rew.get(qid)
            it = {'id': qid, 'label': label, 'stem': e(q['stem']), 'opts': [e(q['opts'][i]) for i in range(1, 5)], 'ans': q['a'],
                  'why': (r['why'] if r else e(why_o)), 'calc': sum(1 for o in q['opts'].values() if NUM.search(o)) >= 2}
            if r and r.get('doubt'): it['doubt'] = r['doubt']
            if '[?]' in it['stem'] + ''.join(it['opts']):
                it['doubt'] = (it.get('doubt', '') + ' 題目選項在轉錄時有字看不清楚（標為 [?]），請對照書本確認。').strip()
            items.append(it)
        examples = []
        for q in qs:
            if q['n'] == '計算':
                examples.append({'label': '書 p.%d 計算範例' % q['p'], 'stem': e(q['stem']), 'ans': '<br />'.join(e(x) for x in q['why'].split('；') if x)})
        total += len(items)
        # ---- 講義 ----
        chapters.append({'id': cid, 'oldKey': '%s/%s' % (SID, cid), 'title': title, 'hasContent': False, 'qCount': len(items), 'exCount': len(examples), '_items': items, '_ex': examples})
    # kp：依標記順序切章，連續章節合併
    state = None; chunks = {}
    for f in sorted(glob.glob(P + 'rg-*-kp.html')) + sorted(glob.glob(P + 'rh-*-kp.html')) + sorted(glob.glob(P + 'ri-*-kp.html')) + sorted(glob.glob(P + 'rj-*-kp.html')):
        t = open(f, encoding='utf-8').read()
        parts = re.split(r'<!-- CHAPTER (\d+)\s*([^>]*?)\s*-->', t)
        if len(parts) == 1:
            if state and t.strip(): chunks.setdefault(state, []).append(t)
            continue
        if parts[0].strip() and state: chunks.setdefault(state, []).append(parts[0])
        for i in range(1, len(parts), 3):
            num, name, body = int(parts[i]), parts[i + 1].strip(), parts[i + 2]
            st = KPTITLE.get(name)
            if st is None:
                st = next((v for k, v in KPTITLE.items() if k in name or name in k), None)
            if st is None: print('?? 章名', name, f); continue
            state = st
            if body.strip(): chunks.setdefault(state, []).append(body)
    for ch in chapters:
        part = 'A' if ch['id'].startswith('a') else 'B'; num = int(ch['id'][1:3])
        units = []   # [key, title, [bodies]]
        for body in chunks.get((part, num), []):
            soup = BeautifulSoup(body, 'html.parser')
            for sec in soup.find_all('section', class_='unit'):
                h2 = sec.find('h2'); title = re.sub(r'\s+', ' ', h2.get_text()).strip()
                ex = sec.find('div', class_='explain')
                if ex:
                    inner = ''.join(str(x) for x in ex.children)
                else:
                    inner = ''.join(str(x) for x in sec.children if getattr(x, 'name', None) not in ('h2',) and not (getattr(x, 'name', None) == 'div' and 'unit-head' in (x.get('class') or [])))
                m = re.match(r'^(\d+-\d+)\b', title)
                if m:
                    key = m[1]
                    if units and units[-1][0] == key:
                        units[-1][2].append(inner)
                    else:
                        units.append([key, re.sub(r'（續[^）]*）', '', title).strip(), [inner]])
                else:
                    if units: units[-1][2].append('<p class="sub-label">%s</p>%s' % (e(title), inner))
                    else: units.append(['_', title, [inner]])
        out = []
        for u in units:
            u[2] = [CLEAN(b) for b in u[2]]
        for i, (k, t, bs) in enumerate(units):
            out.append('<section class="unit" id="u%d"><div class="unit-head"><h2>%s</h2></div><div class="explain">%s</div></section>' % (i, e(t), ''.join(bs)))
        if out:
            os.makedirs(OUT + 'content-full/' + SID, exist_ok=True); open(OUT + 'content-full/%s/%s.html' % (SID, ch['id']), 'w', encoding='utf-8').write('\n'.join(out)); ch['hasContent'] = True
        json.dump({'id': '%s/%s' % (SID, ch['id']), 'oldKey': ch['oldKey'], 'items': ch.pop('_items'), 'examples': ch.pop('_ex')},
                  open(OUT + 'data/%s/%s.json' % (SID, ch['id']), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print(ch['title'], '題', ch['qCount'], '範例', ch['exCount'], '講義', len(units), '節')
    cat = json.load(open(OUT + 'data/catalog.json', encoding='utf-8'))
    cat['subjects'] = [s for s in cat['subjects'] if s['id'] != SID]
    cat['subjects'].append({'id': SID, 'title': '證券法規與實務', 'level': '高業', 'chapters': chapters})
    json.dump(cat, open(OUT + 'data/catalog.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('總題數', total)


if __name__ == '__main__':
    main()
