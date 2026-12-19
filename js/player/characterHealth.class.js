/**
 * Verwaltet Vitals, Stamina-Haushalt, 100-%-Bubble-Armor-Absorption, Leveling (1–10) und Skill-Tiers für Sharky.
 */
class CharacterHealth extends MovableObject {
  level = 1;
  maxHealth = 100;
  health = 100;
  maxBubbleArmor = 50;
  bubbleArmor = 50;
  hasBubbleArmor = true;
  maxStamina = 100;
  stamina = 100;
  staminaIdleTimer = 0;
  exp = 0;
  score = 0;
  skillPoints = 0;
  spentSkillPoints = 0;
  coins = 0;
  poisonBottles = 0;
  poisonAmmo = 0;
  activeRangeMode = "STUN";
  dashRangeTier = 0;
  stunDurationTier = 0;
  finSlapBossTier = 0;
  marketPoisonUpgradeTier = 0;
  affinityType = "NORMAL";
  mass = 2.2;
  collisionRadius = 64;
  restitution = 0.82;
  contactCooldownSec = 0;
  stunTimerSec = 0;
  poisonTimerSec = 0;
  hurtInvulnerableTimer = 0;
  finSlapCooldownSec = 0;
  rangeCooldownSec = 0;
  staminaFeedbackSec = 0;
  statusVisualSec = 0;
  isDead = false;
  godMode = false;

  /**
   * Initialisiert die MovableObject-Physikbasis für Sharkys Vitals- und Status-Ebene.
   * @param {HTMLCanvasElement|Object} canvas - Design-Dimensionsobjekt.
   */
  constructor(canvas) {
    super(canvas);
  }

  /**
   * Liefert den Welt-Mittelpunkt von Sharkys Hitbox für Kreiskollisionen.
   * @returns {{cx: number, cy: number}} Hitbox-Mittelpunkt in Design-Pixeln.
   */
  getCollisionCenter() {
    const b = this.getHitboxBounds();
    return { cx: (b.left + b.right) * 0.5, cy: (b.top + b.bottom) * 0.5 };
  }

  /**
   * Liefert den aktiven Kreiskollisions-Radius (Blasen-Radius bei aktiver Bubble Armor, sonst Körper-Radius).
   * @returns {number} Aktiver Kollisionsradius in Design-Pixeln.
   */
  getActiveCollisionRadius() {
    if (this.hasBubbleArmor && this.bubbleArmor > 0) {
      return Math.round(this.width * 0.39);
    }
    return this.collisionRadius;
  }

  /**
   * Verbraucht Stamina für eine aktive Aktion und setzt den 1.5s-Ruhe-Timer zurück.
   * @param {number} cost - Benötigte Stamina in Prozentpunkten.
   * @returns {boolean} True bei erfolgreichem Verbrauch, false bei zu wenig Stamina.
   */
  consumeStamina(cost) {
    if (this.stamina < cost) {
      this.staminaFeedbackSec = 0.35;
      return false;
    }
    this.stamina = Math.max(0, this.stamina - cost);
    this.staminaIdleTimer = 0;
    return true;
  }

  /**
   * Erhöht den Ruhe-Timer und regeneriert ab 1.5s Untätigkeit passiv Stamina nach Level-Formel.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @returns {void}
   */
  stepStaminaRegen(dtSec) {
    this.staminaIdleTimer += dtSec;
    if (this.staminaIdleTimer <= CombatConfig.STAMINA_IDLE_DELAY_SEC || this.stamina >= this.maxStamina) {
      return;
    }
    const activeSec = Math.min(dtSec, this.staminaIdleTimer - CombatConfig.STAMINA_IDLE_DELAY_SEC);
    const rate = CombatConfig.getStaminaRegenPerSec(this.level);
    this.stamina = Math.min(this.maxStamina, this.stamina + rate * activeSec);
  }

  /**
   * Wendet eingehenden Kontaktschaden nach der strengen Hierarchie (i-Frames -> Bubble Armor -> HP) an.
   * @param {number} damage - Eingehender Rohschaden.
   * @returns {boolean} True wenn der Treffer wirksam war, false bei Block durch i-Frames oder Tod.
   */
  applyIncomingDamage(damage) {
    if (this.isDead || this.godMode || this.hurtInvulnerableTimer > 0 || damage <= 0) {
      return false;
    }
    this.absorbArmorThenHp(damage);
    this.hurtInvulnerableTimer = CombatConfig.POST_HIT_IFRAMES_SEC;
    if (this.health <= 0) {
      this.health = 0;
      this.isDead = true;
    }
    return true;
  }

