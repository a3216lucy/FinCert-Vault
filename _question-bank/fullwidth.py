"""標點全形化：中文文字旁邊的半形標點（, : ; ? ! ( )）改成全形。數字裡的逗號（30,000）、時間（9:00）、純英數算式不動。
處理 app/public/content/**/*.html（文字節點）與 app/public/data/**/*.json（stem、opts、why、doubt、examples、stemTable）。可重複執行。"""
import re, json, glob, sys
CJK = r'[㐀-鿿＀-￯　-〿]'
def fw_text(s):
    if not re.search(r'[,:;?!()]', s): return s
    s = re.sub(r'(?<=%s),|,(?=%s)' % (CJK, CJK), '，', s)
    s = re.sub(r'(?<=%s)\s*,(?=\s*[A-Za-z])' % CJK, '，', s)
    s = re.sub(r'(?<=%s):|:(?=%s)' % (CJK, CJK), '：', s)
    s = re.sub(r'(?<=%s);|;(?=%s)' % (CJK, CJK), '；', s)
    s = re.sub(r'(?<=%s)\?|\?(?=%s)|(?<=[㐀-鿿])\?' % (CJK, CJK), '？', s)
    s = re.sub(r'(?<=%s)!|!(?=%s)' % (CJK, CJK), '！', s)
    # 括號：成對轉換——左括號前或右括號後緊鄰中文，或括號內含中文；連續 (1)(2)(3) 逐輪處理
    for _ in range(3):
        def pair(m):
            inner = m.group(2)
            before = m.group(1); after = m.group(3)
            if re.search(r'[㐀-鿿]', inner) or re.match(CJK, before or '') or re.match(CJK, after or ''):
                return '%s（%s）%s' % (before, inner, after)
            return m.group(0)
        s = re.sub(r'(^|.)\(([^()\n]{0,60})\)(.|$)', pair, s)
    return s
def fw_html(h):
    out = []; skip = 0
    for part in re.split(r'(<[^>]+>)', h):
        if part.startswith('<'):
            m = re.match(r'<(/?)(svg|script|style)\b', part, re.I)
            if m: skip += -1 if m.group(1) else 1
            out.append(part)
        else:
            out.append(part if skip else fw_text(part))
    return ''.join(out)
if __name__ == '__main__':
    root = '/Users/Kimi/finance-test/app/public/'
    n = 0
    for f in glob.glob(root + 'content/**/*.html', recursive=True):
        t = open(f, encoding='utf-8').read(); o = fw_html(t)
        if o != t: open(f, 'w', encoding='utf-8').write(o); n += 1
    for f in glob.glob(root + 'data/*/*.json'):
        d = json.load(open(f, encoding='utf-8')); ch = False
        def conv(v):
            global ch
            if isinstance(v, str):
                o = fw_html(v)
                if o != v: ch = True
                return o
            if isinstance(v, list): return [conv(x) for x in v]
            return v
        for q in d.get('items', []) + d.get('examples', []):
            for k in ('stem', 'why', 'doubt', 'ans', 'figure'):
                if isinstance(q.get(k), str): q[k] = conv(q[k])
            if 'opts' in q: q['opts'] = conv(q['opts'])
            if 'stemTable' in q: q['stemTable'] = [[conv(c) for c in r] for r in q['stemTable']]
        if ch: json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); n += 1
    print('更新檔案', n)
