/**
 * Jurassic deep-sea Vampyronassa extending Enemy with 0.90 drift and ELECTRO cloak pulse cycle.
 */
class Vampyronassa extends Enemy {
  patrolDirY = -1;
  minY = 180;
  maxY = 820;
  leashSpanX = 380;
  isPulsing = false;
  IMAGES_SWIM = [];
  IMAGES_PULSE = [];

  /**
   * Initializes Vampyronassa dimensions, 0.90 flow drift, ELECTRO affinity, and sprites.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} [config={}] - Vertical patrol limits, leash span, and spawn configuration.
   */
  constructor(canvas, config = {}) {
    super(canvas, config);
    this.width = 176; this.height = 176;
    this.driftFactor = 0.90;
    this.affinityType = "ELECTRO";
    this.mass = 1.25;
    this.collisionRadius = 54;
    this.minY = config.minY || 180;
    this.maxY = config.maxY || 820;
    this.leashSpanX = config.leashSpanX || 380;
    this.setCascadedSpeed(0.20);
    this.applyCombatProfile("vampyronassa", 95, 30, 26, 45, 1.1);
    this.initSprites();
  }

  /**
   * Preloads swim (5), electro pulse (5), and dead (4) sprites from assets/enemies/stage2/vampyronassa/.
   * @returns {void}
   */
  initSprites() {
    const base = "assets/enemies/stage2/vampyronassa/";
    this.IMAGES_SWIM = this.loadSpriteRange(base + "swim/", 1, 5);
    this.IMAGES_PULSE = this.loadSpriteRange(base + "pulse/", 1, 5);
    this.loadImages(this.IMAGES_SWIM);
    this.loadImages(this.IMAGES_PULSE);
    this.loadImages(this.getDeathSpritePaths());
    this.img = this.imageCache[this.IMAGES_SWIM[0]];
  }

  /**
   * Returns the four Vampyronassa belly-up death sprite paths.
   * @returns {Array<string>} Ordered list of death PNG paths.
   */
  getDeathSpritePaths() {
    return this.loadSpriteRange("assets/enemies/stage2/vampyronassa/dead/", 1, 4);
  }

  /**
   * Central &&-gate verifying active simulation dependencies before stepping Vampyronassa.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>|null} barriers - Active world barriers.
   * @returns {boolean} True when physics and pulse cycle may run.
   */
  canUpdateCreature(flowField, barriers) {
    return Boolean(flowField && barriers && this.IMAGES_SWIM.length > 0 && this.IMAGES_PULSE.length > 0);
  }

  /**
   * Mirrors left-native Vampyronassa sprite rightward when drifting strongly right.
   * @returns {void}
   */
  alignHeadingToVelocity() {
    if (this.vx > 8) { this.otherDirection = true; }
    else if (this.vx < -8) { this.otherDirection = false; }
  }

  /**
   * Computes vertical mantle hover propulsion plus gentle horizontal reef leash force.
   * @returns {{ax: number, ay: number}} Mantle propulsion acceleration vector.
   */
  computeMantleDrive() {
    if (this.isStunned()) { return { ax: 0, ay: 0 }; }
    if (this.y <= this.minY) { this.patrolDirY = 1; }
    if (this.y >= this.maxY) { this.patrolDirY = -1; }
    let ax = 0;
    if (this.x - this.homeX > this.leashSpanX) { ax = -this.baseAccel * 0.7; }
    if (this.x - this.homeX < -this.leashSpanX) { ax = this.baseAccel * 0.7; }
    if (this.x <= 100) { ax = this.baseAccel * 0.7; }
    if (this.x + this.width >= this.worldWidth - 100) { ax = -this.baseAccel * 0.7; }
    let pulseScale = 1 - Math.cos(this.cycleTime * Math.PI * 2.2);
    if (this.isPulsing) { pulseScale = pulseScale * 1.45; }
    return { ax: ax, ay: this.patrolDirY * this.baseAccel * pulseScale };
  }

  /**
   * Advances 6.4s abyssal electro cloak pulse cycle, high-drift physics, and animations.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateEnemy(flowField, barriers, dtSec) {
    if (!this.canUpdateCreature(flowField, barriers)) { return; }
    this.cycleTime += dtSec;
    const t = ((this.cycleTime % 6.4) + 6.4) % 6.4;
    this.isPulsing = t >= 4.6;
    const drive = this.computeMantleDrive();
    this.stepFlowPhysics(drive.ax, drive.ay, flowField, barriers, dtSec);
    this.clampToWaterBounds();
    this.alignHeadingToVelocity();
    if (!this.isStunned()) { this.updateCreatureAnimation(dtSec * 60); }
  }

  /**
   * Switches between electro cloak pulse frames and gentle float frames.
   * @param {number} scale - Normalized 60-FPS delta scale.
   * @returns {void}
   */
  updateCreatureAnimation(scale) {
    if (this.isPulsing) { this.playAnimation(this.IMAGES_PULSE, scale, 7); return; }
    this.playAnimation(this.IMAGES_SWIM, scale, 10);
  }

  /**
   * Reverses vertical float direction on ceiling or floor rock collision.
   * @param {number} nx - Outward barrier unit normal X.
   * @param {number} ny - Outward barrier unit normal Y.
   * @returns {void}
   */
  onBarrierBounce(nx, ny) {
    super.onBarrierBounce(nx, ny);
    if (Math.abs(ny) > Math.abs(nx)) {
      if (ny > 0) { this.patrolDirY = 1; }
      else if (ny < 0) { this.patrolDirY = -1; }
    }
  }
}
