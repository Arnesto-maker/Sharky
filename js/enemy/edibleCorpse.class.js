/**
 * Edible defeated enemy corpse (death animation, knockback, and 3.5s passive eat window) extending DrawableObject.
 */
class EdibleCorpse extends DrawableObject {
  remainingSec = 3.5;
  maxDurationSec = 3.5;
  eatDelaySec = 0.65;
  eatHealHp = 20;
  eatExp = 25;
  eatStamina = 20;
  collected = false;
  floorStopY = 900;
  sinkSpeed = 62;
  bobPhase = 0;
  prevX = 0;
  prevY = 0;
  prevBobPhase = 0;
  vx = 0;
  vy = 0;
  collisionRadius = 46;
  mass = 1.0;
  restitution = 0.55;
  affinityType = "NORMAL";
  isBossCorpse = false;
  deathFrames = [];
  deathAnimSec = 0;
  worldWidth = 8192;
  preyImage = null;
  preyKind = "puffer";

  /**
   * Creates a defeated enemy corpse with death animation, fin-slap knockback, and a passive eat window.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Enemy} enemy - Defeated enemy with position, type, and yield values.
   * @param {number} [knockDirX=0] - Horizontal fin-slap knockback direction (+1, -1, or 0).
   */
  constructor(canvas, enemy, knockDirX = 0) {
    super(canvas);
    this.initGeometryAndYield(enemy);
    this.saveRenderSnapshot();
    this.initKnockbackAndTimers(knockDirX);
    this.initDeathSprites(enemy);
  }

  /**
   * Copies position, size, collision physics parameters, and eat yields from the defeated enemy.
   * @param {Enemy} enemy - Defeated enemy.
   * @returns {void}
   */
  initGeometryAndYield(enemy) {
    this.width = enemy.width * 0.92; this.height = enemy.height * 0.92;
    this.x = enemy.x + (enemy.width - this.width) * 0.5;
    this.y = enemy.y + (enemy.height - this.height) * 0.5;
    this.worldWidth = enemy.worldWidth || 8192;
    this.collisionRadius = Math.max(24, (enemy.collisionRadius || Math.min(this.width, this.height) * 0.34) * 0.92);
    this.mass = enemy.mass || 1.0;
    this.eatHealHp = enemy.eatHealHp || 15; this.eatExp = enemy.eatExp || 15;
    this.eatStamina = enemy.eatStamina || CombatConfig.STAMINA_EAT_GAIN;
    this.applyBossCorpseOverrides(enemy);
    this.capturePreyVisual(enemy);
  }

  /**
   * Configures floor landing depth and extended duration when the corpse belongs to the Final Boss.
   * @param {Enemy} enemy - Defeated enemy instance.
   * @returns {void}
   */
  applyBossCorpseOverrides(enemy) {
    this.isBossCorpse = Boolean(enemy.isBoss);
    if (this.isBossCorpse) {
      this.floorStopY = (enemy.sandLineY || 1095) - 35;
    }
  }

  /**
   * Captures the defeated enemy's recognizable swim sprite and species key for in-mouth eating.
   * @param {Enemy} enemy - Defeated enemy instance.
   * @returns {void}
   */
  capturePreyVisual(enemy) {
    if (typeof JellyFish === "function" && enemy instanceof JellyFish) { this.preyKind = "jelly"; }
    let list = enemy.IMAGES_SWIM;
    if (typeof enemy.getFramesForMode === "function") { list = enemy.getFramesForMode("floating"); }
    if (list && list.length > 0 && enemy.imageCache && enemy.imageCache[list[0]]) {
      this.preyImage = enemy.imageCache[list[0]]; return;
    }
    this.preyImage = enemy.img;
  }

  /**
   * Sets fin-slap knockback and eat delay so impact and death playback remain clearly visible.
   * @param {number} knockDirX - Horizontal strike direction (+1, -1, or 0).
   * @returns {void}
   */
  initKnockbackAndTimers(knockDirX) {
    let dur = CombatConfig.CORPSE_DURATION_SEC;
    if (this.isBossCorpse) { dur = 10.0; }
    this.remainingSec = dur;
    this.maxDurationSec = dur;
    if (knockDirX !== 0) {
      this.vx = knockDirX * 520;
      this.vy = -125;
      this.eatDelaySec = 0.65;
    } else {
      this.eatDelaySec = 0.35;
    }
  }

  /**
   * Loads the defeated enemy's original death sprites, falling back to enemy.img if unavailable.
   * @param {Enemy} enemy - Defeated enemy.
   * @returns {void}
   */
  initDeathSprites(enemy) {
    const paths = enemy.getDeathSpritePaths();
    if (paths && paths.length > 0) {
      this.deathFrames = paths;
      this.loadImages(paths);
      this.img = this.imageCache[paths[0]];
      return;
    }
    this.img = enemy.img;
  }

  /**
   * Returns true once the death and knockback delay has elapsed and passive eating is active.
   * @returns {boolean} True when the corpse can be passively consumed.
   */
  isEdibleReady() {
    return !this.collected && this.eatDelaySec <= 0 && this.remainingSec > 0;
  }

