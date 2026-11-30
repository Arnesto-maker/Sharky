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
    const minY = this.surfaceY + 40;
    const maxY = this.sandLineY - this.height - 30;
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
    return sx + this.width > 0 && sx < this.canvasWidth;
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
}
