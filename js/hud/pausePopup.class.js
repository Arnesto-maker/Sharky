/**
 * In-game Pause Popup extending BaseOverlayPopup with Music, SFX, and Fullscreen controls.
 */
class PausePopup extends BaseOverlayPopup {
  boundSyncFullscreen = null;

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
   * Pauses simulation via super, refreshes audio and fullscreen controls, and focuses Continue.
   * @returns {void}
   */
  openPopup() {
    super.pauseAndShow();
    this.syncAllControls();
    if (typeof focusElementDom === "function") {
      focusElementDom("pause-continue-btn");
    }
  }

  /**
   * Resumes simulation via super and returns keyboard focus to the game canvas.
   * @returns {void}
   */
  closePopup() {
    super.resumeAndHide();
    if (typeof focusElementDom === "function") {
      focusElementDom("game-canvas");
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
   * Resolves the logical popup action for a keydown code without touching DOM Event objects.
   * @param {string} code - KeyboardEvent code string.
   * @param {boolean} isSwitchFocused - True when a switch button holds focus.
   * @returns {string} Action token ("open", "toggle", "close", "block", or "none").
   */
  resolveKeyAction(code, isSwitchFocused) {
    if (code === "Tab" && !this.isOpen) { return "open"; }
    if (code === "Escape" || code === "KeyP") { return "toggle"; }
    if (!this.isOpen) { return "none"; }
    if (code === "Enter" && !isSwitchFocused) { return "close"; }
    return "block";
  }

  /**
   * Executes a resolved keyboard action on this PausePopup instance.
   * @param {string} action - Action token returned by resolveKeyAction.
   * @returns {void}
   */
  applyKeyAction(action) {
    if (action === "open") {
      this.openPopup();
    } else if (action === "toggle") {
      this.togglePopup();
    } else if (action === "close") {
      this.closePopup();
    }
  }

  /**
   * Synchronizes the Fullscreen pill switch state with live browser fullscreen status.
   * @returns {void}
   */
  syncFullscreenUi() {
    let active = false;
    if (typeof isFullscreenActiveDom === "function") {
      active = isFullscreenActiveDom();
    }
    if (typeof setSwitchVisualDom === "function") {
      setSwitchVisualDom("fullscreen-toggle-btn", active);
    }
  }

  /**
   * Synchronizes Music, SFX, and Fullscreen UI controls and updates AudioManager gains.
   * @returns {void}
   */
  syncAllControls() {
    if (typeof setSwitchVisualDom === "function") {
      setSwitchVisualDom("music-toggle-btn", appSettings.musicEnabled);
      setSwitchVisualDom("sfx-toggle-btn", appSettings.sfxEnabled);
    }
    if (typeof renderSliderValueDom === "function") {
      renderSliderValueDom("music-volume-slider", "music-volume-percent", appSettings.musicVolume);
      renderSliderValueDom("sfx-volume-slider", "sfx-volume-percent", appSettings.sfxVolume);
    }
    this.syncFullscreenUi();
    if (this.engine && this.engine.audioManager) {
      this.engine.audioManager.syncAllVolumes();
    }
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
