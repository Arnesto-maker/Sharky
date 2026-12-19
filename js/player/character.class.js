/**
 * Playable Sharkie character inheriting Euler-drag and drift physics from MovableObject.
 */
class Character extends MovableObject {
  dashCooldownSec = 0;
  dashTimerSec = 0;
  dashWasHeld = false;
  dashTriggered = false;
  touchingFloor = false;
  touchingSurface = false;
  isSwimmingAnim = false;
  animations = null;
  coins = 0;
  poisonBottles = 0;
  affinityType = "NORMAL";
  mass = 2.2;
  collisionRadius = 64;
  restitution = 0.82;
  contactCooldownSec = 0;
  stunTimerSec = 0;
  poisonTimerSec = 0;
  statusVisualSec = 0;
  idleBobPhase = 0;
  swimAccel = 2666.25;
  cameraX = 0;
  prevCameraX = 0;
  worldWidth = 8192;
  surfaceY = 26;
  sandLineY = 1095;
  IMAGES_IDLE = [];
  IMAGES_SWIM = [];
  IDLE_FRAME_DY = [
    0, 9.58, 18.8, 28.05, 18.81, 9.58, -0.02, 9.51, 18.74,
    27.93, 18.74, 9.55, -0.02, 9.55, 18.74, 27.89, 18.73, 9.55,
  ];

  /**
   * Initializes Sharkie creature profile, dimensions, sprites, hitbox offsets, and snapshots.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} worldWidth - Playable world width in design pixels.
   */
  constructor(canvas, worldWidth) {
    super(canvas);
    this.worldWidth = worldWidth;
    this.width = 290;
    this.height = 356;
    this.x = 240;
    this.y = 430;
    this.applyCreatureProfile("sharky");
    this.dragCoefficient = 4.2;
    this.initOffsetsAndSprites();
    this.saveRenderSnapshot();
    this.prevCameraX = this.cameraX;
  }

  /**
   * Configures Sharkie hitbox offsets, animation state machine, and preloads all 121 sprites.
   * @returns {void}
   */
  initOffsetsAndSprites() {
    this.offset.top = 152;
    this.offset.bottom = 78;
    this.offset.left = 58;
    this.offset.right = 58;
    this.animations = new CharacterAnimations(this);
    this.IMAGES_IDLE = this.animations.getStateFrames("idle");
    this.IMAGES_SWIM = this.animations.getStateFrames("swim");
    this.loadImages(this.animations.getAllSpritePaths());
    this.img = this.imageCache[this.IMAGES_IDLE[0]];
  }

  /**
   * Computes vertical compensation neutralizing the baked triangular bob in idle PNG frames.
   * @returns {number} Visual Y offset in canvas pixels.
   */
  getSpriteVisualOffsetY() {
    if (this.currentAnimation !== this.IMAGES_IDLE || this.imageCounter <= 0) {
      return 0;
    }
    const idx = (this.imageCounter - 1) % this.IDLE_FRAME_DY.length;
    return -(this.IDLE_FRAME_DY[idx] * this.height) / 1000;
  }

  /**
   * Computes deterministic horizontal shock jitter or poison wobble offset in pixels.
   * @returns {number} Visual horizontal status offset in pixels.
   */
  getStatusOffsetX() {
    if (this.stunTimerSec > 0) { return Math.sin(this.statusVisualSec * 58) * 5.5; }
    if (this.poisonTimerSec > 0) { return Math.sin(this.statusVisualSec * 14) * 3.5; }
    return 0;
  }

  /**
   * Renders Sharkie via MovableObject.draw with idle stabilization and status jitter.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    const shiftX = this.getStatusOffsetX();
    const shiftY = this.getSpriteVisualOffsetY();
    if (shiftX === 0 && shiftY === 0) {
      super.draw(ctx);
      return;
    }
    const baseX = this.x; const baseY = this.y;
    this.x = baseX + shiftX; this.y = baseY + shiftY;
    super.draw(ctx);
    this.x = baseX; this.y = baseY;
  }

  /**
   * Captures current camera X before a fixed step for sub-frame camera interpolation.
   * @returns {void}
   */
  saveCameraSnapshot() {
    this.prevCameraX = this.cameraX;
  }

  /**
   * Returns linearly interpolated camera X offset for smooth sub-frame rendering.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {number} Interpolated camera X offset.
   */
  getInterpolatedCameraX(alpha = 1) {
    return this.prevCameraX + (this.cameraX - this.prevCameraX) * alpha;
  }

