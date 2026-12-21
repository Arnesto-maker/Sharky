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
  combatManager = null;
  vfxRenderer = null;
  vfxImageCache = {};
  lastSimTimeMs = 0;
  lastCameraX = 0;
  vfxSequence = 0;
  statusAnimSec = 0;
  prevStatusAnimSec = 0;

  /**
   * Initializes collision matrix, audio/haptic/combat managers, and the composed VFX renderer.
   * @param {CreatureCollisionMatrix|null} [collisionMatrix=null] - Collision and matrix solver.
   * @param {AudioManager|null} [audioManager=null] - Optional OOP AudioManager.
   * @param {HapticManager|null} [hapticManager=null] - Optional OOP HapticManager.
   * @param {CombatManager|null} [combatManager=null] - Optional CombatManager for dash ram and damage.
   */
  constructor(collisionMatrix = null, audioManager = null, hapticManager = null, combatManager = null) {
    this.matrix = collisionMatrix || new CreatureCollisionMatrix();
    this.audioManager = audioManager;
    this.hapticManager = hapticManager;
    this.combatManager = combatManager;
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
    this.prevStatusAnimSec = this.statusAnimSec;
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
    a.triggerBumpShake(0.28, -result.contact.nx);
    b.triggerBumpShake(0.28, result.contact.nx);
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
    if (sx >= -120 && sx <= DrawableObject.viewportWidth + 120) {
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
      target.stunSource = "ELECTRO";
    } else if (statusType === "POISON_DOT") {
      target.poisonTimerSec = Math.max(target.poisonTimerSec, this.poisonDotDuration);
    }
  }

  /**
   * Registers a deterministic sprite-animated VFX burst for drawScene rendering.
   * @param {string} kind - VFX key ("ELECTRO_SPARK", "FIN_SLAP_HIT", "POISON_BUBBLE", etc.).
   * @param {number} x - World midpoint X coordinate.
   * @param {number} y - World midpoint Y coordinate.
   * @param {number} [dirX=1] - Optional horizontal strike direction (+1 or -1).
   * @returns {void}
   */
  spawnVfx(kind, x, y, dirX = 1) {
    if (!kind || kind === "NONE" || this.vfxPool.length >= this.maxVfx) { return; }
    this.vfxSequence += 1;
    this.vfxPool.push({ kind: kind, x: x, y: y, dirX: dirX, ageSec: 0, maxAgeSec: 0.48, phase: this.vfxSequence * 1.17 });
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
    this.checkEvolutionMorphVfx(char);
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
   * Fires the glowing metamorphosis burst and evolution SFX when advancing an evolution tier.
   * @param {Character} char - Playable Sharky.
   * @returns {void}
   */
  checkEvolutionMorphVfx(char) {
    if (!char.evolution || !char.evolution.consumeMorphTrigger()) { return; }
    if (this.audioManager) { this.audioManager.playSfx("evolution"); }
    if (this.vfxPool.length >= this.maxVfx) { return; }
    const c = char.getCollisionCenter();
    this.vfxSequence += 1;
    this.vfxPool.push({ kind: "EVO_MORPH", x: c.cx, y: c.cy, dirX: 1, ageSec: 0, maxAgeSec: 0.78, phase: this.vfxSequence });
  }

  /**
   * Applies combat contact (dash ram, Bubble Armor normal collision, or HP damage), VFX, and SFX.
   * @param {Character} char - Playable Sharky.
   * @param {Enemy} enemy - Colliding marine creature.
   * @param {{contact: Object, interaction: Object}} result - Pair resolution outcome.
   * @returns {void}
   */
  applySharkyCollision(char, enemy, result) {
    if (char.isDead) { enemy.triggerBumpShake(0.24, result.contact.nx); return; }
    if (char.contactCooldownSec > 0 || enemy.isStunned()) { return; }
    char.contactCooldownSec = this.sharkyContactCooldown; enemy.contactCooldownSec = this.contactCooldownDuration;
    enemy.triggerBumpShake(0.28, result.contact.nx);
    let outcome = "NONE";
    if (this.combatManager) { outcome = this.combatManager.handleSharkyContact(char, enemy); }
    const armorShielded = outcome === "ARMOR_BLOCK" || outcome === "ARMOR_POP";
    let vfx = result.interaction.vfx;
    if (outcome === "DASH_RAM" || armorShielded || vfx === "NONE") { vfx = "NORMAL_BUMP"; }
    this.dispatchSharkyImpactFeedback(char, outcome, armorShielded, result);
    if (!armorShielded) { this.spawnVfx(vfx, result.contact.midX, result.contact.midY); }
    this.triggerCollisionAudio(vfx, result.contact.midX);
  }

  /**
   * Fires only the haptic kick on a Bubble Armor block; otherwise triggers the full hurt reaction.
   * @param {Character} char - Playable Sharky.
   * @param {string} outcome - Outcome token from CombatManager.handleSharkyContact.
   * @param {boolean} armorShielded - True when Bubble Armor absorbed the normal collision.
   * @param {{contact: Object, interaction: Object}} result - Pair resolution outcome.
   * @returns {void}
   */
  dispatchSharkyImpactFeedback(char, outcome, armorShielded, result) {
    if (armorShielded) {
      if (this.hapticManager) { this.hapticManager.triggerEvent("barrier", this.lastSimTimeMs, -result.contact.nx, -result.contact.ny); }
      return;
    }
    if (outcome !== "DASH_RAM" && outcome !== "DEAD") {
      this.applySharkyReaction(char, result.interaction.statusOnA, result.contact);
    }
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
   * Computes sub-frame interpolated status animation clock for C0-smooth 120/144-Hz effects.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {number} Interpolated status clock in seconds.
   */
  getInterpolatedAnimSec(alpha = 1) {
    return this.prevStatusAnimSec + (this.statusAnimSec - this.prevStatusAnimSec) * alpha;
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
    this.vfxRenderer.drawVfx(ctx, cameraX, enemies, alpha, char, this.vfxPool, this.getInterpolatedAnimSec(alpha));
  }
}
