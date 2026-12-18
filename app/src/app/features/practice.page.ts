import { LoginGateComponent } from '../shared/login-gate.component';
import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { CatalogService } from '../core/catalog.service';
import { Catalog, PoolItem, Subject } from '../core/models';
import { RecordService } from '../core/record.service';
import { QuestionCardComponent } from '../shared/question-card.component';

/** 高業各科考試時間（分鐘）：法規 60、投資學 60、財務分析 90；其餘預設 60 */
const EXAM_MINUTES: Record<string, number> = { finance: 90, 'fin-extra': 90 };
/** 作答進度暫存（離開頁面再回來可接續） */
const RUN_KEY = 'gy-quiz-run';
const CAT_TITLES: Record<string, string> = { reg: '初業錯題－法規與實務', inv: '初業錯題－投資學', fin: '初業錯題－財務分析' };

interface SubjectOption {
  key: string;
  label: string;
  group: string;
}
const OPTIONS: SubjectOption[] = [
  { key: 'c-regulations', label: '初業｜證券交易相關法規與實務（我的錯題）', group: '初業' },
  { key: 'inv-fin', label: '初業｜證券投資與財務分析', group: '初業' },
  { key: 'chuye', label: '初業｜我的錯題（兩科）', group: '初業' },
  { key: 'regulations', label: '高業｜證券法規與實務（官方題庫）', group: '高業' },
  { key: 'investment', label: '高業｜投資學（官方題庫）', group: '高業' },
  { key: 'finance', label: '高業｜財務分析（官方題庫）', group: '高業' },
  { key: 'reg-extra', label: '補充題｜法規（官方沒有的題目）', group: '補充題' },
  { key: 'inv-extra', label: '補充題｜投資學（官方沒有的題目）', group: '補充題' },
  { key: 'fin-extra', label: '補充題｜財務分析（官方沒有的題目）', group: '補充題' },
  { key: 'wrong', label: '待複習的錯題', group: '我的記錄' },
  { key: 'star', label: '收藏的題目', group: '我的記錄' },
  { key: 'ws', label: '錯題＋收藏', group: '我的記錄' },
  { key: 'learned', label: '已學會的錯題（再複習一輪）', group: '我的記錄' },
];
/** 科目選項 → 用到哪些科目、初業錯題分類 */
const SUBJECT_MAP: Record<string, { sids: string[]; cats: string[] }> = {
  'c-regulations': { sids: [], cats: ['reg'] },
  'inv-fin': { sids: ['invest', 'bank-fin'], cats: ['inv', 'fin'] },
  chuye: { sids: [], cats: ['reg', 'inv', 'fin'] },
  regulations: { sids: ['bank-reg'], cats: [] },
  'reg-extra': { sids: ['reg-extra'], cats: [] },
  investment: { sids: ['invest'], cats: [] },
  finance: { sids: ['bank-fin'], cats: [] },
  'inv-extra': { sids: ['inv-extra'], cats: [] },
  'fin-extra': { sids: ['fin-extra'], cats: [] },
};

@Component({
  selector: 'app-practice',
  standalone: true,
  imports: [FormsModule, RouterLink, QuestionCardComponent, LoginGateComponent],
  templateUrl: './practice.page.html',
})
export class PracticePage implements OnInit, OnDestroy {
  groups = ['初業', '高業', '補充題', '我的記錄'];
  options = OPTIONS;
  catalog: Catalog | null = null;

  // 設定
  subj = 'regulations';
  ch = '';
  count = 50;
  mode: 'practice' | 'num' | 'exam' = 'practice';
  get examMinutes(): number {
    return EXAM_MINUTES[this.subj] ?? 60;
  }
  order: 'random' | 'seq' = 'random';
  startAt = 1;
  /** 計算題篩選：'' 全部、only 只做、none 不含 */
  calc: '' | 'only' | 'none' = '';
  /** 錯題／收藏依科目分開做 */
  recSub = '';
  recGroups: { key: string; count: number }[] = [];
  newOnly = false;
  doubtOnly = false;
  sec: number | null = null;

  pool: PoolItem[] = [];
  chapterOptions: { key: string; label: string }[] = [];
  loading = true;

  // 作答中
  running = false;
  items: PoolItem[] = [];
  cur = 0;
  picks: number[] = [];
  answered: boolean[] = [];
  exam = false;
  left = 0;
  finished = false;
  reviewAll = false;
  private timer: any = null;
  private touch: { x: number; y: number; at: number } | null = null;
  /** 題號總覽展開時才產生按鈕（全部題目時有上千顆） */
  mapOpen = false;

  constructor(
    private route: ActivatedRoute,
    private cat: CatalogService,
    public rec: RecordService,
  ) {}

