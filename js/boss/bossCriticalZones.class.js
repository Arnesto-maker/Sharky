/**
 * Resolves anatomical Head (2x Crit + DoT) and Tail (1.5x melee) zones plus slow Sharky-style Boss mouth chewing.
 */
class BossCriticalZones {
  static EAT_DURATION_SEC = 0.90;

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
   * Computes deterministic two-pulse Sharky-style chewing pose for prey inside Boss jaws.
   * @param {number} p - Normalized eat progress in [0, 1].
   * @returns {{dx: number, scale: number, squashY: number, rot: number, alpha: number}} Prey transform state.
   */
  static computeChewPose(p) {
    if (p < 0.18) { return { dx: -26, scale: 1.0, squashY: 1.0, rot: 0.08, alpha: 0.98 }; }
    if (p < 0.82) {
      const t = (p - 0.18) / 0.64;
      const chew = Math.sin(t * Math.PI * 4);
      return { dx: -16 + t * 34, scale: 0.94 - t * 0.24, squashY: 0.82 + chew * 0.18, rot: chew * 0.22, alpha: 1.0 };
    }
    const g = (p - 0.82) / 0.18;
    return { dx: 20, scale: 0.70 * (1 - g * 0.6), squashY: 0.72 * (1 - g * 0.6), rot: 0.12, alpha: Math.max(0, 1 - g) };
  }

  /**
   * Draws devoured prey slowly chewing behind a clipped jaw lip matching Sharky's EatMouthRenderer feel.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {BossPredatorCombat} combat - Owning combat controller carrying preyImg and eatTimerSec.
   * @returns {void}
   */
  static drawSlowMouthPrey(ctx, boss, combat) {
    if (!combat || combat.eatTimerSec <= 0 || !combat.preyImg || !combat.preyImg.complete || combat.preyImg.naturalWidth <= 0) { return; }
    const dur = Math.max(0.01, combat.eatDurationSec || BossCriticalZones.EAT_DURATION_SEC);
    const p = Math.max(0, Math.min(1, 1 - combat.eatTimerSec / dur));
    const m = boss.getMouthPosition(); const pose = BossCriticalZones.computeChewPose(p);
    let baseSize = 116; if (boss.width >= 760) { baseSize = 104; }
    ctx.save();
    BossCriticalZones.clipJawCavity(ctx, m, baseSize);
    ctx.globalAlpha = pose.alpha;
    ctx.translate(m.x - m.dirX * pose.dx, m.y);
    ctx.rotate(pose.rot * m.dirX);
    ctx.drawImage(combat.preyImg, -baseSize * pose.scale * 0.5, -baseSize * pose.squashY * 0.5, baseSize * pose.scale, baseSize * pose.squashY);
    ctx.restore();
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
