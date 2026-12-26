/**
 * Returns the active OOP UnifiedHubPopup instance from window.gameEngine.
 * @returns {UnifiedHubPopup|null} Active UnifiedHubPopup instance or null.
 */
const getActiveHubPopup = () => {
  if (window.gameEngine && window.gameEngine.hubPopup) { return window.gameEngine.hubPopup; }
  return null;
};
/**
 * Returns the active OOP MarketPopup instance from window.gameEngine.
 * @returns {MarketPopup|null} Active MarketPopup instance or null.
 */
const getActiveMarketPopup = () => {
  if (window.gameEngine && window.gameEngine.marketPopup) { return window.gameEngine.marketPopup; }
  return null;
};
/**
 * Returns the active OOP SkillUpgradePopup instance from window.gameEngine.
 * @returns {SkillUpgradePopup|null} Active SkillUpgradePopup instance or null.
 */
const getActiveSkillPopup = () => {
  if (window.gameEngine && window.gameEngine.skillPopup) { return window.gameEngine.skillPopup; }
  return null;
};

/**
 * Switches the open unified glass hub to the selected tab ("market" or "skills").
 * @param {string} tab - Target tab key.
 * @returns {void}
 */
const switchHubTab = (tab) => {
  const hub = getActiveHubPopup();
  if (hub) { hub.switchTab(tab); }
};

/**
 * Closes the unified glass hub overlay and resets lastFrameTime = 0 via BaseOverlayPopup.
 * @returns {void}
 */
const closeHubOverlay = () => {
  const hub = getActiveHubPopup();
  if (hub) { hub.closePopup(); }
};

/**
 * Closes the unified glass hub overlay when clicking directly on the outer backdrop.
 * @param {Event} event - Click or tap event.
 * @returns {void}
 */
const handleHubBackdropClick = (event) => {
  if (event && event.target === event.currentTarget) { closeHubOverlay(); }
};

/**
 * Toggles the Marketplace tab ([B]) via the OOP UnifiedHubPopup.
 * @returns {void}
 */
const toggleMarketOverlay = () => {
  const popup = getActiveMarketPopup();
  if (popup) { popup.togglePopup(); }
};

/**
 * Closes the unified glass hub via the backwards-compatible market bridge.
 * @returns {void}
 */
const closeMarketOverlay = () => {
  closeHubOverlay();
};

/**
 * Forwards a purchase click in the MARKET section to MarketPopup.buyItem.
 * @param {string} itemId - Offer ID.
 * @param {string} currency - Payment currency ("coins" or "bottles").
 * @returns {void}
 */
const buyMarketItem = (itemId, currency) => {
  const popup = getActiveMarketPopup();
  if (popup) { popup.buyItem(itemId, currency); }
};

/**
 * Toggles the Skill Upgrades tab ([U]) via the OOP UnifiedHubPopup.
 * @returns {void}
 */
const toggleSkillOverlay = () => {
  const popup = getActiveSkillPopup();
  if (popup) { popup.togglePopup(); }
};

/**
 * Closes the unified glass hub via the backwards-compatible skill bridge.
 * @returns {void}
 */
const closeSkillOverlay = () => {
  closeHubOverlay();
};

/**
 * Forwards a +1 SKILL click to SkillUpgradePopup.upgradeSkill.
 * @param {string} upgradeId - Specialization ID.
 * @returns {void}
 */
const spendSkillUpgrade = (upgradeId) => {
  const popup = getActiveSkillPopup();
  if (popup) { popup.upgradeSkill(upgradeId); }
};

/**
 * Checks whether a KeyboardEvent code matches the user's bound Buy / Sharky Hub key (MAIN or ALT).
 * @param {string} code - KeyboardEvent code string.
 * @returns {boolean} True when the code triggers or closes the Sharky Hub.
 */
const isMarketActionKey = (code) => {
  if (!code || code === "Escape") { return false; }
  if (typeof getKeyBindingCode !== "function") { return code === "KeyB"; }
  const mainCode = getKeyBindingCode("market", "main") || "KeyB";
  const altCode = getKeyBindingCode("market", "alt") || "";
  return code === mainCode || (altCode.length > 0 && code === altCode);
};

