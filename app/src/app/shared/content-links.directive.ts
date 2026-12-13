import { Directive, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { toRoute } from '../core/links';

/** 講解內容（innerHTML）裡的站內連結，改用 Angular 路由跳轉，不整頁重新載入 */
@Directive({ selector: '[appContentLinks]', standalone: true })
export class ContentLinksDirective {
  constructor(private router: Router) {}

  @HostListener('click', ['$event'])
  onClick(e: MouseEvent): void {
    const a = (e.target as HTMLElement).closest('a');
    if (!a) return;
    const go = a.getAttribute('data-go');
    if (go) {
      e.preventDefault();
      this.router.navigateByUrl(go);
      return;
    }
    const href = a.getAttribute('href');
    if (!href) return;
    if (href.startsWith('#')) {
      const el = document.getElementById(href.slice(1));
      if (el) {
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }
    const r = toRoute(href);
    if (r) {
      e.preventDefault();
      this.router.navigate([r.path], { fragment: r.fragment });
    }
  }
}
