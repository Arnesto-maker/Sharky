/**
 * Deterministic dtSec status timer, pair collision orchestrator, and preloaded Meshy VFX animator.
 */
class CreatureStatusSystem {
  contactCooldownDuration = 0.35;
  sharkyContactCooldown = 0.45;
  sharkyStunDuration = 0.55;
  sharkyPoisonDuration = 2.5;
  electroStunDuration = 0.85;
  poisonDotDuration = 3.0;
  poisonDps = 6.0;
  maxVfx = 48;
  vfxPool = [];
  matrix = null;
  audioManager = null;
  hapticManager = null;
  lastSimTimeMs = 0;
  lastCameraX = 0;
  vfxSequence = 0;
  statusAnimSec = 0;
  vfxImageCache = {};
  POISON_FRAMES = [
    "assets/vfx/creature-collision/poison-1.png", "assets/vfx/creature-collision/poison-2.png",
    "assets/vfx/creature-collision/poison-3.png", "assets/vfx/creature-collision/poison-4.png",
  ];
  ELECTRO_FRAMES = [
    "assets/vfx/creature-collision/electro-1.png", "assets/vfx/creature-collision/electro-2.png",
    "assets/vfx/creature-collision/electro-3.png", "assets/vfx/creature-collision/electro-4.png",
  ];
  BUMP_FRAMES = [
    "assets/vfx/creature-collision/bump-1.png", "assets/vfx/creature-collision/bump-2.png",
    "assets/vfx/creature-collision/bump-3.png", "assets/vfx/creature-collision/bump-4.png",
  ];

