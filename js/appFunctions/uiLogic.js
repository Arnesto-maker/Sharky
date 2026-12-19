/**
 * Liefert das aktive OOP-MarketPopup aus window.gameEngine.
 * @returns {MarketPopup|null} Aktive MarketPopup-Instanz oder null.
 */
const getActiveMarketPopup = () => {
  if (window.gameEngine && window.gameEngine.marketPopup) {
    return window.gameEngine.marketPopup;
  }
  return null;
};

/**
 * Liefert das aktive OOP-SkillUpgradePopup aus window.gameEngine.
 * @returns {SkillUpgradePopup|null} Aktive SkillUpgradePopup-Instanz oder null.
 */
const getActiveSkillPopup = () => {
  if (window.gameEngine && window.gameEngine.skillPopup) {
    return window.gameEngine.skillPopup;
  }
  return null;
};

/**
 * Wechselt das MARKET-Modal ([B]) über das OOP-MarketPopup.
 * @returns {void}
 */
const toggleMarketOverlay = () => {
  const popup = getActiveMarketPopup();
  if (popup) { popup.togglePopup(); }
};

/**
 * Schließt das MARKET-Modal und setzt lastFrameTime = 0 via BaseOverlayPopup.
 * @returns {void}
 */
const closeMarketOverlay = () => {
  const popup = getActiveMarketPopup();
  if (popup) { popup.closePopup(); }
};

/**
 * Schließt das MARKET-Modal bei Klick direkt auf den äußeren Backdrop.
 * @param {Event} event - Klick- oder Tap-Ereignis.
 * @returns {void}
 */
const handleMarketBackdropClick = (event) => {
  if (event && event.target === event.currentTarget) { closeMarketOverlay(); }
};

/**
 * Leitet einen Kaufklick im MARKET-Modal an MarketPopup.buyItem weiter.
 * @param {string} itemId - Angebots-ID.
 * @param {string} currency - Zahlungsmittel ("coins" oder "bottles").
 * @returns {void}
 */
const buyMarketItem = (itemId, currency) => {
  const popup = getActiveMarketPopup();
  if (popup) { popup.buyItem(itemId, currency); }
};

/**
 * Wechselt das SKILL-UPGRADE-Modal ([U] / +1 SKILL!) über SkillUpgradePopup.
 * @returns {void}
 */
const toggleSkillOverlay = () => {
  const popup = getActiveSkillPopup();
  if (popup) { popup.togglePopup(); }
};

/**
 * Schließt das SKILL-UPGRADE-Modal und setzt lastFrameTime = 0 via BaseOverlayPopup.
 * @returns {void}
 */
const closeSkillOverlay = () => {
  const popup = getActiveSkillPopup();
  if (popup) { popup.closePopup(); }
};

/**
 * Schließt das SKILL-UPGRADE-Modal bei Klick direkt auf den äußeren Backdrop.
 * @param {Event} event - Klick- oder Tap-Ereignis.
 * @returns {void}
 */
const handleSkillBackdropClick = (event) => {
  if (event && event.target === event.currentTarget) { closeSkillOverlay(); }
};

/**
 * Leitet einen +1-SKILL-Klick an SkillUpgradePopup.upgradeSkill weiter.
 * @param {string} upgradeId - Spezialisierungs-ID.
 * @returns {void}
 */
const spendSkillUpgrade = (upgradeId) => {
  const popup = getActiveSkillPopup();
  if (popup) { popup.upgradeSkill(upgradeId); }
};

/**
 * Verarbeitet F9 (DEBUG), KeyB (MARKET), KeyU (SKILL UPGRADE) sowie ESC für offene Kampf-Modals.
 * @param {KeyboardEvent} event - Browser-Tastaturereignis.
 * @returns {boolean} True wenn die Taste konsumiert wurde.
 */
