import re, glob, json, html, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from whyfrac import conv_html
from bs4 import BeautifulSoup

e = html.escape
P = '/Users/Kimi/finance-test/_question-bank/fa-pipeline/parts/'
OUT = '/Users/Kimi/finance-test/app/public/'
SID = 'bank-fin'
PROTECT = set(range(1, 9))  # 第 1~8 章已套用計算題重寫、觀念題改寫、標重點、全形標點，不再重新產生（避免覆蓋）
CH = {  # 章次 → (id, 標題)
    1: ('ch01-tools', '1｜財務報表分析的工具與技術概要'),
    2: ('ch02-liquidity', '2｜流動資產、負債與短期流動性分析'),
    3: ('ch03-cashflow', '3｜現金流量分析及財務預測'),
    4: ('ch04-noncurrent', '4｜非流動資產、負債及權益'),
    5: ('ch05-capital-structure', '5｜資本結構及償債能力分析'),
    6: ('ch06-roi-efficiency', '6｜投資報酬率及資產運用效率的分析'),
    7: ('ch07-profit-analysis', '7｜損益分析'),
    8: ('ch08-eps', '8｜每股盈餘的計算與評估'),
    9: ('ch09-earnings-forecast', '9｜盈餘的評估及預測'),
    10: ('ch10-financial-mgmt', '10｜財務管理'),
    11: ('ch11-consolidated', '11｜關係企業三書表之編製'),
}
EXTRA = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fa_extra.json'), encoding='utf-8')) if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fa_extra.json')) else {}
# EXTRA: {"expl": {"c|p|stem前綴": "解析"}, "fix": {"id": {...}}}


def isrow(l):
    return l.strip().startswith('|') or l.count('|') >= 3


def cells(l):
    s = l.strip()
    if s.startswith('|'):
        s = s[1:]
    if s.endswith('|'):
        s = s[:-1]
    return [c.strip().replace('[圖]', '').strip() for c in s.split('|')]


def parse():
    out = []
    cur = None
    for f in sorted(sorted(glob.glob(P + 'b6-??-q.txt')) + sorted(glob.glob(P + 'b7-??-q.txt')) + sorted(glob.glob(P + 'b8-??-q.txt')) + sorted(glob.glob(P + 'b9-??-q.txt')) + sorted(glob.glob(P + 'b10-??-q.txt'))):
        for line in open(f, encoding='utf-8'):
            line = line.rstrip('\n')
            m = re.match(r'### p(\d+) c(\d+) n(\S+) a(\d)', line)
            if m:
                cur = {'p': int(m[1]), 'c': int(m[2]), 'n': m[3], 'a': int(m[4]), 'lines': [], 'f': f[-8:-6]}
                out.append(cur)
                continue
            if line.startswith('## '):
                cur = None
                continue
            if cur is not None:
                cur['lines'].append(line)
    return out


def build(q):
    L = list(q['lines'])
    while L and not L[-1].strip():
        L.pop()
    stem, opts, why, mode, k = [], {}, [], 's', None
    for l in L:
        if mode in ('s', 'o') and re.match(r'\(([1-4])\)', l):
            k = int(l[1]); opts[k] = l[3:].strip(); mode = 'o'; continue
        if l.startswith('W:'):
            mode = 'w'; why.append(l[2:].strip()); continue
        if mode == 's': stem.append(l)
        elif mode == 'o': opts[k] += ' ' + l.strip()
        else: why.append(l)
    q['stemText'] = ' '.join(s.strip() for s in stem if not isrow(s)).replace('[圖]', '').strip()
    q['stemTable'] = [cells(s) for s in stem if isrow(s)] or None
    q['whyText'] = [w.strip() for w in why if w.strip() and not isrow(w)]
    q['whyTable'] = [cells(w) for w in why if isrow(w)] or None
    q['opts'] = {i: v.replace('[圖]', '').strip() for i, v in opts.items()}
    return q


def table_html(rows):
    h = '<div class="qtbl"><table>'
    for i, r in enumerate(rows):
        t = 'th' if i == 0 else 'td'
        h += '<tr>' + ''.join('<%s>%s</%s>' % (t, e(c), t) for c in r) + '</tr>'
    return h + '</table></div>'


