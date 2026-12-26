const CATCHER_COPY = {
  de: {
    heading: "Problem aufgetreten:",
    onlineRestored: "Verbindung wiederhergestellt — du kannst jetzt fortfahren.",
    retrying: "Wird geladen...",
    scenarios: {
      offline: {
        body: "Deine Internetverbindung wurde unterbrochen. Bitte prüfe dein WLAN oder mobiles Netz und versuche es erneut.",
        action: "Erneut versuchen",
        ref: "Ref: NET_OFFLINE"
      },
      race: {
        body: "Einige Inhalte laden gerade zu langsam. Bitte warte einen kurzen Moment und starte den Ladevorgang erneut.",
        action: "Erneut laden",
        ref: "Ref: LOAD_TIMEOUT"
      },
      boot: {
        body: "Die Anwendung konnte nicht vollständig gestartet werden. Bitte kehre zurück und starte einen sauberen Neustart.",
        action: "Zurück zum Spiel",
        ref: "Ref: BOOT_CHECK"
      },
      asset: {
        body: "Einige Medien oder Spielinhalte konnten nicht geladen werden. Bitte prüfe deine Verbindung und versuche es erneut.",
        action: "Erneut laden",
        ref: "Ref: ASSET_LOAD"
      },
      container: {
        body: "Der Spielbereich konnte nicht sauber initialisiert werden. Bitte kehre zur Startseite zurück und versuche es erneut.",
        action: "Zur Startseite",
        ref: "Ref: CONTAINER_INIT"
      }
    }
  },
  en: {
    heading: "Problem occurred:",
    onlineRestored: "Connection restored — you can continue now.",
    retrying: "Loading...",
    scenarios: {
      offline: {
        body: "Your internet connection was lost. Please check your Wi-Fi or mobile network and try again.",
        action: "Try again",
        ref: "Ref: NET_OFFLINE"
      },
      race: {
        body: "Some content is taking too long to load. Please wait a brief moment and try loading again.",
        action: "Retry loading",
        ref: "Ref: LOAD_TIMEOUT"
      },
      boot: {
        body: "The application could not finish starting. Please return and perform a clean restart.",
        action: "Back to game",
        ref: "Ref: BOOT_CHECK"
      },
      asset: {
        body: "Some media or game assets could not be loaded. Please check your connection and try again.",
        action: "Retry loading",
        ref: "Ref: ASSET_LOAD"
      },
      container: {
        body: "The application container could not be initialized cleanly. Please return to the homepage and try again.",
        action: "Back to homepage",
        ref: "Ref: CONTAINER_INIT"
      }
    }
  }
};

