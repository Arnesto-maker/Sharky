/**
 * Base renderable sprite entity supporting image caching, dt-scaled animations, and hitboxes.
 */
class DrawableObject {
  static bakedCache = {};
  static assetRegistry = {};
  static viewportWidth = 2048;
  x = 0;
  y = 0;
  width = 100;
  height = 100;
  floor = 0;
  cropTopRatio = 0;
  cropBottomRatio = 1;
  img = new Image();
  imageCache = {};
  imageCounter = 0;
  frameTick = 0;
  currentAnimation = null;
  offset = {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };

  /**
   * Initializes canvas dimensions and ground floor offset.
   * @param {HTMLCanvasElement|Object} canvas - Game canvas or design dimension object.
   */
  constructor(canvas) {
    this.canvasWidth = canvas.width;
    this.canvasHeight = canvas.height;
    this.floor = this.canvasHeight * 0.13;
  }

  /**
   * Returns the Y coordinate where this entity rests on the sea floor baseline.
   * @returns {number} Ground line Y coordinate.
   */
  getGroundLine() {
    return this.canvasHeight - this.height - this.floor;
  }

  /**
   * Registers an image element under its relative asset path for staged pre-start boot loading.
   * @param {string} path - Relative image asset path.
   * @param {HTMLImageElement} img - Image element to track.
   * @returns {void}
   */
  static registerAssetImage(path, img) {
    if (path && img) { DrawableObject.assetRegistry[path] = img; }
  }

  /**
   * Checks whether AssetBatchLoader is available for priority-queued image loading.
   * @returns {boolean} True when AssetBatchLoader is loaded.
   */
  static hasBatchLoader() {
    return typeof AssetBatchLoader === "function";
  }

  /**
   * Returns a shared Image instance from assetRegistry or queues one via AssetBatchLoader.
   * @param {string} path - Relative image asset path.
   * @param {number} [priority=1] - Wave priority (0: HUD, 1: Stage-1 core, 2: background lazy).
   * @returns {HTMLImageElement} Shared registered image element.
   */
  static getOrCreateImage(path, priority = 1) {
    if (path && DrawableObject.assetRegistry[path]) {
      const existing = DrawableObject.assetRegistry[path];
      if (DrawableObject.hasBatchLoader() && priority < existing.assetPriority) { AssetBatchLoader.promotePath(path); }
      return existing;
    }
    let img;
    if (DrawableObject.hasBatchLoader()) { img = AssetBatchLoader.registerImage(path, priority); }
    else { img = new Image(); img.src = path; img.assetKey = path; img.assetPriority = priority; }
    DrawableObject.registerAssetImage(path, img);
    return img;
  }

  /**
   * Loads a single shared image tagged with its source path for pre-scaled baking.
   * @param {string} path - Image asset path.
   * @returns {void}
   */
  loadImage(path) {
    if (!path) { return; }
    this.img = DrawableObject.getOrCreateImage(path);
  }

  /**
   * Preloads an array of sprite paths reusing shared registered Image instances.
   * @param {Array<string>} pathsArray - List of sprite asset paths.
   * @param {number} [priority=1] - Optional wave priority forwarded to AssetBatchLoader.
   * @returns {void}
   */
  loadImages(pathsArray, priority = 1) {
    for (let i = 0; i < pathsArray.length; i++) {
      const path = pathsArray[i];
      this.imageCache[path] = DrawableObject.getOrCreateImage(path, priority);
    }
  }

  /**
   * Checks once whether OffscreenCanvas 1:1 sprite pre-baking is supported in this environment.
   * @returns {boolean} True when OffscreenCanvas constructor is available.
   */
  static hasOffscreenCanvas() {
    return typeof OffscreenCanvas === "function";
  }

