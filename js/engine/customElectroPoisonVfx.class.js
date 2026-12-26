/**
 * Renders full-body electric-blue shock flashes, clean green poison silhouette tints, and ringless Bump cues.
 */
class CustomElectroPoisonVfx {
  static TINT_POOL = {};

  /**
   * Computes high-frequency 22-Hz lightning-blue silhouette flash parameters for electro shock.
   * @param {number} timerSec - Deterministic electro timer or animation clock in seconds.
   * @returns {{color: string, alpha: number}} Full-body silhouette tint spec.
   */
  static resolveElectroSpec(timerSec) {
    if (Math.floor(timerSec * 22) % 2 === 0) {
      return { color: "#00D8FF", alpha: 0.72 };
    }
    return { color: "#A4FAFF", alpha: 0.84 };
  }

  /**
   * Computes pulsing toxic-green silhouette tint parameters for poison affliction.
   * @param {number} timerSec - Deterministic poison timer or animation clock in seconds.
   * @param {number} baseAlpha - Baseline tint opacity in [0, 1].
   * @returns {{color: string, alpha: number}} Full-body silhouette tint spec.
   */
  static resolvePoisonSpec(timerSec, baseAlpha) {
    return { color: "#38E82C", alpha: baseAlpha + Math.sin(timerSec * 8) * 0.08 };
  }

  /**
   * Computes deterministic shock and poison displacement jitter for playable Sharky.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} statusAnimSec - Deterministic status clock in seconds.
   * @returns {{jx: number, jy: number}} Pixel jitter offset for this render frame.
   */
  static computeSharkyJitter(char, statusAnimSec) {
    let jx = 0;
    let jy = 0;
    if (char.isStunned()) {
      jx += Math.sin(statusAnimSec * 78) * 5.5;
      jy += Math.cos(statusAnimSec * 64) * 2.8;
    }
    if (char.isPoisoned()) {
      jx += Math.sin(statusAnimSec * 22) * 3;
      jy += Math.cos(statusAnimSec * 18) * 2;
    }
    return { jx: jx, jy: jy };
  }

  /**
   * Returns a size-pooled scratch OffscreenCanvas without per-frame GPU texture reallocations.
   * @param {number} w - Target pixel width.
   * @param {number} h - Target pixel height.
   * @returns {OffscreenCanvas|null} Pooled scratch OffscreenCanvas or null.
   */
  static getScratchSurface(w, h) {
    if (!DrawableObject.hasOffscreenCanvas() || w <= 0 || h <= 0) { return null; }
    const key = w + "x" + h;
    if (!CustomElectroPoisonVfx.TINT_POOL[key]) {
      CustomElectroPoisonVfx.TINT_POOL[key] = new OffscreenCanvas(w, h);
    }
    return CustomElectroPoisonVfx.TINT_POOL[key];
  }

  /**
   * Paints an entity's sprite silhouette onto the scratch buffer tinted strictly via source-atop.
   * @param {OffscreenCanvasRenderingContext2D} tCtx - Scratch 2D context.
   * @param {Enemy|Character} entity - Source entity with getOrBakeSurface.
   * @param {number} w - Target pixel width.
   * @param {number} h - Target pixel height.
   * @param {{color: string, alpha: number}} spec - Fill color and alpha spec.
   * @returns {void}
   */
  static paintSilhouetteTint(tCtx, entity, w, h, spec) {
    const base = entity.getOrBakeSurface(w, h);
    tCtx.clearRect(0, 0, w, h);
    tCtx.globalCompositeOperation = "source-over";
    tCtx.save();
    if (entity.otherDirection) { tCtx.translate(w, 0); tCtx.scale(-1, 1); }
    tCtx.drawImage(base, 0, 0, w, h);
    tCtx.restore();
    tCtx.globalCompositeOperation = "source-atop";
    tCtx.fillStyle = spec.color;
    tCtx.globalAlpha = spec.alpha;
    tCtx.fillRect(0, 0, w, h);
    tCtx.globalAlpha = 1;
  }

  /**
   * Central &&-gate verifying loaded sprite and valid scratch 2D context before silhouette tinting.
   * @param {Enemy|Character} entity - Target entity.
   * @param {OffscreenCanvasRenderingContext2D|null} tCtx - Scratch 2D context.
   * @returns {boolean} True when tinted silhouette blit may execute.
   */
  static canDrawTinted(entity, tCtx) {
    return Boolean(entity && entity.isImageLoaded && entity.isImageLoaded() && tCtx && tCtx.clearRect);
  }

  /**
   * Draws an entity's full-body tinted silhouette via 1:1 GPU blit without expensive shadowBlur passes.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Enemy|Character} entity - Target entity.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @param {{color: string, alpha: number}} spec - Fill color and alpha spec.
   * @returns {boolean} True when the tinted silhouette was drawn.
   */
  static drawTintedEntity(ctx, entity, alpha, spec) {
    const w = Math.round(entity.width); const h = Math.round(entity.height);
    const surf = CustomElectroPoisonVfx.getScratchSurface(w, h);
    const tCtx = surf && surf.getContext("2d");
    if (!CustomElectroPoisonVfx.canDrawTinted(entity, tCtx)) { return false; }
    CustomElectroPoisonVfx.paintSilhouetteTint(tCtx, entity, w, h, spec);
    ctx.drawImage(surf, entity.prevX + (entity.x - entity.prevX) * alpha, entity.prevY + (entity.y - entity.prevY) * alpha, w, h);
    return true;
  }

