/**
 * Two-plane seamless animated sunlit light-ray layer extending DrawableObject at parallax 0.55.
 */
class SunbeamLayer extends DrawableObject {
  parallaxFactor = 0.55;
  isDarkAbyss = false;
  phaseTime = 0;
  prevPhaseTime = 0;
  worldWidth = 8192;
  tiles = [];
  IMAGE_PATHS = [
    "assets/background/layers/light-rays/1.png",
    "assets/background/layers/light-rays/2.png",
  ];

  /**
   * Initializes sunbeam sprites and builds two seamless zero-overlap full-world ray ribbons.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} worldWidth - Playable world width in design pixels.
   */
  constructor(canvas, worldWidth) {
    super(canvas);
    this.worldWidth = worldWidth;
    this.width = canvas.width;
    this.height = canvas.height;
    this.loadImages(this.IMAGE_PATHS);
    this.tiles = this.buildTiles();
  }

  /**
   * Builds two full-world ray planes so counter-phase sway opens 0px gaps and 0px alpha overlaps.
   * @returns {Array<{x: number, path: string, group: number}>} Sunbeam tile descriptors.
   */
  buildTiles() {
    const planeA = this.buildRibbonTiles(0, 0);
    const planeB = this.buildRibbonTiles(1, Math.floor(this.canvasWidth * 0.5));
    return planeA.concat(planeB);
  }

  /**
   * Builds one continuous full-world sunbeam ribbon sharing a single group oscillation matrix.
   * @param {number} group - Counter-phase group identifier (0 or 1).
   * @param {number} startShift - Horizontal stagger offset in pixels.
   * @returns {Array<{x: number, path: string, group: number}>} Ribbon tile descriptors.
   */
  buildRibbonTiles(group, startShift) {
    const list = [];
    const span = this.canvasWidth;
    const maxX = this.worldWidth + span * 2;
    let index = 0;
    for (let x = -span - startShift; x <= maxX; x += span) {
      const path = this.IMAGE_PATHS[index % this.IMAGE_PATHS.length];
      list.push({ x: x, path: path, group: group });
      index += 1;
    }
    return list;
  }

  /**
   * Captures current oscillation phase before a fixed simulation step for sub-frame rendering.
   * @returns {void}
   */
  saveRenderSnapshot() {
    this.prevPhaseTime = this.phaseTime;
  }

  /**
   * Advances deterministic oscillation time normalized to 60-FPS delta scale.
   * @param {number} [scale=1] - Normalized 60-FPS delta scale factor.
   * @returns {void}
   */
  update(scale = 1) {
    this.phaseTime += scale / 60;
  }

  /**
   * Switches sunbeam opacity between sunlit reef rays and muted deep-abyss shafts.
   * @param {boolean} enabled - True when Dark Abyss Stage 2 is active.
   * @returns {void}
   */
  setDarkAbyssMode(enabled) {
    this.isDarkAbyss = Boolean(enabled);
  }

  /**
   * Computes 2048px-scaled counter-phase horizontal drift and pulsing alpha in [0.35, 0.75].
   * @param {number} groupIndex - Ray layer group index (0 or 1).
   * @param {number} phase - Oscillation time in seconds.
   * @returns {{offsetX: number, alpha: number}} Oscillation offset and alpha.
   */
  getBeamMotionAt(groupIndex, phase) {
    let scale = 1.0; if (this.isDarkAbyss) { scale = 0.32; }
    if (groupIndex === 0) {
      return { offsetX: Math.sin(phase * 0.95) * 115, alpha: (0.55 + Math.sin(phase * 1.25) * 0.2) * scale };
    }
    return { offsetX: Math.sin(-phase * 0.82 + 1.4) * 105, alpha: (0.55 + Math.sin(-phase * 1.08 + 1.1) * 0.2) * scale };
  }

  /**
   * Computes counter-phase drift and alpha at the current simulation phase time.
   * @param {number} groupIndex - Ray layer group index (0 or 1).
   * @returns {{offsetX: number, alpha: number}} Oscillation offset and alpha.
   */
  getBeamMotion(groupIndex) {
    return this.getBeamMotionAt(groupIndex, this.phaseTime);
  }

