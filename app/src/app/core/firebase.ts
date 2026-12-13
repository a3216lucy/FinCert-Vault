import { FirebaseApp, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';
import { firebaseConfig, firebaseReady } from '../../environments/firebase';

export { firebaseReady };

let _app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;

/** 設定填好才會初始化（還沒填就整個同步功能關閉，網站其他功能照常） */
export function getFb(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  if (!firebaseReady) return null;
  if (!_app) {
    _app = initializeApp(firebaseConfig);
    _auth = getAuth(_app);
    _db = getFirestore(_app);
  }
  return { app: _app, auth: _auth as Auth, db: _db as Firestore };
}
