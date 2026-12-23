const PAUSE_FOCUS_ORDER = ["music-toggle-btn", "music-volume-slider", "sfx-toggle-btn", "sfx-volume-slider", "fullscreen-toggle-btn", "pause-continue-btn"];

/**
 * Shows or hides a DOM element by toggling the d-none utility class.
 * @param {string} elementId - Target DOM element ID.
 * @param {boolean} isVisible - True to remove d-none, false to add d-none.
 * @returns {void}
 */
const setElementVisibilityDom = (elementId, isVisible) => {
  const el = document.getElementById(elementId);
  if (!el || !el.classList || el.classList.contains("d-none") === !isVisible) { return; }
  if (isVisible) { el.classList.remove("d-none"); } else { el.classList.add("d-none"); }
};

/**
 * Adds or removes a modifier CSS class on a target DOM element only when state changes.
 * @param {string} elementId - Target DOM element ID.
 * @param {string} className - CSS modifier class name.
 * @param {boolean} enabled - True to add class, false to remove class.
 * @returns {void}
 */
const setElementClassStateDom = (elementId, className, enabled) => {
  const el = document.getElementById(elementId);
  if (!el || !el.classList || el.classList.contains(className) === Boolean(enabled)) { return; }
  if (enabled) { el.classList.add(className); } else { el.classList.remove(className); }
};

/**
 * Updates a pill toggle switch visual state and aria-checked attribute without altering child nodes.
 * @param {string} btnId - Toggle switch button DOM ID.
 * @param {boolean} enabled - Current enabled flag.
 * @returns {void}
 */
const setSwitchVisualDom = (btnId, enabled) => {
  setElementClassStateDom(btnId, "audio-toggle--on", Boolean(enabled));
  setElementClassStateDom(btnId, "audio-toggle--off", !enabled);
  renderAttrById(btnId, "aria-checked", String(Boolean(enabled)));
};

/**
 * Moves keyboard focus safely to a target DOM element without scrolling overflow containers.
 * @param {string} elementId - Target DOM element ID.
 * @returns {void}
 */
const focusElementDom = (elementId) => {
  const el = document.getElementById(elementId);
  if (el && typeof el.focus === "function") {
    el.focus({ preventScroll: true });
  }
};

/**
 * Checks whether an interactive pause toggle, tab, or navigation button currently holds focus.
 * @returns {boolean} True when activeElement should handle Enter natively instead of closing pause.
 */
const isSwitchElementFocusedDom = () => {
  const active = document.activeElement;
  if (!active || !active.classList) { return false; }
  if (active.classList.contains("audio-toggle") || active.classList.contains("pause-tab-btn")) { return true; }
  return active.id === "pause-settings-btn" || active.id === "pause-back-btn";
};

/**
 * Checks whether the OS or browser requests reduced motion.
 * @returns {boolean} True when prefers-reduced-motion matches reduce.
 */
const isReducedMotionActive = () => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

/**
 * Checks whether the current viewport is portrait or square (matching CSS orientation: portrait).
 * @returns {boolean} True when the landscape lock pauses the simulation.
 */
const isLandscapeLocked = () => {
  if (typeof window === "undefined") {
    return false;
  }
  return window.innerWidth > 0 && window.innerHeight >= window.innerWidth;
};

/**
 * Returns whether tactile haptics are enabled and not blocked by reduced motion.
 * @returns {boolean} True when tactile events are allowed.
 */
const isHapticsAllowed = () => {
  if (isReducedMotionActive()) {
    return false;
  }
  return Boolean(appSettings.hapticsEnabled);
};

/**
 * Returns whether deterministic camera micro-kicks are active.
 * @returns {boolean} True when camera micro-kicks are allowed.
 */
const isCameraKickAllowed = () => {
  if (!isHapticsAllowed()) {
    return false;
  }
  return Boolean(appSettings.cameraKickEnabled);
};

/**
 * Triggers hardware device vibration when supported and unlocked by prior user gesture.
 * @param {number} durationMs - Vibration pulse duration in milliseconds.
 * @returns {boolean} True when navigator.vibrate accepted the pulse.
 */
const runDeviceVibrationDom = (durationMs) => {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return false;
  }
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
    return false;
  }
  return Boolean(navigator.vibrate(durationMs));
};

/**
 * Returns whether the browser currently displays an active fullscreen element.
 * @returns {boolean} True when fullscreen mode is active.
 */
const isFullscreenActiveDom = () => {
  return Boolean(document.fullscreenElement);
};

/**
 * Requests fullscreen mode safely on the game stage container when supported.
 * @returns {void}
 */
const enterGameFullscreenDom = () => {
  const stage = document.getElementById("game-stage");
  if (!stage || typeof stage.requestFullscreen !== "function") { return; }
  const res = stage.requestFullscreen();
  if (res && typeof res.catch === "function") { res.catch(() => {}); }
};

