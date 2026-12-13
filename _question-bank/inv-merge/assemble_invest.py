"""把 9 章「官方分節、使用者寫法」的合併結果組成最終章節，並併成單一「投資學」科目。
輸入：merge/out/oN-XX.html（子代理產出，依檔名序號串接）
輸出：app/public/content/invest/<章>.html、app/public/data/invest/<章>.json、catalog（invest 取代 inv 與 bank-inv）"""
import re, os, glob, json, shutil, sys
from bs4 import BeautifulSoup
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from format_semicolons import process as fmt

OUTDIR = '/private/tmp/claude-501/s/059313233075/scratchpad/merge/out/'
APP = '/Users/Kimi/finance-test/app/public/'
cat = json.load(open(APP + 'data/catalog.json', encoding='utf-8'))
bank = [s for s in cat['subjects'] if s['id'] in ('bank-inv', 'invest')][0]
os.makedirs(APP + 'content/invest', exist_ok=True); os.makedirs(APP + 'data/invest', exist_ok=True)

def finish(html):
    soup = BeautifulSoup('<body>%s</body>' % html, 'html.parser')
    # ※ 說明 → 待確認區塊
    for st in soup.find_all('strong'):
        if st.get_text().strip() == '※':
            host = st.find_parent(['li', 'p', 'div'])
            if host is None: continue
            host['class'] = (host.get('class') or []) + ['doubt']
            st.extract()
    # 官方補寫的內容標成 off-add（精簡模式會收起來）；沒有你自己的內容的單元標 all-official（永遠顯示）
    def under_doubt(t): return any('doubt' in (p.get('class') or []) for p in [t] + list(t.parents))
    for tag in soup.find_all('span', class_='src-tag'):
        if under_doubt(tag): continue
        host = tag.find_parent(['li', 'p', 'td', 'div'])
        while host is not None and host.name == 'div' and not any(c in (host.get('class') or []) for c in ('callout-line', 'tbl-wrap')):
            host = host.find_parent(['li', 'p', 'td', 'div'])
        if host is None: continue
        if host.name == 'td': host = host.find_parent('div', class_='tbl-wrap') or host
        if host.name == 'p' and not host.get_text().replace(tag.get_text(), '').strip():
            prev = host.find_previous_sibling()
            if prev is not None and prev.name in ('div', 'ul', 'table'): prev['class'] = (prev.get('class') or []) + ['off-add']
        host['class'] = [c for c in (host.get('class') or []) if c != 'off-add'] + ['off-add']
    for i, s in enumerate(soup.find_all('section', class_='unit')):
        s['id'] = 'u%d' % i
        mine = [t for t in s.find_all(['li', 'p', 'tr', 'div']) if t.name in ('li', 'tr') or 'callout-line' in (t.get('class') or []) or ('sub-label' not in (t.get('class') or []) and t.name == 'p')]
        mine = [t for t in mine if 'off-add' not in (t.get('class') or []) and not any('off-add' in (p.get('class') or []) for p in t.parents)]
        if not mine: s['class'] = s.get('class', []) + ['all-official']
        else:  # 官方小標題底下的內容全被收起時，標題也收起
            for sl in s.find_all('p', class_='sub-label'):
                if 'off-add' in (sl.get('class') or []): continue
                sibs = []
                for x in sl.next_siblings:
                    if getattr(x, 'name', None) is None: continue
                    if x.name == 'p' and 'sub-label' in (x.get('class') or []): break
                    sibs.append(x)
                if sibs and all('off-add' in (x.get('class') or []) for x in sibs):
                    sl['class'] = sl.get('class', []) + ['off-add']
    out = ''.join(str(c) for c in soup.body.contents)
    out, n = fmt(out)
    return out

chapters = []
for k, ch in enumerate(bank['chapters'], 1):
    files = sorted(glob.glob(OUTDIR + 'o%d-[0-9][0-9].html' % k))
    if not files: print('第', k, '章還沒有合併結果'); continue
    html = ''.join(open(f, encoding='utf-8').read() for f in files)
    open(APP + 'content/invest/%s.html' % ch['id'], 'w', encoding='utf-8').write(finish(html))
    # 題庫沿用官方題目（題號與 oldKey 不變，錯題記錄才不會斷）
    src = APP + 'data/bank-inv/%s.json' % ch['id']
    if os.path.exists(src):
        d = json.load(open(src, encoding='utf-8'))
        d['id'] = 'invest/' + ch['id']
        json.dump(d, open(APP + 'data/invest/%s.json' % ch['id'], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    chapters.append(dict(ch, hasContent=True))
    print('第', k, '章', len(files), '檔', len(html))
if len(chapters) == len(bank['chapters']):
    cat['subjects'] = [s for s in cat['subjects'] if s['id'] not in ('inv', 'bank-inv', 'invest')]
    cat['subjects'].insert(1, {'id': 'invest', 'title': '投資學', 'level': '高業', 'chapters': chapters})
    json.dump(cat, open(APP + 'data/catalog.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('已併成單一「投資學」科目')
