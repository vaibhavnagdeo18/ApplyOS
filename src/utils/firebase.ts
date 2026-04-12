/**
 * Firebase client-side init + auth helpers.
 * The config values are public client-side keys — safe to include in source.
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
  apiKey:            "AIzaSyBetE1v7W6-BdLqkccGkzq3BbcqH8toW9g",
  authDomain:        "tinyfish-f5fd9.firebaseapp.com",
  projectId:         "tinyfish-f5fd9",
  storageBucket:     "tinyfish-f5fd9.firebasestorage.app",
  messagingSenderId: "65546226721",
  appId:             "1:65546226721:web:88d330c6fd9fdbd11e2760",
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
