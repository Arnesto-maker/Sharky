/**
 * Base marine enemy entity extending MovableObject with cascaded speed relative to Sharky.
 */
class Enemy extends MovableObject {
  static SHARKY_REF_ACCEL = 2666.25;
  static SHARKY_REF_DRAG = 4.2;
  worldWidth = 8192;
  surfaceY = 26;
  sandLineY = 1095;
  homeX = 0;
  homeY = 0;
  speedRatio = 0.2;
  baseAccel = 533.25;
  cycleTime = 0;
  affinityType = "NORMAL";
  mass = 1.0;
  collisionRadius = 48;
  restitution = 0.8;
  maxHp = 100;
  hp = 100;
  enemyId = "standard_fish";
  contactDamage = 15;
  eatHealHp = 12;
  eatExp = 15;
  eatStamina = 20;
  baseStunSec = 1.5;
  isBoss = false;
  spikedStateBlocksDashRam = false;
  bossPoisonDps = 0;
  contactCooldownSec = 0;
  stunTimerSec = 0;
  stunSource = "NONE";
  poisonTimerSec = 0;
  bumpShakeSec = 0;
  bumpShakeDirX = 1;

  /**
   * Initializes shared enemy physics, world water bounds, and cascaded speed.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} config - Spawn and bounds configuration.
   */
  constructor(canvas, config = {}) {
    super(canvas);
    this.dragCoefficient = Enemy.SHARKY_REF_DRAG;
    this.applyWorldBounds(config);
    this.applySpawnConfig(config);
  }

  /**
   * Applies playable world horizontal and vertical water bounds from config.
   * @param {Object} config - Spawn configuration object.
   * @returns {void}
   */
  applyWorldBounds(config) {
    this.worldWidth = config.worldWidth || 8192;
    this.surfaceY = config.surfaceY || 26;
    this.sandLineY = config.sandLineY || 1095;
  }

  /**
   * Applies initial coordinates, home anchor, phase offset, and cascaded speed ratio.
   * @param {Object} config - Spawn configuration object.
   * @returns {void}
   */
  applySpawnConfig(config) {
    this.x = config.x || 0;
    this.y = config.y || 360;
    this.homeX = this.x;
    this.homeY = this.y;
    this.cycleTime = config.cycleTime || 0;
    this.setCascadedSpeed(config.speedRatio || 0.2);
    this.saveRenderSnapshot();
  }

  /**
   * Sets propulsion acceleration as a percentage ratio of Sharky's calm-water reference.
   * @param {number} ratio - Speed ratio relative to Sharky (1.0 = 634.82 px/s).
   * @returns {void}
   */
  setCascadedSpeed(ratio) {
    this.speedRatio = ratio;
    this.baseAccel = Enemy.SHARKY_REF_ACCEL * ratio;
  }

  /**
   * Reverses horizontal patrol direction at world edges (100px / worldWidth - 100px) or span bounds.
   * @param {number} dirX - Current horizontal patrol sign (+1 or -1).
   * @param {number} patrolSpanX - Maximum horizontal offset from homeX.
   * @returns {number} Updated patrol direction sign (+1 or -1).
   */
  resolvePatrolDirX(dirX, patrolSpanX) {
    const leftEdge = 100;
    const rightEdge = this.worldWidth - 100;
    if (this.x <= leftEdge || this.x <= this.homeX - patrolSpanX) { return 1; }
    if (this.x + this.width >= rightEdge || this.x >= this.homeX + patrolSpanX) { return -1; }
    return dirX;
  }

  /**
   * Clamps enemy position inside safe underwater bounds and zeroes boundary velocity.
   * @returns {void}
   */
  clampToWaterBounds() {
    const minX = 80;
    const maxX = this.worldWidth - this.width - 80;
    if (this.x < minX) { this.x = minX; this.vx = 0; }
    if (this.x > maxX) { this.x = maxX; this.vx = 0; }
    this.clampVerticalBounds();
  }

  /**
   * Clamps enemy vertical position between surface ripple band and sea floor sand line.
   * @returns {void}
   */
  clampVerticalBounds() {
    let minY = this.surfaceY + 40;
    let maxY = this.sandLineY - this.height - 30;
    if (this.isBoss) {
      minY = this.surfaceY - this.offset.top + 36;
      maxY = this.sandLineY - (this.height - this.offset.bottom) - 12;
    }
    if (this.y < minY) { this.y = minY; this.vy = 0; }
    if (this.y > maxY) { this.y = maxY; this.vy = 0; }
  }

  /**
   * Checks whether the interpolated enemy sprite intersects the active 2048px viewport.
   * @param {number} cameraX - Active camera X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {boolean} True when visible on screen.
   */
  isVisibleInViewport(cameraX, alpha = 1) {
    const rx = this.prevX + (this.x - this.prevX) * alpha;
    const sx = rx + cameraX;
    return sx + this.width > 0 && sx < DrawableObject.viewportWidth;
  }

