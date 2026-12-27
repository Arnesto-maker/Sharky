/**
 * Renders the 4-layer v2 sea floor, C-infinity sheared flora, and foreground occluders.
 */
class FloorFloraLayer extends DrawableObject {
  static surfaceCache = {};
  isDarkTheme = false;
  worldWidth = 8192;
  tileWidth = 2048;
  floorCropY = 704;
  floorCropH = 576;
  reducedMotionFrame = 4;
  catalog = null;
  tileDefs = [];
  worldTiles = [];

  /**
   * Initializes v2 floor bases, calibrated flora specs, and occluders across the world.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} worldWidth - Playable world width in design pixels.
   */
  constructor(canvas, worldWidth) {
    super(canvas);
    this.worldWidth = worldWidth;
    this.tileWidth = canvas.width;
    this.catalog = new FloorFloraCatalog();
    this.tileDefs = this.catalog.buildTileDefs();
    this.loadImages(this.catalog.collectAllPaths(this.tileDefs));
    this.worldTiles = this.buildWorldTileSlots();
  }

  /**
   * Builds alternating light-1 and light-2 world tile slots spanning past worldWidth.
   * @returns {Array<{x: number, def: Object}>} Positioned world floor tile slots.
   */
  buildWorldTileSlots() {
    const slots = [];
    const maxX = this.worldWidth + this.tileWidth * 2;
    for (let x = -this.tileWidth; x <= maxX; x += this.tileWidth) {
      const idx = (((Math.round(x / this.tileWidth)) % 2) + 2) % 2;
      slots.push({ x: x, def: this.tileDefs[idx] });
    }
    return slots;
  }

  /**
   * Checks whether a world-space horizontal span intersects the active canvas viewport.
   * @param {number} worldX - Left world X coordinate.
   * @param {number} width - Span width in pixels.
   * @param {number} cameraX - Active camera X offset.
   * @returns {boolean} True when visible inside [0, canvasWidth].
   */
  isSpanVisible(worldX, width, cameraX) {
    const screenX = worldX + cameraX;
    return screenX + width > 0 && screenX < DrawableObject.viewportWidth;
  }

  /**
   * Verifies that a cached asset path finished loading with valid width.
   * @param {string} path - Relative asset path.
   * @returns {boolean} True when loaded and ready to draw.
   */
  isCachedReady(path) {
    const img = this.imageCache[path];
    return Boolean(img && img.complete && img.naturalWidth > 0);
  }

  /**
   * Returns a cached 2050x576 OffscreenCanvas for 2px-bleed static floor tiles, or raw image.
   * @param {string} path - Relative static floor PNG path.
   * @returns {OffscreenCanvas|HTMLImageElement} Ready 1:1 floor surface.
   */
  getStaticFloorSurface(path) {
    const img = this.imageCache[path];
    if (this.isDarkTheme) {
      return Stage2AbyssBuilder.getOrBakeAbyssSurface(img, "floor|" + path, this.tileWidth + 2, this.floorCropH, 0, 0, img.naturalWidth, img.naturalHeight);
    }
    if (!DrawableObject.hasOffscreenCanvas()) { return img; }
    if (!FloorFloraLayer.surfaceCache[path]) {
      const surf = new OffscreenCanvas(this.tileWidth + 2, this.floorCropH);
      surf.assetKey = path;
      surf.getContext("2d").drawImage(img, 0, 0, this.tileWidth + 2, this.floorCropH);
      FloorFloraLayer.surfaceCache[path] = surf;
    }
    return FloorFloraLayer.surfaceCache[path];
  }

