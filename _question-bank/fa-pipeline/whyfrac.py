import re,glob,sys
OPEN={')':'(',']':'[','）':'（','］':'［','〕':'〔'};CLOSE={v:k for k,v in OPEN.items()}
CJK=r'一-鿿'
GR='α-ωΑ-Ω'
NUM=r'\$?\d[\d,]*(?:\.\d+)?%?(?: ?[萬億元股])?'
ALLOWED='=＝(（:：「+-×*−→⇒'
def cjk_ok(s,st):
    return st==0 or s[st-1] in ALLOWED
def left_operand(s,i):
    j=i
    while j>0 and s[j-1]==' ': j-=1
    if j==0: return None
    c=s[j-1];end=j
    if c in OPEN:
        d=0;k=j-1
        while k>=0:
            if s[k]==c: d+=1
            elif s[k]==OPEN[c]:
                d-=1
                if d==0: break
            k-=1
        if k<0: return None
        st=k
        m=re.search(r'[A-Za-z_'+GR+r']+$',s[:st])
        if m: st=m.start()
        else:
            m=re.search(r'['+CJK+r']+$',s[:st])
            if m and cjk_ok(s,m.start()) and st-m.start()<=12: st=m.start()
        return st,end,True
    m=re.search(r'(?:'+NUM+r'|(?:[A-Z][a-z]+ )*[A-Za-z_'+GR+r'][A-Za-z0-9_'+GR+r'^]*|['+CJK+r']+)$',s[:end])
    if not m: return None
    st=m.start()
    if re.match(r'['+CJK+']',s[st:st+1]):
        if end-st>12 or not cjk_ok(s,st): return None
    if s[st:st+1]=='$' and st>0 and s[st-1].isalpha(): return None
    if st>0 and s[st-1]=='$': return None
    if re.fullmatch(r'[A-Za-z]',s[st:end]) and st>0 and s[st-1].isalpha(): return None
    return st,end,False
def right_operand(s,i):
    j=i
    while j<len(s) and s[j]==' ': j+=1
    if j>=len(s): return None
    c=s[j]
    if c in CLOSE:
        d=0;k=j
        while k<len(s):
            if s[k]==c: d+=1
            elif s[k]==CLOSE[c]:
                d-=1
                if d==0: break
            k+=1
        if k>=len(s): return None
        return j,k+1,True
    m=re.match(r'[+\-−]?(?:'+NUM+r'|[A-Za-z_'+GR+r'][A-Za-z0-9_'+GR+r']*|['+CJK+r']+)',s[j:])
    if not m: return None
    en=j+m.end()
    if re.match(r'['+CJK+']',s[j:j+1]) and (en-j>12): return None
    if en<len(s) and s[en] in '(（' and re.match(r'[A-Za-z]',s[j:j+1]):
        d=0;k=en
        while k<len(s):
            if s[k] in '(（': d+=1
            elif s[k] in ')）':
                d-=1
                if d==0: break
            k+=1
        if k<len(s): en=k+1
    m2=re.match(r'\^\w+|²',s[en:])
    if m2: en+=m2.end()
    return j,en,False
def strip_group(t,grp):
    if grp and t[0] in CLOSE.keys() and t[-1]==CLOSE[t[0]]:
        # only strip if the outer pair matches whole
        d=0
        for k,ch in enumerate(t):
            if ch==t[0]: d+=1
            elif ch==CLOSE[t[0]]:
                d-=1
                if d==0 and k<len(t)-1: return t
        return t[1:-1]
    return t
def conv(text):
    # process left to right, one division at a time (rightmost-first avoided: repeated scan)
    out=text;pos=0;count=0
    while True:
        m=re.compile(r'[/／÷]').search(out,pos)
        if not m: break
        i=m.start()
        L=left_operand(out,i);Rr=right_operand(out,i+1)
        bad=False
        if not L or not Rr: bad=True
        else:
            ln=out[L[0]:L[1]];rn=out[Rr[0]:Rr[1]]
            # 日期/單位/文字斜線
            if re.fullmatch(r'\d{4}',ln) or re.fullmatch(r'[%s]{1,3}'%CJK,ln) and re.fullmatch(r'[%s]{1,3}'%CJK,rn): bad=True
            if re.search(r'\$',ln+rn) and re.fullmatch(r'\$|A\$',ln.strip()): bad=True
            if m.group()=='/' and re.search(r'[A-Za-z]\$$',out[:i]): bad=True
        if bad: pos=i+1;continue
        a=strip_group(ln,L[2]);b=strip_group(rn,Rr[2])
        frac='<span class="frac"><span class="num">%s</span><span class="den">%s</span></span>'%(a,b)
        out=out[:L[0]]+frac+out[Rr[1]:]
        pos=L[0]+len(frac);count+=1
    return out,count
TAG=re.compile(r'(<[^>]+>)')
def conv_html(inner):
    # only convert text nodes; avoid touching inside existing frac or tables
    parts=TAG.split(inner);n=0;res=[];depth=0
    for p in parts:
        if p.startswith('<'):
            if 'class="frac"' in p: depth+=1
            elif depth and p.startswith('</span'): pass
            res.append(p);continue
        r,c=conv(p);res.append(r);n+=c
    return ''.join(res),n
if __name__=='__main__':
    apply='--apply' in sys.argv
    tot=0;ex=[]
    for f in sorted(glob.glob('/Users/Kimi/finance-test/bank-investment/ch0*.html')):
        t=open(f,encoding='utf-8').read()
        def rep(m):
            global tot
            if 'class="frac"' in m.group(2) or '<table' in m.group(2): return m.group(0)
            r,c=conv_html(m.group(2))
            if c:
                tot+=c
                if len(ex)<400: ex.append((f.split('/')[-1],re.sub(r'<[^>]+>','|',re.sub(r'\s+',' ',m.group(2)))[:150],re.sub(r'<[^>]+>','|',re.sub(r'\s+',' ',r))[:200]))
            return m.group(1)+r+m.group(3)
        t2=re.sub(r'(<(?:p|div) class="(?:why)">)(.*?)(</(?:p|div)>)',rep,t,flags=re.S)
        if apply and t2!=t: open(f,'w',encoding='utf-8').write(t2)
    print('fractions',tot)
    import random
    random.seed(3)
    for e in random.sample(ex,min(25,len(ex))): print(e[0],'\n  ',e[1],'\n  ',e[2])
