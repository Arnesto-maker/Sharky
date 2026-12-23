/**
 * Manages 3.5s edible enemy corpses, harvest drops, and level-up shockwaves with canvas rendering.
 */
class CorpseLevelingSystem {
  world = null;
  audioManager = null;
  hapticManager = null;
  corpses = [];
  shockwaves = [];
  collisionMatrix = null;
  defeatSequence = 0;

  /**
   * Initializes the corpse and level-up system with world, audio, and haptic references.
   * @param {World} world - Active game world with spawner.
   * @param {AudioManager|null} [audioManager=null] - Composed AudioManager.
   * @param {HapticManager|null} [hapticManager=null] - Composed HapticManager.
   */
  constructor(world, audioManager = null, hapticManager = null) {
    this.world = world;
    this.audioManager = audioManager;
    this.hapticManager = hapticManager;
    if (typeof CreatureCollisionMatrix === "function") {
      this.collisionMatrix = new CreatureCollisionMatrix();
    }
  }

  /**
   * Converts a defeated enemy into an edible corpse with death animation, knockback, and drop.
   * @param {Enemy} enemy - Defeated enemy.
   * @param {number} [knockDirX=0] - Horizontal Fin Slap strike direction (+1, -1, or 0).
   * @returns {void}
   */
  spawnCorpseAndDrop(enemy, knockDirX = 0) {
    if (!this.world.spawner.removeEnemy(enemy)) { return; }
    this.defeatSequence += 1;
    this.corpses.push(new EdibleCorpse(this.world.canvas, enemy, knockDirX));
    const isBottle = (this.defeatSequence % 3) === 0;
    this.world.spawner.spawnCombatDrop(enemy.x + enemy.width * 0.5, enemy.y + enemy.height * 0.5, isBottle);
  }

  /**
   * Updates corpses, checks the eat radius around Sharky's mouth, and advances active shockwaves.
   * @param {Character} char - Playable Sharky.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  stepAll(char, dtSec, nowMs) {
    this.stepCorpses(char, dtSec, nowMs);
    this.stepShockwaves(dtSec);
  }

  /**
   * Sinks corpses, resolves normal bumps against barriers and creatures, and checks passive eating.
   * @param {Character} char - Playable Sharky.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  stepCorpses(char, dtSec, nowMs) {
    const mouth = char.getMouthPosition();
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.saveRenderSnapshot();
      c.updateCorpse(dtSec);
      this.resolveCorpsePhysics(c, char);
      if (!char.isDead && c.isEdibleReady() && c.isWithinEatRadius(mouth.x, mouth.y, CombatConfig.EAT_RADIUS_PX)) {
        this.consumeCorpse(char, c, nowMs);
      }
      if (c.isExpired()) { this.corpses.splice(i, 1); }
    }
  }

  /**
   * Advances corpses and shockwaves during active cutscenes without auto-eating for hidden Sharky.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepCutsceneCorpses(dtSec) {
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.saveRenderSnapshot();
      c.updateCorpse(dtSec);
      this.resolveCorpsePhysics(c, null);
      if (c.isExpired()) { this.corpses.splice(i, 1); }
    }
    this.stepShockwaves(dtSec);
  }

  /**
   * Resolves pure physical normal bumps for a corpse against barriers, live creatures, and dead Sharky.
   * @param {EdibleCorpse} corpse - Active defeated enemy corpse.
   * @param {Character|null} [char=null] - Optional playable Sharky for dead-Sharky corpse bump.
   * @returns {void}
   */
  resolveCorpsePhysics(corpse, char = null) {
    if (!this.collisionMatrix || !this.world || corpse.collected) { return; }
    const barriers = this.world.barriers || [];
    this.collisionMatrix.resolveBarrierCollisions(corpse, barriers);
    const enemies = this.world.spawner.getAllEnemies();
    for (let i = 0; i < enemies.length; i++) {
      this.resolveCorpseCreatureBump(enemies[i], corpse, barriers);
    }
    if (char && char.isDead) { this.resolveDeadSharkyCorpseBump(char, corpse, barriers); }
  }

  /**
   * Resolves one pure elastic normal bump between dead Sharky and an enemy corpse without VFX/status.
   * @param {Character} char - Dead Sharky corpse instance.
   * @param {EdibleCorpse} corpse - Active defeated enemy corpse.
   * @param {Array<Barrier>} barriers - Active level barriers for containment.
   * @returns {boolean} True when a normal bump occurred.
   */
  resolveDeadSharkyCorpseBump(char, corpse, barriers) {
    if (!this.collisionMatrix.broadphaseOverlap(char, corpse)) { return false; }
    const contact = this.collisionMatrix.computeContact(char, corpse);
    if (!contact) { return false; }
    this.collisionMatrix.separatePositions(char, corpse, contact);
    this.collisionMatrix.resolveMomentum(char, corpse, contact);
    this.collisionMatrix.resolveBarrierCollisions(corpse, barriers);
    char.clampToWaterBounds();
    corpse.clampToWaterBounds();
    return true;
  }

