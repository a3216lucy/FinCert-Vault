"""講義裡括號內的英文全名（例如「（Statement of Financial Position）」）用 <span class="en"> 包起來，
「考試重點」模式預設隱藏、「完整內容」才顯示。官方題幹或選項裡出現過的英文名稱不隱藏；夾著縮寫（如 ", EPS"）或含中文的括號不動。可重複執行。
用法：python3 hide_english.py <content 資料夾>…"""
import re, sys, glob, os, json
from bs4 import BeautifulSoup, NavigableString
D = '/Users/Kimi/finance-test/app/public/data/'
qtext = ''
for f in glob.glob(D + '*/*.json'):
    if f.endswith('catalog.json'): continue
    for q in json.load(open(f, encoding='utf-8'))['items']:
        qtext += ' ' + re.sub(r'<[^>]+>', ' ', q['stem'] + ' ' + ' '.join(q['opts']))
qtext = qtext.lower()
PAT = re.compile(r'([（(])\s*([A-Za-z][A-Za-z ,.\-\'&/]{7,}?)\s*([）)])')
def keep(name):
    n = name.strip()
    if re.search(r',\s*[A-Z]{2,6}\s*$', n) or re.fullmatch(r'[A-Z ]{2,}', n): return True   # 夾著縮寫
    return n.lower() in qtext
def process(html):
    soup = BeautifulSoup('<body>%s</body>' % html, 'html.parser'); n = 0
    for s in list(soup.find_all(string=True)):
        if not isinstance(s, NavigableString) or s.find_parent(['svg', 'script', 'style']): continue
        if s.find_parent('span', class_='en'): continue
        t = str(s)
        if not PAT.search(t): continue
        parts = []; pos = 0; changed = False
        for m in PAT.finditer(t):
            if keep(m.group(2)): continue
            parts.append(NavigableString(t[pos:m.start()]))
            sp = soup.new_tag('span'); sp['class'] = ['en']; sp.string = m.group(0); parts.append(sp)
            pos = m.end(); changed = True; n += 1
        if changed:
            parts.append(NavigableString(t[pos:]))
            for x in reversed(parts): s.insert_after(x)
            s.extract()
    return ''.join(str(c) for c in soup.body.contents), n
if __name__ == '__main__':
    files = []
    for a in sys.argv[1:]: files += glob.glob(a + '/**/*.html', recursive=True) if os.path.isdir(a) else [a]
    tot = 0
    for f in files:
        t = open(f, encoding='utf-8').read(); o, n = process(t)
        if n: open(f, 'w', encoding='utf-8').write(o); tot += n
    print('英文全名收起', tot, '處')
