/**
 * Manages Sharky's sea-floor flora stealth (#1-#9 center overlap), attack reveal, shadow render, and Boss "gone" perception.
 */
class FloraStealthSystem {
  character = null;
  isOverlappingFlora = false;
  isHiddenInFlora = false;
  stealthBlend = 0;
  revealTimerSec = 0;
  revealDurationSec = 0.65;
  wasAttacking = false;
  cachedStealthBoxes = null;

  /**
   * Binds this stealth controller to the playable Character instance.
   * @param {Character} character - Playable Sharky instance.
   */
  constructor(character) {
    this.character = character;
  }

  /**
   * Resets all stealth flags, timers, and cached blend progress to visible open-water defaults.
   * @returns {void}
   */
  reset() {
    this.isOverlappingFlora = false;
    this.isHiddenInFlora = false;
    this.stealthBlend = 0;
    this.revealTimerSec = 0;
    this.wasAttacking = false;
  }

  /**
   * Temporarily reveals Sharky for 0.65s after an attack or dash from stealth cover.
   * @returns {void}
   */
  triggerAttackReveal() {
    this.revealTimerSec = this.revealDurationSec;
    this.isHiddenInFlora = false;
  }

  /**
   * Returns true while the Boss perceives Sharky as "gone" inside Flora assets #1-#9.
   * @returns {boolean} True when hidden from the Boss.
   */
  isTargetGone() {
    return Boolean(this.isHiddenInFlora);
  }

  /**
   * Extracts and caches all world-space Flora #1-#9 stealth boxes (canHide === true) once per level.
   * @param {World} world - Active game world containing FloorFloraLayer and barriers.
   * @returns {Array<Object>} Active stealth-eligible world flora boxes.
   */
  ensureStealthBoxes(world) {
    if (this.cachedStealthBoxes !== null) { return this.cachedStealthBoxes; }
    if (!world || !world.backgroundPackage || !world.backgroundPackage.floorFlora) { return []; }
    const all = world.backgroundPackage.floorFlora.getWorldFloraBoxes(world.barriers || []);
    const out = [];
    for (let i = 0; i < all.length; i++) {
      if (all[i].canHide) { out.push(all[i]); }
    }
    this.cachedStealthBoxes = out;
    return out;
  }

  /**
   * Checks whether Sharky's center point (cx, cy) lies inside any valid Flora #1-#9 box.
   * @param {number} cx - Sharky collision center X in world pixels.
   * @param {number} cy - Sharky collision center Y in world pixels.
   * @param {Array<Object>} boxes - Stealth-eligible world flora boxes.
   * @returns {boolean} True when center overlap is active.
   */
  isCenterInsideStealthFlora(cx, cy, boxes) {
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (cx >= b.wx && cx <= b.wx + b.w && cy >= b.y && cy <= b.y + b.h) {
        return true;
      }
    }
    return false;
  }

  /**
   * Detects fresh Fin Slap, ranged projectile, or Dash triggers to break stealth for 0.65s.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  detectFreshAttackAction(char) {
    let st = null;
    if (char.animations) { st = char.animations.attackState; }
    const animAttack = Boolean(st && st !== "eat");
    if (char.dashTriggered || (animAttack && !this.wasAttacking)) {
      this.triggerAttackReveal();
    }
    this.wasAttacking = animAttack;
  }

  /**
   * Clears stealth state immediately when Sharky is dead and notifies BossHud.
   * @param {BossHud|null} bossHud - Active BossHud instance or null.
   * @returns {void}
   */
  applyDeadOrInactiveState(bossHud) {
    this.isOverlappingFlora = false;
    this.isHiddenInFlora = false;
    this.revealTimerSec = 0;
    this.stealthBlend = 0;
    if (bossHud && typeof bossHud.setTargetGone === "function") {
      bossHud.setTargetGone(false);
    }
  }

  /**
   * Advances smooth FPS-independent stealth visual blend in [0, 1].
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepStealthBlend(dtSec) {
    let target = 0;
    if (this.isHiddenInFlora) { target = 1; }
    const k = 1 - Math.exp(-12 * Math.max(0, dtSec));
    this.stealthBlend += (target - this.stealthBlend) * k;
    if (Math.abs(target - this.stealthBlend) < 0.01) { this.stealthBlend = target; }
  }

  /**
   * Steps flora center overlap, 0.65s attack reveal timer, visual shadow blend, and BossHud perception.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {World} world - Active game world.
   * @param {BossHud|null} [bossHud=null] - Active BossHud instance or null.
   * @returns {void}
   */
  update(dtSec, world, bossHud = null) {
    const char = this.character;
    if (!char || char.isDead) { this.applyDeadOrInactiveState(bossHud); return; }
    this.revealTimerSec = Math.max(0, this.revealTimerSec - dtSec);
    this.detectFreshAttackAction(char);
    const c = char.getCollisionCenter();
    this.isOverlappingFlora = this.isCenterInsideStealthFlora(c.cx, c.cy, this.ensureStealthBoxes(world));
    this.isHiddenInFlora = this.isOverlappingFlora && this.revealTimerSec <= 0;
    this.stepStealthBlend(dtSec);
    if (bossHud && typeof bossHud.setTargetGone === "function") {
      bossHud.setTargetGone(this.isHiddenInFlora);
    }
  }

  /**
   * Applies transparent body tone and dark-ocean shadow stealth effect before drawing Sharky.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {boolean} True when ctx.save() was called and requires endBodyDraw().
   */
  beginBodyDraw(ctx) {
    if (!ctx || this.stealthBlend <= 0.01) { return false; }
    const b = this.stealthBlend;
    ctx.save();
    ctx.globalAlpha = 1 - b * 0.64;
    ctx.filter = "brightness(" + (1 - b * 0.45).toFixed(2) + ") saturate(" + (1 - b * 0.6).toFixed(2) + ") contrast(" + (1 + b * 0.15).toFixed(2) + ")";
    ctx.shadowColor = "rgba(6, 48, 76, " + (0.78 * b).toFixed(2) + ")";
    ctx.shadowBlur = Math.round(16 * b);
    return true;
  }

  /**
   * Restores canvas state cleanly after drawing Sharky in stealth shadow mode.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {boolean} didSave - Return flag from beginBodyDraw().
   * @returns {void}
   */
  endBodyDraw(ctx, didSave) {
    if (didSave && ctx) { ctx.restore(); }
  }
}
