import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;

export function getFirebaseAuthClient(): Auth | null {
  if (!firebaseConfig?.apiKey || !firebaseConfig?.projectId) {
    return null;
  }
  if (!cachedApp) {
    cachedApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  }
  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
    cachedAuth.useDeviceLanguage();
  }
  return cachedAuth;
}

export async function signInWithFirebaseGooglePopup(): Promise<{
  idToken: string;
  displayName: string;
  email: string;
  photoURL: string | null;
}> {
  const auth = getFirebaseAuthClient();
  if (!auth) {
    throw new Error('ระบบ Google Login ยังไม่พร้อมใช้งาน');
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  const idToken = await cred.user.getIdToken(true);
  return {
    idToken,
    displayName: cred.user.displayName || cred.user.email?.split('@')[0] || 'PRIZE',
    email: cred.user.email || '',
    photoURL: cred.user.photoURL,
  };
}

export async function signOutFirebaseClient(): Promise<void> {
  if (!cachedAuth) return;
  try {
    await signOut(cachedAuth);
  } catch {
    // Ignore Firebase client signout errors
  }
}
