/**
 * OOP-Spieler-HUD für das moderne Curved-Corner-Modul, Mobile-Strip, Römische Stufe, Score und Dimming.
 */
class PlayerHud {
  static ROMAN_LEVELS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  health = 100;
  exp = 0;
  stamina = 100;
  coins = 0;
  poison = 0;
  score = 0;
  armourVisible = true;
  buyHintVisible = false;
  buyHintBlinking = false;

  /**
   * Initialisiert alle Standardwerte des Spieler-HUDs über render.js und ui.js.
   */
  constructor() {
    this.initDefaults();
  }

  /**
   * Wandelt eine numerische Stufe (1 bis 10) in die zugehörige römische Ziffer (I bis X) um.
   * @param {number} level - Aktuelles Spielerlevel.
   * @returns {string} Römische Stufe ("I" bis "X").
   */
  static toRomanLevel(level) {
    const idx = Math.max(1, Math.min(10, Math.round(level || 1)));
    return PlayerHud.ROMAN_LEVELS[idx] || "I";
  }

  /**
   * Klemmt einen numerischen Prozentwert deterministisch auf das Ganzzahl-Intervall [0, 100].
   * @param {number} value - Roher Prozentwert.
   * @returns {number} Geklemmter Prozentwert zwischen 0 und 100.
   */
  clampPercent(value) {
    if (!Number.isFinite(value)) { return 0; }
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  /**
   * Normiert einen Sammelzähler auf eine nicht-negative Ganzzahl.
   * @param {number} count - Roher Zählerwert.
   * @returns {number} Nicht-negative Ganzzahl.
   */
  sanitizeCount(count) {
    if (!Number.isFinite(count)) { return 0; }
    return Math.max(0, Math.floor(count));
  }

  /**
   * Aktualisiert die HP-Prozentanzeige auf dem Desktop-Vitalitätsbogen und dem Mobile-Strip.
   * @param {number} percent - Lebensenergie in Prozent [0, 100].
   * @returns {void}
   */
  setHealth(percent) {
    this.health = this.clampPercent(percent);
    if (typeof renderHealthBarDom === "function") {
      renderHealthBarDom(this.health);
    }
  }

  /**
   * Aktualisiert die EXP-Füllung (dunkel -> hell) im römischen Stufen-Orb auf Desktop & Mobile.
   * @param {number} percent - EXP-Fortschritt in Prozent [0, 100].
   * @returns {void}
   */
  setExp(percent) {
    this.exp = this.clampPercent(percent);
    if (typeof renderExpOrbDom === "function") {
      renderExpOrbDom(this.exp);
    }
  }

  /**
   * Aktualisiert die Stamina-Füllung auf dem Desktop-SVG-Bogen und dem Mobile-Blitzbalken.
   * @param {number} percent - Stamina in Prozent [0, 100].
   * @returns {void}
   */
  setStamina(percent) {
    this.stamina = this.clampPercent(percent);
    if (typeof renderStaminaBarDom === "function") {
      renderStaminaBarDom(this.stamina);
    }
  }

  /**
   * Aktualisiert die Einzel-Coin-Anzeige oben rechts (Desktop & Mobile) ohne Max-Limit.
   * @param {number} count - Gesammelte Einzel-Coins.
   * @returns {void}
   */
  setCoins(count) {
    this.coins = this.sanitizeCount(count);
    if (typeof renderCurrencyCountDom === "function") {
      renderCurrencyCountDom("coin", this.coins);
    }
  }

  /**
   * Aktualisiert die Giftflaschen-Anzeige oben rechts (Desktop & Mobile).
   * @param {number} count - Gesammelte Giftflaschen.
   * @returns {void}
   */
  setPoison(count) {
    this.poison = this.sanitizeCount(count);
    if (typeof renderCurrencyCountDom === "function") {
      renderCurrencyCountDom("poison", this.poison);
    }
  }

  /**
   * Aktualisiert die Sichtbarkeit bzw. Aktivierung der Bubble-Armor-Schildanzeige.
   * @param {boolean} isVisible - True solange Bubble Armor aktiv ist.
   * @returns {void}
   */
  setArmourVisible(isVisible) {
    this.armourVisible = Boolean(isVisible);
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("hud-armor-group", "hud-vital--inactive", !this.armourVisible);
      setElementClassStateDom("mob-armor-row", "hud-vital--inactive", !this.armourVisible);
    }
  }

