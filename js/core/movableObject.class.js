/**
 * Universal physics-enabled entity extending DrawableObject with Euler drag, flow drift, and AABB hitboxes.
 */
class MovableObject extends DrawableObject {
  speed = 0;
  vx = 0;
  vy = 0;
  ax = 0;
  ay = 0;
  prevX = 0;
  prevY = 0;
  driftFactor = 0.45;
  dragCoefficient = 3.6;
  lastScalarProduct = 0;
  lastFlowRelation = "neutral";
  otherDirection = false;

  /**
   * Initializes canvas metrics and floor baseline via DrawableObject.
   * @param {HTMLCanvasElement|Object} canvas - Game canvas or design dimension object.
   */
  constructor(canvas) {
    super(canvas);
  }

  /**
   * Returns the specified drift factor for a marine creature profile.
   * @param {string} creatureType - Profile key (jellyfish, school, puffer, pufferPuffed, sharky, predator, urchin).
   * @returns {number} Creature flow drift factor in [0.0, 0.95].
   */
  getCreatureDriftFactor(creatureType) {
    if (creatureType === "jellyfish") { return 0.95; }
    if (creatureType === "school") { return 0.75; }
    if (creatureType === "puffer") { return 0.6; }
    if (creatureType === "pufferPuffed") { return 0.8; }
    if (creatureType === "sharky") { return 0.45; }
    if (creatureType === "predator") { return 0.15; }
    if (creatureType === "urchin") { return 0.0; }
    return 0.45;
  }

  /**
   * Applies the creature drift profile onto this entity.
   * @param {string} creatureType - Profile key (jellyfish, school, sharky, predator, urchin).
   * @returns {void}
   */
  applyCreatureProfile(creatureType) {
    this.driftFactor = this.getCreatureDriftFactor(creatureType);
  }

  /**
   * Computes scalar dot product S between entity acceleration and flow acceleration.
   * @param {number} aCharX - Entity drive acceleration X (px/s^2).
   * @param {number} aCharY - Entity drive acceleration Y (px/s^2).
   * @param {number} aStreamX - Flow acceleration X (px/s^2).
   * @param {number} aStreamY - Flow acceleration Y (px/s^2).
   * @returns {number} Scalar product S.
   */
  computeScalarProduct(aCharX, aCharY, aStreamX, aStreamY) {
    return aCharX * aStreamX + aCharY * aStreamY;
  }

  /**
   * Classifies flow interaction via scalar product sign (tailwind vs headwind/oblique).
   * @param {number} aCharX - Entity drive acceleration X (px/s^2).
   * @param {number} aCharY - Entity drive acceleration Y (px/s^2).
   * @param {number} aStreamX - Flow acceleration X (px/s^2).
   * @param {number} aStreamY - Flow acceleration Y (px/s^2).
   * @returns {string} One of neutral, tailwind, or headwind.
   */
  classifyFlowRelation(aCharX, aCharY, aStreamX, aStreamY) {
    this.lastScalarProduct = this.computeScalarProduct(aCharX, aCharY, aStreamX, aStreamY);
    if (aCharX === 0 && aCharY === 0) {
      this.lastFlowRelation = "neutral";
      return this.lastFlowRelation;
    }
    if (this.lastScalarProduct > 0) {
      this.lastFlowRelation = "tailwind";
      return this.lastFlowRelation;
    }
    this.lastFlowRelation = "headwind";
    return this.lastFlowRelation;
  }

  /**
   * Evaluates net acceleration from drive force and drift-scaled flow force.
   * @param {number} aCharX - Entity drive acceleration X (px/s^2).
   * @param {number} aCharY - Entity drive acceleration Y (px/s^2).
   * @param {number} aStreamX - Flow acceleration X (px/s^2).
   * @param {number} aStreamY - Flow acceleration Y (px/s^2).
   * @returns {{ax: number, ay: number, aDriftX: number, aDriftY: number}} Net acceleration components.
   */
  computeNetAcceleration(aCharX, aCharY, aStreamX, aStreamY) {
    this.classifyFlowRelation(aCharX, aCharY, aStreamX, aStreamY);
    const aDriftX = this.driftFactor * aStreamX;
    const aDriftY = this.driftFactor * aStreamY;
    this.ax = aCharX + aDriftX;
    this.ay = aCharY + aDriftY;
    return { ax: this.ax, ay: this.ay, aDriftX: aDriftX, aDriftY: aDriftY };
  }

  /**
   * Integrates velocity and position with linear drag k using Euler over dtSec.
   * @param {number} aNettoX - Net horizontal acceleration (px/s^2).
   * @param {number} aNettoY - Net vertical acceleration (px/s^2).
   * @param {number} dtSec - Fixed simulation time step in seconds.
   * @returns {void}
   */
  integrateEulerWithDrag(aNettoX, aNettoY, dtSec) {
    const v0x = this.vx;
    const v0y = this.vy;
    this.vx = v0x + (aNettoX - this.dragCoefficient * v0x) * dtSec;
    this.vy = v0y + (aNettoY - this.dragCoefficient * v0y) * dtSec;
    this.x = this.x + this.vx * dtSec;
    this.y = this.y + this.vy * dtSec;
  }

