import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { QRecord, Records } from './models';

const REC_KEY = 'gy-q2';
const SEEN_KEY = 'gy-seen';
const CH_KEY = 'gy-chstat';
const SET_KEY = 'gy-settings';
const BK_KEY = 'gy-lastbackup';
const NUM_KEY = 'gy-numdrill';

function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function save(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    /* ignore */
  }
}

/** 作答記錄：錯題、連續答對（已學會）、收藏、筆記、做過的題目、各章統計。存在這個瀏覽器的 localStorage。 */
@Injectable({ providedIn: 'root' })
export class RecordService {
  private records: Records = load<Records>(REC_KEY, {});
  private seen: Record<string, number> = load(SEEN_KEY, {});
  private chstat: Record<string, [number, number]> = load(CH_KEY, {});
  readonly changes$ = new BehaviorSubject<number>(0);
  /** 只有「這個裝置上的操作」才會發出（雲端同步用；遠端合併進來的不會） */
  readonly localChange$ = new Subject<void>();

  get all(): Records {
    return this.records;
  }
  get seenMap(): Record<string, number> {
    return this.seen;
  }
  get chapterStats(): Record<string, [number, number]> {
    return this.chstat;
  }

  private emit(): void {
    this.changes$.next(this.changes$.value + 1);
    this.localChange$.next();
  }
  private persist(): void {
    save(REC_KEY, this.records);
  }

  get gradN(): number {
    return load<{ grad?: number }>(SET_KEY, {}).grad || 5;
  }
  setGrad(n: number): void {
    const s = load<{ grad?: number }>(SET_KEY, {});
    s.grad = n;
    save(SET_KEY, s);
    this.emit();
  }

  isActiveWrong(r: QRecord): boolean {
    return r.w > 0 && !r.grad;
  }
  isGraduated(r: QRecord): boolean {
    return r.w > 0 && r.grad;
  }
  isStar(qid: string): boolean {
    return !!this.records[qid]?.star;
  }

  private blank(level: string): QRecord {
    return { w: 0, s: 0, grad: false, star: false, last: 0, ts: Date.now(), note: '', fix: '', level };
  }
  /** 沒有任何用途的記錄保留不刪（刪除無法同步到其他裝置），各畫面只看有意義的 */
  get meaningfulCount(): number {
    return Object.values(this.records).filter((r) => r.star || r.w > 0 || r.note || r.fix).length;
  }

  /** 記錄一次作答結果（oldKey 是章節鍵，用來算各章正確率） */
  recordResult(qid: string, oldKey: string, ok: boolean, level: string): void {
    const now = Date.now();
    this.seen[qid] = now;
    save(SEEN_KEY, this.seen);
    const c = this.chstat[oldKey] || [0, 0];
    c[0] += 1;
    if (ok) c[1] += 1;
    this.chstat[oldKey] = c;
    save(CH_KEY, this.chstat);

    let r = this.records[qid];
    if (!ok) {
      if (!r) r = this.records[qid] = this.blank(level);
      r.w += 1;
      r.s = 0;
      r.grad = false;
      r.last = now;
      r.ts = now;
      r.level = level;
    } else if (r) {
      r.s = (r.s || 0) + 1;
      r.last = now;
      r.ts = now;
      if (r.w > 0 && !r.grad && r.s >= this.gradN) r.grad = true;
    }
    this.persist();
    this.emit();
  }

  toggleStar(qid: string, level: string): boolean {
    let r = this.records[qid];
    if (!r) r = this.records[qid] = this.blank(level);
    r.star = !r.star;
    r.ts = Date.now();
    const on = r.star;
    this.persist();
    this.emit();
    return on;
  }

  setNote(qid: string, field: 'note' | 'fix', value: string): void {
    const r = this.records[qid];
    if (!r) return;
    r[field] = value;
    r.ts = Date.now();
    this.persist();
  }

  graduate(qid: string): void {
    const r = this.records[qid];
    if (!r) return;
    r.grad = true;
    r.ts = Date.now();
    this.persist();
    this.emit();
  }
  /** 把所有已學會的錯題放回待複習 */
  putBackAll(): void {
    const now = Date.now();
    Object.values(this.records).forEach((r) => {
      if (r.w > 0 && r.grad) {
        r.grad = false;
        r.s = 0;
        r.ts = now;
      }
    });
    this.persist();
    this.emit();
  }
  putBack(qid: string): void {
    const r = this.records[qid];
    if (!r) return;
    r.grad = false;
    r.s = 0;
    r.ts = Date.now();
    this.persist();
    this.emit();
  }

