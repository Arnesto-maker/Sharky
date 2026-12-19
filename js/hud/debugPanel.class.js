/**
 * Einklappbares Top-Debug-UI (F9) zur Live-Telemetrie, Parametersteuerung und Hitbox-Inspektion.
 */
class DebugPanel {
  engine = null;
  isOpen = false;
  showHitboxes = false;

  /**
   * Bindet das DebugPanel an die aktive GameEngine-Instanz.
   * @param {GameEngine} engine - Aktive GameEngine-Instanz.
   */
  constructor(engine) {
    this.engine = engine;
  }

  /**
   * Klappt die Top-Debug-Leiste ein oder aus und aktualisiert ARIA-Status sowie Live-Werte.
   * @returns {void}
   */
  togglePanel() {
    this.isOpen = !this.isOpen;
    if (typeof setElementVisibilityDom === "function") {
      setElementVisibilityDom("debug-drawer", this.isOpen);
    }
    if (typeof renderAttrById === "function") {
      renderAttrById("debug-toggle-btn", "aria-expanded", String(this.isOpen));
    }
    if (this.isOpen) { this.syncTelemetry(); }
  }

  /**
   * Aktualisiert alle Live-Instrumente der Debug-Leiste (nur aktiv bei ausgeklapptem Panel).
   * @returns {void}
   */
  syncTelemetry() {
    if (!this.isOpen || !this.engine || !this.engine.world) { return; }
    const ch = this.engine.world.character;
    this.syncVitalsTelemetry(ch);
    this.syncWorldTelemetry(ch);
    this.syncToggleButtons(ch);
  }

