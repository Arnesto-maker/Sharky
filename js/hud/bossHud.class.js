/**
 * Manages the dynamic boss fight HUD (bubble armor layer over red HP, ms timer, icons, and +15,000 bonus).
 */
class BossHud {
  active = false;
  bossName = "PREDATOR BOSS";
  maxHp = 300;
  hp = 300;
  ghostHp = 300;
  maxArmor = 150;
  armor = 150;
  elapsedMs = 0;
  maxBonus = 15000;
  bonusDecayPerSec = 9;
  poisonSec = 0;
  stunSec = 0;

  /**
   * Initializes the boss HUD hidden during normal gameplay (display: none).
   */
  constructor() {
    this.syncDom();
  }

  /**
   * Activates the boss fight with a bubble armor layer over full red HP and a +15,000 bonus.
   * @param {string} [name="PREDATOR BOSS"] - Centered display name of the final boss.
   * @param {number} [maxHp=300] - Maximum red boss HP underneath the armor.
   * @param {number} [maxArmor=150] - Maximum bubble armor layer over the red bar.
   * @returns {void}
   */
  activate(name = "PREDATOR BOSS", maxHp = 300, maxArmor = 150) {
    this.active = true;
    this.bossName = name;
    this.resetVitals(maxHp, maxArmor);
    this.elapsedMs = 0;
    this.poisonSec = 0;
    this.stunSec = 0;
    this.syncDom();
  }

  /**
   * Deterministically resets maximum and current bubble armor and red HP values.
   * @param {number} maxHp - Maximum red HP.
   * @param {number} maxArmor - Maximum bubble armor.
   * @returns {void}
   */
  resetVitals(maxHp, maxArmor) {
    this.maxHp = Math.max(1, maxHp);
    this.hp = this.maxHp;
    this.ghostHp = this.maxHp;
    this.maxArmor = Math.max(1, maxArmor);
    this.armor = this.maxArmor;
  }

  /**
   * Deactivates the boss HUD and restores 100% opacity on the menu orbs.
   * @returns {void}
   */
  deactivate() {
    this.active = false;
    this.poisonSec = 0;
    this.stunSec = 0;
    this.syncDom();
  }

  /**
   * Toggles the [F9] live preview of the boss HUD with 52% bubble armor over red HP.
   * @returns {boolean} New active state of the boss HUD.
   */
  togglePreview() {
    if (this.active) {
      this.deactivate();
      return false;
    }
    this.activate("PREDATOR BOSS", 300, 150);
    this.armor = 78;
    this.elapsedMs = 74285;
    this.poisonSec = 8;
    this.stunSec = 4;
    this.syncDom();
    return true;
  }

  /**
   * Handles debug tool actions (toggle, hit on bubble armor/HP, status icons).
   * @param {string} action - Action key ("toggleBossHud", "bossHit", or "bossDebuff").
   * @returns {boolean} True if a boss action was executed.
   */
  runDebugAction(action) {
    if (action === "toggleBossHud") { this.togglePreview(); return true; }
    if (action === "bossHit") { this.applyPreviewHit(35); return true; }
    if (action === "bossDebuff") { this.applyPreviewDebuff(); return true; }
    return false;
  }

  /**
   * Applies a test hit (strips bubble armor first, then red HP, resetting at 0).
   * @param {number} amount - Damage amount.
   * @returns {void}
   */
  applyPreviewHit(amount) {
    if (!this.active) { this.togglePreview(); return; }
    this.applyDamage(amount);
    if (this.armor <= 0 && this.hp <= 0) {
      this.resetVitals(this.maxHp, this.maxArmor);
    }
    this.syncDom();
  }

  /**
   * Activates poison and stun status icons simultaneously for the live preview.
   * @returns {void}
   */
  applyPreviewDebuff() {
    if (!this.active) { this.togglePreview(); }
    this.poisonSec = 6;
    this.stunSec = 3;
    this.syncDom();
  }

