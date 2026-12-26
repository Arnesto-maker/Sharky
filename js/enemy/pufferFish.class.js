/**
 * Pufferfish enemy extending Enemy with 8.5s puff cycle, drift shift, and colony mode.
 */
class PufferFish extends Enemy {
  color = "green";
  isColonyMember = false;
  patrolDirX = -1;
  patrolSpanX = 360;
  stateName = "swim";
  IMAGES_SWIM = [];
  IMAGES_INFLATE = [];
  IMAGES_PUFFED = [];
  IMAGES_DEFLATE = [];

  /**
   * Initializes pufferfish size, color sprites, solo/colony profile, and patrol config.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} config - Color, colony flag, patrol span, and spawn config.
   */
  constructor(canvas, config = {}) {
    super(canvas, config);
    this.color = config.color || "green";
    this.isColonyMember = Boolean(config.isColonyMember);
    this.patrolSpanX = config.patrolSpanX || 360;
    this.applyDimensionsAndProfile();
    this.initSprites();
  }

  /**
   * Sets solo or colony dimensions, initial drift profile, and cascaded speed ratio.
   * @returns {void}
   */
  applyDimensionsAndProfile() {
    if (this.isColonyMember) {
      this.width = 112;
      this.height = 92;
      this.affinityType = "NORMAL";
      this.mass = 0.85;
      this.collisionRadius = 38;
      this.applyCreatureProfile("school");
      this.setCascadedSpeed(0.3);
      this.applyCombatProfile("standard_fish", 40, 15, 12, 15, 1.5);
      return;
    }
    this.initSoloPufferProfile();
  }

  /**
   * Configures solo toxic pufferfish dimensions, mass, poison affinity, and puff cycle.
   * @returns {void}
   */
  initSoloPufferProfile() {
    this.width = 146;
    this.height = 120;
    this.affinityType = "POISON";
    this.mass = 1.6;
    this.collisionRadius = 54;
    this.spikedStateBlocksDashRam = true;
    this.applyCombatProfile("pufferfish", 120, 35, 30, 45, 1.0);
    this.updatePuffState();
  }

  /**
   * Returns true while a solo pufferfish is inflated with spikes (blocks dash ramming).
   * @returns {boolean} True when spikes are extended.
   */
  isSpiked() {
    return !this.isColonyMember && (this.stateName === "puffed" || this.stateName === "inflate");
  }

  /**
   * Returns the three original pufferfish death sprites (<color>/die/1..3.png) for the death phase.
   * @returns {Array<string>} Ordered list of death sprite paths.
   */
  getDeathSpritePaths() {
    const base = "assets/enemies/puffer-fish/" + this.color + "/die/";
    return this.loadSpriteRange(base, 1, 3);
  }

  /**
   * Preloads swim, transition, and bubble-swim sprites and builds deflate order.
   * @returns {void}
   */
  initSprites() {
    const base = "assets/enemies/puffer-fish/" + this.color + "/";
    this.IMAGES_SWIM = this.loadSpriteRange(base + "swim/", 1, 5);
    this.IMAGES_INFLATE = this.loadSpriteRange(base + "transition/", 1, 5);
    this.IMAGES_PUFFED = this.loadSpriteRange(base + "bubble-swim/", 1, 5);
    this.IMAGES_DEFLATE = this.buildReverseList(this.IMAGES_INFLATE);
    this.loadImages(this.IMAGES_SWIM);
    this.loadImages(this.IMAGES_INFLATE);
    this.loadImages(this.IMAGES_PUFFED);
    this.loadImages(this.getDeathSpritePaths());
    this.img = this.imageCache[this.IMAGES_SWIM[0]];
  }

  /**
   * Builds a reversed copy of an animation path list without array helpers.
   * @param {Array<string>} list - Source sprite path list.
   * @returns {Array<string>} Reversed sprite path list.
   */
  buildReverseList(list) {
    const out = [];
    for (let i = list.length - 1; i >= 0; i--) {
      out.push(list[i]);
    }
    return out;
  }