  /**
   * Steps Sharkie control, C1 throttle, idle buoyancy, dash, Euler-drag physics, and animation.
   * @param {Controller} controller - Active normalized input controller.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} [dtSec=1/60] - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateCharacter(controller, flowField, barriers, dtSec = 1 / 60) {
    this.dashTriggered = false;
    const dir = this.resolveControlDirection(controller);
    const throttle = this.resolveThrottle(dir);
    this.updateFacingDirection(dir.dx);
    this.updateDashTimers(controller, dir, dtSec);
    const bobY = this.stepIdleBuoyancy(throttle, dtSec);
    this.stepFlowPhysics(dir.dx * throttle * this.swimAccel, dir.dy * throttle * this.swimAccel + bobY, flowField, barriers, dtSec);
    this.clampWorldBounds();
    this.updateAnimation(dir.active && throttle > 0.05, dtSec * 60);
  }

  /**
   * Advances smooth sinusoidal idle buoyancy acceleration fading cleanly to 0 under swim throttle.
   * @param {number} throttle - Continuous swim throttle in [0, 1].
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {number} Smooth vertical buoyancy acceleration in px/s^2.
   */
  stepIdleBuoyancy(throttle, dtSec) {
    this.idleBobPhase += dtSec * 2.6;
    return (1 - throttle) * Math.sin(this.idleBobPhase) * 135;
  }

  /**
   * Extracts continuous throttle scalar from a direction descriptor.
   * @param {{strength?: number, active: boolean}} dir - Resolved direction descriptor.
   * @returns {number} Continuous throttle in [0, 1].
   */
  resolveThrottle(dir) {
    if (this.isStunned()) { return 0; }
    if (typeof dir.strength === "number") { return dir.strength; }
    if (dir.active) { return 1; }
    return 0;
  }

  /**
   * Computes Sharkie canvas-space origin and resolves normalized input vector.
   * @param {Controller} controller - Active normalized input controller.
   * @returns {{dx: number, dy: number, strength: number, active: boolean}} Unit direction vector.
   */
  resolveControlDirection(controller) {
    const screenX = this.x + this.width * 0.5 + this.cameraX;
    const screenY = this.y + this.height * 0.52;
    return controller.getNormalizedDirection(screenX, screenY);
  }

  /**
   * Updates Sharkie sprite facing direction from horizontal input sign.
   * @param {number} dx - Normalized horizontal control direction.
   * @returns {void}
   */
  updateFacingDirection(dx) {
    if (dx < -0.05) { this.otherDirection = true; }
    else if (dx > 0.05) { this.otherDirection = false; }
  }

  /**
   * Handles edge-triggered dash activation and decays dash timers.
   * @param {Controller} controller - Active input controller.
   * @param {{dx: number, dy: number, active: boolean}} dir - Unit direction vector.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateDashTimers(controller, dir, dtSec) {
    this.dashCooldownSec = Math.max(0, this.dashCooldownSec - dtSec);
    this.dashTimerSec = Math.max(0, this.dashTimerSec - dtSec);
    const isFreshDash = controller.dash && !this.dashWasHeld;
    if (isFreshDash && this.dashCooldownSec <= 0 && !this.isStunned()) {
      this.triggerDashImpulse(dir);
    }
    this.dashWasHeld = Boolean(controller.dash);
  }

  /**
   * Injects a hydrodynamic dash impulse along normalized aim or facing direction.
   * @param {{dx: number, dy: number, active: boolean}} dir - Unit direction vector.
   * @returns {void}
   */
  triggerDashImpulse(dir) {
    this.dashTimerSec = 0.24;
    this.dashCooldownSec = 0.45;
    this.dashTriggered = true;
    let ix = 1;
    if (this.otherDirection) { ix = -1; }
    let iy = 0;
    if (dir.active) {
      ix = dir.dx;
      iy = dir.dy;
    }
    this.vx += ix * 1050;
    this.vy += iy * 1050;
  }

  /**
   * Clamps Sharkie within world bounds and cancels inward boundary velocity for 0ms release.
   * @returns {void}
   */
  clampWorldBounds() {
    const minX = -this.offset.left;
    const maxX = this.worldWidth - this.width + this.offset.right;
    const minY = this.surfaceY - this.offset.top;
    const maxY = this.sandLineY - (this.height - this.offset.bottom);
    this.touchingSurface = this.y <= minY;
    this.touchingFloor = this.y >= maxY;
    this.x = Math.max(minX, Math.min(maxX, this.x));
    this.y = Math.max(minY, Math.min(maxY, this.y));
    this.clampBoundaryVelocities(minX, maxX, minY, maxY);
  }

  /**
   * Zeroes inward velocity components when resting against world, surface, or sand boundaries.
   * @param {number} minX - Left world clamp X.
   * @param {number} maxX - Right world clamp X.
   * @param {number} minY - Water surface clamp Y.
   * @param {number} maxY - Sand floor clamp Y.
   * @returns {void}
   */
  clampBoundaryVelocities(minX, maxX, minY, maxY) {
    if (this.x <= minX && this.vx < 0) { this.vx = 0; }
    if (this.x >= maxX && this.vx > 0) { this.vx = 0; }
    if (this.y <= minY && this.vy < 0) { this.vy = 0; }
    if (this.y >= maxY && this.vy > 0) { this.vy = 0; }
  }