  /**
   * Zieht Schaden bei aktiver Bubble Armor ausschließlich von der Rüstung ab (0 HP-Überlauf).
   * @param {number} damage - Eingehender positiver Schaden.
   * @returns {void}
   */
  absorbArmorThenHp(damage) {
    if (this.bubbleArmor <= 0) { this.health = Math.max(0, this.health - damage); return; }
    if (this.bubbleArmor > damage) {
      this.bubbleArmor -= damage; this.hasBubbleArmor = true;
      this.onBubbleArmorHit();
      return;
    }
    this.bubbleArmor = 0; this.hasBubbleArmor = false;
    this.onBubbleArmorPop();
  }

  /**
   * Template-Hook bei absorbiertem Treffer auf aktiver Bubble Armor (> 0 verbleibend).
   * @returns {void}
   */
  onBubbleArmorHit() {}

  /**
   * Template-Hook sobald Bubble Armor durch einen Treffer exakt auf 0 fällt (Platz-Animation).
   * @returns {void}
   */
  onBubbleArmorPop() {}

  /**
   * Füllt Bubble Armor geklemmt auf maxBubbleArmor auf und aktiviert das HUD-Schild-Flag.
   * @param {number} amount - Hinzuzufügende Rüstungspunkte (+25 oder +50).
   * @returns {boolean} True wenn Rüstung erhöht wurde, false wenn Rüstung bereits voll war.
   */
  addBubbleArmor(amount) {
    if (this.bubbleArmor >= this.maxBubbleArmor || amount <= 0) {
      return false;
    }
    this.bubbleArmor = Math.min(this.maxBubbleArmor, this.bubbleArmor + amount);
    this.hasBubbleArmor = this.bubbleArmor > 0;
    return true;
  }

  /**
   * Addiert deterministisch positive Punkte auf den Gesamt-Score des Spielers.
   * @param {number} points - Hinzuzufügende Punktzahl.
   * @returns {void}
   */
  addScore(points) {
    if (Number.isFinite(points) && points > 0) {
      this.score += Math.round(points);
    }
  }

  /**
   * Verarbeitet den Ertrag eines gefressenen Kadavers (+HP, +EXP, +Stamina, +Score) inkl. Level-Up.
   * @param {number} healHp - Heilung in Lebenspunkten.
   * @param {number} expGain - Erfahrungsgewinn.
   * @param {number} staminaGain - Sofortiger Stamina-Gewinn (+20).
   * @returns {number} Anzahl neu erreichter Level (0 ohne Level-Up).
   */
  applyCorpseMeal(healHp, expGain, staminaGain) {
    this.health = Math.min(this.maxHealth, this.health + healHp);
    this.stamina = Math.min(this.maxStamina, this.stamina + staminaGain);
    this.addScore(150);
    return this.gainExp(expGain);
  }

  /**
   * Addiert EXP und löst deterministisch alle überschrittenen Level-Schwellen bis Level 10 aus.
   * @param {number} amount - Hinzuzufügende Erfahrungspunkte.
   * @returns {number} Anzahl ausgelöster Level-Ups.
   */
  gainExp(amount) {
    if (amount <= 0) { return 0; }
    this.exp += amount;
    let gained = 0;
    while (this.level < CombatConfig.MAX_LEVEL && this.exp >= CombatConfig.EXP_THRESHOLDS[this.level]) {
      this.applySingleLevelUp();
      gained += 1;
    }
    return gained;
  }

  /**
   * Führt exakt einen Levelaufstieg durch: +MaxHP, +MaxArmor, 100 % HP/Stamina-Refill & Meilensteine.
   * @returns {void}
   */
  applySingleLevelUp() {
    this.level += 1;
    this.maxHealth = CombatConfig.getMaxHp(this.level);
    this.maxBubbleArmor = CombatConfig.getMaxBubbleArmor(this.level);
    this.health = this.maxHealth;
    this.stamina = this.maxStamina;
    this.addScore(250);
    if (CombatConfig.grantsSkillPointAtLevel(this.level)) { this.skillPoints += 1; }
    if (this.level === 5) { this.poisonAmmo += 3; }
    this.onLevelChanged();
  }

  /**
   * Template-Hook nach Level-Änderung für Evolutions- und Geometrie-Synchronisation in Kindklassen.
   * @returns {void}
   */
  onLevelChanged() {}

