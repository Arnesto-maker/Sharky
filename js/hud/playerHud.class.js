/**
 * OOP player HUD for the modern curved-corner module, mobile strip, Roman level, score, and dimming.
 */
class PlayerHud {
  static ROMAN_LEVELS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  health = 100;
  exp = 0;
  stamina = 100;
  coins = 0;
  poison = 0;
  score = 0;
  armourVisible = true;
  buyHintVisible = false;
  buyHintBlinking = false;
  initialized = false;
  lastCombatKey = "";
  lastFadeKey = "";

  /**
   * Initializes all default values of the player HUD via render.js and ui.js.
   */
  constructor() {
    this.initDefaults();
  }

  /**
   * Converts a numeric level (1 to 10) into the corresponding Roman numeral (I to X).
   * @param {number} level - Current player level.
   * @returns {string} Roman level ("I" to "X").
   */
  static toRomanLevel(level) {
    const idx = Math.max(1, Math.min(10, Math.round(level || 1)));
    return PlayerHud.ROMAN_LEVELS[idx] || "I";
  }

  /**
   * Deterministically clamps a numeric percentage value to the integer interval [0, 100].
   * @param {number} value - Raw percentage value.
   * @returns {number} Clamped percentage between 0 and 100.
   */
  clampPercent(value) {
    if (!Number.isFinite(value)) { return 0; }
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  /**
   * Normalizes a collectible counter to a non-negative integer.
   * @param {number} count - Raw counter value.
   * @returns {number} Non-negative integer.
   */
  sanitizeCount(count) {
    if (!Number.isFinite(count)) { return 0; }
    return Math.max(0, Math.floor(count));
  }

  /**
   * Updates the HP percentage display on the desktop vitality arc and mobile strip.
   * @param {number} percent - Health in percent [0, 100].
   * @returns {void}
   */
  setHealth(percent) {
    const next = this.clampPercent(percent);
    if (this.initialized && this.health === next) { return; }
    this.health = next;
    if (typeof renderHealthBarDom === "function") {
      renderHealthBarDom(this.health);
    }
  }

  /**
   * Updates the EXP fill (dark -> bright) inside the Roman level orb on desktop & mobile.
   * @param {number} percent - EXP progress in percent [0, 100].
   * @returns {void}
   */
  setExp(percent) {
    const next = this.clampPercent(percent);
    if (this.initialized && this.exp === next) { return; }
    this.exp = next;
    if (typeof renderExpOrbDom === "function") {
      renderExpOrbDom(this.exp);
    }
  }

  /**
   * Updates the stamina fill on the desktop SVG arc and mobile lightning bar.
   * @param {number} percent - Stamina in percent [0, 100].
   * @returns {void}
   */
  setStamina(percent) {
    const next = this.clampPercent(percent);
    if (this.initialized && this.stamina === next) { return; }
    this.stamina = next;
    if (typeof renderStaminaBarDom === "function") {
      renderStaminaBarDom(this.stamina);
    }
  }

  /**
   * Updates the top-right single-coin counter (desktop & mobile) with no max cap.
   * @param {number} count - Collected single coins.
   * @returns {void}
   */
  setCoins(count) {
    const next = this.sanitizeCount(count);
    if (this.initialized && this.coins === next) { return; }
    this.coins = next;
    if (typeof renderCurrencyCountDom === "function") {
      renderCurrencyCountDom("coin", this.coins);
    }
  }

  /**
   * Updates the top-right poison bottle counter (desktop & mobile).
   * @param {number} count - Collected poison bottles.
   * @returns {void}
   */
  setPoison(count) {
    const next = this.sanitizeCount(count);
    if (this.initialized && this.poison === next) { return; }
    this.poison = next;
    if (typeof renderCurrencyCountDom === "function") {
      renderCurrencyCountDom("poison", this.poison);
    }
  }

  /**
   * Updates the visibility and active state of the bubble armor shield indicator.
   * @param {boolean} isVisible - True while bubble armor is active.
   * @returns {void}
   */
  setArmourVisible(isVisible) {
    const next = Boolean(isVisible);
    if (this.initialized && this.armourVisible === next) { return; }
    this.armourVisible = next;
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("hud-armor-group", "hud-vital--inactive", !this.armourVisible);
      setElementClassStateDom("mob-armor-row", "hud-vital--inactive", !this.armourVisible);
    }
  }

