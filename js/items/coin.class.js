/**
 * Animated collectible coin entity extending CollectibleItem with 2D flow sway.
 */
class Coin extends CollectibleItem {
  IMAGES_SPIN = [];

  /**
   * Initializes coin position, size, hitbox offsets, and phased spin animation.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} x - World X anchor coordinate.
   * @param {number} y - World Y anchor coordinate.
   * @param {number} [phaseIndex=0] - Initial sprite phase index.
   */
  constructor(canvas, x, y, phaseIndex = 0) {
    super(canvas, x, y, phaseIndex);
    this.width = 68;
    this.height = 64;
    this.offset.top = 10;
    this.offset.bottom = 10;
    this.offset.left = 10;
    this.offset.right = 10;
    this.initSprites(phaseIndex);
  }

  /**
   * Preloads all four coin spin frames and selects the starting phase sprite.
   * @param {number} phaseIndex - Starting frame index.
   * @returns {void}
   */
  initSprites(phaseIndex) {
    this.IMAGES_SPIN = this.loadSpriteRange("assets/hud/coins/", 1, 4);
    this.loadImages(this.IMAGES_SPIN);
    this.imageCounter = phaseIndex % this.IMAGES_SPIN.length;
    this.currentAnimation = this.IMAGES_SPIN;
    this.img = this.imageCache[this.IMAGES_SPIN[this.imageCounter]];
  }

  /**
   * Advances deterministic coin spin animation normalized to 60 FPS.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {boolean} [reducedMotion=false] - True to freeze animation on reduced motion.
   * @returns {void}
   */
  updateAnimation(dtSec, reducedMotion = false) {
    if (reducedMotion) {
      return;
    }
    this.playAnimation(this.IMAGES_SPIN, dtSec * 60, 9);
  }
}
