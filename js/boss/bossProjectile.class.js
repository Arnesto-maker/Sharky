/**
 * Boss projectile extending MovableObject with flying -> lingering hazard -> drop conversion lifecycle.
 */
class BossProjectile extends MovableObject {
  static ORB_PATHS = [
    "assets/vfx/boss/lightning-orb-1.png",
    "assets/vfx/boss/lightning-orb-2.png",
    "assets/vfx/boss/poison-orb-1.png",
    "assets/vfx/boss/poison-orb-2.png",
  ];
  static ORB_SIZES = [72, 86, 88, 94];
  affinity = "ELECTRO";
  stage = "flying";
  active = true;
  readyForDrop = false;
  isEnraged = false;
  damage = 25;
  maxRangePx = 740;
  distancePx = 0;
  lingerSec = 2.6;
  maxLingerSec = 2.6;
  clockSec = 0;
  zoneRadiusPx = 54;
  orbFrames = [];

  /**
   * Initializes position, velocity, payload damage, bubble sprite, and interpolation snapshot.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} [cfg={}] - Projectile spawn, velocity, affinity, and range configuration.
   */
  constructor(canvas, cfg = {}) {
    super(canvas);
    const sz = cfg.sizePx || 88;
    this.width = sz;
    this.height = sz;
    this.x = (cfg.startX || 0) - this.width * 0.5;
    this.y = (cfg.startY || 0) - this.height * 0.5;
    this.configurePayload(cfg);
    this.saveRenderSnapshot();
  }

  /**
   * Computes exact normal-enemy base damage (25 ELECTRO / 35 POISON) scaled by 1.12 in Apex Enrage.
   * @param {string} affinity - Projectile affinity ("ELECTRO" or "POISON").
   * @param {boolean} isEnraged - True during Phase 3 Apex Enrage (HP < 40%).
   * @returns {number} Exact deterministic projectile damage.
   */
  static computeExactDamage(affinity, isEnraged) {
    let base = 25;
    if (affinity === "POISON") { base = 35; }
    if (isEnraged) { return Math.round(base * 112) / 100; }
    return base;
  }

  /**
   * Registers all four Boss orb sprites in DrawableObject.assetRegistry during boot initialization.
   * @returns {void}
   */
  static preloadSprites() {
    if (typeof Image !== "function") { return; }
    for (let i = 0; i < BossProjectile.ORB_PATHS.length; i++) {
      DrawableObject.getOrCreateImage(BossProjectile.ORB_PATHS[i]);
    }
  }

  /**
   * Pre-bakes all four Boss orb sprites across every combat and hunt size (72, 86, 88, 94 px).
   * @returns {void}
   */
  static warmupOrbBakes() {
    for (let i = 0; i < BossProjectile.ORB_SIZES.length; i++) {
      const sz = BossProjectile.ORB_SIZES[i];
      DrawableObject.prebakePathList(BossProjectile.ORB_PATHS, sz, sz);
    }
  }

  /**
   * Warms up Boss orb bakes, all eight Boss bubble armor frames, and entrance keyframes before Start.
   * @param {FinalBoss|null} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  static warmupBossVisuals(boss) {
    BossProjectile.warmupOrbBakes();
    if (!boss) { return; }
    if (boss.bubbleEffect && typeof boss.bubbleEffect.warmupBakes === "function") {
      boss.bubbleEffect.warmupBakes(boss.bubbleDrawW, boss.bubbleDrawH);
    }
    if (typeof boss.getFramesForMode === "function") {
      const intro = boss.getFramesForMode("introduce");
      const flt = boss.getFramesForMode("floating");
      if (intro && intro[0]) { DrawableObject.prebakePath(intro[0], boss.width, boss.height); }
      if (flt && flt[0]) { DrawableObject.prebakePath(flt[0], boss.width, boss.height); }
    }
  }

  /**
   * Configures inherited velocity, affinity, enrage flag, range, damage, and Meshy orb frames.
   * @param {Object} cfg - Projectile spawn, velocity, affinity, enrage, and range configuration.
   * @returns {void}
   */
  configurePayload(cfg) {
    this.vx = cfg.vx || -600; this.vy = cfg.vy || 0; this.speed = Math.hypot(this.vx, this.vy);
    this.affinity = cfg.affinity || "ELECTRO";
    this.isEnraged = Boolean(cfg.isEnraged);
    this.maxRangePx = cfg.maxRangePx || 920;
    this.damage = BossProjectile.computeExactDamage(this.affinity, this.isEnraged);
    this.offset = { top: 12, bottom: 12, left: 12, right: 12 };
    this.orbFrames = ["assets/vfx/boss/lightning-orb-1.png", "assets/vfx/boss/lightning-orb-2.png"];
    if (this.affinity === "POISON") { this.orbFrames = ["assets/vfx/boss/poison-orb-1.png", "assets/vfx/boss/poison-orb-2.png"]; }
    this.loadImages(this.orbFrames); this.img = this.imageCache[this.orbFrames[0]];
  }

