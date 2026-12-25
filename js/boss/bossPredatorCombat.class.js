/**
 * Handles Boss devouring all colliding creatures/corpses (0 regen), deadlier Boss Bubble hits, and Sharky attacks on Boss.
 */
class BossPredatorCombat {
  preyImg = null; eatTimerSec = 0; eatDurationSec = 0.90;
  /**
   * Advances the Boss jaw-bite meal timer and clears the prey sprite when finished.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateMeal(dtSec) {
    if (this.eatTimerSec <= 0) { return; }
    this.eatTimerSec = Math.max(0, this.eatTimerSec - dtSec);
    if (this.eatTimerSec === 0) { this.preyImg = null; }
  }
  /**
   * Emits world-space crimson underwater blood clouds through Sharky's settings-gated EatMouthRenderer.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {number} x - Wound world X coordinate.
   * @param {number} y - Wound world Y coordinate.
   * @param {number} dirX - Horizontal blood spray direction (+1 or -1).
   * @param {number} count - Number of blood clouds to emit.
   * @param {number} scale - Velocity and radius multiplier.
   * @returns {void}
   */
  emitCombatBlood(engine, x, y, dirX, count, scale) {
    const ch = engine && engine.world && engine.world.character; const em = ch && ch.eatMouthRenderer;
    if (em) { em.spawnWorldBloodAt(x, y, dirX, count, scale); }
  }
  /**
   * Spawns crimson underwater blood clouds from an unarmored Boss body wound away from Sharky.
   * @param {FinalBoss} boss - Wounded FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {number} count - Number of blood cloud particles.
   * @param {number} scale - Velocity and radius multiplier.
   * @returns {void}
   */
  emitBossWoundBlood(boss, engine, count, scale) {
    const ch = engine && engine.world && engine.world.character; const bc = boss.getCollisionCenter();
    let dirX = 1; if (ch && ch.x > boss.x) { dirX = -1; }
    this.emitCombatBlood(engine, bc.cx, bc.cy, dirX, count, scale);
  }
  /**
   * Neutralizes active Boss poison DoT and clears the POISONED HUD state when the Boss eats prey.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {void}
   */
  neutralizeBossPoison(boss, engine) {
    if (!boss.isPoisoned()) { return; }
    boss.clearPoisonStatus();
    if (engine && engine.bossHud) { engine.bossHud.clearStatus("poison"); }
  }
  /**
   * Kills and immediately devours every regular creature and floating corpse touching the Boss (0 regen).
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {boolean} isIntroCutscene - True during Introduction Cutscene proximity sweeps.
   * @returns {number} Count of devoured prey entities on this tick.
   */
  devourAllCollidingPrey(boss, engine, isIntroCutscene) {
    if (!boss || !boss.active || boss.hp <= 0 || !engine) { return 0; }
    const bc = boss.getCollisionCenter(); let rad = boss.getActiveCollisionRadius();
    if (isIntroCutscene && rad < 539) { rad = 539; }
    let eaten = this.devourLiveEnemies(boss, bc, rad, engine);
    eaten += this.devourFloatingCorpses(boss, bc, rad, engine);
    return eaten;
  }
  /**
   * Removes live enemies touching the Boss radius directly without leaving an edible corpse.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {{cx: number, cy: number}} bc - Boss collision center.
   * @param {number} rad - Effective predator collision radius.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {number} Count of live enemies devoured.
   */
  devourLiveEnemies(boss, bc, rad, engine) {
    const list = engine.world.spawner.getAllEnemies();
    let count = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i]; const ec = e.getCollisionCenter();
      if (Math.hypot(ec.cx - bc.cx, ec.cy - bc.cy) <= rad + (e.collisionRadius || 48)) {
        engine.world.spawner.removeEnemy(e);
        this.triggerBossDevourFeedback(boss, e.img, ec.cx, ec.cy, engine);
        count += 1;
      }
    }
    return count;
  }
  /**
   * Swallows floating defeated corpses touching the Boss radius without leaving leftovers.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {{cx: number, cy: number}} bc - Boss collision center.
   * @param {number} rad - Effective predator collision radius.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {number} Count of corpses devoured.
   */
  devourFloatingCorpses(boss, bc, rad, engine) {
    const list = engine.combatManager.corpses;
    let count = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i]; const cc = c.getCenter();
      if (!c.collected && Math.hypot(cc.cx - bc.cx, cc.cy - bc.cy) <= rad + 52) {
        c.collected = true; list.splice(i, 1);
        this.triggerBossDevourFeedback(boss, c.preyImage || c.img, cc.cx, cc.cy, engine);
        count += 1;
      }
    }
    return count;
  }
  /**
   * Plays Boss chomp animation, underwater blood clouds, bubble burst, and SFX with strictly zero regeneration.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {HTMLImageElement|null} sprite - Prey sprite drawn shrinking inside Orca jaws.
   * @param {number} vx - Victim world X coordinate.
   * @param {number} vy - Victim world Y coordinate.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  triggerBossDevourFeedback(boss, sprite, vx, vy, engine) {
    this.preyImg = sprite || null; this.eatTimerSec = this.eatDurationSec;
    boss.onPreyDevoured(); this.neutralizeBossPoison(boss, engine);
    if (boss.armor > 0 && boss.bubbleVisible) {
      boss.triggerBubbleImpactPulse(); engine.world.particleSystem.spawnBarrierBurst(vx, vy, -1);
    }
    const em = engine.world.character && engine.world.character.eatMouthRenderer;
    if (em && em.isBloodEnabled()) { em.triggerMouthBlood(boss, 8, 1.15); }
    if (engine.audioManager) { engine.audioManager.playSynthTone("enemyDeath"); }
    BossMosasaurusStages.playBossSfx(boss, engine, "mosaBite", "eat");
  }
  /**
   * Draws the devoured creature shrinking inside the Orca Boss open jaws during the bite window.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @returns {void}
   */
  drawMouthPrey(ctx, boss) { BossCriticalZones.drawSlowMouthPrey(ctx, boss, this); }
  /**
   * Resolves Sharky vs Boss via CreatureCollisionMatrix, branching into deadlier Bubble vs normal body impact.
   * @param {Character} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {boolean} True when Sharky collided with the Boss.
   */
  stepSharkyVsBoss(char, boss, engine) {
    if (!boss || !boss.active || boss.hp <= 0 || !char || char.isDead) { return false; }
    const res = engine.creatureStatus.matrix.resolvePair(char, boss);
    if (!res) { return false; }
    if (boss.armor > 0 && boss.bubbleVisible) { this.applyDeadlyBossBubbleToSharky(char, boss, res.contact, engine); return true; }
    this.applyNormalBossBodyToSharky(char, boss, res, engine);
    return true;
  }
  /**
   * Deals 50% Sharky maxBubbleArmor per Bubble-vs-Bubble clash until popped, or 55 HP + blood when Sharky is naked.
   * @param {Character} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {{nx: number, ny: number, midX: number, midY: number}} contact - Collision contact descriptor.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyDeadlyBossBubbleToSharky(char, boss, contact, engine) {
    char.vx -= contact.nx * 620; char.vy -= contact.ny * 420;
    boss.triggerBubbleImpactPulse();
    engine.world.particleSystem.spawnBarrierBurst(contact.midX, contact.midY, -contact.nx);
    if (char.contactCooldownSec > 0 || char.hurtInvulnerableTimer > 0) { return; }
    char.contactCooldownSec = 0.5;
    const hadArmor = char.hasBubbleArmor && char.bubbleArmor > 0;
    let dmg = 55;
    if (hadArmor) { dmg = Math.ceil(Math.max(2, char.maxBubbleArmor) * 0.5); }
    if (!char.applyIncomingDamage(dmg)) { return; }
    this.dispatchBubbleHitOnSharky(char, hadArmor, contact, engine);
  }
  /**
   * Plays shield crack/pop SFX on armor hits, or gushes crimson blood from naked Sharky's body on flesh hits.
   * @param {Character} char - Playable Sharky instance.
   * @param {boolean} hadArmor - True if Sharky held Bubble Armor prior to the strike.
   * @param {{nx: number, ny: number, midX: number, midY: number}} contact - Collision contact descriptor.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  dispatchBubbleHitOnSharky(char, hadArmor, contact, engine) {
    if (hadArmor && !char.hasBubbleArmor) { engine.combatManager.playTone("bubblePop"); }
    else if (hadArmor) { engine.combatManager.playTone("armorHit"); }
    else {
      const sc = char.getCollisionCenter();
      this.emitCombatBlood(engine, sc.cx, sc.cy, -contact.nx, 14, 1.3);
    }
    if (char.isDead) { engine.combatManager.triggerDeathAnimation(char, { affinityType: "NORMAL" }); return; }
    char.stunTimerSec = Math.max(char.stunTimerSec, 0.38);
    if (!hadArmor) { char.triggerHurtState("hurtNormal"); }
    if (engine.hapticManager) { engine.hapticManager.triggerEvent("barrier", engine.simTimeMs, -contact.nx, -contact.ny); }
  }
  /**
   * Applies Orca jaw-bite attack, Sharky dash-bite on stunned Boss, and crimson blood on flesh hits.
   * @param {Character} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {{contact: Object}} res - Matrix collision result.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyNormalBossBodyToSharky(char, boss, res, engine) {
    boss.triggerBumpShake(0.28, res.contact.nx);
    if (boss.isStunned()) { this.trySharkyDashBiteBoss(char, boss, res.contact, engine); return; }
    if (char.contactCooldownSec > 0 || char.hurtInvulnerableTimer > 0) { return; }
    char.contactCooldownSec = 0.5; boss.onPreyDevoured();
    BossMosasaurusStages.playBossSfx(boss, engine, "mosaBite", "eat");
    const out = engine.combatManager.handleSharkyContact(char, boss);
    if (out === "DAMAGED" || out === "DEAD") {
      if (out === "DAMAGED") { char.triggerHurtState("hurtNormal"); }
      const sc = char.getCollisionCenter();
      this.emitCombatBlood(engine, sc.cx, sc.cy, -res.contact.nx, 12, 1.25);
    }
    engine.creatureStatus.triggerCollisionAudio("NORMAL_BUMP", res.contact.midX);
  }
  /**
   * Lets a dashing Sharky bite a stunned, unarmored Boss with jaw animation, SFX, and crimson blood.
   * @param {Character} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Stunned unarmored FinalBoss instance.
   * @param {{nx: number, midX: number, midY: number}} contact - Collision contact descriptor.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  trySharkyDashBiteBoss(char, boss, contact, engine) {
    if (!char.isDashing() || boss.armor > 0 || boss.hurtTimerSec > 0) { return; }
    char.triggerAttackState("eat"); engine.combatManager.playTone("eat");
    this.emitCombatBlood(engine, contact.midX, contact.midY, contact.nx, 13, 1.28);
    const z = BossCriticalZones.resolveHitZone(boss, contact.midX, contact.midY);
    if (z === "head") { BossCriticalZones.applyHeadWoundDot(boss, 25); }
    boss.applyBossDamage(Math.round(25 * BossCriticalZones.computeZoneMultiplier(z, true)), engine);
  }
  /**
   * Evaluates Sharky projectile hits and Fin Slap strikes against the armored or unarmored Boss.
   * @param {Character} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {void}
   */
  stepPlayerAttacksOnBoss(char, boss, engine) {
    if (!engine || !boss || !boss.active || boss.hp <= 0) { return; }
    this.stepProjectilesOnBoss(char, boss, engine);
    this.checkFinSlapOnBoss(char, boss, engine);
  }
  /**
   * Checks active player projectiles against the Boss Bubble (100% status immunity) or vulnerable Boss body.
   * @param {Character|null} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  stepProjectilesOnBoss(char, boss, engine) {
    const list = engine.combatManager && engine.combatManager.projectiles;
    if (!list) { return; }
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (p.active && boss.hitsBossProjectile(p)) {
        p.active = false; this.applyProjectileToBoss(char, p, boss, engine);
      }
    }
  }
  /**
   * Applies projectile damage directly to Boss Bubble Armor or status/damage to an unarmored Boss body.
   * @param {Character|null} char - Playable Sharky instance.
   * @param {Projectile} proj - Impacting player projectile.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyProjectileToBoss(char, proj, boss, engine) {
    if (boss.armor > 0 && boss.bubbleVisible) {
      let dmg = 25; if (proj.mode === "POISON") { dmg = 45; }
      if (proj.mode === "DEATHLY") { dmg = 85; }
      boss.applyBossDamage(dmg, engine); return;
    }
    if (proj.mode === "STUN") { this.applyElectroStunToBoss(char, boss, engine); return; }
    if (proj.mode === "POISON") { this.applyPoisonToUnarmoredBoss(char, boss, engine); return; }
    const z = BossCriticalZones.resolveHitZone(boss, proj.x + proj.width * 0.5, proj.y + proj.height * 0.5);
    boss.applyBossDamage(Math.round(85 * BossCriticalZones.computeZoneMultiplier(z, false)), engine);
  }
  /**
   * Paralyzes an unarmored Boss with the same lightning-blue ELECTRO stun effect as Sharky.
   * @param {Character|null} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active unarmored FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyElectroStunToBoss(char, boss, engine) {
    let lvl = 6; let tier = 0;
    if (char) { lvl = char.level; tier = char.stunDurationTier || 0; }
    const dur = CombatConfig.getStunDurationSec(lvl, boss.baseStunSec, tier, true);
    boss.applyCombatStun(dur, "ELECTRO");
    if (engine.bossHud && engine.bossHud.active) { engine.bossHud.applyStatus("stun", dur); }
    engine.combatManager.playTone("enemyStun");
  }
  /**
   * Applies pure 1.25x Normal-Damage Poison DoT to an unarmored Boss and activates POISONED BossHud.
   * @param {Character|null} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active unarmored FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyPoisonToUnarmoredBoss(char, boss, engine) {
    let slapTier = 0; let mktTier = 0;
    if (char) { slapTier = char.finSlapBossTier || 0; mktTier = char.marketPoisonUpgradeTier || 0; }
    const s = CombatConfig.getBossPoisonStats(slapTier, mktTier);
    boss.applyBossPoison(s.direct, s.dps, s.duration);
    const bc = boss.getCollisionCenter();
    if (engine.creatureStatus) { engine.creatureStatus.spawnVfx("POISON_BUBBLE", bc.cx, bc.cy, 1); }
    if (engine.bossHud && engine.bossHud.active) { engine.bossHud.applyStatus("poison", s.duration); }
    boss.syncBossHudVitals(engine, false);
  }
  /**
   * Converts a defeated Boss (0 HP) into a real EdibleCorpse with victory drops and bonus points.
   * @param {FinalBoss} boss - Defeated FinalBoss instance.
   * @param {Character|null} char - Playable Sharky instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {EdibleCorpse|null} Newly spawned Boss corpse or null.
   */
  spawnBossCorpseOnDeath(boss, char, engine) {
    if (!boss || !boss.active) { return null; }
    this.emitBossWoundBlood(boss, engine, 16, 1.45);
    boss.active = false; boss.bubbleVisible = false; this.preyImg = null; this.eatTimerSec = 0;
    if (char && engine && engine.bossHud && engine.bossHud.active) { char.addScore(engine.bossHud.getCurrentBonus()); }
    if (engine && engine.bossHud) { engine.bossHud.deactivate(); }
    if (!engine || !engine.combatManager) { return null; }
    let dirX = 1; if (char && char.x > boss.x) { dirX = -1; }
    const corpse = new EdibleCorpse(engine.designCanvas, boss, dirX);
    engine.combatManager.corpses.push(corpse); this.emitBossVictoryDrops(boss, engine);
    return corpse;
  }
  /**
   * Plays defeat SFX and spawns bonus coin and poison bottle drops around the defeated Boss.
   * @param {FinalBoss} boss - Defeated FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  emitBossVictoryDrops(boss, engine) {
    BossMosasaurusStages.playBossSfx(boss, engine, "mosaDeath", "enemyDeath");
    const cx = boss.x + boss.width * 0.5; const cy = boss.y + boss.height * 0.55;
    engine.world.spawner.spawnCombatDrop(cx - 56, cy, false); engine.world.spawner.spawnCombatDrop(cx + 56, cy, false);
    engine.world.spawner.spawnCombatDrop(cx, cy - 32, true);
  }
  /**
   * Renders active poison or stun status overlays over the live Boss via CreatureVfxRenderer.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @param {number|null} camX - Active camera X offset.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @returns {void}
   */
  drawBossStatusVfx(ctx, boss, engine, camX, alpha) {
    if (!boss || !boss.active || (!boss.isPoisoned() && !boss.isStunned())) { return; }
    if (!engine || !engine.creatureStatus || !engine.creatureStatus.vfxRenderer) { return; }
    const t = engine.creatureStatus.getInterpolatedAnimSec(alpha);
    engine.creatureStatus.vfxRenderer.drawVfx(ctx, camX, [boss], alpha, null, [], t);
  }
  /**
   * Allows Sharky's Fin Slap to damage a stunned, unarmored Boss with bump knockback.
   * @param {Character} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  checkFinSlapOnBoss(char, boss, engine) {
    if (!char || char.getActiveAnimationState() !== "finSlap" || !boss.isStunned()) { return; }
    if (boss.armor > 0 || boss.hurtTimerSec > 0) { return; }
    const box = engine.combatManager.computeFinSlapBox(char);
    if (!engine.combatManager.isBoxOverlap(box, boss.getCollisionBox())) { return; }
    this.applyFinSlapHitToBoss(char, boss, engine);
  }
  /**
   * Deals normal Fin Slap damage (no instant kill), consumes the stun, and applies knockback + VFX.
   * @param {Character} char - Playable Sharky instance.
   * @param {FinalBoss} boss - Stunned unarmored FinalBoss instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyFinSlapHitToBoss(char, boss, engine) {
    const dirX = char.getMouthPosition().dirX;
    boss.stunTimerSec = 0; boss.stunSource = "NONE";
    if (engine.bossHud) { engine.bossHud.clearStatus("stun"); }
    boss.vx += dirX * 260; boss.triggerBumpShake(0.32, dirX);
    const bc = boss.getCollisionCenter();
    if (engine.creatureStatus) { engine.creatureStatus.spawnVfx("FIN_SLAP_HIT", bc.cx, bc.cy, dirX); }
    this.emitCombatBlood(engine, bc.cx - dirX * 36, bc.cy + 16, dirX, 6, 1.35);
    const base = CombatConfig.getFinSlapBossDamage(char.finSlapBossTier || 0);
    const z = BossCriticalZones.resolveHitZone(boss, char.getMouthPosition().x, char.getMouthPosition().y);
    if (z === "head") { BossCriticalZones.applyHeadWoundDot(boss, base); }
    boss.applyBossDamage(Math.round(base * BossCriticalZones.computeZoneMultiplier(z, true)), engine);
  }
}