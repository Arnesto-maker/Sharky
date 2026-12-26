/**
 * Bell-pulsing jellyfish enemy extending Enemy with high flow drift (0.95).
 */
class JellyFish extends Enemy {
  variant = "regular";
  color = "purple";
  patrolDirY = -1;
  minY = 140;
  maxY = 760;
  leashSpanX = 420;
  IMAGES_SWIM = [];

  /**
   * Initializes jellyfish variant, 0.95 drift profile, cascaded speed, and sprites.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} config - Jellyfish variant, color, bounds, and spawn config.
   */
  constructor(canvas, config = {}) {
    super(canvas, config);
    this.width = 135;
    this.height = 192;
    this.variant = config.variant || "regular";
    this.color = config.color || "purple";
    this.applyPatrolConfig(config);
    this.initJellyProfile();
    this.initSprites();
  }

  /**
   * Applies vertical patrol range and horizontal reef leash limits.
   * @param {Object} config - Jellyfish configuration object.
   * @returns {void}
   */
  applyPatrolConfig(config) {
    this.minY = config.minY || 140;
    this.maxY = config.maxY || 760;
    this.leashSpanX = config.leashSpanX || 420;
  }

  /**
   * Applies jellyfish 0.95 drift profile and variant-specific cascaded speed ratio.
   * @returns {void}
   */
  initJellyProfile() {
    this.applyCreatureProfile("jellyfish");
    if (this.variant === "super-dangerous") {
      this.affinityType = "ELECTRO"; this.mass = 1.2; this.collisionRadius = 52;
      this.setCascadedSpeed(0.22);
      this.applyCombatProfile("jelly_snail", 75, 25, 20, 25, 1.0);
      return;
    }
    this.affinityType = "NORMAL"; this.mass = 1.0; this.collisionRadius = 48;
    this.setCascadedSpeed(0.15);
    this.applyCombatProfile("standard_fish", 40, 15, 12, 15, 1.5);
  }

  /**
   * Returns the four original jellyfish death sprites (dead/<color>/1..4.png) for the death phase.
   * @returns {Array<string>} Ordered list of death sprite paths.
   */
  getDeathSpritePaths() {
    const base = "assets/enemies/jelly-fish/dead/" + this.color + "/";
    return this.loadSpriteRange(base, 1, 4);
  }

  /**
   * Preloads the four swim frames for this jellyfish variant and color.
   * @returns {void}
   */
  initSprites() {
    const base = "assets/enemies/jelly-fish/" + this.variant + "/" + this.color + "/";
    this.IMAGES_SWIM = this.loadSpriteRange(base, 1, 4);
    this.loadImages(this.IMAGES_SWIM);
    this.loadImages(this.getDeathSpritePaths());
    this.img = this.imageCache[this.IMAGES_SWIM[0]];
  }

  /**
   * Keeps vertically symmetric jellyfish unmirrored regardless of drift velocity.
   * @returns {void}
   */
  alignHeadingToVelocity() {
    this.otherDirection = false;
  }

  /**
   * Updates vertical bell patrol direction at configured upper and lower depths.
   * @returns {void}
   */
  updatePatrolDirectionY() {
    if (this.y <= this.minY) { this.patrolDirY = 1; }
    if (this.y >= this.maxY) { this.patrolDirY = -1; }
  }

  /**
   * Computes gentle horizontal leash restoring acceleration outside home reef band.
   * @returns {number} Horizontal drive acceleration (px/s^2).
   */
  computeLeashAccelX() {
    const dx = this.x - this.homeX;
    if (dx > this.leashSpanX) { return -this.baseAccel * 0.6; }
    if (dx < -this.leashSpanX) { return this.baseAccel * 0.6; }
    return 0;
  }

  /**
   * Advances bell-pulse vertical propulsion, flow drift, bounds, and swim animation.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateEnemy(flowField, barriers, dtSec) {
    this.cycleTime += dtSec;
    this.updatePatrolDirectionY();
    let aCharX = 0;
    let aCharY = 0;
    if (!this.isStunned()) {
      const pulse = 1 - Math.cos(this.cycleTime * Math.PI * 3);
      aCharY = this.patrolDirY * this.baseAccel * pulse;
      aCharX = this.computeLeashAccelX();
    }
    this.stepFlowPhysics(aCharX, aCharY, flowField, barriers, dtSec);
    this.clampToWaterBounds();
    if (!this.isStunned()) { this.playAnimation(this.IMAGES_SWIM, dtSec * 60, 10); }
  }

  /**
   * Reverses vertical bell patrol direction when bouncing off an upper or lower rock ledge.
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
