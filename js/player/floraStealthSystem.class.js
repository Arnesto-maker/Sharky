/**
 * Manages C1-smooth sea-floor flora stealth (#1-#9), hysteresis, zero-filter pre-baked shadow rendering, and Boss "gone" perception.
 */
class FloraStealthSystem {
  static shadowCache = {};
  character = null;
  isOverlappingFlora = false;
  isHiddenInFlora = false;
  progress = 0;
  prevProgress = 0;
  renderAlpha = 1;
  stealthBlend = 0;
  activeDrawBlend = 0;
  transitionRate = 3.6;
  enterInsetPx = 6;
  exitOutsetPx = 14;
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
   * Resets all stealth flags, progress snapshots, and timers to visible open-water defaults.
   * @returns {void}
   */
  reset() {
    this.isOverlappingFlora = false;
    this.isHiddenInFlora = false;
    this.progress = 0;
    this.prevProgress = 0;
    this.renderAlpha = 1;
    this.stealthBlend = 0;
    this.activeDrawBlend = 0;
    this.revealTimerSec = 0;
    this.wasAttacking = false;
  }

  /**
   * Captures current linear stealth progress before a fixed simulation step for 144+ Hz interpolation.
   * @returns {void}
   */
  saveRenderSnapshot() {
    this.prevProgress = this.progress;
  }

  /**
   * Updates the active sub-frame interpolation factor alpha in [0, 1] before rendering Sharky.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  setRenderAlpha(alpha) {
    this.renderAlpha = Math.max(0, Math.min(1, alpha));
  }

  /**
   * Evaluates the C1-continuous cubic Hermite smoothstep 3u^2 - 2u^3 with zero endpoint derivatives.
   * @param {number} p - Linear progress scalar in [0, 1].
   * @returns {number} Smoothly eased blend factor in [0, 1].
   */
  evaluateSmoothstep(p) {
    const u = Math.max(0, Math.min(1, p));
    return u * u * (3 - 2 * u);
  }

