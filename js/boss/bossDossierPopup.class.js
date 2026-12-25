/**
 * Animated 4-slide Boss Dossier modal (Stealth, Critical Zones w/ silhouette tint, Projectiles, Haki Mode).
 */
class BossDossierPopup extends BaseOverlayPopup {
  slideIndex = 0; slideCount = 4; slideClockSec = 0; animSec = 0;
  rafId = null; lastTs = 0; boundLoop = null;
  maskCanvas = null; maskCtx = null;
  sharkyImg = null; floraImg = null; coinImg = null; bottleImg = null; orbEImg = null; orbPImg = null;
  slides = [];

  /**
   * Initializes BossDossierPopup extending BaseOverlayPopup with 4 slides and preloaded art.
   * @param {GameEngine} engine - Active GameEngine instance.
   */
  constructor(engine) {
    super(engine, "boss-dossier-overlay");
    this.boundLoop = this.renderLoop.bind(this);
    this.initSlideData();
    this.preloadDossierArt();
  }

  /**
   * Defines the 4 ordered tactical slides matching the 4 progress indicator dots.
   * @returns {void}
   */
  initSlideData() {
    this.slides = [
      { tag: "1 · STEALTH & HUNT", hint: "Use stealth to avoid detection and plan your next move to hunt the Beast." },
      { tag: "2 · CRITICAL ZONES", hint: "Hit the red HEAD for Critical 2x & Wounded DoT, or slash the green TAIL for 1.5x!" },
      { tag: "3 · AVOID PROJECTILES", hint: "Dodge homing Electro & Poison orbs — or shoot them to turn them into loot!" },
      { tag: "4 · HAKI MODE (< 40% HP)", hint: "Below 40% HP the Boss unleashes Haki Mode with razor fangs & 3x3 rapid volleys!" },
    ];
  }

  /**
   * Preloads lightweight preview images used inside the Boss Dossier animation canvas.
   * @returns {void}
   */
  preloadDossierArt() {
    if (typeof Image !== "function") { return; }
    this.sharkyImg = this.loadImg("assets/sharkie/swim/1.png");
    this.floraImg = this.loadImg("assets/ui/portrait-lock/seaweed-green.png");
    this.coinImg = this.loadImg("assets/hud/icons/coin.png");
    this.bottleImg = this.loadImg("assets/hud/icons/poison.png");
    this.orbEImg = this.loadImg("assets/vfx/boss/lightning-orb-1.png");
    this.orbPImg = this.loadImg("assets/vfx/boss/poison-orb-1.png");
  }

  /**
   * Creates and returns a single preloaded Image element for a relative path.
   * @param {string} src - Relative asset path.
   * @returns {HTMLImageElement} Preloaded image reference.
   */
  loadImg(src) {
    const im = new Image(); im.src = src; return im;
  }

  /**
   * Opens the Boss Dossier modal, pauses gameplay, syncs Desktop/Mobile CTA text, and starts canvas loop.
   * @returns {void}
   */
  openDossier() {
    if (this.engine && this.engine.debugPanel && this.engine.debugPanel.isOpen) { this.engine.debugPanel.togglePanel(); }
    this.slideIndex = 0; this.slideClockSec = 0; this.animSec = 0; this.lastTs = 0;
    super.pauseAndShow();
    this.syncHeaderAndCta(); this.syncSlideDom();
    if (typeof focusElementDom === "function") { focusElementDom("boss-dossier-continue-btn"); }
    if (typeof requestAnimationFrame === "function" && !this.rafId) { this.rafId = requestAnimationFrame(this.boundLoop); }
  }

  /**
   * Closes the Boss Dossier modal, stops the animation loop (0-GPU-Idle), and resumes the Boss Fight.
   * @returns {void}
   */
  confirmContinue() {
    if (!this.isOpen) { return; }
    if (this.rafId && typeof cancelAnimationFrame === "function") { cancelAnimationFrame(this.rafId); }
    this.rafId = null;
    super.resumeAndHide();
    if (typeof focusElementDom === "function") { focusElementDom("game-canvas"); }
  }

  /**
   * Jumps directly to a requested slide index (0..3) and resets the auto-advance timer.
   * @param {number} idx - Target slide index in [0, 3].
   * @returns {void}
   */
  selectSlide(idx) {
    this.slideIndex = Math.max(0, Math.min(this.slideCount - 1, Math.floor(idx)));
    this.slideClockSec = 0;
    this.syncSlideDom();
  }

