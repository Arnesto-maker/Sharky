/**
 * Resolves anatomical Head (2x Crit + DoT) and Tail (1.5x melee) zones, optional hit callouts, and Boss chewing.
 */
class BossCriticalZones {
  static EAT_DURATION_SEC = 1.40;
  static activeCallouts = [];

  /**
   * Returns whether visual Boss critical hit-zone feedback and wound badges are enabled (default OFF).
   * @returns {boolean} True when hit-zone feedback setting is active.
   */
  static isFeedbackEnabled() {
    return typeof isHitZoneFeedbackEnabled === "function" && Boolean(isHitZoneFeedbackEnabled());
  }

  /**
   * Clears all floating Boss critical hit-zone callouts immediately.
   * @returns {void}
   */
  static clearHitFeedback() {
    BossCriticalZones.activeCallouts = [];
  }

  /**
   * Returns offset-adjusted anatomical Boss bounds covering snout, body, and tail fin.
   * @param {FinalBoss|null} boss - Target FinalBoss instance.
   * @returns {{left: number, right: number, top: number, bottom: number}} World bounds box.
   */
  static getAnatomicalBounds(boss) {
    if (boss && boss.offset && boss.getHitboxBounds) { return boss.getHitboxBounds(); }
    if (boss && boss.getCollisionBox) { return boss.getCollisionBox(); }
    return { left: 0, right: 0, top: 0, bottom: 0 };
  }

  /**
   * Tests 2D AABB overlap against both the anatomical Boss bounds and core collision box.
   * @param {FinalBoss|null} boss - Target FinalBoss instance.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Attack or projectile AABB.
   * @returns {boolean} True when the box touches any part of the Boss body.
   */
  static overlapsBossBody(boss, box) {
    if (!boss || !box) { return false; }
    const hb = BossCriticalZones.getAnatomicalBounds(boss);
    const cb = boss.getCollisionBox();
    const hitAnat = box.left < hb.right && box.right > hb.left && box.top < hb.bottom && box.bottom > hb.top;
    const hitCore = box.left < cb.right && box.right > cb.left && box.top < cb.bottom && box.bottom > cb.top;
    return hitAnat || hitCore;
  }

  /**
   * Resolves the clamped 2D overlap midpoint between an attack AABB and the Boss anatomical bounds.
   * @param {{left: number, right: number, top: number, bottom: number}} attackBox - Melee or slap AABB.
   * @param {FinalBoss|null} boss - Target FinalBoss instance.
   * @returns {{x: number, y: number}} World-space impact coordinate inside the Boss silhouette.
   */
  static resolveBoxOverlapPoint(attackBox, boss) {
    const hb = BossCriticalZones.getAnatomicalBounds(boss);
    const lx = Math.max(attackBox.left, hb.left);
    const rx = Math.min(attackBox.right, hb.right);
    const ty = Math.max(attackBox.top, hb.top);
    const by = Math.min(attackBox.bottom, hb.bottom);
    if (lx <= rx && ty <= by) { return { x: (lx + rx) * 0.5, y: (ty + by) * 0.5 }; }
    const cx = Math.max(hb.left, Math.min(hb.right, (attackBox.left + attackBox.right) * 0.5));
    const cy = Math.max(hb.top, Math.min(hb.bottom, (attackBox.top + attackBox.bottom) * 0.5));
    return { x: cx, y: cy };
  }