def why_html(q, key):
    parts = [x if '<' in x and ('<strong>' in x or '<span' in x) else e(x) for x in q['whyText']]
    w = '<br />'.join(parts)
    w, _ = conv_html(w)
    if q['whyTable']:
        w += table_html(q['whyTable'])
    note = EXTRA.get('notes', {}).get(key)
    if note:
        w += '<br />' + note
    return w


def semi_tables(txt):
    # 「(A)標題:欄|欄;列|列。(B)…」→ 一個標題＋一張表；「*…」「耐用年數…」這類說明另成一行
    out = ''
    for blk in re.split(r'。(?=\()', txt):
        m = re.match(r'^(\([A-Z]\)[^:]*):(.*)$', blk, re.S)
        if not m:
            out += '<p>%s</p>' % e(blk); continue
        out += '<p><strong>%s</strong></p>' % e(m.group(1))
        rows, notes = [], []
        for r in m.group(2).split(';'):
            r = r.strip().rstrip('。')
            if '|' in r: rows.append([c.strip() for c in r.split('|')])
            elif r: notes.append(r)
        if rows:
            out += '<div class="qtbl"><table>'
            for i, r in enumerate(rows):
                t = 'th' if i == 0 else 'td'
                out += '<tr>' + ''.join('<%s>%s</%s>' % (t, conv_html(e(c))[0], t) for c in r) + '</tr>'
            out += '</table></div>'
        for n in notes:
            out += '<p>%s</p>' % e(n)
    return out

Q = [build(q) for q in parse()]
FORCE_APPEND = {(4, '4-1', '4-1.6')}  # 兩批照片接在同一節中間（前半＋續），不是重複，要串起來
PREFER = {(1, 56): '04', (1, 57): '04', (1, 59): '05'}  # 相鄰兩批轉錄不同時，對照照片後採用的版本
FIXES = {  # 對照照片補上標 [?] 的字
    (1, 7): [('[?]業應以國幣', '商業應以國幣')],
    (1, 28): [('損益[?]影響', '損益的影響')],
    (1, 73): [('$[?]的優惠價格', '$（金額看不清）的優惠價格'), ('[?]驗證性', '可驗證性')],
    (2, 9): [('帳面價值[?]，', '帳面價值，')],
    (2, 45): [('財產[?]', '財產')],
    (3, 70): [('稅款[?]營業活動', '稅款屬營業活動')],
}
for q in Q:
    if q['n'].isdigit() and (q['c'], int(q['n'])) in FIXES:
        for old, new in FIXES[(q['c'], int(q['n']))]:
            q['stemText'] = q['stemText'].replace(old, new)
            q['opts'] = {i: v.replace(old, new) for i, v in q['opts'].items()}
            q['whyText'] = [w.replace(old, new) for w in q['whyText']]

by = {}
for q in Q:
    by.setdefault(q['c'], []).append(q)

os.makedirs(OUT + 'data/' + SID, exist_ok=True)
os.makedirs(OUT + 'content/' + SID, exist_ok=True)
catalog = json.load(open(OUT + 'data/catalog.json', encoding='utf-8'))
catalog['subjects'] = [s for s in catalog['subjects'] if s['id'] != SID]
subj = {'id': SID, 'title': '官方題庫｜財務分析', 'level': '高業', 'chapters': []}

