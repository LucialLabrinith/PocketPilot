import virtualFirebaseConfig from 'virtual:firebase-config';

export interface FirebaseAppConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId: string;
  oAuthClientId: string;
  recaptchaSiteKey: string;
}

const env = typeof import.meta !== 'undefined' ? import.meta.env : ({} as Record<string, string | undefined>);

export const firebaseConfig: FirebaseAppConfig = {
  projectId: virtualFirebaseConfig?.projectId || env.VITE_FIREBASE_PROJECT_ID || '',
  appId: virtualFirebaseConfig?.appId || env.VITE_FIREBASE_APP_ID || '',
  apiKey: virtualFirebaseConfig?.apiKey || env.VITE_FIREBASE_API_KEY || '',
  authDomain: virtualFirebaseConfig?.authDomain || env.VITE_FIREBASE_AUTH_DOMAIN || '',
  storageBucket: virtualFirebaseConfig?.storageBucket || env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: virtualFirebaseConfig?.messagingSenderId || env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  measurementId: virtualFirebaseConfig?.measurementId || env.VITE_FIREBASE_MEASUREMENT_ID || '',
  oAuthClientId: virtualFirebaseConfig?.oAuthClientId || env.VITE_GOOGLE_CLIENT_ID || '',
  recaptchaSiteKey: virtualFirebaseConfig?.recaptchaSiteKey || '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId
);

export default firebaseConfig;
