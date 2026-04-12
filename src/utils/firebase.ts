/**
 * Firebase client-side init + auth helpers.
 * Config is read from VITE_FIREBASE_* environment variables.
 * These are public client-side identifiers — not secrets — but kept in env
 * vars to avoid false positives from secret scanners.
 */
import { initializeApp, getApps } from "firebase/app"
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth"

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY as string,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID as string,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID as string,
}

// Guard against double-init in HMR environments
const app  = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
export const auth = getAuth(app)

const provider = new GoogleAuthProvider()
provider.setCustomParameters({ prompt: "select_account" })

/** Sign in via Google popup. Throws on failure. */
export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, provider)
  return result.user
}

/** Sign out the current user. */
export async function signOut(): Promise<void> {
  await fbSignOut(auth)
}

/**
 * Returns the Authorization header for API calls.
 * Falls back to empty object if not signed in (dev mode / public endpoints).
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser
  if (!user) return {}
  const token = await user.getIdToken()
  return { Authorization: `Bearer ${token}` }
}

/** Returns the current user's UID, or "anonymous". */
export function getCurrentUid(): string {
  return auth.currentUser?.uid ?? "anonymous"
}

export { onAuthStateChanged }
export type { User }
