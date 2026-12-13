import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest } from 'rxjs';
import { CatalogService } from '../core/catalog.service';
import { Chapter, ExampleItem, Subject } from '../core/models';
import { SafeHtmlPipe } from '../shared/safe-html.pipe';
import { ContentLinksDirective } from '../shared/content-links.directive';

/** 講解頁：純講解（題目統一從「刷題練習」進入） */
@Component({
  selector: 'app-reader',
  standalone: true,
  imports: [RouterLink, SafeHtmlPipe, ContentLinksDirective],
  template: `
    @if (subject && chapter) {
      <header class="masthead">
        <div class="masthead-inner">
          <span class="eyebrow">{{ subject.level }} · {{ subject.title }}</span>
          <h1>{{ chapter.title }}</h1>
        </div>
      </header>
      <main appContentLinks>
        @if (hasFull) {
          <div class="view-switch">
            @if (mode === 'lite') {
              <button type="button" class="tool-btn ghost" (click)="setMode('full')">看完整原文</button>
            } @else {
              <button type="button" class="tool-btn ghost" (click)="setMode('lite')">回到精簡版</button>
            }
          </div>
        }
        <div [class.hide-untested]="mode === 'lite'" [innerHTML]="shown | safeHtml"></div>
        @if (examples.length) {
          <section class="unit">
            <div class="unit-head"><h2>教材計算範例</h2></div>
            @for (ex of examples; track $index) {
              <div class="ex-item">
                <p class="qno">{{ ex.label }}</p>
                <p class="qtext" [innerHTML]="ex.stem | safeHtml"></p>
                @if (ex.stemTable; as t) {
                  <div class="qtbl">
                    <table>
                      @for (row of t; track $index; let first = $first) {
                        <tr>
                          @for (c of row; track $index) {
                            @if (first) {
                              <th>{{ c }}</th>
                            } @else {
                              <td>{{ c }}</td>
                            }
                          }
                        </tr>
                      }
                    </table>
                  </div>
                }
                <details class="practice ans-fold">
                  <summary class="practice-label">解析</summary>
                  <p class="why"><strong>解答：</strong><span [innerHTML]="ex.ans | safeHtml"></span></p>
                </details>
              </div>
            }
          </section>
        }
      </main>
      <nav class="chapter-nav">
        @if (prev) {
          <a class="prev" [routerLink]="['/read', subject.id, prev.id]"><span class="dir">← 上一章</span>{{ prev.title }}</a>
        }
        @if (next) {
          <a class="next" [routerLink]="['/read', subject.id, next.id]"><span class="dir">下一章 →</span>{{ next.title }}</a>
        }
      </nav>
    }
  `,
})
export class ReaderPage implements OnInit {
  subject: Subject | null = null;
  chapter: Chapter | null = null;
  prev: Chapter | null = null;
  next: Chapter | null = null;
  html = '';
  examples: ExampleItem[] = [];
  mode: 'lite' | 'full' = 'lite';
  full = '';
  hasFull = false;

  get shown(): string {
    return this.mode === 'full' && this.full ? this.full : this.html;
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private cat: CatalogService,
  ) {}

  setMode(m: 'lite' | 'full'): void {
    this.mode = m;
    window.scrollTo({ top: 0 });
  }

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.cat.getCatalog()]).subscribe(([p, catalog]) => {
      const sid = p.get('sid') ?? '';
      const cid = p.get('cid') ?? '';
      const s = catalog.subjects.find((x) => x.id === sid);
      const i = s ? s.chapters.findIndex((c) => c.id === cid) : -1;
      if (!s || i < 0) {
        this.router.navigate(['/']);
        return;
      }
      this.subject = s;
      this.chapter = s.chapters[i];
      this.prev = i > 0 ? s.chapters[i - 1] : null;
      this.next = i < s.chapters.length - 1 ? s.chapters[i + 1] : null;
      this.html = '';
      this.examples = [];
      this.mode = 'lite';
      this.full = '';
      this.hasFull = false;
      combineLatest([this.cat.getContent(sid, cid), this.cat.getChapter(sid, cid), this.cat.getContentFull(sid, cid)]).subscribe(([html, data, full]) => {
        this.html = html;
        this.full = full;
        this.hasFull = !!full && full.replace(/\s+/g, '') !== html.replace(/\s+/g, '');
        this.examples = data?.examples ?? [];
      });
    });
  }
}