  /**
   * Returns resultant velocity vector R = (vx, vy) and magnitude sqrt(vx^2 + vy^2).
   * @returns {{vx: number, vy: number, magnitude: number}} Velocity vector and speed.
   */
  getResultantVelocity() {
    return { vx: this.vx, vy: this.vy, magnitude: Math.hypot(this.vx, this.vy) };
  }

  /**
   * Samples FlowField at center coordinates and steps net Euler-drag physics.
   * @param {number} aCharX - Entity drive acceleration X (px/s^2).
   * @param {number} aCharY - Entity drive acceleration Y (px/s^2).
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {{asx: number, asy: number, damping: number}} Sampled flow state.
   */
  stepFlowPhysics(aCharX, aCharY, flowField, barriers, dtSec) {
    const cx = this.x + this.width * 0.5;
    const cy = this.y + this.height * 0.5;
    const sample = flowField.sampleAccelAt(cx, cy, barriers);
    const net = this.computeNetAcceleration(aCharX, aCharY, sample.asx, sample.asy);
    this.integrateEulerWithDrag(net.ax, net.ay, dtSec);
    return sample;
  }

  /**
   * Updates sprite facing direction from horizontal velocity when moving significantly.
   * @returns {void}
   */
  alignHeadingToVelocity() {
    if (this.vx < -8) {
      this.otherDirection = true;
    } else if (this.vx > 8) {
      this.otherDirection = false;
    }
  }

  /**
   * Advances all creatures of a colony synchronously in the shared FlowField.
   * @param {Array<MovableObject>} members - Colony member instances.
   * @param {FlowField} flowField - Shared underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} steerX - Shared horizontal steering acceleration (px/s^2).
   * @param {number} steerY - Shared vertical steering acceleration (px/s^2).
   * @returns {void}
   */
  static stepColony(members, flowField, barriers, dtSec, steerX, steerY) {
    for (let i = 0; i < members.length; i++) {
      members[i].stepFlowPhysics(steerX, steerY, flowField, barriers, dtSec);
      members[i].alignHeadingToVelocity();
    }
  }

  /**
   * Computes the offset-adjusted axis-aligned bounding box of this entity.
   * @returns {{left: number, right: number, top: number, bottom: number}} World hitbox bounds.
   */
  getHitboxBounds() {
    return {
      left: this.x + this.offset.left,
      right: this.x + this.width - this.offset.right,
      top: this.y + this.offset.top,
      bottom: this.y + this.height - this.offset.bottom,
    };
  }

  /**
   * Tests whether two axis-aligned bounding boxes intersect.
   * @param {{left: number, right: number, top: number, bottom: number}} boxA - First hitbox.
   * @param {{left: number, right: number, top: number, bottom: number}} boxB - Second hitbox.
   * @returns {boolean} True when both boxes overlap.
   */
  isBoxColliding(boxA, boxB) {
    if (boxA.right < boxB.left || boxA.left > boxB.right) {
      return false;
    }
    if (boxA.bottom < boxB.top || boxA.top > boxB.bottom) {
      return false;
    }
    return true;
  }

  /**
   * Evaluates full AABB hitbox intersection against another entity.
   * @param {DrawableObject} obj - Target collidable entity.
   * @returns {boolean} True when hitboxes intersect.
   */
  isColliding(obj) {
    const boxA = this.getHitboxBounds();
    const boxB = {
      left: obj.x + obj.offset.left,
      right: obj.x + obj.width - obj.offset.right,
      top: obj.y + obj.offset.top,
      bottom: obj.y + obj.height - obj.offset.bottom,
    };
    return this.isBoxColliding(boxA, boxB);
  }

  /**
   * Renders the entity sprite, mirroring horizontally when facing the opposite direction.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    if (!this.isImageLoaded()) {
      return;
    }
    if (this.otherDirection) {
      this.setMirrorEffect(ctx);
    } else {
      super.draw(ctx);
    }
  }

  /**
   * Captures current world coordinates before a fixed simulation step for sub-frame interpolation.
   * @returns {void}
   */
  saveRenderSnapshot() {
    this.prevX = this.x;
    this.prevY = this.y;
  }

  /**
   * Renders the entity at its linearly interpolated position between previous and current fixed steps.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawInterpolated(ctx, alpha = 1) {
    if (!this.isImageLoaded()) { return; }
    const savedX = this.x;
    const savedY = this.y;
    this.x = this.prevX + (savedX - this.prevX) * alpha;
    this.y = this.prevY + (savedY - this.prevY) * alpha;
    this.draw(ctx);
    this.x = savedX;
    this.y = savedY;
  }

  /**
   * Draws the entity sprite flipped horizontally using the 1:1 pre-baked surface.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  setMirrorEffect(ctx) {
    const destW = Math.round(this.width);
    const destH = Math.round(this.height);
    const surface = this.getOrBakeSurface(destW, destH);
    ctx.save();
    ctx.translate(destW, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(surface, -this.x, this.y, destW, destH);
    ctx.restore();
  }
}
