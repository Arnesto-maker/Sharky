/**
 * Deterministische Konstanten- und Skalierungsmatrix des Sharky-Kampf-, Stamina- und Leveling-Systems.
 */
class CombatConfig {
  static SL_PX = 174;
  static EAT_RADIUS_PX = 130;
  static SHOCKWAVE_RADIUS_PX = 435;
  static PROJECTILE_SIZE_PX = 56;
  static PROJECTILE_SPEED_PX = 980;
  static CORPSE_DURATION_SEC = 3.5;
  static POST_HIT_IFRAMES_SEC = 0.5;
  static STAMINA_IDLE_DELAY_SEC = 1.5;
  static STAMINA_EAT_GAIN = 20;
  static FIN_SLAP_STAMINA = 2;
  static DASH_STAMINA = 5;
  static RANGE_STUN_STAMINA = 12;
  static RANGE_POISON_STAMINA = 12;
  static RANGE_DEATHLY_STAMINA = 15;
  static MAX_LEVEL = 10;
  static EXP_THRESHOLDS = [0, 100, 250, 450, 750, 1150, 1650, 2250, 2950, 3800];
  static SKILL_POINT_LEVELS = [3, 5, 7, 9];

  /**
   * Berechnet den normierten Level-Fortschrittsfaktor im Bereich [0, 1] für Level 1 bis 10.
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {number} Normierter Fortschritt zwischen 0 und 1.
   */
  static getProgress(level) {
    const clamped = Math.max(1, Math.min(CombatConfig.MAX_LEVEL, level));
    return (clamped - 1) / 9;
  }

  /**
   * Berechnet die maximale Lebensenergie für das angegebene Level (100 bis 280 HP).
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {number} Maximale HP.
   */
  static getMaxHp(level) {
    return 100 + (Math.max(1, Math.min(10, level)) - 1) * 20;
  }

  /**
   * Berechnet die maximale Bubble-Armor-Kapazität für das angegebene Level (50 bis 140).
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {number} Maximale Bubble Armor.
   */
  static getMaxBubbleArmor(level) {
    return 50 + (Math.max(1, Math.min(10, level)) - 1) * 10;
  }

  /**
   * Berechnet die passive Stamina-Regenerationsrate pro Sekunde (5.0 bis 6.8 Prozent/s).
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {number} Passive Stamina-Regeneration pro Sekunde.
   */
  static getStaminaRegenPerSec(level) {
    return 5.0 + (Math.max(1, Math.min(10, level)) - 1) * 0.2;
  }

  /**
   * Berechnet den skalierten Dash-Cooldown in Sekunden (1.2s auf Level 1 bis 0.6s auf Level 10).
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {number} Cooldown in Sekunden.
   */
  static getDashCooldownSec(level) {
    return 1.2 - CombatConfig.getProgress(level) * 0.6;
  }

  /**
   * Berechnet die skalierte Dash-Reichweite in Canvas-Pixeln inkl. Skillpunkt-Bonus.
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @param {number} dashRangeTier - Investierte Skillpunkte in Dash Range (0 bis 4).
   * @returns {number} Dash-Reichweite in Design-Pixeln.
   */
  static getDashReachPx(level, dashRangeTier) {
    const baseSl = 2.0 + CombatConfig.getProgress(level) * 1.5;
    return (baseSl + dashRangeTier * 0.3) * CombatConfig.SL_PX;
  }

  /**
   * Berechnet die skalierte Flugreichweite für Range-Projektile in Canvas-Pixeln.
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {number} Maximale Projektilreichweite in Design-Pixeln.
   */
  static getRangeReachPx(level) {
    const reachSl = 4.0 + CombatConfig.getProgress(level) * 2.5;
    return reachSl * CombatConfig.SL_PX;
  }

  /**
   * Berechnet den Range-Cooldown in Sekunden abhängig von Level und gewähltem Modus.
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @param {string} mode - Aktiver Range-Modus ("STUN", "POISON" oder "DEATHLY").
   * @returns {number} Cooldown in Sekunden.
   */
  static getRangeCooldownSec(level, mode) {
    if (mode === "DEATHLY") { return 2.5; }
    return 1.5 - CombatConfig.getProgress(level) * 0.7;
  }