  /**
   * Initializes collision matrix, optional audio/haptic managers, and preloads Meshy VFX frames.
   * @param {CreatureCollisionMatrix|null} [collisionMatrix=null] - Collision physics and matrix solver.
   * @param {AudioManager|null} [audioManager=null] - Optional OOP game audio manager.
   * @param {HapticManager|null} [hapticManager=null] - Optional OOP camera kick and vibration manager.
   */
  constructor(collisionMatrix = null, audioManager = null, hapticManager = null) {
    this.matrix = collisionMatrix || new CreatureCollisionMatrix();
    this.audioManager = audioManager;
    this.hapticManager = hapticManager;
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
   * Executes one deterministic simulation tick: status timers, VFX aging, pair and barrier collisions.
   * @param {Array<Enemy>} enemies - Active world enemy list (excluding Sharky).
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {Array<Barrier>} [barriers=[]] - Active level rock barriers.
   * @param {number} [nowMs=0] - Current simulation timestamp in milliseconds.
   * @param {number} [cameraX=0] - Active camera X offset for viewport SFX gating.
   * @returns {number} Count of creature-vs-creature collisions resolved in this step.
   */
  stepAll(enemies, dtSec, barriers = [], nowMs = 0, cameraX = 0) {
    this.statusAnimSec += dtSec;
    this.lastSimTimeMs = nowMs;
    this.lastCameraX = cameraX;
    this.stepStatusTimers(enemies, dtSec);
    this.stepVfx(dtSec);
    const pairHits = this.resolveAllPairs(enemies);
    this.resolveAllBarrierCollisions(enemies, barriers);
    return pairHits;
  }

  /**
   * Resolves normal physical collisions between all active creatures and solid level barriers.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {number} Total barrier collisions resolved in this step.
   */
  resolveAllBarrierCollisions(enemies, barriers) {
    let hits = 0;
    for (let i = 0; i < enemies.length; i++) {
      hits += this.matrix.resolveBarrierCollisions(enemies[i], barriers);
    }
    return hits;
  }

  /**
   * Linearly decrements status and cooldown timers on every active creature.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepStatusTimers(enemies, dtSec) {
    for (let i = 0; i < enemies.length; i++) {
      enemies[i].stepStatusTimers(dtSec, this.poisonDps);
    }
  }

  /**
   * Evaluates every unique creature pair (i < j) through physics and matrix status gates.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @returns {number} Number of pairs resolved during this tick.
   */
  resolveAllPairs(enemies) {
    let hits = 0;
    for (let i = 0; i < enemies.length; i++) {
      for (let j = i + 1; j < enemies.length; j++) {
        const res = this.matrix.resolvePair(enemies[i], enemies[j]);
        if (res) {
          this.applyPairResult(enemies[i], enemies[j], res);
          hits += 1;
        }
      }
    }
    return hits;
  }

  /**
   * Applies symmetric status effects, VFX bursts, and viewport-gated SFX when cooldown allows.
   * @param {Enemy} a - First colliding creature.
   * @param {Enemy} b - Second colliding creature.
   * @param {{contact: Object, interaction: Object}} result - Pair resolution outcome.
   * @returns {void}
   */
  applyPairResult(a, b, result) {
    const aReady = a.contactCooldownSec <= 0;
    const bReady = b.contactCooldownSec <= 0;
    if (!aReady && !bReady) { return; }
    if (aReady) { this.applyStatusEffect(a, result.interaction.statusOnA); }
    if (bReady) { this.applyStatusEffect(b, result.interaction.statusOnB); }
    this.spawnVfx(result.interaction.vfx, result.contact.midX, result.contact.midY);
    this.triggerCollisionAudio(result.interaction.vfx, result.contact.midX);
    a.contactCooldownSec = this.contactCooldownDuration;
    b.contactCooldownSec = this.contactCooldownDuration;
  }

  /**
   * Plays matching creature collision SFX when the impact point lies inside the active viewport.
   * @param {string} vfxKind - Matrix VFX token from lookupInteraction.
   * @param {number} midX - World collision midpoint X coordinate.
   * @returns {void}
   */
  triggerCollisionAudio(vfxKind, midX) {
    if (!this.audioManager) { return; }
    const sx = midX + this.lastCameraX;
    if (sx >= -120 && sx <= 2168) {
      this.audioManager.playCreatureCollisionSfx(vfxKind, this.lastSimTimeMs);
    }
  }

  /**
   * Activates ELECTRO_STUN or POISON_DOT timers on a single creature without setInterval.
   * @param {Enemy} target - Target creature receiving the status effect.
   * @param {string} statusType - Status token ("ELECTRO_STUN", "POISON_DOT", or "NONE").
   * @returns {void}
   */
  applyStatusEffect(target, statusType) {
    if (statusType === "ELECTRO_STUN") {
      target.stunTimerSec = Math.max(target.stunTimerSec, this.electroStunDuration);
    } else if (statusType === "POISON_DOT") {
      target.poisonTimerSec = Math.max(target.poisonTimerSec, this.poisonDotDuration);
    }
  }

  /**
   * Registers a deterministic sprite-animated VFX burst for drawScene rendering.
   * @param {string} kind - VFX key ("ELECTRO_SPARK", "SHORT_CIRCUIT", "POISON_BUBBLE", "ACID_BUBBLE", "DUAL_CLASH").
   * @param {number} x - World midpoint X coordinate.
   * @param {number} y - World midpoint Y coordinate.
   * @returns {void}
   */
  spawnVfx(kind, x, y) {
    if (!kind || kind === "NONE" || this.vfxPool.length >= this.maxVfx) { return; }
    this.vfxSequence += 1;
    this.vfxPool.push({ kind: kind, x: x, y: y, ageSec: 0, maxAgeSec: 0.48, phase: this.vfxSequence * 1.17 });
  }

  /**
   * Advances VFX burst lifetimes by dtSec and removes expired entries backwards.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepVfx(dtSec) {
    for (let i = this.vfxPool.length - 1; i >= 0; i--) {
      this.vfxPool[i].ageSec += dtSec;
      if (this.vfxPool[i].ageSec >= this.vfxPool[i].maxAgeSec) {
        this.vfxPool.splice(i, 1);
      }
    }
  }

  /**
   * Resolves elastic non-damaging Sharky-vs-creature collisions, status timers, VFX, SFX, and haptics.
   * @param {Character} char - Playable Sharkie instance.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {number} Count of Sharky-vs-creature collisions resolved in this step.
   */
  stepSharkyCollisions(char, enemies, dtSec) {
    char.stepStatusTimers(dtSec);
    let hits = 0;
    for (let i = 0; i < enemies.length; i++) {
      const res = this.matrix.resolvePair(char, enemies[i]);
      if (res) {
        this.applySharkyCollision(char, enemies[i], res);
        hits += 1;
      }
    }
    return hits;
  }

  /**
   * Applies Sharky collision animation, non-damaging status, Meshy VFX, SFX, and haptics.
   * @param {Character} char - Playable Sharkie instance.
   * @param {Enemy} enemy - Colliding marine creature.
   * @param {{contact: Object, interaction: Object}} result - Pair resolution outcome.
   * @returns {void}
   */
  applySharkyCollision(char, enemy, result) {
    if (char.contactCooldownSec > 0) { return; }
    char.contactCooldownSec = this.sharkyContactCooldown;
    enemy.contactCooldownSec = this.contactCooldownDuration;
    let sharkyVfx = result.interaction.vfx;
    if (sharkyVfx === "NONE") { sharkyVfx = "NORMAL_BUMP"; }
    this.applySharkyReaction(char, result.interaction.statusOnA, result.contact);
    this.spawnVfx(sharkyVfx, result.contact.midX, result.contact.midY);
    this.triggerCollisionAudio(sharkyVfx, result.contact.midX);
  }

  /**
   * Triggers Sharky hurt animation, visual status timer (0 HP loss), and directional camera kick.
   * @param {Character} char - Playable Sharkie instance.
   * @param {string} statusType - Matrix status token ("ELECTRO_STUN", "POISON_DOT", or "NONE").
   * @param {{nx: number, ny: number}} contact - Unit normal pointing from Sharky toward enemy.
   * @returns {void}
   */
  applySharkyReaction(char, statusType, contact) {
    if (statusType === "ELECTRO_STUN") {
      char.stunTimerSec = Math.max(char.stunTimerSec, this.sharkyStunDuration);
      char.triggerHurtState("hurtElectricShock");
    } else if (statusType === "POISON_DOT") {
      char.poisonTimerSec = Math.max(char.poisonTimerSec, this.sharkyPoisonDuration);
      char.triggerHurtState("hurtPoisoned");
    } else {
      char.triggerHurtState("hurtNormal");
    }
    if (this.hapticManager) {
      this.hapticManager.triggerEvent("barrier", this.lastSimTimeMs, -contact.nx, -contact.ny);
    }
  }

  /**
   * Renders preloaded Meshy status overlays and collision sprite bursts during drawScene.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context in camera-translated foreground space.
   * @param {number} cameraX - Active camera X offset.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @param {Character|null} [char=null] - Optional playable Sharkie for status sprite overlay.
   * @returns {void}
   */
  drawVfx(ctx, cameraX, enemies, alpha = 1, char = null) {
    this.drawStatusOverlays(ctx, cameraX, enemies, alpha);
    if (char) { this.drawSharkyStatusOverlay(ctx, char); }
    this.drawBurstList(ctx, cameraX);
  }

  /**
   * Draws active looping Meshy poison or electro sprite overlay centered on Sharkie hitbox.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  drawSharkyStatusOverlay(ctx, char) {
    if (!char.isStunned() && !char.isPoisoned()) { return; }
    const c = char.getCollisionCenter();
    const frameIdx = Math.floor(this.statusAnimSec * 8) % 3;
    if (char.isPoisoned()) { this.drawCachedFrame(ctx, this.POISON_FRAMES[frameIdx], c.cx, c.cy, 210, 0.9); }
    if (char.isStunned()) { this.drawCachedFrame(ctx, this.ELECTRO_FRAMES[frameIdx], c.cx, c.cy, 210, 0.95); }
  }

  /**
   * Draws animated Meshy poison or electro sprite overlays on afflicted visible creatures.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @returns {void}
   */
  drawStatusOverlays(ctx, cameraX, enemies, alpha) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if ((e.isStunned() || e.isPoisoned()) && e.isVisibleInViewport(cameraX, alpha)) {
        this.drawCreatureStatusSprite(ctx, e, alpha);
      }
    }
  }

  /**
   * Draws the active looping Meshy poison or electro frame centered on one afflicted enemy.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Enemy} enemy - Afflicted enemy instance.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @returns {void}
   */
  drawCreatureStatusSprite(ctx, enemy, alpha) {
    const cx = enemy.prevX + (enemy.x - enemy.prevX) * alpha + enemy.width * 0.5;
    const cy = enemy.prevY + (enemy.y - enemy.prevY) * alpha + enemy.height * 0.5;
    const frameIdx = Math.floor(this.statusAnimSec * 8) % 3;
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
   * @returns {void}
   */
  drawBurstList(ctx, cameraX) {
    for (let i = 0; i < this.vfxPool.length; i++) {
      const item = this.vfxPool[i];
      const sx = item.x + cameraX;
      if (sx + 120 > 0 && sx - 120 < 2048) {
        this.drawSingleBurst(ctx, item);
      }
    }
  }

  /**
   * Draws the 4-frame animated Meshy electro and/or poison burst for one collision event.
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
