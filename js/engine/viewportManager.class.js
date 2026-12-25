/**
 * Manages dynamic canvas resolution and aspect ratio (fixed 1280px height, 0% distortion).
 */
class ViewportManager {
  static BASE_HEIGHT = 1280;
  static DEFAULT_WIDTH = 2048;
  static MIN_ASPECT = 1.25;
  static MAX_ASPECT = 3.6;
  canvasElement = null;
  designCanvas = null;
  viewportWidth = 2048;
  viewportHeight = 1280;
  boundSync = null;

  /**
   * Binds the canvas element and design dimensions reference, then registers resize sync.
   * @param {HTMLCanvasElement|Object} canvasElement - Target game world canvas.
   * @param {{width: number, height: number}} designCanvas - Shared design dimensions object.
   */
  constructor(canvasElement, designCanvas) {
    this.canvasElement = canvasElement;
    this.designCanvas = designCanvas || { width: 2048, height: 1280 };
    this.boundSync = this.sync.bind(this);
    this.bindResizeBridge();
    this.sync();
  }

  /**
   * Registers the resize callback deterministically via the ui.js bridge without addEventListener.
   * @returns {void}
   */
  bindResizeBridge() {
    if (typeof bindViewportResizeDom === "function") {
      bindViewportResizeDom(this.boundSync);
    }
  }

  /**
   * Reads current browser window dimensions via the ui.js bridge with a safe 16:10 fallback.
   * @returns {{width: number, height: number}} Current CSS viewport dimensions in pixels.
   */
  readWindowMetrics() {
    if (typeof getViewportMetricsDom === "function") {
      const m = getViewportMetricsDom();
      if (m && m.width > 0 && m.height > 0) { return m; }
    }
    return { width: 1280, height: 800 };
  }

  /**
   * Computes the clamped logical canvas width at a fixed 1280px design height.
   * @param {number} winW - Current viewport width in CSS pixels.
   * @param {number} winH - Current viewport height in CSS pixels.
   * @returns {number} Dynamic logical canvas width (1600 to 4608 px).
   */
  computeLogicalWidth(winW, winH) {
    if (winW <= 0 || winH <= 0) { return ViewportManager.DEFAULT_WIDTH; }
    const rawAspect = winW / winH;
    const clamped = Math.max(ViewportManager.MIN_ASPECT, Math.min(ViewportManager.MAX_ASPECT, rawAspect));
    return Math.round(ViewportManager.BASE_HEIGHT * clamped);
  }

  /**
   * Computes exact distortion-free CSS dimensions (0% stretching) matching the viewport.
   * @param {number} winW - Current viewport width in CSS pixels.
   * @param {number} winH - Current viewport height in CSS pixels.
   * @param {number} logicalW - Computed logical canvas width.
   * @returns {{cssWidth: number, cssHeight: number}} Exact target CSS dimensions in pixels.
   */
  computeCssFit(winW, winH, logicalW) {
    const scale = Math.min(winW / logicalW, winH / ViewportManager.BASE_HEIGHT);
    return {
      cssWidth: Math.round(logicalW * scale),
      cssHeight: Math.round(ViewportManager.BASE_HEIGHT * scale),
    };
  }

  /**
   * Synchronizes canvas buffer, CSS fit, designCanvas, and DrawableObject.viewportWidth.
   * @returns {{width: number, height: number, cssWidth: number, cssHeight: number}} Active viewport metrics.
   */
  sync() {
    const metrics = this.readWindowMetrics();
    const logicalW = this.computeLogicalWidth(metrics.width, metrics.height);
    const fit = this.computeCssFit(metrics.width, metrics.height, logicalW);
    this.viewportWidth = logicalW;
    this.viewportHeight = ViewportManager.BASE_HEIGHT;
    this.designCanvas.width = logicalW;
    this.designCanvas.height = ViewportManager.BASE_HEIGHT;
    if (typeof DrawableObject === "function") { DrawableObject.viewportWidth = logicalW; }
    this.applyCanvasDimensions(logicalW, fit.cssWidth, fit.cssHeight);
    return { width: logicalW, height: ViewportManager.BASE_HEIGHT, cssWidth: fit.cssWidth, cssHeight: fit.cssHeight };
  }

  /**
   * Writes internal canvas pixel dimensions (only on change) and distortion-free CSS sizing.
   * @param {number} logicalW - Target canvas width in design pixels.
   * @param {number} cssW - Target CSS width in viewport pixels.
   * @param {number} cssH - Target CSS height in viewport pixels.
   * @returns {void}
   */
  applyCanvasDimensions(logicalW, cssW, cssH) {
    if (!this.canvasElement) { return; }
    if (this.canvasElement.width !== logicalW) { this.canvasElement.width = logicalW; }
    if (this.canvasElement.height !== ViewportManager.BASE_HEIGHT) { this.canvasElement.height = ViewportManager.BASE_HEIGHT; }
    if (this.canvasElement.style) {
      this.canvasElement.style.width = cssW + "px";
      this.canvasElement.style.height = cssH + "px";
    }
    if (typeof window !== "undefined" && window.gameEngine) { window.gameEngine.pausedFrameDrawn = false; }
  }
}
