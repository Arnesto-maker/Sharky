const SETTINGS_STORAGE_KEY = "sharky_light_world_settings_v1";

const appSettings = {
  hapticsEnabled: true,
  cameraKickEnabled: true,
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
