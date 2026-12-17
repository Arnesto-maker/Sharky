/**
 * Clamps a numeric HUD percentage value cleanly into the [0, 100] integer range.
 * @param {number} value - Raw percentage value.
 * @returns {number} Clamped integer percentage in [0, 100].
 */
const clampHudPercent = (value) => {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
};

/**
 * Snaps a HUD percentage to the nearest available 20-step status-bar sprite level.
 * @param {number} percent - Target health percentage in [0, 100].
 * @returns {number} Discrete sprite step (0, 20, 40, 60, 80, or 100).
 */
const resolveHealthStep = (percent) => {
  const clamped = clampHudPercent(percent);
  return Math.round(clamped / 20) * 20;
};

/**
 * Updates the purple life status-bar sprite and ARIA progress value.
 * @param {number} percent - Health percentage in [0, 100].
 * @returns {void}
 */
const setHudHealth = (percent) => {
  const step = resolveHealthStep(percent);
  const img = document.getElementById("hud-health-img");
  const bar = document.getElementById("hud-health-bar");
  if (img) {
    img.setAttribute("src", "assets/hud/status-bars/purple/life/" + step + ".png");
  }
  if (bar) {
    bar.setAttribute("aria-valuenow", String(step));
  }
};

/**
 * Updates width and ARIA progress attributes on a CSS-rendered HUD bar.
 * @param {string} trackId - DOM ID of the outer progressbar track.
 * @param {string} fillId - DOM ID of the inner colored fill element.
 * @param {number} percent - Target fill percentage in [0, 100].
 * @returns {void}
 */
const setHudBarFill = (trackId, fillId, percent) => {
  const clamped = clampHudPercent(percent);
  const track = document.getElementById(trackId);
  const fill = document.getElementById(fillId);
  if (fill) {
    fill.style.width = clamped + "%";
  }
  if (track) {
    track.setAttribute("aria-valuenow", String(clamped));
  }
};

/**
 * Sets the red CSS experience bar percentage.
 * @param {number} percent - Experience fill percentage in [0, 100].
 * @returns {void}
 */
const setHudExp = (percent) => {
  setHudBarFill("hud-exp-bar", "hud-exp-fill", percent);
};

/**
 * Sets the green CSS stamina bar percentage.
 * @param {number} percent - Stamina fill percentage in [0, 100].
 * @returns {void}
 */
const setHudStamina = (percent) => {
  setHudBarFill("hud-stamina-bar", "hud-stamina-fill", percent);
};

/**
 * Writes a non-negative integer count XSS-safely into a HUD counter element.
 * @param {string} elementId - DOM ID of the numeric HUD label.
 * @param {number} count - Collected item count.
 * @returns {void}
 */
const setHudCounter = (elementId, count) => {
  const el = document.getElementById(elementId);
  if (!el) {
    return;
  }
  let safe = 0;
  if (Number.isFinite(count)) {
    safe = Math.max(0, Math.floor(count));
  }
  el.innerText = String(safe);
};

/**
 * Sets the collected coin counter number in the HUD.
 * @param {number} count - Collected coin count.
 * @returns {void}
 */
const setHudCoins = (count) => {
  setHudCounter("hud-coin-count", count);
};

/**
 * Sets the collected poison bottle counter number in the HUD.
 * @param {number} count - Collected poison bottle count.
 * @returns {void}
 */
const setHudPoison = (count) => {
  setHudCounter("hud-poison-count", count);
};

/**
 * Toggles visibility of the icon-only armour slot via d-none.
 * @param {boolean} isVisible - True to display the armour icon slot.
 * @returns {void}
 */
const setHudArmourVisible = (isVisible) => {
  const slot = document.getElementById("hud-armour-slot");
  if (!slot) {
    return;
  }
  if (isVisible) {
    slot.classList.remove("d-none");
  } else {
    slot.classList.add("d-none");
  }
};

/**
 * Shows or hides the shop buy hint and toggles its accessible blinking emphasis.
 * @param {boolean} isVisible - True when coin threshold is met (2a), false to hide (2b).
 * @param {boolean} isBlinking - True to enable gentle blinking pulse.
 * @returns {void}
 */
const setHudBuyHintState = (isVisible, isBlinking) => {
  const hint = document.getElementById("hud-buy-hint");
  if (!hint) { return; }
  if (isVisible) { hint.classList.remove("d-none"); }
  else { hint.classList.add("d-none"); }
  if (isVisible && isBlinking) { hint.classList.add("hud-buy-hint--blink"); }
  else { hint.classList.remove("hud-buy-hint--blink"); }
};

/**
 * Initializes default HUD parameter values including hidden shop hint below coin threshold.
 * @returns {void}
 */
const initHudDefaults = () => {
  setHudHealth(100);
  setHudExp(45);
  setHudStamina(100);
  setHudCoins(0);
  setHudPoison(0);
  setHudArmourVisible(true);
  setHudBuyHintState(false, false);
};
