/**
 * Base flow-coupled collectible extending DrawableObject with 2D current sway and interpolation.
 */
class CollectibleItem extends DrawableObject {
  homeX = 0;
  homeY = 0;
  prevX = 0;
  prevY = 0;
  flowPhase = 0;
  swayAmpX = 26;
  swayAmpY = 16;
  flutterAmpX = 5;
  flutterAmpY = 4;

  /**
   * Initializes collectible world anchor, previous-frame snapshots, and flow phase.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} x - Initial world X anchor coordinate.
   * @param {number} y - Initial world Y anchor coordinate.
   * @param {number} [phaseIndex=0] - Deterministic phase seed index.
   */
  constructor(canvas, x, y, phaseIndex = 0) {
    super(canvas);
    this.setAnchorPosition(x, y, phaseIndex);
  }

  /**
   * Sets anchor position, current position, interpolation snapshots, and phase offset.
   * @param {number} x - World X anchor coordinate.
   * @param {number} y - World Y anchor coordinate.
   * @param {number} phaseIndex - Deterministic phase seed index.
   * @returns {void}
   */
  setAnchorPosition(x, y, phaseIndex) {
    this.x = x;
    this.y = y;
    this.homeX = x;
    this.homeY = y;
    this.prevX = x;
    this.prevY = y;
    this.flowPhase = phaseIndex * 0.85;
  }

  /**
   * Captures current world coordinates before a fixed simulation step for interpolation.
   * @returns {void}
   */
  saveRenderSnapshot() {
    this.prevX = this.x;
    this.prevY = this.y;
  }

  /**
   * Displaces the collectible horizontally and vertically with FlowField and local damping.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {boolean} [reducedMotion=false] - True to lock item at rest on anchor.
   * @returns {void}
   */
  applyFlowMotion(flowField, barriers, reducedMotion = false) {
    if (reducedMotion || !flowField) {
      this.x = this.homeX;
      this.y = this.homeY;
      return;
    }
    const t = flowField.timeSec;
    const damp = flowField.getDampingAt(this.homeX + this.width * 0.5, this.homeY + this.height * 0.5, barriers);
    const dx = flowField.computeFlowPulse(t + this.homeX * 0.00045) * this.swayAmpX + Math.sin(t * 1.65 + this.flowPhase) * this.flutterAmpX;
    const dy = flowField.computeFlowPulse(t + this.homeY * 0.0007 + 1.5707963) * this.swayAmpY + Math.cos(t * 1.95 + this.flowPhase * 1.3) * this.flutterAmpY;
    this.x = this.homeX + dx * damp;
    this.y = this.homeY + dy * damp;
  }

  /**
   * Checks whether the interpolated collectible sprite intersects the active viewport.
   * @param {number} cameraX - Active camera X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {boolean} True when visible inside the viewport.
   */
  isVisibleInViewport(cameraX, alpha = 1) {
    const rx = this.prevX + (this.x - this.prevX) * alpha;
    const sx = rx + cameraX;
    return sx + this.width > 0 && sx < DrawableObject.viewportWidth;
  }

  /**
   * Draws this collectible at its sub-frame linearly interpolated position.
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
    super.draw(ctx);
    this.x = savedX;
    this.y = savedY;
  }

  /**
   * Advances both 2D flow motion and frame animation for one simulation step.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {boolean} [reducedMotion=false] - True when prefers-reduced-motion locks motion.
   * @returns {void}
   */
  updateItem(flowField, barriers, dtSec, reducedMotion = false) {
    this.applyFlowMotion(flowField, barriers, reducedMotion);
    this.updateAnimation(dtSec, reducedMotion);
  }

  /**
   * Computes the world-space center and inscribed collision radius of this collectible.
   * @returns {{cx: number, cy: number, radius: number}} Circle collision bounds.
   */
  getCollisionCircle() {
    const left = this.x + this.offset.left;
    const right = this.x + this.width - this.offset.right;
    const top = this.y + this.offset.top;
    const bottom = this.y + this.height - this.offset.bottom;
    const cx = (left + right) * 0.5;
    const cy = (top + bottom) * 0.5;
    const radius = Math.min(right - left, bottom - top) * 0.5;
    return { cx: cx, cy: cy, radius: radius };
  }

  /**
   * Base animation hook overridden by subclasses that loop sprites.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {boolean} [reducedMotion=false] - True when animation is frozen.
   * @returns {void}
   */
  updateAnimation(dtSec, reducedMotion = false) {
    if (dtSec < 0 || reducedMotion) { return; }
  }
}
