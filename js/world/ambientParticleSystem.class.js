/**
 * Deterministic underwater ambient and effect particle system extending DrawableObject.
 */
class AmbientParticleSystem extends DrawableObject {
  worldWidth = 8192;
  ambientParticles = [];
  effectParticles = [];
  ambientCount = 72;

  /**
   * Initializes the deterministic ambient particle pool across the underwater level.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} worldWidth - Playable world width in design pixels.
   */
  constructor(canvas, worldWidth) {
    super(canvas);
    this.worldWidth = worldWidth;
    this.initAmbientPool();
  }

  /**
   * Populates deterministic suspended particles using index, modulo, and trigonometry.
   * @returns {void}
   */
  initAmbientPool() {
    for (let i = 0; i < this.ambientCount; i++) {
      this.ambientParticles.push(this.createAmbientParticle(i));
    }
  }

  /**
   * Creates one deterministic ambient particle descriptor from its pool index.
   * @param {number} index - Particle index in pool.
   * @returns {Object} Ambient particle state.
   */
  createAmbientParticle(index) {
    const normX = ((index * 173 + 29) % this.ambientCount) / this.ambientCount;
    const normY = ((index * 43 + 11) % 37) / 37;
    const x = normX * this.worldWidth;
    const y = 70 + normY * (this.canvasHeight - 190);
    return { x: x, y: y, prevX: x, prevY: y, vx: 0, vy: 0, radius: 2 + (index % 4) * 1.1, alpha: 0.24 + (index % 5) * 0.08 };
  }

  /**
   * Creates one timed effect particle descriptor with velocity in px/s and zeroed age snapshot.
   * @param {string} kind - Particle visual kind (sand, surface, barrier, dash).
   * @param {number} x - Start X coordinate.
   * @param {number} y - Start Y coordinate.
   * @param {number} vx - Initial horizontal velocity in px per 60-FPS frame.
   * @param {number} vy - Initial vertical velocity in px per 60-FPS frame.
   * @param {number} radius - Initial particle radius.
   * @param {number} lifeSec - Total lifetime in seconds.
   * @returns {Object} Effect particle descriptor.
   */
  createEffectParticle(kind, x, y, vx, vy, radius, lifeSec) {
    return { kind: kind, x: x, y: y, prevX: x, prevY: y, vx: vx * 85, vy: vy * 85, radius: radius, ageSec: 0, prevAgeSec: 0, lifeSec: lifeSec };
  }

  /**
   * Captures previous particle positions and effect ages before a fixed simulation step.
   * @returns {void}
   */
  saveRenderSnapshot() {
    for (let i = 0; i < this.ambientParticles.length; i++) {
      this.ambientParticles[i].prevX = this.ambientParticles[i].x;
      this.ambientParticles[i].prevY = this.ambientParticles[i].y;
    }
    for (let i = 0; i < this.effectParticles.length; i++) {
      this.effectParticles[i].prevX = this.effectParticles[i].x;
      this.effectParticles[i].prevY = this.effectParticles[i].y;
      this.effectParticles[i].prevAgeSec = this.effectParticles[i].ageSec;
    }
  }

  /**
   * Spawns golden sand cloud particles along the sea floor.
   * @param {number} x - Contact world X coordinate.
   * @param {number} y - Contact world Y coordinate.
   * @returns {void}
   */
  spawnSandCloud(x, y) {
    for (let i = 0; i < 9; i++) {
      const vx = (i - 4) * 0.83;
      const vy = -1.4 - (i % 3) * 0.55;
      const px = x + (i - 4) * 10;
      const py = y - (i % 3) * 6;
      this.effectParticles.push(this.createEffectParticle("sand", px, py, vx, vy, 6 + (i % 4) * 3, 0.65));
    }
  }

  /**
   * Spawns expanding water-surface ripple rings at the top waterline.
   * @param {number} x - Contact world X coordinate.
   * @param {number} y - Surface world Y coordinate.
   * @returns {void}
   */
  spawnSurfaceRipple(x, y) {
    for (let i = 0; i < 2; i++) {
      const p = this.createEffectParticle("surface", x, y + 10, 0, 0, 14 + i * 16, 0.62);
      p.ageSec = i * 0.08;
      p.prevAgeSec = i * 0.08;
      this.effectParticles.push(p);
    }
  }

  /**
   * Spawns a burst of air bubbles upon barrier collision.
   * @param {number} x - Contact world X coordinate.
   * @param {number} y - Contact world Y coordinate.
   * @param {number} normalX - Horizontal rebound normal (-1 or 1).
   * @returns {void}
   */
  spawnBarrierBurst(x, y, normalX) {
    const dir = normalX || 1;
    for (let i = 0; i < 10; i++) {
      const vx = dir * (1.8 + (i % 3) * 0.9);
      const vy = -1.6 - (i % 4) * 0.65;
      const py = y + (i - 4.5) * 9;
      this.effectParticles.push(this.createEffectParticle("barrier", x + dir * 12, py, vx, vy, 5 + (i % 4) * 2.5, 0.55));
    }
  }

