/**
 * Preloads and renders Meshy collision VFX bursts and afflicted status overlays in drawScene.
 */
class CreatureVfxRenderer {
  vfxImageCache = {};
  customVfx = null;
  STUN_FRAMES = [
    "assets/vfx/combat/stun-1.png",
    "assets/vfx/combat/stun-2.png",
  ];
  SLAP_FRAMES = [
    "assets/vfx/combat/slap-1.png",
    "assets/vfx/combat/slap-2.png",
  ];
  MORPH_FRAMES = [
    "assets/vfx/evolution/morph-1.png",
    "assets/vfx/evolution/morph-2.png",
    "assets/vfx/evolution/morph-3.png",
    "assets/vfx/evolution/morph-4.png",
  ];

  /**
   * Initializes custom ringless status VFX and preloads active combat and morph VFX frames.
   */
  constructor() {
    this.customVfx = new CustomElectroPoisonVfx();
    this.preloadVfxSprites();
  }

  /**
   * Preloads all active stun-halo, fin-slap, and evolution-morph VFX sprites once during init.
   * @returns {void}
   */
  preloadVfxSprites() {
    this.preloadFrameList(this.STUN_FRAMES);
    this.preloadFrameList(this.SLAP_FRAMES);
    this.preloadFrameList(this.MORPH_FRAMES);
  }

  /**
   * Caches an ordered list of VFX sprite paths into vfxImageCache without runtime allocations.
   * @param {Array<string>} paths - Relative PNG sprite paths.
   * @returns {void}
   */
  preloadFrameList(paths) {
    if (typeof Image !== "function") { return; }
    for (let i = 0; i < paths.length; i++) {
      let img;
      if (typeof DrawableObject === "function" && typeof DrawableObject.getOrCreateImage === "function") { img = DrawableObject.getOrCreateImage(paths[i]); }
      else { img = new Image(); img.src = paths[i]; }
      this.vfxImageCache[paths[i]] = img;
    }
  }

  /**
   * Pre-bakes stun-halo VFX frames at exact 132x132 render size before gameplay starts.
   * @returns {void}
   */
  warmupVfxBakes() {
    for (let i = 0; i < this.STUN_FRAMES.length; i++) {
      const path = this.STUN_FRAMES[i];
      const img = this.vfxImageCache[path];
      if (img && img.complete && img.naturalWidth > 0) { this.getBakedVfxSurface(path, img, 132); }
    }
  }

  /**
   * Renders preloaded Meshy status overlays and active collision sprite bursts during drawScene.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context in camera-translated foreground space.
   * @param {number} cameraX - Active camera X offset.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @param {Character|null} char - Optional playable Sharkie for status sprite overlay.
   * @param {Array<Object>} vfxPool - Active collision VFX burst entries.
   * @param {number} statusAnimSec - Accumulated deterministic status animation clock in seconds.
   * @returns {void}
   */
  drawVfx(ctx, cameraX, enemies, alpha, char, vfxPool, statusAnimSec) {
    this.drawStatusOverlays(ctx, cameraX, enemies, alpha, statusAnimSec);
    if (char) { this.drawSharkyStatusOverlay(ctx, char, alpha, statusAnimSec); }
    this.drawBurstList(ctx, cameraX, vfxPool);
  }

  /**
   * Draws body-fitted custom poison or electro effects directly on Sharky without circular rings.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharkie instance.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @param {number} statusAnimSec - Accumulated deterministic status animation clock in seconds.
   * @returns {void}
   */
  drawSharkyStatusOverlay(ctx, char, alpha, statusAnimSec) {
    if (!char.isStunned() && !char.isPoisoned()) { return; }
    if (char.isPoisoned()) { this.customVfx.drawCustomPoison(ctx, char, alpha, statusAnimSec); }
    if (char.isStunned()) { this.customVfx.drawCustomElectro(ctx, char, alpha, statusAnimSec); }
  }

