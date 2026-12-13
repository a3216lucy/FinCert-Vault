"""講義內容排版：長句裡的全形分號「；」後面換行（一個重點一行）。只改排版，不改文字。
- 只處理 li / td / p 裡的文字；公式、SVG、題目表格不動。
- 該段文字少於 24 字、或「；」是最後一個字元，不換行。可重複執行（已換行的不會再處理）。
用法：python3 format_semicolons.py <content 資料夾或檔案> ..."""
import re, sys, glob, os
from bs4 import BeautifulSoup, NavigableString

SKIP = {'svg', 'script', 'style', 'code'}
def in_skip(node):
    for p in node.parents:
        if p.name in SKIP: return True
        cls = p.get('class') or []
        if 'formula' in cls or 'qtbl' in cls or 'diagram-card' in cls: return True
    return False

def process(html):
    soup = BeautifulSoup('<body>%s</body>' % html, 'html.parser')
    n = 0
    for s in list(soup.find_all(string=True)):
        if not isinstance(s, NavigableString) or in_skip(s) or '；' not in s: continue
        if s.parent.name not in ('li', 'td', 'th', 'p', 'strong', 'span', 'b', 'div', 'em'): continue
        text = str(s)
        if len(text.strip()) < 24: continue
        parts = re.split(r'(?<=；)(?!\s*$)', text)
        if len(parts) < 2: continue
        new = []
        for i, part in enumerate(parts):
            new.append(NavigableString(part.lstrip() if i else part))
            if i < len(parts) - 1:
                new.append(soup.new_tag('br'))
        for x in reversed(new): s.insert_after(x)
        s.extract(); n += 1
    out = ''.join(str(c) for c in soup.body.contents)
    return out, n

if __name__ == '__main__':
    files = []
    for a in sys.argv[1:]:
        files += glob.glob(a + '/**/*.html', recursive=True) if os.path.isdir(a) else [a]
    tot = 0
    for f in files:
        t = open(f, encoding='utf-8').read()
        o, n = process(t)
        if n: open(f, 'w', encoding='utf-8').write(o); tot += n
    print('換行處理', tot, '處')