/**
 * Synchronizes the Sharky Hub HUD key badge and Continue button label with the user's Buy key.
 * @returns {void}
 */
const syncHubKeyLabelsDom = () => {
  let mainLabel = "B";
  let altLabel = "";
  if (typeof getKeyBindingCode === "function" && typeof formatKeyCodeLabel === "function") {
    mainLabel = formatKeyCodeLabel(getKeyBindingCode("market", "main") || "KeyB");
    const altCode = getKeyBindingCode("market", "alt");
    if (altCode) { altLabel = formatKeyCodeLabel(altCode); }
  }
  renderTextById("hud-key-hub", mainLabel);
  let btnKeys = mainLabel;
  if (altLabel) { btnKeys = mainLabel + " / " + altLabel; }
  renderTextById("hub-continue-btn", "CONTINUE [" + btnKeys + "]");
  syncBossKeyLabelDom();
};

/**
 * Synchronizes the pulsing boss emblem key badge with the user's bound bossStats key.
 * @returns {void}
 */
const syncBossKeyLabelDom = () => {
  let label = "F";
  if (typeof getKeyBindingCode === "function" && typeof formatKeyCodeLabel === "function") {
    label = formatKeyCodeLabel(getKeyBindingCode("bossStats", "main") || "KeyF");
  }
  renderTextById("hud-key-boss", label);
};

/**
 * Toggles the hold-to-peek boss score/timer card and held emblem highlight.
 * @param {boolean} isHeld - True while the bound key or boss emblem is held down.
 * @returns {void}
 */
const setBossPeekHoldDom = (isHeld) => {
  const eng = window.gameEngine;
  const canShow = Boolean(isHeld && eng && eng.bossHud && eng.bossHud.active);
  if (typeof setElementVisibilityDom === "function") {
    setElementVisibilityDom("hud-boss-peek-card", canShow);
    setElementVisibilityDom("mob-boss-peek-card", canShow);
  }
  if (typeof setElementClassStateDom === "function") {
    setElementClassStateDom("hud-boss-peek-btn", "boss-emblem-btn--held", canShow);
    setElementClassStateDom("mob-boss-peek-btn", "boss-emblem-btn--held", canShow);
  }
};

/**
 * Shows the boss score/timer peek card on pointer press over the boss emblem.
 * @param {Event} event - Pointer down event on the boss emblem button.
 * @returns {void}
 */
const holdBossPeekDom = (event) => {
  if (event && typeof event.preventDefault === "function") { event.preventDefault(); }
  setBossPeekHoldDom(true);
};

/**
 * Immediately hides the boss score/timer peek card when released or interrupted.
 * @returns {void}
 */
const releaseBossPeekDom = () => {
  setBossPeekHoldDom(false);
};

/**
 * Handles F9 (DEBUG) and the user's bound Buy / Sharky Hub key without touching Escape.
 * @param {KeyboardEvent} event - Browser keyboard event.
 * @returns {boolean} True when the key was consumed.
 */
const handleCombatModalKey = (event) => {
  if (event.code === "F9") { event.preventDefault(); toggleDebugPanel(); return true; }
  const hub = getActiveHubPopup();
  if (hub && hub.isOpen) { return consumeOpenHubKey(event, hub); }
  if (hub && isMarketActionKey(event.code)) { event.preventDefault(); hub.openTab("market"); return true; }
  return false;
};

/**
 * Closes the open Sharky Hub strictly via the user's bound Buy key (never Escape) and blocks input.
 * @param {KeyboardEvent} event - Browser keyboard event.
 * @param {UnifiedHubPopup} hub - Active open glass hub instance.
 * @returns {boolean} True when consumed; false for Escape so browser fullscreen stays untouched.
 */
const consumeOpenHubKey = (event, hub) => {
  if (event.code === "Escape") { return false; }
  if (isMarketActionKey(event.code)) { event.preventDefault(); hub.closePopup(); return true; }
  return true;
};

