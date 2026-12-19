/**
 * Verwaltet das dynamische Boss-Fight-HUD (Bubble-Armor-Layer vor Rot-HP, ms-Timer, Icons & +15.000 Bonus).
 */
class BossHud {
  active = false;
  bossName = "PREDATOR BOSS";
  maxHp = 300;
  hp = 300;
  ghostHp = 300;
  maxArmor = 150;
  armor = 150;
  elapsedMs = 0;
  maxBonus = 15000;
  bonusDecayPerSec = 9;
  poisonSec = 0;
  stunSec = 0;

  /**
   * Initialisiert das Boss-HUD im Normalspiel versteckt (display: none).
   */
  constructor() {
    this.syncDom();
  }

  /**
   * Aktiviert den Bosskampf mit Bubble-Armor-Schicht über den vollen roten HP und +15.000 Bonus.
   * @param {string} [name="PREDATOR BOSS"] - Zentrierter Anzeigename des Endbosses.
   * @param {number} [maxHp=300] - Maximale rote Boss-HP unter der Rüstung.
   * @param {number} [maxArmor=150] - Maximale Bubble-Armor-Schicht vor dem roten Balken.
   * @returns {void}
   */
  activate(name = "PREDATOR BOSS", maxHp = 300, maxArmor = 150) {
    this.active = true;
    this.bossName = name;
    this.resetVitals(maxHp, maxArmor);
    this.elapsedMs = 0;
    this.poisonSec = 0;
    this.stunSec = 0;
    this.syncDom();
  }

  /**
   * Setzt maximale und aktuelle Bubble-Armor- sowie Rot-HP-Werte deterministisch zurück.
   * @param {number} maxHp - Maximale rote HP.
   * @param {number} maxArmor - Maximale Bubble-Armor.
   * @returns {void}
   */
  resetVitals(maxHp, maxArmor) {
    this.maxHp = Math.max(1, maxHp);
    this.hp = this.maxHp;
    this.ghostHp = this.maxHp;
    this.maxArmor = Math.max(1, maxArmor);
    this.armor = this.maxArmor;
  }

  /**
   * Deaktiviert das Boss-HUD und stellt 100 % Opacity auf den Menü-Orbs wieder her.
   * @returns {void}
   */
  deactivate() {
    this.active = false;
    this.poisonSec = 0;
    this.stunSec = 0;
    this.syncDom();
  }

  /**
   * Schaltet die [F9]-Live-Vorschau des Boss-HUDs mit 52 % Bubble-Armor über Rot-HP um.
   * @returns {boolean} Neuer Aktiv-Status des Boss-HUDs.
   */
  togglePreview() {
    if (this.active) {
      this.deactivate();
      return false;
    }
    this.activate("PREDATOR BOSS", 300, 150);
    this.armor = 78;
    this.elapsedMs = 74285;
    this.poisonSec = 8;
    this.stunSec = 4;
    this.syncDom();
    return true;
  }

  /**
   * Verarbeitet Debug-Instrument-Aktionen (Toggle, Treffer auf Bubble-Armor/HP, Status-Icons).
   * @param {string} action - Aktionsschlüssel ("toggleBossHud", "bossHit" oder "bossDebuff").
   * @returns {boolean} True wenn eine Boss-Aktion ausgeführt wurde.
   */
  runDebugAction(action) {
    if (action === "toggleBossHud") { this.togglePreview(); return true; }
    if (action === "bossHit") { this.applyPreviewHit(35); return true; }
    if (action === "bossDebuff") { this.applyPreviewDebuff(); return true; }
    return false;
  }

  /**
   * Wendet einen Testtreffer an (schält erst Bubble-Armor ab, danach Rot-HP, Reset bei 0).
   * @param {number} amount - Schadenswert.
   * @returns {void}
   */
  applyPreviewHit(amount) {
    if (!this.active) { this.togglePreview(); return; }
    this.applyDamage(amount);
    if (this.armor <= 0 && this.hp <= 0) {
      this.resetVitals(this.maxHp, this.maxArmor);
    }
    this.syncDom();
  }

  /**
   * Aktiviert Poison- und Stun-Status-Icons gleichzeitig für die Live-Vorschau.
   * @returns {void}
   */
  applyPreviewDebuff() {
    if (!this.active) { this.togglePreview(); }
    this.poisonSec = 6;
    this.stunSec = 3;
    this.syncDom();
  }

