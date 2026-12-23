/**
 * Playable Sharkie character extending CharacterHealth with control, dash, buoyancy, and camera.
 */
class Character extends CharacterHealth {
  dashCooldownSec = 0;
  dashTimerSec = 0;
  dashWasHeld = false;
  dashTriggered = false;
  touchingFloor = false;
  touchingSurface = false;
  isSwimmingAnim = false;
  animations = null;
  bubbleEffect = null;
  eatMouthRenderer = null;
  evolution = null; stealth = null;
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
    this.eatMouthRenderer = new EatMouthRenderer(); this.stealth = new FloraStealthSystem(this);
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
    this.bubbleEffect = new BubbleArmorEffect({ width: this.canvasWidth, height: this.canvasHeight });
    this.bubbleEffect.update(0, this.hasBubbleArmor);
    this.IMAGES_IDLE = this.animations.getStateFrames("idle");
    this.IMAGES_SWIM = this.animations.getStateFrames("swim");
    this.loadImages(this.animations.getAllSpritePaths());
    this.evolution = new SharkyEvolution(this);
    this.img = this.imageCache[this.IMAGES_IDLE[0]];
  }

  /**
   * Synchronizes evolution stage and body dimensions immediately after a level-up.
   * @returns {void}
   */
  onLevelChanged() {
    if (this.evolution) { this.evolution.syncToLevel(this.level); }
  }

  /**
   * Computes vertical compensation neutralizing the baked triangular bob in idle PNG frames.
   * @returns {number} Visual Y offset in canvas pixels.
   */
  getSpriteVisualOffsetY() {
    if (this.evolution && this.evolution.stage >= 2) { return 0; }
    if (this.currentAnimation !== this.IMAGES_IDLE || this.imageCounter <= 0) { return 0; }
    const idx = (this.imageCounter - 1) % this.IDLE_FRAME_DY.length;
    return -(this.IDLE_FRAME_DY[idx] * this.height) / 1000;
  }

  /**
   * Renders Sharkie via MovableObject.draw with idle stabilization and status jitter.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    const shiftX = this.getStatusOffsetX(); const shiftY = this.getSpriteVisualOffsetY();
    const baseX = this.x; const baseY = this.y;
    this.x = baseX + shiftX; this.y = baseY + shiftY;
    if (this.eatMouthRenderer) { this.eatMouthRenderer.drawWorldBlood(ctx); }
    const stealthSaved = Boolean(this.stealth && this.stealth.beginBodyDraw(ctx));
    super.draw(ctx);
    if (this.stealth) { this.stealth.drawShadowOverlay(ctx); }
    if (this.eatMouthRenderer) { this.eatMouthRenderer.drawMouthPrey(ctx, this); }
    if (this.bubbleEffect) { this.bubbleEffect.drawAt(ctx, this.x, this.y, this.width, this.height); }
    if (this.stealth) { this.stealth.endBodyDraw(ctx, stealthSaved); }
    this.x = baseX; this.y = baseY;
  }

  /**
   * Triggers damped bubble jitter when active bubble armor absorbs a hit.
   * @returns {void}
   */
  onBubbleArmorHit() {
    if (this.bubbleEffect) { this.bubbleEffect.triggerHit(); }
  }

  /**
   * Starts the pop animation (pop_01 -> pop_02) when bubble armor drops to 0.
   * @returns {void}
   */
  onBubbleArmorPop() {
    if (this.bubbleEffect) { this.bubbleEffect.triggerPop(); }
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
    if (this.bubbleEffect) { this.bubbleEffect.update(dtSec, this.hasBubbleArmor); }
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
    if (this.isDead || this.isStunned()) { return 0; }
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
   * Handles edge-triggered dashing with 5% stamina check and level-scaled cooldown (no i-frames).
   * @param {Controller} controller - Active input controller.
   * @param {{dx: number, dy: number, active: boolean}} dir - Normalized direction vector.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateDashTimers(controller, dir, dtSec) {
    this.dashCooldownSec = Math.max(0, this.dashCooldownSec - dtSec);
    this.dashTimerSec = Math.max(0, this.dashTimerSec - dtSec);
    const pulsed = typeof controller.consumeAction === "function" && controller.consumeAction("dash");
    const isFreshDash = (controller.dash && !this.dashWasHeld) || pulsed;
    if (isFreshDash && this.dashCooldownSec <= 0 && !this.isStunned() && !this.isDead) {
      if (this.consumeStamina(CombatConfig.DASH_STAMINA)) { this.triggerDashImpulse(dir); }
    }
    this.dashWasHeld = Boolean(controller.dash);
  }

  /**
   * Injects a hydrodynamic dash impulse without granting invulnerability frames.
   * @param {{dx: number, dy: number, active: boolean}} dir - Normalized direction vector.
   * @returns {void}
   */
  triggerDashImpulse(dir) {
    const scale = 1 + this.dashRangeTier * 0.12;
    this.dashTimerSec = 0.24 * scale;
    this.dashCooldownSec = CombatConfig.getDashCooldownSec(this.level);
    this.dashTriggered = true;
    let ix = 1;
    if (this.otherDirection) { ix = -1; }
    let iy = 0;
    if (dir.active) { ix = dir.dx; iy = dir.dy; }
    this.vx += ix * 1050 * scale;
    this.vy += iy * 1050 * scale;
  }

  /**
   * Checks whether Sharky is currently in an active dash impulse (for ramming damage).
   * @returns {boolean} True while dashTimerSec is positive.
   */
  isDashing() {
    return this.dashTimerSec > 0;
  }

  /**
   * Computes facing-dependent world coordinates of Sharky's mouth for fin slap, ranged attacks, and eating.
   * @returns {{x: number, y: number, dirX: number}} Mouth position and facing direction (+1/-1).
   */
  getMouthPosition() {
    const b = this.getHitboxBounds();
    const cy = (b.top + b.bottom) * 0.5;
    if (this.otherDirection) { return { x: b.left, y: cy, dirX: -1 }; }
    return { x: b.right, y: cy, dirX: 1 };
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
    if (this.hasBubbleArmor) { this.onBubbleArmorHit(); }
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
    if (this.eatMouthRenderer) { this.eatMouthRenderer.update(scale / 60, this); }
    if (this.evolution) { this.evolution.stepAndApplySprite(scale / 60, speed); }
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
   * Polymorphic water-bounds clamp bridge for CreatureCollisionMatrix pair resolution.
   * @returns {void}
   */
  clampToWaterBounds() {
    this.clampWorldBounds();
  }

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