  /**
   * Prüft, ob der angefragte Range-Modus beim aktuellen Spielerlevel freigeschaltet ist.
   * @param {string} mode - Zielmodus ("STUN", "POISON" oder "DEATHLY").
   * @returns {boolean} True wenn der Modus freigeschaltet ist.
   */
  isRangeModeUnlocked(mode) {
    if (mode === "STUN") { return true; }
    if (mode === "POISON") { return this.level >= 5; }
    if (mode === "DEATHLY") { return this.level >= 8; }
    return false;
  }

  /**
   * Wechselt den aktiven Range-Modus, sofern dieser auf dem aktuellen Level freigeschaltet ist.
   * @param {string} mode - Zielmodus ("STUN", "POISON" oder "DEATHLY").
   * @returns {boolean} True bei erfolgreichem Moduswechsel.
   */
  setRangeMode(mode) {
    if (!this.isRangeModeUnlocked(mode)) {
      return false;
    }
    this.activeRangeMode = mode;
    return true;
  }

  /**
   * Investiert einen verfügbaren Skillpunkt in eine der drei Spezialisierungszeilen (Max Tier 4).
   * @param {string} upgradeId - Zeilen-ID ("dash_range", "stun_duration" oder "fin_slap_boss").
   * @returns {boolean} True bei erfolgreicher Vergabe.
   */
  spendSkillPoint(upgradeId) {
    if (this.skillPoints <= 0) { return false; }
    if (upgradeId === "dash_range" && this.dashRangeTier < 4) { this.dashRangeTier += 1; }
    else if (upgradeId === "stun_duration" && this.stunDurationTier < 4) { this.stunDurationTier += 1; }
    else if (upgradeId === "fin_slap_boss" && this.finSlapBossTier < 4) { this.finSlapBossTier += 1; }
    else { return false; }
    this.skillPoints -= 1;
    this.spentSkillPoints += 1;
    return true;
  }

  /**
   * Dekrementiert alle Status-, i-Frame- und Skill-Cooldown-Timer linear per dtSec und regeneriert Stamina.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @returns {void}
   */
  stepStatusTimers(dtSec) {
    this.statusVisualSec += dtSec;
    this.contactCooldownSec = Math.max(0, this.contactCooldownSec - dtSec);
    this.stunTimerSec = Math.max(0, this.stunTimerSec - dtSec);
    this.poisonTimerSec = Math.max(0, this.poisonTimerSec - dtSec);
    this.hurtInvulnerableTimer = Math.max(0, this.hurtInvulnerableTimer - dtSec);
    this.finSlapCooldownSec = Math.max(0, this.finSlapCooldownSec - dtSec);
    this.rangeCooldownSec = Math.max(0, this.rangeCooldownSec - dtSec);
    this.staminaFeedbackSec = Math.max(0, this.staminaFeedbackSec - dtSec);
    this.stepStaminaRegen(dtSec);
  }

  /**
   * Liefert den aktuellen HP-Prozentwert [0, 100] für die HUD-Statusleiste.
   * @returns {number} Gerundete Lebensenergie in Prozent.
   */
  getHealthPercent() {
    if (this.maxHealth <= 0) { return 0; }
    return Math.max(0, Math.min(100, Math.round((this.health / this.maxHealth) * 100)));
  }

  /**
   * Prüft, ob Sharky aktuell durch eine Elektro-Kollision betäubt ist.
   * @returns {boolean} True solange stunTimerSec positiv ist.
   */
  isStunned() {
    return this.stunTimerSec > 0;
  }

  /**
   * Prüft, ob Sharky aktuell unter dem visuellen Gift-Status steht.
   * @returns {boolean} True solange poisonTimerSec positiv ist.
   */
  isPoisoned() {
    return this.poisonTimerSec > 0;
  }

  /**
   * Berechnet den deterministischen horizontalen Schock- oder Gift-Versatz in Pixeln.
   * @returns {number} Visueller X-Versatz in Design-Pixeln.
   */
  getStatusOffsetX() {
    if (this.stunTimerSec > 0) {
      return Math.sin(this.statusVisualSec * 58) * 5.5;
    }
    if (this.poisonTimerSec > 0) {
      return Math.sin(this.statusVisualSec * 14) * 3.5;
    }
    return 0;
  }

  /**
   * Setzt aktive Kollisions-, Stun-, Gift- und i-Frame-Timer sauber zurück.
   * @returns {void}
   */
  resetStatusEffects() {
    this.contactCooldownSec = 0;
    this.stunTimerSec = 0;
    this.poisonTimerSec = 0;
    this.hurtInvulnerableTimer = 0;
  }
}
