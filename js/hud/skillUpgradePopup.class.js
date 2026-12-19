/**
 * In-Game SKILL-UPGRADE-Modal ([U] / +1 SKILL!) abgeleitet von BaseOverlayPopup für Level 3, 5, 7, 9.
 */
class SkillUpgradePopup extends BaseOverlayPopup {
  statusMessage = "";
  rows = [
    { id: "dash_range", label: "DASH RANGE (+0.3 SL)" },
    { id: "stun_duration", label: "RANGE STUN DURATION (+0.2s)" },
    { id: "fin_slap_boss", label: "FIN SLAP BOSS-DMG (+15%)" },
  ];

  /**
   * Initialisiert das SkillUpgradePopup gebunden an GameEngine und ingame-skill-overlay.
   * @param {GameEngine} engine - Aktive GameEngine-Instanz.
   */
  constructor(engine) {
    super(engine, "ingame-hub-overlay");
  }

  /**
   * Öffnet den Unified Glass-Hub auf dem Skill-Upgrades-Tab ([U]).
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
   * Schließt den Unified Glass-Hub und setzt lastFrameTime = 0 via BaseOverlayPopup.
   * @returns {void}
   */
  closePopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.closePopup(); return; }
    super.resumeAndHide();
  }

  /**
   * Schaltet den Unified Glass-Hub flankengesteuert für den Skill-Upgrades-Tab ([U]).
   * @returns {void}
   */
  togglePopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.toggleTab("skills"); return; }
    if (this.isOpen) { this.closePopup(); } else { this.openPopup(); }
  }

  /**
   * Liefert die aktive Sharky-Instanz aus der komponierten GameEngine.
   * @returns {Character|null} Aktive Spieler-Instanz oder null.
   */
  getPlayer() {
    if (this.engine && this.engine.world && this.engine.world.character) {
      return this.engine.world.character;
    }
    return null;
  }

  /**
   * Liest die aktuelle Ausbaustufe (0 bis 4) einer Spezialisierungszeile auf Sharky aus.
   * @param {Character} char - Aktiver Spieler.
   * @param {string} upgradeId - Zeilen-ID ("dash_range", "stun_duration" oder "fin_slap_boss").
   * @returns {number} Aktuelles Tier zwischen 0 und 4.
   */
  getRowTier(char, upgradeId) {
    if (upgradeId === "dash_range") { return char.dashRangeTier; }
    if (upgradeId === "stun_duration") { return char.stunDurationTier; }
    if (upgradeId === "fin_slap_boss") { return char.finSlapBossTier; }
    return 0;
  }

  /**
   * Bestimmt den englischen Sperrgrund ("MAX TIER", "0 POINTS") oder leeren String.
   * @param {Character} char - Aktiver Spieler.
   * @param {string} upgradeId - Zeilen-ID.
   * @returns {string} Sperrtext oder "".
   */
  getLockReason(char, upgradeId) {
    if (this.getRowTier(char, upgradeId) >= 4) { return "MAX TIER"; }
    if (char.skillPoints <= 0) { return "0 POINTS"; }
    return "";
  }

  /**
   * Investiert einen Skillpunkt in die gewählte Spezialisierungszeile (addiert über Level-10-Cap).
   * @param {string} upgradeId - Zeilen-ID ("dash_range", "stun_duration" oder "fin_slap_boss").
   * @returns {boolean} True bei erfolgreichem Upgrade, false bei Crimson-Lock-Sperre.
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
   * Spielt den deterministischen Upgrade-Klang über den komponierten AudioManager.
   * @returns {void}
   */
  playUpgradeSound() {
    if (this.engine && this.engine.audioManager && typeof this.engine.audioManager.playSynthTone === "function") {
      this.engine.audioManager.playSynthTone("upgrade");
    }
  }

  /**
   * Rendert LEVEL, SKILL POINTS, SPENT, alle 3 Pip-Zeilen und Sperr-Status über render.js.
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
