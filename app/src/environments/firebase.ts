// Firebase 網頁設定（fin-cert-vault 專案）。這是公開的用戶端設定，不是密鑰；
// 安全性靠 Firestore 規則（firestore.rules）與 Authentication 的已授權網域。
export const firebaseConfig = {
  apiKey: 'AIzaSyDylKwP4hoZ93nlEy3youn41Gud4YmfUY0',
  authDomain: 'fin-cert-vault.firebaseapp.com',
  projectId: 'fin-cert-vault',
  storageBucket: 'fin-cert-vault.firebasestorage.app',
  messagingSenderId: '754486976720',
  appId: '1:754486976720:web:8a986a797ae01bbadafed5',
  measurementId: 'G-G2S3S3THHV',
};

export const firebaseReady = !!firebaseConfig.apiKey && !!firebaseConfig.projectId;
