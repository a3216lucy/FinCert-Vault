"""表格儲存格排版：長儲存格（>38 字、有 3 個以上頓號）在「、」後換行，一項一行。只加 <br/>，不改文字。括號內的頓號不換行。可重複執行。"""
import re, sys, glob, os
from bs4 import BeautifulSoup, NavigableString
def split_top(text):
    out=[]; depth=0; buf=''
    for ch in text:
        buf+=ch
        if ch in '（(': depth+=1
        elif ch in '）)': depth=max(0,depth-1)
        elif ch=='、' and depth==0:
            out.append(buf); buf=''
    if buf: out.append(buf)
    return out
def process(html):
    soup=BeautifulSoup('<body>%s</body>'%html,'html.parser'); n=0
    for td in soup.find_all(['td','th']):
        if 'fml' in (td.get('class') or []): continue
        if len(td.get_text())<=38: continue
        for s in list(td.find_all(string=True)):
            if not isinstance(s,NavigableString) or s.find_parent(['svg','script','style']): continue
            if s.find_parent('span',class_='frac'): continue
            t=str(s); parts=split_top(t)
            if len(parts)<3 and t.count('、')<2: continue
            if len(parts)<2: continue
            new=[]
            for i,p in enumerate(parts):
                new.append(NavigableString(p.lstrip() if i else p))
                if i<len(parts)-1: new.append(soup.new_tag('br'))
            for x in reversed(new): s.insert_after(x)
            s.extract(); n+=1
    return ''.join(str(c) for c in soup.body.contents), n
if __name__=='__main__':
    files=[]
    for a in sys.argv[1:]: files+=glob.glob(a+'/**/*.html',recursive=True) if os.path.isdir(a) else [a]
    tot=0
    for f in files:
        t=open(f,encoding='utf-8').read(); o,n=process(t)
        if n and re.sub(r'<br\s*/?>','',o)!=re.sub(r'<br\s*/?>','',t): pass
        if n: open(f,'w',encoding='utf-8').write(o); tot+=n
    print('換行處理',tot,'處')
