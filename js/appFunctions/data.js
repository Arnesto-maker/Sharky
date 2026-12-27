const SETTINGS_STORAGE_KEY = "sharky_light_world_settings_v1";
const KEY_BINDING_ACTIONS = [
  { id: "up", label: "Swim Up" },
  { id: "down", label: "Swim Down" },
  { id: "left", label: "Swim Left" },
  { id: "right", label: "Swim Right" },
  { id: "dash", label: "Dash" },
  { id: "finSlap", label: "Fin Slap" },
  { id: "range", label: "Projectile" },
  { id: "cycleMode", label: "Switch Projectile" },
  { id: "market", label: "Sharky Hub / Buy" },
  { id: "bossStats", label: "Boss Score & Time (Hold)" },
];
const appSettings = setDefaultSettingsTemplate();

/**
 * Loads persisted user settings from localStorage into appSettings when available.
 * @returns {Object} Active application settings object.
 */
const initAppSettings = () => {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      applyStoredSettings(JSON.parse(raw));
    }
  } catch (err) {
    return appSettings;
  }
  return appSettings;
};

/**
 * Copies valid haptics and audio fields from parsed storage into appSettings.
 * @param {Object} parsed - Parsed settings JSON object.
 * @returns {void}
 */
const applyStoredSettings = (parsed) => {
  if (!parsed || typeof parsed !== "object") { return; }
  if (typeof parsed.hapticsEnabled === "boolean") { appSettings.hapticsEnabled = parsed.hapticsEnabled; }
  if (typeof parsed.cameraKickEnabled === "boolean") { appSettings.cameraKickEnabled = parsed.cameraKickEnabled; }
  if (typeof parsed.bloodVfxEnabled === "boolean") { appSettings.bloodVfxEnabled = parsed.bloodVfxEnabled; }
  if (typeof parsed.hitZoneFeedbackEnabled === "boolean") { appSettings.hitZoneFeedbackEnabled = parsed.hitZoneFeedbackEnabled; }
  if (typeof parsed.mouseModeEnabled === "boolean") { appSettings.mouseModeEnabled = parsed.mouseModeEnabled; }
  if (typeof parsed.mouseCursorEnabled === "boolean") { appSettings.mouseCursorEnabled = parsed.mouseCursorEnabled; }
  if (typeof parsed.mouseSensitivity === "number") { appSettings.mouseSensitivity = clampMouseSensitivity(parsed.mouseSensitivity); }
  applyStoredAudioSettings(parsed);
  applyStoredKeyBindings(parsed);
};

/**
 * Clamps mouse sensitivity percentage deterministically into [25, 200].
 * @param {number} value - Raw percentage value.
 * @returns {number} Clamped integer in [25, 200].
 */
const clampMouseSensitivity = (value) => {
  if (!Number.isFinite(value)) { return 100; }
  return Math.max(25, Math.min(200, Math.round(value)));
};

/**
 * Copies valid stored 2-slot key bindings (main & alt) from localStorage.
 * @param {Object} parsed - Parsed settings object.
 * @returns {void}
 */
const applyStoredKeyBindings = (parsed) => {
  if (!parsed || !parsed.keyBindings || typeof parsed.keyBindings !== "object") { return; }
  for (let i = 0; i < KEY_BINDING_ACTIONS.length; i++) {
    const id = KEY_BINDING_ACTIONS[i].id;
    const entry = parsed.keyBindings[id];
    if (typeof entry === "string" && entry.length > 0 && entry !== "Escape") { appSettings.keyBindings[id].main = entry; }
    else if (entry && typeof entry === "object") {
      if (typeof entry.main === "string" && entry.main !== "Escape") { appSettings.keyBindings[id].main = entry.main; }
      if (typeof entry.alt === "string" && entry.alt !== "Escape") { appSettings.keyBindings[id].alt = entry.alt; }
    }
  }
};

/**
 * Clamps a numeric audio volume slider percentage cleanly into [0, 100].
 * @param {number} value - Raw numeric volume percentage.
 * @returns {number} Clamped integer percentage in [0, 100].
 */
const clampAudioPercent = (value) => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
};

/**
 * Copies valid Music and SFX flags and volume percentages from parsed storage.
 * @param {Object} parsed - Parsed settings JSON object.
 * @returns {void}
 */
const applyStoredAudioSettings = (parsed) => {
  if (typeof parsed.musicEnabled === "boolean") {
    appSettings.musicEnabled = parsed.musicEnabled;
  }
  if (typeof parsed.musicVolume === "number") {
    appSettings.musicVolume = clampAudioPercent(parsed.musicVolume);
  }
  if (typeof parsed.sfxEnabled === "boolean") {
    appSettings.sfxEnabled = parsed.sfxEnabled;
  }
  if (typeof parsed.sfxVolume === "number") {
    appSettings.sfxVolume = clampAudioPercent(parsed.sfxVolume);
  }
};

/**
 * Saves current appSettings to localStorage safely.
 * @returns {void}
 */
