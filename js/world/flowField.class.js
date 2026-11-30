/**
 * Deterministic 2D underwater flow field with bias-free 2-frequency pacing, floor damping, and Euler state.
 */
class FlowField {
  /**
   * Initializes zero-mean Euler flow state, acceleration amplitudes, water drift, and floor bounds.
   */
  constructor() {
    const zeroMeanInit = -(1 / 0.35 + 0.45 / 0.6) / 1.45;
    this.timeSec = 0;
    this.prevTimeSec = 0;
    this.maxAccelX = 960;
    this.maxAccelY = 420;
    this.floorBandTop = 780;
    this.sandLineY = 1095;
    this.vsx = this.maxAccelX * zeroMeanInit;
    this.vsy = this.maxAccelY * zeroMeanInit;
    this.xs = 0; this.ys = 0; this.asx = 0; this.asy = 0;
    this.waterDriftX = 0; this.prevWaterDriftX = 0;
  }

  /**
   * Captures current water drift offset before a fixed step for sub-frame background interpolation.
   * @returns {void}
   */
  saveRenderSnapshot() {
    this.prevWaterDriftX = this.waterDriftX;
    this.prevTimeSec = this.timeSec;
  }

  /**
   * Returns linearly interpolated phase-aligned water background drift X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {number} Interpolated water drift offset in pixels.
   */
  getInterpolatedWaterDriftX(alpha = 1) {
    return this.prevWaterDriftX + (this.waterDriftX - this.prevWaterDriftX) * alpha;
  }

  /**
   * Returns linearly interpolated simulation time in seconds for sub-frame flora pacing.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {number} Interpolated phase time in seconds.
   */
  getInterpolatedTimeSec(alpha = 1) {
    return this.prevTimeSec + (this.timeSec - this.prevTimeSec) * alpha;
  }

  /**
   * Evaluates normalized bias-free two-frequency flow pacing in [-1, +1].
   * @param {number} t - Time or phase parameter in seconds.
   * @returns {number} Normalized pacing value in [-1, +1].
   */
  computeFlowPulse(t) {
    const f1 = Math.sin(0.35 * t);
    const f2 = Math.sin(0.6 * t);
    return (f1 + 0.45 * f2) / 1.45;
  }

  /**
   * Evaluates C1-continuous Hermite smoothstep clamped to [0, 1].
   * @param {number} t - Raw normalized parameter.
   * @returns {number} Smoothly interpolated value in [0, 1].
   */
  smoothstep01(t) {
    const u = Math.max(0, Math.min(1, t));
    return u * u * (3 - 2 * u);
  }

  /**
   * Computes C1-smooth sea-floor damping factor d(y) in [0.25, 1.0].
   * @param {number} worldY - World Y coordinate (+y downward).
   * @returns {number} Floor damping factor in [0.25, 1.0].
   */
  getFloorDamping(worldY) {
    const span = this.sandLineY - this.floorBandTop;
    const smooth = this.smoothstep01((worldY - this.floorBandTop) / span);
    return 1 - 0.75 * smooth;
  }

  /**
   * Evaluates C1-continuous lee-side wind-shadow damping factor from active rock barriers.
   * @param {number} worldX - World X coordinate.
   * @param {number} worldY - World Y coordinate.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {number} Smooth damping factor in [0.25, 1.0].
   */
  getBarrierDampingAt(worldX, worldY, barriers) {
    if (!barriers) {
      return 1;
    }
    let minDamp = 1;
    for (let i = 0; i < barriers.length; i++) {
      const d = barriers[i].getWindShadowDamping(worldX, worldY);
      if (d < minDamp) {
        minDamp = d;
      }
    }
    return minDamp;
  }

  /**
   * Combines floor damping and barrier wind-shadow damping strictly inside [0.25, 1.0].
   * @param {number} worldX - World X coordinate.
   * @param {number} worldY - World Y coordinate.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {number} Effective damping factor in [0.25, 1.0].
   */
  getDampingAt(worldX, worldY, barriers) {
    const floorDamp = this.getFloorDamping(worldY);
    const barrierDamp = this.getBarrierDampingAt(worldX, worldY, barriers);
    return Math.min(floorDamp, barrierDamp);
  }

  /**
   * Advances reference stream state using 60-FPS Euler integration and phase-aligned water drift.
   * @param {number} [dtSec=1/60] - Fixed simulation step in seconds.
   * @returns {void}
   */
  update(dtSec = 1 / 60) {
    const pulse = this.computeFlowPulse(this.timeSec);
    this.asx = this.maxAccelX * pulse;
    this.asy = this.maxAccelY * this.computeFlowPulse(this.timeSec + 1.5707963);
    this.vsx = this.vsx + this.asx * dtSec;
    this.xs = this.xs + this.vsx * dtSec;
    this.vsy = this.vsy + this.asy * dtSec;
    this.ys = this.ys + this.vsy * dtSec;
    this.waterDriftX += pulse * 240 * dtSec;
    this.timeSec += dtSec;
  }

  /**
   * Returns the resultant stream velocity vector and Euclidean magnitude.
   * @returns {{vx: number, vy: number, magnitude: number}} Resultant stream velocity.
   */
  getResultant() {
    return {
      vx: this.vsx,
      vy: this.vsy,
      magnitude: Math.hypot(this.vsx, this.vsy),
    };
  }

  /**
   * Samples damped flow acceleration components (px/s^2) at world coordinates.
   * @param {number} worldX - World X coordinate.
   * @param {number} worldY - World Y coordinate.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {{asx: number, asy: number, damping: number}} Flow acceleration sample.
   */
  sampleAccelAt(worldX, worldY, barriers) {
    const pulseX = this.computeFlowPulse(this.timeSec + worldX * 0.00045);
    const pulseY = this.computeFlowPulse(this.timeSec + worldY * 0.0007 + 1.5707963);
    const damping = this.getDampingAt(worldX, worldY, barriers);
    return {
      asx: pulseX * this.maxAccelX * damping,
      asy: pulseY * this.maxAccelY * damping,
      damping: damping,
    };
  }
}