  /**
   * Schreibt Animation, Position, HP, Armor, Stamina, Level und Modus in die Debug-Anzeigen.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  syncVitalsTelemetry(ch) {
    if (typeof renderTextById !== "function") { return; }
    renderTextById("dbg-anim", "ANIM: " + ch.getActiveAnimationState());
    renderTextById("dbg-pos", "POS: " + Math.round(ch.x) + "," + Math.round(ch.y));
    renderTextById("dbg-hp", "HP: " + Math.round(ch.health) + "/" + ch.maxHealth);
    renderTextById("dbg-armor", "ARMOR: " + Math.round(ch.bubbleArmor) + "/" + ch.maxBubbleArmor);
    renderTextById("dbg-stamina", "STAM: " + Math.round(ch.stamina) + "%");
    let form = "REEF";
    if (ch.evolution) { form = ch.evolution.getStageLabel(); }
    renderTextById("dbg-level", "LVL " + ch.level + " " + form + " | EXP " + ch.exp + " | SP " + ch.skillPoints);
    renderTextById("dbg-mode", "MODE: " + ch.activeRangeMode + " (AMMO " + ch.poisonAmmo + ")");
  }

  /**
   * Schreibt Wallet-, Gegner-, Stun-, Kadaver- und Cooldown-Telemetrie in die Debug-Anzeigen.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  syncWorldTelemetry(ch) {
    if (typeof renderTextById !== "function") { return; }
    const enemies = this.engine.world.spawner.getAllEnemies();
    const stunned = this.countStunnedEnemies(enemies);
    const corpses = this.engine.combatManager.corpses.length;
    const proj = this.engine.combatManager.projectiles.length;
    renderTextById("dbg-wallet", "C:" + ch.coins + " B:" + ch.poisonBottles);
    renderTextById("dbg-entities", "EN:" + enemies.length + " STUN:" + stunned + " DEAD:" + corpses + " PRJ:" + proj);
    renderTextById("dbg-cds", "CD Q:" + ch.dashCooldownSec.toFixed(1) + " E:" + ch.rangeCooldownSec.toFixed(1) + " SPC:" + ch.finSlapCooldownSec.toFixed(1));
  }

  /**
   * Synchronisiert Beschriftung und Aktiv-Status der Toggle-Buttons (God Mode & Hitboxes).
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  syncToggleButtons(ch) {
    let godTxt = "GOD: OFF";
    if (ch.godMode) { godTxt = "GOD: ON"; }
    let boxTxt = "HITBOX: OFF";
    if (this.showHitboxes) { boxTxt = "HITBOX: ON"; }
    if (typeof renderTextById === "function") {
      renderTextById("dbg-btn-god", godTxt);
      renderTextById("dbg-btn-hitbox", boxTxt);
    }
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("dbg-btn-god", "debug-btn--active", Boolean(ch.godMode));
      setElementClassStateDom("dbg-btn-hitbox", "debug-btn--active", this.showHitboxes);
    }
  }

  /**
   * Zählt alle aktuell betäubten Gegner in der Spielwelt ohne Array-Hilfsmethoden.
   * @param {Array<Enemy>} enemies - Aktive Gegnerliste.
   * @returns {number} Anzahl gestunnter Gegner.
   */
  countStunnedEnemies(enemies) {
    let count = 0;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].isStunned()) { count += 1; }
    }
    return count;
  }

  /**
   * Führt eine Debug-Instrument-Aktion aus und synchronisiert HUD sowie Telemetrie sofort.
   * @param {string} action - Aktionsschlüssel aus den Debug-Buttons.
   * @returns {void}
   */
  executeAction(action) {
    if (!this.engine || !this.engine.world) { return; }
    const ch = this.engine.world.character;
    if (!this.applyVitalAction(ch, action)) {
      if (!this.applyEconomyAction(ch, action)) {
        this.applyCombatAndSystemAction(ch, action);
      }
    }
    this.engine.combatManager.syncHudVitals(ch);
    this.syncHudCounters(ch);
    this.syncTelemetry();
  }

  /**
   * Behandelt Vitals-, Armor-, Schadens- und God-Mode-Debug-Aktionen.
   * @param {Character} ch - Spielbarer Sharky.
   * @param {string} action - Aktionsschlüssel.
   * @returns {boolean} True wenn die Aktion verarbeitet wurde.
   */
  applyVitalAction(ch, action) {
    if (action === "armorFull") { ch.addBubbleArmor(ch.maxBubbleArmor); return true; }
    if (action === "armorZero") { ch.bubbleArmor = 0; ch.hasBubbleArmor = false; ch.onBubbleArmorPop(); return true; }
    if (action === "hit20") { ch.hurtInvulnerableTimer = 0; ch.applyIncomingDamage(20); return true; }
    if (action === "healFull") { this.restoreSharkyVitals(ch); return true; }
    if (action === "toggleGod") { ch.godMode = !ch.godMode; return true; }
    return false;
  }

  /**
   * Stellt HP, Stamina, Tod-Status und Animation von Sharky vollständig wieder her.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  restoreSharkyVitals(ch) {
    ch.isDead = false;
    ch.health = ch.maxHealth;
    ch.stamina = ch.maxStamina;
    ch.stunTimerSec = 0;
    ch.poisonTimerSec = 0;
    ch.resetActionStates();
  }

  /**
   * Behandelt EXP-, Level-, Coins-, Bottles-, Ammo- und Modus-Freischaltungs-Aktionen.
   * @param {Character} ch - Spielbarer Sharky.
   * @param {string} action - Aktionsschlüssel.
   * @returns {boolean} True wenn die Aktion verarbeitet wurde.
   */
  applyEconomyAction(ch, action) {
    if (action === "addExp") { this.grantDebugExp(ch, 100); return true; }
    if (action === "addLevel") { this.grantNextLevel(ch); return true; }
    if (action === "nextForm") { this.cycleSharkyForm(ch); return true; }
    if (action === "addCoins") { ch.coins += 10; return true; }
    if (action === "addBottles") { ch.poisonBottles += 5; return true; }
    if (action === "addAmmo") { ch.poisonAmmo += 3; return true; }
    if (action === "unlockModes") { this.unlockAllModes(ch); return true; }
    return false;
  }

  /**
   * Gewährt Debug-EXP und zündet bei Level-Aufstieg die zugehörige Level-Up-Schockwelle.
   * @param {Character} ch - Spielbarer Sharky.
   * @param {number} amount - EXP-Betrag.
   * @returns {void}
   */
  grantDebugExp(ch, amount) {
    const gained = ch.gainExp(amount);
    if (gained > 0) {
      this.engine.combatManager.corpseSystem.triggerLevelUpWave(ch, this.engine.simTimeMs);
    }
  }

  /**
   * Hebt Sharky direkt auf das nächste Level (bis Level 10) inkl. Schockwelle.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  grantNextLevel(ch) {
    if (ch.level >= CombatConfig.MAX_LEVEL) { return; }
    const need = Math.max(1, CombatConfig.EXP_THRESHOLDS[ch.level] - ch.exp);
    this.grantDebugExp(ch, need);
  }

  /**
   * Schaltet Sharky direkt zur nächsten Evolutionsform (Reef -> Mako -> Otodus -> Angustidens -> Megalodon).
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  cycleSharkyForm(ch) {
    if (!ch.evolution) { return; }
    ch.evolution.cycleToNextForm();
    if (this.engine.creatureStatus) { this.engine.creatureStatus.checkEvolutionMorphVfx(ch); }
  }

  /**
   * Hebt Sharky mindestens auf Level 9 und vergibt Gift-Munition zum Test aller 3 Range-Modi.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  unlockAllModes(ch) {
    if (ch.level < 9) {
      const need = Math.max(0, CombatConfig.EXP_THRESHOLDS[8] - ch.exp);
      this.grantDebugExp(ch, need);
    }
    ch.poisonAmmo = Math.max(ch.poisonAmmo, 6);
  }

  /**
   * Behandelt Kampfketten-Tester (Stun Near, Spawn Corpse, Reset CD), Hitboxes und Position-Reset.
   * @param {Character} ch - Spielbarer Sharky.
   * @param {string} action - Aktionsschlüssel.
   * @returns {void}
   */
  applyCombatAndSystemAction(ch, action) {
    if (this.engine.bossHud && this.engine.bossHud.runDebugAction(action)) { return; }
    if (action === "stunNear") { this.stunNearestEnemy(ch); return; }
    if (action === "spawnCorpse") { this.defeatNearestEnemy(ch); return; }
    if (action === "resetCd") { ch.dashCooldownSec = 0; ch.rangeCooldownSec = 0; ch.finSlapCooldownSec = 0; return; }
    if (action === "toggleHitbox") { this.showHitboxes = !this.showHitboxes; return; }
    if (action === "resetPos") { this.resetSharkyPosition(ch); }
  }

  /**
   * Sucht den nächstgelegenen aktiven Gegner zu Sharky für gezielte Kampfketten-Tests.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {Enemy|null} Nächstgelegener Gegner oder null.
   */
  findNearestEnemy(ch) {
    const enemies = this.engine.world.spawner.getAllEnemies();
    const sc = ch.getCollisionCenter();
    let best = null;
    let bestD2 = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const ec = enemies[i].getCollisionCenter();
      const d2 = (ec.cx - sc.cx) * (ec.cx - sc.cx) + (ec.cy - sc.cy) * (ec.cy - sc.cy);
      if (d2 < bestD2) { bestD2 = d2; best = enemies[i]; }
    }
    return best;
  }

  /**
   * Betäubt den nächsten Gegner per Bubble-Stun für 4 Sekunden zum direkten Testen von Fin-Slap.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  stunNearestEnemy(ch) {
    const target = this.findNearestEnemy(ch);
    if (target) { target.applyCombatStun(4.0, "BUBBLE"); }
  }

  /**
   * Besiegt den nächsten Gegner sofort mit Fin-Slap-Knockback zum Testen von Enemy Tod und Fressen.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  defeatNearestEnemy(ch) {
    const target = this.findNearestEnemy(ch);
    if (target) {
      const dirX = ch.getMouthPosition().dirX;
      this.engine.combatManager.spawnFinSlapVfx(target, dirX);
      this.engine.combatManager.defeatEnemy(target, dirX);
    }
  }

  /**
   * Setzt Sharky samt Lebensenergie sicher auf die Startposition zurück.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  resetSharkyPosition(ch) {
    ch.x = 240;
    ch.y = 430;
    ch.vx = 0;
    ch.vy = 0;
    this.restoreSharkyVitals(ch);
  }

  /**
   * Synchronisiert Coin-, Poison- und Buy-Hint-Anzeigen im oberen HUD nach Debug-Änderungen.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  syncHudCounters(ch) {
    if (!this.engine.hud) { return; }
    this.engine.hud.setCoins(ch.coins);
    this.engine.hud.setPoison(ch.poisonBottles);
    this.engine.hud.setBuyHintState(ch.coins >= 2, ch.coins >= 2);
  }

  /**
   * Zeichnet optionale Live-Hitboxen für Sharky, Fin-Slap-Zone, Fress-Radius, Gegner und Kadaver.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext im Vordergrund-Weltkoordinatensystem.
   * @returns {void}
   */
  drawHitboxOverlay(ctx) {
    if (!this.showHitboxes || !this.engine || !this.engine.world) { return; }
    const ch = this.engine.world.character;
    ctx.save();
    this.drawSharkyDebugBoxes(ctx, ch);
    this.drawEnemyDebugBoxes(ctx);
    this.drawCorpseDebugBoxes(ctx);
    ctx.restore();
  }

  /**
   * Zeichnet Sharkys Körper-Hitbox, Fin-Slap-Box, Fress-Radius und aktive Bubble-Armor-Hülle.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @param {Character} ch - Spielbarer Sharky.
   * @returns {void}
   */
  drawSharkyDebugBoxes(ctx, ch) {
    const c = ch.getCollisionCenter();
    const mouth = ch.getMouthPosition();
    this.strokeRectBox(ctx, ch.getHitboxBounds(), "#62B8E8");
    this.strokeRectBox(ctx, this.engine.combatManager.computeFinSlapBox(ch), "#FFE36E");
    this.strokeCircle(ctx, mouth.x, mouth.y, CombatConfig.EAT_RADIUS_PX, "#38C96B");
    if (ch.hasBubbleArmor && ch.bubbleArmor > 0) {
      this.strokeCircle(ctx, c.cx, c.cy, ch.getActiveCollisionRadius(), "#7DF9FF");
    }
  }

  /**
   * Zeichnet einen einzelnen farbigen Debug-Kreis auf dem Canvas.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @param {number} cx - Mittelpunkt X.
   * @param {number} cy - Mittelpunkt Y.
   * @param {number} r - Radius in Design-Pixeln.
   * @param {string} color - Hex-Linienfarbe.
   * @returns {void}
   */
  strokeCircle(ctx, cx, cy, r, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }

  /**
   * Zeichnet Hitboxen aller Gegner (Rot aktiv, Gold gestunnt).
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @returns {void}
   */
  drawEnemyDebugBoxes(ctx) {
    const enemies = this.engine.world.spawner.getAllEnemies();
    for (let i = 0; i < enemies.length; i++) {
      let color = "#FF5A6E";
      if (enemies[i].isStunned()) { color = "#FFE36E"; }
      this.strokeRectBox(ctx, enemies[i].getCollisionBox(), color);
    }
  }

  /**
   * Zeichnet Statuskreise für alle toten Gegner-Kadaver (Orange = Sperrzeit, Grün = passiv fressbar).
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @returns {void}
   */
  drawCorpseDebugBoxes(ctx) {
    const corpses = this.engine.combatManager.corpses;
    for (let i = 0; i < corpses.length; i++) {
      const c = corpses[i].getCenter();
      let color = "#FFA94D";
      if (corpses[i].isEdibleReady()) { color = "#38C96B"; }
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, 44, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /**
   * Zeichnet eine einzelne farbige Rechteck-AABB auf dem Canvas.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @param {{left: number, right: number, top: number, bottom: number}} box - AABB-Grenzen.
   * @param {string} color - Hex-Linienfarbe.
   * @returns {void}
   */
  strokeRectBox(ctx, box, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(box.left, box.top, box.right - box.left, box.bottom - box.top);
  }
}