  /**
   * Applies impact-proportional elastic rebound velocity (px/s) after colliding with a barrier.
   * @param {number} nx - Horizontal separation normal (-1, 0, or 1).
   * @param {number} ny - Vertical separation normal (-1, 0, or 1).
   * @returns {void}
   */
  applyBarrierBounce(nx, ny) {
    const impact = Math.max(0, -(this.vx * nx + this.vy * ny));
    const rebound = Math.min(520, 95 + impact * 0.65);
    if (nx !== 0) { this.vx = nx * rebound; }
    if (ny !== 0) { this.vy = ny * rebound; }
    this.dashTimerSec = 0;
    this.clampWorldBounds();
  }

  /**
   * Updates swim/idle hysteresis state across the [95, 155] px/s band to prevent chatter.
   * @param {boolean} isActiveInput - True when steering input is active.
   * @param {number} speed - Current resultant speed magnitude in px/s.
   * @returns {void}
   */
  updateSwimHysteresis(isActiveInput, speed) {
    if (isActiveInput || this.dashTimerSec > 0 || speed > 155) { this.isSwimmingAnim = true; }
    else if (!isActiveInput && this.dashTimerSec <= 0 && speed < 95) { this.isSwimmingAnim = false; }
  }

  /**
   * Advances Sharkie animation priority state machine with swim hysteresis.
   * @param {boolean} isActiveInput - True when steering input is active.
   * @param {number} scale - Normalized 60-FPS animation scale factor.
   * @returns {void}
   */
  updateAnimation(isActiveInput, scale) {
    const speed = this.getResultantVelocity().magnitude;
    this.updateSwimHysteresis(isActiveInput, speed);
    this.animations.update(isActiveInput, this.isSwimmingAnim, speed, scale);
  }

  /**
   * Triggers a prepared attack animation state key on Sharkie.
   * @param {string} attackKey - Attack state key (e.g. "finSlap", "bubbleNormalWith").
   * @returns {boolean} True if attack animation started.
   */
  triggerAttackState(attackKey) {
    return this.animations.triggerAttack(attackKey);
  }

  /**
   * Triggers a prepared hurt animation state key on Sharkie.
   * @param {string} hurtKey - Hurt state key ("hurtPoisoned", "hurtElectricShock", "hurtElectricShockAlt").
   * @returns {boolean} True if hurt animation started.
   */
  triggerHurtState(hurtKey) {
    return this.animations.triggerHurt(hurtKey);
  }

  /**
   * Triggers a prepared terminal death animation state key on Sharkie.
   * @param {string} deadKey - Death state key ("deadPoisoned", "deadPoisonedStatic", "deadElectricShock").
   * @returns {boolean} True if death animation started.
   */
  triggerDeadState(deadKey) {
    return this.animations.triggerDead(deadKey);
  }

  /**
   * Resets transient attack, hurt, and death animation states back to baseline idle.
   * @returns {void}
   */
  resetActionStates() {
    this.animations.resetStates();
  }

  /**
   * Returns the currently active Sharkie animation state key.
   * @returns {string} Active animation state key.
   */
  getActiveAnimationState() {
    return this.animations.activeState;
  }

  /**
   * Returns Sharkie world-space hitbox center for circular creature collision checks.
   * @returns {{cx: number, cy: number}} Hitbox center coordinates in design pixels.
   */
  getCollisionCenter() {
    const b = this.getHitboxBounds();
    return { cx: (b.left + b.right) * 0.5, cy: (b.top + b.bottom) * 0.5 };
  }

  /**
   * Polymorphic water-bounds clamp bridge for CreatureCollisionMatrix pair resolution.
   * @returns {void}
   */
  clampToWaterBounds() { this.clampWorldBounds(); }

  /**
   * Linearly decrements Sharkie collision cooldown and visual stun/poison timers without HP loss.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepStatusTimers(dtSec) {
    this.statusVisualSec += dtSec;
    this.contactCooldownSec = Math.max(0, this.contactCooldownSec - dtSec);
    this.stunTimerSec = Math.max(0, this.stunTimerSec - dtSec);
    this.poisonTimerSec = Math.max(0, this.poisonTimerSec - dtSec);
  }

  /**
   * Checks whether Sharkie is currently stunned from an electric creature collision.
   * @returns {boolean} True while stunTimerSec is positive.
   */
  isStunned() { return this.stunTimerSec > 0; }

  /**
   * Checks whether Sharkie is currently displaying a non-damaging poison collision status.
   * @returns {boolean} True while poisonTimerSec is positive.
   */
  isPoisoned() { return this.poisonTimerSec > 0; }

  /**
   * Smoothly glides camera X offset toward Sharkie using exponential damping.
   * @param {number} viewportWidth - Active canvas design width.
   * @param {number} [dtSec=1/60] - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateCameraControl(viewportWidth, dtSec = 1 / 60) {
    const anchor = viewportWidth * 0.34;
    const minCam = -(this.worldWidth - viewportWidth);
    const target = Math.max(minCam, Math.min(0, -this.x + anchor));
    const blend = 1 - Math.pow(0.84, dtSec * 60);
    this.cameraX += (target - this.cameraX) * blend;
  }
}
