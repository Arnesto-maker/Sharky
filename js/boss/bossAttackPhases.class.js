/**
 * Composed 3-phase attack state machine and projectile-to-loot lifecycle controller for FinalBoss.
 */
class BossAttackPhases {
  actionState = "idle"; stateTimerSec = 0; cooldownSec = 1.6; patternCursor = 0;
  shotCounter = 0; burstWavesLeft = 0; burstDelaySec = 0;
  aimDirX = -1; aimDirY = 0; dashSpeed = 880; telegraphClock = 0;
  projectiles = []; maxBossDrops = 32; evolvedRage = false;
  /**
   * Preloads all Boss orb sprites into DrawableObject.assetRegistry during Boss boot initialization.
   */
  constructor() {
    if (typeof BossProjectile === "function" && typeof BossProjectile.preloadSprites === "function") {
      BossProjectile.preloadSprites();
    }
  }
  /**
   * Resets all attack state timers, burst flags, and active Boss projectiles.
   * @returns {void}
   */
  reset() {
    this.actionState = "idle"; this.stateTimerSec = 0; this.cooldownSec = 1.6;
    this.patternCursor = 0; this.shotCounter = 0; this.burstWavesLeft = 0; this.burstDelaySec = 0;
    this.aimDirX = -1; this.aimDirY = 0; this.dashSpeed = 880; this.projectiles = []; this.evolvedRage = false;
  }
  /**
   * Resolves the current Boss combat phase (1: Armored, 2: Wounded, 3: Apex Enrage < 40% HP).
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @returns {number} Phase index 1, 2, or 3.
   */
  resolvePhase(boss) {
    if (boss.armor > 0 && boss.bubbleVisible) { return 1; }
    if (boss.hp < boss.maxHp * 0.4) { return 3; } return 2;
  }
  /**
   * Aborts any pending telegraph, dash, or follow-up burst back into idle with a fresh cooldown.
   * @param {number} nextCooldownSec - Delay before the next attack may start.
   * @returns {void}
   */
  abortActiveAction(nextCooldownSec) {
    this.actionState = "idle"; this.stateTimerSec = 0;
    this.burstWavesLeft = 0; this.burstDelaySec = 0; this.cooldownSec = nextCooldownSec;
  }
  /**
   * Cancels active attacks immediately whenever the Boss is stunned, inactive, or defeated.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @returns {void}
   */
  onBossStunnedOrInactive(boss) {
    if (!boss.active || boss.hp <= 0 || boss.isStunned()) {
      if (this.actionState !== "idle" || this.burstWavesLeft > 0) { this.abortActiveAction(1.1); }
    }
  }
  /**
   * Advances Boss attack phases and returns true when this controller owns Boss movement.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Character} sharky - Playable Sharky instance.
   * @param {boolean} sharkyGone - True while Sharky is hidden in Flora stealth ("GONE").
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {boolean} True when movement is overridden by a telegraph, dash, or recovery window.
   */
  stepPhases(boss, sharky, sharkyGone, dtSec, engine) {
    this.telegraphClock += dtSec;
    if (!this.evolvedRage && this.resolvePhase(boss) === 3) {
      this.evolvedRage = true; boss.triggerBumpShake(0.32, 1);
      BossMosasaurusStages.playBossSfx(boss, engine, "mosaRoar", "evolution");
    }
    if (sharkyGone && (this.actionState === "telegraphShot" || this.actionState === "telegraphDash" || this.burstWavesLeft > 0)) {
      this.abortActiveAction(1.1); boss.animMode = "floating"; return false;
    }
    this.stepEnrageFollowUp(boss, sharkyGone, dtSec, engine); return this.dispatchActionState(boss, sharky, sharkyGone, dtSec, engine);
  }
  /**
   * Fires remaining Phase 3 vertical 3-orb waves at 0.18s intervals when Sharky is not hidden.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {boolean} sharkyGone - True while Sharky is hidden in Flora stealth.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {void}
   */
  stepEnrageFollowUp(boss, sharkyGone, dtSec, engine) {
    if (this.burstWavesLeft <= 0 || sharkyGone) { return; }
    this.burstDelaySec -= dtSec;
    if (this.burstDelaySec <= 0) {
      this.burstWavesLeft -= 1; if (this.burstWavesLeft > 0) { this.burstDelaySec = 0.18; }
      this.spawnVerticalColumn(boss, 86, 980, 1420, engine);
    }
  }
  /**
   * Dispatches the active Boss phase state machine handler.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Character} sharky - Playable Sharky instance.
   * @param {boolean} sharkyGone - True while Sharky is hidden in Flora stealth.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {boolean} True when movement is owned by an active attack state.
   */
  dispatchActionState(boss, sharky, sharkyGone, dtSec, engine) {
    if (this.actionState === "idle") { return this.stepIdleState(boss, sharky, sharkyGone, dtSec); }
    if (this.actionState === "telegraphShot") { return this.stepTelegraphShot(boss, dtSec, engine); }
    if (this.actionState === "telegraphDash") { return this.stepTelegraphDash(boss, dtSec); }
    if (this.actionState === "dashing") { return this.stepDashing(boss, dtSec); }
    if (this.actionState === "dashRecovery") { return this.stepDashRecovery(boss, dtSec); } return false;
  }
  /**
   * Waits for attack cooldown and locks aim vector when visible Sharky is within 1050 px.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Character} sharky - Playable Sharky instance.
   * @param {boolean} sharkyGone - True while Sharky is hidden in Flora stealth.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} True once an attack state begins.
   */
  stepIdleState(boss, sharky, sharkyGone, dtSec) {
    this.cooldownSec = Math.max(0, this.cooldownSec - dtSec);
    if (this.cooldownSec > 0 || sharkyGone || !sharky || sharky.isDead) { return false; }
    const bc = boss.getCollisionCenter(); const sc = sharky.getCollisionCenter(); const dist = Math.hypot(sc.cx - bc.cx, sc.cy - bc.cy);
    if (dist > 1380) { return false; } const safe = Math.max(1, dist);
    this.aimDirX = (sc.cx - bc.cx) / safe; this.aimDirY = (sc.cy - bc.cy) / safe; boss.otherDirection = this.aimDirX > 0.05;
    this.beginNextPhaseAction(boss); return true;
  }
  /**
   * Selects the next phase-appropriate attack (shot in Phase 1, alternating volley/dash in Phase 2-3).
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @returns {void}
   */
  beginNextPhaseAction(boss) {
    const phase = this.resolvePhase(boss);
    if (phase === 1 || this.patternCursor % 2 === 0) {
      this.actionState = "telegraphShot"; this.stateTimerSec = 0.6; if (phase === 3) { this.stateTimerSec = 0.48; } return;
    }
    this.actionState = "telegraphDash"; this.stateTimerSec = 0.55; if (phase === 3) { this.stateTimerSec = 0.45; }
  }
  /**
   * Plays pre-shot telegraph pullback and fires the phase volley when the countdown expires.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {boolean} True while owning movement.
   */
  stepTelegraphShot(boss, dtSec, engine) {
    boss.animMode = "attack"; boss.x -= 40 * this.aimDirX * dtSec;
    this.stateTimerSec -= dtSec;
    if (this.stateTimerSec <= 0) {
      const phase = this.resolvePhase(boss); this.firePhaseVolley(boss, phase, engine); this.patternCursor += 1; this.actionState = "idle"; this.cooldownSec = 3.2; if (phase === 2) { this.cooldownSec = 2.5; } else if (phase === 3) { this.cooldownSec = 1.9; }
    } return true;
  }
  /**
   * Pulls the Boss slightly backward before launching its straight-line Predator Dash.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} True while owning movement.
   */
  stepTelegraphDash(boss, dtSec) {
    boss.animMode = "attack"; boss.x -= 115 * this.aimDirX * dtSec; boss.y -= 70 * this.aimDirY * dtSec;
    this.stateTimerSec -= dtSec;
    if (this.stateTimerSec <= 0) {
      const phase = this.resolvePhase(boss); this.actionState = "dashing"; this.stateTimerSec = 0.48; this.dashSpeed = 880;
      if (phase === 3) { this.stateTimerSec = 0.46; this.dashSpeed = 980; }
    } return true;
  }
  /**
   * Executes the fast straight Predator Dash and transitions into the 0.9s counter window.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} True while owning movement.
   */
  stepDashing(boss, dtSec) {
    boss.animMode = "attack"; boss.x += this.aimDirX * this.dashSpeed * dtSec; boss.y += this.aimDirY * this.dashSpeed * 0.82 * dtSec;
    this.stateTimerSec -= dtSec; if (this.stateTimerSec <= 0) { this.actionState = "dashRecovery"; this.stateTimerSec = 0.9; this.patternCursor += 1; } return true;
  }
  /**
   * Holds the Boss steady during its 0.9s recovery window for ELECTRO + Fin Slap counters.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} True while owning movement.
   */
  stepDashRecovery(boss, dtSec) {
    boss.animMode = "floating"; boss.y += Math.sin(this.telegraphClock * 6) * 14 * dtSec;
    this.stateTimerSec -= dtSec;
    if (this.stateTimerSec <= 0) { this.actionState = "idle"; this.cooldownSec = 2.4; if (this.resolvePhase(boss) === 3) { this.cooldownSec = 1.8; } } return true;
  }
  /**
   * Fires Phase 1 long-range orb, Phase 2 triple-fan, or Phase 3 fast 3x3 vertical column waves.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} phase - Active combat phase index (1, 2, or 3).
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {void}
   */
  firePhaseVolley(boss, phase, engine) {
    if (phase === 1) { this.spawnFanVolley(boss, [-16, 0, 16], 94, 680, 960, false, engine); return; }
    if (phase === 2) { this.spawnFanVolley(boss, [-18, 0, 18], 86, 640, 940, false, engine); return; }
    this.spawnVerticalColumn(boss, 86, 980, 1420, engine);
    this.burstWavesLeft = 2; this.burstDelaySec = 0.18;
  }
  /**
   * Spawns one vertical column of three parallel Apex Enrage orbs for the 3x3 wall volley.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} sizePx - Square projectile sprite size in pixels.
   * @param {number} speed - Horizontal launch speed in px/s.
   * @param {number} maxRangePx - Maximum travel distance before entering lingering zone.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {void}
   */
  spawnVerticalColumn(boss, sizePx, speed, maxRangePx, engine) {
    const m = boss.getMouthPosition(); let dirX = -1; if (this.aimDirX > 0) { dirX = 1; }
    const midY = Math.max(240, Math.min(890, m.y)); const offsets = [-130, 0, 130];
    for (let i = 0; i < offsets.length; i++) {
      let aff = "POISON"; if ((this.shotCounter + i) % 2 === 0) { aff = "ELECTRO"; }
      const cfg = { startX: m.x, startY: midY + offsets[i], vx: dirX * speed, vy: this.aimDirY * 180, sizePx: sizePx, affinity: aff, isEnraged: true, maxRangePx: maxRangePx };
      this.projectiles.push(new BossProjectile(engine.designCanvas, cfg));
    }
    this.shotCounter += 1; if (engine && engine.audioManager) { engine.audioManager.playSynthTone("armorHit"); }
  }
  /**
   * Spawns a fan of BossProjectile instances originating from the Orca Boss mouth.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Array<number>} anglesDeg - Spread offsets in degrees around the locked aim vector.
   * @param {number} sizePx - Square projectile sprite size in pixels.
   * @param {number} speed - Launch speed in px/s.
   * @param {number} maxRangePx - Maximum travel distance before entering lingering zone.
   * @param {boolean} isEnraged - True during Phase 3 Apex Enrage (1.12x damage).
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {void}
   */
  spawnFanVolley(boss, anglesDeg, sizePx, speed, maxRangePx, isEnraged, engine) {
    const m = boss.getMouthPosition(); const baseRad = Math.atan2(this.aimDirY, this.aimDirX);
    for (let i = 0; i < anglesDeg.length; i++) {
      const rad = baseRad + (anglesDeg[i] * Math.PI) / 180;
      let affinity = "POISON"; if ((this.shotCounter + i) % 2 === 0) { affinity = "ELECTRO"; }
      const cfg = { startX: m.x, startY: m.y, vx: Math.cos(rad) * speed, vy: Math.sin(rad) * speed, sizePx: sizePx, affinity: affinity, isEnraged: isEnraged, maxRangePx: maxRangePx };
      this.projectiles.push(new BossProjectile(engine.designCanvas, cfg));
    }
    this.shotCounter += 1; if (engine && engine.audioManager) { engine.audioManager.playSynthTone("armorHit"); }
  }
  /**
   * Steps all active projectiles, resolves hits against Sharky, and converts expired zones into loot.
   * @param {Character} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  stepProjectiles(char, boss, dtSec, engine) {
    if (!engine) { return; }
    if (engine.combatManager) { BossOrbMechanics.checkSharkyVsBossOrbs(this.projectiles, engine.combatManager.projectiles); }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]; BossOrbMechanics.stepHoming(p, char, dtSec); p.stepProjectile(dtSec, engine.world);
      if (p.active && BossSonarHunt.resolveOrbHitOnEnemy(p, engine)) { p.active = false; p.readyForDrop = false; }
      if (p.active && p.hitsSharky(char)) { this.applyBossProjectileToSharky(p, char, engine); }
      if (!p.active) { if (p.readyForDrop) { this.convertProjectileToLoot(p, engine); } this.projectiles.splice(i, 1); }
    }
  }
  /**
   * Applies exact Boss projectile damage and shield or status/blood reaction onto Sharky.
   * @param {BossProjectile} proj - Impacting BossProjectile instance.
   * @param {Character} char - Playable Sharky instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyBossProjectileToSharky(proj, char, engine) {
    if (char.isDead || char.godMode || char.hurtInvulnerableTimer > 0) { return; }
    const hadArmor = char.hasBubbleArmor && char.bubbleArmor > 0;
    if (!char.applyIncomingDamage(proj.damage)) { return; }
    proj.active = false; proj.readyForDrop = false;
    if (hadArmor) { this.handleArmoredProjectileHit(char, engine); return; }
    this.handleFleshProjectileHit(proj, char, engine);
  }
  /**
   * Triggers shield audio and haptic kick when Sharky's Bubble Armor absorbs a Boss projectile.
   * @param {Character} char - Playable Sharky instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  handleArmoredProjectileHit(char, engine) {
    let tone = "armorHit"; if (!char.hasBubbleArmor) { tone = "bubblePop"; }
    if (engine.combatManager) { engine.combatManager.playTone(tone); }
    if (engine.hapticManager) { engine.hapticManager.triggerEvent("barrier", engine.simTimeMs, -this.aimDirX, 0); }
  }
  /**
   * Applies status effect, VFX, blood burst, and possible death animation on unarmored hit.
   * @param {BossProjectile} proj - Impacting BossProjectile instance.
   * @param {Character} char - Playable Sharky instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  handleFleshProjectileHit(proj, char, engine) {
    const sc = char.getCollisionCenter();
    if (proj.affinity === "ELECTRO") { char.stunTimerSec = Math.max(char.stunTimerSec, 1.1); char.triggerHurtState("hurtElectricShock"); this.emitHitVfx(engine, "ELECTRO_SHOCK", sc.cx, sc.cy); }
    else { char.poisonTimerSec = Math.max(char.poisonTimerSec, 1.6); char.triggerHurtState("hurtPoisoned"); this.emitHitVfx(engine, "POISON_CLOUD", sc.cx, sc.cy); }
    if (char.eatMouthRenderer) { char.eatMouthRenderer.spawnWorldBloodAt(sc.cx, sc.cy, -this.aimDirX, 6, 1.05); }
    if (char.isDead && engine.combatManager) { engine.combatManager.triggerDeathAnimation(char, { affinityType: proj.affinity }); }
  }
  /**
   * Spawns impact VFX and audio safely via CreatureStatusSystem when available.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @param {string} vfxType - VFX identifier ("ELECTRO_SHOCK" or "POISON_CLOUD").
   * @param {number} x - Impact world X coordinate.
   * @param {number} y - Impact world Y coordinate.
   * @returns {void}
   */
  emitHitVfx(engine, vfxType, x, y) {
    if (!engine.creatureStatus) { return; }
    engine.creatureStatus.spawnVfx(vfxType, x, y); engine.creatureStatus.triggerCollisionAudio(vfxType, x);
  }
  /**
   * Converts an untouched expired hazard zone into a gold Coin (ELECTRO) or Poison Bottle (POISON).
   * @param {BossProjectile} proj - Expired BossProjectile marked readyForDrop.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  convertProjectileToLoot(proj, engine) {
    const cx = proj.x + proj.width * 0.5; const cy = proj.y + proj.height * 0.5;
    const isBottle = proj.affinity === "POISON";
    this.pruneOldBossDrops(engine.world.spawner.items);
    const drop = engine.world.spawner.spawnCombatDrop(cx, cy, isBottle); if (drop) { drop.fromBossProjectile = true; }
    if (engine.world.particleSystem) { engine.world.particleSystem.spawnBarrierBurst(cx, cy, 0); }
  }
  /**
   * Removes the oldest projectile-spawned loot item if total world items reach maxBossDrops.
   * @param {Array<CollectibleItem>} items - World collectible items array.
   * @returns {void}
   */
  pruneOldBossDrops(items) {
    if (items.length < this.maxBossDrops) { return; }
    for (let i = 0; i < items.length; i++) {
      if (items[i].fromBossProjectile) { items.splice(i, 1); return; }
    }
  }
  /**
   * Draws non-ring jaw telegraph sparks and post-dash recovery stars (no aura ring around the Boss).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @returns {void}
   */
  drawTelegraph(ctx, boss) {
    if (!boss || !boss.active || boss.hp <= 0 || this.actionState === "idle" || this.actionState === "dashing") { return; }
    ctx.save(); const m = boss.getMouthPosition();
    if (this.actionState === "telegraphShot") { BossOrbMechanics.drawChargeGlow(ctx, boss, 1 - Math.max(0, this.stateTimerSec / 0.6), this.telegraphClock, this.resolvePhase(boss) === 3); }
    if (this.actionState === "telegraphDash") { this.drawDashTelegraph(ctx, m.x, m.y); }
    if (this.actionState === "dashRecovery") { this.drawRecoveryStars(ctx, boss); } ctx.restore();
  }
  /**
   * Draws three small converging jaw energy streaks before launching a volley (no ring).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} mx - Mouth world X coordinate.
   * @param {number} my - Mouth world Y coordinate.
   * @returns {void}
   */
  drawShotTelegraph(ctx, mx, my) {
    const p = 0.5 + 0.5 * Math.sin(this.telegraphClock * 20); ctx.strokeStyle = "#8cf7ff"; ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const a = this.telegraphClock * 7 + i * 2.094; const r0 = 10 + p * 8; const r1 = 26 + p * 18;
      ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * r0, my + Math.sin(a) * r0); ctx.lineTo(mx + Math.cos(a) * r1, my + Math.sin(a) * r1); ctx.stroke();
    }
  }
  /**
   * Draws three short crimson charge streaks near the Boss jaws before a Predator Dash (no ring).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} mx - Mouth world X coordinate.
   * @param {number} my - Mouth world Y coordinate.
   * @returns {void}
   */
  drawDashTelegraph(ctx, mx, my) {
    const len = 28 + Math.sin(this.telegraphClock * 26) * 10; ctx.strokeStyle = "#ff2b55"; ctx.lineWidth = 5;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(mx - 12 * this.aimDirX, my + i * 22); ctx.lineTo(mx - (12 + len) * this.aimDirX, my + i * 22); ctx.stroke();
    }
  }
  /**
   * Draws three orbiting golden recovery stars indicating the 0.9s post-dash counter window.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Recovering FinalBoss instance.
   * @returns {void}
   */
  drawRecoveryStars(ctx, boss) {
    const cx = boss.x + boss.width * 0.48; const cy = boss.y + boss.offset.top - 16;
    ctx.fillStyle = "#ffe36e";
    for (let i = 0; i < 3; i++) {
      const a = this.telegraphClock * 5.2 + i * 2.094; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 64, cy + Math.sin(a) * 18, 9, 0, Math.PI * 2); ctx.fill();
    }
  }
  /**
   * Renders all viewport-visible Boss projectiles at their sub-frame interpolated positions.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @param {number|null} camX - Active camera X offset for culling.
   * @returns {void}
   */
  drawProjectiles(ctx, alpha, camX) {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (camX === null || p.isVisibleInViewport(camX, alpha)) { p.drawInterpolated(ctx, alpha); }
    }
  }
}
