/**
 * Orchestrates Fin Slap, ranged projectiles (STUN/POISON/DEATHLY), dash ramming, and corpse leveling.
 */
class CombatManager {
  world = null;
  hud = null;
  audioManager = null;
  hapticManager = null;
  creatureStatus = null;
  corpseSystem = null;
  projectiles = [];
  corpses = [];
  shockwaves = [];
  finSlapWasHeld = false;
  rangeWasHeld = false;
  cycleModeWasHeld = false;
  lastModeKey = 0;

  /**
   * Initializes CombatManager with composed world, HUD, audio, haptic, and corpse systems.
   * @param {World} world - Active game world with spawner and barriers.
   * @param {PlayerHud|null} [hud=null] - Composed PlayerHud instance.
   * @param {AudioManager|null} [audioManager=null] - Composed AudioManager.
   * @param {HapticManager|null} [hapticManager=null] - Composed HapticManager.
   */
  constructor(world, hud = null, audioManager = null, hapticManager = null) {
    this.world = world;
    this.hud = hud;
    this.audioManager = audioManager;
    this.hapticManager = hapticManager;
    this.corpseSystem = new CorpseLevelingSystem(world, audioManager, hapticManager);
    this.corpses = this.corpseSystem.corpses;
    this.shockwaves = this.corpseSystem.shockwaves;
    if (typeof Projectile === "function" && typeof Projectile.preloadSprites === "function") { Projectile.preloadSprites(); }
  }

  /**
   * Executes one deterministic combat tick for inputs, projectiles, corpses, and HUD.
   * @param {Character} char - Playable Sharky.
   * @param {Controller} controller - Active input controller.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  stepCombat(char, controller, dtSec, nowMs) {
    this.stepModeSwitch(char, controller);
    this.stepSkillInputs(char, controller, nowMs);
    this.stepProjectiles(char, dtSec);
    this.corpseSystem.stepAll(char, dtSec, nowMs);
    this.syncHudVitals(char);
  }

  /**
   * Processes edge-triggered projectile mode cycling via Shift and direct selection via 1/2/3.
   * @param {Character} char - Playable Sharky.
   * @param {Controller} controller - Active input controller.
   * @returns {void}
   */
  stepModeSwitch(char, controller) {
    const prev = char.activeRangeMode;
    const pulsed = typeof controller.consumeAction === "function" && controller.consumeAction("cycleMode");
    const freshShift = (Boolean(controller.cycleMode) && !this.cycleModeWasHeld) || pulsed;
    this.cycleModeWasHeld = Boolean(controller.cycleMode);
    if (freshShift) { this.cycleUnlockedRangeMode(char); }
    const key = controller.modeKey || 0;
    if (key > 0 && key !== this.lastModeKey) { char.setRangeMode(["STUN", "POISON", "DEATHLY"][key - 1]); }
    this.lastModeKey = key;
    if (char.activeRangeMode !== prev) { this.playTone("modeSwitch"); }
  }

  /**
   * Cycles through all unlocked projectile modes (STUN -> POISON -> DEATHLY).
   * @param {Character} char - Playable Sharky.
   * @returns {void}
   */
  cycleUnlockedRangeMode(char) {
    const order = ["STUN", "POISON", "DEATHLY"];
    const start = order.indexOf(char.activeRangeMode);
    for (let step = 1; step <= order.length; step++) {
      const next = order[(start + step) % order.length];
      if (char.setRangeMode(next)) { return; }
    }
  }

  /**
   * Checks edge-triggered inputs for FIN SLAP (Space) and RANGE (E).
   * @param {Character} char - Playable Sharky.
   * @param {Controller} controller - Active input controller.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  stepSkillInputs(char, controller, nowMs) {
    const pSlap = typeof controller.consumeAction === "function" && controller.consumeAction("finSlap");
    const pRange = typeof controller.consumeAction === "function" && controller.consumeAction("range");
    const freshSlap = (Boolean(controller.finSlap) && !this.finSlapWasHeld) || pSlap;
    const freshRange = (Boolean(controller.range) && !this.rangeWasHeld) || pRange;
    this.finSlapWasHeld = Boolean(controller.finSlap);
    this.rangeWasHeld = Boolean(controller.range);
    if (char.isDead || char.isStunned()) { return; }
    if (freshSlap) { this.executeFinSlap(char, nowMs); }
    if (freshRange) { this.executeRangeShot(char); }
  }

  /**
   * Executes FIN SLAP (2% stamina): 0% damage vs unstunned, instant kill vs stunned regular enemies.
   * @param {Character} char - Playable Sharky.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {boolean} True when the slap was triggered.
   */
  executeFinSlap(char, nowMs) {
    if (char.finSlapCooldownSec > 0 || !char.consumeStamina(CombatConfig.FIN_SLAP_STAMINA)) {
      return false;
    }
    char.finSlapCooldownSec = CombatConfig.getFinSlapCooldownSec(char.level);
    char.triggerAttackState("finSlap");
    this.playTone("finSlap");
    this.evaluateFinSlapHits(char, this.computeFinSlapBox(char), nowMs);
    return true;
  }