  ngOnInit(): void {
    this.cat.getCatalog().subscribe((c) => {
      this.catalog = c;
      const q = this.route.snapshot.queryParamMap;
      const subj = q.get('subj') || q.get('src');
      if (subj && OPTIONS.some((o) => o.key === subj)) this.subj = subj;
      const sec = q.get('sec');
      this.sec = sec !== null && sec !== '' ? parseInt(sec, 10) : null;
      this.loadSubject(q.get('ch') || '');
      this.restoreRun();
    });
  }
  ngOnDestroy(): void {
    this.saveRun();
    clearInterval(this.timer);
    document.body.classList.remove('quiz-running');
  }

  // ---------- 題庫 ----------
  get isRecordSubj(): boolean {
    return this.subj === 'wrong' || this.subj === 'star' || this.subj === 'ws' || this.subj === 'learned';
  }
  get level(): string {
    return ['c-regulations', 'inv-fin', 'chuye'].includes(this.subj) ? '初業' : '高業';
  }
  optionsOf(g: string): SubjectOption[] {
    return OPTIONS.filter((o) => o.group === g).map((o) =>
      g.startsWith('我的記錄') ? { ...o, label: `${o.label}（${this.recCount(o.key)} 題）` } : o,
    );
  }
  /** 「我的記錄」各組目前有幾題 */
  private recCount(kind: string): number {
    return Object.values(this.rec.all).filter((r) => {
      const w = this.rec.isActiveWrong(r);
      return kind === 'wrong' ? w : kind === 'star' ? r.star : kind === 'learned' ? this.rec.isGraduated(r) : w || r.star;
    }).length;
  }

  loadSubject(preferCh = ''): void {
    if (!this.catalog) return;
    this.loading = true;
    this.pool = [];
    if (this.isRecordSubj) {
      const recs = this.rec.all;
      const kind = this.subj;
      const ids = Object.keys(recs).filter((id) => {
        const r = recs[id];
        const w = this.rec.isActiveWrong(r);
        return kind === 'wrong' ? w : kind === 'star' ? r.star : kind === 'learned' ? this.rec.isGraduated(r) : w || r.star;
      });
      this.cat.loadByIds(this.catalog, ids).subscribe((items) => this.setPool(items, preferCh));
      return;
    }
    const m = SUBJECT_MAP[this.subj];
    const subjects = this.catalog.subjects.filter((s) => m.sids.includes(s.id));
    const jobs = subjects.map((s: Subject) => this.cat.loadItems(s));
    const chuye = this.catalog.subjects.find((s) => s.id === 'chuye');
    const chuyeJob =
      m.cats.length && chuye
        ? this.cat.loadItems(chuye).pipe(
            map((items) =>
              items
                .filter((it) => m.cats.includes(it.q.cat ?? ''))
                .map(
                  (it): PoolItem => ({
                    ...it,
                    subjectTitle: '初業錯題',
                    chapterId: 'concept-review#' + it.q.cat,
                    chapterTitle: CAT_TITLES[it.q.cat ?? ''] ?? '初業錯題',
                  }),
                ),
            ),
          )
        : of([] as PoolItem[]);
    forkJoin([...jobs, chuyeJob]).subscribe((lists) => this.setPool(([] as PoolItem[]).concat(...lists), preferCh));
  }

  private setPool(items: PoolItem[], preferCh: string): void {
    this.pool = items;
    this.recGroups = [];
    if (this.isRecordSubj) {
      this.recGroups = ['投資學', '財務分析', '法規', '初業']
        .map((key) => ({ key, count: items.filter((it) => this.groupOf(it) === key).length }))
        .filter((g) => g.count > 0);
      const hit = items.find((it) => it.subjectId + '/' + it.chapterId === preferCh);
      if (hit) this.recSub = this.groupOf(hit);
      if (!this.recGroups.some((g) => g.key === this.recSub)) this.recSub = this.recGroups[0]?.key ?? '';
    }
    this.buildChapters(preferCh);
    this.loading = false;
  }

  private groupOf(it: PoolItem): string {
    if (it.subjectId === 'invest' || it.subjectId === 'inv-extra') return '投資學';
    if (it.subjectId === 'bank-fin' || it.subjectId === 'fin-extra') return '財務分析';
    if (it.subjectId === 'bank-reg' || it.subjectId === 'reg-extra') return '法規';
    return '初業';
  }
  private inRecSub(it: PoolItem): boolean {
    return !this.isRecordSubj || this.groupOf(it) === this.recSub;
  }
  buildChapters(preferCh = ''): void {
    const seen = new Set<string>();
    this.chapterOptions = [];
    this.pool
      .filter((it) => this.inRecSub(it))
      .forEach((it) => {
        const key = it.subjectId + '/' + it.chapterId;
        if (seen.has(key)) return;
        seen.add(key);
        this.chapterOptions.push({ key, label: it.chapterTitle });
      });
    this.ch = seen.has(preferCh) ? preferCh : '';
  }

