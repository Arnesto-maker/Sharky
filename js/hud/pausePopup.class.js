/**
 * In-game Pause Popup extending BaseOverlayPopup with Music, SFX, and Fullscreen controls.
 */
class PausePopup extends BaseOverlayPopup {
  boundSyncFullscreen = null;
  activeView = "main";
  activeTab = "audio";
  listeningAction = null;
  listeningSlot = "main";

  /**
   * Initializes the PausePopup bound to GameEngine and the ingame-pause-overlay backdrop ID.
   * @param {GameEngine} engine - Active GameEngine instance.
   */
  constructor(engine) {
    super(engine, "ingame-pause-overlay");
    this.boundSyncFullscreen = this.syncFullscreenUi.bind(this);
  }

  /**
   * Binds browser fullscreen state changes and synchronizes all pause controls on startup.
   * @returns {void}
   */
  initControls() {
    if (typeof bindFullscreenSyncDom === "function") {
      bindFullscreenSyncDom(this.boundSyncFullscreen);
    }
    this.syncAllControls();
  }

  /**
   * Pauses simulation via super on the Pause Main Menu and moves dialog focus to the card frame.
   * @returns {void}
   */
  openPopup() {
    this.activeView = "main";
    if (typeof releaseBossPeekDom === "function") { releaseBossPeekDom(); }
    super.pauseAndShow();
    this.syncAllControls();
    if (typeof focusElementDom === "function") {
      focusElementDom("pause-frame-card");
    }
  }

  /**
   * Resumes simulation via super, resets active view to main, and restores canvas focus.
   * @returns {void}
   */
  closePopup() {
    this.listeningAction = null;
    this.activeView = "main";
    super.resumeAndHide();
    if (typeof focusElementDom === "function") {
      focusElementDom("game-canvas");
    }
  }

  /**
   * Navigates from the Pause Main Menu into the Settings sub-menu with clean dialog focus.
   * @returns {void}
   */
  openSettingsView() {
    this.activeView = "settings";
    this.listeningAction = null;
    if (typeof isMobileControlsHiddenDom === "function" && isMobileControlsHiddenDom()) { this.activeTab = "audio"; }
    this.syncAllControls();
    if (typeof focusElementDom === "function") {
      focusElementDom("pause-frame-card");
    }
  }

  /**
   * Returns from the Settings sub-menu back to the Pause Main Menu with clean dialog focus.
   * @returns {void}
   */
  showMainView() {
    this.activeView = "main";
    this.listeningAction = null;
    this.syncPauseViewUi();
    if (typeof focusElementDom === "function") {
      focusElementDom("pause-frame-card");
    }
  }

