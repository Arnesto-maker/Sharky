/**
 * Unified Glass Hub ([B] Marketplace & [U] Skill Upgrades) extending BaseOverlayPopup.
 */
class UnifiedHubPopup extends BaseOverlayPopup {
  activeTab = "market";
  marketPopup = null;
  skillPopup = null;

  /**
   * Binds the UnifiedHubPopup to GameEngine, MarketPopup, and SkillUpgradePopup.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @param {MarketPopup} marketPopup - Composed marketplace logic.
   * @param {SkillUpgradePopup} skillPopup - Composed skill upgrade logic.
   */
  constructor(engine, marketPopup, skillPopup) {
    super(engine, "ingame-hub-overlay");
    this.marketPopup = marketPopup;
    this.skillPopup = skillPopup;
  }

  /**
   * Opens the Glass Hub on the requested tab ("market" or "skills") with delta-time-safe pause.
   * @param {string} [tab="market"] - Target tab ("market" or "skills").
   * @returns {void}
   */
  openTab(tab = "market") {
    if (this.engine && this.engine.pausePopup && this.engine.pausePopup.isOpen) { return; }
    this.activeTab = this.normalizeTab(tab);
    this.clearStatusMessages();
    super.pauseAndShow();
    this.syncOpenFlags(true);
    this.syncHubUi();
    if (typeof focusElementDom === "function") { focusElementDom("hub-continue-btn"); }
  }

  /**
   * Smoothly switches between Marketplace and Skill Upgrades inside the open Glass Hub.
   * @param {string} tab - Target tab ("market" or "skills").
   * @returns {void}
   */
  switchTab(tab) {
    this.activeTab = this.normalizeTab(tab);
    this.syncOpenFlags(this.isOpen);
    this.syncHubUi();
  }

  /**
   * Closes the Glass Hub, resets lastFrameTime = 0 via super, and focuses the game canvas.
   * @returns {void}
   */
  closePopup() {
    super.resumeAndHide();
    this.syncOpenFlags(false);
    if (typeof focusElementDom === "function") { focusElementDom("game-canvas"); }
  }

  /**
   * Opens, switches, or closes the hub on edge trigger for [B] or [U].
   * @param {string} tab - Requested tab ("market" or "skills").
   * @returns {void}
   */
  toggleTab(tab) {
    const target = this.normalizeTab(tab);
    if (!this.isOpen) { this.openTab(target); return; }
    if (this.activeTab !== target) { this.switchTab(target); return; }
    this.closePopup();
  }

  /**
   * Deterministically normalizes a tab name to "market" or "skills".
   * @param {string} tab - Raw tab key.
   * @returns {string} Valid tab key.
   */
  normalizeTab(tab) {
    if (tab === "skills") { return "skills"; }
    return "market";
  }

  /**
   * Resets status messages in both sub-components before opening.
   * @returns {void}
   */
  clearStatusMessages() {
    if (this.marketPopup) { this.marketPopup.statusMessage = ""; }
    if (this.skillPopup) { this.skillPopup.statusMessage = ""; }
  }

  /**
   * Keeps backward-compatible isOpen flags on MarketPopup and SkillUpgradePopup in sync.
   * @param {boolean} opened - Current open state of the hub.
   * @returns {void}
   */
  syncOpenFlags(opened) {
    if (this.marketPopup) { this.marketPopup.isOpen = opened && this.activeTab === "market"; }
    if (this.skillPopup) { this.skillPopup.isOpen = opened && this.activeTab === "skills"; }
  }

  /**
   * Returns the active Sharky instance from the GameEngine.
   * @returns {Character|null} Active player or null.
   */
  getPlayer() {
    if (this.engine && this.engine.world && this.engine.world.character) {
      return this.engine.world.character;
    }
    return null;
  }

  /**
   * Synchronizes the hub header (level, score, HP, armor, coins, bottles), market cards, and skills.
   * @returns {void}
   */
  syncHubUi() {
    const char = this.getPlayer();
    if (!char) { return; }
    if (this.marketPopup) { this.marketPopup.syncMarketUi(); }
    if (this.skillPopup) { this.skillPopup.syncSkillUi(); }
    if (typeof renderHubHeaderDom === "function") {
      renderHubHeaderDom(char, this.activeTab, PlayerHud.toRomanLevel(char.level));
    }
    if (typeof syncHubKeyLabelsDom === "function") { syncHubKeyLabelsDom(); }
  }
}
