/**
 * Single parallax background tile extending DrawableObject.
 */
class Background extends DrawableObject {
  parallaxFactor = 1;
  layerName = "";
  assetPath = "";

  /**
   * Creates a positioned parallax tile from an individual layer image.
   * @param {HTMLCanvasElement|Object} canvas - Game canvas or design dimension object.
   * @param {string} path - Relative asset path of the single layer PNG.
   * @param {number} x - World X position of the tile.
   * @param {number} width - Rendered tile width in design pixels.
   * @param {number} parallaxFactor - Horizontal camera parallax multiplier.
   * @param {string} layerName - Logical layer identifier.
   */
  constructor(canvas, path, x, width, parallaxFactor, layerName) {
    super(canvas);
    this.x = x;
    this.y = 0;
    this.width = width;
    this.height = canvas.height;
    this.parallaxFactor = parallaxFactor;
    this.layerName = layerName;
    this.assetPath = path;
    this.loadImage(path);
    this.applyAssetVerticalCrop(path);
  }

  /**
   * Configures lossless vertical non-transparent crop ratios for verified 1080p layer PNGs.
   * @param {string} path - Relative layer PNG path.
   * @returns {void}
   */
  applyAssetVerticalCrop(path) {
    if (path.includes("midground-2/light-1.png") || path.includes("floor/")) {
      this.setVerticalCrop(0.55, 1);
    } else if (path.includes("midground-2/light-2.png")) {
      this.setVerticalCrop(0.375, 1);
    } else if (path.includes("midground-1/")) {
      this.setVerticalCrop(0.35, 1);
    }
  }

  /**
   * Draws the tile at subpixel parallax precision only when intersecting the active viewport.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X translation.
   * @returns {void}
   */
  drawWithCamera(ctx, cameraX) {
    const shiftX = cameraX * this.parallaxFactor;
    const screenX = this.x + shiftX;
    if (screenX + this.width <= 0 || screenX >= DrawableObject.viewportWidth) {
      return;
    }
    ctx.save();
    ctx.translate(shiftX, 0);
    super.draw(ctx);
    ctx.restore();
  }
}
