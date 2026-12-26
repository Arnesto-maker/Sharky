/**
 * Manages Boss orb v(t) homing (canceled by stealth), Sharky-vs-Boss projectile counter-transform, and jaw charge glow.
 */
class BossOrbMechanics {
  static HOMING_RADIUS_PX = 480;
  static HOMING_TURN_RATE = 4.2;

  /**
   * Steers a flying Boss orb smoothly toward Sharky inside HOMING_RADIUS_PX unless Sharky is hidden in flora.
   * @param {BossProjectile} proj - Active BossProjectile instance.
   * @param {Character|null} sharky - Playable Sharky instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} True while actively homing toward Sharky.
   */
  static stepHoming(proj, sharky, dtSec) {
    if (!proj || !proj.active || proj.stage !== "flying" || proj.isPreyHuntOrb || !sharky || sharky.isDead) { return false; }
    if (sharky.stealth && sharky.stealth.isTargetGone()) { return false; }
    const px = proj.x + proj.width * 0.5; const py = proj.y + proj.height * 0.5;
    const sc = sharky.getCollisionCenter();
    const dist = Math.hypot(sc.cx - px, sc.cy - py);
    if (dist > BossOrbMechanics.HOMING_RADIUS_PX || dist < 1) { return false; }
    return BossOrbMechanics.blendVelocity(proj, (sc.cx - px) / dist, (sc.cy - py) / dist, dtSec);
  }

  /**
   * Smoothly rotates the projectile velocity vector toward a unit target direction preserving flight speed.
   * @param {BossProjectile} proj - Active BossProjectile instance.
   * @param {number} tx - Target unit vector X.
   * @param {number} ty - Target unit vector Y.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} Always true after velocity steering.
   */
  static blendVelocity(proj, tx, ty, dtSec) {
    const spd = Math.max(1, proj.speed || Math.hypot(proj.vx, proj.vy));
    const curAngle = Math.atan2(proj.vy, proj.vx);
    const tgtAngle = Math.atan2(ty, tx);
    const diff = Math.atan2(Math.sin(tgtAngle - curAngle), Math.cos(tgtAngle - curAngle));
    const step = Math.max(-BossOrbMechanics.HOMING_TURN_RATE * dtSec, Math.min(BossOrbMechanics.HOMING_TURN_RATE * dtSec, diff));
    const next = curAngle + step;
    proj.vx = Math.cos(next) * spd;
    proj.vy = Math.sin(next) * spd;
    return true;
  }

  /**
   * Detects Sharky-projectile vs Boss-orb impacts (never Boss-vs-Boss), stopping the orb timer to spawn loot.
   * @param {Array<BossProjectile>} bossOrbs - Active Boss projectiles.
   * @param {Array<Projectile>} playerProjs - Active Sharky projectiles.
   * @returns {number} Count of Boss orbs transformed on this tick.
   */
  static checkSharkyVsBossOrbs(bossOrbs, playerProjs) {
    if (!bossOrbs || !playerProjs || bossOrbs.length === 0 || playerProjs.length === 0) { return 0; }
    let hits = 0;
    for (let i = bossOrbs.length - 1; i >= 0; i--) {
      const bo = bossOrbs[i];
      if (bo && bo.active && BossOrbMechanics.matchPlayerProjectile(bo, playerProjs)) {
        bo.lingerSec = 0; bo.active = false; bo.readyForDrop = true;
        hits += 1;
      }
    }
    return hits;
  }

  /**
   * Consumes the first active Sharky projectile colliding with a given Boss orb.
   * @param {BossProjectile} bo - Active BossProjectile instance.
   * @param {Array<Projectile>} playerProjs - Active Sharky projectile list.
   * @returns {boolean} True when a player projectile hit and was consumed.
   */
  static matchPlayerProjectile(bo, playerProjs) {
    const bx = bo.x + bo.width * 0.5; const by = bo.y + bo.height * 0.5;
    let br = bo.width * 0.44;
    if (bo.stage === "lingering") { br = bo.zoneRadiusPx; }
    for (let j = playerProjs.length - 1; j >= 0; j--) {
      const pp = playerProjs[j];
      if (pp && pp.active && BossOrbMechanics.isCircleHitBox(bx, by, br, pp.getProjectileHitbox())) {
        pp.active = false; return true;
      }
    }
    return false;
  }

