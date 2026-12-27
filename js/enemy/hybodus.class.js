/**
 * Jurassic armored Hybodus shark extending Enemy with dorsal spines blocking dash rams and jaw bites.
 */
class Hybodus extends Enemy {
  patrolDirX = -1;
  patrolSpanX = 360;
  chompTimerSec = 0;
  chompCooldownSec = 0;
  IMAGES_SWIM = [];
  IMAGES_BITE = [];

  /**
   * Initializes Hybodus dimensions, 0.35 drift factor, spiked defense, and sprite sequences.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} [config={}] - Spawn position, patrol span, and world bounds configuration.
   */
  constructor(canvas, config = {}) {
    super(canvas, config);
    this.width = 224;
    this.height = 138;
    this.driftFactor = 0.35;
    this.affinityType = "NORMAL";
    this.mass = 2.1;
    this.collisionRadius = 56;
    this.spikedStateBlocksDashRam = true;
    this.patrolSpanX = config.patrolSpanX || 360;
    this.setCascadedSpeed(0.36);
    this.applyCombatProfile("hybodus", 150, 38, 36, 65, 1.05);
    this.initSprites();
  }

  /**
   * Preloads swim (6), bite (5), and dead (4) sprite sequences from assets/enemies/stage2/hybodus/.
   * @returns {void}
   */
  initSprites() {
    const base = "assets/enemies/stage2/hybodus/";
    this.IMAGES_SWIM = this.loadSpriteRange(base + "swim/", 1, 6);
    this.IMAGES_BITE = this.loadSpriteRange(base + "bite/", 1, 5);
    this.loadImages(this.IMAGES_SWIM);
    this.loadImages(this.IMAGES_BITE);
    this.loadImages(this.getDeathSpritePaths());
    this.img = this.imageCache[this.IMAGES_SWIM[0]];
  }

  /**
   * Returns the four Hybodus belly-up death sprite paths.
   * @returns {Array<string>} Ordered list of death PNG paths.
   */
  getDeathSpritePaths() {
    return this.loadSpriteRange("assets/enemies/stage2/hybodus/dead/", 1, 4);
  }

  /**
   * Returns true while Hybodus is unstunned so its two dorsal spines block Dash-Ramming.
   * @returns {boolean} True when dorsal spine defense is active.
   */
  isSpiked() {
    return !this.isStunned();
  }

  /**
   * Central &&-gate verifying active simulation dependencies before stepping Hybodus.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>|null} barriers - Active world barriers.
   * @returns {boolean} True when physics and animation may run.
   */
  canUpdateCreature(flowField, barriers) {
    return Boolean(flowField && barriers && this.IMAGES_SWIM.length > 0 && this.IMAGES_BITE.length > 0);
  }

  /**
   * Mirrors left-native Hybodus sprite rightward when swimming right.
   * @returns {void}
   */
  alignHeadingToVelocity() {
    if (this.vx > 8) { this.otherDirection = true; }
    else if (this.vx < -8) { this.otherDirection = false; }
  }

  /**
   * Detects whether an unhidden Sharky swims within 320px in front of Hybodus jaws.
   * @param {Character|null} sharky - Playable Sharky instance.
   * @returns {boolean} True when Sharky is inside bite trigger range.
   */
  isPreyInJawZone(sharky) {
    if (!sharky || sharky.isDead || (sharky.stealth && sharky.stealth.isTargetGone())) { return false; }
    const ec = this.getCollisionCenter();
    const sc = sharky.getCollisionCenter();
    const dx = sc.cx - ec.cx;
    const facingRight = this.otherDirection;
    const inFront = (facingRight && dx >= -30) || (!facingRight && dx <= 30);
    return inFront && Math.hypot(dx, sc.cy - ec.cy) <= 320;
  }

  /**
   * Computes patrol propulsion or 1.3x heavy jaw-bite surge when Sharky enters front range.
   * @param {Character|null} sharky - Playable Sharky instance.
   * @returns {{ax: number, ay: number}} Propulsion acceleration vector.
   */
  computeSharkAccel(sharky) {
    if (this.isStunned()) { return { ax: 0, ay: 0 }; }
    if (this.x <= this.homeX - this.patrolSpanX) { this.patrolDirX = 1; }
    if (this.x >= this.homeX + this.patrolSpanX) { this.patrolDirX = -1; }
    if (this.chompCooldownSec <= 0 && this.isPreyInJawZone(sharky)) {
      this.chompTimerSec = 0.58;
      this.chompCooldownSec = 2.6;
    }
    let mult = 1.0;
    if (this.chompTimerSec > 0) { mult = 1.3; }
    return { ax: this.patrolDirX * this.baseAccel * mult, ay: Math.max(-200, Math.min(200, (this.homeY - this.y) * 4.2)) };
  }

  /**
   * Advances chomp timers, flow-coupled shark patrol, bounds, facing, and animation.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {Character|null} [sharky=null] - Playable Sharky target.
   * @returns {void}
   */
  updateEnemy(flowField, barriers, dtSec, sharky = null) {
    if (!this.canUpdateCreature(flowField, barriers)) { return; }
    this.cycleTime += dtSec;
    this.chompTimerSec = Math.max(0, this.chompTimerSec - dtSec);
    this.chompCooldownSec = Math.max(0, this.chompCooldownSec - dtSec);
    const drive = this.computeSharkAccel(sharky);
    this.stepFlowPhysics(drive.ax, drive.ay, flowField, barriers, dtSec);
    this.clampToWaterBounds();
    this.alignHeadingToVelocity();
    if (!this.isStunned()) { this.updateCreatureAnimation(dtSec * 60); }
  }

  /**
   * Plays heavy jaw chomp frames during active bite or steady swim loop otherwise.
   * @param {number} scale - Normalized 60-FPS delta scale.
   * @returns {void}
   */
  updateCreatureAnimation(scale) {
    if (this.chompTimerSec > 0) { this.playAnimation(this.IMAGES_BITE, scale, 6); return; }
    this.playAnimation(this.IMAGES_SWIM, scale, 8);
  }

  /**
   * Reverses horizontal patrol direction when bouncing off a rock barrier.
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