  // ---- 備份、還原（格式與舊版網站相同，可直接互通） ----
  backup(): string {
    return JSON.stringify({
      v: 2,
      ts: Date.now(),
      q2: this.records,
      seen: this.seen,
      chstat: this.chstat,
      settings: load(SET_KEY, {}),
      numdrill: load(NUM_KEY, {}),
    });
  }
  markBackedUp(): void {
    save(BK_KEY, Date.now());
  }
  get lastBackup(): number {
    return load<number>(BK_KEY, 0);
  }
  /** 雲端同步運作中（SyncService 設定）；同步中就不需要提醒備份 */
  cloudOn = false;
  get backupDue(): boolean {
    if (this.cloudOn) return false;
    if (!Object.keys(this.records).length) return false;
    const last = this.lastBackup;
    return !last || Date.now() - last > 3 * 86400000;
  }
  restore(text: string, replace: boolean): { ok: boolean; msg?: string; n?: number } {
    let d: any;
    try {
      d = JSON.parse(text);
    } catch {
      return { ok: false, msg: '備份碼格式不對（要貼上完整的備份內容）' };
    }
    if (!d || d.v !== 2 || typeof d.q2 !== 'object') return { ok: false, msg: '這不是本站的備份檔' };
    if (replace) {
      this.records = d.q2 || {};
      this.seen = d.seen || {};
      this.chstat = d.chstat || {};
      save(SET_KEY, d.settings || {});
      save(NUM_KEY, d.numdrill || {});
    } else {
      Object.keys(d.q2 || {}).forEach((id) => {
        const a = this.records[id];
        const b = d.q2[id];
        if (!a || (b.ts || 0) > (a.ts || 0)) this.records[id] = b;
      });
      Object.keys(d.seen || {}).forEach((id) => {
        if (!this.seen[id] || d.seen[id] > this.seen[id]) this.seen[id] = d.seen[id];
      });
      Object.keys(d.chstat || {}).forEach((k) => {
        const a = this.chstat[k];
        const b = d.chstat[k];
        if (!a || b[0] > a[0]) this.chstat[k] = b;
      });
      const nd = load<Record<string, any>>(NUM_KEY, {});
      Object.keys(d.numdrill || {}).forEach((k) => {
        const a = nd[k];
        const b = d.numdrill[k];
        if (!a || (b.w || 0) + (b.s || 0) > (a.w || 0) + (a.s || 0)) nd[k] = b;
      });
      save(NUM_KEY, nd);
      if (d.settings?.grad && !load<{ grad?: number }>(SET_KEY, {}).grad) this.setGrad(d.settings.grad);
    }
    this.persist();
    save(SEEN_KEY, this.seen);
    save(CH_KEY, this.chstat);
    this.emit();
    return { ok: true, n: Object.keys(this.records).length };
  }

  // ---- 雲端同步（Firestore）用 ----
  static chapterKeyOf(qid: string): string {
    return qid.slice(0, qid.indexOf(':'));
  }
  /** 比 since 新的記錄，依章節分組 */
  recordsSince(since: number): Record<string, Records> {
    const out: Record<string, Records> = {};
    Object.keys(this.records).forEach((id) => {
      const r = this.records[id];
      if ((r.ts || 0) > since) {
        const k = RecordService.chapterKeyOf(id);
        (out[k] = out[k] || {})[id] = r;
      }
    });
    return out;
  }
  metaSnapshot(): { seen: Record<string, number>; chstat: Record<string, [number, number]>; settings: object; numdrill: object } {
    return { seen: this.seen, chstat: this.chstat, settings: load(SET_KEY, {}), numdrill: load(NUM_KEY, {}) };
  }
  /** 把雲端的記錄併進來（以 ts 較新者為準），有變動回傳 true */
  mergeRemoteRecords(remote: Records): boolean {
    let changed = false;
    Object.keys(remote || {}).forEach((id) => {
      const a = this.records[id];
      const b = remote[id];
      if (!a || (b.ts || 0) > (a.ts || 0)) {
        this.records[id] = b;
        changed = true;
      }
    });
    if (changed) {
      this.persist();
      this.changes$.next(this.changes$.value + 1);
    }
    return changed;
  }
  mergeRemoteMeta(d: any): boolean {
    let changed = false;
    Object.keys(d?.seen || {}).forEach((id) => {
      if (!this.seen[id] || d.seen[id] > this.seen[id]) {
        this.seen[id] = d.seen[id];
        changed = true;
      }
    });
    Object.keys(d?.chstat || {}).forEach((k) => {
      const a = this.chstat[k];
      const b = d.chstat[k];
      if (Array.isArray(b) && (!a || b[0] > a[0])) {
        this.chstat[k] = [b[0], b[1]];
        changed = true;
      }
    });
    const nd = load<Record<string, any>>(NUM_KEY, {});
    Object.keys(d?.numdrill || {}).forEach((k) => {
      const a = nd[k];
      const b = d.numdrill[k];
      if (!a || (b.w || 0) + (b.s || 0) > (a.w || 0) + (a.s || 0)) {
        nd[k] = b;
        changed = true;
      }
    });
    if (changed) {
      save(SEEN_KEY, this.seen);
      save(CH_KEY, this.chstat);
      save(NUM_KEY, nd);
      this.changes$.next(this.changes$.value + 1);
    }
    return changed;
  }
}