  /**
   * Tests circle-to-AABB overlap for projectile counter-collisions.
   * @param {number} cx - Circle center X.
   * @param {number} cy - Circle center Y.
   * @param {number} r - Circle radius in pixels.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Target AABB bounds.
   * @returns {boolean} True on overlap.
   */
  static isCircleHitBox(cx, cy, r, box) {
    const nx = Math.max(box.left, Math.min(cx, box.right));
    const ny = Math.max(box.top, Math.min(cy, box.bottom));
    return Math.hypot(cx - nx, cy - ny) <= r;
  }

  /**
   * Draws a jaw-mounted charging animation (Lade Animation) at Boss front anchor F prior to a volley.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Charging FinalBoss instance.
   * @param {number} progress - Normalized charge progress in [0, 1].
   * @param {number} clockSec - Monotonic animation clock in seconds.
   * @param {boolean} isEnraged - True during Rage Phase 3 (< 40% HP).
   * @returns {void}
   */
  static drawChargeGlow(ctx, boss, progress, clockSec, isEnraged) {
    const p = Math.max(0.05, Math.min(1, progress));
    const m = boss.getMouthPosition();
    let coreCol = "#8cf7ff";
    if (isEnraged) { coreCol = "#ff477e"; }
    ctx.save();
    BossOrbMechanics.drawChargeCore(ctx, m.x, m.y, p, coreCol);
    BossOrbMechanics.drawChargeWisps(ctx, m.x, m.y, p, clockSec, coreCol);
    ctx.restore();
  }

  /**
   * Renders the growing glowing energy orb inside the charging Boss jaws.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} mx - Mouth anchor world X.
   * @param {number} my - Mouth anchor world Y.
   * @param {number} p - Normalized charge progress in [0, 1].
   * @param {string} coreCol - CSS color token matching active Boss phase.
   * @returns {void}
   */
  static drawChargeCore(ctx, mx, my, p, coreCol) {
    ctx.fillStyle = coreCol; ctx.globalAlpha = 0.25 + 0.45 * p;
    ctx.beginPath(); ctx.arc(mx, my, 14 + 34 * p, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.globalAlpha = 0.65 + 0.35 * p;
    ctx.beginPath(); ctx.arc(mx, my, 6 + 16 * p, 0, Math.PI * 2); ctx.fill();
  }

  /**
   * Draws six converging energy streaks pulling inward toward the Boss mouth during charging.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} mx - Mouth anchor world X.
   * @param {number} my - Mouth anchor world Y.
   * @param {number} p - Normalized charge progress in [0, 1].
   * @param {number} clockSec - Monotonic animation clock in seconds.
   * @param {string} coreCol - CSS color token matching active Boss phase.
   * @returns {void}
   */
  static drawChargeWisps(ctx, mx, my, p, clockSec, coreCol) {
    ctx.strokeStyle = coreCol; ctx.lineWidth = 3 + 2.5 * p; ctx.globalAlpha = 0.85;
    for (let i = 0; i < 6; i++) {
      const a = clockSec * 9 + i * 1.0472;
      const rOuter = (1 - p * 0.55) * 68 + 18;
      const rInner = 14 + 10 * p;
      ctx.beginPath();
      ctx.moveTo(mx + Math.cos(a) * rOuter, my + Math.sin(a) * rOuter);
      ctx.lineTo(mx + Math.cos(a) * rInner, my + Math.sin(a) * rInner);
      ctx.stroke();
    }
  }
}
