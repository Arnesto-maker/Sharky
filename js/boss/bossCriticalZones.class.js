/**
 * Resolves anatomical Head (2x Crit + DoT) and Tail (1.5x melee) zones plus slow Sharky-style Boss mouth chewing.
 */
class BossCriticalZones {
  static EAT_DURATION_SEC = 1.40;

  /**
   * Maps a world impact coordinate into anatomical Boss hit zone ("head", "tail", or "body").
   * @param {FinalBoss|null} boss - Target FinalBoss instance.
   * @param {number} hitX - World impact X coordinate.
   * @param {number} hitY - World impact Y coordinate.
   * @returns {string} Zone key: "head", "tail", or "body".
   */
  static resolveHitZone(boss, hitX, hitY) {
    if (!boss || hitY < -999999) { return "body"; }
    const bb = boss.getCollisionBox();
    const spanX = Math.max(1, bb.right - bb.left);
    let u = (hitX - bb.left) / spanX;
    if (boss.otherDirection) { u = 1 - u; }
    let headCap = 0.31; let tailStart = 0.76;
    if (boss.width >= 760) { headCap = 0.28; tailStart = 0.74; }
    if (u <= headCap) { return "head"; }
    if (u >= tailStart) { return "tail"; }
    return "body";
  }

  /**
   * Computes exact zone damage multiplier (Head: 2x, Tail Bite/Fin Slap: 1.5x, otherwise 1x).
   * @param {string} zone - Hit zone ("head", "tail", or "body").
   * @param {boolean} isMeleeOrBite - True for Bite or Fin Slap strikes.
   * @returns {number} Damage multiplier (1.0, 1.5, or 2.0).
   */
  static computeZoneMultiplier(zone, isMeleeOrBite) {
    if (zone === "head") { return 2.0; }
    if (zone === "tail" && isMeleeOrBite) { return 1.5; }
    return 1.0;
  }

  /**
   * Applies Head critical Wounded bleed DoT (damage over time without poisoning) after Bite/Fin Slap.
   * @param {FinalBoss|null} boss - Vulnerable unarmored FinalBoss instance.
   * @param {number} baseDmg - Base strike damage before critical scaling.
   * @returns {void}
   */
  static applyHeadWoundDot(boss, baseDmg) {
    if (!boss || boss.hp <= 0 || boss.armor > 0) { return; }
    boss.woundDotSec = Math.max(boss.woundDotSec || 0, 3.0);
    boss.woundDotDps = Math.max(8, Math.round(Math.max(1, baseDmg) * 0.25));
    boss.woundDotTickSec = boss.woundDotTickSec || 0;
  }

  /**
   * Steps active Head-wound bleeding DoT on the Boss and emits subtle blood wisps every 0.45s.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {GameEngine|null} engine - Active GameEngine reference.
   * @returns {void}
   */
  static stepWoundDot(boss, dtSec, engine) {
    if (!boss || !boss.active || boss.hp <= 0 || !boss.woundDotSec || boss.woundDotSec <= 0) { return; }
    const step = Math.min(dtSec, boss.woundDotSec);
    boss.woundDotSec = Math.max(0, boss.woundDotSec - step);
    boss.hp = Math.max(0, boss.hp - boss.woundDotDps * step);
    boss.woundDotTickSec = (boss.woundDotTickSec || 0) + step;
    if (boss.woundDotTickSec >= 0.45) {
      boss.woundDotTickSec = 0;
      if (boss.predatorCombat) { boss.predatorCombat.emitBossWoundBlood(boss, engine, 2, 0.72); }
    }
    boss.syncBossHudVitals(engine, false);
  }

  /**
   * Computes deterministic 4-phase devour pose delegating to BossDevourMotion.
   * @param {number} p - Normalized eat progress in [0, 1].
   * @returns {{dx: number, scaleX: number, scaleY: number, rot: number, alpha: number}} Prey transform state.
   */
  static computeChewPose(p) {
    if (typeof BossDevourMotion === "function") { return BossDevourMotion.computeRefPose(p); }
    return { dx: 0, scaleX: 1, scaleY: 1, rot: 0, alpha: 1 };
  }

  /**
   * Draws devoured prey via BossDevourMotion behind the clipped Boss jaw lip.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {BossPredatorCombat} combat - Owning combat controller carrying preyImg and eatTimerSec.
   * @returns {void}
   */
  static drawSlowMouthPrey(ctx, boss, combat) {
    if (combat && combat.devourMotion) { combat.devourMotion.draw(ctx, boss, combat); }
  }

  /**
   * Clips prey rendering neatly inside the Boss throat-to-jaw window so it never floats over the snout.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, dirX: number}} m - Calibrated Boss mouth anchor.
   * @param {number} size - Base prey sprite width in pixels.
   * @returns {void}
   */
  static clipJawCavity(ctx, m, size) {
    let leftX = m.x - size * 0.65;
    if (m.dirX > 0) { leftX = m.x - size * 0.85; }
    ctx.beginPath();
    ctx.rect(leftX, m.y - size * 0.72, size * 1.5, size * 1.44);
    ctx.clip();
  }
}