/**
 * Exits browser fullscreen mode safely when supported.
 * @returns {void}
 */
const exitGameFullscreenDom = () => {
  if (typeof document.exitFullscreen !== "function") { return; }
  const res = document.exitFullscreen();
  if (res && typeof res.catch === "function") { res.catch(() => {}); }
};

/**
 * Binds a fullscreen state change callback onto document.onfullscreenchange without addEventListener.
 * @param {Function} callback - Handler invoked whenever browser fullscreen state changes.
 * @returns {void}
 */
const bindFullscreenSyncDom = (callback) => {
  document.onfullscreenchange = callback;
};

/**
 * Returns the active OOP PausePopup instance attached to window.gameEngine when initialized.
 * @returns {PausePopup|null} Active PausePopup instance or null.
 */
const getActivePausePopup = () => {
  if (window.gameEngine && window.gameEngine.pausePopup) { return window.gameEngine.pausePopup; }
  return null;
};

/**
 * Unlocks Light Mode background music on first user gesture via the OOP AudioManager.
 * @returns {void}
 */
const unlockBackgroundMusic = () => {
  if (window.gameEngine && window.gameEngine.audioManager) { window.gameEngine.audioManager.unlockMusic(); }
};

/**
 * Toggles the in-game OOP PausePopup from HTML or keyboard bridges.
 * @returns {void}
 */
const togglePauseOverlay = () => {
  if (typeof getActiveBossCutscene === "function") {
    const cs = getActiveBossCutscene();
    if (cs && cs.isPlaying) { cs.handleTabOrPauseInput(); return; }
  }
  const popup = getActivePausePopup();
  if (popup) { popup.togglePopup(); }
};

/**
 * Closes the in-game OOP PausePopup from the Continue button or backdrop bridge.
 * @returns {void}
 */
const closePauseOverlay = () => {
  const popup = getActivePausePopup();
  if (popup) { popup.closePopup(); }
};

/**
 * Closes the PausePopup when the user clicks directly on the outer backdrop container.
 * @param {Event} event - Click or tap event on the backdrop.
 * @returns {void}
 */
const handlePauseBackdropClick = (event) => {
  if (event && event.target === event.currentTarget) { closePauseOverlay(); }
};

/**
 * Stops click propagation inside the inner Pause card so controls remain interactive.
 * @param {Event} event - Click or tap event on the inner card.
 * @returns {void}
 */
const stopPauseCardEvent = (event) => {
  if (event && typeof event.stopPropagation === "function") {
    event.stopPropagation();
  }
};

/**
 * Wraps Tab and Shift+Tab keyboard focus cleanly inside the active Pause view.
 * @param {KeyboardEvent} event - Active Tab keydown event while PausePopup is open.
 * @returns {void}
 */
const trapPauseFocusDom = (event) => {
  let order = PAUSE_FOCUS_ORDER;
  if (typeof getActivePauseFocusOrder === "function") { order = getActivePauseFocusOrder(); }
  const activeId = document.activeElement && document.activeElement.id;
  const idx = order.indexOf(activeId);
  let step = 1;
  if (event.shiftKey) { step = -1; }
  let nextIdx = 0;
  if (idx !== -1) { nextIdx = (idx + step + order.length) % order.length; }
  event.preventDefault();
  focusElementDom(order[nextIdx]);
};

/**
 * Forwards keyboard shortcuts to PausePopup and applies focus trapping or preventDefault.
 * @param {KeyboardEvent} event - Browser keyboard event forwarded by Controller.
 * @returns {boolean} True when key is consumed and blocked from gameplay movement.
 */
const handlePauseOverlayKey = (event) => {
  if (typeof handleCutsceneKeyDom === "function" && handleCutsceneKeyDom(event)) { return true; }
  const popup = getActivePausePopup();
  if (!popup) { return false; }
  if (popup.isOpen && popup.listeningAction) { event.preventDefault(); popup.captureKeyBinding(event.code); return true; }
  if (!popup.isOpen && typeof handleCombatModalKey === "function" && handleCombatModalKey(event)) { return true; }
  const action = popup.resolveKeyAction(event.code, isSwitchElementFocusedDom());
  if (action === "none") { return false; }
  if (action === "block" && event.code === "Tab") { trapPauseFocusDom(event); return true; }
  if (action !== "block") { event.preventDefault(); }
  popup.applyKeyAction(action);
  return true;
};

/**
 * Toggles Music ON/OFF through the OOP PausePopup bridge.
 * @returns {void}
 */
const toggleMusicControl = () => {
  const popup = getActivePausePopup();
  if (popup) { popup.toggleMusic(); }
};

/**
 * Toggles SFX ON/OFF through the OOP PausePopup bridge.
 * @returns {void}
 */
const toggleSfxControl = () => {
  const popup = getActivePausePopup();
  if (popup) { popup.toggleSfx(); }
};