  /**
   * Synchronizes Pause Main Menu versus Settings sub-menu visibility and card width class.
   * @returns {void}
   */
  syncPauseViewUi() {
    const isSettings = this.activeView === "settings";
    if (typeof setElementVisibilityDom === "function") {
      setElementVisibilityDom("pause-main-view", !isSettings);
      setElementVisibilityDom("pause-settings-view", isSettings);
    }
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("pause-frame-card", "ingame-frame-card--main", !isSettings);
    }
  }

  /**
   * Toggles the PausePopup between open and closed states.
   * @returns {void}
   */
  togglePopup() {
    if (this.isOpen) {
      this.closePopup();
    } else {
      this.openPopup();
    }
  }

  /**
   * Resolves the logical popup action for a keydown code while keeping Escape disabled for fullscreen.
   * @param {string} code - KeyboardEvent code string.
   * @param {boolean} isSwitchFocused - True when an interactive sub-action button holds focus.
   * @returns {string} Action token ("open", "toggle", "close", "block", or "none").
   */
  resolveKeyAction(code, isSwitchFocused) {
    if (code === "Escape") { return "none"; }
    if (code === "Tab" && !this.isOpen) { return "open"; }
    if (code === "KeyP") { return "toggle"; }
    if (!this.isOpen) { return "none"; }
    if (this.activeView === "main" && code === "Enter" && !isSwitchFocused) { return "close"; }
    return "block";
  }

  /**
   * Executes a resolved keyboard action on this PausePopup instance.
   * @param {string} action - Action token returned by resolveKeyAction.
   * @returns {void}
   */
  applyKeyAction(action) {
    if (action === "open") { this.openPopup(); }
    else if (action === "toggle") { this.togglePopup(); }
    else if (action === "back") { this.showMainView(); }
    else if (action === "close") { this.closePopup(); }
  }

  /**
   * Synchronizes the Fullscreen pill switch state with live browser fullscreen status.
   * @returns {void}
   */
  syncFullscreenUi() {
    let active = false;
    if (typeof isFullscreenActiveDom === "function") { active = isFullscreenActiveDom(); }
    if (typeof setSwitchVisualDom === "function") { setSwitchVisualDom("fullscreen-toggle-btn", active); }
    if (this.engine && this.engine.viewportManager) { this.engine.viewportManager.sync(); }
    if (typeof syncMouseModeCursorDom === "function") { syncMouseModeCursorDom(this.isOpen); }
  }

  /**
   * Synchronizes Music, SFX, and Fullscreen UI controls and updates AudioManager gains.
   * @returns {void}
   */
  syncAllControls() {
    if (typeof setSwitchVisualDom === "function") {
      setSwitchVisualDom("music-toggle-btn", appSettings.musicEnabled); setSwitchVisualDom("sfx-toggle-btn", appSettings.sfxEnabled); setSwitchVisualDom("blood-vfx-toggle-btn", Boolean(appSettings.bloodVfxEnabled));
      setSwitchVisualDom("mouse-mode-toggle-btn", Boolean(appSettings.mouseModeEnabled)); setSwitchVisualDom("mouse-cursor-toggle-btn", Boolean(appSettings.mouseCursorEnabled));
    }
    if (typeof renderSliderValueDom === "function") {
      renderSliderValueDom("music-volume-slider", "music-volume-percent", appSettings.musicVolume);
      renderSliderValueDom("sfx-volume-slider", "sfx-volume-percent", appSettings.sfxVolume);
      renderSliderValueDom("mouse-sensitivity-slider", "mouse-sensitivity-percent", appSettings.mouseSensitivity);
    }
    this.syncFullscreenUi(); this.syncPauseTabUi(); this.syncKeyBindingsUi();
    if (typeof syncMouseModeCursorDom === "function") { syncMouseModeCursorDom(this.isOpen); }
    if (this.engine && this.engine.audioManager) { this.engine.audioManager.syncAllVolumes(); }
  }

  /**
   * Toggles the 360-degree Mouse Mode (ON/OFF) and synchronizes switch, knob, and cursor.
   * @returns {void}
   */
  toggleMouseMode() {
    if (typeof setMouseModeSetting === "function") { setMouseModeSetting(!appSettings.mouseModeEnabled); }
    this.syncAllControls();
  }

  /**
   * Switches in Mouse Mode between the Sharky pointer (ON) and mouse-as-knob (OFF).
   * @returns {void}
   */
  toggleMouseCursor() {
    if (typeof setMouseCursorSetting === "function") { setMouseCursorSetting(!appSettings.mouseCursorEnabled); }
    this.syncAllControls();
  }

  /**
   * Toggles underwater Blood VFX (ON/OFF), clears active blood clouds when disabled, and syncs UI.
   * @returns {void}
   */
  toggleBloodVfx() {
    const next = !appSettings.bloodVfxEnabled;
    if (typeof setBloodVfxSetting === "function") { setBloodVfxSetting(next); }
    if (!next && this.engine && this.engine.world && this.engine.world.character && this.engine.world.character.eatMouthRenderer) {
      this.engine.world.character.eatMouthRenderer.clearBloodClouds();
    }
    this.syncAllControls();
  }

  /**
   * Updates and persists the mouse sensitivity (25-200%) in the Controls sub-menu.
   * @param {number} percent - Target value in percent.
   * @returns {void}
   */
  setMouseSensitivity(percent) {
    if (typeof setMouseSensitivitySetting === "function") { setMouseSensitivitySetting(percent); }
    this.syncAllControls();
  }

  /**
   * Switches inside the expanded pause frame between "audio" and the "controls" sub-menu.
   * @param {string} tab - Target tab ("audio" or "controls").
   * @returns {void}
   */
  switchTab(tab) {
    this.listeningAction = null;
    if (tab === "controls" && !(typeof isMobileControlsHiddenDom === "function" && isMobileControlsHiddenDom())) { this.activeTab = "controls"; }
    else { this.activeTab = "audio"; }
    this.syncPauseTabUi();
    this.syncKeyBindingsUi();
  }

  /**
   * Synchronizes the visibility of the pause sub-menus and active tab states in the DOM.
   * @returns {void}
   */
  syncPauseTabUi() {
    this.syncPauseViewUi();
    const isCtrl = this.activeTab === "controls";
    if (typeof setElementVisibilityDom === "function") {
      setElementVisibilityDom("pause-panel-audio", !isCtrl); setElementVisibilityDom("pause-panel-controls", isCtrl);
    }
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("pause-tab-audio", "pause-tab-btn--active", !isCtrl);
      setElementClassStateDom("pause-tab-controls", "pause-tab-btn--active", isCtrl);
    }
    if (typeof renderAttrById === "function") {
      renderAttrById("pause-tab-audio", "aria-selected", String(!isCtrl)); renderAttrById("pause-tab-controls", "aria-selected", String(isCtrl));
    }
  }

  /**
   * Starts listening for the next key for MAIN or ALT of an action (clicking again cancels).
   * @param {string} action - Action key ("up", "dash", "finSlap", "market", etc.).
   * @param {string} [slot="main"] - Target slot ("main" or "alt").
   * @returns {void}
   */
  startKeyRebind(action, slot = "main") {
    let target = "main";
    if (slot === "alt") { target = "alt"; }
    if (this.listeningAction === action && this.listeningSlot === target) {
      this.listeningAction = null;
      this.syncKeyBindingsUi("Key rebind cancelled", false);
      return;
    }
    this.listeningAction = action;
    this.listeningSlot = target;
    this.syncKeyBindingsUi("Press any key for " + target.toUpperCase() + " (ESC forbidden; click slot to cancel)", false);
  }

  /**
   * Saves the pressed KeyCode for listeningAction & listeningSlot, rejecting Escape with an error.
   * @param {string} code - KeyboardEvent code of the newly pressed key.
   * @returns {void}
   */
  captureKeyBinding(code) {
    const action = this.listeningAction;
    const slot = this.listeningSlot;
    this.listeningAction = null;
    if (!action) { return; }
    if (code === "Escape") {
      this.syncKeyBindingsUi("ESC is forbidden (reserved for browser fullscreen)", true);
      return;
    }
    if (typeof setKeyBindingSetting === "function") { setKeyBindingSetting(action, code, slot); }
    this.syncKeyBindingsUi("Bound " + slot.toUpperCase() + " to [" + formatKeyCodeLabel(code) + "]", false);
  }

  /**
   * Resets all controller keys to default values and updates the sub-menu and HUD.
   * @returns {void}
   */
  resetKeyBindings() {
    this.listeningAction = null;
    if (typeof resetKeyBindingsSetting === "function") { resetKeyBindingsSetting(); }
    this.syncKeyBindingsUi("Default keys restored", false);
  }

  /**
   * Updates the MAIN/ALT key-binding list, status banner (including red error state), and HUD badges.
   * @param {string} [statusText="Click MAIN or ALT to rebind (click slot again to cancel)"] - Status line text.
   * @param {boolean} [isError=false] - True to display the red-bordered error state.
   * @returns {void}
   */
  syncKeyBindingsUi(statusText = "Click MAIN or ALT to rebind (click slot again to cancel)", isError = false) {
    let listeningKey = null;
    if (this.listeningAction) { listeningKey = this.listeningAction + ":" + this.listeningSlot; }
    if (typeof renderKeyBindingsDom === "function") { renderKeyBindingsDom(listeningKey); }
    if (typeof renderTextById === "function") { renderTextById("pause-keybind-status", statusText); }
    if (typeof setElementClassStateDom === "function") { setElementClassStateDom("pause-keybind-status", "keybind-status--error", Boolean(isError)); }
    if (typeof syncHubKeyLabelsDom === "function") { syncHubKeyLabelsDom(); }
  }

  /**
   * Toggles persisted Music ON/OFF setting, unlocks music playback, and refreshes controls.
   * @returns {void}
   */
  toggleMusic() {
    setMusicEnabledSetting(!appSettings.musicEnabled);
    if (this.engine && this.engine.audioManager) {
      this.engine.audioManager.unlockMusic();
    }
    this.syncAllControls();
  }

  /**
   * Toggles persisted SFX ON/OFF setting and refreshes controls and live SFX voice pools.
   * @returns {void}
   */
  toggleSfx() {
    setSfxEnabledSetting(!appSettings.sfxEnabled);
    this.syncAllControls();
  }

  /**
   * Toggles browser Fullscreen mode via ui.js bridges and updates the Fullscreen switch.
   * @returns {void}
   */
  toggleFullscreen() {
    if (typeof isFullscreenActiveDom === "function" && isFullscreenActiveDom()) {
      exitGameFullscreenDom();
    } else if (typeof enterGameFullscreenDom === "function") {
      enterGameFullscreenDom();
    }
    this.syncFullscreenUi();
  }

  /**
   * Updates persisted Music volume percentage, unlocks music playback, and refreshes UI.
   * @param {number} percent - Target music percentage in [0, 100].
   * @returns {void}
   */
  setMusicVolume(percent) {
    setMusicVolumeSetting(percent);
    if (this.engine && this.engine.audioManager) {
      this.engine.audioManager.unlockMusic();
    }
    this.syncAllControls();
  }

  /**
   * Updates persisted SFX volume percentage and refreshes UI and pooled SFX voices.
   * @param {number} percent - Target SFX percentage in [0, 100].
   * @returns {void}
   */
  setSfxVolume(percent) {
    setSfxVolumeSetting(percent);
    this.syncAllControls();
  }
}
