/**
 * Jurassic torpedo Belemnite extending Enemy with dual-drift glide (0.65) and POISON jet sprint (0.25).
 */
class Belemnite extends Enemy {
  patrolDirX = -1;
  patrolSpanX = 480;
  isJetting = false;
  IMAGES_SWIM = [];
  IMAGES_JET = [];

  /**
   * Initializes Belemnite dimensions, dual-drift profile, POISON affinity, and sprites.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} [config={}] - Spawn position, patrol span, and world bounds configuration.
   */
  constructor(canvas, config = {}) {
    super(canvas, config);
    this.width = 212;
    this.height = 112;
    this.driftFactor = 0.65;
    this.affinityType = "POISON";
    this.mass = 1.15;
    this.collisionRadius = 46;
    this.patrolSpanX = config.patrolSpanX || 480;
    this.setCascadedSpeed(0.26);
    this.applyCombatProfile("belemnite", 85, 28, 24, 40, 1.25);
    this.initSprites();
  }

  /**
   * Preloads glide swim (5), poison jet (5), and dead (4) sprites from assets/enemies/stage2/belemnite/.
   * @returns {void}
   */
  initSprites() {
    const base = "assets/enemies/stage2/belemnite/";
    this.IMAGES_SWIM = this.loadSpriteRange(base + "swim/", 1, 5);
    this.IMAGES_JET = this.loadSpriteRange(base + "jet/", 1, 5);
    this.loadImages(this.IMAGES_SWIM);
    this.loadImages(this.IMAGES_JET);
    this.loadImages(this.getDeathSpritePaths());
    this.img = this.imageCache[this.IMAGES_SWIM[0]];
  }

  /**
   * Returns the four Belemnite belly-up death sprite paths.
   * @returns {Array<string>} Ordered list of death PNG paths.
   */
  getDeathSpritePaths() {
    return this.loadSpriteRange("assets/enemies/stage2/belemnite/dead/", 1, 4);
  }

  /**
   * Central &&-gate verifying active simulation dependencies before stepping Belemnite.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>|null} barriers - Active world barriers.
   * @returns {boolean} True when physics and jet cycle may run.
   */
  canUpdateCreature(flowField, barriers) {
    return Boolean(flowField && barriers && this.IMAGES_SWIM.length > 0 && this.IMAGES_JET.length > 0);
  }

  /**
   * Mirrors left-native Belemnite sprite rightward when jetting or gliding right.
   * @returns {void}
   */
  alignHeadingToVelocity() {
    if (this.vx > 8) { this.otherDirection = true; }
    else if (this.vx < -8) { this.otherDirection = false; }
  }

  /**
   * Switches between glide mode (drift 0.65, speed 0.26) and poison jet sprint (drift 0.25, speed 0.62).
   * @returns {void}
   */
  updateJetState() {
    const t = ((this.cycleTime % 5.6) + 5.6) % 5.6;
    if (t >= 3.8) {
      this.isJetting = true;
      this.driftFactor = 0.25;
      this.setCascadedSpeed(0.62);
      return;
    }
    this.isJetting = false;
    this.driftFactor = 0.65;
    this.setCascadedSpeed(0.26);
  }

  /**
   * Computes horizontal glide or torpedo jet-burst propulsion vector.
   * @returns {{ax: number, ay: number}} Propulsion acceleration vector.
   */
  computeJetDrive() {
    if (this.isStunned()) { return { ax: 0, ay: 0 }; }
    if (this.x <= this.homeX - this.patrolSpanX) { this.patrolDirX = 1; }
    if (this.x >= this.homeX + this.patrolSpanX) { this.patrolDirX = -1; }
    return { ax: this.patrolDirX * this.baseAccel, ay: Math.max(-180, Math.min(180, (this.homeY - this.y) * 3.8)) };
  }

  /**
   * Advances 5.6s dual-drift jet cycle, flow physics, bounds, facing, and animation.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateEnemy(flowField, barriers, dtSec) {
    if (!this.canUpdateCreature(flowField, barriers)) { return; }
    this.cycleTime += dtSec;
    this.updateJetState();
    const drive = this.computeJetDrive();
    this.stepFlowPhysics(drive.ax, drive.ay, flowField, barriers, dtSec);
    this.clampToWaterBounds();
    this.alignHeadingToVelocity();
    if (!this.isStunned()) { this.updateCreatureAnimation(dtSec * 60); }
  }

  /**
   * Plays poison jet sprint frames during bursts or calm glide frames otherwise.
   * @param {number} scale - Normalized 60-FPS delta scale.
   * @returns {void}
   */
  updateCreatureAnimation(scale) {
    if (this.isJetting) { this.playAnimation(this.IMAGES_JET, scale, 6); return; }
    this.playAnimation(this.IMAGES_SWIM, scale, 9);
  }

  /**
   * Reverses horizontal torpedo patrol direction on rock wall impact.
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