  /**
   * Updates solo pufferfish state, drift factor (0.60/0.80), and speed over 8.5s cycle.
   * @returns {void}
   */
  updatePuffState() {
    const t = ((this.cycleTime % 8.5) + 8.5) % 8.5;
    if (t < 5.0) {
      this.applySwimState("swim", "puffer", 0.35);
    } else if (t < 5.5) {
      this.applySwimState("inflate", "pufferPuffed", 0.18);
    } else if (t < 8.0) {
      this.applySwimState("puffed", "pufferPuffed", 0.18);
    } else {
      this.applySwimState("deflate", "puffer", 0.35);
    }
  }

  /**
   * Applies logical puff state name, creature drift profile, and cascaded speed ratio.
   * @param {string} stateName - Active animation state key.
   * @param {string} profile - MovableObject drift profile key.
   * @param {number} ratio - Cascaded speed ratio relative to Sharky.
   * @returns {void}
   */
  applySwimState(stateName, profile, ratio) {
    this.stateName = stateName;
    this.applyCreatureProfile(profile);
    this.setCascadedSpeed(ratio);
  }

  /**
   * Mirrors left-native pufferfish sprite when swimming rightward.
   * @returns {void}
   */
  alignHeadingToVelocity() {
    if (this.vx > 8) {
      this.otherDirection = true;
    } else if (this.vx < -8) {
      this.otherDirection = false;
    }
  }

  /**
   * Reverses horizontal patrol direction when crossing homeX plus/minus patrolSpanX.
   * @returns {void}
   */
  updatePatrolDirectionX() {
    if (this.x <= this.homeX - this.patrolSpanX) { this.patrolDirX = 1; }
    if (this.x >= this.homeX + this.patrolSpanX) { this.patrolDirX = -1; }
  }

  /**
   * Plays the sprite sequence matching the active puff state.
   * @param {number} scale - Normalized 60-FPS delta scale.
   * @returns {void}
   */
  updateStateAnimation(scale) {
    if (this.stateName === "inflate") {
      this.playAnimation(this.IMAGES_INFLATE, scale, 6);
    } else if (this.stateName === "puffed") {
      this.playAnimation(this.IMAGES_PUFFED, scale, 8);
    } else if (this.stateName === "deflate") {
      this.playAnimation(this.IMAGES_DEFLATE, scale, 6);
    } else {
      this.playAnimation(this.IMAGES_SWIM, scale, 8);
    }
  }

  /**
   * Computes active patrol propulsion vector, returning zero while stunned.
   * @returns {{ax: number, ay: number}} Patrol propulsion acceleration.
   */
  computeDriveAccel() {
    if (this.isStunned()) {
      return { ax: 0, ay: 0 };
    }
    return {
      ax: this.patrolDirX * this.baseAccel,
      ay: Math.max(-240, Math.min(240, (this.homeY - this.y) * 4.5)),
    };
  }

  /**
   * Advances solo pufferfish puff cycle, flow physics, bounds, facing, and animation.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateEnemy(flowField, barriers, dtSec) {
    this.cycleTime += dtSec;
    this.updatePuffState();
    this.updatePatrolDirectionX();
    const drive = this.computeDriveAccel();
    this.stepFlowPhysics(drive.ax, drive.ay, flowField, barriers, dtSec);
    this.clampToWaterBounds();
    this.alignHeadingToVelocity();
    if (!this.isStunned()) { this.updateStateAnimation(dtSec * 60); }
  }

  /**
   * Clamps colony member and advances swim animation after MovableObject.stepColony.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateColonyPostStep(dtSec) {
    this.clampToWaterBounds();
    if (!this.isStunned()) { this.playAnimation(this.IMAGES_SWIM, dtSec * 60, 8); }
  }

  /**
   * Reverses horizontal patrol direction and updates heading when bouncing off a rock wall.
   * @param {number} nx - Outward barrier unit normal X.
   * @param {number} ny - Outward barrier unit normal Y.
   * @returns {void}
   */
  onBarrierBounce(nx, ny) {
    super.onBarrierBounce(nx, ny);
    if (!this.isColonyMember && Math.abs(nx) >= Math.abs(ny)) {
      if (nx > 0) { this.patrolDirX = 1; }
      else if (nx < 0) { this.patrolDirX = -1; }
    }
    this.alignHeadingToVelocity();
  }
}
