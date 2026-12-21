/**
 * Manages vitals, stamina budget, 100% bubble-armor absorption, leveling (1-10), and skill tiers for Sharky.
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
   * Initializes the MovableObject physics base for Sharky's vitals and status layer.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   */
  constructor(canvas) {
    super(canvas);
  }

  /**
   * Returns the world-space center of Sharky's hitbox for circular collision checks.
   * @returns {{cx: number, cy: number}} Hitbox center in design pixels.
   */
  getCollisionCenter() {
    const b = this.getHitboxBounds();
    return { cx: (b.left + b.right) * 0.5, cy: (b.top + b.bottom) * 0.5 };
  }

  /**
   * Returns the active circular collision radius (bubble radius when armored, body radius otherwise).
   * @returns {number} Active collision radius in design pixels.
   */
  getActiveCollisionRadius() {
    if (this.hasBubbleArmor && this.bubbleArmor > 0) {
      return Math.round(this.width * 0.39);
    }
    return this.collisionRadius;
  }

  /**
   * Consumes stamina for an active action and resets the 1.5s idle regen timer.
   * @param {number} cost - Required stamina in percentage points.
   * @returns {boolean} True if stamina was consumed, false if insufficient stamina.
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
   * Advances the idle timer and passively regenerates stamina after 1.5s of inactivity by level formula.
   * @param {number} dtSec - Fixed simulation step in seconds.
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
   * Applies incoming contact damage strictly in hierarchy order (i-frames -> bubble armor -> HP).
   * @param {number} damage - Incoming raw damage.
   * @returns {boolean} True if the hit landed, false if blocked by i-frames, god mode, or death.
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
      this.resetStatusEffects();
    }
    return true;
  }

  /**
   * Deducts damage exclusively from active bubble armor with zero HP overflow.
   * @param {number} damage - Positive incoming damage amount.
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
   * Template hook invoked when active bubble armor absorbs a hit with armor remaining (> 0).
   * @returns {void}
   */
  onBubbleArmorHit() {}

  /**
   * Template hook invoked when a hit reduces bubble armor to exactly 0 (pop animation).
   * @returns {void}
   */
  onBubbleArmorPop() {}

  /**
   * Refills bubble armor clamped to maxBubbleArmor and enables the HUD shield flag.
   * @param {number} amount - Armor points to add (+25 or +50).
   * @returns {boolean} True if armor increased, false if armor was already full.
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
   * Deterministically adds positive points to the player's total score.
   * @param {number} points - Score points to add.
   * @returns {void}
   */
  addScore(points) {
    if (Number.isFinite(points) && points > 0) {
      this.score += Math.round(points);
    }
  }

  /**
   * Applies rewards from an eaten corpse (+HP, +EXP, +stamina, +score) including any level-ups.
   * @param {number} healHp - Health points restored.
   * @param {number} expGain - Experience points gained.
   * @param {number} staminaGain - Immediate stamina gained (+20).
   * @returns {number} Number of newly gained levels (0 if no level-up).
   */
  applyCorpseMeal(healHp, expGain, staminaGain) {
    this.health = Math.min(this.maxHealth, this.health + healHp);
    this.stamina = Math.min(this.maxStamina, this.stamina + staminaGain);
    this.addScore(150);
    return this.gainExp(expGain);
  }

  /**
   * Adds EXP and deterministically triggers all crossed level thresholds up to level 10.
   * @param {number} amount - Experience points to add.
   * @returns {number} Number of level-ups triggered.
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
   * Applies a single level-up: +MaxHP, +MaxArmor, 100% HP/stamina refill, and level milestones.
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
   * Template hook invoked after level changes for evolution and geometry sync in subclasses.
   * @returns {void}
   */
  onLevelChanged() {}

  /**
   * Checks whether the requested ranged attack mode is unlocked at the current player level.
   * @param {string} mode - Target mode ("STUN", "POISON", or "DEATHLY").
   * @returns {boolean} True when the mode is unlocked.
   */
  isRangeModeUnlocked(mode) {
    if (mode === "STUN") { return true; }
    if (mode === "POISON") { return this.level >= 5; }
    if (mode === "DEATHLY") { return this.level >= 8; }
    return false;
  }

  /**
   * Switches the active ranged attack mode if unlocked at the current level.
   * @param {string} mode - Target mode ("STUN", "POISON", or "DEATHLY").
   * @returns {boolean} True if the mode switch succeeded.
   */
  setRangeMode(mode) {
    if (!this.isRangeModeUnlocked(mode)) {
      return false;
    }
    this.activeRangeMode = mode;
    return true;
  }

  /**
   * Invests one available skill point into one of the three specialization tracks (max tier 4).
   * @param {string} upgradeId - Track ID ("dash_range", "stun_duration", or "fin_slap_boss").
   * @returns {boolean} True if the skill point was spent.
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
   * Linearly decrements all status, i-frame, and skill cooldown timers by dtSec and regenerates stamina.
   * @param {number} dtSec - Fixed simulation step in seconds.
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
   * Returns the current HP percentage in [0, 100] for the HUD status bar.
   * @returns {number} Rounded health percentage.
   */
  getHealthPercent() {
    if (this.maxHealth <= 0) { return 0; }
    return Math.max(0, Math.min(100, Math.round((this.health / this.maxHealth) * 100)));
  }

  /**
   * Checks whether Sharky is currently stunned from an electric collision.
   * @returns {boolean} True while stunTimerSec is positive.
   */
  isStunned() {
    return this.stunTimerSec > 0;
  }

  /**
   * Checks whether Sharky is currently showing the poisoned visual status.
   * @returns {boolean} True while poisonTimerSec is positive.
   */
  isPoisoned() {
    return this.poisonTimerSec > 0;
  }

  /**
   * Computes deterministic horizontal shock or poison jitter offset in pixels.
   * @returns {number} Visual X offset in design pixels.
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
   * Cleanly resets active contact, stun, poison, and i-frame timers.
   * @returns {void}
   */
  resetStatusEffects() {
    this.contactCooldownSec = 0;
    this.stunTimerSec = 0;
    this.poisonTimerSec = 0;
    this.hurtInvulnerableTimer = 0;
  }
}