const handleCombatModalKey = (event) => {
  if (event.code === "F9") { event.preventDefault(); toggleDebugPanel(); return true; }
  const market = getActiveMarketPopup();
  const skill = getActiveSkillPopup();
  if (market && market.isOpen) { return consumeOpenModalKey(event, market, "KeyB"); }
  if (skill && skill.isOpen) { return consumeOpenModalKey(event, skill, "KeyU"); }
  if (event.code === "KeyB" && market) { event.preventDefault(); market.openPopup(); return true; }
  if (event.code === "KeyU" && skill) { event.preventDefault(); skill.openPopup(); return true; }
  return false;
};

/**
 * Behandelt Schließen und Tastatursperre solange MARKET oder SKILL UPGRADE geöffnet ist.
 * @param {KeyboardEvent} event - Browser-Tastaturereignis.
 * @param {BaseOverlayPopup} popup - Aktives offenes Modal.
 * @param {string} toggleCode - Zugehöriger Toggle-Tastencode ("KeyB" oder "KeyU").
 * @returns {boolean} Immer true solange das Modal offen ist.
 */
const consumeOpenModalKey = (event, popup, toggleCode) => {
  if (event.code === toggleCode || event.code === "Escape") {
    event.preventDefault();
    popup.closePopup();
  }
  return true;
};

/**
 * Löst Skill-Aktionen über Desktop-/Touch-HUD-Buttons ohne Spiel-Logik-Duplikation aus.
 * @param {string} action - Aktionsschlüssel ("finSlap", "range", "dash" oder "cycleMode").
 * @returns {void}
 */
const triggerHudSkillAction = (action) => {
  const eng = window.gameEngine;
  if (!eng || eng.isPaused || !eng.world) { return; }
  const char = eng.world.character;
  if (action === "finSlap") { eng.combatManager.executeFinSlap(char, eng.simTimeMs); }
  else if (action === "range") { eng.combatManager.executeRangeShot(char); }
  else if (action === "dash") { triggerTouchDash(eng, char); }
  else if (action === "cycleMode") { cyclePlayerRangeMode(char); }
};

/**
 * Führt einen flankengesteuerten Touch-Dash mit Stamina-Check und Haptik aus.
 * @param {GameEngine} eng - Aktive GameEngine-Instanz.
 * @param {Character} char - Spielbarer Sharky.
 * @returns {void}
 */
const triggerTouchDash = (eng, char) => {
  if (char.dashCooldownSec <= 0 && !char.isStunned() && !char.isDead) {
    if (char.consumeStamina(CombatConfig.DASH_STAMINA)) {
      char.triggerDashImpulse(eng.controller.getKeyboardDirection());
    }
  }
};

/**
 * Schaltet den Range-Modus zyklisch durch alle aktuell freigeschalteten Modi (STUN/POISON/DEATHLY).
 * @param {Character} char - Spielbarer Sharky.
 * @returns {void}
 */
const cyclePlayerRangeMode = (char) => {
  const order = ["STUN", "POISON", "DEATHLY"];
  const start = order.indexOf(char.activeRangeMode);
  for (let step = 1; step <= order.length; step++) {
    const next = order[(start + step) % order.length];
    if (char.setRangeMode(next)) { return; }
  }
};

/**
 * Klappt das modulare Top-Debug-UI über DebugPanel.togglePanel ein oder aus.
 * @returns {void}
 */
const toggleDebugPanel = () => {
  if (window.gameEngine && window.gameEngine.debugPanel) {
    window.gameEngine.debugPanel.togglePanel();
  }
};

/**
 * Leitet einen Button-Klick aus dem Top-Debug-UI an DebugPanel.executeAction weiter.
 * @param {string} action - Debug-Aktionsschlüssel.
 * @returns {void}
 */
const runDebugAction = (action) => {
  if (window.gameEngine && window.gameEngine.debugPanel) {
    window.gameEngine.debugPanel.executeAction(action);
  }
};