/**
 * Dispatches skill actions from desktop and mobile HUD buttons to the central controller source.
 * @param {string} action - Action key ("finSlap", "range", "dash", or "cycleMode").
 * @returns {void}
 */
const triggerHudSkillAction = (action) => {
  const eng = window.gameEngine;
  if (!eng || eng.isPaused || !eng.controller) { return; }
  eng.controller.pulseAction(action);
};

/**
 * Expands or collapses the modular top debug UI via DebugPanel.togglePanel.
 * @returns {void}
 */
const toggleDebugPanel = () => {
  if (window.gameEngine && window.gameEngine.debugPanel) { window.gameEngine.debugPanel.togglePanel(); }
};
/**
 * Forwards a top debug UI button click to DebugPanel.executeAction.
 * @param {string} action - Debug action key.
 * @returns {void}
 */
const runDebugAction = (action) => {
  if (window.gameEngine && window.gameEngine.debugPanel) { window.gameEngine.debugPanel.executeAction(action); }
};
/**
 * Toggles underwater blood VFX during Sharky's eating animation via PausePopup.
 * @returns {void}
 */
const toggleBloodVfxControl = () => {
  if (window.gameEngine && window.gameEngine.pausePopup) { window.gameEngine.pausePopup.toggleBloodVfx(); }
};
/**
 * Navigates from the Pause Main Menu into the Settings sub-menu via PausePopup.
 * @returns {void}
 */
const openPauseSettings = () => {
  if (window.gameEngine && window.gameEngine.pausePopup) { window.gameEngine.pausePopup.openSettingsView(); }
};
/**
 * Navigates from the Settings sub-menu back to the Pause Main Menu via PausePopup.
 * @returns {void}
 */
const backToPauseMain = () => {
  if (window.gameEngine && window.gameEngine.pausePopup) { window.gameEngine.pausePopup.showMainView(); }
};

/**
 * Returns the ordered focusable DOM element IDs for the currently active Pause view.
 * @returns {string[]} Focus trap ID list for Main Menu or Settings sub-menu.
 */
const getActivePauseFocusOrder = () => {
  const popup = window.gameEngine && window.gameEngine.pausePopup;
  if (!popup || popup.activeView !== "settings") {
    return ["pause-continue-btn", "pause-settings-btn"];
  }
  if (popup.activeTab === "controls") {
    return ["pause-back-btn", "pause-tab-audio", "pause-tab-controls", "mouse-mode-toggle-btn", "mouse-cursor-toggle-btn", "pause-keybind-reset", "mouse-sensitivity-slider"];
  }
  return ["pause-back-btn", "pause-tab-audio", "pause-tab-controls", "music-toggle-btn", "music-volume-slider", "sfx-toggle-btn", "sfx-volume-slider", "fullscreen-toggle-btn", "blood-vfx-toggle-btn"];
};

/**
 * Updates the Portrait-Lock 58-frame Sharky image source cleanly in the DOM.
 * @param {string} src - Relative PNG path for the active sequence frame.
 * @returns {void}
 */
const renderPortraitLockFrameDom = (src) => {
  const frameEl = document.getElementById("portrait-anim-frame");
  if (!frameEl) { return; }
  let current = frameEl.src;
  if (typeof frameEl.getAttribute === "function") { current = frameEl.getAttribute("src"); }
  if (current !== src) { frameEl.setAttribute("src", src); }
  if (frameEl.style) {
    frameEl.style.opacity = "1";
    frameEl.style.transform = "none";
  }
};

/**
 * Reveals the Sharky-themed scrollbar only while scrolling and hides it automatically after idle.
 * @param {HTMLElement} el - Scrollable DOM container receiving the onscroll event.
 * @returns {void}
 */
const handleSharkyScrollDom = (el) => {
  if (!el || !el.classList) { return; }
  el.classList.add("is-scrolling");
  if (el._scrollHideTimer) { clearTimeout(el._scrollHideTimer); }
  el._scrollHideTimer = setTimeout(() => {
    el.classList.remove("is-scrolling");
    el._scrollHideTimer = null;
  }, 750);
};

/**
 * Detects whether the active viewport is in mobile/touch mode where keyboard controls are hidden.
 * @returns {boolean} True when touch-only or mobile landscape layout is active.
 */
