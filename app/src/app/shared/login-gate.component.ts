import { AsyncPipe } from '@angular/common';
import { Component } from '@angular/core';
import { AuthService } from '../core/auth.service';

/** 做題相關頁面的登入門檻：沒登入就不能做題，記錄一定存在雲端 */
@Component({
  selector: 'app-login-gate',
  standalone: true,
  imports: [AsyncPipe],
  template: `
    @if (!auth.enabled || (auth.user$ | async)) {
      <ng-content />
    } @else if (auth.ready$ | async) {
      <main>
        <section class="unit login-gate">
          <h2>請先登入</h2>
          <p>登入後才能做題，作答記錄會自動存到雲端。</p>
          <button type="button" class="tool-btn" (click)="auth.login()">Google 登入</button>
          @if (auth.error) {
            <p class="tool-hint bk-warn">{{ auth.error }}</p>
          }
        </section>
      </main>
    }
  `,
})
export class LoginGateComponent {
  constructor(public auth: AuthService) {}
}
