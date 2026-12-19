/**
 * Orchestriert Fin-Slap, Range-Projektile (STUN/POISON/DEATHLY), Dash-Rammen und Kadaver-Leveling.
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
   * Initialisiert den CombatManager mit Welt-, HUD-, Audio-, Haptik- und Kadaver-Komposition.
   * @param {World} world - Aktive Spielwelt mit Spawner und Barrieren.
   * @param {PlayerHud|null} [hud=null] - Komponierte PlayerHud-Instanz.
   * @param {AudioManager|null} [audioManager=null] - Komponierter AudioManager.
   * @param {HapticManager|null} [hapticManager=null] - Komponierter HapticManager.
   */
  constructor(world, hud = null, audioManager = null, hapticManager = null) {
    this.world = world;
    this.hud = hud;
    this.audioManager = audioManager;
    this.hapticManager = hapticManager;
    this.corpseSystem = new CorpseLevelingSystem(world, audioManager, hapticManager);
    this.corpses = this.corpseSystem.corpses;
    this.shockwaves = this.corpseSystem.shockwaves;
  }

  /**
   * Führt einen deterministischen Kampf-Tick für Eingaben, Projektile, Kadaver und HUD aus.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Controller} controller - Aktiver Eingabe-Controller.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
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
   * Verarbeitet flankengesteuerte Projektil-Wechsel über Shift sowie Direktwahl 1/2/3.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Controller} controller - Aktiver Eingabe-Controller.
   * @returns {void}
   */
  stepModeSwitch(char, controller) {
    const freshShift = Boolean(controller.cycleMode) && !this.cycleModeWasHeld;
    this.cycleModeWasHeld = Boolean(controller.cycleMode);
    if (freshShift) { this.cycleUnlockedRangeMode(char); }
    const key = controller.modeKey || 0;
    if (key > 0 && key !== this.lastModeKey) {
      if (key === 1) { char.setRangeMode("STUN"); }
      else if (key === 2) { char.setRangeMode("POISON"); }
      else if (key === 3) { char.setRangeMode("DEATHLY"); }
    }
    this.lastModeKey = key;
  }

  /**
   * Schaltet zyklisch durch alle freigeschalteten Projektil-Arten (STUN -> POISON -> DEATHLY).
   * @param {Character} char - Spielbarer Sharky.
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
   * Prüft flankengesteuerte Auslöser für FIN SLAP (Space) und RANGE (E).
   * @param {Character} char - Spielbarer Sharky.
   * @param {Controller} controller - Aktiver Eingabe-Controller.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
   * @returns {void}
   */
  stepSkillInputs(char, controller, nowMs) {
    const freshSlap = Boolean(controller.finSlap) && !this.finSlapWasHeld;
    const freshRange = Boolean(controller.range) && !this.rangeWasHeld;
    this.finSlapWasHeld = Boolean(controller.finSlap);
    this.rangeWasHeld = Boolean(controller.range);
    if (char.isDead || char.isStunned()) { return; }
    if (freshSlap) { this.executeFinSlap(char, nowMs); }
    if (freshRange) { this.executeRangeShot(char); }
  }

  /**
   * Führt FIN SLAP (2 % Stamina) aus: 0 % gegen Ungestunnte, Sofort-Tod gegen gestunnte Normale.
   * @param {Character} char - Spielbarer Sharky.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
   * @returns {boolean} True wenn der Schlag ausgelöst wurde.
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
   * Berechnet die gespiegelte Fin-Slap-Hitbox direkt vor Sharkys Maul (0.8 SL bis 1.2 SL).
   * @param {Character} char - Spielbarer Sharky.
   * @returns {{left: number, right: number, top: number, bottom: number}} Fin-Slap-AABB.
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
   * Prüft alle Gegner gegen die Fin-Slap-Hitbox und bestraft nur gestunnte Ziele.
   * @param {Character} char - Spielbarer Sharky.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Fin-Slap-AABB.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
   * @returns {number} Anzahl wirksamer Treffer.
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
   * Wendet Sofort-Tod auf gestunnte Normalgegner oder skalierten 150-Basis-Schaden auf Bosse an.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Enemy} enemy - Getroffener gestunnter Gegner.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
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
   * Erzeugt den gerichteten Meshy Fin-Slap-Wasserschlag-VFX am Mittelpunkt des Gegners.
   * @param {Enemy} enemy - Getroffener Gegner.
   * @param {number} dirX - Horizontale Schlagrichtung (+1 oder -1).
   * @returns {void}
   */
  spawnFinSlapVfx(enemy, dirX) {
    if (!this.creatureStatus) { return; }
    const c = enemy.getCollisionCenter();
    this.creatureStatus.spawnVfx("FIN_SLAP_HIT", c.cx, c.cy, dirX);
  }

  /**
   * Feuert ein Range-Projektil im aktiven Modus (STUN, POISON mit Ammo-Check oder DEATHLY) ab.
   * @param {Character} char - Spielbarer Sharky.
   * @returns {boolean} True wenn ein Projektil erzeugt wurde.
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
   * Startet die passende Blasen-Animation, spielt Schuss-SFX und legt das Projektil an.
   * @param {Character} char - Spielbarer Sharky.
   * @param {string} mode - Aktiver Projektil-Modus ("STUN", "POISON" oder "DEATHLY").
   * @returns {void}
   */
  spawnRangeProjectile(char, mode) {
    const mouth = char.getMouthPosition();
    const reach = CombatConfig.getRangeReachPx(char.level);
    let anim = "bubbleNormalWith";
    if (mode === "POISON") { anim = "bubblePoisonedWith"; }
    char.triggerAttackState(anim);
    this.playTone("shoot");
    this.projectiles.push(new Projectile(this.world.canvas, mouth.x, mouth.y, mouth.dirX, mode, reach));
  }

  /**
   * Bewegt aktive Projektile, prüft Barrieren sowie Gegner-Treffer und räumt inaktive ab.
   * @param {Character} char - Spielbarer Sharky.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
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
   * Prüft ein Projektil gegen alle aktiven Gegner und wendet STUN, POISON oder DEATHLY an.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Projectile} proj - Aktives Spieler-Projektil.
   * @param {Array<Enemy>} enemies - Aktive Gegnerliste.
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
   * Wendet die exakte Modus-Wirkung eines Projektil-Treffers auf den getroffenen Gegner an.
   * @param {Character} char - Spielbarer Sharky.
   * @param {string} mode - Projektil-Modus ("STUN", "POISON" oder "DEATHLY").
   * @param {Enemy} enemy - Getroffener Gegner.
   * @returns {void}
   */
  applyProjectileImpact(char, mode, enemy) {
    if (mode === "STUN") {
      const dur = CombatConfig.getStunDurationSec(char.level, enemy.baseStunSec, char.stunDurationTier, enemy.isBoss);
      enemy.applyCombatStun(dur, "BUBBLE");
      return;
    }
    if (mode === "POISON") { this.applyPoisonImpact(char, enemy); return; }
    enemy.hp = Math.max(0, enemy.hp - 150);
    if (enemy.hp <= 0) { this.defeatEnemy(enemy); }
  }

  /**
   * Wendet POISON-Soforttod bei Normalgegnern oder Direkt- + DoT-Schaden bei Bossen an.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Enemy} enemy - Getroffener Gegner.
   * @returns {void}
   */
  applyPoisonImpact(char, enemy) {
    if (!enemy.isBoss) { this.defeatEnemy(enemy); return; }
    const s = CombatConfig.getBossPoisonStats(char.level, char.marketPoisonUpgradeTier);
    enemy.applyBossPoison(s.direct, s.dps, s.duration);
    if (enemy.hp <= 0) { this.defeatEnemy(enemy); }
  }

  /**
   * Verarbeitet Sharky-Gegner-Kontakt: Dash-Rammen, Bubble-Armor-Kollision (Armor weniger + Stun) oder HP-Schaden.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Enemy} enemy - Kollidierender Gegner.
   * @returns {string} Ergebnis-Token ("DASH_RAM", "ARMOR_BLOCK", "ARMOR_POP", "DAMAGED", "DEAD" oder "NONE").
   */
  handleSharkyContact(char, enemy) {
    if (enemy.isStunned()) { return "NONE"; }
    const stunSec = CombatConfig.getStunDurationSec(char.level, enemy.baseStunSec, char.stunDurationTier, false);
    if (char.isDashing() && !enemy.isBoss && !enemy.isSpiked()) { enemy.applyCombatStun(stunSec, "BUBBLE"); return "DASH_RAM"; }
    const hadArmor = char.hasBubbleArmor && char.bubbleArmor > 0;
    if (!char.applyIncomingDamage(enemy.contactDamage)) { return "NONE"; }
    if (hadArmor && !enemy.isBoss) { enemy.applyCombatStun(stunSec, "BUBBLE"); }
    if (hadArmor && !char.hasBubbleArmor) { this.playTone("bubblePop"); }
    if (char.isDead) { this.triggerDeathAnimation(char, enemy); return "DEAD"; }
    if (hadArmor && char.hasBubbleArmor) { return "ARMOR_BLOCK"; }
    if (hadArmor) { return "ARMOR_POP"; }
    return "DAMAGED";
  }

  /**
   * Löst bei 0 HP die passende finale Todesanimation (Elektro oder Gift) auf Sharky aus.
   * @param {Character} char - Spielbarer Sharky.
   * @param {Enemy} enemy - Letzter schädigender Gegner.
   * @returns {void}
   */
  triggerDeathAnimation(char, enemy) {
    if (enemy.affinityType === "ELECTRO") {
      char.triggerDeadState("deadElectricShock");
    } else {
      char.triggerDeadState("deadPoisoned");
    }
  }

  /**
   * Delegiert Kadaver-Erzeugung mit optionalem Rückstoß und Drops an CorpseLevelingSystem.
   * @param {Enemy} enemy - Besiegter Gegner.
   * @param {number} [knockDirX=0] - Horizontale Fin-Slap-Schlagrichtung (+1, -1 oder 0).
   * @returns {void}
   */
  defeatEnemy(enemy, knockDirX = 0) {
    this.corpseSystem.spawnCorpseAndDrop(enemy, knockDirX);
  }

  /**
   * Prüft eine AABB auf Überschneidung mit beliebigen Felsen-Barrieren der Spielwelt.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Zu prüfende AABB.
   * @returns {boolean} True bei Kollision mit einer Barriere.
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
   * Führt einen allokationsfreien 2D-AABB-Überschneidungstest zweier Rechtecke aus.
   * @param {{left: number, right: number, top: number, bottom: number}} a - Erstes Rechteck.
   * @param {{left: number, right: number, top: number, bottom: number}} b - Zweites Rechteck.
   * @returns {boolean} True bei Überlappung.
   */
  isBoxOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  /**
   * Synchronisiert HP, Stamina, EXP, Bubble Armor und Kampf-HUD-Daten mit PlayerHud.
   * @param {Character} char - Spielbarer Sharky.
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
   * Spielt einen deterministischen Kampf-Ton über den komponierten AudioManager.
   * @param {string} kind - Klangschlüssel ("finSlap" oder "shoot").
   * @returns {void}
   */
  playTone(kind) {
    if (this.audioManager && typeof this.audioManager.playSynthTone === "function") {
      this.audioManager.playSynthTone(kind);
    }
  }

  /**
   * Zeichnet alle aktiven Kadaver, Projektile und Level-Up-Schockwellen im Canvas-Vordergrund.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @param {number} camX - Aktiver Kamera-X-Versatz.
   * @param {number} alpha - Sub-Frame-Interpolationsfaktor.
   * @returns {void}
   */
  drawCombatLayer(ctx, camX, alpha) {
    this.corpseSystem.drawAll(ctx);
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].drawInterpolated(ctx, alpha);
    }
    const _ = camX;
  }
}