const saveAppSettings = () => {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(appSettings));
  } catch (err) {
    return;
  }
};

/**
 * Toggles user haptics preference, persists it, and returns the updated flag.
 * @returns {boolean} Updated hapticsEnabled flag.
 */
const toggleHapticsSetting = () => {
  appSettings.hapticsEnabled = !appSettings.hapticsEnabled;
  saveAppSettings();
  return appSettings.hapticsEnabled;
};

/**
 * Returns the effective Music channel gain in [0, 1], returning 0 when Music is OFF.
 * @returns {number} Effective music volume ratio in [0, 1].
 */
const getMusicVolumeRatio = () => {
  if (!appSettings.musicEnabled) {
    return 0;
  }
  return clampAudioPercent(appSettings.musicVolume) / 100;
};

/**
 * Returns the effective SFX channel gain in [0, 1], returning 0 when SFX is OFF.
 * @returns {number} Effective SFX volume ratio in [0, 1].
 */
const getSfxVolumeRatio = () => {
  if (!appSettings.sfxEnabled) {
    return 0;
  }
  return clampAudioPercent(appSettings.sfxVolume) / 100;
};

/**
 * Updates and persists the Music ON/OFF toggle state.
 * @param {boolean} enabled - True to enable Music channel.
 * @returns {boolean} Updated musicEnabled flag.
 */
const setMusicEnabledSetting = (enabled) => {
  appSettings.musicEnabled = Boolean(enabled);
  saveAppSettings();
  return appSettings.musicEnabled;
};

/**
 * Updates and persists the Music volume percentage in [0, 100].
 * @param {number} percent - Target music percentage.
 * @returns {number} Clamped musicVolume percentage.
 */
const setMusicVolumeSetting = (percent) => {
  appSettings.musicVolume = clampAudioPercent(percent);
  saveAppSettings();
  return appSettings.musicVolume;
};

/**
 * Updates and persists the SFX ON/OFF toggle state.
 * @param {boolean} enabled - True to enable SFX channel.
 * @returns {boolean} Updated sfxEnabled flag.
 */
const setSfxEnabledSetting = (enabled) => {
  appSettings.sfxEnabled = Boolean(enabled);
  saveAppSettings();
  return appSettings.sfxEnabled;
};

/**
 * Updates and persists the SFX volume percentage in [0, 100].
 * @param {number} percent - Target SFX percentage.
 * @returns {number} Clamped sfxVolume percentage.
 */
const setSfxVolumeSetting = (percent) => {
  appSettings.sfxVolume = clampAudioPercent(percent);
  saveAppSettings();
  return appSettings.sfxVolume;
};

/**
 * Returns whether 360-degree Mouse Mode (mobile-style steering with in-game cursor hidden) is active.
 * @returns {boolean} True when Mouse Mode is enabled.
 */
const isMouseModeEnabled = () => {
  return Boolean(appSettings.mouseModeEnabled);
};

/**
 * Updates and persists the Mouse Mode toggle state (ON/OFF).
 * @param {boolean} enabled - True to enable Mouse Mode.
 * @returns {boolean} Updated mouseModeEnabled flag.
 */
const setMouseModeSetting = (enabled) => {
  appSettings.mouseModeEnabled = Boolean(enabled);
  saveAppSettings();
  return appSettings.mouseModeEnabled;
};

/**
 * Returns whether the Sharky mouse pointer is enabled in Mouse Mode (false = mouse as knob).
 * @returns {boolean} True for Sharky pointer, false for mouse-as-knob mode.
 */
const isMouseCursorEnabled = () => {
  return Boolean(appSettings.mouseCursorEnabled);
};

/**
 * Updates and persists the cursor toggle state (ON = Sharky pointer, OFF = mouse as knob).
 * @param {boolean} enabled - True for Sharky mouse pointer.
 * @returns {boolean} Updated mouseCursorEnabled flag.
 */
const setMouseCursorSetting = (enabled) => {
  appSettings.mouseCursorEnabled = Boolean(enabled);
  saveAppSettings();
  return appSettings.mouseCursorEnabled;
};

/**
 * Returns the normalized mouse sensitivity factor in [0.25, 2.0] (100% = 1.0).
 * @returns {number} Sensitivity multiplier.
 */
const getMouseSensitivityRatio = () => {
  return clampMouseSensitivity(appSettings.mouseSensitivity) / 100;
};

/**
 * Updates and persists mouse sensitivity percentage in [25, 200].
 * @param {number} percent - Target percentage value.
 * @returns {number} Clamped mouseSensitivity percentage.
 */
const setMouseSensitivitySetting = (percent) => {
  appSettings.mouseSensitivity = clampMouseSensitivity(percent);
  saveAppSettings();
  return appSettings.mouseSensitivity;
};

/**
 * Returns whether underwater blood VFX during Sharky's eating animation are enabled.
 * @returns {boolean} True when underwater blood clouds are enabled.
 */