  /**
   * Computes the mirrored Fin Slap hitbox directly in front of Sharky's mouth (0.8 SL to 1.2 SL).
   * @param {Character} char - Playable Sharky.
   * @returns {{left: number, right: number, top: number, bottom: number}} Fin Slap AABB.
   */
  computeFinSlapBox(char) {
    const mouth = char.getMouthPosition();
    const w = CombatConfig.getFinSlapWidthPx(char.level);
    const halfH = 54;
    if (mouth.dirX < 0) {
      return { left: mouth.x - w, right: mouth.x + 16, top: mouth.y - halfH, bottom: mouth.y + halfH };
    }
    return { left: mouth.x - 16, right: mouth.x + w, top: mouth.y - halfH, bottom: mouth.y + halfH };
  }

  /**
   * Tests all enemies against the Fin Slap hitbox and affects only stunned targets.
   * @param {Character} char - Playable Sharky.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Fin Slap AABB.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {number} Count of effective hits.
   */
  evaluateFinSlapHits(char, box, nowMs) {
    const enemies = this.world.spawner.getAllEnemies();
    let hits = 0;
    for (let i = 0; i < enemies.length; i++) {
      if (this.isBoxOverlap(box, enemies[i].getCollisionBox()) && enemies[i].isStunned()) {
        this.applyFinSlapToStunned(char, enemies[i], nowMs);
        hits += 1;
      }
    }
    return hits;
  }

  /**
   * Applies instant defeat to stunned regular enemies or scaled 150-base damage to bosses.
   * @param {Character} char - Playable Sharky.
   * @param {Enemy} enemy - Hit stunned enemy.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  applyFinSlapToStunned(char, enemy, nowMs) {
    const dirX = char.getMouthPosition().dirX;
    this.spawnFinSlapVfx(enemy, dirX);
    if (this.hapticManager) { this.hapticManager.triggerEvent("dash", nowMs, dirX, 0); }
    if (!enemy.isBoss) { this.defeatEnemy(enemy, dirX); return; }
    enemy.hp = Math.max(0, enemy.hp - CombatConfig.getFinSlapBossDamage(char.finSlapBossTier));
    if (enemy.hp <= 0) { this.defeatEnemy(enemy, dirX); }
  }

  /**
   * Spawns the directional Meshy Fin Slap water-strike VFX at the enemy's center.
   * @param {Enemy} enemy - Hit enemy.
   * @param {number} dirX - Horizontal strike direction (+1 or -1).
   * @returns {void}
   */
  spawnFinSlapVfx(enemy, dirX) {
    if (!this.creatureStatus) { return; }
    const c = enemy.getCollisionCenter();
    this.creatureStatus.spawnVfx("FIN_SLAP_HIT", c.cx, c.cy, dirX);
  }

  /**
   * Fires a ranged projectile in the active mode (STUN, POISON with ammo check, or DEATHLY).
   * @param {Character} char - Playable Sharky.
   * @returns {boolean} True when a projectile was spawned.
   */
  executeRangeShot(char) {
    const mode = char.activeRangeMode;
    if (char.rangeCooldownSec > 0 || !char.isRangeModeUnlocked(mode)) { return false; }
    if (mode === "POISON" && char.poisonAmmo <= 0) { return false; }
    if (!char.consumeStamina(CombatConfig.getRangeStaminaCost(mode))) { return false; }
    if (mode === "POISON") { char.poisonAmmo -= 1; }
    char.rangeCooldownSec = CombatConfig.getRangeCooldownSec(char.level, mode);
    this.spawnRangeProjectile(char, mode);
    return true;
  }

