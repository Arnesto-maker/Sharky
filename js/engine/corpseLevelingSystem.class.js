/**
 * Verwaltet 3.5s fressbare Gegner-Kadaver, Ernte-Drops und Level-Up-Schockwellen inkl. Canvas-Rendering.
 */
class CorpseLevelingSystem {
  world = null;
  audioManager = null;
  hapticManager = null;
  corpses = [];
  shockwaves = [];
  defeatSequence = 0;

  /**
   * Initialisiert das Kadaver- und Level-Up-System mit Welt-, Audio- und Haptik-Referenzen.
   * @param {World} world - Aktive Spielwelt mit Spawner.
   * @param {AudioManager|null} [audioManager=null] - Komponierter AudioManager.
   * @param {HapticManager|null} [hapticManager=null] - Komponierter HapticManager.
   */
  constructor(world, audioManager = null, hapticManager = null) {
    this.world = world;
    this.audioManager = audioManager;
    this.hapticManager = hapticManager;
  }

  /**
   * Wandelt einen besiegten Gegner in einen Kadaver mit Todesanimation, Knockback und Drop um.
   * @param {Enemy} enemy - Besiegter Gegner.
   * @param {number} [knockDirX=0] - Horizontale Fin-Slap-Schlagrichtung (+1, -1 oder 0).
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
   * Aktualisiert Kadaver, prüft den Fress-Radius um Sharkys Maul und bewegt aktive Schockwellen.
   * @param {Character} char - Spielbarer Sharky.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
   * @returns {void}
   */
  stepAll(char, dtSec, nowMs) {
    this.stepCorpses(char, dtSec, nowMs);
    this.stepShockwaves(dtSec);
  }

  /**
   * Lässt Kadaver absinken, löst Fressen innerhalb von EAT_RADIUS_PX aus und räumt abgelaufene ab.
   * @param {Character} char - Spielbarer Sharky.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
   * @returns {void}
   */
  stepCorpses(char, dtSec, nowMs) {
    const mouth = char.getMouthPosition();
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.updateCorpse(dtSec);
      if (!char.isDead && c.isEdibleReady() && c.isWithinEatRadius(mouth.x, mouth.y, CombatConfig.EAT_RADIUS_PX)) {
        this.consumeCorpse(char, c, nowMs);
      }
      if (c.isExpired()) { this.corpses.splice(i, 1); }
    }
  }

  /**
   * Frisst einen Kadaver: Eat-Animation, +HP, +EXP, +20 % Stamina und ggf. Level-Up-Schockwelle.
   * @param {Character} char - Spielbarer Sharky.
   * @param {EdibleCorpse} corpse - Gefressener Kadaver.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
   * @returns {void}
   */
  consumeCorpse(char, corpse, nowMs) {
    corpse.collected = true;
    char.triggerAttackState("eat");
    this.playTone("eat");
    const gained = char.applyCorpseMeal(corpse.eatHealHp, corpse.eatExp, corpse.eatStamina);
    if (gained > 0) {
      this.triggerLevelUpWave(char, nowMs);
    }
  }

  /**
   * Zündet beim Level-Up die skalierte 150px-Schockwelle, stößt Gegner weg und spielt SFX.
   * @param {Character} char - Spielbarer Sharky.
   * @param {number} nowMs - Aktuelle Simulationszeit in Millisekunden.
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
   * Stößt alle Gegner innerhalb des Schockwellen-Radius deterministisch von Sharky fort.
   * @param {number} cx - Wellen-Zentrum X.
   * @param {number} cy - Wellen-Zentrum Y.
   * @param {number} radius - Wirkungsradius in Design-Pixeln.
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
   * Lässt aktive Level-Up-Schockwellen altern und entfernt abgelaufene Effekte rückwärts.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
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
   * Spielt einen deterministischen Klang über den komponierten AudioManager.
   * @param {string} kind - Klangschlüssel ("eat" oder "levelUp").
   * @returns {void}
   */
  playTone(kind) {
    if (this.audioManager && typeof this.audioManager.playSynthTone === "function") {
      this.audioManager.playSynthTone(kind);
    }
  }

  /**
   * Zeichnet alle aktiven Kadaver und Level-Up-Schockwellen im Canvas-Vordergrund.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @returns {void}
   */
  drawAll(ctx) {
    for (let i = 0; i < this.corpses.length; i++) { this.corpses[i].draw(ctx); }
    for (let i = 0; i < this.shockwaves.length; i++) { this.drawShockwave(ctx, this.shockwaves[i]); }
  }

  /**
   * Zeichnet eine expandierende goldene Level-Up-Schockwelle samt "LEVEL UP!"-Text.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @param {{x: number, y: number, ageSec: number, maxAgeSec: number, maxRadius: number}} wave - Welle.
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
   * Zeichnet den englischen Canvas-Schriftzug "LEVEL UP!" über der Schockwelle.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @param {number} x - Text-Zentrum X.
   * @param {number} y - Text-Basislinie Y.
   * @returns {void}
   */
  drawLevelUpLabel(ctx, x, y) {
    ctx.fillStyle = "#FFE36E";
    ctx.font = "bold 46px LuckiestGuy, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LEVEL UP!", x, y);
  }
}
