import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CatalogService } from '../core/catalog.service';
import { SafeHtmlPipe } from '../shared/safe-html.pipe';
import { ContentLinksDirective } from '../shared/content-links.directive';

@Component({
  selector: 'app-static',
  standalone: true,
  imports: [SafeHtmlPipe, ContentLinksDirective],
  template: `
    <header class="masthead">
      <div class="masthead-inner">
        <span class="eyebrow">考前速記</span>
        <h1>{{ title }}</h1>
      </div>
    </header>
    <main appContentLinks [innerHTML]="html | safeHtml"></main>
    @if (jumps.length > 1) {
      <div class="jump-fab">
        @if (jumpOpen) {
          <div class="jump-menu">
            @for (j of jumps; track j.id) {
              <button type="button" (click)="go(j.id)">{{ j.label }}</button>
            }
          </div>
        }
        <button type="button" class="jump-btn" (click)="jumpOpen = !jumpOpen" aria-label="跳到科目" title="跳到科目"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg></button>
      </div>
    }
  `,
})
export class StaticPage implements OnInit {
  title = '';
  html = '';
  jumps: { id: string; label: string }[] = [];
  jumpOpen = false;
  constructor(
    private route: ActivatedRoute,
    private cat: CatalogService,
  ) {}
  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const id = p.get('id') ?? '';
      this.cat.getCatalog().subscribe((c) => (this.title = c.pages.find((x) => x.id === id)?.title ?? ''));
      this.cat.getPageContent(id).subscribe((h) => {
        this.html = h;
        const doc = new DOMParser().parseFromString(h, 'text/html');
        this.jumps = Array.from(doc.querySelectorAll('[data-jump]')).map((e) => ({ id: e.id, label: e.getAttribute('data-jump') ?? '' }));
      });
    });
  }
  go(id: string): void {
    this.jumpOpen = false;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
