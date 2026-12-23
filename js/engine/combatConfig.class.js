/**
 * Deterministic constants and scaling matrix for Sharky's combat, stamina, and leveling systems.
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
  static LIGHT_MODE_TARGET_LEVEL = 6.5;
  static EXP_THRESHOLDS = [0, 100, 250, 450, 750, 1150, 1650, 2250, 2950, 3800];
  static SKILL_POINT_LEVELS = [3, 5, 7, 9];

  /**
   * Computes the normalized level progression factor in [0, 1] for levels 1 to 10.
   * @param {number} level - Current player level (1 to 10).
   * @returns {number} Normalized progress between 0 and 1.
   */
  static getProgress(level) {
    const clamped = Math.max(1, Math.min(CombatConfig.MAX_LEVEL, level));
    return (clamped - 1) / 9;
  }

  /**
   * Computes maximum health for the given level (100 to 280 HP).
   * @param {number} level - Current player level (1 to 10).
   * @returns {number} Maximum HP.
   */
  static getMaxHp(level) {
    return 100 + (Math.max(1, Math.min(10, level)) - 1) * 20;
  }

  /**
   * Computes maximum Bubble Armor capacity for the given level (50 to 140).
   * @param {number} level - Current player level (1 to 10).
   * @returns {number} Maximum Bubble Armor.
   */
  static getMaxBubbleArmor(level) {
    return 50 + (Math.max(1, Math.min(10, level)) - 1) * 10;
  }

  /**
   * Computes passive stamina regeneration rate per second (5.0 to 6.8 percent/s).
   * @param {number} level - Current player level (1 to 10).
   * @returns {number} Passive stamina regeneration per second.
   */
  static getStaminaRegenPerSec(level) {
    return 5.0 + (Math.max(1, Math.min(10, level)) - 1) * 0.2;
  }

  /**
   * Computes the scaled dash cooldown in seconds (1.2s at level 1 down to 0.6s at level 10).
   * @param {number} level - Current player level (1 to 10).
   * @returns {number} Cooldown in seconds.
   */
  static getDashCooldownSec(level) {
    return 1.2 - CombatConfig.getProgress(level) * 0.6;
  }

  /**
   * Computes scaled dash reach in canvas pixels including the skill-point bonus.
   * @param {number} level - Current player level (1 to 10).
   * @param {number} dashRangeTier - Skill points invested in Dash Range (0 to 4).
   * @returns {number} Dash reach in design pixels.
   */
  static getDashReachPx(level, dashRangeTier) {
    const baseSl = 2.0 + CombatConfig.getProgress(level) * 1.5;
    return (baseSl + dashRangeTier * 0.3) * CombatConfig.SL_PX;
  }

  /**
   * Computes scaled travel distance for ranged projectiles in canvas pixels.
   * @param {number} level - Current player level (1 to 10).
   * @returns {number} Maximum projectile range in design pixels.
   */
  static getRangeReachPx(level) {
    const reachSl = 4.0 + CombatConfig.getProgress(level) * 2.5;
    return reachSl * CombatConfig.SL_PX;
  }

  /**
   * Computes the ranged attack cooldown in seconds based on level and active mode.
   * @param {number} level - Current player level (1 to 10).
   * @param {string} mode - Active range mode ("STUN", "POISON", or "DEATHLY").
   * @returns {number} Cooldown in seconds.
   */
  static getRangeCooldownSec(level, mode) {
    if (mode === "DEATHLY") { return 2.5; }
    return 1.5 - CombatConfig.getProgress(level) * 0.7;
  }

  /**
   * Returns the stamina cost for the given range mode.
   * @param {string} mode - Active range mode ("STUN", "POISON", or "DEATHLY").
   * @returns {number} Stamina cost in percentage points.
   */
  static getRangeStaminaCost(mode) {
    if (mode === "DEATHLY") { return CombatConfig.RANGE_DEATHLY_STAMINA; }
    if (mode === "POISON") { return CombatConfig.RANGE_POISON_STAMINA; }
    return CombatConfig.RANGE_STUN_STAMINA;
  }

  /**
   * Computes horizontal Fin Slap hitbox width in front of Sharky's mouth (0.8 SL to 1.2 SL).
   * @param {number} level - Current player level (1 to 10).
   * @returns {number} Hitbox width in design pixels.
   */
  static getFinSlapWidthPx(level) {
    const widthSl = 0.8 + CombatConfig.getProgress(level) * 0.4;
    return widthSl * CombatConfig.SL_PX;
  }

  /**
   * Computes the scaled Fin Slap cooldown in seconds (0.4s to 0.3s).
   * @param {number} level - Current player level (1 to 10).
   * @returns {number} Cooldown in seconds.
   */
  static getFinSlapCooldownSec(level) {
    return 0.4 - CombatConfig.getProgress(level) * 0.1;
  }

  /**
   * Computes Fin Slap damage against a stunned boss including the skill-point multiplier.
   * @param {number} finSlapBossTier - Skill points invested in boss damage (0 to 4).
   * @returns {number} Direct damage dealt to the boss.
   */
  static getFinSlapBossDamage(finSlapBossTier) {
    return Math.round(40 * (1 + finSlapBossTier * 0.15));
  }

  /**
   * Computes deterministic stun duration for regular enemies or bosses including skill bonus.
   * @param {number} level - Current player level (1 to 10).
   * @param {number} enemyBaseStun - Enemy base stun duration in seconds.
   * @param {number} stunTier - Skill points invested in stun duration (0 to 4).
   * @param {boolean} isBoss - True for boss enemies (50% base scaling).
   * @returns {number} Effective stun duration in seconds.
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
   * Computes pure DoT stats for POISON against bosses (1.25x Normal Fin-Slap damage over 5.0s base).
   * @param {number} [finSlapBossTier=0] - Skill points invested in Normal/Fin-Slap boss damage (0 to 4).
   * @param {number} [marketPoisonTier=0] - Purchased market upgrades for poison duration (+1s each, 0 to 3).
   * @returns {{direct: number, dps: number, duration: number, totalBaseDot: number}} Poison DoT profile.
   */
  static getBossPoisonStats(finSlapBossTier = 0, marketPoisonTier = 0) {
    const normalDmg = CombatConfig.getFinSlapBossDamage(finSlapBossTier || 0);
    const totalBaseDot = normalDmg * 1.25;
    const dps = totalBaseDot / 5.0;
    const duration = 5.0 + (marketPoisonTier || 0);
    return { direct: 0, dps: dps, duration: duration, totalBaseDot: totalBaseDot };
  }

  /**
   * Checks whether reaching a level grants one skill point (levels 3, 5, 7, 9).
   * @param {number} level - Newly reached player level.
   * @returns {boolean} True when this level unlocks a skill point.
   */
  static grantsSkillPointAtLevel(level) {
    for (let i = 0; i < CombatConfig.SKILL_POINT_LEVELS.length; i++) {
      if (CombatConfig.SKILL_POINT_LEVELS[i] === level) { return true; }
    }
    return false;
  }

  /**
   * Computes relative EXP progress in percent [0, 100] for the HUD bar.
   * @param {number} level - Current player level (1 to 10).
   * @param {number} totalExp - Cumulative total player EXP.
   * @returns {number} Percentage progress toward the next level.
   */
  static getLevelExpPercent(level, totalExp) {
    if (level >= CombatConfig.MAX_LEVEL) { return 100; }
    const startExp = CombatConfig.EXP_THRESHOLDS[level - 1];
    const nextExp = CombatConfig.EXP_THRESHOLDS[level];
    const span = Math.max(1, nextExp - startExp);
    const pct = ((totalExp - startExp) / span) * 100;
    return Math.max(0, Math.min(100, Math.round(pct)));
  }

  /**
   * Computes cumulative EXP required to reach a fractional level such as 6.5 (1400 EXP).
   * @param {number} targetLevel - Fractional or integer target level in [1, 10].
   * @returns {number} Interpolated cumulative EXP threshold.
   */
  static getExpForFractionalLevel(targetLevel) {
    const clamped = Math.max(1, Math.min(CombatConfig.MAX_LEVEL, targetLevel));
    const baseLvl = Math.floor(clamped);
    if (baseLvl >= CombatConfig.MAX_LEVEL) { return CombatConfig.EXP_THRESHOLDS[CombatConfig.MAX_LEVEL - 1]; }
    const startExp = CombatConfig.EXP_THRESHOLDS[baseLvl - 1];
    const nextExp = CombatConfig.EXP_THRESHOLDS[baseLvl];
    return Math.round(startExp + (nextExp - startExp) * (clamped - baseLvl));
  }

  /**
   * Returns the cumulative reachable EXP cap for Light Mode enemy reinforcements (level 6.5 = 1400 EXP).
   * @returns {number} Target reachable EXP cap for Light Mode.
   */
  static getLightModeExpCap() {
    return CombatConfig.getExpForFractionalLevel(CombatConfig.LIGHT_MODE_TARGET_LEVEL);
  }
}