  /**
   * Handles Enter, ArrowLeft/ArrowRight, and F9 keys while the Boss Dossier modal is open.
   * @param {KeyboardEvent} event - Browser keyboard event.
   * @returns {boolean} True when the key event was consumed.
   */
  handleKeyDown(event) {
    if (!this.isOpen || !event || event.code === "Escape") { return false; }
    if (event.code === "Enter" || event.code === "Space") { event.preventDefault(); this.confirmContinue(); return true; }
    if (event.code === "ArrowRight") { event.preventDefault(); this.selectSlide((this.slideIndex + 1) % this.slideCount); return true; }
    if (event.code === "ArrowLeft") { event.preventDefault(); this.selectSlide((this.slideIndex + this.slideCount - 1) % this.slideCount); return true; }
    return true;
  }

  /**
   * Updates Boss species title and Desktop ("PRESS ENTER") vs Mobile ("TAP") pulsing button label.
   * @returns {void}
   */
  syncHeaderAndCta() {
    const boss = this.engine && this.engine.bossCutscene && this.engine.bossCutscene.boss;
    const isMosa = BossMosasaurusStages.isMosaActive(boss);
    let title = "PREDATOR BOSS"; if (isMosa) { title = "MOSASAURUS"; }
    let cta = "PRESS ENTER TO CONTINUE";
    if (typeof isMobileControlsHiddenDom === "function" && isMobileControlsHiddenDom()) { cta = "TAP TO CONTINUE"; }
    if (typeof renderTextById === "function") {
      renderTextById("dossier-boss-name", title);
      renderTextById("boss-dossier-continue-btn", cta);
    }
  }

  /**
   * Synchronizes the active slide tag, hint text, and 4 progress dot highlight classes.
   * @returns {void}
   */
  syncSlideDom() {
    const cur = this.slides[this.slideIndex];
    if (typeof renderTextById === "function") {
      renderTextById("dossier-slide-tag", cur.tag);
      renderTextById("dossier-hint-text", cur.hint);
    }
    for (let i = 0; i < this.slideCount; i++) {
      if (typeof setElementClassStateDom === "function") {
        setElementClassStateDom("dossier-dot-" + i, "dossier-dot--active", i === this.slideIndex);
      }
    }
  }

  /**
   * Runs the lightweight canvas animation loop strictly while the Boss Dossier modal is open.
   * @param {number} ts - Timestamp in milliseconds.
   * @returns {void}
   */
  renderLoop(ts) {
    if (!this.isOpen) { this.rafId = null; return; }
    if (this.lastTs === 0) { this.lastTs = ts; }
    const dt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts; this.animSec += dt; this.slideClockSec += dt;
    if (this.slideClockSec >= 3.8) { this.slideClockSec = 0; this.slideIndex = (this.slideIndex + 1) % this.slideCount; this.syncSlideDom(); }
    this.drawCanvasFrame();
    this.rafId = requestAnimationFrame(this.boundLoop);
  }

  /**
   * Clears and paints the sunlit ocean backdrop and currently selected Dossier slide animation.
   * @returns {void}
   */
  drawCanvasFrame() {
    const cv = (typeof document !== "undefined") && document.getElementById("boss-dossier-canvas");
    if (!cv || typeof cv.getContext !== "function") { return; }
    const ctx = cv.getContext("2d"); if (!ctx) { return; }
    this.drawOceanBackdrop(ctx, cv.width, cv.height);
    if (this.slideIndex === 0) { this.drawStealthSlide(ctx, cv.width, cv.height); }
    else if (this.slideIndex === 1) { this.drawCriticalZoneSlide(ctx, cv.width, cv.height); }
    else if (this.slideIndex === 2) { this.drawProjectileSlide(ctx, cv.width, cv.height); }
    else { this.drawHakiSlide(ctx, cv.width, cv.height); }
  }