  /**
   * Advances death animation, damped knockback, eat delay, and gentle sinking motion.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateCorpse(dtSec) {
    if (this.collected) { return; }
    this.stepDeathAnimation(dtSec);
    this.stepKnockbackMotion(dtSec);
    this.bobPhase += dtSec * 4.5;
    if (this.eatDelaySec > 0) {
      this.eatDelaySec = Math.max(0, this.eatDelaySec - dtSec);
      return;
    }
    this.remainingSec = Math.max(0, this.remainingSec - dtSec);
    this.stepSinkMotion(dtSec);
  }

  /**
   * Plays the loaded original death sprites once and holds the final death frame.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepDeathAnimation(dtSec) {
    if (this.deathFrames.length === 0) { return; }
    this.deathAnimSec += dtSec;
    const idx = Math.min(this.deathFrames.length - 1, Math.floor(this.deathAnimSec * 6.5));
    const frame = this.imageCache[this.deathFrames[idx]];
    if (frame) { this.img = frame; }
  }

  /**
   * Integrates damped knockback and bump velocity within safe water and world bounds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepKnockbackMotion(dtSec) {
    if (Math.abs(this.vx) < 1 && Math.abs(this.vy) < 1) { return; }
    this.x += this.vx * dtSec;
    this.y += this.vy * dtSec;
    const damp = Math.pow(0.04, dtSec);
    this.vx *= damp;
    this.vy *= damp;
    this.clampToWaterBounds();
  }

  /**
   * Clamps corpse position cleanly inside horizontal world limits and the edible floor line.
   * @returns {void}
   */
  clampToWaterBounds() {
    this.x = Math.max(60, Math.min(this.worldWidth - this.width - 60, this.x));
    this.y = Math.max(66, Math.min(this.floorStopY - this.height, this.y));
  }

  /**
   * No-op barrier bounce hook preserving pure normal physical bump without extra animation or VFX.
   * @param {number} nx - Outward barrier contact normal X.
   * @param {number} ny - Outward barrier contact normal Y.
   * @returns {void}
   */
  onBarrierBounce(nx, ny) {
    if (nx === 0 && ny === 0) { return; }
  }

  /**
   * Gently sinks the defeated enemy down to the safe edible floor line after knockback.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepSinkMotion(dtSec) {
    const maxSafeY = this.floorStopY - this.height;
    if (this.y < maxSafeY) {
      this.y = Math.min(maxSafeY, this.y + this.sinkSpeed * dtSec);
    }
  }

  /**
   * Checks whether the corpse has already been eaten or its 3.5s lifetime has expired.
   * @returns {boolean} True when the corpse can be removed.
   */
  isExpired() {
    return this.collected || this.remainingSec <= 0;
  }

  /**
   * Computes the collision center point of the corpse in world coordinates.
   * @returns {{cx: number, cy: number}} Center point in design pixels.
   */
  getCollisionCenter() {
    return { cx: this.x + this.width * 0.5, cy: this.y + this.height * 0.5 };
  }

  /**
   * Computes the center point of the corpse in world coordinates.
   * @returns {{cx: number, cy: number}} Center point in design pixels.
   */
  getCenter() {
    return this.getCollisionCenter();
  }

  /**
   * Checks whether Sharky's mouth is within the eat radius of the corpse.
   * @param {number} mouthX - World X coordinate of Sharky's mouth.
   * @param {number} mouthY - World Y coordinate of Sharky's mouth.
   * @param {number} radiusPx - Eat radius in design pixels.
   * @returns {boolean} True when the corpse can be eaten.
   */
  isWithinEatRadius(mouthX, mouthY, radiusPx) {
    const c = this.getCenter();
    let r = radiusPx;
    if (this.isBossCorpse && this.collisionRadius > r) { r = this.collisionRadius; }
    const dx = c.cx - mouthX;
    const dy = c.cy - mouthY;
    return dx * dx + dy * dy <= r * r;
  }

  /**
   * Computes render opacity including a smooth fade-out over the final 0.8 seconds.
   * @returns {number} Alpha value in [0, 1].
   */
  computeFadeAlpha() {
    if (this.remainingSec >= 0.8) { return 0.96; }
    return Math.max(0.15, (this.remainingSec / 0.8) * 0.96);
  }

  /**
   * Captures current corpse coordinates and bob phase before a fixed simulation step.
   * @returns {void}
   */
  saveRenderSnapshot() {
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevBobPhase = this.bobPhase;
  }

  /**
   * Draws the defeated enemy via DrawableObject.draw at interpolated sub-frame coordinates.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawInterpolated(ctx, alpha = 1) {
    if (!this.isImageLoaded() || this.collected) { return; }
    const sx = this.x; const sy = this.y;
    const bob = Math.sin(this.prevBobPhase + (this.bobPhase - this.prevBobPhase) * alpha) * 4;
    ctx.save(); ctx.globalAlpha = this.computeFadeAlpha();
    this.x = this.prevX + (sx - this.prevX) * alpha;
    this.y = this.prevY + (sy - this.prevY) * alpha + bob;
    super.draw(ctx);
    this.x = sx; this.y = sy;
    ctx.restore();
  }

  /**
   * Draws the defeated enemy via DrawableObject.draw without an extra ring overlay.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    if (!this.isImageLoaded() || this.collected) { return; }
    const baseY = this.y; const bobY = Math.sin(this.bobPhase) * 4;
    ctx.save(); ctx.globalAlpha = this.computeFadeAlpha();
    this.y = baseY + bobY;
    super.draw(ctx);
    this.y = baseY; ctx.restore();
  }
}
