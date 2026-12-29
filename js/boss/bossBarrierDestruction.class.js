/**
 * Handles progressive multi-stage rock barrier destruction (100% -> 50% -> 25% -> 0%), debris physics, predator kills, and dive combo.
 */
class BossBarrierDestruction {
  static debrisSprites = [];
  static spritesLoaded = false;
  debrisPool = [];
  shakeTimerSec = 0;
  shakeDurationSec = 0.52;
  seedCounter = 0;
  /**
   * Initializes the barrier destruction manager and preloads the 4 Meshy rock debris sprites.
   */
  constructor() { BossBarrierDestruction.preloadDebrisSprites(); }
  /**
   * Preloads the 4 transparent Meshy rock debris PNGs once across all instances.
   * @returns {void}
   */
  static preloadDebrisSprites() {
    if (BossBarrierDestruction.spritesLoaded || typeof Image !== "function") { return; }
    BossBarrierDestruction.spritesLoaded = true;
    for (let i = 1; i <= 4; i++) {
      const img = DrawableObject.getOrCreateImage("assets/vfx/boss/debris-" + i + ".png", 1);
      BossBarrierDestruction.debrisSprites.push(img);
    }
  }
  /**
   * Renders the surviving lower rock stump (50% or 25%) or widened tunnel on a damaged barrier.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Barrier} barrier - Damaged Barrier instance.
   * @returns {void}
   */
  static drawHalfBarrier(ctx, barrier) {
    if (!barrier.isImageLoaded() || barrier.isFullyDestroyed) { return; }
    if (barrier.variant === 1) { BossBarrierDestruction.drawWidenedTunnel(ctx, barrier); return; }
    BossBarrierDestruction.drawLowerRockStump(ctx, barrier);
  }
  /**
   * Draws the surviving bottom rock stump (50% Stage 1 or 25% Stage 2) with Meshy fracture crown chunks.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Barrier} b - Damaged Barrier instance.
   * @returns {void}
   */
  static drawLowerRockStump(ctx, b) {
    const img = b.img; const nw = img.naturalWidth || b.width; const nh = img.naturalHeight || b.height;
    let cutFrac = 0.5; if (b.damageStage === 2) { cutFrac = 0.75; }
    const keepFrac = 1 - cutFrac; const cutY = b.y + b.height * cutFrac;
    ctx.drawImage(img, 0, Math.round(nh * cutFrac), nw, Math.round(nh * keepFrac), b.x, cutY, b.width, b.height * keepFrac);
    BossBarrierDestruction.drawFractureCrown(ctx, b.x + b.width * 0.14, cutY - 22, b.width * 0.72);
  }
  /**
   * Draws widened top and bottom rock overhangs for a damaged tunnel barrier (variant 1).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Barrier} b - Damaged tunnel Barrier instance.
   * @returns {void}
   */
  static drawWidenedTunnel(ctx, b) {
    const img = b.img; const nw = img.naturalWidth || b.width; const nh = img.naturalHeight || b.height;
    let topF = 0.2; let botF = 0.14;
    if (b.damageStage === 2) { topF = 0.1; botF = 0.07; }
    ctx.drawImage(img, 0, 0, nw, Math.round(nh * topF), b.x, b.y, b.width, b.height * topF);
    ctx.drawImage(img, 0, Math.round(nh * (1 - botF)), nw, Math.round(nh * botF), b.x, b.y + b.height * (1 - botF), b.width, b.height * botF);
  }
  /**
   * Stamps preloaded Meshy rock crown boulders along the broken top edge of a damaged barrier.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} startX - Left crown world X coordinate.
   * @param {number} crownY - Fracture line world Y coordinate.
   * @param {number} spanW - Horizontal fracture width in pixels.
   * @returns {void}
   */
  static drawFractureCrown(ctx, startX, crownY, spanW) {
    const list = BossBarrierDestruction.debrisSprites;
    if (list.length === 0) { return; }
    const count = 4; const step = spanW / count;
    for (let i = 0; i < count; i++) {
      const sp = list[i % list.length];
      if (sp && sp.complete && sp.naturalWidth > 0) {
        ctx.drawImage(sp, startX + i * step, crownY + (i % 2) * 8, Math.min(96, step * 0.95), 54);
      }
    }
  }
  /**
   * Resets active debris particles, shake timers, and optionally restores all world barriers.
   * @param {Array<Barrier>} [barriers=[]] - World barriers to restore to 100% intact.
   * @returns {void}
   */
  resetAll(barriers = []) {
    this.debrisPool.length = 0; this.shakeTimerSec = 0;
    for (let i = 0; i < barriers.length; i++) { barriers[i].resetDestruction(); }
  }
  /**
   * Central &&-gate verifying active Boss and non-empty barrier list before smash checks.
   * @param {FinalBoss|null} boss - Active FinalBoss instance.
   * @param {Array<Barrier>|null} barriers - World barrier list.
   * @returns {boolean} True when barrier smash checks may execute.
   */
  canCheckBarriers(boss, barriers) {
    return Boolean(boss && boss.active && barriers && barriers.length > 0);
  }
  /**
   * Universal rule: Boss breaks barriers progressively whether armored (no HP loss) or unarmored (takes self-damage).
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Array<Barrier>} barriers - World barrier list.
   * @param {GameEngine|null} engine - Active GameEngine for audio and haptics.
   * @returns {number} Count of barrier stages destroyed on this tick.
   */
  checkArmoredBossVsBarriers(boss, barriers, engine) {
    if (!this.canCheckBarriers(boss, barriers)) { return 0; }
    const hasBubble = boss.armor > 0 && boss.bubbleVisible;
    let hits = 0;
    for (let i = 0; i < barriers.length; i++) {
      const b = barriers[i];
      if (!b.isFullyDestroyed && b.hitCooldownSec <= 0 && this.bossTouchesBarrier(boss, b, hasBubble)) {
        this.applyBarrierImpactToBoss(boss, b, hasBubble, engine); hits += 1;
      }
    }
    return hits;
  }
  /**
   * Tests whether the Boss Bubble circle (when armored) or body AABB (when unarmored) touches a barrier.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Barrier} barrier - Candidate barrier instance.
   * @param {boolean} hasBubble - True while Boss Bubble Armor is active.
   * @returns {boolean} True on collision.
   */
  bossTouchesBarrier(boss, barrier, hasBubble) {
    const boxes = barrier.getHitboxes();
    if (hasBubble) { return this.isCircleHittingBoxes(boss.getBubbleArmorBounds(), boxes); }
    return this.hitsBarrierBoxes(boss.getCollisionBox(), boxes);
  }
  /**
   * Tests whether a circle overlaps any AABB rectangle in a list.
   * @param {{cx: number, cy: number, radius: number}} circle - Shield circle bounds.
   * @param {Array<Object>} list - Barrier AABB list.
   * @returns {boolean} True on overlap.
   */
  isCircleHittingBoxes(circle, list) {
    for (let i = 0; i < list.length; i++) {
      const h = list[i];
      const cx = Math.max(h.left, Math.min(circle.cx, h.right));
      const cy = Math.max(h.top, Math.min(circle.cy, h.bottom));
      const dx = circle.cx - cx; const dy = circle.cy - cy;
      if (dx * dx + dy * dy <= circle.radius * circle.radius) { return true; }
    }
    return false;
  }
  /**
   * Applies barrier fracture plus either armored bubble shockwave (0 HP loss) or unarmored Boss HP damage (-35).
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Barrier} barrier - Hit barrier instance.
   * @param {boolean} hasBubble - True while Boss Bubble Armor protects the Boss.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyBarrierImpactToBoss(boss, barrier, hasBubble, engine) {
    const ok = this.shatterBarrier(barrier, barrier.x + barrier.width * 0.5, barrier.y + barrier.height * 0.45, engine);
    if (!ok) { return; }
    if (hasBubble) {
      boss.triggerBubbleImpactPulse();
      if (engine && engine.world && engine.world.particleSystem) {
        const bc = boss.getBubbleArmorBounds(); engine.world.particleSystem.spawnBarrierBurst(bc.cx, bc.cy, -1);
      }
      return;
    }
    boss.applyBossDamage(35, engine); boss.triggerBumpShake(0.32, 1);
    if (!barrier.isFullyDestroyed && engine && engine.creatureStatus) { engine.creatureStatus.matrix.resolveBarrierCollisions(boss, [barrier]); }
  }
  /**
   * Tests whether a rectangle overlaps any AABB in a barrier's hitbox list.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Boss collision box.
   * @param {Array<Object>} list - Barrier AABB list.
   * @returns {boolean} True on overlap.
   */
  hitsBarrierBoxes(box, list) {
    for (let i = 0; i < list.length; i++) {
      const h = list[i];
      if (box.left < h.right && box.right > h.left && box.top < h.bottom && box.bottom > h.top) { return true; }
    }
    return false;
  }
  /**
   * Advances barrier destruction by one stage, spawns rock debris, plays SFX, and vibrates the device.
   * @param {Barrier} barrier - Target barrier to fracture.
   * @param {number} impactX - World impact X coordinate.
   * @param {number} impactY - World impact Y coordinate.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {boolean} True when destruction progressed.
   */
  shatterBarrier(barrier, impactX, impactY, engine) {
    if (!barrier || !barrier.advanceDestruction()) { return false; }
    this.shakeTimerSec = this.shakeDurationSec;
    this.spawnDebrisBurst(barrier.x + barrier.width * 0.5, Math.max(impactY, barrier.y + barrier.height * 0.35), 12);
    this.triggerShatterFeedback(engine, Boolean(barrier.isFullyDestroyed));
    return true;
  }
  /**
   * Triggers hardware phone vibration (65ms), camera haptic kick, and crack or collapse audio feedback.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {boolean} [isCollapse=false] - True when the barrier reaches 0% full destruction.
   * @returns {void}
   */
  triggerShatterFeedback(engine, isCollapse = false) {
    if (isHapticsAllowed()) { runDeviceVibrationDom(65); }
    if (!engine) { return; }
    if (engine.hapticManager) { engine.hapticManager.triggerEvent("barrier", -1, 1); }
    let sfxKey = "barrierCrack";
    if (isCollapse) { sfxKey = "barrierCollapse"; }
    if (engine.audioManager) { engine.audioManager.playSynthTone(sfxKey); }
  }
  /**
   * Emits a deterministic burst of spinning underwater rock chunks without Math.random().
   * @param {number} cx - Fracture center X coordinate.
   * @param {number} cy - Fracture center Y coordinate.
   * @param {number} count - Number of debris boulders to emit.
   * @returns {void}
   */
  spawnDebrisBurst(cx, cy, count) {
    for (let i = 0; i < count; i++) {
      this.seedCounter += 1;
      const ang = -2.55 + (i / Math.max(1, count - 1)) * 2.0 + Math.sin(this.seedCounter * 1.9) * 0.14;
      const spd = 290 + (i % 4) * 95;
      let spinDir = -1; if (i % 2 === 0) { spinDir = 1; }
      this.debrisPool.push({
        x: cx + ((i % 3) - 1) * 34, y: cy + ((i % 2) * 24), vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 120,
        rot: i * 0.6, vRot: spinDir * 4.2, size: 46 + (i % 3) * 20, ageSec: 0, lifeSec: 1.15 + (i % 3) * 0.2, spriteIdx: i % 4,
      });
    }
  }
  /**
   * Integrates deterministic debris motion and ticks per-barrier destruction cooldowns.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {Array<Barrier>} [barriers=[]] - Active world barriers for cooldown stepping.
   * @returns {void}
   */
  update(dtSec, barriers = []) {
    this.shakeTimerSec = Math.max(0, this.shakeTimerSec - dtSec);
    for (let b = 0; b < barriers.length; b++) { barriers[b].stepDestructionCooldown(dtSec); }
    const drag = Math.pow(0.42, dtSec);
    for (let i = this.debrisPool.length - 1; i >= 0; i--) {
      const d = this.debrisPool[i]; d.ageSec += dtSec;
      d.x += d.vx * dtSec; d.y += d.vy * dtSec;
      d.vx *= drag; d.vy = d.vy * drag + 540 * dtSec; d.rot += d.vRot * dtSec;
      if (d.ageSec >= d.lifeSec) { this.debrisPool.splice(i, 1); }
    }
  }
  /**
   * Computes damped high-energy camera shake offset (px) while a barrier shatter shockwave is active.
   * @param {number} simTimeMs - Current simulation time in milliseconds.
   * @returns {{x: number, y: number}} Screen shake offset in design pixels.
   */
  getShakeOffset(simTimeMs) {
    if (this.shakeTimerSec <= 0) { return { x: 0, y: 0 }; }
    const amp = (this.shakeTimerSec / this.shakeDurationSec) * 22;
    return { x: Math.sin(simTimeMs * 0.068) * amp, y: Math.cos(simTimeMs * 0.083) * amp * 0.72 };
  }
  /**
   * Draws all active spinning Meshy rock debris chunks in world coordinates.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawDebris(ctx) {
    const sprites = BossBarrierDestruction.debrisSprites;
    for (let i = 0; i < this.debrisPool.length; i++) {
      const d = this.debrisPool[i];
      this.drawSingleChunk(ctx, d, sprites[d.spriteIdx % Math.max(1, sprites.length)]);
    }
  }
  /**
   * Renders one rotated fading rock debris sprite chunk.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} d - Debris particle descriptor.
   * @param {HTMLImageElement|undefined} sp - Preloaded Meshy rock debris sprite.
   * @returns {void}
   */
  drawSingleChunk(ctx, d, sp) {
    if (!sp || !sp.complete || sp.naturalWidth <= 0) { return; }
    const fade = Math.max(0, 1 - d.ageSec / d.lifeSec);
    ctx.save(); ctx.globalAlpha = fade; ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    ctx.drawImage(sp, -d.size * 0.5, -d.size * 0.5, d.size, d.size); ctx.restore();
  }
  /**
   * Delegates Boss predator devouring (creatures and corpses, 0 regen) to BossPredatorCombat.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {boolean} isIntroCutscene - True during Introduction Cutscene proximity sweeps.
   * @returns {number} Count of devoured prey entities on this tick.
   */
  checkBossPredatorKills(boss, engine, isIntroCutscene) {
    if (!boss || !boss.predatorCombat) { return 0; }
    return boss.predatorCombat.devourAllCollidingPrey(boss, engine, isIntroCutscene);
  }
  /**
   * Executes Sharky's Phase-1 dive combo (STUN projectile -> Fin Slap -> Eat) against creatures in the way.
   * @param {Character} char - Playable Sharky instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  stepSharkyDiveCombo(char, engine) {
    engine.combatManager.stepProjectiles(char, 1 / 60);
    this.tryDiveEatCorpse(char, engine);
    const target = this.findDiveObstacleEnemy(char, engine.world.spawner.getAllEnemies());
    if (!target) { return; }
    this.applyDiveComboAction(char, target, engine);
  }
  /**
   * Finds the nearest living creature obstructing Sharky's Phase-1 dive path toward Flora P.
   * @param {Character} char - Playable Sharky instance.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @returns {Enemy|null} Nearest obstructing enemy or null.
   */
  findDiveObstacleEnemy(char, enemies) {
    const sc = char.getCollisionCenter(); const mouthY = char.getMouthPosition().y;
    let best = null; let bestD = 360;
    for (let i = 0; i < enemies.length; i++) {
      const ec = enemies[i].getCollisionCenter();
      const d = Math.hypot(ec.cx - sc.cx, ec.cy - sc.cy);
      if (d < bestD && Math.abs(ec.cy - mouthY) <= 95) { best = enemies[i]; bestD = d; }
    }
    return best;
  }
  /**
   * Aims Sharky toward an obstructing enemy, firing a STUN bubble first then Fin Slapping once stunned.
   * @param {Character} char - Playable Sharky instance.
   * @param {Enemy} target - Obstructing creature instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyDiveComboAction(char, target, engine) {
    const sc = char.getCollisionCenter(); const tc = target.getCollisionCenter();
    char.otherDirection = tc.cx < sc.cx;
    if (!target.isStunned() && char.rangeCooldownSec <= 0) {
      char.rangeCooldownSec = 0.28; engine.combatManager.spawnRangeProjectile(char, "STUN"); return;
    }
    if (target.isStunned() && Math.hypot(tc.cx - sc.cx, tc.cy - sc.cy) <= 270) {
      char.triggerAttackState("finSlap"); engine.combatManager.playTone("finSlap");
      engine.combatManager.applyFinSlapToStunned(char, target, engine.simTimeMs);
    }
  }
  /**
   * Eats any defeated corpse near Sharky during the Phase-1 dive before Sharky hides in Flora P.
   * @param {Character} char - Playable Sharky instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  tryDiveEatCorpse(char, engine) {
    const sc = char.getCollisionCenter(); const list = engine.combatManager.corpses;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i]; const cc = c.getCenter();
      if (!c.collected && Math.hypot(cc.cx - sc.cx, cc.cy - sc.cy) <= 250) {
        c.eatDelaySec = 0; engine.combatManager.corpseSystem.consumeCorpse(char, c, engine.simTimeMs); return;
      }
    }
  }
}
