let pauseOverlayOpen = false;

/**
 * Returns whether the reusable in-game pause overlay is currently visible.
 * @returns {boolean} True when pause overlay is open.
 */
const isPauseOverlayOpen = () => {
  return pauseOverlayOpen;
};

/**
 * Moves keyboard focus to a target DOM element by ID when available.
 * @param {string} elementId - Target DOM element ID.
 * @returns {void}
 */
const focusElementSafely = (elementId) => {
  const el = document.getElementById(elementId);
  if (el && typeof el.focus === "function") {
    el.focus();
  }
};

/**
 * Synchronizes GameEngine pause state safely when the engine instance exists.
 * @param {boolean} isPaused - True to freeze simulation and reset frame timer.
 * @returns {void}
 */
const setEnginePauseState = (isPaused) => {
  if (window.gameEngine && typeof window.gameEngine.setPausedState === "function") {
    window.gameEngine.setPausedState(isPaused);
  }
};

/**
 * Opens the centered Pause Frame, freezes simulation, and syncs audio controls.
 * @returns {void}
 */
const openPauseOverlay = () => {
  const overlay = document.getElementById("ingame-pause-overlay");
  if (!overlay) { return; }
  pauseOverlayOpen = true;
  overlay.classList.remove("d-none");
  syncPauseAudioControls();
  setEnginePauseState(true);
  focusElementSafely("pause-continue-btn");
};

/**
 * Closes the Pause Frame, resumes simulation, and returns focus to the canvas.
 * @returns {void}
 */
const closePauseOverlay = () => {
  const overlay = document.getElementById("ingame-pause-overlay");
  if (!overlay) { return; }
  pauseOverlayOpen = false;
  overlay.classList.add("d-none");
  setEnginePauseState(false);
  focusElementSafely("game-canvas");
};

/**
 * Toggles the in-game Pause Frame between open and closed states.
 * @returns {void}
 */
const togglePauseOverlay = () => {
  if (pauseOverlayOpen) {
    closePauseOverlay();
  } else {
    openPauseOverlay();
  }
};

/**
 * Closes the Pause Frame when the user taps or clicks outside the inner frame card.
 * @param {Event} event - Click or tap event on the backdrop.
 * @returns {void}
 */
const handlePauseBackdropClick = (event) => {
  if (event && event.target === event.currentTarget) {
    closePauseOverlay();
  }
};

/**
 * Stops click propagation inside the inner Pause Frame card so controls stay interactive.
 * @param {Event} event - Click or tap event on the inner card.
 * @returns {void}
 */
const stopPauseCardEvent = (event) => {
  if (event && typeof event.stopPropagation === "function") {
    event.stopPropagation();
  }
};

/**
 * Checks whether an ON/OFF audio toggle button currently holds keyboard focus.
 * @returns {boolean} True when activeElement is an audio-toggle button.
 */
const isAudioToggleFocused = () => {
  const active = document.activeElement;
  if (active && active.classList && active.classList.contains("audio-toggle")) {
    return true;
  }
  return false;
};

/**
 * Handles keys while the Pause Frame is open: Enter closes, Tab stays free for focus navigation.
 * @param {KeyboardEvent} event - Keyboard event forwarded while paused.
 * @returns {boolean} True when key is blocked from reaching gameplay movement.
 */
const handleOpenPauseKey = (event) => {
  if (!pauseOverlayOpen) { return false; }
  if (event.code === "Tab") { return true; }
  if (event.code === "Enter" && !isAudioToggleFocused()) {
    event.preventDefault();
    closePauseOverlay();
  }
  return true;
};

/**
 * Handles Tab/Escape/P pause opening, Escape/Enter closing, and blocks gameplay keys while paused.
 * @param {KeyboardEvent} event - Keyboard event forwarded by Controller.
 * @returns {boolean} True when key was consumed by the overlay.
 */
const handlePauseOverlayKey = (event) => {
  if (event.code === "Tab" && !pauseOverlayOpen) {
    event.preventDefault();
    openPauseOverlay();
    return true;
  }
  if (event.code === "Escape" || event.code === "KeyP") {
    event.preventDefault();
    togglePauseOverlay();
    return true;
  }
  return handleOpenPauseKey(event);
};

/**
 * Updates a pill toggle switch visual class and ARIA checked state without replacing its knob.
 * @param {string} btnId - Toggle switch DOM ID.
 * @param {boolean} enabled - Current enabled flag.
 * @returns {void}
 */
const updateAudioToggleUi = (btnId, enabled) => {
  const btn = document.getElementById(btnId);
  if (!btn) { return; }
  if (enabled) {
    btn.classList.add("audio-toggle--on");
    btn.classList.remove("audio-toggle--off");
  } else {
    btn.classList.add("audio-toggle--off");
    btn.classList.remove("audio-toggle--on");
  }
  btn.setAttribute("aria-checked", String(Boolean(enabled)));
};

