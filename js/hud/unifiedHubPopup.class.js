/**
 * Vereinheitlichter Glass-Hub ([B] Marketplace & [U] Skill Upgrades) abgeleitet von BaseOverlayPopup.
 */
class UnifiedHubPopup extends BaseOverlayPopup {
  activeTab = "market";
  marketPopup = null;
  skillPopup = null;

  /**
   * Bindet das UnifiedHubPopup an GameEngine, MarketPopup und SkillUpgradePopup.
   * @param {GameEngine} engine - Aktive GameEngine-Instanz.
   * @param {MarketPopup} marketPopup - Komponierte Marketplace-Logik.
   * @param {SkillUpgradePopup} skillPopup - Komponierte Skill-Upgrade-Logik.
   */
  constructor(engine, marketPopup, skillPopup) {
    super(engine, "ingame-hub-overlay");
    this.marketPopup = marketPopup;
    this.skillPopup = skillPopup;
  }

  /**
   * Öffnet den Glass-Hub auf dem gewünschten Tab ("market" oder "skills") und pausiert Delta-T-sicher.
   * @param {string} [tab="market"] - Ziel-Tab ("market" oder "skills").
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
   * Wechselt im geöffneten Glass-Hub flüssig zwischen Marketplace und Skill Upgrades.
   * @param {string} tab - Ziel-Tab ("market" oder "skills").
   * @returns {void}
   */
  switchTab(tab) {
    this.activeTab = this.normalizeTab(tab);
    this.syncOpenFlags(this.isOpen);
    this.syncHubUi();
  }

  /**
   * Schließt den Glass-Hub, setzt lastFrameTime = 0 via super und fokussiert das Spiel-Canvas.
   * @returns {void}
   */
  closePopup() {
    super.resumeAndHide();
    this.syncOpenFlags(false);
    if (typeof focusElementDom === "function") { focusElementDom("game-canvas"); }
  }

  /**
   * Öffnet, wechselt oder schließt den Hub flankengesteuert für [B] oder [U].
   * @param {string} tab - Angeforderter Tab ("market" oder "skills").
   * @returns {void}
   */
  toggleTab(tab) {
    const target = this.normalizeTab(tab);
    if (!this.isOpen) { this.openTab(target); return; }
    if (this.activeTab !== target) { this.switchTab(target); return; }
    this.closePopup();
  }

  /**
   * Normalisiert einen Tab-Namen deterministisch auf "market" oder "skills".
   * @param {string} tab - Roher Tab-Schlüssel.
   * @returns {string} Gültiger Tab-Schlüssel.
   */
  normalizeTab(tab) {
    if (tab === "skills") { return "skills"; }
    return "market";
  }

  /**
   * Setzt Fehlermeldungen in beiden Unterkomponenten vor dem Öffnen zurück.
   * @returns {void}
   */
  clearStatusMessages() {
    if (this.marketPopup) { this.marketPopup.statusMessage = ""; }
    if (this.skillPopup) { this.skillPopup.statusMessage = ""; }
  }

  /**
   * Hält die rückwärtskompatiblen isOpen-Flags auf MarketPopup und SkillUpgradePopup synchron.
   * @param {boolean} opened - Aktueller Offen-Zustand des Hubs.
   * @returns {void}
   */
  syncOpenFlags(opened) {
    if (this.marketPopup) { this.marketPopup.isOpen = opened && this.activeTab === "market"; }
    if (this.skillPopup) { this.skillPopup.isOpen = opened && this.activeTab === "skills"; }
  }

  /**
   * Liefert die aktive Sharky-Instanz aus der GameEngine.
   * @returns {Character|null} Aktiver Spieler oder null.
   */
  getPlayer() {
    if (this.engine && this.engine.world && this.engine.world.character) {
      return this.engine.world.character;
    }
    return null;
  }

  /**
   * Synchronisiert Hub-Header (Stufe, Score, HP, Armor, Coins, Bottles), Markt-Karten und Skills.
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
  }
}