const isBloodVfxEnabled = () => {
  return Boolean(appSettings.bloodVfxEnabled);
};

/**
 * Updates and persists the underwater Blood VFX toggle state (ON/OFF).
 * @param {boolean} enabled - True to display underwater blood VFX when eating.
 * @returns {boolean} Updated bloodVfxEnabled flag.
 */
const setBloodVfxSetting = (enabled) => {
  appSettings.bloodVfxEnabled = Boolean(enabled);
  saveAppSettings();
  return appSettings.bloodVfxEnabled;
};

/**
 * Returns whether visual Boss critical hit-zone feedback and wound badges are enabled.
 * @returns {boolean} True when hit-zone feedback is enabled (default false).
 */
const isHitZoneFeedbackEnabled = () => {
  return Boolean(appSettings.hitZoneFeedbackEnabled);
};

/**
 * Updates and persists the Boss critical hit-zone feedback toggle state (default OFF).
 * @param {boolean} enabled - True to show floating hit-zone callouts and wound badge.
 * @returns {boolean} Updated hitZoneFeedbackEnabled flag.
 */
const setHitZoneFeedbackSetting = (enabled) => {
  appSettings.hitZoneFeedbackEnabled = Boolean(enabled);
  saveAppSettings();
  return appSettings.hitZoneFeedbackEnabled;
};

/**
 * Returns the active KeyboardEvent code for a controller action's MAIN or ALT slot.
 * @param {string} action - Action key ("up", "dash", "finSlap", etc.).
 * @param {string} [slot="main"] - Slot key ("main" or "alt").
 * @returns {string} Assigned KeyboardEvent code or empty string.
 */
const getKeyBindingCode = (action, slot = "main") => {
  if (appSettings.keyBindings && appSettings.keyBindings[action]) {
    return appSettings.keyBindings[action][slot] || "";
  }
  const defaults = setDefaultKeyBindingsTemplate();
  if (defaults[action]) { return defaults[action][slot] || ""; }
  return "";
};

/**
 * Deterministically swaps an already assigned key across all MAIN and ALT slots.
 * @param {string} action - Target action key.
 * @param {string} slot - Target slot ("main" or "alt").
 * @param {string} code - Newly selected KeyboardEvent code.
 * @param {string} prev - Previous code in the target slot.
 * @returns {void}
 */
const swapExistingKeyCode = (action, slot, code, prev) => {
  for (let i = 0; i < KEY_BINDING_ACTIONS.length; i++) {
    const id = KEY_BINDING_ACTIONS[i].id;
    const entry = appSettings.keyBindings[id];
    if ((id !== action || slot !== "main") && entry.main === code) { entry.main = prev; }
    if ((id !== action || slot !== "alt") && entry.alt === code) { entry.alt = prev; }
  }
};

/**
 * Saves a new key code for an action's MAIN or ALT slot with conflict swapping.
 * @param {string} action - Target action key.
 * @param {string} code - New KeyboardEvent code.
 * @param {string} [slot="main"] - Target slot ("main" or "alt").
 * @returns {boolean} True when assignment succeeds.
 */
const setKeyBindingSetting = (action, code, slot = "main") => {
  if (!code || code === "Escape" || !appSettings.keyBindings || !appSettings.keyBindings[action]) { return false; }
  let targetSlot = "main";
  if (slot === "alt") { targetSlot = "alt"; }
  const prev = appSettings.keyBindings[action][targetSlot] || "";
  swapExistingKeyCode(action, targetSlot, code, prev);
  appSettings.keyBindings[action][targetSlot] = code;
  saveAppSettings();
  return true;
};

/**
 * Resets all 8 controller bindings (MAIN & ALT) to defaults and persists them.
 * @returns {Object} Reset keyBindings object.
 */
const resetKeyBindingsSetting = () => {
  appSettings.keyBindings = setDefaultKeyBindingsTemplate();
  saveAppSettings();
  return appSettings.keyBindings;
};

/**
 * Formats a KeyboardEvent code into a compact, readable label.
 * @param {string} code - KeyboardEvent code (e.g. "KeyW", "Space", "ShiftLeft").
 * @returns {string} Compact label (e.g. "W", "SPC", "L-SHIFT").
 */
const formatKeyCodeLabel = (code) => {
  if (!code) { return "-"; }
  if (code === "Space") { return "SPC"; }
  if (code === "ShiftLeft") { return "L-SHIFT"; }
  if (code === "ShiftRight") { return "R-SHIFT"; }
  if (code === "ControlLeft" || code === "ControlRight") { return "CTRL"; }
  if (code === "AltLeft" || code === "AltRight") { return "ALT"; }
  if (code.indexOf("Key") === 0) { return code.slice(3).toUpperCase(); }
  if (code.indexOf("Digit") === 0) { return code.slice(5); }
  if (code.indexOf("Arrow") === 0) { return code.slice(5).toUpperCase(); }
  return code.toUpperCase();
};