/**
 * Toggles Fullscreen ON/OFF through the OOP PausePopup bridge.
 * @returns {void}
 */
const toggleFullscreenControl = () => {
  const popup = getActivePausePopup();
  if (popup) { popup.toggleFullscreen(); }
};

/**
 * Forwards Music volume slider input to the OOP PausePopup bridge.
 * @param {HTMLInputElement} slider - Music range input element.
 * @returns {void}
 */
const handleMusicSliderInput = (slider) => {
  const popup = getActivePausePopup();
  if (popup && slider) { popup.setMusicVolume(Number(slider.value)); }
};

/**
 * Forwards SFX volume slider input to the OOP PausePopup bridge.
 * @param {HTMLInputElement} slider - SFX range input element.
 * @returns {void}
 */
const handleSfxSliderInput = (slider) => {
  const popup = getActivePausePopup();
  if (popup && slider) { popup.setSfxVolume(Number(slider.value)); }
};

/**
 * Switches between the Audio/Display and Controls sub-menus inside the pause settings frame.
 * @param {string} tab - Target tab ("audio" or "controls").
 * @returns {void}
 */
const switchPauseTab = (tab) => {
  const popup = getActivePausePopup();
  if (popup) { popup.switchTab(tab); }
};

/**
 * Syncs Mouse Mode (desktop knob), fullscreen cursor hiding, and the Sharky pointer.
 * @param {boolean} [isOverlayOpen=false] - True while pause or another modal is open.
 * @returns {void}
 */
const syncMouseModeCursorDom = (isOverlayOpen = false) => {
  const eng = window.gameEngine;
  const modalOpen = Boolean(eng && ((eng.pausePopup && eng.pausePopup.isOpen) || (eng.hubPopup && eng.hubPopup.isOpen)));
  const anyOpen = Boolean(isOverlayOpen) || modalOpen;
  const isMouse = Boolean(typeof isMouseModeEnabled === "function" && isMouseModeEnabled());
  const hideCursor = !anyOpen && (isFullscreenActiveDom() || (isMouse && (typeof isMouseCursorEnabled !== "function" || !isMouseCursorEnabled())));
  const showSharky = isMouse && !hideCursor && typeof isMouseCursorEnabled === "function" && isMouseCursorEnabled();
  setElementClassStateDom("game-stage", "mouse-mode--active", isMouse);
  setElementClassStateDom("game-stage", "mouse-mode--cursor", showSharky);
  setElementClassStateDom("game-stage", "mouse-mode--hidden-cursor", hideCursor);
};

/**
 * Toggles Mouse Mode (ON/OFF) in the Controls sub-menu through PausePopup.
 * @returns {void}
 */
const toggleMouseModeControl = () => {
  const popup = getActivePausePopup();
  if (popup) { popup.toggleMouseMode(); }
};

/**
 * Toggles cursor mode (ON = Sharky pointer, OFF = mouse as knob) through PausePopup.
 * @returns {void}
 */
const toggleMouseCursorControl = () => {
  const popup = getActivePausePopup();
  if (popup) { popup.toggleMouseCursor(); }
};

/**
 * Forwards mouse sensitivity slider input (25-200%) to PausePopup.setMouseSensitivity.
 * @param {HTMLInputElement} slider - Mouse sensitivity range input element.
 * @returns {void}
 */
const handleMouseSensitivityInput = (slider) => {
  const popup = getActivePausePopup();
  if (popup && slider) { popup.setMouseSensitivity(Number(slider.value)); }
};

/**
 * Activates live key rebinding for a controller action's MAIN or ALT slot.
 * @param {string} action - Action key ("up", "dash", "finSlap", etc.).
 * @param {string} [slot="main"] - Target slot ("main" or "alt").
 * @returns {void}
 */
const startKeyRebind = (action, slot = "main") => {
  const popup = getActivePausePopup();
  if (popup) { popup.startKeyRebind(action, slot); }
};

/**
 * Resets all controller key bindings to defaults through PausePopup.
 * @returns {void}
 */
const resetControllerKeyBindings = () => {
  const popup = getActivePausePopup();
  if (popup) { popup.resetKeyBindings(); }
};

/**
 * Returns current browser window dimensions for the dynamic ViewportManager.
 * @returns {{width: number, height: number}} Current CSS viewport dimensions.
 */
const getViewportMetricsDom = () => {
  if (typeof window === "undefined") { return { width: 1280, height: 800 }; }
  return { width: window.innerWidth, height: window.innerHeight };
};

/**
 * Registers the resize handler directly on window.onresize without addEventListener.
 * @param {Function} callback - Synchronization callback from ViewportManager.
 * @returns {void}
 */
const bindViewportResizeDom = (callback) => {
  if (typeof window !== "undefined") { window.onresize = callback; }
};
