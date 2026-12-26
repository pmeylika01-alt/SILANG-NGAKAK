/**
 * Konfigurasi Firebase untuk Sinkronisasi Multi-Device (Opsional).
 *
 * Biarkan kosong untuk langsung bermain menggunakan Mode Lokal / WebSocket / BroadcastChannel
 * tanpa perlu setup kredensial tambahan.
 *
 * Jika ingin menghubungkan Firebase Firestore milik sendiri:
 * 1. Isi kredensial web app dari Firebase Console di bawah ini (atau lewat env VITE_FIREBASE_*).
 * 2. Pastikan Firestore aktif dengan aturan akses room yang sesuai.
 */
export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId &&
      !firebaseConfig.apiKey.includes('YOUR_'),
  );
}