  get filtered(): PoolItem[] {
    const seen = this.newOnly ? this.rec.seenMap : {};
    return this.pool.filter(
      (it) =>
        (!this.ch || it.subjectId + '/' + it.chapterId === this.ch) &&
        (this.sec === null || it.q.sec?.n === this.sec) &&
        this.inRecSub(it) &&
        (!(this.calc === 'only' || this.mode === 'num') || it.q.calc) &&
        (this.calc !== 'none' || !it.q.calc) &&
        (!this.doubtOnly || !!it.q.doubt) &&
        (!this.newOnly || !seen[it.q.id]),
    );
  }
  get info(): string {
    if (this.loading) return '題庫載入中…';
    if (!this.pool.length) {
      return this.subj === 'wrong'
        ? `目前沒有待複習的錯題：答錯的題目會自動收進來，連續答對 ${this.rec.gradN} 次才算已學會。`
        : this.subj === 'star'
          ? '還沒有收藏：作答時點題目右上角的星號就能收藏。'
          : this.subj === 'learned'
            ? '還沒有已學會的錯題：錯題連續答對 ' + this.rec.gradN + ' 次就會移到這裡。'
            : this.subj === 'ws'
            ? '沒有待複習的錯題，也沒有收藏。'
            : '找不到題目。';
    }
    return `符合條件的題目：${this.filtered.length} 題`;
  }
  get secTitle(): string {
    if (this.sec === null) return '';
    return this.pool.find((it) => it.q.sec?.n === this.sec)?.q.sec?.title ?? '';
  }

  // ---------- 作答 ----------
  private shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  /** 各章平均抽題 */
  private pickBalanced(items: PoolItem[], n: number): PoolItem[] {
    const by: Record<string, PoolItem[]> = {};
    items.forEach((it) => (by[it.subjectId + '/' + it.chapterId] = [...(by[it.subjectId + '/' + it.chapterId] ?? []), it]));
    const keys = Object.keys(by);
    if (keys.length < 2 || !n || n >= items.length) return this.shuffle(items.slice());
    keys.forEach((k) => this.shuffle(by[k]));
    let out: PoolItem[] = [];
    const base = Math.floor(n / keys.length);
    keys.forEach((k) => (out = out.concat(by[k].splice(0, base))));
    const rest = this.shuffle(keys.filter((k) => by[k].length));
    while (out.length < n && rest.length) {
      const k = rest.shift() as string;
      if (by[k].length) {
        out.push(by[k].shift() as PoolItem);
        if (by[k].length) rest.push(k);
      }
    }
    return this.shuffle(out);
  }

  // ---------- 作答進度暫存 ----------
  private saveRun(): void {
    try {
      if (!this.running) return;
      localStorage.setItem(
        RUN_KEY,
        JSON.stringify({
          ids: this.items.map((it) => it.q.id),
          picks: this.picks,
          answered: this.answered,
          cur: this.cur,
          exam: this.exam,
          subj: this.subj,
          deadline: this.exam ? Date.now() + this.left * 1000 : 0,
          finished: this.finished,
        }),
      );
    } catch {
      /* 空間不足或被封鎖時略過 */
    }
  }
  private clearRun(): void {
    try {
      localStorage.removeItem(RUN_KEY);
    } catch {
      /* ignore */
    }
  }
  private restoreRun(): void {
    if (!this.catalog || this.running) return;
    let st: any = null;
    try {
      st = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
    } catch {
      st = null;
    }
    if (!st || !Array.isArray(st.ids) || !st.ids.length) return;
    this.cat.loadByIds(this.catalog, st.ids).subscribe((found) => {
      const by = new Map(found.map((it) => [it.q.id, it]));
      const items = (st.ids as string[]).map((id) => by.get(id)).filter((x): x is PoolItem => !!x);
      if (items.length !== st.ids.length || this.running) {
        this.clearRun();
        return;
      }
      this.items = items;
      this.picks = st.picks;
      this.answered = st.answered;
      this.cur = Math.min(st.cur ?? 0, items.length - 1);
      this.subj = st.subj || this.subj;
      this.exam = !!st.exam;
      this.finished = !!st.finished;
      this.reviewAll = false;
      this.left = this.exam ? Math.round((st.deadline - Date.now()) / 1000) : 0;
      this.running = true;
      document.body.classList.add('quiz-running');
      if (this.exam) {
        if (this.left <= 0) {
          this.submit();
        } else {
          this.timer = setInterval(() => {
            this.left -= 1;
            if (this.left <= 0) this.submit();
          }, 1000);
        }
      }
    });
  }

