/**
 * Jurassic deep-sea Ophthalmosaurus extending Enemy with wide vision and fast lunge snap-bite.
 */
class Ophthalmosaurus extends Enemy {
  patrolDirX = -1;
  patrolSpanX = 420;
  visionRadius = 640;
  biteTimerSec = 0;
  biteCooldownSec = 0;
  IMAGES_SWIM = [];
  IMAGES_BITE = [];

  /**
   * Initializes Ophthalmosaurus dimensions, 0.22 drift factor, vision range, and sprites.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} [config={}] - Spawn position, patrol span, and world bounds configuration.
   */
  constructor(canvas, config = {}) {
    super(canvas, config);
    this.width = 236;
    this.height = 144;
    this.driftFactor = 0.22;
    this.affinityType = "NORMAL";
    this.mass = 1.9;
    this.collisionRadius = 56;
    this.patrolSpanX = config.patrolSpanX || 420;
    this.setCascadedSpeed(0.42);
    this.applyCombatProfile("ophthalmosaurus", 130, 32, 32, 55, 1.15);
    this.initSprites();
  }

  /**
   * Preloads swim (6), bite (5), and dead (4) sprite sequences from assets/enemies/stage2/ophthalmosaurus/.
   * @returns {void}
   */
  initSprites() {
    const base = "assets/enemies/stage2/ophthalmosaurus/";
    this.IMAGES_SWIM = this.loadSpriteRange(base + "swim/", 1, 6);
    this.IMAGES_BITE = this.loadSpriteRange(base + "bite/", 1, 5);
    this.loadImages(this.IMAGES_SWIM);
    this.loadImages(this.IMAGES_BITE);
    this.loadImages(this.getDeathSpritePaths());
    this.img = this.imageCache[this.IMAGES_SWIM[0]];
  }

  /**
   * Returns the four Ophthalmosaurus belly-up death sprite paths.
   * @returns {Array<string>} Ordered list of death PNG paths.
   */
  getDeathSpritePaths() {
    return this.loadSpriteRange("assets/enemies/stage2/ophthalmosaurus/dead/", 1, 4);
  }

  /**
   * Central &&-gate verifying active simulation dependencies before stepping Ophthalmosaurus.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>|null} barriers - Active world barriers.
   * @returns {boolean} True when physics and animation may run.
   */
  canUpdateCreature(flowField, barriers) {
    return Boolean(flowField && barriers && this.IMAGES_SWIM.length > 0 && this.IMAGES_BITE.length > 0);
  }

  /**
   * Mirrors left-native Ophthalmosaurus sprite rightward when moving right.
   * @returns {void}
   */
  alignHeadingToVelocity() {
    if (this.vx > 8) { this.otherDirection = true; }
    else if (this.vx < -8) { this.otherDirection = false; }
  }

  /**
   * Checks whether Sharky is alive, unhidden, and inside Ophthalmosaurus giant-eye vision radius.
   * @param {Character|null} sharky - Playable Sharky instance.
   * @returns {boolean} True when Ophthalmosaurus actively locks onto Sharky.
   */
  canSpotSharky(sharky) {
    if (!sharky || sharky.isDead || (sharky.stealth && sharky.stealth.isTargetGone())) { return false; }
    const ec = this.getCollisionCenter();
    const sc = sharky.getCollisionCenter();
    return Math.hypot(sc.cx - ec.cx, sc.cy - ec.cy) <= this.visionRadius;
  }

  /**
   * Computes patrol or lunge snap-bite drive acceleration toward a visible Sharky.
   * @param {Character|null} sharky - Playable Sharky instance.
   * @returns {{ax: number, ay: number}} Propulsion acceleration vector.
   */
  computeHuntAccel(sharky) {
    if (this.isStunned()) { return { ax: 0, ay: 0 }; }
    if (!this.canSpotSharky(sharky)) {
      if (this.x <= this.homeX - this.patrolSpanX) { this.patrolDirX = 1; }
      if (this.x >= this.homeX + this.patrolSpanX) { this.patrolDirX = -1; }
      return { ax: this.patrolDirX * this.baseAccel, ay: Math.max(-220, Math.min(220, (this.homeY - this.y) * 4.0)) };
    }
    return this.computeSnapLungeAccel(sharky);
  }

  /**
   * Computes direct pursuit acceleration and triggers the 0.62s lunge snap-bite inside 340px.
   * @param {Character} sharky - Spotted Sharky target.
   * @returns {{ax: number, ay: number}} Pursuit or lunge acceleration.
   */
  computeSnapLungeAccel(sharky) {
    const ec = this.getCollisionCenter();
    const sc = sharky.getCollisionCenter();
    const dx = sc.cx - ec.cx;
    const dy = sc.cy - ec.cy;
    const dist = Math.max(1, Math.hypot(dx, dy));
    if (dist <= 340 && this.biteCooldownSec <= 0) {
      this.biteTimerSec = 0.62;
      this.biteCooldownSec = 2.4;
    }
    let mult = 1.0;
    if (this.biteTimerSec > 0) { mult = 1.45; }
    return { ax: (dx / dist) * this.baseAccel * mult, ay: (dy / dist) * this.baseAccel * mult * 0.85 };
  }

  /**
   * Advances bite timers, flow-coupled lunge physics, heading, and swim/bite animation.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {Character|null} [sharky=null] - Playable Sharky target for vision lock.
   * @returns {void}
   */
  updateEnemy(flowField, barriers, dtSec, sharky = null) {
    if (!this.canUpdateCreature(flowField, barriers)) { return; }
    this.cycleTime += dtSec;
    this.biteTimerSec = Math.max(0, this.biteTimerSec - dtSec);
    this.biteCooldownSec = Math.max(0, this.biteCooldownSec - dtSec);
    const drive = this.computeHuntAccel(sharky);
    this.stepFlowPhysics(drive.ax, drive.ay, flowField, barriers, dtSec);
    this.clampToWaterBounds();
    this.alignHeadingToVelocity();
    if (!this.isStunned()) { this.updateCreatureAnimation(dtSec * 60); }
  }

  /**
   * Plays bite lunge frames during active snap-bite or smooth swim frames otherwise.
   * @param {number} scale - Normalized 60-FPS delta scale.
   * @returns {void}
   */
  updateCreatureAnimation(scale) {
    if (this.biteTimerSec > 0) { this.playAnimation(this.IMAGES_BITE, scale, 6); return; }
    this.playAnimation(this.IMAGES_SWIM, scale, 7);
  }

  /**
   * Reverses horizontal patrol direction on solid rock wall impact.
   * @param {number} nx - Outward barrier unit normal X.
   * @param {number} ny - Outward barrier unit normal Y.
   * @returns {void}
   */
  onBarrierBounce(nx, ny) {
    super.onBarrierBounce(nx, ny);
    if (Math.abs(nx) >= Math.abs(ny)) {
      if (nx > 0) { this.patrolDirX = 1; }
      else if (nx < 0) { this.patrolDirX = -1; }
    }
    this.alignHeadingToVelocity();
  }
}
