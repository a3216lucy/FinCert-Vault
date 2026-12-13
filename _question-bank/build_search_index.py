import json,glob,re,os
from bs4 import BeautifulSoup
import os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','app','public')+'/'
cat=json.load(open(R+'data/catalog.json',encoding='utf-8'))
out=[]
def add(path,page,f):
    s=BeautifulSoup(open(f,encoding='utf-8').read(),'html.parser')
    for sec in s.select('section.unit'):
        h=sec.find('h2'); 
        if not h: continue
        head=re.sub(r'\s+',' ',h.get_text(' ',strip=True)).replace(' ','')
        txt=re.sub(r'\s+',' ',sec.get_text(' ',strip=True))
        out.append({'url':'%s#%s'%(path,sec.get('id','')),'page':page,'heading':head,'snippet':txt[:600]})
for sub in cat['subjects']:
    for ch in sub['chapters']:
        f=R+'content/%s/%s.html'%(sub['id'],ch['id'])
        if os.path.exists(f): add('/read/%s/%s'%(sub['id'],ch['id']),sub['title']+' '+ch['title'],f)
for pg in ['beginner-guide','memory-tips','formulas']:
    add('/page/'+pg,{'beginner-guide':'導讀','memory-tips':'記憶技巧與口訣','formulas':'常用公式整理'}[pg],R+'content/%s.html'%pg)
json.dump(out,open(R+'assets/search-index.json','w',encoding='utf-8'),ensure_ascii=False)
print(len(out))