  /**
   * Resolves one elastic normal bump between a live creature and a corpse without status or VFX.
   * @param {Enemy} enemy - Active live creature.
   * @param {EdibleCorpse} corpse - Active defeated enemy corpse.
   * @param {Array<Barrier>} barriers - Active level barriers for post-bump containment.
   * @returns {boolean} True when a normal bump occurred.
   */
  resolveCorpseCreatureBump(enemy, corpse, barriers) {
    if (!this.collisionMatrix.broadphaseOverlap(enemy, corpse)) { return false; }
    const contact = this.collisionMatrix.computeContact(enemy, corpse);
    if (!contact) { return false; }
    this.collisionMatrix.separatePositions(enemy, corpse, contact);
    this.collisionMatrix.resolveMomentum(enemy, corpse, contact);
    enemy.triggerBumpShake(0.24, -contact.nx);
    this.collisionMatrix.resolveBarrierCollisions(corpse, barriers);
    this.collisionMatrix.resolveBarrierCollisions(enemy, barriers);
    enemy.clampToWaterBounds();
    corpse.clampToWaterBounds();
    return true;
  }

  /**
   * Consumes a corpse: eat animation, +HP, +EXP, +20% stamina, and level-up shockwave if triggered.
   * @param {Character} char - Playable Sharky.
   * @param {EdibleCorpse} corpse - Consumed corpse.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  consumeCorpse(char, corpse, nowMs) {
    corpse.collected = true;
    char.triggerAttackState("eat");
    if (char.eatMouthRenderer) { char.eatMouthRenderer.startBite(corpse, char); }
    this.playTone("eat");
    const gained = char.applyCorpseMeal(corpse.eatHealHp, corpse.eatExp, corpse.eatStamina);
    if (gained > 0) {
      this.triggerLevelUpWave(char, nowMs);
    }
  }

  /**
   * Fires the scaled level-up shockwave, pushes nearby enemies back, and plays SFX.
   * @param {Character} char - Playable Sharky.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  triggerLevelUpWave(char, nowMs) {
    const c = char.getCollisionCenter();
    this.pushEnemiesByShockwave(c.cx, c.cy, CombatConfig.SHOCKWAVE_RADIUS_PX);
    this.shockwaves.push({ x: c.cx, y: c.cy, ageSec: 0, maxAgeSec: 0.9, maxRadius: CombatConfig.SHOCKWAVE_RADIUS_PX });
    this.playTone("levelUp");
    if (this.hapticManager) { this.hapticManager.triggerEvent("barrier", nowMs, 1, -1); }
  }

  /**
   * Deterministically pushes all enemies within the shockwave radius away from Sharky.
   * @param {number} cx - Shockwave center X.
   * @param {number} cy - Shockwave center Y.
   * @param {number} radius - Effect radius in design pixels.
   * @returns {void}
   */
  pushEnemiesByShockwave(cx, cy, radius) {
    const enemies = this.world.spawner.getAllEnemies();
    for (let i = 0; i < enemies.length; i++) {
      const ec = enemies[i].getCollisionCenter();
      const dx = ec.cx - cx; const dy = ec.cy - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < radius) {
        const push = (1 - dist / radius) * 520;
        enemies[i].vx += (dx / dist) * push;
        enemies[i].vy += (dy / dist) * push;
      }
    }
  }

  /**
   * Ages active level-up shockwaves and removes expired effects backwards.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepShockwaves(dtSec) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].ageSec += dtSec;
      if (this.shockwaves[i].ageSec >= this.shockwaves[i].maxAgeSec) {
        this.shockwaves.splice(i, 1);
      }
    }
  }

  /**
   * Plays a deterministic tone through the composed AudioManager.
   * @param {string} kind - Sound key ("eat" or "levelUp").
   * @returns {void}
   */
  playTone(kind) {
    if (this.audioManager && typeof this.audioManager.playSynthTone === "function") {
      this.audioManager.playSynthTone(kind);
    }
  }

  /**
   * Draws all active corpses (interpolated) and level-up shockwaves in the canvas foreground.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawAll(ctx, alpha = 1) {
    for (let i = 0; i < this.corpses.length; i++) { this.corpses[i].drawInterpolated(ctx, alpha); }
    for (let i = 0; i < this.shockwaves.length; i++) { this.drawShockwave(ctx, this.shockwaves[i]); }
  }

  /**
   * Draws an expanding golden level-up shockwave along with the "LEVEL UP!" text.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, ageSec: number, maxAgeSec: number, maxRadius: number}} wave - Shockwave entry.
   * @returns {void}
   */
  drawShockwave(ctx, wave) {
    const p = Math.max(0, Math.min(1, wave.ageSec / wave.maxAgeSec));
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.strokeStyle = "#FFE36E";
    ctx.lineWidth = 8 * (1 - p * 0.6);
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, 40 + p * wave.maxRadius, 0, Math.PI * 2);
    ctx.stroke();
    this.drawLevelUpLabel(ctx, wave.x, wave.y - 95 - p * 70);
    ctx.restore();
  }

  /**
   * Draws the "LEVEL UP!" canvas label above the shockwave.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} x - Text center X.
   * @param {number} y - Text baseline Y.
   * @returns {void}
   */
  drawLevelUpLabel(ctx, x, y) {
    ctx.fillStyle = "#FFE36E";
    ctx.font = "bold 46px LuckiestGuy, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LEVEL UP!", x, y);
  }
}
