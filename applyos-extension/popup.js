const MAX_IDLE_TIME  = 2 * 60 * 60 * 1000;
const MAX_TOTAL_TIME = 6 * 60 * 60 * 1000;

function renderStatus(res, statusEl, rearmBtn) {
  if (!res.profile) {
    statusEl.innerHTML = "⚠️ No profile cached.<br/>Visit your Dashboard to sync your data.";
    statusEl.style.color = "#FFcc00";
    rearmBtn.disabled = true;
    return;
  }

  const now = Date.now();
  const idleTime  = now - (res.lastUsedAt || 0);
  const totalTime = now - (res.updatedAt  || 0);
  const expired   = idleTime > MAX_IDLE_TIME || totalTime > MAX_TOTAL_TIME;

  if (expired) {
    const idleMin = Math.floor(idleTime / 60000);
    statusEl.innerHTML = `🔒 Session Expired.<br/>Idle for ${idleMin}m. Click Re-arm to continue.`;
    statusEl.style.color = "#f85149";
    rearmBtn.disabled = false;
  } else {
    const remaining = Math.floor((MAX_IDLE_TIME - idleTime) / 60000);
    statusEl.innerHTML = `✅ Profile active & secured.<br/>Session expires in ${remaining}m unless used.`;
    statusEl.style.color = "#3fb950";
    rearmBtn.disabled = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const toggle   = document.getElementById("autofill-toggle");
  const statusEl = document.getElementById("profile-status");
  const rearmBtn = document.getElementById("rearm-btn");

  // Auto-refresh lastUsedAt on popup open — user is clearly present
  const popupOpenedAt = Date.now();
  chrome.storage.local.get(["profile", "updatedAt", "lastUsedAt", "autoFillEnabled"], (res) => {
    toggle.checked = res.autoFillEnabled !== false;

    if (res.profile) {
      chrome.storage.local.set({ lastUsedAt: popupOpenedAt });
      res.lastUsedAt = popupOpenedAt; // update local copy for status render
    }

    renderStatus(res, statusEl, rearmBtn);
  });

  // Re-arm button — resets both idle and hard-cap clocks
  rearmBtn.addEventListener("click", () => {
    const now = Date.now();
    chrome.storage.local.set({ lastUsedAt: now, updatedAt: now }, () => {
      rearmBtn.textContent = "Re-armed ✓";
      rearmBtn.disabled = true;
      setTimeout(() => {
        rearmBtn.textContent = "Re-arm Session";
        rearmBtn.disabled = false;
      }, 2000);
      chrome.storage.local.get(["profile", "updatedAt", "lastUsedAt", "autoFillEnabled"], (res) => {
        renderStatus(res, statusEl, rearmBtn);
      });
    });
  });

  // Toggle switch
  toggle.addEventListener("change", (e) => {
    chrome.storage.local.set({ autoFillEnabled: e.target.checked });
  });
});
