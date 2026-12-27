/**
 * Solid underwater rock barrier extending DrawableObject with configurable AABB hitboxes and wind shadow.
 */
class Barrier extends DrawableObject {
  parallaxFactor = 1.0;
  variant = 2;
  windShadowWidth = 420;
  windShadowDamping = 0.25;
  windShadowFeather = 120;
  isHalfDestroyed = false;
  damageStage = 0;
  maxDamageStage = 3;
  isFullyDestroyed = false;
  isDarkTheme = false;
  hitCooldownSec = 0;

  /**
   * Creates a positioned rock barrier from variant PNG 1, 2, or 3.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} config - Barrier placement, variant, size, and hitbox offset configuration.
   */
  constructor(canvas, config) {
    super(canvas);
    this.variant = config.variant;
    this.x = config.x;
    this.y = config.y;
    this.width = config.width;
    this.height = config.height;
    this.applyOffsetConfig(config.offset);
    this.applyWindConfig(config);
    this.loadImage("assets/background/barrier/" + this.variant + ".png");
  }

  /**
   * Applies configurable hitbox offsets without redeclaring inherited offset properties.
   * @param {Object} offsetConfig - Optional top/bottom/left/right offsets.
   * @returns {void}
   */
  applyOffsetConfig(offsetConfig) {
    if (!offsetConfig) {
      return;
    }
    this.offset.top = offsetConfig.top || 0;
    this.offset.bottom = offsetConfig.bottom || 0;
    this.offset.left = offsetConfig.left || 0;
    this.offset.right = offsetConfig.right || 0;
  }

  /**
   * Applies optional wind-shadow width and damping configuration.
   * @param {Object} config - Barrier configuration object.
   * @returns {void}
   */
  applyWindConfig(config) {
    if (typeof config.windShadowWidth === "number") {
      this.windShadowWidth = config.windShadowWidth;
    }
    if (typeof config.windShadowDamping === "number") {
      this.windShadowDamping = config.windShadowDamping;
    }
  }

  /**
   * Returns all active AABB collision rectangles for this barrier variant.
   * @returns {Array<{left: number, right: number, top: number, bottom: number}>} Hitbox list.
   */
  getHitboxes() {
    if (this.isFullyDestroyed) { return []; }
    if (this.variant === 1) { return this.getTunnelHitboxes(); }
    return [this.getSingleHitbox()];
  }

  /**
   * Restores this barrier back to its 100% intact collision and visual state.
   * @returns {void}
   */
  resetDestruction() {
    this.damageStage = 0;
    this.isHalfDestroyed = false;
    this.isFullyDestroyed = false;
    this.hitCooldownSec = 0;
  }

  /**
   * Decays the per-barrier shatter cooldown timer between repeated Boss impacts.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepDestructionCooldown(dtSec) {
    if (this.hitCooldownSec > 0) { this.hitCooldownSec = Math.max(0, this.hitCooldownSec - dtSec); }
  }

  /**
   * Advances barrier destruction by one stage (100% -> 50% -> 25% -> 0% completely gone).
   * @returns {boolean} True when destruction progressed by one stage.
   */
  advanceDestruction() {
    if (this.isFullyDestroyed || this.hitCooldownSec > 0) { return false; }
    this.damageStage = Math.min(this.maxDamageStage, this.damageStage + 1);
    this.isHalfDestroyed = this.damageStage >= 1;
    this.isFullyDestroyed = this.damageStage >= this.maxDamageStage;
    this.hitCooldownSec = 0.95;
    return true;
  }

  /**
   * Marks an intact barrier as 50% shattered (Stage 1) when struck during cutscene or skip.
   * @returns {boolean} True when newly shattered from intact state.
   */
  destroyHalf() {
    if (this.damageStage >= 1) { return false; }
    return this.advanceDestruction();
  }

  /**
   * Computes a single offset-adjusted AABB hitbox scaled by the barrier's destruction stage.
   * @returns {{left: number, right: number, top: number, bottom: number}} AABB bounds.
   */
  getSingleHitbox() {
    let topY = this.y + this.offset.top;
    const innerH = this.height - this.offset.top - this.offset.bottom;
    if (this.damageStage === 1) { topY += innerH * 0.52; }
    if (this.damageStage === 2) { topY += innerH * 0.76; }
    return {
      left: this.x + this.offset.left,
      right: this.x + this.width - this.offset.right,
      top: topY,
      bottom: this.y + this.height - this.offset.bottom,
    };
  }

