/**
 * content-web.js (Secure Sync Bridge)
 * Injected into the ApplyOS frontend (localhost or proper domain).
 * Listens for window.postMessage from the React app and forwards to background.js
 */

const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "https://applyos.com"
];

// Production Regex fallback checking
function isValidOrigin(origin) {
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  if (/^https:\/\/([a-zA-Z0-9-]+\.)?applyos\.com$/.test(origin)) return true;
  return false;
}

window.addEventListener("message", (event) => {
  // 1. Strict origin validation (Security Part 1)
  if (!isValidOrigin(event.origin)) {
    return;
  }

  // 2. Only allow explicit SYNC_PROFILE events
  if (event.data && event.data.type === "SYNC_PROFILE") {
    console.log("[ApplyOS Extension] Securely intercepted SYNC_PROFILE from", event.origin);

    // 3. Acknowledge receipt to the React app (used for extension detection)
    window.postMessage({ type: "SYNC_PROFILE_ACK" }, "*");

    // 4. Skip probe messages — only forward real profiles
    const profile = event.data.profile || {};
    if (profile.name === "_probe_") return;

    // 5. Forward the payload safely to the background script (fire-and-forget — no response needed)
    try {
      chrome.runtime.sendMessage({ type: "SYNC_PROFILE", profile });
    } catch (e) {
      console.warn("[ApplyOS Extension] Could not reach background script:", e.message);
    }
  }
});
