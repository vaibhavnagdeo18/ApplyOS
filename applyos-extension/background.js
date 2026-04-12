/**
 * background.js (Secure Storage Worker)
 * Sanitizes profiles, enforces schema, and manages initialization.
 */

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["autoFillEnabled"], (res) => {
    if (res.autoFillEnabled === undefined) {
      chrome.storage.local.set({ autoFillEnabled: true });
    }
  });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "SYNC_PROFILE") {
    console.log("[ApplyOS Background] Evaluating SYNC_PROFILE payload...");
    
    const rawProfile = message.profile || {};
    
    // 1. Validation (Security Part 2 & 11)
    if (!rawProfile.email || typeof rawProfile.email !== 'string' || !rawProfile.email.includes('@')) {
      console.warn("[ApplyOS Background] Rejected invalid profile: Missing or invalid email.");
      sendResponse({ success: false, error: "Invalid email" });
      return true;
    }

    if (!rawProfile.name || typeof rawProfile.name !== 'string') {
      console.warn("[ApplyOS Background] Rejected invalid profile: Missing name.");
      sendResponse({ success: false, error: "Invalid name" });
      return true;
    }

    // 2. Data Structure (Parts 1 & 2 - backend is source of truth)
    const secureProfile = {
      name: rawProfile.name.trim(),
      email: rawProfile.email.trim(),
      phone: (rawProfile.phone || "").toString().trim(),
      resume_url: (rawProfile.resume_url || "").toString().trim(),
    };

    const now = Date.now();

    // 3. Store top-level keys in local sandbox
    chrome.storage.local.set({ 
      profile: secureProfile,
      updatedAt: now,
      lastUsedAt: now
    }, () => {
      console.log("[ApplyOS Background] Profile permanently synced and secured:", secureProfile);
      sendResponse({ success: true });
    });
    
    return true; // Keep channel open for async response
  }
});
