/**
 * Orchestrates Mosasaurus sonar waves, targeted prey-orb hunting, and dead-prey-only corpse feeding.
 */
class BossSonarHunt {
  preyShotCooldownSec = 0;
  preyShotCounter = 0;
  sonarWaves = [];
  sonarTimerSec = 0;
  cutscenePreySpawned = false;
  cutsceneSonarStarted = false;
  cutsceneOrbFired = false;
  cutsceneCorpseEaten = false;

  /**
   * Resets prey-hunting cooldown, active sonar waves, and all introduction cutscene flags.
   * @returns {void}
   */
  resetCutsceneHunt() {
    this.preyShotCooldownSec = 0;
    this.sonarWaves.length = 0;
    this.sonarTimerSec = 0;
    this.cutscenePreySpawned = false;
    this.cutsceneSonarStarted = false;
    this.cutsceneOrbFired = false;
    this.cutsceneCorpseEaten = false;
  }

  /**
   * Marks that the Boss finished devouring a dead corpse during the current session or cutscene.
   * @returns {void}
   */
  markPreyDevoured() {
    this.cutsceneCorpseEaten = true;
  }

  /**
   * Emits one expanding underwater sonar wave ring from the Boss mouth with optional sonar ping SFX.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {boolean} [playSound=true] - True to play mosaSonar SFX alongside the visual ring.
   * @returns {void}
   */
  emitSonarPulse(boss, engine, playSound = true) {
    if (!boss || !boss.active) { return; }
    const m = boss.getMouthPosition();
    if (this.sonarWaves.length >= 8) { this.sonarWaves.shift(); }
    this.sonarWaves.push({ x: m.x, y: m.y, radius: 42, maxRadius: 860, speed: 620, lifeSec: 1.4, maxLife: 1.4 });
    if (playSound && engine) {
      BossMosasaurusStages.playBossSfx(boss, engine, "mosaSonar", "mosaSonar");
    }
  }

  /**
   * Decrements the prey-shot cooldown and expands or expires all active sonar wave rings.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepSonarWaves(dtSec) {
    this.preyShotCooldownSec = Math.max(0, this.preyShotCooldownSec - dtSec);
    for (let i = this.sonarWaves.length - 1; i >= 0; i--) {
      const w = this.sonarWaves[i];
      w.radius = Math.min(w.maxRadius, w.radius + w.speed * dtSec);
      w.lifeSec -= dtSec;
      if (w.lifeSec <= 0) { this.sonarWaves.splice(i, 1); }
    }
  }

  /**
   * Triggers periodic sonar waves and spawns unobstructed cutscene prey ahead of the Boss path.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {number} elapsedSec - Cutscene elapsed timestamp in seconds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepCutsceneSonarAndPrey(boss, engine, elapsedSec, dtSec) {
    if (!boss || !boss.active || elapsedSec < 5.75 || !engine) { return; }
    this.sonarTimerSec -= dtSec;
    if (!this.cutsceneSonarStarted || this.sonarTimerSec <= 0) {
      this.cutsceneSonarStarted = true;
      this.sonarTimerSec = 1.05;
      this.emitSonarPulse(boss, engine, true);
    }
    if (elapsedSec >= 5.85 && !this.cutscenePreySpawned) {
      this.spawnCutscenePreyFish(engine);
    }
  }

  /**
   * Spawns a guaranteed pufferfish target in open water between Pillar b3 and the Boss mouth.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  spawnCutscenePreyFish(engine) {
    this.cutscenePreySpawned = true;
    const sp = engine.world.spawner;
    const cfg = sp.createConfig(5840, 470, { color: "orange", patrolSpanX: 80, cycleTime: 0 });
    sp.soloEnemies.push(new PufferFish(engine.designCanvas, cfg));
  }

  /**
   * Scans for the nearest living creature near the Boss and fires a targeted predator orb to kill it.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {boolean} isIntroCutscene - True during the introduction cutscene hunt.
   * @returns {boolean} True when a predator orb was fired on this tick.
   */
  stepPredatorOrbHunt(boss, engine, isIntroCutscene) {
    if (!boss || !boss.active || boss.hp <= 0 || boss.isStunned() || !engine || !boss.attackPhases) { return false; }
    if (this.preyShotCooldownSec > 0) { return false; }
    let maxDist = 660;
    if (isIntroCutscene) { maxDist = 820; }
    const prey = this.findNearbyLivePrey(boss, engine.world.spawner.getAllEnemies(), maxDist);
    if (!prey) { return false; }
    this.firePreyOrb(boss, prey, engine, isIntroCutscene);
    this.preyShotCooldownSec = 0.85;
    if (isIntroCutscene) { this.preyShotCooldownSec = 0.65; }
    return true;
  }

