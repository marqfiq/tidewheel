const env = import.meta.env;

export const useEmulators = env.VITE_USE_FIREBASE_EMULATORS === 'true';
const apiKey = (env.VITE_FIREBASE_API_KEY || '').trim();
const projectId = (env.VITE_FIREBASE_PROJECT_ID || '').trim();

/** Firebase is used when real web-app config is present, or when running against emulators. */
export const firebaseEnabled = (Boolean(apiKey) && Boolean(projectId)) || useEmulators;

const pid = projectId || 'demo-tidewheel';
export const firebaseConfig = {
  apiKey: apiKey || 'demo-tidewheel-key',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${pid}.firebaseapp.com`,
  projectId: pid,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || `${pid}.appspot.com`,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '0',
  appId: env.VITE_FIREBASE_APP_ID || '1:0:web:0',
  databaseURL:
    env.VITE_FIREBASE_DATABASE_URL ||
    (useEmulators ? `http://127.0.0.1:9000/?ns=${pid}-default-rtdb` : `https://${pid}-default-rtdb.firebaseio.com`),
};