  /**
   * Draws both sunbeam ribbons with one shared transform per plane to avoid alpha double-seams.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X translation.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawWithCamera(ctx, cameraX, alpha = 1) {
    const shiftX = cameraX * this.parallaxFactor;
    const renderPhase = this.prevPhaseTime + (this.phaseTime - this.prevPhaseTime) * alpha;
    this.drawRibbonPlane(ctx, 0, shiftX, renderPhase);
    this.drawRibbonPlane(ctx, 1, shiftX, renderPhase);
  }

  /**
   * Checks whether a sunbeam tile intersects the visible canvas viewport after translation.
   * @param {number} tileX - Local tile X position.
   * @param {number} totalShift - Combined parallax and oscillation X shift.
   * @returns {boolean} True when at least partially inside [0, canvasWidth].
   */
  isTileOnScreen(tileX, totalShift) {
    const screenX = tileX + totalShift;
    return screenX + this.width > 0 && screenX < DrawableObject.viewportWidth;
  }

  /**
   * Renders visible integer-aligned tiles of one sunbeam ribbon under a shared transform.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} group - Ribbon group identifier (0 or 1).
   * @param {number} shiftX - Subpixel parallax X shift.
   * @param {number} phase - Interpolated oscillation phase in seconds.
   * @returns {void}
   */
  drawRibbonPlane(ctx, group, shiftX, phase) {
    const motion = this.getBeamMotionAt(group, phase);
    const totalShift = shiftX + motion.offsetX;
    ctx.save();
    ctx.translate(totalShift, 0);
    ctx.globalAlpha = motion.alpha;
    for (let i = 0; i < this.tiles.length; i++) {
      if (this.tiles[i].group === group && this.isTileOnScreen(this.tiles[i].x, totalShift)) {
        this.drawPlaneTile(ctx, this.tiles[i]);
      }
    }
    ctx.restore();
  }

  /**
   * Draws one sunbeam tile using its lossless vertical crop and 1:1 pre-baked surface.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, path: string, group: number}} tile - Sunbeam tile descriptor.
   * @returns {void}
   */
  drawPlaneTile(ctx, tile) {
    this.img = this.imageCache[tile.path];
    this.x = tile.x;
    this.y = 0;
    if (tile.path.endsWith("1.png")) {
      this.setVerticalCrop(0, 0.85);
    } else {
      this.setVerticalCrop(0, 0.925);
    }
    super.draw(ctx);
  }

  /**
   * Checks whether a world coordinate crosses an active upper-water sunbeam corridor.
   * @param {number} worldX - World X coordinate.
   * @param {number} worldY - World Y coordinate.
   * @param {number} cameraX - Active camera X offset.
   * @returns {boolean} True when inside an active sunbeam band.
   */
  isPointInSunbeam(worldX, worldY, cameraX) {
    if (worldY > this.canvasHeight * 0.76) {
      return false;
    }
    const rayX = worldX + cameraX * (1 - this.parallaxFactor);
    for (let i = 0; i < this.tiles.length; i++) {
      if (this.isRayPointInsideTile(rayX, this.tiles[i])) {
        return true;
      }
    }
    return false;
  }

  /**
   * Evaluates deterministic ray band overlap inside one sunbeam tile.
   * @param {number} rayX - Parallax-projected X coordinate.
   * @param {{x: number, path: string, group: number}} tile - Sunbeam tile descriptor.
   * @returns {boolean} True when rayX falls within a ray corridor of this tile.
   */
  isRayPointInsideTile(rayX, tile) {
    const motion = this.getBeamMotion(tile.group);
    const localX = rayX - (tile.x + motion.offsetX);
    if (localX < 0 || localX > this.width) {
      return false;
    }
    const band = Math.sin((localX / this.width) * Math.PI * 5 + tile.group * 1.3);
    return band > 0.74;
  }
}