  /**
   * Returns true when a world coordinate lies strictly inside the forward corridor in front of the Boss mouth.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} tx - Target world X coordinate.
   * @param {number} ty - Target world Y coordinate.
   * @param {number} minFwd - Minimum forward distance from mouth anchor (negative allows slight jaw overlap).
   * @param {number} maxFwd - Maximum forward distance in front of mouth anchor.
   * @param {number} maxDy - Maximum vertical offset from mouth anchor center.
   * @returns {boolean} True when target is cleanly inside the front-of-mouth corridor.
   */
  static isInFrontOfMouth(boss, tx, ty, minFwd, maxFwd, maxDy) {
    const m = boss.getMouthPosition();
    const fwd = (tx - m.x) * m.dirX;
    const dy = Math.abs(ty - m.y);
    return fwd >= minFwd && fwd <= maxFwd && dy <= maxDy;
  }

  /**
   * Returns the nearest living non-boss enemy inside the forward hunting corridor in front of the Boss mouth.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @param {number} maxDist - Maximum forward hunting scan distance in design pixels.
   * @returns {Enemy|null} Nearest living prey enemy in front of the mouth or null.
   */
  findNearbyLivePrey(boss, enemies, maxDist) {
    const m = boss.getMouthPosition(); let best = null; let bestD = maxDist;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || e.isBoss || e.isDead) { continue; }
      const ec = e.getCollisionCenter(); const d = Math.hypot(ec.cx - m.x, ec.cy - m.y);
      if (BossSonarHunt.isInFrontOfMouth(boss, ec.cx, ec.cy, -15, maxDist, 185) && d <= bestD) { best = e; bestD = d; }
    }
    return best;
  }

  /**
   * Launches a straight-line predator orb aimed directly at a living prey creature's center.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {Enemy} prey - Target living creature.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @param {boolean} isIntroCutscene - True during the introduction cutscene.
   * @returns {void}
   */
  firePreyOrb(boss, prey, engine, isIntroCutscene) {
    const m = boss.getMouthPosition(); const tc = prey.getCollisionCenter();
    const dx = tc.cx - m.x; const dy = tc.cy - m.y; const dist = Math.max(1, Math.hypot(dx, dy));
    let spd = 960; if (isIntroCutscene) { spd = 1080; }
    let aff = "ELECTRO"; if (this.preyShotCounter % 2 === 1) { aff = "POISON"; }
    this.preyShotCounter += 1;
    const cfg = { startX: m.x, startY: m.y, vx: (dx / dist) * spd, vy: (dy / dist) * spd, sizePx: 72, affinity: aff, isEnraged: false, maxRangePx: 980 };
    const orb = new BossProjectile(engine.designCanvas, cfg); orb.isPreyHuntOrb = true;
    boss.attackPhases.projectiles.push(orb); boss.eatAnimSec = Math.max(boss.eatAnimSec, 0.24);
    if (engine.audioManager) { engine.audioManager.playSynthTone("armorHit"); }
    if (!isIntroCutscene && this.sonarWaves.length === 0) { this.emitSonarPulse(boss, engine, false); }
    if (isIntroCutscene) { this.cutsceneOrbFired = true; }
  }

  /**
   * Gently draws nearby corpses killed by Boss orbs toward the Boss mouth for reliable devouring.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  guideOrbCorpsesToJaw(boss, engine, dtSec) {
    if (!boss || !boss.active || !engine || !engine.combatManager) { return; }
    const m = boss.getMouthPosition(); const list = engine.combatManager.corpses;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (!c || c.collected || !c.killedByBossOrb) { continue; }
      const cc = c.getCenter();
      if (!BossSonarHunt.isInFrontOfMouth(boss, cc.cx, cc.cy, -20, 380, 165)) { continue; }
      const d = Math.hypot(m.x - cc.cx, m.y - cc.cy);
      if (d > 1 && d <= 420) {
        c.x += ((m.x - cc.cx) / d) * 360 * dtSec; c.y += ((m.y - cc.cy) / d) * 360 * dtSec;
      }
    }
  }

  /**
   * Checks whether an active Boss projectile struck a live enemy and converts it into a dead corpse.
   * @param {BossProjectile} proj - Active BossProjectile instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {boolean} True when an enemy was killed into an EdibleCorpse.
   */
  static resolveOrbHitOnEnemy(proj, engine) {
    if (!proj || !proj.active || !engine || !engine.world || !engine.world.spawner) { return false; }
    const enemy = BossSonarHunt.findOrbHitEnemy(proj, engine.world.spawner.getAllEnemies());
    if (!enemy) { return false; }
    BossSonarHunt.killEnemyIntoCorpse(proj, enemy, engine);
    return true;
  }

  /**
   * Finds the first living non-boss enemy overlapping a Boss projectile circle hitbox.
   * @param {BossProjectile} proj - Active BossProjectile instance.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @returns {Enemy|null} Hit enemy instance or null.
   */
  static findOrbHitEnemy(proj, enemies) {
    const px = proj.x + proj.width * 0.5;
    const py = proj.y + proj.height * 0.5;
    let pr = proj.width * 0.48;
    if (proj.stage === "lingering") { pr = proj.zoneRadiusPx; }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e || e.isBoss || e.isDead) { continue; }
      const ec = e.getCollisionCenter();
      if (Math.hypot(ec.cx - px, ec.cy - py) <= pr + (e.collisionRadius || 48)) { return e; }
    }
    return null;
  }

  /**
   * Removes an orb-struck enemy, spawns its dead EdibleCorpse immediately, and plays hit VFX/SFX.
   * @param {BossProjectile} proj - Impacting BossProjectile instance.
   * @param {Enemy} enemy - Defeated regular enemy instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  static killEnemyIntoCorpse(proj, enemy, engine) {
    engine.world.spawner.removeEnemy(enemy);
    let dirX = 1;
    if (proj.vx < 0) { dirX = -1; }
    const corpse = new EdibleCorpse(engine.designCanvas, enemy, dirX);
    corpse.eatDelaySec = 0; corpse.vx *= 0.25; corpse.vy *= 0.25; corpse.killedByBossOrb = true;
    if (engine.combatManager && engine.combatManager.corpses) { engine.combatManager.corpses.push(corpse); }
    const ec = enemy.getCollisionCenter();
    let vfx = "ELECTRO_SHOCK"; if (proj.affinity === "POISON") { vfx = "POISON_CLOUD"; }
    if (engine.creatureStatus) { engine.creatureStatus.spawnVfx(vfx, ec.cx, ec.cy); }
    if (engine.audioManager) { engine.audioManager.playSynthTone("enemyDeath"); }
  }

  /**
   * Tests whether a living regular enemy touches the elliptical Boss Bubble Armor rim.
   * @param {FinalBoss} boss - Active armored FinalBoss instance.
   * @param {{cx: number, cy: number}} b - Bubble Armor center coordinates.
   * @param {Enemy} enemy - Candidate living regular enemy.
   * @returns {boolean} True when the enemy circle intersects the Boss Bubble Armor ellipse.
   */
  static isTouchingBossBubble(boss, b, enemy) {
    const ec = enemy.getCollisionCenter();
    const er = enemy.collisionRadius || 48;
    const rx = boss.bubbleDrawW * boss.bubbleScale * 0.44 + er;
    const ry = boss.bubbleDrawH * boss.bubbleScale * 0.43 + er;
    const dx = (ec.cx - b.cx) / Math.max(1, rx);
    const dy = (ec.cy - b.cy) / Math.max(1, ry);
    return dx * dx + dy * dy <= 1.0;
  }

  /**
   * Kills any living regular enemy touching active Boss Bubble Armor with Sharky-style bounce VFX/SFX.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {number} Count of enemies bounced and killed on this tick.
   */
  stepBubbleArmorVsEnemies(boss, engine) {
    if (!boss || !boss.active || boss.hp <= 0 || boss.armor <= 0 || !boss.bubbleVisible || !engine) { return 0; }
    const b = boss.getBubbleArmorBounds();
    const enemies = engine.world.spawner.getAllEnemies();
    let kills = 0;
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (!e || e.isBoss || e.isDead || !BossSonarHunt.isTouchingBossBubble(boss, b, e)) { continue; }
      this.applyDeadlyBubbleBounce(boss, b, e, engine);
      kills += 1;
    }
    return kills;
  }

  /**
   * Applies Sharky-style Bubble Armor bounce pulse, burst, SFX, and spawns a knocked-back dead corpse.
   * @param {FinalBoss} boss - Active armored FinalBoss instance.
   * @param {{cx: number, cy: number}} b - Bubble Armor center coordinates.
   * @param {Enemy} enemy - Impacting living enemy to eliminate immediately.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  applyDeadlyBubbleBounce(boss, b, enemy, engine) {
    const ec = enemy.getCollisionCenter();
    const dx = ec.cx - b.cx; const dy = ec.cy - b.cy; const d = Math.hypot(dx, dy);
    let nx = -1; let ny = 0; if (d >= 1) { nx = dx / d; ny = dy / d; }
    boss.triggerBubbleImpactPulse();
    if (engine.world.particleSystem) { engine.world.particleSystem.spawnBarrierBurst(ec.cx, ec.cy, nx); }
    if (engine.audioManager) { engine.audioManager.playSynthTone("armorHit"); engine.audioManager.playSynthTone("enemyDeath"); }
    engine.world.spawner.removeEnemy(enemy);
    let dirX = 1; if (nx < 0) { dirX = -1; }
    const corpse = new EdibleCorpse(engine.designCanvas, enemy, dirX);
    corpse.eatDelaySec = 0; corpse.vx = nx * 620; corpse.vy = ny * 420 - 60; corpse.killedByBossArmor = true;
    if (engine.combatManager && engine.combatManager.corpses) { engine.combatManager.corpses.push(corpse); }
  }

  /**
   * Draws all expanding underwater sonar wave rings and sweeping target-lock highlights on prey.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Array<Enemy>|null} [enemies=null] - Active world enemy list for target-lock pings.
   * @returns {void}
   */
  drawSonarWaves(ctx, enemies = null) {
    if (this.sonarWaves.length === 0) { return; }
    ctx.save();
    for (let i = 0; i < this.sonarWaves.length; i++) {
      this.drawSingleSonarWave(ctx, this.sonarWaves[i]);
      if (enemies) { this.drawSonarLockRings(ctx, this.sonarWaves[i], enemies); }
    }
    ctx.restore();
  }

  /**
   * Renders one concentric translucent cyan-teal underwater sonar ring with an inner harmonic rim.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, radius: number, lifeSec: number, maxLife: number}} w - Wave state.
   * @returns {void}
   */
  drawSingleSonarWave(ctx, w) {
    const fade = Math.max(0, Math.min(1, w.lifeSec / w.maxLife));
    ctx.globalAlpha = fade * 0.72;
    ctx.strokeStyle = "#48f5ff";
    ctx.lineWidth = 4.2 * fade + 1.2;
    ctx.beginPath(); ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = fade * 0.34;
    ctx.strokeStyle = "#c8ffff";
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(12, w.radius * 0.84), 0, Math.PI * 2); ctx.stroke();
  }

  /**
   * Draws pulsing lock rings around living enemies currently swept by a sonar wavefront.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, radius: number, lifeSec: number, maxLife: number}} w - Wave state.
   * @param {Array<Enemy>} enemies - Active world enemy list.
   * @returns {void}
   */
  drawSonarLockRings(ctx, w, enemies) {
    const fade = Math.max(0, Math.min(1, w.lifeSec / w.maxLife));
    for (let j = 0; j < enemies.length; j++) {
      const e = enemies[j];
      if (!e || e.isBoss || e.isDead) { continue; }
      const ec = e.getCollisionCenter();
      if (Math.abs(Math.hypot(ec.cx - w.x, ec.cy - w.y) - w.radius) <= 95) {
        this.drawSingleLockRing(ctx, ec.cx, ec.cy, (e.collisionRadius || 48) + 18, fade);
      }
    }
  }

  /**
   * Paints one sonar echo highlight circle around a detected living prey creature.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cx - Target center world X coordinate.
   * @param {number} cy - Target center world Y coordinate.
   * @param {number} r - Echo lock ring radius in pixels.
   * @param {number} fade - Remaining sonar opacity factor in [0, 1].
   * @returns {void}
   */
  drawSingleLockRing(ctx, cx, cy, r, fade) {
    ctx.globalAlpha = fade * 0.82;
    ctx.strokeStyle = "#88ffea";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
}
