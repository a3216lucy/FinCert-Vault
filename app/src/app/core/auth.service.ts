import { Injectable, NgZone } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { GoogleAuthProvider, User, getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import { firebaseReady, getFb } from './firebase';

/** Google 登入（網站自己的 Firebase 專案） */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly enabled = firebaseReady;
  readonly user$ = new BehaviorSubject<User | null>(null);
  readonly ready$ = new BehaviorSubject<boolean>(false);
  error = '';

  constructor(private zone: NgZone) {
    const fb = getFb();
    if (!fb) {
      this.ready$.next(true);
      return;
    }
    onAuthStateChanged(fb.auth, (u) => {
      this.zone.run(() => {
        this.user$.next(u);
        this.ready$.next(true);
      });
    });
    // 手機用「轉址登入」回來時，取得結果
    getRedirectResult(fb.auth).catch((e) => {
      this.zone.run(() => (this.error = this.msg(e)));
    });
  }

  get user(): User | null {
    return this.user$.value;
  }

  async login(): Promise<void> {
    const fb = getFb();
    if (!fb) return;
    this.error = '';
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(fb.auth, provider);
    } catch (e: any) {
      if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(fb.auth, provider);
      } else if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') {
        this.zone.run(() => (this.error = this.msg(e)));
      }
    }
  }

  async logout(): Promise<void> {
    const fb = getFb();
    if (fb) await signOut(fb.auth);
  }

  private msg(e: any): string {
    if (e?.code === 'auth/unauthorized-domain') return '這個網址還沒加進 Firebase 的「已授權網域」';
    return e?.message || '登入失敗';
  }
}
