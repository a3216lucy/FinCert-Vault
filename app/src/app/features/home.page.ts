import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService } from '../core/catalog.service';
import { Catalog } from '../core/models';
import { RecordService } from '../core/record.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="home-hero">
      <span class="eyebrow">證券商高級業務員</span>
      <h1>高業考前重點</h1>
    </div>
    <div class="home-groups">
      @if (catalog) {
        @for (level of ['初業', '高業']; track level) {
          <section class="home-group">
            <h2>{{ level }}</h2>
            @for (s of subjectsOf(level); track s.id) {
              @if (subjectsOf(level).length > 1) {
                <h3 class="group-title">{{ s.title }}</h3>
              }
              <div class="chap-grid">
                @for (c of s.chapters; track c.id) {
                  <a class="chap-card" [routerLink]="['/read', s.id, c.id]">
                    <span class="num">{{ c.qCount }} 題</span>{{ c.title }}
                  </a>
                }
              </div>
            }
          </section>
        }
        <section class="home-group">
          <h2>考前速記</h2>
          <div class="chap-grid">
            @if (resume) {
              <a class="chap-card" routerLink="/practice"><span class="num">{{ resume }}</span>繼續上次作答</a>
            }
            <a class="chap-card" routerLink="/practice"><span class="num">PRACTICE</span>刷題・錯題・收藏</a>
            <a class="chap-card" routerLink="/page/memory-tips"><span class="num">TIPS</span>記憶技巧與口訣</a>
            <a class="chap-card" routerLink="/page/formulas"><span class="num">FORMULAS</span>常用公式整理</a>
          </div>
        </section>
      }
    </div>
  `,
})
export class HomePage implements OnInit {
  catalog: Catalog | null = null;
  /** 有做到一半的測驗時顯示「第幾題 / 共幾題」 */
  resume = '';
  constructor(
    private cat: CatalogService,
    public rec: RecordService,
  ) {}
  ngOnInit(): void {
    try {
      const run = JSON.parse(localStorage.getItem('gy-quiz-run') || 'null');
      if (run?.ids?.length && !run.finished) this.resume = `第 ${(run.cur ?? 0) + 1} / ${run.ids.length} 題`;
    } catch {
      /* 讀不到就不顯示 */
    }
    this.cat.getCatalog().subscribe((c) => (this.catalog = c));
  }
  subjectsOf(level: string) {
    return (this.catalog?.subjects ?? []).filter((s) => s.level === level && s.chapters.some((c) => c.hasContent));
  }
}
