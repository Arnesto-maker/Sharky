/**
 * Liefert das aktive OOP-UnifiedHubPopup aus window.gameEngine.
 * @returns {UnifiedHubPopup|null} Aktive UnifiedHubPopup-Instanz oder null.
 */
const getActiveHubPopup = () => {
  if (window.gameEngine && window.gameEngine.hubPopup) {
    return window.gameEngine.hubPopup;
  }
  return null;
};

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
 * Wechselt im geöffneten Unified Glass-Hub auf den gewählten Tab ("market" oder "skills").
 * @param {string} tab - Ziel-Tab-Schlüssel.
 * @returns {void}
 */
const switchHubTab = (tab) => {
  const hub = getActiveHubPopup();
  if (hub) { hub.switchTab(tab); }
};

/**
 * Schließt das Unified Glass-Hub-Overlay und setzt lastFrameTime = 0 via BaseOverlayPopup.
 * @returns {void}
 */
const closeHubOverlay = () => {
  const hub = getActiveHubPopup();
  if (hub) { hub.closePopup(); }
};

/**
 * Schließt das Unified Glass-Hub-Overlay bei Klick direkt auf den äußeren Backdrop.
 * @param {Event} event - Klick- oder Tap-Ereignis.
 * @returns {void}
 */
const handleHubBackdropClick = (event) => {
  if (event && event.target === event.currentTarget) { closeHubOverlay(); }
};

/**
 * Wechselt das Marketplace-Tab ([B]) über das OOP-UnifiedHubPopup.
 * @returns {void}
 */
const toggleMarketOverlay = () => {
  const popup = getActiveMarketPopup();
  if (popup) { popup.togglePopup(); }
};

/**
 * Schließt den Unified Glass-Hub über die rückwärtskompatible Market-Brücke.
 * @returns {void}
 */
const closeMarketOverlay = () => {
  closeHubOverlay();
};

/**
 * Leitet einen Kaufklick im MARKET-Bereich an MarketPopup.buyItem weiter.
 * @param {string} itemId - Angebots-ID.
 * @param {string} currency - Zahlungsmittel ("coins" oder "bottles").
 * @returns {void}
 */
const buyMarketItem = (itemId, currency) => {
  const popup = getActiveMarketPopup();
  if (popup) { popup.buyItem(itemId, currency); }
};

/**
 * Wechselt das Skill-Upgrades-Tab ([U]) über das OOP-UnifiedHubPopup.
 * @returns {void}
 */
const toggleSkillOverlay = () => {
  const popup = getActiveSkillPopup();
  if (popup) { popup.togglePopup(); }
};

/**
 * Schließt den Unified Glass-Hub über die rückwärtskompatible Skill-Brücke.
 * @returns {void}
 */
const closeSkillOverlay = () => {
  closeHubOverlay();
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
 * Verarbeitet F9 (DEBUG), KeyB (MARKETPLACE), KeyU (SKILL UPGRADES) sowie ESC für den Glass-Hub.
 * @param {KeyboardEvent} event - Browser-Tastaturereignis.
 * @returns {boolean} True wenn die Taste konsumiert wurde.
 */
const handleCombatModalKey = (event) => {
  if (event.code === "F9") { event.preventDefault(); toggleDebugPanel(); return true; }
  const hub = getActiveHubPopup();
  if (hub && hub.isOpen) { return consumeOpenHubKey(event, hub); }
  if (event.code === "KeyB" && hub) { event.preventDefault(); hub.openTab("market"); return true; }
  if (event.code === "KeyU" && hub) { event.preventDefault(); hub.openTab("skills"); return true; }
  return false;
};

/**
 * Behandelt Schließen, Tab-Wechsel und Tastatursperre solange der Unified Glass-Hub offen ist.
 * @param {KeyboardEvent} event - Browser-Tastaturereignis.
 * @param {UnifiedHubPopup} hub - Aktiver geöffneter Glass-Hub.
 * @returns {boolean} Immer true solange das Modal offen ist.
 */
const consumeOpenHubKey = (event, hub) => {
  if (event.code === "Escape") { event.preventDefault(); hub.closePopup(); return true; }
  if (event.code === "KeyB") { event.preventDefault(); hub.toggleTab("market"); return true; }
  if (event.code === "KeyU") { event.preventDefault(); hub.toggleTab("skills"); return true; }
  return true;
};

/**
 * Löst Skill-Aktionen über Desktop-Corner- und Mobile-Arc-Buttons ohne Logik-Duplikation aus.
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
 * Führt einen flankengesteuerten Touch-/Click-Dash mit Stamina-Check und aktueller Richtung aus.
 * @param {GameEngine} eng - Aktive GameEngine-Instanz.
 * @param {Character} char - Spielbarer Sharky.
 * @returns {void}
 */
const triggerTouchDash = (eng, char) => {
  if (char.dashCooldownSec <= 0 && !char.isStunned() && !char.isDead) {
    if (char.consumeStamina(CombatConfig.DASH_STAMINA)) {
      const dir = eng.controller.getNormalizedDirection(char.x + char.width * 0.5 + char.cameraX, char.y + char.height * 0.52);
      char.triggerDashImpulse(dir);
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