  /**
   * Returns world-space center coordinates for circular creature-vs-creature collision checks.
   * @returns {{cx: number, cy: number}} Center coordinates in design pixels.
   */
  getCollisionCenter() {
    return {
      cx: this.x + this.width * 0.5,
      cy: this.y + this.height * 0.5,
    };
  }

  /**
   * Returns an AABB bounding box around the collision circle for broadphase pair pruning.
   * @returns {{left: number, right: number, top: number, bottom: number}} Broadphase AABB.
   */
  getCollisionBox() {
    const c = this.getCollisionCenter();
    const r = this.collisionRadius;
    return { left: c.cx - r, right: c.cx + r, top: c.cy - r, bottom: c.cy + r };
  }

  /**
   * Returns whether this creature is currently under ELECTRO_STUN propulsion lock.
   * @returns {boolean} True while stunTimerSec is positive.
   */
  isStunned() {
    return this.stunTimerSec > 0;
  }

  /**
   * Returns whether this creature is currently taking POISON_DOT damage over time.
   * @returns {boolean} True while poisonTimerSec is positive.
   */
  isPoisoned() {
    return this.poisonTimerSec > 0;
  }

  /**
   * Sets deterministic combat, contact, and corpse yield stats for this enemy.
   * @param {string} id - Enemy identifier from the combat data matrix.
   * @param {number} maxHp - Maximum health points.
   * @param {number} contactDmg - Contact damage dealt on collision with Sharky.
   * @param {number} healHp - Health restored when eating the corpse.
   * @param {number} expGain - EXP gained when eating the corpse.
   * @param {number} baseStun - Base stun duration in seconds.
   * @returns {void}
   */
  applyCombatProfile(id, maxHp, contactDmg, healHp, expGain, baseStun) {
    this.enemyId = id;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.contactDamage = contactDmg;
    this.eatHealHp = healHp;
    this.eatExp = expGain;
    this.baseStunSec = baseStun;
  }

  /**
   * Template hook checking whether the enemy currently has spikes extended (blocks dash ramming).
   * @returns {boolean} True when in the spiked state.
   */
  isSpiked() {
    return false;
  }

  /**
   * Template hook returning enemy-specific death sprite paths (overridden in JellyFish and PufferFish).
   * @returns {Array<string>} Ordered list of relative PNG paths or an empty array.
   */
  getDeathSpritePaths() {
    return [];
  }

  /**
   * Applies a deterministic combat stun with a source tag without shortening a longer active stun.
   * @param {number} durationSec - Stun duration in seconds.
   * @param {string} [source="BUBBLE"] - Stun source ("BUBBLE" or "ELECTRO").
   * @returns {void}
   */
  applyCombatStun(durationSec, source = "BUBBLE") {
    this.stunTimerSec = Math.max(this.stunTimerSec, durationSec);
    this.stunSource = source;
  }

  /**
   * Applies direct poison damage and timed boss poison DOT to this enemy.
   * @param {number} directDmg - Immediate direct damage (0 for pure DoT).
   * @param {number} dps - Poison damage per second.
   * @param {number} durationSec - DOT duration in seconds.
   * @returns {void}
   */
  applyBossPoison(directDmg, dps, durationSec) {
    this.hp = Math.max(0, this.hp - directDmg);
    this.bossPoisonDps = dps;
    this.poisonTimerSec = Math.max(this.poisonTimerSec, durationSec);
  }

  /**
   * Neutralizes active poison damage over time and resets bossPoisonDps immediately.
   * @returns {void}
   */
  clearPoisonStatus() {
    this.poisonTimerSec = 0;
    this.bossPoisonDps = 0;
  }

  /**
   * Triggers a deterministic horizontal bump tremble with dual translucent motion-echo ghosts.
   * @param {number} [durationSec=0.28] - Tremble duration in seconds.
   * @param {number} [dirX=1] - Impact direction sign (+1 or -1).
   * @returns {void}
   */
  triggerBumpShake(durationSec = 0.28, dirX = 1) {
    this.bumpShakeSec = Math.max(this.bumpShakeSec, durationSec);
    if (dirX < 0) { this.bumpShakeDirX = -1; }
    else { this.bumpShakeDirX = 1; }
  }

  /**
   * Linearly decrements contact cooldown, bump shake, stun, and poison timers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} [poisonDps=6] - Poison damage per second while poisoned.
   * @returns {void}
   */
  stepStatusTimers(dtSec, poisonDps = 6) {
    if (this.contactCooldownSec > 0) { this.contactCooldownSec = Math.max(0, this.contactCooldownSec - dtSec); }
    if (this.bumpShakeSec > 0) { this.bumpShakeSec = Math.max(0, this.bumpShakeSec - dtSec); }
    if (this.stunTimerSec > 0) {
      this.stunTimerSec = Math.max(0, this.stunTimerSec - dtSec);
      if (this.stunTimerSec <= 0) { this.stunSource = "NONE"; }
    }
    this.stepPoisonDamageTimer(dtSec, poisonDps);
  }