total = 0
for c, (cid, ctitle) in sorted(CH.items()):
    oldKey = '%s/%s' % (SID, cid)
    qs = by.get(c, [])
    nums, seen = [], {}
    for q in qs:
        if q['n'].isdigit():
            k = int(q['n'])
            if k in seen:
                a, b = seen[k], q
                nz = lambda d: re.sub(r'\s+', '', ''.join({'，':',','？':'?','：':':','（':'(','）':')','＝':'=','；':';'}.get(ch, ch) for ch in str(d)))
                if nz((a['stemText'], a['a'], a['opts'])) != nz((b['stemText'], b['a'], b['opts'])):
                    print('DUP DIFF', c, k, a['f'], b['f'])
            pf = PREFER.get((c, k))
            if not (k in seen and pf and seen[k]['f'] == pf and q['f'] != pf):
                seen[k] = q
    items = []
    for k in sorted(seen):
        q = seen[k]
        assert len(q['opts']) == 4 and 1 <= q['a'] <= 4 and q['stemText'] and q['whyText'], (c, k)
        if any('[?]' in v for v in q['opts'].values()) or '[?]' in q['stemText'] or any('[?]' in w for w in q['whyText']):
            print('[?]', c, k)
        label = '書 p.%d 第 %d 題' % (q['p'], k)
        it = {'id': '%s:%s' % (oldKey, label), 'label': label, 'stem': e(q['stemText']),
              'opts': [e(q['opts'][i]) for i in range(1, 5)], 'ans': q['a'], 'why': why_html(q, '%d|%d' % (c, k)), 'calc': False}
        if q['stemTable']:
            it['stemTable'] = q['stemTable']
        txt = q['stemText']
        if re.search(r'\d', txt):
            it['calc'] = sum(1 for v in q['opts'].values() if re.search(r'\d', v)) >= 3
        items.append(it)
    # 範例（有四個選項，進題庫，標「試題範例」）
    ex_seen = set()
    for q in qs:
        if q['n'] == '範例':
            key = (q['p'], q['stemText'][:20])
            if key in ex_seen:
                continue
            ex_seen.add(key)
            ek = '%d|%d|%s' % (c, q['p'], q['stemText'][:12])
            expl = None
            for kk, vv in EXTRA.get('expl', {}).items():
                kc, kp_, kpre = kk.split('|', 2)
                if int(kc) == c and int(kp_) == q['p'] and q['stemText'].startswith(kpre):
                    expl = vv
            if not expl:
                print('MISSING 範例 解析:', ek)
                expl = ' '.join(q['whyText']) or '（待補）'
            if q['a'] == 0:
                q['opts'][5] = '以上的答案都不對'; q['a'] = 5
            label = '書 p.%d 試題範例' % q['p']
            qid = '%s:%s' % (oldKey, label)
            if any(i['id'] == qid for i in items):
                label += ' (%d)' % (len([1 for i in items if i['id'].startswith('%s:書 p.%d 試題範例' % (oldKey, q['p']))]) + 1)
                qid = '%s:%s' % (oldKey, label)
            expl_html, _ = conv_html(expl) if '<' not in expl else (expl, 0)
            items.append({'id': qid, 'label': label, 'stem': e(q['stemText']), 'opts': [e(q['opts'][i]) for i in range(1, len(q['opts']) + 1)],
                          'ans': q['a'], 'why': expl_html, 'calc': False})
    examples = []
    for q in qs:
        if q['n'] == '計算':
            w = semi_tables(q['whyText'][0]) if (q['whyText'] and ';' in q['whyText'][0] and '|' in q['whyText'][0]) else conv_html('<br />'.join(e(x) for x in q['whyText']))[0]
            ex = {'label': '書 p.%d 計算範例' % q['p'], 'stem': e(q['stemText']), 'ans': w}
            if q['stemTable']:
                ex['stemTable'] = q['stemTable']
            examples.append(ex)
    total += len(items)
    if c not in PROTECT:
        json.dump({'id': '%s/%s' % (SID, cid), 'oldKey': oldKey, 'items': items, 'examples': examples},
                  open(OUT + 'data/%s/%s.json' % (SID, cid), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    ns = sorted(seen)
    print('ch', c, 'numbered', len(ns), ns[:1], ns[-1:], 'gaps', [i for i in range(ns[0], ns[-1] + 1) if i not in seen] if ns else '', '範例', len(items) - len(ns), '計算', len(examples))

    # ---- 知識點合併 ----
    units = []  # [{key,title,blocks:[(bkey,label,html)], intro:str}]
    for f in sorted(glob.glob(P + 'b6-??-kp.html')) + sorted(glob.glob(P + 'b7-??-kp.html')) + sorted(glob.glob(P + 'b8-??-kp.html')) + sorted(glob.glob(P + 'b9-??-kp.html')) + sorted(glob.glob(P + 'b10-??-kp.html')):
        t = open(f, encoding='utf-8').read()
        parts = re.split(r'<!-- CHAPTER (\d+)[^>]*-->', t)
        # parts: [pre, ch, text, ch, text...]
        chunks = []
        if len(parts) == 1:
            continue
        for i in range(1, len(parts), 2):
            if int(parts[i]) == c:
                chunks.append(parts[i + 1])
        for chunk in chunks:
            soup = BeautifulSoup(chunk, 'html.parser')
            for sec in soup.find_all('section', class_='unit'):
                h2 = sec.find('h2')
                title = re.sub(r'\s+', ' ', h2.get_text()).strip()
                m = re.match(r'^(\d+-\d+)(\.\d+)?', title)
                key = m.group(1) if m else title
                body = sec.find('div', class_='explain')
                if body is None:
                    continue
                blocks = []
                cur_label, cur_key, cur = None, '_intro', []
                last_num = (key + m.group(2)) if (m and m.group(2)) else ''
                for node in body.children:
                    if getattr(node, 'name', None) == 'p' and 'sub-label' in (node.get('class') or []):
                        blocks.append((cur_key, cur_label, ''.join(cur)))
                        cur_label = re.sub(r'\s+', ' ', node.get_text()).strip()
                        mm = re.match(r'^(\d+-\d+\.\d+)', cur_label)
                        if mm:
                            last_num = mm.group(1)
                        cur_key = mm.group(1) if mm else (last_num + '/' + cur_label)
                        cur = []
                    else:
                        cur.append(str(node))
                blocks.append((cur_key, cur_label, ''.join(cur)))
                # 1-1.6 這類「節標題就是小節」→ 併進父節
                if m and m.group(2):
                    blocks = [(key + m.group(2), title, blocks[0][2])] + blocks[1:] if blocks[0][2].strip() else blocks
                    if blocks[0][1] is None:
                        blocks[0] = (key + m.group(2), title, blocks[0][2])
                units.append({'key': key, 'title': title if not (m and m.group(2)) else None, 'blocks': blocks})
    merged = {}
    order = []
    for u in units:
        k = u['key']
        if k not in merged:
            merged[k] = {'title': u['title'], 'blocks': {}, 'order': []}
            order.append(k)
        M = merged[k]
        if u['title'] and (not M['title'] or len(u['title']) < len(M['title']) and not '後段' in u['title'] and not '（' in u['title']):
            M['title'] = u['title']
        for bk, label, body in u['blocks']:
            if not body.strip() and not label:
                continue
            if bk not in M['blocks']:
                M['blocks'][bk] = (label, body)
                M['order'].append(bk)
            else:
                old = M['blocks'][bk]
                if (c, k, bk) in FORCE_APPEND:
                    print('APPEND ', c, k, bk, '|', (old[0] or '')[:30], len(old[1]), '+', len(body))
                    M['blocks'][bk] = (old[0] or label, old[1] + body)
                elif len(body) > len(old[1]):
                    print('REPLACE', c, k, bk, '|', (old[0] or '')[:30], len(old[1]), '->', (label or '')[:30], len(body))
                    M['blocks'][bk] = (label or old[0], body)
                else:
                    print('KEEP   ', c, k, bk, '|', (old[0] or '')[:30], len(old[1]), 'over', (label or '')[:30], len(body))
    # 同一節裡，標籤是另一個標籤的開頭（例如「定義」與「定義與衡量」），保留較完整的那個
    for k in order:
        M = merged[k]
        labs = {bk: (M['blocks'][bk][0] or '') for bk in M['order']}
        drop = [a for a in M['order'] if labs[a] and any(b != a and labs[b].startswith(labs[a]) and len(labs[b]) > len(labs[a]) and not re.match(r'^\d', labs[a]) for b in M['order'])]
        M['order'] = [bk for bk in M['order'] if bk not in drop]
    # 輸出
    out = []
    for i, k in enumerate(order):
        M = merged[k]
        title = M['title'] or k
        title = re.sub(r'（後段）.*$', '', title).strip()
        h = '<section class="unit" id="u%d"><div class="unit-head"><h2>%s</h2></div><div class="explain">' % (i, e(title))
        for bk in M['order']:
            label, body = M['blocks'][bk]
            if label:
                h += '<p class="sub-label">%s</p>' % e(label)
            h += body
        h += '</div></section>'
        out.append(h)
    if c not in PROTECT:
        open(OUT + 'content/%s/%s.html' % (SID, cid), 'w', encoding='utf-8').write('\n'.join(out))
    subj['chapters'].append({'id': cid, 'oldKey': oldKey, 'title': ctitle, 'hasContent': bool(out), 'qCount': len(items), 'exCount': len(examples)})

catalog['subjects'].append(subj)
# 放在官方題庫｜投資學後面
subs = catalog['subjects']
subs.sort(key=lambda s: ['chuye', 'inv', 'bank-inv', 'bank-fin', 'fin', 'reg'].index(s['id']) if s['id'] in ['chuye', 'inv', 'bank-inv', 'bank-fin', 'fin', 'reg'] else 99)
json.dump(catalog, open(OUT + 'data/catalog.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('total questions', total)