  /**
   * Pre-bakes a single loaded image into bakedCache at exact 1:1 target size (crop 0-1).
   * @param {string} path - Registered relative image path.
   * @param {number} destW - Target pixel width on canvas.
   * @param {number} destH - Target pixel height on canvas.
   * @returns {void}
   */
  static prebakePath(path, destW, destH) {
    if (!DrawableObject.hasOffscreenCanvas() || !path || destW <= 0 || destH <= 0) { return; }
    const img = DrawableObject.assetRegistry[path];
    if (!img || !img.complete || img.naturalWidth <= 0) { return; }
    const w = Math.round(destW); const h = Math.round(destH);
    const key = path + "|" + w + "x" + h + "|0-1";
    if (DrawableObject.bakedCache[key]) { return; }
    const surf = new OffscreenCanvas(w, h);
    surf.getContext("2d").drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, w, h);
    DrawableObject.bakedCache[key] = surf;
  }

  /**
   * Pre-bakes every sprite path in a list at exact 1:1 target dimensions.
   * @param {Array<string>} paths - Registered relative image paths.
   * @param {number} destW - Target pixel width on canvas.
   * @param {number} destH - Target pixel height on canvas.
   * @returns {void}
   */
  static prebakePathList(paths, destW, destH) {
    for (let i = 0; i < paths.length; i++) {
      DrawableObject.prebakePath(paths[i], destW, destH);
    }
  }

  /**
   * Pre-bakes corpse death sprites for all active enemies at exact EdibleCorpse scale (0.92).
   * @param {WorldSpawner|null} spawner - Active world enemy spawner.
   * @returns {void}
   */
  static warmupEnemyCorpses(spawner) {
    if (!spawner || typeof spawner.getAllEnemies !== "function") { return; }
    const enemies = spawner.getAllEnemies();
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e && typeof e.getDeathSpritePaths === "function") {
        DrawableObject.prebakePathList(e.getDeathSpritePaths(), e.width * 0.92, e.height * 0.92);
      }
    }
  }

  /**
   * Generates a numbered range of PNG sprite paths without trailing mutation.
   * @param {string} basePath - Folder prefix ending with slash.
   * @param {number} start - First frame index.
   * @param {number} end - Last frame index inclusive.
   * @returns {Array<string>} Ordered list of asset paths.
   */
  loadSpriteRange(basePath, start, end) {
    const paths = [];
    for (let i = start; i <= end; i++) {
      paths.push(basePath + i + ".png");
    }
    return paths;
  }

  /**
   * Advances animation frames at 60-FPS cadence while preserving phase remainder without jitter.
   * @param {Array<string>} pathsArray - Ordered animation sprite paths.
   * @param {number} [scale=1] - Normalized 60-FPS delta scale factor.
   * @param {number} [frameDelay=8] - Tick threshold between consecutive frames.
   * @returns {void}
   */
  playAnimation(pathsArray, scale = 1, frameDelay = 8) {
    if (this.currentAnimation !== pathsArray) {
      this.startNewAnimation(pathsArray);
      return;
    }
    this.frameTick += scale;
    if (this.frameTick >= frameDelay) {
      this.frameTick = Math.min(frameDelay, this.frameTick - frameDelay);
      this.applyAnimationFrame(pathsArray);
    }
  }

  /**
   * Switches immediately to frame 0 of a newly triggered animation sequence.
   * @param {Array<string>} pathsArray - Ordered animation image paths.
   * @returns {void}
   */
  startNewAnimation(pathsArray) {
    this.currentAnimation = pathsArray;
    this.resetAnimationFrame();
    this.applyAnimationFrame(pathsArray);
  }

  /**
   * Assigns the active sprite frame from cache and increments the frame counter.
   * @param {Array<string>} pathsArray - Ordered animation image paths.
   * @returns {void}
   */
  applyAnimationFrame(pathsArray) {
    const index = this.imageCounter % pathsArray.length;
    const path = pathsArray[index];
    this.img = this.imageCache[path];
    this.imageCounter += 1;
  }

  /**
   * Resets animation frame counters to the start of a sequence.
   * @returns {void}
   */
  resetAnimationFrame() {
    this.imageCounter = 0;
    this.frameTick = 0;
  }

  /**
   * Verifies that the active sprite image has finished loading with valid dimensions.
   * @returns {boolean} True when image is ready to draw.
   */
  isImageLoaded() {
    if (this.img && this.img.complete && this.img.naturalWidth > 0) {
      return true;
    }
    return false;
  }

  /**
   * Configures normalized vertical non-transparent crop bounds in [0, 1] for 1:1 baking.
   * @param {number} topRatio - Normalized top start in [0, 1).
   * @param {number} bottomRatio - Normalized bottom end in (0, 1].
   * @returns {void}
   */
  setVerticalCrop(topRatio, bottomRatio) {
    this.cropTopRatio = topRatio;
    this.cropBottomRatio = bottomRatio;
  }

  /**
   * Returns a cached 1:1 pre-scaled OffscreenCanvas for the active sprite, or raw img fallback.
   * @param {number} destW - Target pixel width on canvas.
   * @param {number} destH - Target cropped pixel height on canvas.
   * @returns {OffscreenCanvas|HTMLImageElement} Ready 1:1 renderable surface.
   */
  getOrBakeSurface(destW, destH) {
    if (!DrawableObject.hasOffscreenCanvas() || destW <= 0 || destH <= 0) {
      return this.img;
    }
    const id = this.img.assetKey || this.img.src || "raw";
    const key = id + "|" + destW + "x" + destH + "|" + this.cropTopRatio + "-" + this.cropBottomRatio;
    if (!DrawableObject.bakedCache[key]) {
      DrawableObject.bakedCache[key] = this.bakeClippedSurface(destW, destH);
    }
    return DrawableObject.bakedCache[key];
  }

  /**
   * Rasterizes the non-transparent vertical slice of this.img once at exact 1:1 target size.
   * @param {number} destW - Target pixel width on canvas.
   * @param {number} destH - Target cropped pixel height on canvas.
   * @returns {OffscreenCanvas} Pre-scaled 1:1 OffscreenCanvas surface.
   */
  bakeClippedSurface(destW, destH) {
    const surface = new OffscreenCanvas(destW, destH);
    const bCtx = surface.getContext("2d");
    const fullH = this.img.naturalHeight || destH;
    const fullW = this.img.naturalWidth || destW;
    const srcY = Math.round(fullH * this.cropTopRatio);
    const srcH = Math.max(1, Math.round(fullH * (this.cropBottomRatio - this.cropTopRatio)));
    bCtx.drawImage(this.img, 0, srcY, fullW, srcH, 0, 0, destW, destH);
    return surface;
  }

  /**
   * Draws the current sprite at exact 1:1 pre-baked target dimensions and vertical crop offset.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    if (!this.isImageLoaded()) { return; }
    if (!DrawableObject.hasOffscreenCanvas()) {
      ctx.drawImage(this.img, this.x, this.y, this.width, this.height);
      return;
    }
    const destW = Math.round(this.width);
    const destH = Math.round(this.height * (this.cropBottomRatio - this.cropTopRatio));
    const destY = this.y + Math.round(this.height * this.cropTopRatio);
    ctx.drawImage(this.getOrBakeSurface(destW, destH), this.x, destY, destW, destH);
  }
}