  /**
   * Computes top and bottom AABB hitboxes for tunnel variant 1, widening the channel per stage.
   * @returns {Array<{left: number, right: number, top: number, bottom: number}>} Top and bottom bounds.
   */
  getTunnelHitboxes() {
    const left = this.x + this.offset.left; const right = this.x + this.width - this.offset.right;
    const baseY = this.y + this.offset.top;
    const innerH = this.height - this.offset.top - this.offset.bottom;
    let topFrac = 0.34; let botFrac = 0.78;
    if (this.damageStage === 1) { topFrac = 0.17; botFrac = 0.89; }
    if (this.damageStage === 2) { topFrac = 0.08; botFrac = 0.95; }
    const topBox = { left: left, right: right, top: baseY, bottom: baseY + innerH * topFrac };
    const botBox = { left: left, right: right, top: baseY + innerH * botFrac, bottom: baseY + innerH };
    return [topBox, botBox];
  }

  /**
   * Returns lee-side wind-shadow rectangles behind each solid barrier hitbox.
   * @returns {Array<{left: number, right: number, top: number, bottom: number}>} Wind-shadow zones.
   */
  getWindShadowZones() {
    const boxes = this.getHitboxes();
    const zones = [];
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      zones.push({
        left: box.left - this.windShadowWidth,
        right: box.left,
        top: box.top,
        bottom: box.bottom,
      });
    }
    return zones;
  }

  /**
   * Checks whether a world coordinate lies inside any lee-side wind-shadow core of this barrier.
   * @param {number} worldX - World X coordinate.
   * @param {number} worldY - World Y coordinate.
   * @returns {boolean} True when point is inside wind shadow core.
   */
  isInWindShadow(worldX, worldY) {
    const zones = this.getWindShadowZones();
    for (let i = 0; i < zones.length; i++) {
      if (this.isPointInBox(worldX, worldY, zones[i])) {
        return true;
      }
    }
    return false;
  }

  /**
   * Computes C1-continuous wind-shadow damping in [windShadowDamping, 1.0] across all zones.
   * @param {number} worldX - World X coordinate.
   * @param {number} worldY - World Y coordinate.
   * @returns {number} Smooth damping factor in [0.25, 1.0].
   */
  getWindShadowDamping(worldX, worldY) {
    const zones = this.getWindShadowZones();
    let bestDamp = 1;
    for (let i = 0; i < zones.length; i++) {
      const zoneDamp = this.evaluateZoneDamping(worldX, worldY, zones[i]);
      if (zoneDamp < bestDamp) {
        bestDamp = zoneDamp;
      }
    }
    return bestDamp;
  }

  /**
   * Evaluates Hermite smoothstep damping around a single wind-shadow rectangle.
   * @param {number} px - World X coordinate.
   * @param {number} py - World Y coordinate.
   * @param {{left: number, right: number, top: number, bottom: number}} zone - Core wake box.
   * @returns {number} Smooth damping value in [windShadowDamping, 1.0].
   */
  evaluateZoneDamping(px, py, zone) {
    const dist = this.computeBoxDistance(px, py, zone);
    const u = Math.min(1, dist / this.windShadowFeather);
    const smooth = u * u * (3 - 2 * u);
    return this.windShadowDamping + (1 - this.windShadowDamping) * smooth;
  }

  /**
   * Computes Euclidean outside distance from a 2D point to an axis-aligned rectangle.
   * @param {number} px - Point X coordinate.
   * @param {number} py - Point Y coordinate.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Target box.
   * @returns {number} Distance in pixels (0 inside box).
   */
  computeBoxDistance(px, py, box) {
    const dx = Math.max(box.left - px, 0, px - box.right);
    const dy = Math.max(box.top - py, 0, py - box.bottom);
    return Math.hypot(dx, dy);
  }

  /**
   * Tests whether a 2D point lies inside an axis-aligned rectangle.
   * @param {number} px - Point X coordinate.
   * @param {number} py - Point Y coordinate.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Target box.
   * @returns {boolean} True when inside bounds.
   */
  isPointInBox(px, py, box) {
    if (px < box.left || px > box.right) {
      return false;
    }
    if (py < box.top || py > box.bottom) {
      return false;
    }
    return true;
  }

  /**
   * Central &&-gate verifying partial-destruction render eligibility for this barrier.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {boolean} True when shattered half-barrier drawing should execute.
   */
  canDrawHalfDestroyed(ctx) {
    return Boolean(ctx && !this.isFullyDestroyed && this.isHalfDestroyed);
  }

  /**
   * Renders the barrier sprite via inherited DrawableObject.draw.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    if (this.isFullyDestroyed) { return; }
    if (this.canDrawHalfDestroyed(ctx)) { BossBarrierDestruction.drawHalfBarrier(ctx, this); return; }
    if (this.isDarkTheme && this.isImageLoaded()) {
      const surf = Stage2AbyssBuilder.getOrBakeAbyssSurface(this.img, "barrier|" + this.variant + "|" + this.width, Math.round(this.width), Math.round(this.height), 0, 0, this.img.naturalWidth, this.img.naturalHeight);
      ctx.drawImage(surf, this.x, this.y, this.width, this.height); return;
    }
    super.draw(ctx);
  }
}
