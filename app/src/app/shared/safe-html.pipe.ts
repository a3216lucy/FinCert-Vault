import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/** 題庫與講解是自己整理的內容，直接當 HTML 顯示 */
@Pipe({ name: 'safeHtml', standalone: true })
export class SafeHtmlPipe implements PipeTransform {
  constructor(private s: DomSanitizer) {}
  transform(v: string | null | undefined): SafeHtml {
    return this.s.bypassSecurityTrustHtml(v ?? '');
  }
}