  /**
   * Triggers the matching bubble animation, plays shoot SFX, and spawns the projectile.
   * @param {Character} char - Playable Sharky.
   * @param {string} mode - Active projectile mode ("STUN", "POISON", or "DEATHLY").
   * @returns {void}
   */
  spawnRangeProjectile(char, mode) {
    const mouth = char.getMouthPosition();
    const reach = CombatConfig.getRangeReachPx(char.level);
    let anim = "bubbleNormalWith";
    let sfx = "shoot";
    if (mode === "POISON") { anim = "bubblePoisonedWith"; }
    if (mode !== "STUN") { sfx = "poisonShoot"; }
    char.triggerAttackState(anim);
    this.playTone(sfx);
    this.projectiles.push(new Projectile(this.world.canvas, mouth.x, mouth.y, mouth.dirX, mode, reach));
  }

  /**
   * Advances active projectiles, checks barrier and enemy hits, and removes inactive entries.
   * @param {Character} char - Playable Sharky.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepProjectiles(char, dtSec) {
    const enemies = this.world.spawner.getAllEnemies();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.updateProjectile(dtSec, this.world.worldWidth);
      if (p.active && this.hitsAnyBarrier(p.getProjectileHitbox())) { p.active = false; }
      if (p.active) { this.checkProjectileEnemyHit(char, p, enemies); }
      if (!p.active) { this.projectiles.splice(i, 1); }
    }
  }

  /**
   * Tests one projectile against all active enemies and applies STUN, POISON, or DEATHLY.
   * @param {Character} char - Playable Sharky.
   * @param {Projectile} proj - Active player projectile.
   * @param {Array<Enemy>} enemies - Active enemy list.
   * @returns {void}
   */
  checkProjectileEnemyHit(char, proj, enemies) {
    const pBox = proj.getProjectileHitbox();
    for (let i = 0; i < enemies.length; i++) {
      if (this.isBoxOverlap(pBox, enemies[i].getCollisionBox())) {
        proj.active = false;
        this.applyProjectileImpact(char, proj.mode, enemies[i]);
        return;
      }
    }
  }

  /**
   * Applies the exact mode effect of a projectile impact to the hit enemy.
   * @param {Character} char - Playable Sharky.
   * @param {string} mode - Projectile mode ("STUN", "POISON", or "DEATHLY").
   * @param {Enemy} enemy - Hit enemy.
   * @returns {void}
   */
  applyProjectileImpact(char, mode, enemy) {
    if (mode === "STUN") {
      const dur = CombatConfig.getStunDurationSec(char.level, enemy.baseStunSec, char.stunDurationTier, enemy.isBoss);
      enemy.applyCombatStun(dur, "BUBBLE");
      this.playTone("enemyStun");
      return;
    }
    if (mode === "POISON") { this.applyPoisonImpact(char, enemy); return; }
    enemy.hp = Math.max(0, enemy.hp - 150);
    if (enemy.hp <= 0) { this.defeatEnemy(enemy); }
  }

  /**
   * Applies instant POISON defeat to regular enemies or direct + DoT damage to bosses.
   * @param {Character} char - Playable Sharky.
   * @param {Enemy} enemy - Hit enemy.
   * @returns {void}
   */
  applyPoisonImpact(char, enemy) {
    if (!enemy.isBoss) { this.defeatEnemy(enemy); return; }
    const s = CombatConfig.getBossPoisonStats(char.finSlapBossTier || 0, char.marketPoisonUpgradeTier || 0);
    enemy.applyBossPoison(s.direct, s.dps, s.duration);
    if (enemy.hp <= 0) { this.defeatEnemy(enemy); }
  }

