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
      this.applyCreatureProfile("school");
      this.setCascadedSpeed(0.3);
      return;
    }
    this.width = 146;
    this.height = 120;
    this.updatePuffState();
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
    const aCharX = this.patrolDirX * this.baseAccel;
    const aCharY = Math.max(-240, Math.min(240, (this.homeY - this.y) * 4.5));
    this.stepFlowPhysics(aCharX, aCharY, flowField, barriers, dtSec);
    this.clampToWaterBounds();
    this.alignHeadingToVelocity();
    this.updateStateAnimation(dtSec * 60);
  }

  /**
   * Clamps colony member and advances swim animation after MovableObject.stepColony.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateColonyPostStep(dtSec) {
    this.clampToWaterBounds();
    this.playAnimation(this.IMAGES_SWIM, dtSec * 60, 8);
  }
}
