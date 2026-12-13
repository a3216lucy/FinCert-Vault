"""替有疑慮的官方題標上 doubt（原因）。預設仍留在官方題庫，刷題時可勾「只出有疑慮的題目」。
規則：1) 解析含「※」（書上自相矛盾、筆誤、兩邊不同）；2) 下面人工名單（照片看不清、依文意補字、子代理不確定）。
每次重建官方資料（fa_build.py 等）後都要重新執行這支。"""
import json, glob, re
ROOT = '/Users/Kimi/finance-test/app/public/data/'
MANUAL = {  # 章節檔 → {題號: 原因}
    'invest/ch04-technical-analysis.json': {
        3: '書上自相矛盾：題幹 DIF＝30，解析寫 DIF＝32。',
    },
    'invest/ch01-market-concepts.json': {
        116: '書上解析排版混亂，股利用了第二年欄的數字但題目是第二年買、第三年賣，數字邏輯可疑；答案依書上。',
    },
    'invest/ch08-portfolio-management.json': {
        13: '選項 (3)「增加現金比重」：照片被折痕擋住，依文意補字。',
        24: '選項 (3)「公債指數」：第一個字照片看不清，依文意補字。',
        39: '選項 (2) 書上印「中小型基金」，疑似漏了「股」字，照原文保留。',
    },
    'invest/ch09-derivatives.json': {
        60: '選項 (1)(2) 的月份照片看不清（橫放），答案 (4) 沒問題。',
        62: '解析裡漲跌停價格的公式從歪斜的照片讀出，可能有細微誤差。',
        63: '解析後半句照片有點模糊，措辭可能與書上略有出入。',
    },
    'bank-fin/ch01-tools.json': {
        15: '解析結尾「另外：…」照片很難讀，措辭未逐字核對。',
        19: '解析中「對未來會計期間內權益變動作預計之改變」是依殘留字推的，措辭未逐字核對。',
        32: '選項 (2)(3) 的順序照片太糊，無法確認；答案 (4) 不受影響。',
        73: '題目裡租約承購價格照片看不清，寫成「（金額看不清）」，不影響答案。',
    },
    'bank-fin/ch02-liquidity.json': {
        65: '題目資料項目的排列順序是依解析數字對出來的，措辭未逐字核對。',
    },
    'bank-fin/ch05-capital-structure.json': {
        10: '題幹與選項一小部分被手指擋住，轉錄文字完整，未逐字核對。',
        15: '書上解析沒有說明正確選項，只說明其他選項為何錯。',
        22: '書上算法有疑義：稅前淨利已含利息，卻又把利息加回；答案與解析一致，依書上。',
        25: '書上解析沒有說明正確選項，只說明其他選項為何錯。',
    },
    'bank-fin/ch06-roi-efficiency.json': {
        51: '書上資料對不上：淨利 $50,000 與稅後純益率 10%（銷貨 $1,000,000 應為 $100,000）；答案與解析依書上。',
    },
    'bank-fin/ch03-cashflow.json': {
        23: '選項 (4)「稅盾的效果」在下一頁，沒有看到原頁，依轉錄採用。',
    },
}
total = 0
for f in sorted(glob.glob(ROOT + 'invest/*.json') + glob.glob(ROOT + 'bank-fin/*.json')):
    key = f[len(ROOT):]
    d = json.load(open(f, encoding='utf-8')); n = 0
    man = MANUAL.get(key, {})
    for q in d['items']:
        m = re.search(r'第 (\d+) 題', q['label'])
        no = int(m.group(1)) if m else None
        reason = None
        if no in man and m: reason = man[no]
        if '※' in q['why']:
            note = re.sub(r'<[^>]+>', '', q['why'].split('※', 1)[1]).strip()
            reason = (reason + ' ' if reason else '') + '※ ' + note
        if reason:
            old = q.get('doubt', '')
            if reason not in old: q['doubt'] = (old + ' ' if old else '') + reason
            n += 1
    if n:
        json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
        print(key, n)
    total += n
print('標為待確認：', total)