  /**
   * Controls market hint highlighting upon reaching the minimum coin threshold.
   * @param {boolean} isVisible - True when at least 2 coins have been collected.
   * @param {boolean} isBlinking - True for accessible pulsing of the market trigger.
   * @returns {void}
   */
  setBuyHintState(isVisible, isBlinking) {
    const vis = Boolean(isVisible);
    const blink = vis && Boolean(isBlinking);
    if (this.initialized && this.buyHintVisible === vis && this.buyHintBlinking === blink) { return; }
    this.buyHintVisible = vis;
    this.buyHintBlinking = blink;
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("hud-market-btn", "hud-buy-hint--blink", this.buyHintBlinking);
      setElementClassStateDom("mob-market-btn", "hud-buy-hint--blink", this.buyHintBlinking);
    }
  }

  /**
   * Resets all HUD metrics to their initial values at game start.
   * @returns {void}
   */
  initDefaults() {
    this.initialized = false;
    this.lastCombatKey = "";
    this.lastFadeKey = "";
    this.setHealth(100);
    this.setExp(0);
    this.setStamina(100);
    this.setCoins(0);
    this.setPoison(0);
    this.setArmourVisible(true);
    this.setBuyHintState(false, false);
    this.initialized = true;
  }

  /**
   * Computes a compact dirty-check key across combat vitals, mode, ammo, and quantized cooldowns.
   * @param {Character} char - Playable Sharky.
   * @param {string} roman - Roman numeral level string.
   * @returns {string} Deterministic dirty-check signature.
   */
  buildCombatDirtyKey(char, roman) {
    const armorPct = Math.round((char.bubbleArmor / Math.max(1, char.maxBubbleArmor)) * 100);
    const dCd = Math.round(Math.min(1, char.dashCooldownSec / Math.max(0.01, CombatConfig.getDashCooldownSec(char.level))) * 100);
    const rCd = Math.round(Math.min(1, char.rangeCooldownSec / Math.max(0.01, CombatConfig.getRangeCooldownSec(char.level, char.activeRangeMode))) * 100);
    const sCd = Math.round(Math.min(1, char.finSlapCooldownSec / Math.max(0.01, CombatConfig.getFinSlapCooldownSec(char.level))) * 100);
    const canCyc = typeof computeCanCycleProjectile === "function" && computeCanCycleProjectile(char);
    let bState = "hidden";
    if (char.bubbleEffect && char.bubbleEffect.state) { bState = char.bubbleEffect.state; }
    return roman + "|" + this.score + "|" + armorPct + "|" + bState + "|" + char.skillPoints + "|" + char.activeRangeMode + "|" + char.poisonAmmo + "|" + canCyc + "|" + dCd + "|" + rCd + "|" + sCd + "|" + (char.staminaFeedbackSec > 0);
  }

  /**
   * Applies bubble dome crack, hit jitter, and pop shatter classes to a single HUD dome element.
   * @param {string} domeId - Target bubble dome DOM ID.
   * @param {boolean} hasBubble - True while bubble armor is active (> 0).
   * @param {number} pct - Bubble armor percentage in [0, 100].
   * @param {string} bState - Active BubbleArmorEffect state token.
   * @returns {void}
   */
  applyBubbleDomeStateDom(domeId, hasBubble, pct, bState) {
    setElementClassStateDom(domeId, "mob-bubble--crack-1", hasBubble && pct <= 66 && pct > 33);
    setElementClassStateDom(domeId, "mob-bubble--crack-2", hasBubble && pct <= 33);
    setElementClassStateDom(domeId, "mob-bubble--hit", hasBubble && bState === "hit");
    setElementClassStateDom(domeId, "mob-bubble--pop", bState === "pop");
  }

  /**
   * Synchronizes the desktop and mobile 3D bubble dome crack stages, hit jitter, and pop state.
   * @param {Character} char - Playable Sharky.
   * @returns {void}
   */
  syncMobileBubbleDome(char) {
    if (typeof setElementClassStateDom !== "function") { return; }
    const pct = Math.round((char.bubbleArmor / Math.max(1, char.maxBubbleArmor)) * 100);
    let bState = "hidden";
    if (char.bubbleEffect && char.bubbleEffect.state) { bState = char.bubbleEffect.state; }
    const hasBubble = char.hasBubbleArmor && pct > 0;
    this.applyBubbleDomeStateDom("hud-armor-group", hasBubble, pct, bState);
    this.applyBubbleDomeStateDom("mob-armor-row", hasBubble, pct, bState);
  }

  /**
   * Synchronizes Roman level, vitals, score, skill badges, mode, and cooldowns only on change.
   * @param {Character} char - Playable Sharky.
   * @returns {void}
   */
  syncCombatState(char) {
    this.score = this.sanitizeCount(char.score || 0);
    const roman = PlayerHud.toRomanLevel(char.level);
    const key = this.buildCombatDirtyKey(char, roman);
    if (key === this.lastCombatKey) { return; }
    this.lastCombatKey = key;
    if (typeof renderCombatHudDom === "function") { renderCombatHudDom(char, roman); }
    this.syncMobileBubbleDome(char);
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("hud-market-btn", "hud-trigger--alert", char.skillPoints > 0);
      setElementClassStateDom("mob-market-btn", "hud-trigger--alert", char.skillPoints > 0);
      setElementClassStateDom("hud-corner-module", "hud-stamina--low", char.staminaFeedbackSec > 0);
    }
  }

  /**
   * Dims desktop corner module or mobile right HUD to 30% opacity when an entity is < 90px away.
   * @param {Character} char - Playable Sharky.
   * @param {Array<Enemy>} enemies - Active enemy list.
   * @param {Array<EdibleCorpse>} corpses - Active corpse list.
   * @param {number} camX - Active camera X offset.
   * @returns {boolean} True if at least one HUD zone is dimmed.
   */
  updateProximityFade(char, enemies, corpses, camX) {
    const nearLeft = this.isAnyEntityInZone(char, enemies, corpses, camX, "left");
    const nearRight = this.isAnyEntityInZone(char, enemies, corpses, camX, "right");
    const key = String(nearLeft) + "|" + String(nearRight);
    if (key !== this.lastFadeKey && typeof setElementClassStateDom === "function") {
      this.lastFadeKey = key;
      setElementClassStateDom("hud-skill-dock", "hud-cluster--faded", nearLeft);
      setElementClassStateDom("hud-touch-skills", "hud-cluster--faded", nearRight);
    }
    return nearLeft || nearRight;
  }

  /**
   * Checks all game entities against the left desktop corner or right mobile arc zone.
   * @param {Character} char - Playable Sharky.
   * @param {Array<Enemy>} enemies - Active enemy list.
   * @param {Array<EdibleCorpse>} corpses - Active corpse list.
   * @param {number} camX - Active camera X offset.
   * @param {string} side - Zone key ("left" or "right").
   * @returns {boolean} True if any entity lies inside the zone.
   */
  isAnyEntityInZone(char, enemies, corpses, camX, side) {
    const sc = char.getCollisionCenter();
    if (this.isPointInFadeZone(sc.cx + camX, sc.cy, side)) { return true; }
    for (let i = 0; i < enemies.length; i++) {
      const ec = enemies[i].getCollisionCenter();
      if (this.isPointInFadeZone(ec.cx + camX, ec.cy, side)) { return true; }
    }
    for (let i = 0; i < corpses.length; i++) {
      const cc = corpses[i].getCenter();
      if (this.isPointInFadeZone(cc.cx + camX, cc.cy, side)) { return true; }
    }
    return false;
  }

  /**
   * Checks whether a canvas screen point lies in the 90px proximity zone (bottom center stays clear).
   * @param {number} sx - Screen X in the 2048px design space.
   * @param {number} sy - Screen Y in the 1280px design space.
   * @param {string} [side="left"] - Zone side ("left" for corner module, "right" for touch arc).
   * @returns {boolean} True inside the respective proximity zone.
   */
  isPointInFadeZone(sx, sy, side = "left") {
    const vw = DrawableObject.viewportWidth;
    if (side === "right") {
      return sx >= vw - 588 && sx <= vw && sy >= 780;
    }
    return sx >= 0 && sx <= 660 && sy >= 760;
  }
}