  start(): void {
    const exam = this.mode === 'exam';
    const n = exam ? 50 : this.count;
    const seq = !exam && this.order === 'seq';
    let items: PoolItem[];
    if (exam && !this.ch) items = this.pickBalanced(this.filtered, n);
    else if (seq) {
      const from = Math.max(0, Math.min((this.startAt || 1) - 1, this.filtered.length - 1));
      items = this.filtered.slice(from);
      if (n) items = items.slice(0, n);
    } else {
      items = this.shuffle(this.filtered.slice());
      if (n) items = items.slice(0, n);
    }
    this.items = items;
    this.exam = exam;
    this.picks = items.map(() => 0);
    this.answered = items.map(() => false);
    this.cur = 0;
    this.finished = false;
    this.reviewAll = false;
    this.left = this.examMinutes * 60;
    clearInterval(this.timer);
    if (exam) {
      this.timer = setInterval(() => {
        this.left -= 1;
        if (this.left <= 0) this.submit();
      }, 1000);
    }
    this.running = true;
    document.body.classList.add('quiz-running');
    window.scrollTo({ top: 0 });
    this.saveRun();
  }

  reset(): void {
    if (!this.finished && this.doneCount && !window.confirm('要放棄這次作答，回到設定畫面嗎？')) return;
    clearInterval(this.timer);
    this.running = false;
    this.clearRun();
    document.body.classList.remove('quiz-running');
    this.loadSubject(this.ch);
  }

  get doneCount(): number {
    return this.exam ? this.picks.filter((p) => p > 0).length : this.answered.filter((a) => a).length;
  }
  get rightCount(): number {
    return this.items.filter((it, i) => this.answered[i] && this.picks[i] === it.q.ans).length;
  }
  get timeText(): string {
    const s = Math.max(this.left, 0);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  pick(i: number, choice: number): void {
    if (this.answered[i]) return;
    if (this.exam) {
      this.picks[i] = choice;
      this.saveRun();
      return;
    }
    this.picks[i] = choice;
    this.grade(i);
    if (this.answered.every((a) => a)) this.finish();
    this.saveRun();
  }
  private grade(i: number): void {
    this.answered[i] = true;
    const it = this.items[i];
    this.rec.recordResult(it.q.id, it.oldKey, this.picks[i] === it.q.ans, this.level);
  }
  submit(): void {
    clearInterval(this.timer);
    this.items.forEach((_, i) => {
      if (!this.answered[i]) this.grade(i);
    });
    this.exam = false;
    this.finish();
  }
  confirmSubmit(): void {
    const left = this.items.length - this.picks.filter((p) => p > 0).length;
    if (left && !window.confirm(`還有 ${left} 題沒作答，確定交卷？`)) return;
    this.submit();
  }
  private finish(): void {
    clearInterval(this.timer);
    this.finished = true;
    this.saveRun();
  }
  get blankCount(): number {
    return this.picks.filter((p) => p === 0).length;
  }
  get score(): number {
    return this.items.length ? Math.round((this.rightCount / this.items.length) * 100) : 0;
  }

  go(i: number): void {
    this.cur = Math.max(0, Math.min(i, this.items.length - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.saveRun();
  }
  chipClass(i: number): string {
    let c = 'chip';
    if (this.answered[i]) c += this.picks[i] === this.items[i].q.ans ? ' ok' : ' bad';
    else if (this.picks[i] > 0) c += ' done';
    if (i === this.cur) c += ' cur';
    return c;
  }

  /** 左右滑換題：要「快、長、幾乎水平」才算，避免上下捲動或點選項時誤觸 */
  @HostListener('touchstart', ['$event'])
  onTouchStart(e: TouchEvent): void {
    this.touch = null;
    if (!this.running || e.touches.length !== 1) return;
    const el = e.target as Element;
    if (el.closest('button, a, summary, table, .tbl-wrap, .qtbl, .diagram-card, .quiz-nav, .quiz-map')) return;
    this.touch = { x: e.touches[0].clientX, y: e.touches[0].clientY, at: e.timeStamp };
  }
  @HostListener('touchend', ['$event'])
  onTouchEnd(e: TouchEvent): void {
    const from = this.touch;
    this.touch = null;
    if (!from || !this.running || this.reviewAll || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) < 100 || Math.abs(dx) < Math.abs(dy) * 3 || e.timeStamp - from.at > 500) return;
    this.go(dx < 0 ? this.cur + 1 : this.cur - 1);
  }
}
