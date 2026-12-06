/**
 * Poison bottle collectible extending CollectibleItem with static floor and animated float sprites.
 */
class Bottle extends CollectibleItem {
  isOnFloor = false;
  isLightBackground = true;
  tiltSide = "left";
  IMAGES_FLOAT = [];

  /**
   * Initializes poison bottle position, floor state, background theme, sway, and sprites.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} config - Bottle placement, floor, theme, side, and phase options.
   */
  constructor(canvas, config = {}) {
    super(canvas, config.x || 0, config.y || 0, config.phaseIndex || 0);
    this.width = 88;
    this.height = 120;
    this.isOnFloor = Boolean(config.isOnFloor);
    this.isLightBackground = config.isLightBackground !== false;
    this.tiltSide = config.tiltSide || "left";
    this.applyHitboxOffsets();
    this.configureSwayAmplitudes();
    this.initSprites(config.phaseIndex || 0);
  }

  /**
   * Configures tight collectible AABB hitbox offsets around the flask body.
   * @returns {void}
   */
  applyHitboxOffsets() {
    this.offset.top = 24;
    this.offset.bottom = 12;
    this.offset.left = 16;
    this.offset.right = 16;
  }

  /**
   * Restricts floor-bottle sway amplitudes so resting sand bottles nudge gently in sand.
   * @returns {void}
   */
  configureSwayAmplitudes() {
    if (!this.isOnFloor) { return; }
    this.swayAmpX = 16;
    this.flutterAmpX = 4;
    this.swayAmpY = 8;
    this.flutterAmpY = 2;
  }

  /**
   * Loads static floor sprite for ground bottles or 8-frame loop for floating bottles.
   * @param {number} phaseIndex - Initial animation frame index for floating bottles.
   * @returns {void}
   */
  initSprites(phaseIndex) {
    if (this.isOnFloor) {
      this.loadStaticFloorSprite();
      return;
    }
    this.IMAGES_FLOAT = this.loadSpriteRange("assets/hud/poison-bottles/animated/", 1, 8);
    this.loadImages(this.IMAGES_FLOAT);
    this.imageCounter = phaseIndex % this.IMAGES_FLOAT.length;
    this.currentAnimation = this.IMAGES_FLOAT;
    this.img = this.imageCache[this.IMAGES_FLOAT[this.imageCounter]];
  }

  /**
   * Selects Light or Dark static floor bottle PNG matching active background lighting.
   * @returns {void}
   */
  loadStaticFloorSprite() {
    let theme = "dark-";
    if (this.isLightBackground) {
      theme = "light-";
    }
    this.loadImage("assets/hud/poison-bottles/" + theme + this.tiltSide + ".png");
  }

  /**
   * Animates only non-floor floating bottles when reduced motion is inactive.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {boolean} [reducedMotion=false] - True to freeze animation on reduced motion.
   * @returns {void}
   */
  updateAnimation(dtSec, reducedMotion = false) {
    if (this.isOnFloor || reducedMotion) {
      return;
    }
    this.playAnimation(this.IMAGES_FLOAT, dtSec * 60, 8);
  }
}