  /**
   * Handles Sharky-vs-enemy contact: dash ram, Bubble Armor soak + stun, or HP damage.
   * @param {Character} char - Playable Sharky.
   * @param {Enemy} enemy - Colliding enemy.
   * @returns {string} Outcome token ("DASH_RAM", "ARMOR_BLOCK", "ARMOR_POP", "DAMAGED", "DEAD", or "NONE").
   */
  handleSharkyContact(char, enemy) {
    if (enemy.isStunned()) { return "NONE"; }
    const stunSec = CombatConfig.getStunDurationSec(char.level, enemy.baseStunSec, char.stunDurationTier, false);
    if (char.isDashing() && !enemy.isBoss && !enemy.isSpiked()) { enemy.applyCombatStun(stunSec, "BUBBLE"); this.playTone("enemyStun"); return "DASH_RAM"; }
    const hadArmor = char.hasBubbleArmor && char.bubbleArmor > 0;
    if (!char.applyIncomingDamage(enemy.contactDamage)) { return "NONE"; }
    if (hadArmor && !enemy.isBoss) { enemy.applyCombatStun(stunSec, "BUBBLE"); }
    if (hadArmor && !char.hasBubbleArmor) { this.playTone("bubblePop"); }
    if (char.isDead) { this.triggerDeathAnimation(char, enemy); return "DEAD"; }
    if (hadArmor && char.hasBubbleArmor) { this.playTone("armorHit"); return "ARMOR_BLOCK"; }
    if (hadArmor) { return "ARMOR_POP"; }
    return "DAMAGED";
  }

  /**
   * Triggers the matching final death animation (electric or poison) and game-over SFX at 0 HP.
   * @param {Character} char - Playable Sharky.
   * @param {Enemy} enemy - Last damaging enemy.
   * @returns {void}
   */
  triggerDeathAnimation(char, enemy) {
    this.playTone("sharkyDeath");
    if (enemy.affinityType === "ELECTRO") {
      char.triggerDeadState("deadElectricShock");
    } else {
      char.triggerDeadState("deadPoisoned");
    }
  }

  /**
   * Plays defeat SFX and delegates corpse spawning with optional knockback and drops.
   * @param {Enemy} enemy - Defeated enemy.
   * @param {number} [knockDirX=0] - Horizontal Fin Slap strike direction (+1, -1, or 0).
   * @returns {void}
   */
  defeatEnemy(enemy, knockDirX = 0) {
    this.playTone("enemyDeath");
    this.corpseSystem.spawnCorpseAndDrop(enemy, knockDirX);
  }

  /**
   * Tests whether an AABB overlaps any solid rock barrier in the world.
   * @param {{left: number, right: number, top: number, bottom: number}} box - AABB to test.
   * @returns {boolean} True on barrier collision.
   */
  hitsAnyBarrier(box) {
    const barriers = this.world.barriers;
    for (let i = 0; i < barriers.length; i++) {
      const boxes = barriers[i].getHitboxes();
      for (let j = 0; j < boxes.length; j++) {
        if (this.isBoxOverlap(box, boxes[j])) { return true; }
      }
    }
    return false;
  }

  /**
   * Performs a zero-allocation 2D AABB overlap test between two rectangles.
   * @param {{left: number, right: number, top: number, bottom: number}} a - First rectangle.
   * @param {{left: number, right: number, top: number, bottom: number}} b - Second rectangle.
   * @returns {boolean} True when overlapping.
   */
  isBoxOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  /**
   * Synchronizes HP, stamina, EXP, Bubble Armor, and combat HUD state with PlayerHud.
   * @param {Character} char - Playable Sharky.
   * @returns {void}
   */
  syncHudVitals(char) {
    if (!this.hud) { return; }
    this.hud.setHealth(char.getHealthPercent());
    this.hud.setStamina(char.stamina);
    this.hud.setExp(CombatConfig.getLevelExpPercent(char.level, char.exp));
    this.hud.setArmourVisible(char.hasBubbleArmor);
    if (typeof this.hud.syncCombatState === "function") {
      this.hud.syncCombatState(char);
    }
  }

  /**
   * Plays a registered pooled combat SFX asset or fallback tone through AudioManager.
   * @param {string} kind - Registered AudioCatalog SFX key.
   * @returns {void}
   */
  playTone(kind) {
    if (this.audioManager && typeof this.audioManager.playSynthTone === "function") {
      this.audioManager.playSynthTone(kind);
    }
  }

  /**
   * Draws all active corpses, projectiles, and level-up shockwaves in the canvas foreground.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} camX - Active camera X offset.
   * @param {number} alpha - Sub-frame interpolation factor.
   * @returns {void}
   */
  drawCombatLayer(ctx, camX, alpha) {
    this.corpseSystem.drawAll(ctx, alpha);
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].drawInterpolated(ctx, alpha);
    }
    const _ = camX;
  }
}