  /**
   * Applies poison damage over time and linearly decrements the active poison timer.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} poisonDps - Baseline poison damage per second.
   * @returns {void}
   */
  stepPoisonDamageTimer(dtSec, poisonDps) {
    if (this.poisonTimerSec <= 0) { return; }
    const activeDt = Math.min(dtSec, this.poisonTimerSec);
    const rate = Math.max(poisonDps, this.bossPoisonDps);
    this.hp = Math.max(0, this.hp - rate * activeDt);
    this.poisonTimerSec = Math.max(0, this.poisonTimerSec - dtSec);
    if (this.poisonTimerSec <= 0) { this.bossPoisonDps = 0; }
  }

  /**
   * Computes C0-continuous sub-frame displacement jitter for bump, electro stun, and poison states.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {{jx: number, jy: number}} Pixel jitter offset for this render frame.
   */
  computeEffectJitter(alpha = 1) {
    const dtRem = (1 - alpha) / 60;
    let jx = 0; let jy = 0;
    if (this.bumpShakeSec > 0) {
      const tb = this.bumpShakeSec + dtRem;
      jx += Math.sin(tb * 72) * 8 * Math.min(1, tb / 0.28) * this.bumpShakeDirX;
    }
    if (this.isStunned()) { jx += Math.sin((this.stunTimerSec + dtRem) * 78) * 6; jy += Math.cos((this.stunTimerSec + dtRem) * 64) * 3; }
    if (this.isPoisoned()) { jx += Math.sin((this.poisonTimerSec + dtRem) * 22) * 3.5; jy += Math.cos((this.poisonTimerSec + dtRem) * 18) * 2.5; }
    return { jx: jx, jy: jy };
  }

  /**
   * Draws two subtle translucent horizontal motion-echo ghosts flanking the creature on bump.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawBumpGhosts(ctx, alpha) {
    const ratio = Math.min(1, (this.bumpShakeSec + (1 - alpha) / 60) / 0.28);
    const spread = 8 + ratio * 12;
    ctx.save();
    ctx.globalAlpha = 0.24 * ratio;
    ctx.translate(-spread, 0);
    super.drawInterpolated(ctx, alpha);
    ctx.translate(spread * 2, 0);
    super.drawInterpolated(ctx, alpha);
    ctx.restore();
  }

  /**
   * Returns whether this creature is currently under ELECTRO shock (not a BUBBLE stun).
   * @returns {boolean} True while stunTimerSec is positive and stunSource equals "ELECTRO".
   */
  isElectroShocked() {
    return this.stunTimerSec > 0 && this.stunSource === "ELECTRO";
  }

  /**
   * Draws the enemy sprite tinted lightning-blue (electro) or toxic green (poison) via shared helper.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawAfflictedSprite(ctx, alpha) {
    const dtRem = (1 - alpha) / 60;
    let spec = CustomElectroPoisonVfx.resolvePoisonSpec(this.poisonTimerSec + dtRem, 0.56);
    if (this.isElectroShocked()) { spec = CustomElectroPoisonVfx.resolveElectroSpec(this.stunTimerSec + dtRem); }
    if (!CustomElectroPoisonVfx.drawTintedEntity(ctx, this, alpha, spec)) {
      super.drawInterpolated(ctx, alpha);
    }
  }

  /**
   * Draws interpolated enemy sprite with bump ghosts, electro blue shock, or poison green tinting.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawInterpolated(ctx, alpha = 1) {
    if (!this.isStunned() && !this.isPoisoned() && this.bumpShakeSec <= 0) { super.drawInterpolated(ctx, alpha); return; }
    if (this.bumpShakeSec > 0) { this.drawBumpGhosts(ctx, alpha); }
    const jitter = this.computeEffectJitter(alpha);
    ctx.save();
    ctx.translate(jitter.jx, jitter.jy);
    if (this.isElectroShocked() || this.isPoisoned()) { this.drawAfflictedSprite(ctx, alpha); }
    else { super.drawInterpolated(ctx, alpha); }
    ctx.restore();
  }

  /**
   * Template hook advancing enemy physics over one fixed simulation step.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateEnemy(flowField, barriers, dtSec) {
    this.stepFlowPhysics(0, 0, flowField, barriers, dtSec);
    this.clampToWaterBounds();
  }

  /**
   * Template hook invoked after a normal physical bounce against a solid rock barrier.
   * @param {number} nx - Outward barrier unit normal X.
   * @param {number} ny - Outward barrier unit normal Y.
   * @returns {void}
   */
  onBarrierBounce(nx, ny) {
    this.triggerBumpShake(0.26, nx);
  }
}
