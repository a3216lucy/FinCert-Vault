import re,json,sys,glob,collections
from bs4 import BeautifulSoup
def toks(t):
    t=re.sub(r'<[^>]+>','',t)
    s=set(re.findall(r'[一-鿿]{2}',''.join(re.findall(r'[一-鿿]+',t))))
    # bigrams across each Chinese run
    s=set()
    for run in re.findall(r'[一-鿿]+',t):
        for i in range(len(run)-1): s.add(run[i:i+2])
    s|=set(re.findall(r'\d+(?:\.\d+)?',t))
    return s
def run(subj,ch,R=0.6):
    d=json.load(open(f'data/{subj}/{ch}.json',encoding='utf-8'))
    qs=[toks(' '.join([i['stem'],i['opts'][i['ans']-1],i.get('why','')])) for i in d['items']]
    p=f'content/{subj}/{ch}.html'
    soup=BeautifulSoup(open(p,encoding='utf-8').read(),'html.parser')
    out=[]
    for e in soup.select('li,tr,.callout-line,.formula-line,.explain > p'):
        if e.find(['li','tr']) : continue
        et=toks(e.get_text(' '))
        if len(et)<5: continue
        n=sum(1 for q in qs if len(et&q)/len(et)>=R)
        out.append((e,n))
    return soup,out,p
if __name__=='__main__':
    for subj,ch in [('bank-fin','ch08-eps'),('bank-fin','ch07-profit-analysis')]:
        soup,out,p=run(subj,ch)
        old=[int(e['data-q']) for e,_ in out if e.has_attr('data-q')]
        new=[n for e,n in out if e.has_attr('data-q')]
        pairs=[(int(e['data-q']),n) for e,n in out if e.has_attr('data-q')]
        import statistics
        ge3=[(o,n) for o,n in pairs]
        print(ch,len(pairs),'old>=3:',sum(1 for o,n in pairs if o>=3),'new>=3:',sum(1 for o,n in pairs if n>=3),'both:',sum(1 for o,n in pairs if o>=3 and n>=3))
