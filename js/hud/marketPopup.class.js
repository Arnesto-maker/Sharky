/**
 * In-game MARKET modal ([B]) extending BaseOverlayPopup on the 1/10 single-coin scale.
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
   * Initializes the MarketPopup bound to GameEngine and the ingame-market-overlay backdrop.
   * @param {GameEngine} engine - Active GameEngine instance.
   */
  constructor(engine) {
    super(engine, "ingame-hub-overlay");
  }

  /**
   * Opens the Unified Glass Hub on the Marketplace tab or falls back to BaseOverlayPopup.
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
   * Closes the Unified Glass Hub and resets lastFrameTime = 0 via BaseOverlayPopup.
   * @returns {void}
   */
  closePopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.closePopup(); return; }
    super.resumeAndHide();
  }

  /**
   * Toggles the Unified Glass Hub on edge trigger for the Marketplace tab ([B]).
   * @returns {void}
   */
  togglePopup() {
    if (this.engine && this.engine.hubPopup) { this.engine.hubPopup.toggleTab("market"); return; }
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
   * Finds an offer entry by its ID using a classic for loop.
   * @param {string} itemId - Offer ID from the market matrix.
   * @returns {Object|null} Matching entry or null.
   */
  findItem(itemId) {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].id === itemId) { return this.items[i]; }
    }
    return null;
  }

  /**
   * Validates a purchase request against cap and currency rules and executes the purchase.
   * @param {string} itemId - Offer ID ("small_armor", "large_armor", "poison_ammo", "poison_upgrade").
   * @param {string} currency - Payment currency ("coins" or "bottles").
   * @returns {boolean} True on successful purchase, false on crimson-lock rejection.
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
   * Determines the English lock reason for a market option or an empty string if unlocked.
   * @param {Character} char - Active player.
   * @param {Object} item - Offer descriptor.
   * @param {string} currency - Payment currency ("coins" or "bottles").
   * @returns {string} Lock text ("ARMOR FULL", "MAX TIER", "NOT ENOUGH") or "".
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
   * Deducts whole single coins or bottles, applies the effect, and triggers UI + buy SFX.
   * @param {Character} char - Active player.
   * @param {Object} item - Offer descriptor.
   * @param {string} currency - Payment currency ("coins" or "bottles").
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
   * Applies the purchased armor, ammo, or poison duration effect to Sharky.
   * @param {Character} char - Active player.
   * @param {Object} item - Offer descriptor.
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
   * Plays the deterministic purchase sound via the composed AudioManager.
   * @returns {void}
   */
  playBuySound() {
    if (this.engine && this.engine.audioManager && typeof this.engine.audioManager.playSynthTone === "function") {
      this.engine.audioManager.playSynthTone("buy");
    }
  }

  /**
   * Immediately synchronizes coins, poison bottles, bubble armor, and buy hint in the player HUD.
   * @param {Character} char - Active player.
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
   * Renders header counters, armor bar, all 4 offer rows, and status message via render.js.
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
   * Builds the view model of a market row including gold, blue, and crimson lock states.
   * @param {Character} char - Active player.
   * @param {Object} item - Offer descriptor.
   * @returns {Object} Normalized row view model for template.js/render.js.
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