  /**
   * Absorbs damage in the bubble armor layer first and subtracts only overflow from red HP.
   * @param {number} amount - Incoming damage amount.
   * @returns {void}
   */
  applyDamage(amount) {
    if (!this.active || amount <= 0) { return; }
    let rem = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, rem);
      this.armor = Math.max(0, this.armor - absorbed);
      rem -= absorbed;
    }
    if (rem > 0) { this.hp = Math.max(0, this.hp - rem); }
  }

  /**
   * Sets the remaining duration of a boss status icon (poison or stun).
   * @param {string} kind - Status type ("poison" or "stun").
   * @param {number} durationSec - Effect duration in seconds.
   * @returns {void}
   */
  applyStatus(kind, durationSec) {
    if (kind === "poison") { this.poisonSec = Math.max(this.poisonSec, durationSec); }
    if (kind === "stun") { this.stunSec = Math.max(this.stunSec, durationSec); }
  }

  /**
   * Updates the ms timer, ghost damage damping, status timers, and decaying +15,000 bonus.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  update(dtSec) {
    if (!this.active) { return; }
    this.elapsedMs += dtSec * 1000;
    const blend = 1 - Math.exp(-2.8 * dtSec);
    this.ghostHp += (this.hp - this.ghostHp) * blend;
    if (Math.abs(this.ghostHp - this.hp) < 0.25) { this.ghostHp = this.hp; }
    this.poisonSec = Math.max(0, this.poisonSec - dtSec);
    this.stunSec = Math.max(0, this.stunSec - dtSec);
    this.syncDom();
  }

  /**
   * Calculates the currently remaining time bonus starting from +15,000 points.
   * @returns {number} Current integer boss bonus >= 0.
   */
  getCurrentBonus() {
    const decayed = (this.elapsedMs / 1000) * this.bonusDecayPerSec;
    return Math.max(0, Math.round(this.maxBonus - decayed));
  }

  /**
   * Deterministically formats the elapsed fight time as MM:SS.mmm.
   * @param {number} totalMs - Total time in milliseconds.
   * @returns {string} Formatted time string (e.g. "01:14.285").
   */
  formatTimeMs(totalMs) {
    const safe = Math.max(0, Math.floor(totalMs));
    const mins = Math.floor(safe / 60000);
    const secs = Math.floor((safe % 60000) / 1000);
    const ms = safe % 1000;
    return this.padInt(mins, 2) + ":" + this.padInt(secs, 2) + "." + this.padInt(ms, 3);
  }

  /**
   * Left-pads a positive integer with zeros to the desired digit count.
   * @param {number} value - Positive integer.
   * @param {number} digits - Target digit count (2 or 3).
   * @returns {string} Zero-padded number string.
   */
  padInt(value, digits) {
    let text = String(value);
    while (text.length < digits) { text = "0" + text; }
    return text;
  }

  /**
   * Builds the normalized view model including armorPct for renderBossHudDom.
   * @returns {Object} Current display state of the boss HUD.
   */
  buildViewState() {
    const hpPct = Math.max(0, Math.min(100, Math.round((this.hp / this.maxHp) * 100)));
    const ghostPct = Math.max(hpPct, Math.min(100, Math.round((this.ghostHp / this.maxHp) * 100)));
    const armorPct = Math.max(0, Math.min(100, Math.round((this.armor / this.maxArmor) * 100)));
    return {
      active: this.active, name: this.bossName, hpPct: hpPct, ghostPct: ghostPct,
      armorPct: armorPct, hasArmor: this.armor > 0, timerText: this.formatTimeMs(this.elapsedMs),
      poisonActive: this.poisonSec > 0, stunActive: this.stunSec > 0, bonus: this.getCurrentBonus(),
    };
  }

  /**
   * Loosely passes the current boss HUD state to render.js and ui.js.
   * @returns {void}
   */
  syncDom() {
    if (typeof renderBossHudDom === "function") {
      renderBossHudDom(this.buildViewState());
    }
  }
}
