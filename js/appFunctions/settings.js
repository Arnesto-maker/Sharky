const SETTINGS_STORAGE_KEY = "sharky_light_world_settings_v1";

const appSettings = {
  hapticsEnabled: true,
  cameraKickEnabled: true,
  musicEnabled: true,
  musicVolume: 50,
  sfxEnabled: true,
  sfxVolume: 65,
};

/**
 * Loads persisted user settings from localStorage when available.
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
 * Copies valid boolean flags from parsed storage into appSettings.
 * @param {Object} parsed - Parsed settings JSON object.
 * @returns {void}
 */
const applyStoredSettings = (parsed) => {
  if (!parsed || typeof parsed !== "object") {
    return;
  }
  if (typeof parsed.hapticsEnabled === "boolean") {
    appSettings.hapticsEnabled = parsed.hapticsEnabled;
  }
  if (typeof parsed.cameraKickEnabled === "boolean") {
    appSettings.cameraKickEnabled = parsed.cameraKickEnabled;
  }
  applyStoredAudioSettings(parsed);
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
 * Checks whether a small mobile viewport is currently held in portrait orientation.
 * @returns {boolean} True when portrait lock should pause simulation.
 */
const isLandscapeLocked = () => {
  if (typeof window === "undefined") {
    return false;
  }
  return window.innerWidth < 680 && window.innerHeight > window.innerWidth;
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
 * Toggles user haptics preference, persists it, and returns the new state.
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
