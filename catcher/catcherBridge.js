const catcherBridgeState = {
  source: "engine",
  catcherPath: "catcher/catcher.html",
  returnPath: "../index.html",
  hasLocationReplace: false,
  isRedirecting: false
};

/**
 * Resolves the relative return filename of the active caller page (engine or homepage).
 * @returns {string} Safe relative return path passed to the standalone catcher page.
 */
const resolveCurrentReturnPath = () => {
  const rawPath = String((window.location && window.location.pathname) || "");
  const parts = rawPath.split("/");
  const fileName = parts[parts.length - 1] || "index.html";
  if (fileName.indexOf(".html") < 0) {
    return "../index.html";
  }
  return "../" + fileName;
};

/**
 * Central && gate checked before navigating to the standalone catcher page.
 * @returns {boolean} True when location.replace is available and no redirect is active.
 */
const canNavigateToCatcher = () => {
  return Boolean(catcherBridgeState.hasLocationReplace && catcherBridgeState.catcherPath && !catcherBridgeState.isRedirecting);
};

/**
 * Builds the deterministic relative URL to the standalone default catcher page.
 * @param {string} reason - Fault reason key ("boot", "asset", "offline", "race", "container").
 * @param {string} source - Caller role ("engine" or "homepage").
 * @returns {string} Relative catcher URL with encoded query parameters.
 */
const buildDefaultCatcherUrl = (reason, source) => {
  const safeReason = encodeURIComponent(String(reason || "boot").toLowerCase());
  const safeSource = encodeURIComponent(String(source || catcherBridgeState.source).toLowerCase());
  const safeFrom = encodeURIComponent(catcherBridgeState.returnPath);
  return catcherBridgeState.catcherPath + "?reason=" + safeReason + "&source=" + safeSource + "&from=" + safeFrom;
};

/**
 * Initializes the triangle bridge for engine or homepage and binds the offline handler.
 * @param {string} source - Caller role ("engine" or "homepage").
 * @param {string} catcherPath - Relative path to the standalone catcher page.
 * @returns {void}
 */
const initDefaultCatcherBridge = (source, catcherPath) => {
  catcherBridgeState.source = String(source || "engine").toLowerCase();
  if (catcherPath) {
    catcherBridgeState.catcherPath = String(catcherPath);
  }
  catcherBridgeState.returnPath = resolveCurrentReturnPath();
  catcherBridgeState.hasLocationReplace = Boolean(typeof window === "object" && window.location && typeof window.location.replace === "function");
  catcherBridgeState.isRedirecting = false;
  if (typeof window === "object") {
    window.onoffline = () => { openDefaultCatcher("offline", catcherBridgeState.source); };
  }
};

/**
 * Redirects the engine or homepage in real time to the standalone default catcher page.
 * @param {string} reason - Fault reason key ("boot", "asset", "offline", "race", "container").
 * @param {string} source - Optional caller role ("engine" or "homepage").
 * @returns {string} Navigated catcher URL or empty string when blocked by the gate.
 */
const openDefaultCatcher = (reason, source) => {
  if (!canNavigateToCatcher()) {
    return "";
  }
  const targetUrl = buildDefaultCatcherUrl(reason, source);
  catcherBridgeState.isRedirecting = true;
  window.location.replace(targetUrl);
  return targetUrl;
};

/**
 * Compatibility alias forwarding boot-contract fault redirects to openDefaultCatcher.
 * @param {string} reason - Fault reason key for the standalone catcher page.
 * @param {string} source - Optional caller role ("engine" or "homepage").
 * @returns {string} Navigated catcher URL or empty string when blocked by the gate.
 */
const showDefaultCatcher = (reason, source) => {
  return openDefaultCatcher(reason, source);
};
