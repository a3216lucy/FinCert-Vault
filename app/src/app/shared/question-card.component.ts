import { Component, EventEmitter, Input, Output } from '@angular/core';
import { PoolItem } from '../core/models';
import { RecordService } from '../core/record.service';
import { SafeHtmlPipe } from './safe-html.pipe';

/** 一題：題目、選項、收藏星號、答完後的解析（樣式沿用原本網站的 .q-item） */
@Component({
  selector: 'app-question-card',
  standalone: true,
  imports: [SafeHtmlPipe],
  template: `
    <div class="q-item" [class.answered]="answered" [class.current]="true">
      <button type="button" class="q-star" [class.on]="starOn" (click)="toggleStar()" [title]="starOn ? '取消收藏' : '收藏這題'">
        {{ starOn ? '★' : '☆' }}
      </button>
      <p class="qno">
        @if (index !== null) {
          <span class="qn-idx">第 {{ index + 1 }} 題</span>
        }
        <span class="qn-src">{{ item.subjectTitle }} · {{ item.chapterTitle }} · {{ item.q.label }}</span>
        @if (item.q.doubt) {
          <span class="doubt-chip" title="這題有疑慮，答完看解析下方說明">待確認</span>
        }
      </p>
      <p class="qtext" [innerHTML]="item.q.stem | safeHtml"></p>
      @if (item.q.stemTable; as t) {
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
      @if (item.q.figure) {
        <div class="diagram-card" [innerHTML]="item.q.figure | safeHtml"></div>
      }
      <div class="opts">
        @for (o of item.q.opts; track $index) {
          <div
            class="opt"
            [class.right]="answered && item.q.ans === $index + 1"
            [class.picked]="picked === $index + 1"
            (click)="onPick($index + 1)"
          >
            <span [innerHTML]="letters[$index] + '．' + o | safeHtml"></span>
          </div>
        }
      </div>
      @if (answered) {
        <p class="why"><strong>解析：</strong><span [innerHTML]="item.q.why | safeHtml"></span></p>
        @if (item.q.doubt) {
          <p class="doubt">{{ item.q.doubt }}</p>
        }
      }
    </div>
  `,
})
export class QuestionCardComponent {
  @Input({ required: true }) item!: PoolItem;
  @Input() index: number | null = null;
  @Input() picked = 0;
  @Input() answered = false;
  @Output() pick = new EventEmitter<number>();
  letters = ['A', 'B', 'C', 'D', 'E'];

  constructor(private rec: RecordService) {}

  get starOn(): boolean {
    return this.rec.isStar(this.item.q.id);
  }
  toggleStar(): void {
    this.rec.toggleStar(this.item.q.id, this.item.level);
  }
  onPick(i: number): void {
    this.pick.emit(i);
  }
}