  /**
   * Returns the sub-frame interpolated C1 stealth blend factor for display rendering.
   * @returns {number} Interpolated smooth blend factor in [0, 1].
   */
  getInterpolatedBlend() {
    const p = this.prevProgress + (this.progress - this.prevProgress) * this.renderAlpha;
    return this.evaluateSmoothstep(p);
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
   * Checks Sharky's center (cx, cy) against Flora #1-#9 boxes using a 20px Schmitt-trigger hysteresis band.
   * @param {number} cx - Sharky collision center X in world pixels.
   * @param {number} cy - Sharky collision center Y in world pixels.
   * @param {Array<Object>} boxes - Stealth-eligible world flora boxes.
   * @returns {boolean} True when center overlap is active within hysteresis bounds.
   */
  isCenterInsideStealthFlora(cx, cy, boxes) {
    let pad = -this.enterInsetPx;
    if (this.isOverlappingFlora) { pad = this.exitOutsetPx; }
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (cx >= b.wx - pad && cx <= b.wx + b.w + pad && cy >= b.y - pad && cy <= b.y + b.h + pad) {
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
   * Central &&-gate verifying living Character and World references before stepping stealth.
   * @param {World} world - Active game world.
   * @returns {boolean} True when flora stealth simulation may run.
   */
  canStepStealth(world) {
    return Boolean(this.character && !this.character.isDead && world);
  }

  /**
   * Clears stealth state immediately when Sharky is dead and notifies BossHud.
   * @param {BossHud|null} bossHud - Active BossHud instance or null.
   * @returns {void}
   */
  applyDeadOrInactiveState(bossHud) {
    this.reset();
    if (bossHud && bossHud.setTargetGone) { bossHud.setTargetGone(false); }
  }

  /**
   * Advances linear progress p in [0, 1] and updates C1-smooth stealthBlend without cutoff jumps.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepStealthBlend(dtSec) {
    const step = Math.max(0, dtSec) * this.transitionRate;
    if (this.isHiddenInFlora) {
      this.progress = Math.min(1, this.progress + step);
    } else {
      this.progress = Math.max(0, this.progress - step);
    }
    this.stealthBlend = this.evaluateSmoothstep(this.progress);
  }

  /**
   * Steps flora center overlap with hysteresis, 0.65s attack reveal, C1 blend, and BossHud perception.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {World} world - Active game world.
   * @param {BossHud|null} [bossHud=null] - Active BossHud instance or null.
   * @returns {void}
   */
  update(dtSec, world, bossHud = null) {
    if (!this.canStepStealth(world)) { this.applyDeadOrInactiveState(bossHud); return; }
    const char = this.character;
    this.revealTimerSec = Math.max(0, this.revealTimerSec - dtSec);
    this.detectFreshAttackAction(char);
    const c = char.getCollisionCenter();
    this.isOverlappingFlora = this.isCenterInsideStealthFlora(c.cx, c.cy, this.ensureStealthBoxes(world));
    this.isHiddenInFlora = this.isOverlappingFlora && this.revealTimerSec <= 0;
    this.stepStealthBlend(dtSec);
    if (bossHud && bossHud.setTargetGone) { bossHud.setTargetGone(this.isHiddenInFlora); }
  }

  /**
   * Applies pure hardware globalAlpha (0 ctx.filter, 0 ctx.shadowBlur) before drawing Sharky's body.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {boolean} True when ctx.save() was called and requires endBodyDraw().
   */
  beginBodyDraw(ctx) {
    const b = this.getInterpolatedBlend();
    this.activeDrawBlend = b;
    if (!ctx || b <= 0.0001) { return false; }
    ctx.save();
    ctx.globalAlpha = 1 - b * 0.64;
    return true;
  }

  /**
   * Returns a cached 1:1 pre-tinted dark-ocean shadow silhouette OffscreenCanvas for the active sprite.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} destW - Target 1:1 pixel width.
   * @param {number} destH - Target 1:1 cropped pixel height.
   * @returns {OffscreenCanvas|null} Cached 1:1 shadow silhouette surface or null.
   */
  getOrBakeShadowSurface(char, destW, destH) {
    if (!DrawableObject.hasOffscreenCanvas() || !char.isImageLoaded() || destW <= 0 || destH <= 0) {
      return null;
    }
    const id = char.img.assetKey || char.img.src || "raw";
    const key = id + "|" + destW + "x" + destH + "|" + char.cropTopRatio + "-" + char.cropBottomRatio;
    if (!FloraStealthSystem.shadowCache[key]) {
      FloraStealthSystem.shadowCache[key] = this.bakeShadowSurface(char.getOrBakeSurface(destW, destH), destW, destH, key);
    }
    return FloraStealthSystem.shadowCache[key];
  }

  /**
   * Bakes a single 1:1 ocean-shadow silhouette surface once via source-atop compositing.
   * @param {OffscreenCanvas|HTMLImageElement} base - Pre-scaled 1:1 character surface.
   * @param {number} destW - Target 1:1 pixel width.
   * @param {number} destH - Target 1:1 pixel height.
   * @param {string} key - Unique cache key for telemetry tracking.
   * @returns {OffscreenCanvas} Ready 1:1 shadow silhouette surface.
   */
  bakeShadowSurface(base, destW, destH, key) {
    const surf = new OffscreenCanvas(destW, destH);
    surf.assetKey = "shadow:" + key;
    const sCtx = surf.getContext("2d");
    sCtx.drawImage(base, 0, 0, destW, destH);
    sCtx.globalCompositeOperation = "source-atop";
    sCtx.fillStyle = "#06263e";
    sCtx.fillRect(0, 0, destW, destH);
    return surf;
  }

  /**
   * Blits the cached 1:1 ocean-shadow silhouette over Sharky using pure hardware globalAlpha.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawShadowOverlay(ctx) {
    const b = this.activeDrawBlend;
    const char = this.character;
    if (!ctx || !char || b <= 0.0001) { return; }
    const destW = Math.round(char.width);
    const ratio = char.cropBottomRatio - char.cropTopRatio;
    let destH = Math.round(char.height * ratio);
    if (char.otherDirection) { destH = Math.round(char.height); }
    const shadow = this.getOrBakeShadowSurface(char, destW, destH);
    if (!shadow) { return; }
    this.blitShadowAligned(ctx, char, shadow, destW, destH, b);
  }

  /**
   * Draws the pre-baked shadow surface aligned and mirrored identically to MovableObject.draw.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @param {OffscreenCanvas} shadow - Cached 1:1 shadow surface.
   * @param {number} destW - Target 1:1 pixel width.
   * @param {number} destH - Target 1:1 pixel height.
   * @param {number} b - Active C1 blend factor in [0, 1].
   * @returns {void}
   */
  blitShadowAligned(ctx, char, shadow, destW, destH, b) {
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = b * 0.5;
    if (char.otherDirection) {
      ctx.save(); ctx.translate(destW, 0); ctx.scale(-1, 1);
      ctx.drawImage(shadow, -char.x, char.y, destW, destH);
      ctx.restore();
    } else {
      ctx.drawImage(shadow, char.x, char.y + Math.round(char.height * char.cropTopRatio), destW, destH);
    }
    ctx.globalAlpha = prevAlpha;
  }

  /**
   * Restores canvas state cleanly after drawing Sharky in stealth shadow mode.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {boolean} didSave - Return flag from beginBodyDraw().
   * @returns {void}
   */
  endBodyDraw(ctx, didSave) {
    this.activeDrawBlend = 0;
    if (didSave && ctx) { ctx.restore(); }
  }
}