  /**
   * Extracts and caches neutral equilibrium frame 4 into an isolated OffscreenCanvas.
   * @param {Object} c - Cluster descriptor.
   * @returns {OffscreenCanvas|null} Isolated frame-4 surface or null when unavailable.
   */
  getClusterBaseSurface(c) {
    const img = this.imageCache[c.path];
    if (this.isDarkTheme) {
      return Stage2AbyssBuilder.getOrBakeAbyssSurface(img, "cluster|" + c.path, c.w, c.h, this.reducedMotionFrame * c.w, 0, c.w, c.h);
    }
    if (!DrawableObject.hasOffscreenCanvas()) { return null; }
    if (!FloorFloraLayer.surfaceCache[c.path]) {
      const surf = new OffscreenCanvas(c.w, c.h);
      surf.assetKey = c.path;
      surf.getContext("2d").drawImage(img, this.reducedMotionFrame * c.w, 0, c.w, c.h, 0, 0, c.w, c.h);
      FloorFloraLayer.surfaceCache[c.path] = surf;
    }
    return FloorFloraLayer.surfaceCache[c.path];
  }

  /**
   * Computes C-infinity continuous sway shift relative to frame 4 and flow-state index [0..8].
   * @param {Object} cluster - Cluster descriptor with calibrated stepPx.
   * @param {number} tileX - Parent tile world X origin.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} phaseTime - Interpolated simulation time in seconds.
   * @param {boolean} reducedMotion - True when prefers-reduced-motion locks sway to 0.
   * @returns {{u: number, frame: number, topShift: number}} Continuous flora render state.
   */
  computeClusterState(cluster, tileX, flowField, barriers, phaseTime, reducedMotion) {
    if (reducedMotion || !flowField) {
      return { u: this.reducedMotionFrame, frame: this.reducedMotionFrame, topShift: 0 };
    }
    const worldX = tileX + cluster.anchorX;
    const pulseX = flowField.computeFlowPulse(phaseTime + worldX * 0.00045);
    const flutter = Math.sin(phaseTime * 2.25 + worldX * 0.0037);
    const damp = flowField.getBarrierDampingAt(worldX, cluster.y + cluster.h * 0.5, barriers);
    const sway = Math.max(-1, Math.min(1, (0.74 * pulseX + 0.26 * flutter) * damp));
    const u = (sway + 1) * 0.5 * (cluster.frames - 1);
    const frame = Math.max(0, Math.min(cluster.frames - 1, Math.round(u)));
    return { u: u, frame: frame, topShift: sway * 4 * (cluster.stepPx || 0) };
  }

  /**
   * Returns the discrete 9-state flow index [0..8] for audit and wind-shadow verification.
   * @param {Object} cluster - Cluster descriptor.
   * @param {number} tileX - Parent tile world X origin.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} phaseTime - Interpolated simulation time in seconds.
   * @param {boolean} reducedMotion - True when prefers-reduced-motion locks to frame 4.
   * @returns {number} Mapped flow-state index in [0, cluster.frames - 1].
   */
  computeClusterFrame(cluster, tileX, flowField, barriers, phaseTime, reducedMotion) {
    return this.computeClusterState(cluster, tileX, flowField, barriers, phaseTime, reducedMotion).frame;
  }

  /**
   * Checks whether a flora cluster horizontal center falls inside a floor boulder core.
   * @param {number} wx - World left X coordinate of the cluster.
   * @param {number} w - Cluster pixel width.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {boolean} True when buried beneath a solid floor rock barrier.
   */
  isBuriedByFloorRock(wx, w, barriers) {
    const cx = wx + w * 0.5;
    for (let i = 0; i < (barriers || []).length; i++) {
      const b = barriers[i];
      if (b.variant === 2 && cx > b.x + 110 && cx < b.x + b.width - 110) { return true; }
    }
    return false;
  }

  /**
   * Checks sheared screen visibility across the dynamic viewport width while excluding floor rock cores.
   * @param {Object} c - Floor flora cluster descriptor.
   * @param {number} tileX - World X origin of the parent tile.
   * @param {number} topShift - Active horizontal top-edge shear in pixels.
   * @param {number} cameraX - Active camera X offset.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {boolean} True when visible in the dynamic viewport and clear of solid floor rocks.
   */
  isClusterRenderable(c, tileX, topShift, cameraX, barriers) {
    const wx = tileX + c.x;
    const left = wx + cameraX + Math.min(0, topShift);
    const right = wx + c.w + cameraX + Math.max(0, topShift);
    if (right <= 0 || left >= DrawableObject.viewportWidth || !this.isCachedReady(c.path)) { return false; }
    return !this.isBuriedByFloorRock(wx, c.w, barriers);
  }

