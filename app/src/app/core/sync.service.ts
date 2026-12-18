import { Injectable, NgZone } from '@angular/core';
import { BehaviorSubject, Subscription } from 'rxjs';
import { auditTime } from 'rxjs/operators';
import { Unsubscribe, collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { AuthService } from './auth.service';
import { getFb } from './firebase';
import { RecordService } from './record.service';

export type SyncState = 'off' | 'syncing' | 'ok' | 'error';

const TS_KEY = 'gy-sync-ts';

/**
 * 雲端同步：登入後，作答記錄存在 Firestore，換裝置或換瀏覽器登入同一個 Google 帳號就能接續。
 *   users/{uid}/finQ/{章節}   該章的每題記錄 { records: { 題號: 記錄 } }
 *   users/{uid}/finMeta/main  做過的題目、各章統計、設定
 * 沒登入時照常只存在本機；兩邊都以每題的最後更新時間 ts 合併，不會互相蓋掉。
 */
@Injectable({ providedIn: 'root' })
export class SyncService {
  readonly state$ = new BehaviorSubject<SyncState>('off');
  message = '';
  private unsubs: Unsubscribe[] = [];
  private sub?: Subscription;
  private uid: string | null = null;
  private pushing = false;
  private pushAgain = false;
  /** 有還沒送上雲端的操作 */
  private dirty = false;

  constructor(
    private auth: AuthService,
    private rec: RecordService,
    private zone: NgZone,
  ) {
    this.auth.user$.subscribe((u) => (u ? this.start(u.uid) : this.stop()));
    // 切到別的 app 或關掉分頁時，不等 30 秒，立刻送出
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && this.dirty) this.push();
    });
  }

  private lastPush(): number {
    try {
      return Number(localStorage.getItem(TS_KEY) || 0);
    } catch {
      return 0;
    }
  }
  private setLastPush(n: number): void {
    try {
      localStorage.setItem(TS_KEY, String(n));
    } catch {
      /* ignore */
    }
  }
  private set(state: SyncState, msg = ''): void {
    this.zone.run(() => {
      this.state$.next(state);
      this.message = msg;
    });
  }

  private start(uid: string): void {
    const fb = getFb();
    if (!fb || this.uid === uid) return;
    this.stop();
    this.uid = uid;
    this.rec.cloudOn = true;
    this.set('syncing');
    const fail = (e: any): void =>
      this.set('error', e?.code === 'permission-denied' ? '雲端沒有權限：請到 Firebase 貼上 firestore.rules 的規則' : e?.message || '同步失敗');

    // 雲端 → 本機
    let first = true;
    this.unsubs.push(
      onSnapshot(
        collection(fb.db, `users/${uid}/finQ`),
        (snap) => {
          this.zone.run(() => {
            snap.docChanges().forEach((c) => {
              if (c.doc.metadata.hasPendingWrites) return;
              this.rec.mergeRemoteRecords((c.doc.data() as any).records || {});
            });
          });
          // 只在第一次登入時把本機已有的記錄傳上去；之後的快照包含自己剛寫的資料，再傳會一直重複寫入
          if (first) {
            first = false;
            this.push();
          }
        },
        fail,
      ),
    );
    this.unsubs.push(
      onSnapshot(
        doc(fb.db, `users/${uid}/finMeta/main`),
        (d) => {
          if (d.metadata.hasPendingWrites || !d.exists()) return;
          this.zone.run(() => this.rec.mergeRemoteMeta(d.data()));
        },
        fail,
      ),
    );
    // 本機 → 雲端（累積 30 秒一起送出，減少手機網路喚醒次數、省電）
    this.sub = this.rec.localChange$.subscribe(() => (this.dirty = true));
    this.sub.add(
      this.rec.localChange$.pipe(auditTime(30000)).subscribe(() => {
        if (this.dirty) this.push();
      }),
    );
  }

  private stop(): void {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    this.sub?.unsubscribe();
    this.uid = null;
    this.rec.cloudOn = false;
    this.set('off');
  }

  /** 把比上次送出更新的記錄傳到雲端 */
  async push(): Promise<void> {
    const fb = getFb();
    if (!fb || !this.uid) return;
    if (this.pushing) {
      this.pushAgain = true;
      return;
    }
    this.pushing = true;
    this.dirty = false;
    const since = this.lastPush();
    const byChapter = this.rec.recordsSince(since);
    const keys = Object.keys(byChapter);
    this.set('syncing');
    try {
      let maxTs = since;
      for (const k of keys) {
        const slug = k.replace(/\//g, '__');
        await setDoc(doc(fb.db, `users/${this.uid}/finQ/${slug}`), { records: byChapter[k], updated: Date.now() }, { merge: true });
        Object.values(byChapter[k]).forEach((r) => (maxTs = Math.max(maxTs, r.ts || 0)));
      }
      await setDoc(doc(fb.db, `users/${this.uid}/finMeta/main`), { ...this.rec.metaSnapshot(), updated: Date.now() }, { merge: true });
      this.setLastPush(maxTs);
      this.set('ok');
    } catch (e: any) {
      this.dirty = true;
      this.set('error', e?.code === 'permission-denied' ? '雲端沒有權限：請到 Firebase 貼上 firestore.rules 的規則' : e?.message || '同步失敗');
    } finally {
      this.pushing = false;
      if (this.pushAgain) {
        this.pushAgain = false;
        this.push();
      }
    }
  }

  get stateText(): string {
    const s = this.state$.value;
    return s === 'syncing' ? '同步中…' : s === 'ok' ? '已同步' : s === 'error' ? '同步失敗' : '';
  }
}