const SAFE_RETURN_PATH_RE = /^(?:\.\.\/|\.\/)?[a-zA-Z0-9_./-]+\.html(?:[?#][a-zA-Z0-9_=&%.-]*)?$/;

const catcherPageState = {
  lang: "de",
  reason: "boot",
  source: "engine",
  returnUrl: "../index.html",
  hasLocationReplace: false
};

/**
 * Detects the default display language ("de" or "en") from the browser locale.
 * @returns {string} Active language code ("de" or "en").
 */
const detectDefaultCatcherLang = () => {
  const raw = String(navigator.language || "de").toLowerCase();
  if (raw.indexOf("de") === 0) {
    return "de";
  }
  return "en";
};

/**
 * Collects all required DOM elements of the standalone default catcher page.
 * @returns {Object} Object holding references to all catcher page DOM elements.
 */
const getCatcherPageElements = () => {
  return {
    page: document.getElementById("default-catcher-page"),
    heading: document.getElementById("default-catcher-heading"),
    body: document.getElementById("default-catcher-body"),
    action: document.getElementById("default-catcher-action"),
    ref: document.getElementById("default-catcher-ref"),
    onlineHint: document.getElementById("default-catcher-online-hint"),
    deBtn: document.getElementById("default-catcher-lang-de"),
    enBtn: document.getElementById("default-catcher-lang-en")
  };
};

/**
 * Central && gate checked before rendering or updating catcher page text.
 * @param {Object} els - Collected catcher page DOM references.
 * @returns {boolean} True when all required anchor nodes exist.
 */
const canRenderCatcherPage = (els) => {
  return Boolean(els && els.page && els.heading && els.body && els.action && els.ref);
};

/**
 * Normalizes an error reason string to a known scenario key in CATCHER_COPY.
 * @param {string} reason - Incoming error reason key.
 * @returns {string} Validated scenario key.
 */
const resolveCatcherReason = (reason) => {
  const key = String(reason || "boot").toLowerCase();
  if (CATCHER_COPY.de.scenarios[key]) {
    return key;
  }
  return "boot";
};

/**
 * Normalizes the caller source identifier to "homepage" or "engine".
 * @param {string} source - Incoming caller source identifier.
 * @returns {string} Normalized source name.
 */
const resolveCatcherSource = (source) => {
  if (String(source || "").toLowerCase() === "homepage") {
    return "homepage";
  }
  return "engine";
};

/**
 * Validates a return path against a strict relative allowlist to prevent open redirects.
 * @param {string} rawFrom - Raw ?from= query parameter value.
 * @returns {string} Safe relative HTML return path.
 */
const resolveSafeReturnUrl = (rawFrom) => {
  const cleaned = String(rawFrom || "").trim();
  if (!cleaned || cleaned.indexOf(":") >= 0 || cleaned.indexOf("//") >= 0 || cleaned.indexOf("\\") >= 0) {
    return "../index.html";
  }
  if (SAFE_RETURN_PATH_RE.test(cleaned)) {
    return cleaned;
  }
  return "../index.html";
};

/**
 * Parses reason, source, and returnUrl from the catcher page URL query string.
 * @param {boolean} hasSearchParams - True when URLSearchParams was verified at boot.
 * @returns {{reason: string, source: string, returnUrl: string}} Parsed query payload.
 */
const readCatcherQueryParams = (hasSearchParams) => {
  if (!hasSearchParams || !window.location) {
    return { reason: "boot", source: "engine", returnUrl: "../index.html" };
  }
  const params = new URLSearchParams(window.location.search || "");
  return {
    reason: resolveCatcherReason(params.get("reason")),
    source: resolveCatcherSource(params.get("source")),
    returnUrl: resolveSafeReturnUrl(params.get("from"))
  };
};

/**
 * Synchronizes active styles and aria-pressed state of the DE/EN language toggles.
 * @param {Object} els - Collected catcher page DOM references.
 * @param {string} lang - Active language code ("de" or "en").
 * @returns {void}
 */
const syncCatcherLangButtons = (els, lang) => {
  if (els.deBtn) {
    els.deBtn.classList.toggle("catcher-lang-btn--active", lang === "de");
    els.deBtn.setAttribute("aria-pressed", String(lang === "de"));
  }
  if (els.enBtn) {
    els.enBtn.classList.toggle("catcher-lang-btn--active", lang === "en");
    els.enBtn.setAttribute("aria-pressed", String(lang === "en"));
  }
};

/**
 * Renders all visible catcher page labels safely via innerText without HTML injection.
 * @param {Object} els - Collected catcher page DOM references.
 * @returns {void}
 */
const renderCatcherPageText = (els) => {
  const pack = CATCHER_COPY[catcherPageState.lang] || CATCHER_COPY.de;
  const item = pack.scenarios[catcherPageState.reason] || pack.scenarios.boot;
  document.documentElement.setAttribute("lang", catcherPageState.lang);
  els.heading.innerText = pack.heading;
  els.body.innerText = item.body;
  els.action.innerText = item.action;
  els.ref.innerText = item.ref;
  if (els.onlineHint && !els.onlineHint.classList.contains("d-none")) {
    els.onlineHint.innerText = pack.onlineRestored;
  }
  syncCatcherLangButtons(els, catcherPageState.lang);
};

/**
 * Displays the live connection-restored banner when the browser comes back online.
 * @returns {void}
 */
const showOnlineRestoredHint = () => {
  const els = getCatcherPageElements();
  if (!canRenderCatcherPage(els) || !els.onlineHint) {
    return;
  }
  const pack = CATCHER_COPY[catcherPageState.lang] || CATCHER_COPY.de;
  els.onlineHint.innerText = pack.onlineRestored;
  els.onlineHint.classList.remove("d-none");
};

/**
 * Initializes the standalone default catcher page from the body onload hook.
 * @returns {void}
 */
const initDefaultCatcherPage = () => {
  const hasParams = typeof URLSearchParams === "function";
  const query = readCatcherQueryParams(hasParams);
  catcherPageState.lang = detectDefaultCatcherLang();
  catcherPageState.reason = query.reason; catcherPageState.source = query.source;
  catcherPageState.returnUrl = query.returnUrl;
  catcherPageState.hasLocationReplace = Boolean(window.location && typeof window.location.replace === "function");
  const els = getCatcherPageElements();
  if (!canRenderCatcherPage(els)) { return; }
  renderCatcherPageText(els); els.action.focus();
  window.ononline = () => { showOnlineRestoredHint(); };
};

/**
 * Switches the live catcher page display language between DE and EN.
 * @param {string} lang - Target language code ("de" or "en").
 * @returns {void}
 */
const setDefaultCatcherLang = (lang) => {
  if (lang !== "de" && lang !== "en") {
    return;
  }
  catcherPageState.lang = lang;
  const els = getCatcherPageElements();
  if (!canRenderCatcherPage(els)) {
    return;
  }
  renderCatcherPageText(els);
};

/**
 * Navigates safely back to the validated origin page (engine or homepage).
 * @returns {string} Safe relative return URL.
 */
const retryDefaultCatcher = () => {
  const els = getCatcherPageElements();
  const pack = CATCHER_COPY[catcherPageState.lang] || CATCHER_COPY.de;
  if (canRenderCatcherPage(els)) {
    els.action.innerText = pack.retrying;
  }
  if (catcherPageState.hasLocationReplace) {
    window.location.replace(catcherPageState.returnUrl);
  }
  return catcherPageState.returnUrl;
};
