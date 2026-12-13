"""把新寫的解析（用 <br /> 與 <strong>小標</strong>）整理成分段排版：每個小標（觀念、公式、計算、怎麼推、答案、類似題怎麼認）各自成一塊；
「第 N 步」各自一行；表格保持原樣。可重複執行。"""
import re
HEADS = ['觀念', '公式', '計算', '怎麼推', '答案', '類似題怎麼認']
def fmt(why):
    if '<strong>觀念</strong>' not in why and '<strong>答案</strong>' not in why: return why
    if 'why-sec' in why: return why
    # 先把表格取出避免被拆
    tbls = []
    def keep(m): tbls.append(m.group(0)); return '@@T%d@@' % (len(tbls) - 1)
    w = re.sub(r'<div class="tbl-wrap">.*?</div>', keep, why, flags=re.S)
    parts = re.split(r'(?=<strong>(?:%s)</strong>)' % '|'.join(HEADS), w)
    out = []
    for p in parts:
        p = re.sub(r'^(?:\s|<br\s*/?>)+|(?:\s|<br\s*/?>)+$', '', p)
        if not p: continue
        m = re.match(r'<strong>(%s)</strong>\s*[:：]?\s*(.*)$' % '|'.join(HEADS), p, re.S)
        if not m: out.append('<span class="why-sec">%s</span>' % p); continue
        h, body = m.group(1), m.group(2)
        segs = re.split(r'(?:<br\s*/?>\s*)*(?=(?:<strong>)?第 \d+ 步)', body)
        if len(segs) > 1:
            lead = segs[0].strip()
            steps = ''.join('<span class="step">' + re.sub(r'(?:<br\s*/?>\s*)+$', '', x.strip()) + '</span>' for x in segs[1:] if x.strip())
            body = (lead + ' ' if lead else '') + steps
        else:
            body = re.sub(r'(?:<br\s*/?>\s*)+$', '', body.strip())
        cls = 'why-sec' + (' ans' if h == '答案' else ' tipbox' if h == '類似題怎麼認' else '')
        out.append('<span class="%s"><span class="why-h">%s</span>%s</span>' % (cls, h, body))
    res = ''.join(out)
    for i, t in enumerate(tbls): res = res.replace('@@T%d@@' % i, t)
    return res
