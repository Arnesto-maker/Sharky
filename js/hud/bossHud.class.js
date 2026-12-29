/**
 * Manages the dynamic boss fight HUD (bubble armor layer over red HP, ms timer, icons, and +15,000 bonus).
 */
class BossHud {
  active = false;
  bossName = "PREDATOR BOSS";
  maxHp = 1000;
  hp = 1000;
  ghostHp = 1000;
  maxArmor = 500;
  armor = 500;
  elapsedMs = 0;
  maxBonus = 15000;
  bonusDecayPerSec = 9;
  poisonSec = 0;
  stunSec = 0;
  armorState = "hidden";
  hitTimerSec = 0;
  popTimerSec = 0;
  targetGone = false;
  cutscene = null;

  /**
   * Initializes the boss HUD hidden during normal gameplay (display: none).
   */
  constructor() {
    this.syncDom();
  }

  /**
   * Activates the boss fight with a bubble armor layer over full red HP and a +15,000 bonus.
   * @param {string} [name="PREDATOR BOSS"] - Centered display name of the final boss.
   * @param {number} [maxHp=1000] - Maximum red boss HP underneath the armor.
   * @param {number} [maxArmor=500] - Maximum bubble armor layer over the red bar.
   * @returns {void}
   */
  activate(name = "PREDATOR BOSS", maxHp = 1000, maxArmor = 500) {
    this.active = true; this.bossName = name;
    this.resetVitals(maxHp, maxArmor);
    this.elapsedMs = 0; this.poisonSec = 0; this.stunSec = 0; this.targetGone = false;
    const mosa = this.cutscene && this.cutscene.boss && this.cutscene.boss.woundOverlay && this.cutscene.boss.woundOverlay.mosasaurus;
    if (mosa) { this.bossName = mosa.getDisplayName(); }
    if (this.cutscene && this.cutscene.engine && this.cutscene.engine.audioManager) { this.cutscene.engine.audioManager.setBossMusicActive(true); }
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
    this.armorState = "idle";
    this.hitTimerSec = 0;
    this.popTimerSec = 0;
  }