  /**
   * Liefert die Stamina-Kosten für den angegebenen Range-Modus.
   * @param {string} mode - Aktiver Range-Modus ("STUN", "POISON" oder "DEATHLY").
   * @returns {number} Stamina-Kosten in Prozentpunkten.
   */
  static getRangeStaminaCost(mode) {
    if (mode === "DEATHLY") { return CombatConfig.RANGE_DEATHLY_STAMINA; }
    if (mode === "POISON") { return CombatConfig.RANGE_POISON_STAMINA; }
    return CombatConfig.RANGE_STUN_STAMINA;
  }

  /**
   * Berechnet die horizontale Fin-Slap-Hitbox-Breite vor Sharkys Maul (0.8 SL bis 1.2 SL).
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {number} Hitbox-Breite in Design-Pixeln.
   */
  static getFinSlapWidthPx(level) {
    const widthSl = 0.8 + CombatConfig.getProgress(level) * 0.4;
    return widthSl * CombatConfig.SL_PX;
  }

  /**
   * Berechnet den skalierten Fin-Slap-Cooldown in Sekunden (0.4s bis 0.3s).
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {number} Cooldown in Sekunden.
   */
  static getFinSlapCooldownSec(level) {
    return 0.4 - CombatConfig.getProgress(level) * 0.1;
  }

  /**
   * Berechnet den Fin-Slap-Schaden an einem gestunnten Boss inkl. Skillpunkt-Multiplikator.
   * @param {number} finSlapBossTier - Investierte Skillpunkte in Boss-Schaden (0 bis 4).
   * @returns {number} Direktschaden am Boss.
   */
  static getFinSlapBossDamage(finSlapBossTier) {
    return 150 * (1 + finSlapBossTier * 0.15);
  }

  /**
   * Berechnet die deterministische Stun-Dauer für reguläre Gegner oder Bosse inkl. Skill-Bonus.
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @param {number} enemyBaseStun - Basis-Stun-Dauer des Gegners in Sekunden.
   * @param {number} stunTier - Investierte Skillpunkte in Stun-Dauer (0 bis 4).
   * @param {boolean} isBoss - True bei Boss-Gegnern (50 % Basis-Skalierung).
   * @returns {number} Effektive Betäubungsdauer in Sekunden.
   */
  static getStunDurationSec(level, enemyBaseStun, stunTier, isBoss) {
    const prog = CombatConfig.getProgress(level);
    if (isBoss) {
      return 0.6 + prog * 0.9 + stunTier * 0.1;
    }
    const baseScaled = Math.min(3.0, enemyBaseStun + prog * 1.5);
    return baseScaled + stunTier * 0.2;
  }

  /**
   * Berechnet Direkt- und DoT-Schaden des POISON-Modus gegen Bosse ab Level 5.
   * @param {number} level - Aktuelles Spielerlevel (5 bis 10).
   * @param {number} marketPoisonTier - Gekaufte Markt-Upgrades für Giftdauer (0 bis 3).
   * @returns {{direct: number, dps: number, duration: number}} Gift-Schadensprofil.
   */
  static getBossPoisonStats(level, marketPoisonTier) {
    const lvlDelta = Math.max(0, Math.min(5, level - 5));
    const p = lvlDelta / 5;
    return {
      direct: 30 + p * 30,
      dps: 10 + lvlDelta * 2,
      duration: 5.0 + marketPoisonTier,
    };
  }

  /**
   * Prüft, ob das Erreichen eines Levels genau einen Skillpunkt gewährt (Level 3, 5, 7, 9).
   * @param {number} level - Neu erreichtes Spielerlevel.
   * @returns {boolean} True wenn dieses Level einen Skillpunkt freischaltet.
   */
  static grantsSkillPointAtLevel(level) {
    for (let i = 0; i < CombatConfig.SKILL_POINT_LEVELS.length; i++) {
      if (CombatConfig.SKILL_POINT_LEVELS[i] === level) { return true; }
    }
    return false;
  }

  /**
   * Berechnet den relativen EXP-Fortschritt in Prozent [0, 100] für die HUD-Leiste.
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @param {number} totalExp - Kumulierte Gesamt-EXP des Spielers.
   * @returns {number} Prozentualer Fortschritt zum nächsten Level.
   */
  static getLevelExpPercent(level, totalExp) {
    if (level >= CombatConfig.MAX_LEVEL) { return 100; }
    const startExp = CombatConfig.EXP_THRESHOLDS[level - 1];
    const nextExp = CombatConfig.EXP_THRESHOLDS[level];
    const span = Math.max(1, nextExp - startExp);
    const pct = ((totalExp - startExp) / span) * 100;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }
}
