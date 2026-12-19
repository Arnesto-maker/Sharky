/**
 * In-Game MARKET-Modal ([B]) abgeleitet von BaseOverlayPopup auf der 1/10 Einzel-Coin-Skala.
 */
class MarketPopup extends BaseOverlayPopup {
  statusMessage = "";
  items = [
    { id: "small_armor", label: "SMALL ARMOR (+25)", armorGain: 25, coinCost: 3, bottleCost: 0 },
    { id: "large_armor", label: "LARGE ARMOR (+50)", armorGain: 50, coinCost: 5, bottleCost: 0 },
    { id: "poison_ammo", label: "3x POISON AMMO", ammoGain: 3, coinCost: 2, bottleCost: 1 },
    { id: "poison_upgrade", label: "POISON UPGRADE (+1s)", maxTier: 3, coinCost: 4, bottleCost: 3 },
  ];

  /**
   * Initialisiert das MarketPopup gebunden an GameEngine und das Overlay ingame-market-overlay.
   * @param {GameEngine} engine - Aktive GameEngine-Instanz.
   */
  constructor(engine) {
    super(engine, "ingame-hub-overlay");
  }

  /**
   * Öffnet den Unified Glass-Hub auf dem Marketplace-Tab oder fällt auf BaseOverlayPopup zurück.
   * @returns {void}
   */
  openPopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.openTab("market"); return; }
    if (this.engine && this.engine.pausePopup && this.engine.pausePopup.isOpen) { return; }
    this.statusMessage = "";
    super.pauseAndShow();
    this.syncMarketUi();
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
   * Schaltet den Unified Glass-Hub flankengesteuert für den Marketplace-Tab ([B]).
   * @returns {void}
   */
  togglePopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.toggleTab("market"); return; }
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
   * Sucht einen Angebots-Eintrag anhand seiner ID per klassischer for-Schleife.
   * @param {string} itemId - Angebots-ID aus der Markt-Matrix.
   * @returns {Object|null} Gefundener Eintrag oder null.
   */
  findItem(itemId) {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].id === itemId) { return this.items[i]; }
    }
    return null;
  }

  /**
   * Prüft eine Kaufanfrage gegen Cap- sowie Währungs-Regeln und führt den Kauf aus.
   * @param {string} itemId - Angebots-ID ("small_armor", "large_armor", "poison_ammo", "poison_upgrade").
   * @param {string} currency - Zahlungsmittel ("coins" oder "bottles").
   * @returns {boolean} True bei erfolgreichem Kauf, false bei Crimson-Lock-Sperre.
   */
  buyItem(itemId, currency) {
    const char = this.getPlayer();
    const item = this.findItem(itemId);
    if (!char || !item) { return false; }
    const lock = this.getLockReason(char, item, currency);
    if (lock) {
      this.statusMessage = lock;
      this.syncMarketUi();
      return false;
    }
    this.deductCurrencyAndApply(char, item, currency);
    return true;
  }

  /**
   * Bestimmt den englischen Sperrgrund für eine Markt-Option oder leeren String bei Freigabe.
   * @param {Character} char - Aktiver Spieler.
   * @param {Object} item - Angebots-Deskriptor.
   * @param {string} currency - Zahlungsmittel ("coins" oder "bottles").
   * @returns {string} Sperrtext ("ARMOR FULL", "MAX TIER", "NOT ENOUGH") oder "".
   */
  getLockReason(char, item, currency) {
    if (item.armorGain && char.bubbleArmor >= char.maxBubbleArmor) { return "ARMOR FULL"; }
    if (item.maxTier && char.marketPoisonUpgradeTier >= item.maxTier) { return "MAX TIER"; }
    if (currency === "coins" && char.coins < item.coinCost) { return "NOT ENOUGH"; }
    if (currency === "bottles" && (item.bottleCost <= 0 || char.poisonBottles < item.bottleCost)) {
      return "NOT ENOUGH";
    }
    return "";
  }

  /**
   * Zieht ganze Einzel-Coins oder -Flaschen ab, wendet den Effekt an und löst UI + Buy-SFX aus.
   * @param {Character} char - Aktiver Spieler.
   * @param {Object} item - Angebots-Deskriptor.
   * @param {string} currency - Zahlungsmittel ("coins" oder "bottles").
   * @returns {void}
   */
  deductCurrencyAndApply(char, item, currency) {
    if (currency === "coins") { char.coins -= item.coinCost; }
    else { char.poisonBottles -= item.bottleCost; }
    this.applyPurchaseEffect(char, item);
    this.statusMessage = "";
    this.playBuySound();
    this.syncLiveHud(char);
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.syncHubUi(); }
    else { this.syncMarketUi(); }
  }

  /**
   * Wendet den gekauften Rüstungs-, Munitions- oder Giftdauer-Effekt auf Sharky an.
   * @param {Character} char - Aktiver Spieler.
   * @param {Object} item - Angebots-Deskriptor.
   * @returns {void}
   */
  applyPurchaseEffect(char, item) {
    if (item.armorGain) {
      char.addBubbleArmor(item.armorGain);
    } else if (item.ammoGain) {
      char.poisonAmmo += item.ammoGain;
    } else if (item.maxTier) {
      char.marketPoisonUpgradeTier = Math.min(item.maxTier, char.marketPoisonUpgradeTier + 1);
    }
  }

  /**
   * Spielt den deterministischen Kauf-Klang über den komponierten AudioManager.
   * @returns {void}
   */
  playBuySound() {
    if (this.engine && this.engine.audioManager && typeof this.engine.audioManager.playSynthTone === "function") {
      this.engine.audioManager.playSynthTone("buy");
    }
  }

  /**
   * Synchronisiert Coins, Giftflaschen, Bubble Armor und Buy-Hinweis sofort im Spieler-HUD.
   * @param {Character} char - Aktiver Spieler.
   * @returns {void}
   */
  syncLiveHud(char) {
    if (!this.engine || !this.engine.hud) { return; }
    this.engine.hud.setCoins(char.coins);
    this.engine.hud.setPoison(char.poisonBottles);
    this.engine.hud.setArmourVisible(char.hasBubbleArmor);
    if (this.engine.collisionManager) { this.engine.collisionManager.syncBuyHintState(char.coins); }
    if (typeof this.engine.hud.syncCombatState === "function") { this.engine.hud.syncCombatState(char); }
  }

  /**
   * Rendert Header-Zähler, Armor-Balken, alle 4 Angebotszeilen und Statusmeldung über render.js.
   * @returns {void}
   */
  syncMarketUi() {
    const char = this.getPlayer();
    if (!char || typeof renderMarketModalDom !== "function") { return; }
    const rows = [];
    for (let i = 0; i < this.items.length; i++) {
      rows.push(this.buildRowViewModel(char, this.items[i]));
    }
    renderMarketModalDom(char, rows, this.statusMessage);
  }

  /**
   * Erzeugt das Ansichtsmodell einer Markt-Zeile inkl. Gold-/Blue-/Crimson-Lock-Zustand.
   * @param {Character} char - Aktiver Spieler.
   * @param {Object} item - Angebots-Deskriptor.
   * @returns {Object} Normiertes Zeilen-Ansichtsmodell für template.js/render.js.
   */
  buildRowViewModel(char, item) {
    const coinLock = this.getLockReason(char, item, "coins");
    let bottleLock = "";
    if (item.bottleCost > 0) { bottleLock = this.getLockReason(char, item, "bottles"); }
    return {
      id: item.id, label: item.label, coinCost: item.coinCost, bottleCost: item.bottleCost,
      coinLock: coinLock, bottleLock: bottleLock, tier: char.marketPoisonUpgradeTier,
    };
  }
}