  /**
   * Deactivates the boss HUD and restores 100% opacity on the menu orbs.
   * @returns {void}
   */
  deactivate() {
    this.active = false; this.poisonSec = 0; this.stunSec = 0;
    this.armorState = "hidden"; this.hitTimerSec = 0; this.popTimerSec = 0; this.targetGone = false;
    if (this.cutscene && this.cutscene.engine && this.cutscene.engine.audioManager) { this.cutscene.engine.audioManager.setBossMusicActive(false); }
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
    this.activate("PREDATOR BOSS", 1000, 500);
    this.armor = 260;
    this.armorState = this.resolveBaseArmorState();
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
    if (action === "playBossIntro" && this.cutscene) {
      if (this.cutscene.engine.debugPanel && this.cutscene.engine.debugPanel.isOpen) { this.cutscene.engine.debugPanel.togglePanel(); }
      this.cutscene.startCutscene(true); return true;
    }
    if (action === "toggleMosasaurus" && this.cutscene && this.cutscene.boss && this.cutscene.boss.woundOverlay) { return this.cutscene.boss.woundOverlay.toggleMosasaurusSkin(this); }
    if (action === "openBossDossier" && this.cutscene && this.cutscene.engine && this.cutscene.engine.bossDossier) { this.cutscene.engine.bossDossier.openDossier(); return true; }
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
    if (this.cutscene && this.cutscene.boss && this.cutscene.boss.active) {
      this.cutscene.boss.applyBossDamage(amount, this.cutscene.engine);
      this.syncDom(); return;
    }
    this.applyDamage(amount);
    if (this.armor <= 0 && this.hp <= 0) { this.resetVitals(this.maxHp, this.maxArmor); }
    this.syncDom();
  }
  /**
   * Activates poison and stun status icons (and afflicts a live unarmored Boss) for testing.
   * @returns {void}
   */
  applyPreviewDebuff() {
    if (!this.active) { this.togglePreview(); }
    this.poisonSec = 6; this.stunSec = 3;
    const boss = this.cutscene && this.cutscene.boss;
    if (boss && boss.active && boss.armor <= 0) {
      boss.applyBossPoison(0, 10, 6.0); boss.applyCombatStun(3.0, "ELECTRO");
    }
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
      this.onBossArmorDamaged();
    }
    if (rem > 0) { this.hp = Math.max(0, this.hp - rem); }
  }

  /**
   * Resolves the steady bubble capsule crack state from the remaining armor ratio.
   * @returns {string} One of "hidden", "crack-2", "crack-1", or "idle".
   */
  resolveBaseArmorState() {
    if (this.armor <= 0) { return "hidden"; }
    const pct = (this.armor / this.maxArmor) * 100;
    if (pct <= 33) { return "crack-2"; }
    if (pct <= 66) { return "crack-1"; }
    return "idle";
  }

  /**
   * Triggers the 380ms hit jitter or 300ms pop shatter when boss armor absorbs damage.
   * @returns {void}
   */
  onBossArmorDamaged() {
    if (this.armor <= 0) {
      this.armorState = "pop";
      this.popTimerSec = 0.3;
      this.hitTimerSec = 0;
      return;
    }
    this.hitTimerSec = 0.38;
    this.armorState = this.resolveBaseArmorState();
  }

  /**
   * Advances boss bubble hit jitter and pop shatter timers deterministically.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepArmorBubbleState(dtSec) {
    if (this.popTimerSec > 0) {
      this.popTimerSec = Math.max(0, this.popTimerSec - dtSec);
      if (this.popTimerSec === 0) { this.armorState = "hidden"; }
      return;
    }
    if (this.hitTimerSec > 0) { this.hitTimerSec = Math.max(0, this.hitTimerSec - dtSec); }
    this.armorState = this.resolveBaseArmorState();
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
   * Immediately clears an active poison or stun status indicator and resyncs the Boss HUD DOM.
   * @param {string} kind - Status type ("poison" or "stun").
   * @returns {void}
   */
  clearStatus(kind) {
    if (kind === "poison") { this.poisonSec = 0; }
    if (kind === "stun") { this.stunSec = 0; }
    if (this.active) { this.syncDom(); }
  }
  /**
   * Central &&-gate verifying active fight state and valid capacity bounds before ticking HUD.
   * @returns {boolean} True when BossHud update may run.
   */
  canRunBossHud() {
    return Boolean(this.active && this.maxHp > 0 && this.maxArmor > 0);
  }

  /**
   * Updates the ms timer, ghost damage damping, status timers, and decaying +15,000 bonus.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  update(dtSec) {
    if (!this.canRunBossHud()) { return; }
    this.elapsedMs += dtSec * 1000;
    const blend = 1 - Math.exp(-2.8 * dtSec);
    this.ghostHp += (this.hp - this.ghostHp) * blend;
    if (Math.abs(this.ghostHp - this.hp) < 0.25) { this.ghostHp = this.hp; }
    this.poisonSec = Math.max(0, this.poisonSec - dtSec);
    this.stunSec = Math.max(0, this.stunSec - dtSec);
    this.stepArmorBubbleState(dtSec);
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
   * Updates whether the Boss currently perceives Sharky as "gone" in sea-floor flora.
   * @param {boolean} isGone - True while Sharky is hidden from the Boss.
   * @returns {void}
   */
  setTargetGone(isGone) {
    const next = Boolean(isGone);
    if (this.targetGone === next) { return; }
    this.targetGone = next;
    if (this.active) { this.syncDom(); }
  }
  /**
   * Returns whether the Boss wounded-bleed badge should be visible (toggle ON and bleed active).
   * @returns {boolean} True when the wound badge is shown.
   */
  isWoundBadgeVisible() {
    const b = this.cutscene && this.cutscene.boss;
    return Boolean(b && b.woundDotSec > 0 && BossCriticalZones.isFeedbackEnabled());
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
      armorPct: armorPct, hasArmor: this.armor > 0, armorState: this.armorState,
      isHit: this.hitTimerSec > 0, targetGone: this.targetGone,
      timerText: this.formatTimeMs(this.elapsedMs),
      poisonActive: this.poisonSec > 0, stunActive: this.stunSec > 0, woundActive: this.isWoundBadgeVisible(), bonus: this.getCurrentBonus(),
    };
  }
  /**
   * Updates crack, hit jitter, pop shatter, and inactive classes on the boss bubble capsule.
   * @param {Object} state - Normalized view state from buildViewState.
   * @returns {void}
   */
  syncBubbleCapsuleDom(state) {
    setElementClassStateDom("boss-armor-fill", "boss-bubble--inactive", state.armorState === "hidden");
    setElementClassStateDom("boss-armor-fill", "boss-bubble--crack-1", state.armorState === "crack-1");
    setElementClassStateDom("boss-armor-fill", "boss-bubble--crack-2", state.armorState === "crack-2");
    setElementClassStateDom("boss-armor-fill", "boss-bubble--hit", Boolean(state.isHit));
    setElementClassStateDom("boss-armor-fill", "boss-bubble--pop", state.armorState === "pop");
  }

  /**
   * Syncs desktop and mobile boss emblem visibility, peek reset, and mobile peek text.
   * @param {Object} state - Normalized view state from buildViewState.
   * @returns {void}
   */
  syncPeekAndMobileMetaDom(state) {
    setElementVisibilityDom("hud-boss-emblem-row", state.active);
    setElementVisibilityDom("mob-boss-emblem-row", state.active);
    if (!state.active) { releaseBossPeekDom(); }
    renderTextById("mob-boss-timer-text", state.timerText);
    renderTextById("mob-boss-bonus-val", "+" + formatScoreNumber(state.bonus));
  }

  /**
   * Syncs dual-image Boss emblem sources by species and toggles calm gone state via CSS without src swaps.
   * @param {boolean} gone - True when the Boss perceives Sharky as "gone".
   * @returns {void}
   */
  syncTargetEmblemDom(gone) {
    const mosa = this.cutscene && this.cutscene.boss && this.cutscene.boss.woundOverlay && this.cutscene.boss.woundOverlay.mosasaurus;
    let visSrc = "assets/hud/icons/menu/mosasaurus-emblem.png"; let goneSrc = "assets/hud/icons/menu/mosasaurus-emblem-gone.png";
    if (mosa && !mosa.enabled) { visSrc = "assets/hud/icons/menu/boss-emblem.png"; goneSrc = "assets/hud/icons/menu/boss-emblem-gone.png"; }
    renderAttrById("hud-boss-emblem-img", "src", visSrc); renderAttrById("mob-boss-emblem-img", "src", visSrc);
    renderAttrById("hud-boss-emblem-gone-img", "src", goneSrc); renderAttrById("mob-boss-emblem-gone-img", "src", goneSrc);
    setElementClassStateDom("hud-boss-peek-btn", "boss-emblem-btn--gone", gone);
    setElementClassStateDom("mob-boss-peek-btn", "boss-emblem-btn--gone", gone);
  }

  /**
   * Syncs the ! / ? sight badge and VISIBLE / GONE status line in desktop and mobile peek cards.
   * @param {boolean} gone - True when the Boss perceives Sharky as "gone".
   * @returns {void}
   */
  syncTargetStatusLabelsDom(gone) {
    let badge = "!"; let status = "VISIBLE";
    if (gone) { badge = "?"; status = "GONE"; }
    renderTextById("hud-boss-sight-badge", badge); renderTextById("mob-boss-sight-badge", badge);
    renderTextById("hud-boss-peek-status", status); renderTextById("mob-boss-peek-status", status);
    setElementClassStateDom("hud-boss-sight-badge", "boss-sight-badge--gone", gone);
    setElementClassStateDom("mob-boss-sight-badge", "boss-sight-badge--gone", gone);
    setElementClassStateDom("hud-boss-peek-status", "boss-peek-status--gone", gone);
    setElementClassStateDom("mob-boss-peek-status", "boss-peek-status--gone", gone);
  }

  /**
   * Toggles the toxic-green Boss health bar classes when poison DoT is active.
   * @param {Object} state - Normalized view state from buildViewState.
   * @returns {void}
   */
  syncPoisonHealthDom(state) {
    const poisoned = Boolean(state.poisonActive);
    setElementClassStateDom("boss-hp-track", "boss-hp-track--poisoned", poisoned);
    setElementClassStateDom("boss-hp-fill", "boss-hp-fill--poisoned", poisoned);
  }
  /**
   * Loosely passes the current boss HUD state to render.js and ui.js.
   * @returns {void}
   */
  syncDom() {
    const state = this.buildViewState();
    renderBossHudDom(state);
    this.syncBubbleCapsuleDom(state);
    this.syncPoisonHealthDom(state);
    this.syncPeekAndMobileMetaDom(state);
    this.syncTargetEmblemDom(Boolean(state.targetGone));
    this.syncTargetStatusLabelsDom(Boolean(state.targetGone));
  }
}