  /**
   * Spawns a trailing bubble wake during a player dash impulse.
   * @param {number} x - Sharkie center X coordinate.
   * @param {number} y - Sharkie center Y coordinate.
   * @param {number} facingSign - Movement direction sign (-1 or 1).
   * @returns {void}
   */
  spawnDashTrail(x, y, facingSign) {
    for (let i = 0; i < 6; i++) {
      const px = x - facingSign * (18 + i * 12);
      const py = y + Math.sin(i * 1.4) * 14;
      const vx = -facingSign * (1.2 + (i % 3) * 0.6);
      const vy = -0.9 - (i % 2) * 0.5;
      this.effectParticles.push(this.createEffectParticle("dash", px, py, vx, vy, 5 + (i % 3) * 2.4, 0.46));
    }
  }

  /**
   * Updates ambient flow particles and active flow-coupled timed effect particles over dtSec.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} [dtSec=1/60] - Fixed simulation step in seconds.
   * @returns {void}
   */
  update(flowField, barriers, dtSec = 1 / 60) {
    this.updateAmbientPool(flowField, barriers, dtSec);
    this.updateEffectPool(flowField, barriers, dtSec);
  }

  /**
   * Advances ambient particles via Euler-drag integration in FlowField and wraps bounds.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateAmbientPool(flowField, barriers, dtSec) {
    for (let i = 0; i < this.ambientParticles.length; i++) {
      const p = this.ambientParticles[i];
      const flow = flowField.sampleAccelAt(p.x, p.y, barriers);
      p.vx = p.vx + (flow.asx - 2.2 * p.vx) * dtSec;
      p.vy = p.vy + (flow.asy - 2.2 * p.vy) * dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      this.wrapAmbientParticle(p);
    }
  }

  /**
   * Wraps an ambient particle cleanly and syncs prev coordinates to prevent streak artifacts.
   * @param {Object} p - Ambient particle state.
   * @returns {void}
   */
  wrapAmbientParticle(p) {
    if (p.x < 0) { p.x += this.worldWidth; p.prevX = p.x; }
    else if (p.x > this.worldWidth) { p.x -= this.worldWidth; p.prevX = p.x; }
    const maxY = this.canvasHeight - 130;
    if (p.y < 55) { p.y = maxY - 2; p.prevY = p.y; }
    else if (p.y > maxY) { p.y = 57; p.prevY = p.y; }
  }

  /**
   * Evaluates C1 smoothstep fade within a 1D interval [minEdge, maxEdge] over a margin width.
   * @param {number} val - Coordinate value.
   * @param {number} minEdge - Lower wrap boundary.
   * @param {number} maxEdge - Upper wrap boundary.
   * @param {number} margin - Fade transition width in pixels.
   * @returns {number} Smooth 1D edge fade in [0, 1].
   */
  computeAxisFade(val, minEdge, maxEdge, margin) {
    const lowU = Math.max(0, Math.min(1, (val - minEdge) / margin));
    const highU = Math.max(0, Math.min(1, (maxEdge - val) / margin));
    return Math.min(lowU * lowU * (3 - 2 * lowU), highU * highU * (3 - 2 * highU));
  }

  /**
   * Computes C1-smooth 2D edge fade reaching exact 0 at horizontal and vertical wrap borders.
   * @param {number} x - World X coordinate (or Y if single argument passed).
   * @param {number} [y] - World Y coordinate.
   * @returns {number} Smooth 2D alpha multiplier in [0, 1].
   */
  computeEdgeFade(x, y) {
    let px = x;
    let py = y;
    if (typeof py !== "number") {
      py = x;
      px = 640;
    }
    const fadeX = this.computeAxisFade(px, 0, this.worldWidth, 90);
    const fadeY = this.computeAxisFade(py, 55, this.canvasHeight - 130, 65);
    return Math.min(fadeX, fadeY);
  }

  /**
   * Advances timed effect particles with FlowField drift and removes expired entries.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateEffectPool(flowField, barriers, dtSec) {
    const active = [];
    for (let i = 0; i < this.effectParticles.length; i++) {
      const p = this.effectParticles[i];
      this.stepSingleEffect(p, flowField, barriers, dtSec);
      if (p.ageSec < p.lifeSec) {
        active.push(p);
      }
    }
    this.effectParticles = active;
  }

  /**
   * Integrates one timed effect particle with Euler drag and FlowField acceleration in px/s.
   * @param {Object} p - Effect particle state.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepSingleEffect(p, flowField, barriers, dtSec) {
    p.ageSec += dtSec;
    if (p.kind === "surface") { return; }
    const flow = flowField.sampleAccelAt(p.x, p.y, barriers);
    p.vx = p.vx + (0.55 * flow.asx - 1.8 * p.vx) * dtSec;
    p.vy = p.vy + (0.55 * flow.asy - 1.8 * p.vy) * dtSec;
    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
  }

  /**
   * Checks whether a world X coordinate with horizontal radius intersects the active viewport.
   * @param {number} worldX - Interpolated world X position.
   * @param {number} margin - Particle visual horizontal radius in pixels.
   * @param {number|null} camX - Active camera X offset, or null when unculled.
   * @returns {boolean} True when visible inside [0, canvasWidth].
   */
  isWorldSpanVisible(worldX, margin, camX) {
    if (typeof camX !== "number") { return true; }
    const screenX = worldX + camX;
    return screenX + margin > 0 && screenX - margin < DrawableObject.viewportWidth;
  }