  /**
   * Steuert das Markt-Hinweis-Hervorheben beim Erreichen der Mindest-Coin-Schwelle.
   * @param {boolean} isVisible - True wenn mindestens 2 Coins gesammelt sind.
   * @param {boolean} isBlinking - True für barrierefreies Pulsieren des Market-Triggers.
   * @returns {void}
   */
  setBuyHintState(isVisible, isBlinking) {
    this.buyHintVisible = Boolean(isVisible);
    this.buyHintBlinking = this.buyHintVisible && Boolean(isBlinking);
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("hud-market-btn", "hud-buy-hint--blink", this.buyHintBlinking);
      setElementClassStateDom("mob-market-btn", "hud-buy-hint--blink", this.buyHintBlinking);
    }
  }

  /**
   * Setzt alle HUD-Metriken beim Spielstart auf ihre Startwerte zurück.
   * @returns {void}
   */
  initDefaults() {
    this.setHealth(100);
    this.setExp(0);
    this.setStamina(100);
    this.setCoins(0);
    this.setPoison(0);
    this.setArmourVisible(true);
    this.setBuyHintState(false, false);
  }

  /**
   * Synchronisiert Römische Stufe, Vitals, Score, Skill-Badges, Modus und Cooldown-Füllungen.
   * @param {Character} char - Spielbarer Sharky.
   * @returns {void}
   */
  syncCombatState(char) {
    this.score = this.sanitizeCount(char.score || 0);
    const roman = PlayerHud.toRomanLevel(char.level);
    if (typeof renderCombatHudDom === "function") {
      renderCombatHudDom(char, roman);
    }
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("hud-skill-btn", "hud-trigger--alert", char.skillPoints > 0);
      setElementClassStateDom("mob-skill-btn", "hud-trigger--alert", char.skillPoints > 0);
      setElementClassStateDom("hud-corner-module", "hud-stamina--low", char.staminaFeedbackSec > 0);
    }
  }

  /**
   * Dimmt Desktop-Corner-Modul bzw. Mobile-Right-HUD auf 30 % Opacity bei < 90 px Entitäts-Nähe.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Array<Enemy>} enemies - Aktive Gegnerliste.
   * @param {Array<EdibleCorpse>} corpses - Aktive Kadaverliste.
   * @param {number} camX - Aktiver Kamera-X-Versatz.
   * @returns {boolean} True wenn mindestens eine HUD-Zone abgedimmt ist.
   */
  updateProximityFade(char, enemies, corpses, camX) {
    const nearLeft = this.isAnyEntityInZone(char, enemies, corpses, camX, "left");
    const nearRight = this.isAnyEntityInZone(char, enemies, corpses, camX, "right");
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("hud-corner-module", "hud-cluster--faded", nearLeft);
      setElementClassStateDom("hud-touch-skills", "hud-cluster--faded", nearRight);
      setElementClassStateDom("hud-mobile-vitals", "hud-cluster--faded", nearRight);
    }
    return nearLeft || nearRight;
  }

  /**
   * Prüft alle Spiel-Entitäten gegen die linke Desktop-Corner- oder rechte Mobile-Arc-Zone.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Array<Enemy>} enemies - Aktive Gegnerliste.
   * @param {Array<EdibleCorpse>} corpses - Aktive Kadaverliste.
   * @param {number} camX - Aktiver Kamera-X-Versatz.
   * @param {string} side - Zonen-Schlüssel ("left" oder "right").
   * @returns {boolean} True wenn eine Entität in der Zone liegt.
   */
  isAnyEntityInZone(char, enemies, corpses, camX, side) {
    const sc = char.getCollisionCenter();
    if (this.isPointInFadeZone(sc.cx + camX, sc.cy, side)) { return true; }
    for (let i = 0; i < enemies.length; i++) {
      const ec = enemies[i].getCollisionCenter();
      if (this.isPointInFadeZone(ec.cx + camX, ec.cy, side)) { return true; }
    }
    for (let i = 0; i < corpses.length; i++) {
      const cc = corpses[i].getCenter();
      if (this.isPointInFadeZone(cc.cx + camX, cc.cy, side)) { return true; }
    }
    return false;
  }

  /**
   * Prüft, ob ein Canvas-Bildschirm-Punkt in der 90px-Proximity-Zone liegt (Bodenmitte bleibt frei).
   * @param {number} sx - Bildschirm-X im 2048px-Designraum.
   * @param {number} sy - Bildschirm-Y im 1280px-Designraum.
   * @param {string} [side="left"] - Zonen-Seite ("left" für Corner-Modul, "right" für Touch-Arc).
   * @returns {boolean} True innerhalb der jeweiligen Proximity-Zone.
   */
  isPointInFadeZone(sx, sy, side = "left") {
    if (side === "right") {
      return sx >= 1460 && sx <= 2048 && sy >= 780;
    }
    return sx >= 0 && sx <= 660 && sy >= 760;
  }
}
