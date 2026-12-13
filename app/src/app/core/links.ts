const SUBJ: Record<string, string> = {
  investment: 'inv',
  'bank-investment': 'bank-inv',
  finance: 'fin',
  regulations: 'reg',
};

/** 舊版網站的網址 → 新版路由（內容裡的站內連結、搜尋結果用） */
export function toRoute(href: string): { path: string; fragment?: string } | null {
  let h = href.trim();
  const hash = h.indexOf('#');
  const fragment = hash >= 0 ? h.slice(hash + 1) : undefined;
  if (hash >= 0) h = h.slice(0, hash);
  if (/^https?:/.test(h) || h.startsWith('mailto:')) return null;
  if (/^\/(read|page)\//.test(h)) return { path: h, fragment };
  h = h.replace(/^\.?\//, '/');
  if (!h.startsWith('/')) h = '/' + h;
  let m = h.match(/^\/(investment|bank-investment|finance|regulations)\/(ch[\w-]+)\.html$/);
  if (m) return { path: `/read/${SUBJ[m[1]]}/${m[2]}`, fragment };
  if (h === '/concept-review.html') return { path: '/read/chuye/concept-review', fragment };
  if (h === '/practice.html') return { path: '/practice' };
  if (h === '/wrong-book.html') return { path: '/practice' };
  if (h === '/number-drill.html') return { path: '/practice' };
  if (h === '/memory-tips.html') return { path: '/page/memory-tips', fragment };
  if (h === '/beginner-guide.html') return { path: '/page/beginner-guide', fragment };
  if (h === '/index.html' || h === '/') return { path: '/' };
  return null;
}
