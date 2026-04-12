/**
 * content.js — ApplyOS Browser Agent
 * JobRight-level autofill engine:
 *  - Universal field-type detector (label + name + id + aria + placeholder)
 *  - Native input setter (React / Angular / Vue bypass)
 *  - SPA navigation detection (pushState / replaceState / popstate)
 *  - MutationObserver for multi-step forms (LinkedIn Easy Apply, Workday)
 *  - Platform handlers: LinkedIn, Workday, Greenhouse, Internshala, Generic
 *  - Select / dropdown support
 *  - Session TTL, rate-limit, duplicate guard, retry + crash recovery
 */

(() => {
  // ─── Duplicate guard ──────────────────────────────────────────────────────
  if (window.APPLYOS_RAN) return;
  window.APPLYOS_RAN = true;
  window.addEventListener("beforeunload", () => { window.APPLYOS_RAN = false; });

  // ─── Constants ────────────────────────────────────────────────────────────
  const MAX_IDLE_TIME  = 2 * 60 * 60 * 1000;
  const MAX_TOTAL_TIME = 6 * 60 * 60 * 1000;
  const COOLDOWN       = 3000;
  const MAX_RETRIES    = 2;
  const delay          = ms => new Promise(r => setTimeout(r, ms));

  let retryCount       = 0;
  let fieldsFilledCount = 0;
  let lastUrl          = location.href;
  let spaRunScheduled  = false;
  let multiStepObserver = null;

  // ─── Overlay UI ───────────────────────────────────────────────────────────
  function showOverlay(state) {
    let ov = document.getElementById("applyos-overlay-ui");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "applyos-overlay-ui";
      ov.style.cssText = `
        position:fixed; bottom:20px; right:20px;
        background:#0a0a0b; border:1px solid rgba(255,90,31,0.3);
        box-shadow:0 8px 32px rgba(0,0,0,0.4),0 0 0 1px rgba(255,255,255,0.05);
        color:#fff; padding:14px 18px; border-radius:12px;
        font-family:-apple-system,system-ui,sans-serif; font-size:13px; z-index:9999999;
        display:flex; align-items:center; gap:12px;
        transition:all 0.4s cubic-bezier(0.16,1,0.3,1);
        backdrop-filter:blur(8px);
      `;
      document.body.appendChild(ov);

      if (!document.getElementById("applyos-styles")) {
        const st = document.createElement("style");
        st.id = "applyos-styles";
        st.innerHTML = `
          @keyframes applyos-spin { 100%{transform:rotate(360deg)} }
          .applyos-check { position:absolute;color:#10b981;font-weight:bold;font-size:14px;
            pointer-events:none;z-index:100000;transition:opacity 0.5s; }
        `;
        document.head.appendChild(st);
      }
    }

    const set = (icon, title, color, sub, spin = false) => {
      ov.innerHTML = `
        <div style="height:32px;width:32px;display:flex;align-items:center;justify-content:center;
          background:${color}15;border-radius:8px;flex-shrink:0;">
          <span style="color:${color};font-size:18px;${spin ? "animation:applyos-spin 2s linear infinite;" : ""}">${icon}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:2px;">
          <span style="font-weight:600;color:#fff;font-size:14px;">${title}</span>
          <span style="color:#a1a1aa;font-size:12px;">${sub}</span>
        </div>`;
    };

    switch (state) {
      case "LOADING":    set("⚙️", "Agent Initializing",  "#FF5A1F", "Detecting page structure...",       true);  break;
      case "ACTIVE":     set("⚙️", "Agent Active",        "#FF5A1F", "Filling your details...",           true);  break;
      case "RETRYING":   set("⚠️", "Retrying...",         "#f59e0b", "Attempting recovery...");                   break;
      case "EXPIRED":    set("🔒", "Session Expired",     "#f43f5e", "Open the extension popup → Re-arm."); break;
      case "FAILED":     set("❌", "Autofill Failed",     "#f43f5e", "Please review and fill manually.");  break;
      case "DISABLED":   set("⏸️", "Agent Paused",        "#71717a", "Enable Smart Auto-fill in popup."); break;
      case "NO_FIELDS":  set("❓", "No Fields Found",     "#71717a", "No fillable fields detected here."); break;
      case "NO_PROFILE": set("⚠️", "Profile Not Synced", "#f59e0b", "Visit your ApplyOS dashboard to sync."); break;
      case "SUCCESS":
        set("✅", "Successfully Filled", "#10b981", `Filled ${fieldsFilledCount} field(s) · Review below.`);
        setTimeout(() => {
          ov.style.opacity = "0";
          ov.style.transform = "translateY(20px)";
          setTimeout(() => ov.remove(), 500);
        }, 3500);
        break;
    }
  }

  // ─── Native setters — bypass React / Angular / Vue controlled inputs ──────
  const nativeInputSetter    = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,    "value")?.set;
  const nativeTextareaSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;

  function setInputValue(el, value) {
    if (!el || !value) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus();
    const originalShadow = el.style.boxShadow;
    const setter = el.tagName === "TEXTAREA" ? nativeTextareaSetter : nativeInputSetter;
    if (setter) setter.call(el, value); else el.value = value;
    ["input", "change"].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));
    ["keydown", "keyup"].forEach(t => el.dispatchEvent(new KeyboardEvent(t, { bubbles: true })));
    el.blur();

    el.style.border     = "2px solid #10b981";
    el.style.boxShadow  = "0 0 8px rgba(16,185,129,0.3)";
    el.dataset.applyosFilled = "true";
    fieldsFilledCount++;

    const rect  = el.getBoundingClientRect();
    const check = document.createElement("div");
    check.className  = "applyos-check";
    check.innerText  = "✓";
    check.style.top  = `${window.scrollY + rect.top + rect.height / 2 - 10}px`;
    check.style.left = `${window.scrollX + rect.right + 8}px`;
    document.body.appendChild(check);
    setTimeout(() => {
      el.style.border     = "2px solid #FF5A1F";
      el.style.boxShadow  = originalShadow;
      check.style.opacity = "0";
      setTimeout(() => check.remove(), 500);
    }, 1200);
  }

  function setSelectValue(el, value) {
    if (!el || !value) return;
    const lv = value.toLowerCase();
    for (const opt of el.options) {
      if (opt.text.toLowerCase().includes(lv) || opt.value.toLowerCase().includes(lv)) {
        el.value = opt.value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
        el.dataset.applyosFilled = "true";
        fieldsFilledCount++;
        el.style.border = "2px solid #10b981";
        break;
      }
    }
  }

  // ─── Universal field-type detector ───────────────────────────────────────
  const FIELD_PATTERNS = {
    first_name:   [/first[\s_-]?name/i, /fname/i, /given[\s_-]?name/i, /\bfirst\b/i],
    last_name:    [/last[\s_-]?name/i, /lname/i, /surname/i, /family[\s_-]?name/i, /\blast\b/i],
    full_name:    [/full[\s_-]?name/i, /your[\s_-]?name/i, /candidate[\s_-]?name/i, /applicant[\s_-]?name/i, /\bname\b/i],
    email:        [/e[\s_-]?mail/i, /email/i],
    phone:        [/phone/i, /mobile/i, /cell/i, /contact[\s_-]?no/i, /\btel\b/i, /whatsapp/i],
    city:         [/\bcity\b/i, /current[\s_-]?city/i, /\blocation\b/i, /\btown\b/i],
    state:        [/\bstate\b/i, /province/i, /\bregion\b/i],
    country:      [/\bcountry\b/i, /nation/i],
    linkedin:     [/linkedin/i, /linked[\s_-]?in/i],
    github:       [/github/i, /git[\s_-]?hub/i],
    portfolio:    [/portfolio/i, /\bwebsite\b/i, /personal[\s_-]?site/i, /\bblog\b/i],
    college:      [/college/i, /university/i, /institution/i, /\bschool\b/i, /institute/i],
    degree:       [/\bdegree\b/i, /qualification/i, /graduation[\s_-]?course/i],
    grad_year:    [/graduation[\s_-]?year/i, /pass[\s_-]?out/i, /\bbatch\b/i, /grad[\s_-]?year/i],
    cgpa:         [/\bcgpa\b/i, /\bgpa\b/i, /\bgrade\b/i, /percentage/i, /\bmarks\b/i],
    experience:   [/experience/i, /years[\s_-]?of[\s_-]?exp/i, /work[\s_-]?exp/i],
    cover_letter: [/cover[\s_-]?letter/i, /why[\s_-]?apply/i, /motivation/i, /personal[\s_-]?statement/i],
  };

  function readSignals(el) {
    // Gather every human-readable label signal attached to this element
    const labelById = el.id ? document.querySelector(`label[for="${el.id}"]`)?.textContent : "";
    const labelWrapped = el.closest("label")?.textContent;
    const prevLabel = el.previousElementSibling?.tagName === "LABEL"
      ? el.previousElementSibling.textContent
      : el.parentElement?.previousElementSibling?.textContent;
    const ariaLabel = el.getAttribute("aria-label");
    const ariaLabelledBy = el.getAttribute("aria-labelledby")
      ? document.getElementById(el.getAttribute("aria-labelledby"))?.textContent
      : "";
    const nearestLabel = el.closest(".form-group, .field-group, .input-group, [class*='field'], [class*='form']")
      ?.querySelector("label")?.textContent;
    return [el.name, el.id, el.placeholder, ariaLabel, ariaLabelledBy,
            labelById, labelWrapped, prevLabel, nearestLabel]
      .filter(Boolean).join(" ");
  }

  function getFieldType(el) {
    if (el.type === "email") return "email";
    if (el.type === "tel")   return "phone";
    if (el.type === "url")   return "portfolio";
    const signals = readSignals(el);
    for (const [type, patterns] of Object.entries(FIELD_PATTERNS)) {
      if (patterns.some(p => p.test(signals))) return type;
    }
    return null;
  }

  function getValueForType(type, profile) {
    const [firstName, ...rest] = (profile.name || "").split(" ");
    const lastName = rest.join(" ");
    return {
      first_name:   firstName,
      last_name:    lastName,
      full_name:    profile.name,
      email:        profile.email,
      phone:        profile.phone,
      city:         profile.city,
      state:        profile.state,
      country:      profile.country || "India",
      linkedin:     profile.linkedin,
      github:       profile.github,
      portfolio:    profile.portfolio,
      college:      profile.college,
      degree:       profile.degree,
      grad_year:    profile.graduationYear,
      cgpa:         profile.cgpa,
    }[type] || null;
  }

  // ─── Universal field filler ───────────────────────────────────────────────
  async function fillAllFields(profile) {
    const inputs = document.querySelectorAll(
      'input:not([type="hidden"]):not([type="file"]):not([type="submit"])' +
      ':not([type="button"]):not([type="checkbox"]):not([type="radio"])' +
      ':not([data-applyos-filled]), textarea:not([data-applyos-filled])'
    );
    for (const el of inputs) {
      if (el.dataset.applyosFilled) continue;
      if (!el.offsetParent && el.type !== "email") continue; // skip invisible
      const type  = getFieldType(el);
      if (!type) continue;
      const value = getValueForType(type, profile);
      if (!value) continue;
      setInputValue(el, value);
      await delay(100);
    }

    // Select / dropdown fields
    const selects = document.querySelectorAll("select:not([data-applyos-filled])");
    for (const sel of selects) {
      if (!sel.offsetParent) continue;
      const type  = getFieldType(sel);
      if (!type) continue;
      const value = getValueForType(type, profile);
      if (!value) continue;
      setSelectValue(sel, value);
      await delay(80);
    }
  }

  // ─── Resume file input highlight ─────────────────────────────────────────
  function highlightResume() {
    const fi = document.querySelector('input[type="file"]:not([data-applyos-highlighted])');
    if (!fi) return;
    const wrap = fi.parentElement;
    if (wrap) {
      wrap.style.border          = "3px dashed #FF5A1F";
      wrap.style.backgroundColor = "rgba(255,90,31,0.05)";
      wrap.style.borderRadius    = "8px";
    }
    fi.dataset.applyosHighlighted = "true";
  }

  // ─── waitForSelector ─────────────────────────────────────────────────────
  async function waitForSelector(selector, timeout = 8000) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const el = document.querySelector(selector);
      if (el) return el;
      await delay(300);
    }
    throw new Error(`Timeout: ${selector}`);
  }

  // ─── Multi-step MutationObserver ──────────────────────────────────────────
  // Watches for new form fields injected by SPA step transitions
  function attachMultiStepWatcher(profile) {
    if (multiStepObserver) multiStepObserver.disconnect();
    multiStepObserver = new MutationObserver(async mutations => {
      let hasNewInputs = false;
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches?.("input,select,textarea") ||
              node.querySelector?.("input:not([data-applyos-filled]),select:not([data-applyos-filled])")) {
            hasNewInputs = true;
            break;
          }
        }
        if (hasNewInputs) break;
      }
      if (!hasNewInputs) return;
      await delay(400); // let new step render fully
      await fillAllFields(profile);
    });
    multiStepObserver.observe(document.body, { childList: true, subtree: true });
    // Auto-disconnect after 15 min to avoid memory leaks
    setTimeout(() => multiStepObserver?.disconnect(), 15 * 60 * 1000);
  }

  // ─── Platform Handlers ────────────────────────────────────────────────────

  async function handleLinkedIn(profile) {
    showOverlay("LOADING");
    // Wait for Easy Apply modal or job application form
    try {
      await waitForSelector(
        ".jobs-easy-apply-modal .artdeco-text-input--input, " +
        ".jobs-apply-button--visible, " +
        "input[id*='easyApply'], " +
        ".artdeco-text-input--input",
        12000
      );
    } catch { return showOverlay("NO_FIELDS"); }
    showOverlay("ACTIVE");
    await fillAllFields(profile);
    attachMultiStepWatcher(profile);
    highlightResume();
  }

  async function handleWorkday(profile) {
    showOverlay("LOADING");
    try { await waitForSelector("[data-automation-id], input[data-automation-id]", 10000); }
    catch { return showOverlay("NO_FIELDS"); }
    showOverlay("ACTIVE");
    await fillAllFields(profile);
    attachMultiStepWatcher(profile);
    highlightResume();
  }

  async function handleInternshala(profile) {
    showOverlay("LOADING");
    try {
      await waitForSelector(
        ".apply-button-container input, " +
        "form.application-form input, " +
        "#cover-letter, " +
        "input[name*='name'], input[name*='email'], input[placeholder*='name' i]",
        8000
      );
    } catch { return showOverlay("NO_FIELDS"); }
    showOverlay("ACTIVE");
    await fillAllFields(profile);
    highlightResume();
  }

  async function handleGreenhouse(profile) {
    showOverlay("LOADING");
    try { await waitForSelector("#application_form, .application--section, #first_name", 8000); }
    catch { return showOverlay("NO_FIELDS"); }
    showOverlay("ACTIVE");
    await fillAllFields(profile);
    highlightResume();
  }

  async function handleLever(profile) {
    showOverlay("LOADING");
    try { await waitForSelector(".lever-apply-form, input[name='name'], input[name='email']", 8000); }
    catch { return showOverlay("NO_FIELDS"); }
    showOverlay("ACTIVE");
    await fillAllFields(profile);
    highlightResume();
  }

  async function handleGeneric(profile) {
    try { await waitForSelector("input", 3000); } catch { /* continue anyway */ }
    showOverlay("ACTIVE");
    await fillAllFields(profile);
    highlightResume();
  }

  // ─── Page guard — skip irrelevant pages ──────────────────────────────────
  function isApplicationPage() {
    const host = location.hostname;
    const path = location.pathname;
    if (host.includes("linkedin.com")) {
      return path.includes("/jobs/") ||
        !!document.querySelector(".jobs-easy-apply-modal, .jobs-apply-button");
    }
    return true;
  }

  // ─── Route to platform handler ────────────────────────────────────────────
  async function runPlatformHandler(profile) {
    const host = location.hostname;
    if      (host.includes("linkedin.com"))        await handleLinkedIn(profile);
    else if (host.includes("myworkdayjobs.com"))   await handleWorkday(profile);
    else if (host.includes("internshala.com"))     await handleInternshala(profile);
    else if (host.includes("boards.greenhouse.io"))await handleGreenhouse(profile);
    else if (host.includes("jobs.lever.co"))       await handleLever(profile);
    else                                            await handleGeneric(profile);
  }

  // ─── Pipeline ─────────────────────────────────────────────────────────────
  async function executePipeline() {
    if (!isApplicationPage()) return;

    return new Promise((resolve, reject) => {
      try {
        chrome.storage.local.get(
          ["profile", "updatedAt", "lastUsedAt", "autoFillEnabled", "meta"],
          async res => {
            try {
              const { profile, updatedAt, lastUsedAt, autoFillEnabled, meta } = res;

              if (!autoFillEnabled) return (showOverlay("DISABLED"),  resolve());
              if (!profile?.email || !profile?.name) return (showOverlay("NO_PROFILE"), resolve());

              const now = Date.now();
              if (now - (lastUsedAt || 0) > MAX_IDLE_TIME ||
                  now - (updatedAt  || 0) > MAX_TOTAL_TIME)
                return (showOverlay("EXPIRED"), resolve());

              if (now - (meta?.lastActionAt || 0) < COOLDOWN) return resolve();

              chrome.storage.local.set({ lastUsedAt: now, meta: { lastActionAt: now } });

              fieldsFilledCount = 0;
              await runPlatformHandler(profile);

              setTimeout(() => {
                fieldsFilledCount > 0 ? showOverlay("SUCCESS") : showOverlay("NO_FIELDS");
                resolve();
              }, 1500);

            } catch (e) { reject(e); }
          }
        );
      } catch { resolve(); } // Extension context invalidated — silent exit
    });
  }

  async function safeRun() {
    try {
      await executePipeline();
    } catch (e) {
      console.error("[ApplyOS] Crash:", e);
      if (retryCount < MAX_RETRIES) {
        retryCount++;
        showOverlay("RETRYING");
        setTimeout(safeRun, 2500 * retryCount);
      } else {
        showOverlay("FAILED");
      }
    }
  }

  // ─── SPA navigation detection ─────────────────────────────────────────────
  // Many job sites (LinkedIn, Wellfound) navigate without full page reloads.
  // We intercept history API mutations to re-trigger the agent on each new URL.
  (function patchHistory() {
    const wrap = fn => function (...args) {
      fn.apply(history, args);
      onUrlChange();
    };
    history.pushState    = wrap(history.pushState);
    history.replaceState = wrap(history.replaceState);
    window.addEventListener("popstate", onUrlChange);
  })();

  function onUrlChange() {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    if (spaRunScheduled) return;
    spaRunScheduled = true;
    setTimeout(() => {
      spaRunScheduled = false;
      // Reset state so the new page gets a fresh run
      window.APPLYOS_RAN = false;
      window.APPLYOS_RAN = true;
      fieldsFilledCount  = 0;
      retryCount         = 0;
      multiStepObserver?.disconnect();
      multiStepObserver  = null;
      safeRun();
    }, 800); // wait for SPA to render the new page
  }

  // ─── Storage change listener ──────────────────────────────────────────────
  try {
    chrome.storage.onChanged.addListener((changes, ns) => {
      if (ns === "local" && (changes.profile || changes.autoFillEnabled)) {
        retryCount = 0;
        safeRun();
      }
    });
  } catch { /* context invalidated */ }

  // ─── Initial run ─────────────────────────────────────────────────────────
  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", safeRun);
  } else {
    safeRun();
  }

})();