  /**
   * Advances flying motion or lingering hazard countdown while saving interpolation snapshots.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {World} world - Active game world with bounds and barriers.
   * @returns {void}
   */
  stepProjectile(dtSec, world) {
    if (!this.active) { return; }
    this.saveRenderSnapshot();
    this.clockSec += dtSec;
    if (this.orbFrames.length > 0) { this.img = this.imageCache[this.orbFrames[Math.floor(this.clockSec * 10) % this.orbFrames.length]]; }
    if (this.stage === "flying") { this.stepFlyingStage(dtSec, world); return; }
    this.stepLingeringStage(dtSec);
  }

  /**
   * Advances projectile flight, clamps to water bounds, and switches to lingering at range/bound/barrier.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {World} world - Active game world with bounds and barriers.
   * @returns {void}
   */
  stepFlyingStage(dtSec, world) {
    const dx = this.vx * dtSec;
    const dy = this.vy * dtSec;
    this.x += dx;
    this.y += dy;
    this.distancePx += Math.hypot(dx, dy);
    const clamped = this.clampToPlayableBounds(world);
    if (this.distancePx >= this.maxRangePx || clamped || this.hitsWorldBarrier(world.barriers)) {
      this.enterLingeringStage();
    }
  }

  /**
   * Clamps flying projectile coordinates inside water bounds and reports whether a bound was hit.
   * @param {World} world - Active game world providing water dimensions.
   * @returns {boolean} True when any boundary clamp occurred.
   */
  clampToPlayableBounds(world) {
    const minX = 96;
    const maxX = world.worldWidth - this.width - 96;
    const minY = world.surfaceY + 42;
    const maxY = world.sandLineY - this.height - 24;
    let hit = false;
    if (this.x <= minX) { this.x = minX; hit = true; }
    if (this.x >= maxX) { this.x = maxX; hit = true; }
    if (this.y <= minY) { this.y = minY; hit = true; }
    if (this.y >= maxY) { this.y = maxY; hit = true; }
    return hit;
  }

  /**
   * Checks whether this projectile's hitbox overlaps any active solid barrier segment.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {boolean} True on barrier overlap.
   */
  hitsWorldBarrier(barriers) {
    const hb = this.getHitboxBounds();
    for (let i = 0; i < barriers.length; i++) {
      const boxes = barriers[i].getHitboxes();
      for (let j = 0; j < boxes.length; j++) {
        if (this.isBoxColliding(hb, boxes[j])) { return true; }
      }
    }
    return false;
  }

  /**
   * Transitions a flying projectile into its lingering active hazard zone without despawning.
   * @returns {void}
   */
  enterLingeringStage() {
    this.stage = "lingering";
    this.vx = 0;
    this.vy = 0;
    this.speed = 0;
    this.lingerSec = this.maxLingerSec;
  }

  /**
   * Gently bobs the lingering hazard zone and marks it ready to convert into a collectible at 0s.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepLingeringStage(dtSec) {
    this.y += Math.sin(this.clockSec * 4.5) * 10 * dtSec;
    this.lingerSec = Math.max(0, this.lingerSec - dtSec);
    if (this.lingerSec <= 0) {
      this.active = false;
      this.readyForDrop = true;
    }
  }

  /**
   * Tests circle-vs-AABB overlap against Sharky during both flying and lingering stages.
   * @param {Character} char - Playable Sharky instance.
   * @returns {boolean} True when Sharky touches the active projectile or hazard zone.
   */
  hitsSharky(char) {
    if (!this.active || !char || char.isDead) { return false; }
    const cx = this.x + this.width * 0.5;
    const cy = this.y + this.height * 0.5;
    let r = this.width * 0.42;
    if (this.stage === "lingering") { r = this.zoneRadiusPx; }
    const sb = char.getHitboxBounds();
    const nearX = Math.max(sb.left, Math.min(cx, sb.right));
    const nearY = Math.max(sb.top, Math.min(cy, sb.bottom));
    return Math.hypot(cx - nearX, cy - nearY) <= r;
  }

