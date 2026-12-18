import { Component, HostListener, NgZone, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { AsyncPipe } from '@angular/common';
import { filter } from 'rxjs/operators';
import { CatalogService } from './core/catalog.service';
import { Catalog } from './core/models';
import { toRoute } from './core/links';
import { AuthService } from './core/auth.service';
import { SyncService } from './core/sync.service';

interface SearchItem {
  heading: string;
  page: string;
  snippet: string;
  url: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, AsyncPipe],
  templateUrl: './app.html',
})
export class App implements OnInit {
  catalog: Catalog | null = null;
  mobileOpen = false;
  acctOpen = false;
  showTop = false;

  /** 捲動事件放在 Angular 外面聽：只有按鈕要顯示或隱藏時才重繪，省電 */
  private watchScroll(): void {
    this.zone.runOutsideAngular(() =>
      window.addEventListener(
        'scroll',
        () => {
          const show = window.scrollY > window.innerHeight * 0.8;
          if (show !== this.showTop) this.zone.run(() => (this.showTop = show));
        },
        { passive: true },
      ),
    );
  }

  toTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  searchOpen = false;

  openSearch(): void {
    this.searchOpen = true;
    setTimeout(() => (document.querySelector('.site-search-input') as HTMLInputElement | null)?.focus(), 30);
  }

  @HostListener('document:click')
  closeAcct(): void {
    this.acctOpen = false;
  }

  collapsed = false;
  dark = false;

  query = '';
  results: (SearchItem & { route: { path: string; fragment?: string } | null })[] = [];
  showResults = false;
  private index: SearchItem[] | null = null;

  constructor(
    private zone: NgZone,
    private cat: CatalogService,
    private http: HttpClient,
    private router: Router,
    public auth: AuthService,
    public sync: SyncService,
  ) {}

  ngOnInit(): void {
    this.watchScroll();
    this.cat.getCatalog().subscribe((c) => (this.catalog = c));
    try {
      this.collapsed = false;
      const t = localStorage.getItem('gy-theme');
      if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    } catch {
      /* ignore */
    }
    this.updateDark();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.mobileOpen = false;
      document.body.classList.remove('quiz-running');
    });
  }

  private updateDark(): void {
    const t = document.documentElement.getAttribute('data-theme');
    this.dark = t ? t === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  }
  toggleTheme(): void {
    const next = this.dark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('gy-theme', next);
    } catch {
      /* ignore */
    }
    this.updateDark();
  }
  collapse(on: boolean): void {
    this.collapsed = on;
    try {
      localStorage.setItem('gy-sidebar-collapsed', on ? '1' : '0');
    } catch {
      /* ignore */
    }
  }
  toggleNav(): void {
    this.mobileOpen = !this.mobileOpen;
  }

  // ---- 全站搜尋（沿用舊版的搜尋索引） ----
  onSearch(): void {
    const q = this.query.trim().toLowerCase();
    if (!q) {
      this.results = [];
      this.showResults = false;
      return;
    }
    const run = (): void => {
      const scored: { item: SearchItem; score: number }[] = [];
      (this.index ?? []).forEach((item) => {
        let score = -1;
        if (item.heading.toLowerCase().includes(q)) score = 2;
        else if (item.page.toLowerCase().includes(q)) score = 1;
        else if (item.snippet.toLowerCase().includes(q)) score = 0;
        if (score >= 0) scored.push({ item, score });
      });
      scored.sort((a, b) => b.score - a.score);
      this.results = scored.slice(0, 8).map((s) => ({ ...s.item, route: toRoute(s.item.url) }));
      this.showResults = true;
    };
    if (this.index) run();
    else
      this.http.get<SearchItem[]>('assets/search-index.json').subscribe({
        next: (d) => {
          this.index = d;
          run();
        },
        error: () => {
          this.index = [];
          run();
        },
      });
  }
  goResult(r: { route: { path: string; fragment?: string } | null }): void {
    this.showResults = false;
    this.query = '';
    if (r.route) this.router.navigate([r.route.path], { fragment: r.route.fragment });
  }

  @HostListener('document:click', ['$event'])
  onDoc(e: Event): void {
    const t = e.target as HTMLElement;
    if (!t.closest('.site-search') && !t.closest('.search-btn')) {
      this.showResults = false;
      if (!this.query.trim()) this.searchOpen = false;
    }
  }

  /** 只有題目、沒有講解的科目（例如補充題）不放在側邊欄 */
  hasReadable(s: { chapters: { hasContent: boolean }[] }): boolean {
    return s.chapters.some((c) => c.hasContent);
  }

  subjectsOf(level: string) {
    return (this.catalog?.subjects ?? []).filter((s) => s.level === level);
  }
}