  /**
   * Maps a world impact coordinate into anatomical Boss hit zone matching Dossier Slide 2 (0.28 / 0.72).
   * @param {FinalBoss|null} boss - Target FinalBoss instance.
   * @param {number} hitX - World impact X coordinate.
   * @param {number} hitY - World impact Y coordinate.
   * @returns {string} Zone key: "head", "tail", or "body".
   */
  static resolveHitZone(boss, hitX, hitY) {
    if (!boss || hitY < -999999) { return "body"; }
    const hb = BossCriticalZones.getAnatomicalBounds(boss);
    if (hitY < hb.top - 56 || hitY > hb.bottom + 56) { return "body"; }
    let u = (hitX - boss.x) / Math.max(1, boss.width);
    if (boss.otherDirection) { u = 1 - u; }
    if (u <= 0.28) { return "head"; }
    if (u >= 0.72) { return "tail"; }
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
   * Queues a brief floating hit-zone feedback callout pill in world coordinates.
   * @param {string} title - Primary callout label.
   * @param {string} sub - Optional secondary status label.
   * @param {string} color - Accent hex color string.
   * @param {number} x - World anchor X coordinate.
   * @param {number} y - World anchor Y coordinate.
   * @returns {void}
   */
  static spawnHitCallout(title, sub, color, x, y) {
    if (BossCriticalZones.activeCallouts.length >= 4) { BossCriticalZones.activeCallouts.shift(); }
    BossCriticalZones.activeCallouts.push({ title: title, sub: sub, color: color, x: x, y: y, lifeSec: 0.95, maxLifeSec: 0.95 });
  }

  /**
   * Applies Head wound bleed DoT if melee, queues optional feedback callout, and returns scaled damage.
   * @param {FinalBoss|null} boss - Target FinalBoss instance.
   * @param {string} zone - Resolved hit zone ("head", "tail", or "body").
   * @param {boolean} isMeleeOrBite - True for Bite or Fin Slap strikes.
   * @param {number} hitX - World impact X coordinate.
   * @param {number} hitY - World impact Y coordinate.
   * @param {number} baseDmg - Base strike damage before zone multiplier.
   * @returns {number} Final rounded damage after critical zone scaling.
   */
  static recordZoneHit(boss, zone, isMeleeOrBite, hitX, hitY, baseDmg) {
    const mult = BossCriticalZones.computeZoneMultiplier(zone, isMeleeOrBite);
    if (zone === "head" && isMeleeOrBite) { BossCriticalZones.applyHeadWoundDot(boss, baseDmg); }
    if (BossCriticalZones.isFeedbackEnabled() && boss && boss.armor <= 0) {
      BossCriticalZones.emitZoneCallout(zone, isMeleeOrBite, hitX, hitY - 18);
    }
    return Math.round(baseDmg * mult);
  }

  /**
   * Emits the matching critical hit-zone callout text for Head or Tail impacts.
   * @param {string} zone - Resolved hit zone ("head", "tail", or "body").
   * @param {boolean} isMeleeOrBite - True for Bite or Fin Slap strikes.
   * @param {number} x - World X coordinate.
   * @param {number} y - World Y coordinate.
   * @returns {void}
   */
  static emitZoneCallout(zone, isMeleeOrBite, x, y) {
    if (zone === "head" && isMeleeOrBite) { BossCriticalZones.spawnHitCallout("HEAD · CRIT x2!", "WOUNDED DoT", "#ff5e78", x, y); return; }
    if (zone === "head") { BossCriticalZones.spawnHitCallout("HEAD · CRIT x2!", "", "#ff5e78", x, y); return; }
    if (zone === "tail" && isMeleeOrBite) { BossCriticalZones.spawnHitCallout("TAIL · x1.5!", "", "#35f293", x, y); }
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
   * Decays and removes expired floating hit-zone feedback callouts.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  static stepFeedback(dtSec) {
    for (let i = BossCriticalZones.activeCallouts.length - 1; i >= 0; i--) {
      const c = BossCriticalZones.activeCallouts[i];
      c.lifeSec = Math.max(0, c.lifeSec - dtSec);
      if (c.lifeSec <= 0) { BossCriticalZones.activeCallouts.splice(i, 1); }
    }
  }

  /**
   * Steps floating callouts and active Head-wound bleeding DoT on the Boss.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {GameEngine|null} engine - Active GameEngine reference.
   * @returns {void}
   */
  static stepWoundDot(boss, dtSec, engine) {
    BossCriticalZones.stepFeedback(dtSec);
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
   * Draws active floating hit-zone feedback callout pills when the Settings toggle is ON.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context in world space.
   * @param {FinalBoss|null} boss - Active FinalBoss reference.
   * @returns {void}
   */
  static drawHitFeedback(ctx, boss) {
    if (!ctx || !boss || !BossCriticalZones.isFeedbackEnabled() || BossCriticalZones.activeCallouts.length === 0) { return; }
    for (let i = 0; i < BossCriticalZones.activeCallouts.length; i++) {
      BossCriticalZones.drawCalloutPill(ctx, BossCriticalZones.activeCallouts[i]);
    }
  }

  /**
   * Draws one rising dark-glass critical hit-zone feedback pill.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} c - Callout record containing title, sub, color, x, y, and lifeSec.
   * @returns {void}
   */
  static drawCalloutPill(ctx, c) {
    const ratio = c.lifeSec / Math.max(0.01, c.maxLifeSec);
    const py = c.y - (1 - ratio) * 58;
    let bh = 38; if (c.sub) { bh = 62; }
    ctx.save(); ctx.globalAlpha = Math.min(1, ratio * 1.6);
    ctx.fillStyle = "rgba(4, 15, 30, 0.88)"; ctx.strokeStyle = c.color; ctx.lineWidth = 2.5;
    ctx.fillRect(c.x - 108, py - bh * 0.5, 216, bh); ctx.strokeRect(c.x - 108, py - bh * 0.5, 216, bh);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = c.color;
    ctx.font = "900 20px system-ui, sans-serif"; ctx.fillText(c.title, c.x, py - (bh - 38) * 0.4);
    if (c.sub) { ctx.font = "700 16px system-ui, sans-serif"; ctx.fillStyle = "#ffe5ea"; ctx.fillText(c.sub, c.x, py + 14); }
    ctx.restore();
  }

  /**
   * Computes deterministic 4-phase devour pose delegating to BossDevourMotion.
   * @param {number} p - Normalized eat progress in [0, 1].
   * @returns {{dx: number, scaleX: number, scaleY: number, rot: number, alpha: number}} Prey transform state.
   */
  static computeChewPose(p) {
    return BossDevourMotion.computeRefPose(p);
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
