/**
 * Preloads and renders Meshy collision VFX bursts and afflicted status overlays in drawScene.
 */
class CreatureVfxRenderer {
  vfxImageCache = {};
  POISON_FRAMES = [
    "assets/vfx/creature-collision/poison-1.png",
    "assets/vfx/creature-collision/poison-2.png",
    "assets/vfx/creature-collision/poison-3.png",
    "assets/vfx/creature-collision/poison-4.png",
  ];
  ELECTRO_FRAMES = [
    "assets/vfx/creature-collision/electro-1.png",
    "assets/vfx/creature-collision/electro-2.png",
    "assets/vfx/creature-collision/electro-3.png",
    "assets/vfx/creature-collision/electro-4.png",
  ];
  BUMP_FRAMES = [
    "assets/vfx/creature-collision/bump-1.png",
    "assets/vfx/creature-collision/bump-2.png",
    "assets/vfx/creature-collision/bump-3.png",
    "assets/vfx/creature-collision/bump-4.png",
  ];

  /**
   * Preloads all 12 Meshy poison, electro, and normal-bump VFX sprites once during initialization.
   */
  constructor() {
    this.preloadVfxSprites();
  }

  /**
   * Preloads all Meshy-synthesized poison, electro, and normal-bump frames once during init.
   * @returns {void}
   */
  preloadVfxSprites() {
    this.preloadFrameList(this.POISON_FRAMES);
    this.preloadFrameList(this.ELECTRO_FRAMES);
    this.preloadFrameList(this.BUMP_FRAMES);
  }

  /**
   * Caches an ordered list of VFX sprite paths into vfxImageCache without runtime allocations.
   * @param {Array<string>} paths - Relative PNG sprite paths.
   * @returns {void}
   */
  preloadFrameList(paths) {
    if (typeof Image !== "function") { return; }
    for (let i = 0; i < paths.length; i++) {
      const img = new Image();
      img.src = paths[i];
      this.vfxImageCache[paths[i]] = img;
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
    if (char) { this.drawSharkyStatusOverlay(ctx, char, statusAnimSec); }
    this.drawBurstList(ctx, cameraX, vfxPool);
  }

  /**
   * Draws active looping Meshy poison or electro sprite overlay centered on Sharkie hitbox.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharkie instance.
   * @param {number} statusAnimSec - Accumulated deterministic status animation clock in seconds.
   * @returns {void}
   */
  drawSharkyStatusOverlay(ctx, char, statusAnimSec) {
    if (!char.isStunned() && !char.isPoisoned()) { return; }
    const c = char.getCollisionCenter();
    const frameIdx = Math.floor(statusAnimSec * 8) % 3;
    if (char.isPoisoned()) { this.drawCachedFrame(ctx, this.POISON_FRAMES[frameIdx], c.cx, c.cy, 210, 0.9); }
    if (char.isStunned()) { this.drawCachedFrame(ctx, this.ELECTRO_FRAMES[frameIdx], c.cx, c.cy, 210, 0.95); }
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
   * Draws the active looping Meshy poison or electro frame centered on one afflicted enemy.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Enemy} enemy - Afflicted enemy instance.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @param {number} statusAnimSec - Accumulated deterministic status animation clock in seconds.
   * @returns {void}
   */
  drawCreatureStatusSprite(ctx, enemy, alpha, statusAnimSec) {
    const cx = enemy.prevX + (enemy.x - enemy.prevX) * alpha + enemy.width * 0.5;
    const cy = enemy.prevY + (enemy.y - enemy.prevY) * alpha + enemy.height * 0.5;
    const frameIdx = Math.floor(statusAnimSec * 8) % 3;
    if (enemy.isPoisoned()) {
      this.drawCachedFrame(ctx, this.POISON_FRAMES[frameIdx], cx, cy, 192, 1);
    }
    if (enemy.isStunned()) {
      this.drawCachedFrame(ctx, this.ELECTRO_FRAMES[frameIdx], cx, cy, 192, 1);
    }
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
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.drawImage(img, cx - size * 0.5, cy - size * 0.5, size, size);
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
      if (sx + 120 > 0 && sx - 120 < 2048) {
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
    const idx = Math.floor(progress * 4);
    const fade = 1 - progress * 0.65;
    if (item.kind === "NORMAL_BUMP") {
      this.drawCachedFrame(ctx, this.BUMP_FRAMES[idx], item.x, item.y, 192, fade);
    }
    if (item.kind === "ELECTRO_SPARK" || item.kind === "SHORT_CIRCUIT" || item.kind === "DUAL_CLASH") {
      this.drawCachedFrame(ctx, this.ELECTRO_FRAMES[idx], item.x, item.y, 192, fade);
    }
    if (item.kind === "POISON_BUBBLE" || item.kind === "ACID_BUBBLE" || item.kind === "DUAL_CLASH") {
      this.drawCachedFrame(ctx, this.POISON_FRAMES[idx], item.x, item.y, 192, fade);
    }
  }
}
