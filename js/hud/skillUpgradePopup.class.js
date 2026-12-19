/**
 * In-game SKILL UPGRADE modal ([U] / +1 SKILL!) extending BaseOverlayPopup for levels 3, 5, 7, 9.
 */
class SkillUpgradePopup extends BaseOverlayPopup {
  statusMessage = "";
  rows = [
    { id: "dash_range", label: "DASH RANGE (+0.3 SL)" },
    { id: "stun_duration", label: "RANGE STUN DURATION (+0.2s)" },
    { id: "fin_slap_boss", label: "FIN SLAP BOSS-DMG (+15%)" },
  ];

  /**
   * Initializes the SkillUpgradePopup bound to GameEngine and ingame-skill-overlay.
   * @param {GameEngine} engine - Active GameEngine instance.
   */
  constructor(engine) {
    super(engine, "ingame-hub-overlay");
  }

  /**
   * Opens the Unified Glass Hub on the Skill Upgrades tab ([U]).
   * @returns {void}
   */
  openPopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.openTab("skills"); return; }
    if (this.engine && this.engine.pausePopup && this.engine.pausePopup.isOpen) { return; }
    this.statusMessage = "";
    super.pauseAndShow();
    this.syncSkillUi();
  }

  /**
   * Closes the Unified Glass Hub and resets lastFrameTime = 0 via BaseOverlayPopup.
   * @returns {void}
   */
  closePopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.closePopup(); return; }
    super.resumeAndHide();
  }

  /**
   * Toggles the Unified Glass Hub on edge trigger for the Skill Upgrades tab ([U]).
   * @returns {void}
   */
  togglePopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.toggleTab("skills"); return; }
    if (this.isOpen) { this.closePopup(); } else { this.openPopup(); }
  }

  /**
   * Returns the active Sharky instance from the composed GameEngine.
   * @returns {Character|null} Active player instance or null.
   */
  getPlayer() {
    if (this.engine && this.engine.world && this.engine.world.character) {
      return this.engine.world.character;
    }
    return null;
  }

  /**
   * Reads the current upgrade tier (0 to 4) of a specialization row on Sharky.
   * @param {Character} char - Active player.
   * @param {string} upgradeId - Row ID ("dash_range", "stun_duration", or "fin_slap_boss").
   * @returns {number} Current tier between 0 and 4.
   */
  getRowTier(char, upgradeId) {
    if (upgradeId === "dash_range") { return char.dashRangeTier; }
    if (upgradeId === "stun_duration") { return char.stunDurationTier; }
    if (upgradeId === "fin_slap_boss") { return char.finSlapBossTier; }
    return 0;
  }

  /**
   * Determines the English lock reason ("MAX TIER", "0 POINTS") or an empty string.
   * @param {Character} char - Active player.
   * @param {string} upgradeId - Row ID.
   * @returns {string} Lock text or "".
   */
  getLockReason(char, upgradeId) {
    if (this.getRowTier(char, upgradeId) >= 4) { return "MAX TIER"; }
    if (char.skillPoints <= 0) { return "0 POINTS"; }
    return "";
  }

  /**
   * Invests one skill point in the selected specialization row (stacks beyond the level-10 cap).
   * @param {string} upgradeId - Row ID ("dash_range", "stun_duration", or "fin_slap_boss").
   * @returns {boolean} True on successful upgrade, false on crimson-lock rejection.
   */
  upgradeSkill(upgradeId) {
    const char = this.getPlayer();
    if (!char) { return false; }
    const lock = this.getLockReason(char, upgradeId);
    if (lock) { this.statusMessage = lock; this.syncSkillUi(); return false; }
    char.spendSkillPoint(upgradeId);
    this.statusMessage = "";
    this.playUpgradeSound();
    if (this.engine.hud && typeof this.engine.hud.syncCombatState === "function") { this.engine.hud.syncCombatState(char); }
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.syncHubUi(); }
    else { this.syncSkillUi(); }
    return true;
  }

  /**
   * Plays the deterministic upgrade sound via the composed AudioManager.
   * @returns {void}
   */
  playUpgradeSound() {
    if (this.engine && this.engine.audioManager && typeof this.engine.audioManager.playSynthTone === "function") {
      this.engine.audioManager.playSynthTone("upgrade");
    }
  }

  /**
   * Renders LEVEL, SKILL POINTS, SPENT, all 3 pip rows, and lock status via render.js.
   * @returns {void}
   */
  syncSkillUi() {
    const char = this.getPlayer();
    if (!char || typeof renderSkillModalDom !== "function") { return; }
    const list = [];
    for (let i = 0; i < this.rows.length; i++) {
      const r = this.rows[i];
      list.push({ id: r.id, label: r.label, tier: this.getRowTier(char, r.id), lock: this.getLockReason(char, r.id) });
    }
    renderSkillModalDom(char, list, this.statusMessage);
  }
}