  /**
   * Checks whether the interpolated projectile or hazard zone intersects the active viewport.
   * @param {number} camX - Active camera X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {boolean} True when visible on screen.
   */
  isVisibleInViewport(camX, alpha = 1) {
    const rx = this.prevX + (this.x - this.prevX) * alpha;
    const pad = this.zoneRadiusPx * 2;
    const sx = rx + camX;
    return sx + this.width + pad > 0 && sx - pad < DrawableObject.viewportWidth;
  }

  /**
   * Renders hazard backdrop, cached bubble core sprite, and affinity spark/bubble overlays.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    this.drawHazardBackdrop(ctx);
    super.draw(ctx);
    this.drawAffinitySparks(ctx);
  }

  /**
   * Draws pulsing abyssal halo while flying or expanded zone circle and duration arc while lingering.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawHazardBackdrop(ctx) {
    const cx = this.x + this.width * 0.5;
    const cy = this.y + this.height * 0.5;
    ctx.save();
    if (this.stage === "lingering") {
      this.drawLingeringZone(ctx, cx, cy);
    } else {
      ctx.fillStyle = this.getAffinityTint(0.22);
      ctx.beginPath();
      ctx.arc(cx, cy, this.width * 0.58 + Math.sin(this.clockSec * 14) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Draws a soft pulsing underwater hazard pool glow without any countdown timer ring.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cx - Center world X coordinate.
   * @param {number} cy - Center world Y coordinate.
   * @returns {void}
   */
  drawLingeringZone(ctx, cx, cy) {
    const r = this.zoneRadiusPx * (0.94 + 0.06 * Math.sin(this.clockSec * 6));
    ctx.fillStyle = this.getAffinityTint(0.2);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Returns translucent fill tint matching poison green or electric cyan-gold affinity.
   * @param {number} alpha - Fill opacity in [0, 1].
   * @returns {string} CSS rgba color string.
   */
  getAffinityTint(alpha) {
    if (this.affinity === "POISON") { return "rgba(56, 232, 44, " + alpha + ")"; }
    return "rgba(0, 229, 255, " + alpha + ")";
  }

  /**
   * Draws deterministic lightning sparks (ELECTRO) or rising venom bubbles (POISON).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawAffinitySparks(ctx) {
    const cx = this.x + this.width * 0.5;
    const cy = this.y + this.height * 0.5;
    ctx.save();
    if (this.affinity === "POISON") { this.drawPoisonBubbles(ctx, cx, cy); }
    else { this.drawElectroSparks(ctx, cx, cy); }
    ctx.restore();
  }

  /**
   * Draws three deterministic crackling cyan-gold lightning arcs around an ELECTRO projectile.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cx - Center world X coordinate.
   * @param {number} cy - Center world Y coordinate.
   * @returns {void}
   */
  drawElectroSparks(ctx, cx, cy) {
    ctx.strokeStyle = "#ffe36e";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const a = this.clockSec * 5 + i * 2.094;
      const r0 = this.width * 0.36;
      const r1 = this.width * 0.56;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a + 0.18) * ((r0 + r1) * 0.52), cy + Math.sin(a + 0.18) * ((r0 + r1) * 0.52));
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
  }

  /**
   * Draws three deterministic rising toxic micro-bubbles above a POISON projectile or pool.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cx - Center world X coordinate.
   * @param {number} cy - Center world Y coordinate.
   * @returns {void}
   */
  drawPoisonBubbles(ctx, cx, cy) {
    ctx.fillStyle = "rgba(154, 255, 89, 0.85)";
    for (let i = 0; i < 3; i++) {
      const ph = (this.clockSec * 1.4 + i * 0.33) % 1;
      const bx = cx + (i - 1) * 20 + Math.sin(this.clockSec * 4 + i) * 5;
      const by = cy + 6 - ph * 48;
      ctx.beginPath();
      ctx.arc(bx, by, 4.5 + (1 - ph) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