const isMobileControlsHiddenDom = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") { return false; }
  return window.matchMedia("(hover: none) and (pointer: coarse), (max-width: 960px) and (max-height: 560px)").matches;
};

/**
 * Returns the active BossIntroCutscene controller from window.gameEngine when available.
 * @returns {BossIntroCutscene|null} Active BossIntroCutscene instance or null.
 */
const getActiveBossCutscene = () => {
  if (window.gameEngine && window.gameEngine.bossCutscene) { return window.gameEngine.bossCutscene; }
  return null;
};
/**
 * Skips the active Boss Introduction Cutscene immediately from the "Skip Cutscene?" dialog.
 * @returns {void}
 */
const confirmSkipBossCutscene = () => {
  const cs = getActiveBossCutscene();
  if (cs) { cs.confirmSkipCutscene(); }
};
/**
 * Closes the "Skip Cutscene?" dialog and continues watching the Boss Introduction Cutscene.
 * @returns {void}
 */
const resumeWatchBossCutscene = () => {
  const cs = getActiveBossCutscene();
  if (cs) { cs.resumeCutsceneWatch(); }
};
/**
 * Resumes watching the Boss Introduction Cutscene when clicking the outer skip backdrop.
 * @param {Event} event - Backdrop click or tap event.
 * @returns {void}
 */
const handleCutsceneSkipBackdropClick = (event) => {
  if (event && event.target === event.currentTarget) { resumeWatchBossCutscene(); }
};
/**
 * Cycles keyboard Tab focus between the SKIP and WATCH buttons while the skip modal is open.
 * @param {KeyboardEvent} event - Active Tab keydown event.
 * @returns {void}
 */
const cycleCutsceneSkipFocusDom = (event) => {
  event.preventDefault();
  const activeId = document.activeElement && document.activeElement.id;
  if (activeId === "cutscene-skip-confirm-btn") { focusElementDom("cutscene-skip-cancel-btn"); }
  else { focusElementDom("cutscene-skip-confirm-btn"); }
};
/**
 * Intercepts keyboard input during the Boss Introduction Cutscene (TAB opens "Skip Cutscene?").
 * @param {KeyboardEvent} event - Browser keyboard event.
 * @returns {boolean} True when consumed by the active cutscene.
 */
const handleCutsceneKeyDom = (event) => {
  const cs = getActiveBossCutscene();
  if (!cs || !cs.isPlaying || event.code === "Escape") { return false; }
  if (event.code === "F9") { event.preventDefault(); toggleDebugPanel(); return true; }
  if (event.code === "Tab") {
    if (cs.isOpen) { cycleCutsceneSkipFocusDom(event); } else { event.preventDefault(); cs.handleTabOrPauseInput(); }
    return true;
  }
  if (cs.isOpen && event.code === "Enter") {
    event.preventDefault();
    if (document.activeElement && document.activeElement.id === "cutscene-skip-cancel-btn") { cs.resumeCutsceneWatch(); } else { cs.confirmSkipCutscene(); }
  }
  return true;
};
/**
 * Automatically triggers Tab-Pause when the browser loses focus (e.g. during IDE code synthesis).
 * @returns {void}
 */
const autoPauseOnFocusLossDom = () => {
  const eng = typeof window !== "undefined" && window.gameEngine;
  if (!eng || eng.isPaused || !eng.isRunning) { return; }
  if (eng.bossCutscene && eng.bossCutscene.isPlaying) { eng.bossCutscene.handleTabOrPauseInput(); return; }
  if (eng.pausePopup && !eng.pausePopup.isOpen) { eng.pausePopup.openPopup(); }
};
/**
 * Binds window blur and document visibility change handlers without addEventListener.
 * @returns {void}
 */
const bindAutoPauseFocusDom = () => {
  if (typeof window !== "undefined") { window.onblur = autoPauseOnFocusLossDom; }
  if (typeof document !== "undefined") {
    document.onvisibilitychange = () => { if (document.hidden) { autoPauseOnFocusLossDom(); } };
  }
};
