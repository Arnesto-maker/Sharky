/**
 * Deterministic dtSec status timer, pair collision orchestrator, and VFX renderer coordinator.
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
  vfxRenderer = null;
  vfxImageCache = {};
  lastSimTimeMs = 0;
  lastCameraX = 0;
  vfxSequence = 0;
  statusAnimSec = 0;

  /**
   * Initializes collision matrix, optional audio/haptic managers, and composed VFX renderer.
   * @param {CreatureCollisionMatrix|null} [collisionMatrix=null] - Collision physics and matrix solver.
   * @param {AudioManager|null} [audioManager=null] - Optional OOP game audio manager.
   * @param {HapticManager|null} [hapticManager=null] - Optional OOP camera kick and vibration manager.
   */
  constructor(collisionMatrix = null, audioManager = null, hapticManager = null) {
    this.matrix = collisionMatrix || new CreatureCollisionMatrix();
    this.audioManager = audioManager;
    this.hapticManager = hapticManager;
    this.vfxRenderer = new CreatureVfxRenderer();
    this.vfxImageCache = this.vfxRenderer.vfxImageCache;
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
   * Delegates Meshy status overlays and collision sprite bursts rendering to CreatureVfxRenderer.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context in camera-translated foreground space.
   * @param {number} cameraX - Active camera X offset.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @param {Character|null} [char=null] - Optional playable Sharkie for status sprite overlay.
   * @returns {void}
   */
  drawVfx(ctx, cameraX, enemies, alpha = 1, char = null) {
    this.vfxRenderer.drawVfx(ctx, cameraX, enemies, alpha, char, this.vfxPool, this.statusAnimSec);
  }
}