  /**
   * Renders particles at full step completion (alpha = 1).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number|null} [camX=null] - Optional camera X offset for viewport culling.
   * @returns {void}
   */
  draw(ctx, camX = null) {
    this.drawInterpolated(ctx, 1, camX);
  }

  /**
   * Renders visible ambient and timed effect particles using zero-GC constant styles.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @param {number|null} [camX=null] - Optional camera X offset for viewport culling.
   * @returns {void}
   */
  drawInterpolated(ctx, alpha = 1, camX = null) {
    ctx.save();
    ctx.fillStyle = "#e1faff";
    for (let i = 0; i < this.ambientParticles.length; i++) {
      this.drawAmbientDot(ctx, this.ambientParticles[i], alpha, camX);
    }
    for (let i = 0; i < this.effectParticles.length; i++) {
      this.drawEffectParticle(ctx, this.effectParticles[i], alpha, camX);
    }
    ctx.restore();
  }

  /**
   * Draws a single visible suspended water particle using globalAlpha without string allocation.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} p - Ambient particle state.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @param {number|null} camX - Active camera X offset or null.
   * @returns {void}
   */
  drawAmbientDot(ctx, p, alpha, camX) {
    const rx = p.prevX + (p.x - p.prevX) * alpha;
    if (!this.isWorldSpanVisible(rx, p.radius, camX)) { return; }
    const ry = p.prevY + (p.y - p.prevY) * alpha;
    const fade = this.computeEdgeFade(rx, ry);
    if (fade <= 0) { return; }
    ctx.globalAlpha = p.alpha * fade;
    ctx.beginPath();
    ctx.arc(rx, ry, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Dispatches drawing of one visible effect particle with interpolated position and age.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} p - Effect particle state.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @param {number|null} camX - Active camera X offset or null.
   * @returns {void}
   */
  drawEffectParticle(ctx, p, alpha, camX) {
    const rx = p.prevX + (p.x - p.prevX) * alpha;
    if (!this.isWorldSpanVisible(rx, p.radius + 72, camX)) { return; }
    const ry = p.prevY + (p.y - p.prevY) * alpha;
    const interpAge = p.prevAgeSec + (p.ageSec - p.prevAgeSec) * alpha;
    const progress = Math.min(1, Math.max(0, interpAge / p.lifeSec));
    const opacity = Math.max(0, 1 - progress);
    if (p.kind === "surface") {
      this.drawSurfaceRing(ctx, rx, ry, p.radius, progress, opacity);
      return;
    }
    this.drawTimedBubbleOrSand(ctx, p.kind, rx, ry, p.radius, progress, opacity);
  }

  /**
   * Draws an expanding elliptical surface wave ring using constant hex stroke and globalAlpha.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} rx - Interpolated X position.
   * @param {number} ry - Interpolated Y position.
   * @param {number} baseRadius - Initial ring radius.
   * @param {number} progress - Interpolated normalized lifetime [0, 1].
   * @param {number} opacity - Fading opacity value.
   * @returns {void}
   */
  drawSurfaceRing(ctx, rx, ry, baseRadius, progress, opacity) {
    ctx.strokeStyle = "#e1fcff";
    ctx.globalAlpha = opacity;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(rx, ry, baseRadius + progress * 68, 8 + progress * 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  /**
   * Draws a golden sand puff or crisp air bubble using constant hex colors and globalAlpha.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {string} kind - Effect kind (sand, barrier, dash).
   * @param {number} rx - Interpolated X position.
   * @param {number} ry - Interpolated Y position.
   * @param {number} baseRadius - Initial particle radius.
   * @param {number} progress - Interpolated normalized lifetime [0, 1].
   * @param {number} opacity - Fading opacity value.
   * @returns {void}
   */
  drawTimedBubbleOrSand(ctx, kind, rx, ry, baseRadius, progress, opacity) {
    ctx.beginPath();
    ctx.arc(rx, ry, baseRadius * (1 + progress * 0.45), 0, Math.PI * 2);
    if (kind === "sand") {
      ctx.fillStyle = "#ffd676"; ctx.globalAlpha = opacity * 0.8; ctx.fill();
      return;
    }
    ctx.fillStyle = "#c6f6ff"; ctx.globalAlpha = opacity * 0.45; ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.globalAlpha = opacity * 0.9;
    ctx.lineWidth = 2; ctx.stroke();
  }
}
