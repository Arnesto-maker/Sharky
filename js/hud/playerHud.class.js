/**
 * OOP player HUD component managing health, EXP, stamina, counters, armour, and buy hint state.
 */
class PlayerHud {
  health = 100;
  exp = 45;
  stamina = 100;
  coins = 0;
  poison = 0;
  armourVisible = true;
  buyHintVisible = false;
  buyHintBlinking = false;

  /**
   * Initializes HUD state and renders all default HUD values through render.js and ui.js bridges.
   */
  constructor() {
    this.initDefaults();
  }

  /**
   * Clamps a numeric HUD percentage cleanly into the [0, 100] integer range.
   * @param {number} value - Raw numeric percentage value.
   * @returns {number} Clamped integer percentage in [0, 100].
   */
  clampPercent(value) {
    if (!Number.isFinite(value)) {
      return 0;
    }
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  /**
   * Normalizes a collectible counter into a non-negative integer.
   * @param {number} count - Raw item count.
   * @returns {number} Non-negative integer count.
   */
  sanitizeCount(count) {
    if (!Number.isFinite(count)) {
      return 0;
    }
    return Math.max(0, Math.floor(count));
  }

  /**
   * Snaps a health percentage to the nearest discrete 20-step status-bar sprite level.
   * @param {number} percent - Health percentage in [0, 100].
   * @returns {number} Discrete sprite step (0, 20, 40, 60, 80, or 100).
   */
  resolveHealthStep(percent) {
    const clamped = this.clampPercent(percent);
    return Math.round(clamped / 20) * 20;
  }

  /**
   * Updates internal health step and renders the purple life status-bar sprite.
   * @param {number} percent - Health percentage in [0, 100].
   * @returns {void}
   */
  setHealth(percent) {
    this.health = this.resolveHealthStep(percent);
    if (typeof renderHealthBarDom === "function") {
      renderHealthBarDom(this.health);
    }
  }

  /**
   * Updates internal experience percentage and renders the red CSS experience bar.
   * @param {number} percent - Experience fill percentage in [0, 100].
   * @returns {void}
   */
  setExp(percent) {
    this.exp = this.clampPercent(percent);
    if (typeof renderBarFillDom === "function") {
      renderBarFillDom("hud-exp-bar", "hud-exp-fill", this.exp);
    }
  }

  /**
   * Updates internal stamina percentage and renders the green CSS stamina bar.
   * @param {number} percent - Stamina fill percentage in [0, 100].
   * @returns {void}
   */
  setStamina(percent) {
    this.stamina = this.clampPercent(percent);
    if (typeof renderBarFillDom === "function") {
      renderBarFillDom("hud-stamina-bar", "hud-stamina-fill", this.stamina);
    }
  }

  /**
   * Updates internal coin count and renders the HUD coin counter label.
   * @param {number} count - Collected coin count.
   * @returns {void}
   */
  setCoins(count) {
    this.coins = this.sanitizeCount(count);
    if (typeof renderTextById === "function") {
      renderTextById("hud-coin-count", String(this.coins));
    }
  }

  /**
   * Updates internal poison bottle count and renders the HUD poison counter label.
   * @param {number} count - Collected poison bottle count.
   * @returns {void}
   */
  setPoison(count) {
    this.poison = this.sanitizeCount(count);
    if (typeof renderTextById === "function") {
      renderTextById("hud-poison-count", String(this.poison));
    }
  }

  /**
   * Updates internal armour visibility and toggles the armour HUD slot via ui.js.
   * @param {boolean} isVisible - True to display the armour icon slot.
   * @returns {void}
   */
  setArmourVisible(isVisible) {
    this.armourVisible = Boolean(isVisible);
    if (typeof setElementVisibilityDom === "function") {
      setElementVisibilityDom("hud-armour-slot", this.armourVisible);
    }
  }

  /**
   * Updates internal buy hint state and toggles visibility and blinking pulse via ui.js.
   * @param {boolean} isVisible - True when coin threshold is met.
   * @param {boolean} isBlinking - True to activate accessible blinking emphasis.
   * @returns {void}
   */
  setBuyHintState(isVisible, isBlinking) {
    this.buyHintVisible = Boolean(isVisible);
    this.buyHintBlinking = this.buyHintVisible && Boolean(isBlinking);
    if (typeof setElementVisibilityDom === "function") {
      setElementVisibilityDom("hud-buy-hint", this.buyHintVisible);
    }
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("hud-buy-hint", "hud-buy-hint--blink", this.buyHintBlinking);
    }
  }

  /**
   * Resets all HUD metrics and shop buy hint to their initial default values.
   * @returns {void}
   */
  initDefaults() {
    this.setHealth(100);
    this.setExp(45);
    this.setStamina(100);
    this.setCoins(0);
    this.setPoison(0);
    this.setArmourVisible(true);
    this.setBuyHintState(false, false);
  }
}