  /**
   * Draws animated Meshy poison or electro sprite overlays on afflicted visible creatures.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @param {number} statusAnimSec - Accumulated deterministic status animation clock in seconds.
   * @returns {void}
   */
  drawStatusOverlays(ctx, cameraX, enemies, alpha, statusAnimSec) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if ((e.isStunned() || e.isPoisoned()) && e.isVisibleInViewport(cameraX, alpha)) {
        this.drawCreatureStatusSprite(ctx, e, alpha, statusAnimSec);
      }
    }
  }

  /**
   * Draws body-fitted custom poison micro-bubbles or custom electro arcs on one afflicted enemy.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Enemy} enemy - Afflicted enemy instance.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @param {number} statusAnimSec - Accumulated deterministic status animation clock in seconds.
   * @returns {void}
   */
  drawCreatureStatusSprite(ctx, enemy, alpha, statusAnimSec) {
    const cx = enemy.prevX + (enemy.x - enemy.prevX) * alpha + enemy.width * 0.5;
    const cy = enemy.prevY + (enemy.y - enemy.prevY) * alpha + enemy.height * 0.5;
    if (enemy.isPoisoned()) {
      this.customVfx.drawCustomPoison(ctx, enemy, alpha, statusAnimSec);
    }
    if (enemy.isStunned()) {
      this.drawEnemyStunOverlay(ctx, enemy, cx, cy, alpha, statusAnimSec);
    }
  }

  /**
   * Draws the golden dizzy stun halo when stunned by a bubble (electro uses full-body blue tint in Enemy).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Enemy} enemy - Stunned enemy.
   * @param {number} cx - Enemy center X.
   * @param {number} cy - Enemy center Y.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @param {number} statusAnimSec - Deterministic animation clock in seconds.
   * @returns {void}
   */
  drawEnemyStunOverlay(ctx, enemy, cx, cy, alpha, statusAnimSec) {
    if (enemy.stunSource === "BUBBLE") {
      const idx = Math.floor(statusAnimSec * 6) % 2;
      const haloY = cy - enemy.height * 0.36 + Math.sin(statusAnimSec * 8) * 4;
      this.drawCachedFrame(ctx, this.STUN_FRAMES[idx], cx, haloY, 132, 0.96);
    }
  }

  /**
   * Returns a cached 1:1 pre-scaled OffscreenCanvas for a VFX sprite frame at exact render size.
   * @param {string} path - Cached VFX sprite path.
   * @param {HTMLImageElement} img - Loaded VFX image.
   * @param {number} size - Square render size in pixels.
   * @returns {OffscreenCanvas|HTMLImageElement} Ready 1:1 surface or raw image fallback.
   */
  getBakedVfxSurface(path, img, size) {
    if (typeof OffscreenCanvas !== "function" || size <= 0) { return img; }
    const key = "vfx|" + path + "|" + size;
    if (!DrawableObject.bakedCache[key]) {
      const surf = new OffscreenCanvas(size, size);
      surf.getContext("2d").drawImage(img, 0, 0, img.naturalWidth || size, img.naturalHeight || size, 0, 0, size, size);
      DrawableObject.bakedCache[key] = surf;
    }
    return DrawableObject.bakedCache[key];
  }

  /**
   * Draws a single preloaded VFX sprite frame centered at (cx, cy) with specified alpha.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {string} path - Cached sprite path.
   * @param {number} cx - Center world X coordinate.
   * @param {number} cy - Center world Y coordinate.
   * @param {number} size - Square render size in pixels.
   * @param {number} opacity - Render alpha in [0, 1].
   * @returns {void}
   */
  drawCachedFrame(ctx, path, cx, cy, size, opacity) {
    const img = this.vfxImageCache[path];
    if (!img || !img.complete || img.naturalWidth === 0) { return; }
    const s = Math.round(size);
    const surf = this.getBakedVfxSurface(path, img, s);
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(surf, cx - s * 0.5, cy - s * 0.5, s, s);
    ctx.restore();
  }

  /**
   * Iterates over active collision VFX bursts and draws only viewport-visible sprite bursts.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @param {Array<Object>} vfxPool - Active collision VFX burst entries.
   * @returns {void}
   */
  drawBurstList(ctx, cameraX, vfxPool) {
    for (let i = 0; i < vfxPool.length; i++) {
      const item = vfxPool[i];
      const sx = item.x + cameraX;
      if (sx + 120 > 0 && sx - 120 < DrawableObject.viewportWidth) {
        this.drawSingleBurst(ctx, item);
      }
    }
  }

  /**
   * Draws the 4-frame animated Meshy bump, electro, and/or poison burst for one collision event.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{kind: string, x: number, y: number, ageSec: number, maxAgeSec: number}} item - VFX entry.
   * @returns {void}
   */
  drawSingleBurst(ctx, item) {
    const progress = Math.max(0, Math.min(0.999, item.ageSec / item.maxAgeSec));
    const fade = 1 - progress * 0.65;
    if (item.kind === "EVO_MORPH") {
      this.drawCachedFrame(ctx, this.MORPH_FRAMES[Math.floor(progress * 4)], item.x, item.y, 270 + progress * 90, 1 - progress * 0.35);
      return;
    }
    if (item.kind === "FIN_SLAP_HIT") { this.drawFinSlapBurst(ctx, item, progress, fade); return; }
    this.drawMatrixBurst(ctx, item, Math.floor(progress * 4), fade);
  }

  /**
   * Draws ringless poison droplet splashes at collision midpoints without thread lines or rings.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{kind: string, x: number, y: number, ageSec: number, maxAgeSec: number, phase: number}} item - VFX entry.
   * @param {number} idx - Unused legacy frame index preserved for signature clarity.
   * @param {number} fade - Opacity alpha in [0, 1].
   * @returns {void}
   */
  drawMatrixBurst(ctx, item, idx, fade) {
    if (item.kind === "POISON_BUBBLE" || item.kind === "ACID_BUBBLE" || item.kind === "DUAL_CLASH") {
      this.customVfx.drawPoisonSplash(ctx, item, fade);
    }
  }

  /**
   * Draws the directional Meshy Fin Slap water strike (slap-1 -> slap-2) at the impact point.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, dirX?: number}} item - VFX burst entry.
   * @param {number} progress - Normalized lifetime progress in [0, 1).
   * @param {number} fade - Opacity alpha in [0, 1].
   * @returns {void}
   */
  drawFinSlapBurst(ctx, item, progress, fade) {
    const idx = Math.floor(progress * 2);
    const img = this.vfxImageCache[this.SLAP_FRAMES[idx]];
    if (!img || !img.complete || img.naturalWidth === 0) { return; }
    const size = 168 + progress * 48;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(item.x, item.y);
    if (item.dirX && item.dirX < 0) { ctx.scale(-1, 1); }
    ctx.drawImage(img, -size * 0.5, -size * 0.5, size, size);
    ctx.restore();
  }
}