  /**
   * Returns active world-space bounding boxes of all visible flora clusters and occluders.
   * @param {Array<Barrier>} [barriers=[]] - Active level barriers.
   * @returns {Array<{wx: number, y: number, w: number, h: number, maxShift: number}>} Flora boxes.
   */
  getWorldFloraBoxes(barriers = []) {
    const out = [];
    for (let i = 0; i < this.worldTiles.length; i++) {
      const slot = this.worldTiles[i];
      if (slot.x >= 0 && slot.x < this.worldWidth) {
        this.collectTileFloraBoxes(slot, barriers, out);
      }
    }
    return out;
  }

  /**
   * Appends active flora clusters and foreground occluders from one tile slot.
   * @param {{x: number, def: Object}} slot - World tile slot descriptor.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {Array<Object>} out - Mutable world flora bounding box array.
   * @returns {void}
   */
  collectTileFloraBoxes(slot, barriers, out) {
    this.appendFloraList(out, slot.def.behindClusters, slot.x, barriers, false);
    this.appendFloraList(out, slot.def.frontClusters, slot.x, barriers, true);
    this.appendFloraList(out, slot.def.occluders, slot.x, barriers, false);
  }

  /**
   * Converts cluster or occluder specs into world bounds with maximum sway expansion.
   * @param {Array<Object>} out - Mutable output array.
   * @param {Array<Object>} list - Cluster or occluder list.
   * @param {number} tileX - Parent tile world X origin.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {boolean} checkRock - True when entries can be buried by floor boulders.
   * @returns {void}
   */
  appendFloraList(out, list, tileX, barriers, checkRock) {
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const wx = tileX + item.x;
      if (!checkRock || !this.isBuriedByFloorRock(wx, item.w, barriers)) {
        out.push({ wx: wx, y: item.y, w: item.w, h: item.h, maxShift: 4 * (item.stepPx || 0), canHide: Boolean(item.canHide) });
      }
    }
  }

  /**
   * Draws all floor tiles at rest without external flow pacing.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    this.drawWithFlow(ctx, 0, null, [], 1, false);
  }

  /**
   * Renders visible v2 floor tiles and C-infinity sheared flora in exact 4-layer Z-order.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @param {boolean} [reducedMotion=false] - True to lock flora to frame 4 with 0 shear.
   * @returns {void}
   */
  drawWithFlow(ctx, cameraX, flowField, barriers, alpha = 1, reducedMotion = false) {
    let phaseTime = 0;
    if (flowField) { phaseTime = flowField.getInterpolatedTimeSec(alpha); }
    ctx.save();
    ctx.translate(cameraX, 0);
    for (let i = 0; i < this.worldTiles.length; i++) {
      const slot = this.worldTiles[i];
      if (this.isSpanVisible(slot.x - 48, this.tileWidth + 98, cameraX)) {
        this.drawSingleTile(ctx, slot, cameraX, flowField, barriers, phaseTime, reducedMotion);
      }
    }
    ctx.restore();
  }

  /**
   * Draws one visible floor tile in behind_floor, static_floor, cluster, occluder order.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, def: Object}} slot - Active tile slot descriptor.
   * @param {number} cameraX - Active camera X offset.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} phaseTime - Interpolated simulation time in seconds.
   * @param {boolean} reducedMotion - True when prefers-reduced-motion locks sway to 0.
   * @returns {void}
   */
  drawSingleTile(ctx, slot, cameraX, flowField, barriers, phaseTime, reducedMotion) {
    this.drawClusterList(ctx, slot.def.behindClusters, slot.x, cameraX, flowField, barriers, phaseTime, reducedMotion);
    this.drawStaticFloor(ctx, slot.def.floorPath, slot.x, cameraX);
    this.drawClusterList(ctx, slot.def.frontClusters, slot.x, cameraX, flowField, barriers, phaseTime, reducedMotion);
    this.drawOccluderList(ctx, slot.def.occluders, slot.x, cameraX);
  }

  /**
   * Blits the 1:1 cached 2050x576 static sand floor base sprite with 2px subpixel bleed.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {string} path - Relative path of static floor base PNG.
   * @param {number} tileX - World X origin of this tile.
   * @param {number} cameraX - Active camera X offset.
   * @returns {void}
   */
  drawStaticFloor(ctx, path, tileX, cameraX) {
    if (!this.isSpanVisible(tileX, this.tileWidth + 2, cameraX) || !this.isCachedReady(path)) { return; }
    ctx.drawImage(this.getStaticFloorSurface(path), tileX, this.floorCropY, this.tileWidth + 2, this.floorCropH);
  }

  /**
   * Renders visible unobstructed clusters via continuous Frame-4 root-anchored shear.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Array<Object>} list - Cluster descriptor list.
   * @param {number} tileX - World X origin of parent tile.
   * @param {number} cameraX - Active camera X offset.
   * @param {FlowField|null} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} phaseTime - Interpolated simulation time in seconds.
   * @param {boolean} reducedMotion - True when prefers-reduced-motion locks sway to 0.
   * @returns {void}
   */
  drawClusterList(ctx, list, tileX, cameraX, flowField, barriers, phaseTime, reducedMotion) {
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const st = this.computeClusterState(c, tileX, flowField, barriers, phaseTime, reducedMotion);
      if (this.isClusterRenderable(c, tileX, st.topShift, cameraX, barriers)) {
        this.drawShearedCluster(ctx, c, tileX, st.topShift);
      }
    }
  }

  /**
   * Central &&-gate verifying affine transform support and non-zero shear before flora tilt.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} topShift - Continuous horizontal shift at top edge in pixels.
   * @returns {boolean} True when ctx.transform shear should wrap the draw call.
   */
  canApplyFloraShear(ctx, topShift) {
    return Boolean(ctx && ctx.transform && topShift !== 0);
  }

  /**
   * Draws isolated neutral frame 4 with continuous affine root-shear (0px shift at y+h).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} c - Cluster descriptor.
   * @param {number} tileX - World X origin of parent tile.
   * @param {number} topShift - Continuous horizontal shift at top edge in pixels.
   * @returns {void}
   */
  drawShearedCluster(ctx, c, tileX, topShift) {
    const base = this.getClusterBaseSurface(c);
    const shearC = -topShift / c.h;
    const useShear = this.canApplyFloraShear(ctx, topShift);
    if (useShear) { ctx.save(); ctx.transform(1, 0, shearC, 1, -shearC * (c.y + c.h), 0); }
    if (base) { ctx.drawImage(base, tileX + c.x, c.y, c.w, c.h); }
    else { ctx.drawImage(this.imageCache[c.path], this.reducedMotionFrame * c.w, 0, c.w, c.h, tileX + c.x, c.y, c.w, c.h); }
    if (useShear) { ctx.restore(); }
  }

  /**
   * Renders visible 1:1 foreground rock and sand occluders masking plant bases.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Array<Object>} list - Occluder descriptor list.
   * @param {number} tileX - World X origin of parent tile.
   * @param {number} cameraX - Active camera X offset.
   * @returns {void}
   */
  drawOccluderList(ctx, list, tileX, cameraX) {
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (this.isSpanVisible(tileX + o.x, o.w, cameraX) && this.isCachedReady(o.path)) {
        let img = this.imageCache[o.path];
        if (this.isDarkTheme) { img = Stage2AbyssBuilder.getOrBakeAbyssSurface(img, "occ|" + o.path, o.w, o.h, 0, 0, img.naturalWidth, img.naturalHeight); }
        ctx.drawImage(img, tileX + o.x, o.y, o.w, o.h);
      }
    }
  }
}
