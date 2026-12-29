/**
 * Flying player projectile (STUN, POISON, or DEATHLY) extending MovableObject.
 */
class Projectile extends MovableObject {
  static SPRITE_PATHS = [
    "assets/sharkie/attack/bubble-trap/bubble.png",
    "assets/sharkie/attack/bubble-trap/poisoned-bubble.png",
  ];
  mode = "STUN";
  dirX = 1;
  maxRangePx = 696;
  travelledPx = 0;
  active = true;
  animSec = 0;

  /**
   * Initializes position, flight direction, mode sprite, and range of a player projectile.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} startX - Starting world X coordinate at Sharky's mouth.
   * @param {number} startY - Starting world Y coordinate at Sharky's mouth.
   * @param {number} dirX - Horizontal flight direction (+1 right, -1 left).
   * @param {string} mode - Projectile mode ("STUN", "POISON", or "DEATHLY").
   * @param {number} maxRangePx - Maximum travel distance in design pixels.
   */
  constructor(canvas, startX, startY, dirX, mode, maxRangePx) {
    super(canvas);
    this.width = CombatConfig.PROJECTILE_SIZE_PX;
    this.height = CombatConfig.PROJECTILE_SIZE_PX;
    this.x = startX - this.width * 0.5;
    this.y = startY - this.height * 0.5;
    this.dirX = dirX;
    this.mode = mode || "STUN";
    this.maxRangePx = maxRangePx || 696;
    this.initModeSprite();
    this.saveRenderSnapshot();
  }

  /**
   * Safely ignores rejected image decode promises without unhandled console warnings.
   * @returns {void}
   */
  static ignoreDecodeError() {}

  /**
   * Registers and decodes both player bubble projectile sprites in DrawableObject.assetRegistry at boot.
   * @returns {void}
   */
  static preloadSprites() {
    for (let i = 0; i < Projectile.SPRITE_PATHS.length; i++) {
      const img = DrawableObject.getOrCreateImage(Projectile.SPRITE_PATHS[i], 0);
      if (img && img.decode) {
        const p = img.decode();
        if (p && p.catch) { p.catch(Projectile.ignoreDecodeError); }
      }
    }
  }

  /**
   * Pre-bakes both player bubble projectile sprites at exact projectile render size.
   * @returns {void}
   */
  static warmupBakes() {
    DrawableObject.prebakePathList(Projectile.SPRITE_PATHS, CombatConfig.PROJECTILE_SIZE_PX, CombatConfig.PROJECTILE_SIZE_PX);
  }

  /**
   * Loads the matching bubble sprite for STUN, POISON, or DEATHLY projectiles.
   * @returns {void}
   */
  initModeSprite() {
    let path = "assets/sharkie/attack/bubble-trap/bubble.png";
    if (this.mode === "POISON") {
      path = "assets/sharkie/attack/bubble-trap/poisoned-bubble.png";
    }
    this.loadImage(path);
  }

  /**
   * Moves the projectile deterministically by dtSec and deactivates it past maxRangePx or world bounds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} worldWidth - Total game world width in pixels.
   * @returns {void}
   */
  updateProjectile(dtSec, worldWidth) {
    if (!this.active) { return; }
    this.saveRenderSnapshot();
    this.animSec += dtSec;
    const stepX = this.dirX * CombatConfig.PROJECTILE_SPEED_PX * dtSec;
    this.x += stepX;
    this.y += Math.sin(this.animSec * 12) * 32 * dtSec;
    this.travelledPx += Math.abs(stepX);
    if (this.travelledPx >= this.maxRangePx || this.x < 0 || this.x > worldWidth) {
      this.active = false;
    }
  }

  /**
   * Returns the compact collision AABB of the projectile for accurate hit checks.
   * @returns {{left: number, right: number, top: number, bottom: number}} Projectile hitbox.
   */
  getProjectileHitbox() {
    const pad = 4;
    return {
      left: this.x + pad,
      right: this.x + this.width - pad,
      top: this.y + pad,
      bottom: this.y + this.height - pad,
    };
  }

  /**
   * Draws the bubble projectile including a deterministic piercing ring in DEATHLY mode.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    super.draw(ctx);
    if (this.mode === "DEATHLY") {
      this.drawDeathlyAura(ctx);
    }
  }

  /**
   * Draws a high-contrast golden-cyan ring around DEATHLY piercing projectiles.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawDeathlyAura(ctx) {
    const cx = this.x + this.width * 0.5;
    const cy = this.y + this.height * 0.5;
    const r = this.width * 0.54 + Math.sin(this.animSec * 24) * 3;
    ctx.save();
    ctx.strokeStyle = "#FFE36E";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