  /**
   * Absorbiert Schaden zuerst in der Bubble-Armor-Schicht und zieht nur Überschuss von Rot-HP ab.
   * @param {number} amount - Eingehender Schadenswert.
   * @returns {void}
   */
  applyDamage(amount) {
    if (!this.active || amount <= 0) { return; }
    let rem = amount;
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, rem);
      this.armor = Math.max(0, this.armor - absorbed);
      rem -= absorbed;
    }
    if (rem > 0) { this.hp = Math.max(0, this.hp - rem); }
  }

  /**
   * Setzt die Restdauer eines Boss-Status-Icons (Poison oder Stun).
   * @param {string} kind - Statusart ("poison" oder "stun").
   * @param {number} durationSec - Wirkungsdauer in Sekunden.
   * @returns {void}
   */
  applyStatus(kind, durationSec) {
    if (kind === "poison") { this.poisonSec = Math.max(this.poisonSec, durationSec); }
    if (kind === "stun") { this.stunSec = Math.max(this.stunSec, durationSec); }
  }

  /**
   * Aktualisiert ms-Timer, Ghost-Damage-Dämpfung, Status-Timer und sinkenden +15.000 Bonus.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @returns {void}
   */
  update(dtSec) {
    if (!this.active) { return; }
    this.elapsedMs += dtSec * 1000;
    const blend = 1 - Math.exp(-2.8 * dtSec);
    this.ghostHp += (this.hp - this.ghostHp) * blend;
    if (Math.abs(this.ghostHp - this.hp) < 0.25) { this.ghostHp = this.hp; }
    this.poisonSec = Math.max(0, this.poisonSec - dtSec);
    this.stunSec = Math.max(0, this.stunSec - dtSec);
    this.syncDom();
  }

  /**
   * Berechnet den aktuell verbleibenden Zeitbonus ab +15.000 Punkten.
   * @returns {number} Aktueller ganzzahliger Boss-Bonus >= 0.
   */
  getCurrentBonus() {
    const decayed = (this.elapsedMs / 1000) * this.bonusDecayPerSec;
    return Math.max(0, Math.round(this.maxBonus - decayed));
  }

  /**
   * Formatiert die verstrichene Kampfzeit deterministisch als MM:SS.mmm.
   * @param {number} totalMs - Gesamtzeit in Millisekunden.
   * @returns {string} Formatierte Zeitzeichenkette (z. B. "01:14.285").
   */
  formatTimeMs(totalMs) {
    const safe = Math.max(0, Math.floor(totalMs));
    const mins = Math.floor(safe / 60000);
    const secs = Math.floor((safe % 60000) / 1000);
    const ms = safe % 1000;
    return this.padInt(mins, 2) + ":" + this.padInt(secs, 2) + "." + this.padInt(ms, 3);
  }

  /**
   * Füllt eine positive Ganzzahl links mit Nullen auf die gewünschte Stellenanzahl auf.
   * @param {number} value - Positive Ganzzahl.
   * @param {number} digits - Zielstellenanzahl (2 oder 3).
   * @returns {string} Null-gefüllter Zahlenstring.
   */
  padInt(value, digits) {
    let text = String(value);
    while (text.length < digits) { text = "0" + text; }
    return text;
  }

  /**
   * Erzeugt das normierte Ansichtsmodell inklusive armorPct für renderBossHudDom.
   * @returns {Object} Aktueller Darstellungszustand des Boss-HUDs.
   */
  buildViewState() {
    const hpPct = Math.max(0, Math.min(100, Math.round((this.hp / this.maxHp) * 100)));
    const ghostPct = Math.max(hpPct, Math.min(100, Math.round((this.ghostHp / this.maxHp) * 100)));
    const armorPct = Math.max(0, Math.min(100, Math.round((this.armor / this.maxArmor) * 100)));
    return {
      active: this.active, name: this.bossName, hpPct: hpPct, ghostPct: ghostPct,
      armorPct: armorPct, hasArmor: this.armor > 0, timerText: this.formatTimeMs(this.elapsedMs),
      poisonActive: this.poisonSec > 0, stunActive: this.stunSec > 0, bonus: this.getCurrentBonus(),
    };
  }

  /**
   * Übergibt den aktuellen Boss-HUD-Zustand lose an render.js und ui.js.
   * @returns {void}
   */
  syncDom() {
    if (typeof renderBossHudDom === "function") {
      renderBossHudDom(this.buildViewState());
    }
  }
}
