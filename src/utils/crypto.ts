/**
 * AES-256-GCM credential vault using the Web Crypto API.
 * Key derivation: PBKDF2-SHA256, 200,000 iterations.
 * Storage format (base64): salt[16] | iv[12] | ciphertext[...]
 *
 * Security properties:
 *  - 256-bit symmetric key derived via PBKDF2 (brute-force resistant)
 *  - Unique salt + IV per encryption (no two ciphertexts are identical)
 *  - GCM provides authenticated encryption (tamper detection built-in)
 *  - Wrong PIN → decryption throws, never silently returns garbage
 */

const ITERATIONS = 200_000
const SALT_LEN = 16
const IV_LEN = 12

async function deriveKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"]
  )
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as unknown as ArrayBuffer, iterations: ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  )
}

/** Encrypt a JSON-serializable object with a user PIN. Returns a base64 blob. */
export async function encryptWithPin(data: object, pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LEN))
  const iv = crypto.getRandomValues(new Uint8Array(IV_LEN))
  const key = await deriveKey(pin, salt)
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(data))
  )
  const buf = new Uint8Array(SALT_LEN + IV_LEN + ciphertext.byteLength)
  buf.set(salt, 0)
  buf.set(iv, SALT_LEN)
  buf.set(new Uint8Array(ciphertext), SALT_LEN + IV_LEN)
  return btoa(String.fromCharCode(...buf))
}

/**
 * Decrypt a base64 vault blob with a PIN.
 * Throws if PIN is wrong or blob is corrupted.
 */
export async function decryptWithPin(encoded: string, pin: string): Promise<object> {
  const buf = Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
  const salt = buf.slice(0, SALT_LEN)
  const iv = buf.slice(SALT_LEN, SALT_LEN + IV_LEN)
  const ciphertext = buf.slice(SALT_LEN + IV_LEN)
  const key = await deriveKey(pin, salt)
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  )
  return JSON.parse(new TextDecoder().decode(plaintext))
}

/**
 * Returns true if the stored credentials value is an encrypted vault blob,
 * false if it is plaintext JSON (legacy unencrypted).
 */
export function isVaultEncrypted(val: string | null): boolean {
  if (!val) return false
  try {
    JSON.parse(val)
    return false // valid JSON → not encrypted
  } catch {
    try {
      return atob(val).length > 0 && val.length > 60
    } catch {
      return false
    }
  }
}