  /**
   * Classifies any marine entity or Sharky into its silhouette profile.
   * @param {Enemy|Character} entity - Target creature or playable Sharky.
   * @returns {string} One of "sharky", "jelly", or "puffer".
   */
  resolveProfile(entity) {
    if (typeof Character === "function" && entity instanceof Character) { return "sharky"; }
    if (typeof JellyFish === "function" && entity instanceof JellyFish) { return "jelly"; }
    return "puffer";
  }

  /**
   * Computes the interpolated body-fitted bounding rectangle for any creature or Sharky stage.
   * @param {Enemy|Character} entity - Target entity.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @returns {{x: number, y: number, w: number, h: number, mirrored: boolean}} Interpolated body box.
   */
  computeBodyBox(entity, alpha) {
    const rx = entity.prevX + (entity.x - entity.prevX) * alpha;
    const ry = entity.prevY + (entity.y - entity.prevY) * alpha;
    const off = entity.offset || { top: 0, bottom: 0, left: 0, right: 0 };
    const w = Math.max(24, entity.width - off.left - off.right);
    const h = Math.max(24, entity.height - off.top - off.bottom);
    return { x: rx + off.left, y: ry + off.top, w: w, h: h, mirrored: Boolean(entity.otherDirection) };
  }

  /**
   * Renders Sharky's full-body lightning-blue electric shock flash with synchronized jitter.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Enemy|Character} entity - Shocked creature or Sharky.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @param {number} statusAnimSec - Deterministic status clock in seconds.
   * @returns {void}
   */
  drawCustomElectro(ctx, entity, alpha, statusAnimSec) {
    if (this.resolveProfile(entity) !== "sharky") { return; }
    const j = CustomElectroPoisonVfx.computeSharkyJitter(entity, statusAnimSec);
    const spec = CustomElectroPoisonVfx.resolveElectroSpec(statusAnimSec);
    ctx.save();
    ctx.translate(j.jx, j.jy);
    CustomElectroPoisonVfx.drawTintedEntity(ctx, entity, alpha, spec);
    ctx.restore();
  }

  /**
   * Draws clean ringless Poison micro-bubbles and Sharky's green silhouette tint overlay.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Enemy|Character} entity - Poisoned creature or Sharky.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @param {number} statusAnimSec - Deterministic status clock in seconds.
   * @returns {void}
   */
  drawCustomPoison(ctx, entity, alpha, statusAnimSec) {
    if (this.resolveProfile(entity) === "sharky") {
      const j = CustomElectroPoisonVfx.computeSharkyJitter(entity, statusAnimSec);
      const spec = CustomElectroPoisonVfx.resolvePoisonSpec(statusAnimSec, 0.48);
      ctx.save();
      ctx.translate(j.jx, j.jy);
      CustomElectroPoisonVfx.drawTintedEntity(ctx, entity, alpha, spec);
      ctx.restore();
    }
    this.drawRisingPoisonMicroBubbles(ctx, this.computeBodyBox(entity, alpha), statusAnimSec);
  }

  /**
   * Draws 3 tiny organic rising poison micro-bubbles drifting upward above the poisoned creature.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, w: number, h: number}} box - Entity body box.
   * @param {number} t - Deterministic status clock in seconds.
   * @returns {void}
   */
  drawRisingPoisonMicroBubbles(ctx, box, t) {
    if (!ctx.ellipse) { return; }
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const cycle = (t * 0.85 + i * 0.34) % 1;
      const bx = box.x + box.w * (0.26 + i * 0.24) + Math.sin(t * 4 + i * 2.1) * 5;
      const by = box.y + box.h * 0.14 - cycle * 34;
      const rad = (3.4 + (i % 2) * 1.8) * (1 - cycle * 0.35);
      this.drawSingleMicroBubble(ctx, bx, by, rad, 1 - cycle * 0.85);
    }
    ctx.restore();
  }

  /**
   * Renders one tiny glossy toxic-green bubble using ctx.ellipse without any ring halo.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} x - Center X coordinate.
   * @param {number} y - Center Y coordinate.
   * @param {number} r - Bubble radius in pixels.
   * @param {number} alpha - Opacity alpha in [0, 1].
   * @returns {void}
   */
  drawSingleMicroBubble(ctx, x, y, r, alpha) {
    ctx.globalAlpha = Math.max(0, alpha * 0.85);
    ctx.fillStyle = "#52FF3B";
    ctx.strokeStyle = "#147A24";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  /**
   * Renders 4 tiny outward toxic droplets at a poison collision midpoint without any ring.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, ageSec: number, maxAgeSec: number, phase: number}} item - VFX entry.
   * @param {number} fade - Opacity alpha in [0, 1].
   * @returns {void}
   */
  drawPoisonSplash(ctx, item, fade) {
    if (!ctx.ellipse) { return; }
    const p = Math.min(1, item.ageSec / item.maxAgeSec);
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const ang = item.phase + i * 1.57 + 0.4;
      const dist = 12 + p * 38;
      this.drawSingleMicroBubble(ctx, item.x + Math.cos(ang) * dist, item.y + Math.sin(ang) * dist - p * 16, 4.5 * (1 - p * 0.4), fade);
    }
    ctx.restore();
  }
}