/**
 * Updates an audio volume range slider value and its x%/y% display label.
 * @param {string} sliderId - Range input DOM ID.
 * @param {string} percentId - Percentage text span DOM ID.
 * @param {number} percent - Clamped percentage in [0, 100].
 * @returns {void}
 */
const updateAudioSliderUi = (sliderId, percentId, percent) => {
  const slider = document.getElementById(sliderId);
  const label = document.getElementById(percentId);
  if (slider) { slider.value = String(percent); }
  if (label) { label.innerText = percent + "%"; }
};

/**
 * Returns whether the browser currently displays an active fullscreen element.
 * @returns {boolean} True when fullscreen mode is active.
 */
const isFullscreenActive = () => {
  return Boolean(document.fullscreenElement);
};

/**
 * Synchronizes the Fullscreen switch button state with the live browser fullscreen state.
 * @returns {void}
 */
const syncFullscreenToggleUi = () => {
  updateAudioToggleUi("fullscreen-toggle-btn", isFullscreenActive());
};

/**
 * Requests fullscreen mode safely on the game stage container when supported.
 * @returns {void}
 */
const enterGameFullscreen = () => {
  const stage = document.getElementById("game-stage");
  if (!stage || typeof stage.requestFullscreen !== "function") {
    return;
  }
  const result = stage.requestFullscreen();
  if (result && typeof result.catch === "function") {
    result.catch(() => {});
  }
};

/**
 * Exits browser fullscreen mode safely when currently active.
 * @returns {void}
 */
const exitGameFullscreen = () => {
  if (typeof document.exitFullscreen !== "function") {
    return;
  }
  const result = document.exitFullscreen();
  if (result && typeof result.catch === "function") {
    result.catch(() => {});
  }
};

/**
 * Toggles browser fullscreen mode for the game stage and refreshes the switch UI.
 * @returns {void}
 */
const toggleFullscreenControl = () => {
  if (isFullscreenActive()) {
    exitGameFullscreen();
  } else {
    enterGameFullscreen();
  }
  syncFullscreenToggleUi();
};

/**
 * Synchronizes Music, SFX, and Fullscreen switches, sliders, percentages, and audio volumes.
 * @returns {void}
 */
const syncPauseAudioControls = () => {
  updateAudioToggleUi("music-toggle-btn", appSettings.musicEnabled);
  updateAudioSliderUi("music-volume-slider", "music-volume-percent", appSettings.musicVolume);
  updateAudioToggleUi("sfx-toggle-btn", appSettings.sfxEnabled);
  updateAudioSliderUi("sfx-volume-slider", "sfx-volume-percent", appSettings.sfxVolume);
  syncFullscreenToggleUi();
  if (typeof syncBackgroundMusicVolume === "function") {
    syncBackgroundMusicVolume();
  }
  if (typeof syncSfxPoolVolumes === "function") {
    syncSfxPoolVolumes();
  }
};

/**
 * Toggles the Music ON/OFF channel and refreshes the Pause Frame UI.
 * @returns {void}
 */
const toggleMusicControl = () => {
  setMusicEnabledSetting(!appSettings.musicEnabled);
  if (typeof unlockBackgroundMusic === "function") { unlockBackgroundMusic(); }
  syncPauseAudioControls();
};

/**
 * Toggles the SFX ON/OFF channel and refreshes the Pause Frame UI and live audio pool.
 * @returns {void}
 */
const toggleSfxControl = () => {
  setSfxEnabledSetting(!appSettings.sfxEnabled);
  syncPauseAudioControls();
};

/**
 * Applies Music volume slider input and updates the x% readout live.
 * @param {HTMLInputElement} slider - Music range input element.
 * @returns {void}
 */
const handleMusicSliderInput = (slider) => {
  setMusicVolumeSetting(Number(slider.value));
  if (typeof unlockBackgroundMusic === "function") { unlockBackgroundMusic(); }
  syncPauseAudioControls();
};

/**
 * Applies SFX volume slider input and updates the y% readout and audio pool live.
 * @param {HTMLInputElement} slider - SFX range input element.
 * @returns {void}
 */
const handleSfxSliderInput = (slider) => {
  setSfxVolumeSetting(Number(slider.value));
  syncPauseAudioControls();
};

/**
 * Initializes Pause Frame audio and fullscreen controls and binds fullscreen change sync.
 * @returns {void}
 */
const initPauseOverlay = () => {
  document.onfullscreenchange = syncFullscreenToggleUi;
  syncPauseAudioControls();
};
