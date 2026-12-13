import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, forkJoin } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { Catalog, ChapterData, PoolItem, Subject } from './models';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private catalog$?: Observable<Catalog>;
  private chapters = new Map<string, Observable<ChapterData | null>>();
  private contents = new Map<string, Observable<string>>();

  constructor(private http: HttpClient) {}

  getCatalog(): Observable<Catalog> {
    if (!this.catalog$) {
      this.catalog$ = this.http.get<Catalog>('data/catalog.json').pipe(shareReplay(1));
    }
    return this.catalog$;
  }

  getChapter(sid: string, cid: string): Observable<ChapterData | null> {
    const key = sid + '/' + cid;
    let o = this.chapters.get(key);
    if (!o) {
      o = this.http.get<ChapterData>(`data/${key}.json`).pipe(
        catchError(() => of(null)),
        shareReplay(1),
      );
      this.chapters.set(key, o);
    }
    return o;
  }

  getContent(sid: string, cid: string): Observable<string> {
    const key = sid + '/' + cid;
    let o = this.contents.get(key);
    if (!o) {
      o = this.http.get(`content/${key}.html`, { responseType: 'text' }).pipe(
        catchError(() => of('')),
        shareReplay(1),
      );
      this.contents.set(key, o);
    }
    return o;
  }

  /** 完整原文（精簡版另存；沒有就回傳空字串） */
  getContentFull(sid: string, cid: string): Observable<string> {
    return this.http.get(`content-full/${sid}/${cid}.html`, { responseType: 'text' }).pipe(catchError(() => of('')));
  }

  getPageContent(id: string): Observable<string> {
    return this.http.get(`content/${id}.html`, { responseType: 'text' }).pipe(catchError(() => of('')));
  }

  /** 題目清單：把章節資料展開成帶科目、章節資訊的 PoolItem */
  loadItems(subject: Subject, chapterIds?: string[]): Observable<PoolItem[]> {
    const chs = subject.chapters.filter((c) => c.qCount > 0 && (!chapterIds || chapterIds.includes(c.id)));
    if (!chs.length) return of([]);
    return forkJoin(
      chs.map((c) =>
        this.getChapter(subject.id, c.id).pipe(
          map((d) =>
            (d?.items ?? []).map(
              (q): PoolItem => ({
                q,
                subjectId: subject.id,
                subjectTitle: subject.title,
                chapterId: c.id,
                chapterTitle: c.title,
                oldKey: c.oldKey,
                level: subject.level,
              }),
            ),
          ),
        ),
      ),
    ).pipe(map((lists) => ([] as PoolItem[]).concat(...lists)));
  }

  /** 舊版章節鍵（如 investment/ch01-…）→ 科目與章節 */
  findByOldKey(cat: Catalog, oldKey: string): { subject: Subject; chapterId: string; chapterTitle: string } | null {
    for (const s of cat.subjects) {
      for (const c of s.chapters) {
        if (c.oldKey === oldKey) return { subject: s, chapterId: c.id, chapterTitle: c.title };
      }
    }
    return null;
  }

  /** 由題號（oldKey:label）找回完整題目 */
  loadByIds(cat: Catalog, ids: string[]): Observable<PoolItem[]> {
    const wanted = new Map<string, string[]>(); // oldKey -> ids
    ids.forEach((id) => {
      const k = id.slice(0, id.indexOf(':'));
      wanted.set(k, [...(wanted.get(k) ?? []), id]);
    });
    const jobs: Observable<PoolItem[]>[] = [];
    wanted.forEach((qids, k) => {
      const hit = this.findByOldKey(cat, k);
      if (!hit) return;
      jobs.push(
        this.getChapter(hit.subject.id, hit.chapterId).pipe(
          map((d) =>
            (d?.items ?? [])
              .filter((q) => qids.includes(q.id))
              .map(
                (q): PoolItem => ({
                  q,
                  subjectId: hit.subject.id,
                  subjectTitle: hit.subject.title,
                  chapterId: hit.chapterId,
                  chapterTitle: hit.chapterTitle,
                  oldKey: k,
                  level: hit.subject.level,
                }),
              ),
          ),
        ),
      );
    });
    if (!jobs.length) return of([]);
    return forkJoin(jobs).pipe(map((l) => ([] as PoolItem[]).concat(...l)));
  }
}