  /**
   * Paints a vibrant sunlit ocean gradient and subtle animated rays across the Dossier stage.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} w - Canvas width.
   * @param {number} h - Canvas height.
   * @returns {void}
   */
  drawOceanBackdrop(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#0b5d96"); grad.addColorStop(0.65, "#062c52"); grad.addColorStop(1, "#04162c");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(180, 240, 255, 0.08)";
    for (let i = 0; i < 4; i++) {
      const rx = 120 + i * 230 + Math.sin(this.animSec * 0.9 + i) * 28;
      ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 68, 0); ctx.lineTo(rx - 40, h); ctx.lineTo(rx - 120, h); ctx.closePath(); ctx.fill();
    }
  }

  /**
   * Returns the active Boss sprite image for a given mode (Mosasaurus or Orca fallback).
   * @param {string} mode - Mode key ("floating", "attack", etc.).
   * @param {boolean} useHaki - True to return the Haki Evolution 1 sprite.
   * @returns {HTMLImageElement|null} Loaded Boss sprite image or null.
   */
  getActiveBossSprite(mode, useHaki) {
    const boss = this.engine && this.engine.bossCutscene && this.engine.bossCutscene.boss;
    if (!boss || !boss.imageCache) { return null; }
    let base = "assets/enemies/final-boss/";
    if (BossMosasaurusStages.isMosaActive(boss)) { base = "assets/enemies/mosasaurus_boss/"; if (useHaki) { base = "assets/enemies/mosasaurus_evolution_1/"; } }
    else if (useHaki) { base = "assets/enemies/boss_evolution_1/"; }
    let idx = 1; if (mode === "attack") { idx = 3; }
    return boss.imageCache[base + mode + "/" + idx + ".png"] || boss.img || null;
  }

  /**
   * Renders Slide 1: Sharky hiding in reef flora while the searching Boss passes overhead with ??.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} w - Canvas width.
   * @param {number} h - Canvas height.
   * @returns {void}
   */
  drawStealthSlide(ctx, w, h) {
    const bossImg = this.getActiveBossSprite("floating", false);
    const sway = Math.sin(this.animSec * 2.2) * 14;
    if (this.sharkyImg && this.sharkyImg.complete) {
      ctx.save(); ctx.globalAlpha = 0.42 + 0.14 * Math.sin(this.animSec * 3);
      ctx.drawImage(this.sharkyImg, 130, 225, 220, 140); ctx.restore();
    }
    if (this.floraImg && this.floraImg.complete) { ctx.drawImage(this.floraImg, 105 + sway * 0.25, 175, 145, 275); }
    if (bossImg && bossImg.complete) { ctx.drawImage(bossImg, 440 + Math.sin(this.animSec * 1.6) * 28, -25 + Math.cos(this.animSec * 2) * 10, 440, 360); }
    ctx.fillStyle = "#88ffff"; ctx.font = "900 44px system-ui, sans-serif"; ctx.fillText("??", 610, 128 + sway * 0.4);
  }

  /**
   * Renders Slide 2: Direct silhouette-masked RED Head and GREEN Tail tints on the Boss (zero circles!).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} w - Canvas width.
   * @param {number} h - Canvas height.
   * @returns {void}
   */
  drawCriticalZoneSlide(ctx, w, h) {
    const img = this.getActiveBossSprite("floating", false);
    if (!img || !img.complete || img.naturalWidth <= 0) { return; }
    const dw = 680; const dh = 553; const dx = (w - dw) * 0.5; const dy = -125;
    this.ensureMaskCanvas(dw, dh);
    this.paintTintedZones(img, dw, dh);
    ctx.drawImage(this.maskCanvas, dx, dy);
    this.drawZoneCallouts(ctx, w, h);
  }

  /**
   * Prepares the reusable offscreen canvas for pixel-exact source-atop silhouette tinting.
   * @param {number} dw - Target sprite draw width.
   * @param {number} dh - Target sprite draw height.
   * @returns {void}
   */
  ensureMaskCanvas(dw, dh) {
    if (!this.maskCanvas && typeof document !== "undefined") { this.maskCanvas = document.getElementById("boss-dossier-mask-canvas"); }
    if (this.maskCanvas && (this.maskCanvas.width !== dw || this.maskCanvas.height !== dh)) {
      this.maskCanvas.width = dw; this.maskCanvas.height = dh;
    }
    if (this.maskCanvas && !this.maskCtx && typeof this.maskCanvas.getContext === "function") {
      this.maskCtx = this.maskCanvas.getContext("2d");
    }
  }

  /**
   * Composites translucent red Head and green Tail zones strictly inside the Boss alpha mask (no circles).
   * @param {HTMLImageElement} img - Active Boss sprite image.
   * @param {number} dw - Offscreen draw width.
   * @param {number} dh - Offscreen draw height.
   * @returns {void}
   */
  paintTintedZones(img, dw, dh) {
    const mctx = this.maskCtx; if (!mctx) { return; }
    const pulse = 0.42 + 0.18 * Math.sin(this.animSec * 4.5);
    mctx.globalCompositeOperation = "source-over"; mctx.clearRect(0, 0, dw, dh); mctx.drawImage(img, 0, 0, dw, dh);
    mctx.globalCompositeOperation = "source-atop";
    mctx.fillStyle = "rgba(255, 42, 74, " + pulse + ")"; mctx.fillRect(0, 0, dw * 0.28, dh);
    mctx.fillStyle = "rgba(0, 230, 118, " + pulse + ")"; mctx.fillRect(dw * 0.72, 0, dw * 0.28, dh);
    mctx.globalCompositeOperation = "source-over";
  }

  /**
   * Draws clean text callouts above the tinted Head (Critical 2x + DoT) and Tail (1.5x Bite/Fin Slap) zones.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} w - Canvas width.
   * @param {number} h - Canvas height.
   * @returns {void}
   */
  drawZoneCallouts(ctx, w, h) {
    if (w < 0 || h < 0) { return; }
    ctx.font = "900 20px system-ui, sans-serif";
    ctx.fillStyle = "#ff5e78"; ctx.fillText("HEAD · CRIT x2", 145, 92);
    ctx.font = "700 16px system-ui, sans-serif"; ctx.fillStyle = "#ffd6de"; ctx.fillText("Bite / Fin Slap → Wounded DoT", 145, 116);
    ctx.font = "900 20px system-ui, sans-serif"; ctx.fillStyle = "#35f293"; ctx.fillText("TAIL · x1 (x1.5)", 650, 92);
    ctx.font = "700 16px system-ui, sans-serif"; ctx.fillStyle = "#d4ffea"; ctx.fillText("Bite / Fin Slap → x1.5 Damage", 650, 116);
  }

  /**
   * Renders Slide 3: Homing Boss orbs, Sharky dodge, and projectile counter-collision turning into loot.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} w - Canvas width.
   * @param {number} h - Canvas height.
   * @returns {void}
   */
  drawProjectileSlide(ctx, w, h) {
    const t = (this.animSec * 0.45) % 1; const bossImg = this.getActiveBossSprite("attack", false);
    if (bossImg && bossImg.complete) { ctx.drawImage(bossImg, 540, -18, 420, 340); }
    const dodgeY = 235 + Math.sin(this.animSec * 4.2) * 58;
    if (this.sharkyImg && this.sharkyImg.complete) { ctx.drawImage(this.sharkyImg, 85, dodgeY, 195, 125); }
    if (t < 0.65) { this.drawSlideOrbs(ctx, 560 - t * 340, w, h); }
    else { this.drawSlideLoot(ctx, 355, 220); }
  }

  /**
   * Draws two animated incoming Electro and Poison orbs curving across Slide 3.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} ox - Current orb X position.
   * @param {number} w - Canvas width.
   * @param {number} h - Canvas height.
   * @returns {void}
   */
  drawSlideOrbs(ctx, ox, w, h) {
    if (w < 0 || h < 0) { return; }
    if (this.orbEImg && this.orbEImg.complete) { ctx.drawImage(this.orbEImg, ox, 150, 68, 68); }
    if (this.orbPImg && this.orbPImg.complete) { ctx.drawImage(this.orbPImg, ox + 30, 275, 68, 68); }
  }

  /**
   * Draws transformed Coin and Poison Bottle loot icons on Slide 3 after counter-collision.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} lx - Loot anchor X.
   * @param {number} ly - Loot anchor Y.
   * @returns {void}
   */
  drawSlideLoot(ctx, lx, ly) {
    if (this.coinImg && this.coinImg.complete) { ctx.drawImage(this.coinImg, lx, ly - 56, 62, 62); }
    if (this.bottleImg && this.bottleImg.complete) { ctx.drawImage(this.bottleImg, lx + 28, ly + 42, 58, 68); }
  }

  /**
   * Renders Slide 4: Obsidian-black Haki Mode (< 40% HP) with razor fangs and 3x3 rapid orb volley.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} w - Canvas width.
   * @param {number} h - Canvas height.
   * @returns {void}
   */
  drawHakiSlide(ctx, w, h) {
    const img = this.getActiveBossSprite("attack", true);
    if (img && img.complete) { ctx.drawImage(img, 390, -55, 520, 424); }
    const colX = 400 - ((this.animSec * 360) % 360);
    for (let r = 0; r < 3; r++) {
      let orb = this.orbEImg; if (r === 1) { orb = this.orbPImg; }
      if (orb && orb.complete) { ctx.drawImage(orb, colX, 98 + r * 92, 62, 62); }
    }
    ctx.fillStyle = "#ff477e"; ctx.font = "900 22px system-ui, sans-serif";
    ctx.fillText("HAKI MODE < 40% HP · 3×3 RAPID VOLLEY", 28, h - 28);
  }
}
