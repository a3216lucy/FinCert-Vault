export interface Chapter {
  id: string;
  oldKey: string;
  title: string;
  hasContent: boolean;
  qCount: number;
  exCount: number;
}
export interface Subject {
  id: string;
  title: string;
  level: '初業' | '高業';
  chapters: Chapter[];
}
export interface PageRef {
  id: string;
  title: string;
}
export interface Catalog {
  subjects: Subject[];
  pages: PageRef[];
}

export interface Question {
  id: string; // 固定題號：章節檔路徑:題號（與舊版網站相同，記錄可直接沿用）
  label: string;
  stem: string;
  stemTable?: string[][];
  figure?: string;
  opts: string[];
  ans: number; // 1~4
  why: string;
  calc: boolean;
  sec?: { n: number; title: string };
  cat?: string;
  doubt?: string; // 有疑慮（書上矛盾、照片看不清…）的原因；預設仍在題庫內，可單獨篩出
}
export interface ExampleItem {
  label: string;
  stem: string;
  stemTable?: string[][];
  ans: string;
}
export interface ChapterData {
  id: string;
  oldKey: string;
  items: Question[];
  examples: ExampleItem[];
}

/** 題目在畫面上用的資訊（含所屬科目、章節） */
export interface PoolItem {
  q: Question;
  subjectId: string;
  subjectTitle: string;
  chapterId: string;
  chapterTitle: string;
  oldKey: string;
  level: '初業' | '高業';
}

export interface QRecord {
  w: number; // 答錯次數
  s: number; // 目前連續答對次數
  grad: boolean; // 已學會
  star: boolean;
  last: number;
  ts: number; // 最後更新時間（合併用）
  note: string;
  fix: string;
  level: string;
}
export type Records = Record<string, QRecord>;
