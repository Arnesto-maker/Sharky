/**
 * Fressbarer Gegner-Kadaver (Todesanimation + Knockback + 3.5s passives Fress-Fenster) von DrawableObject.
 */
class EdibleCorpse extends DrawableObject {
  remainingSec = 3.5;
  maxDurationSec = 3.5;
  eatDelaySec = 0.65;
  eatHealHp = 20;
  eatExp = 25;
  eatStamina = 20;
  collected = false;
  floorStopY = 900;
  sinkSpeed = 62;
  bobPhase = 0;
  knockX = 0;
  knockY = 0;
  deathFrames = [];
  deathAnimSec = 0;
  worldWidth = 8192;

  /**
   * Erzeugt einen besiegten Gegner mit Todesanimation, Fin-Slap-Rückstoß und passivem Fress-Fenster.
   * @param {HTMLCanvasElement|Object} canvas - Design-Dimensionsobjekt.
   * @param {Enemy} enemy - Besiegter Gegner mit Position, Typ und Ertragswerten.
   * @param {number} [knockDirX=0] - Horizontale Fin-Slap-Schlagrichtung (+1, -1 oder 0).
   */
  constructor(canvas, enemy, knockDirX = 0) {
    super(canvas);
    this.initGeometryAndYield(enemy);
    this.initKnockbackAndTimers(knockDirX);
    this.initDeathSprites(enemy);
  }

  /**
   * Übernimmt Position, Größe, Weltbreite und Fress-Ertragswerte des besiegten Gegners.
   * @param {Enemy} enemy - Besiegter Gegner.
   * @returns {void}
   */
  initGeometryAndYield(enemy) {
    this.width = enemy.width * 0.92;
    this.height = enemy.height * 0.92;
    this.x = enemy.x + (enemy.width - this.width) * 0.5;
    this.y = enemy.y + (enemy.height - this.height) * 0.5;
    this.worldWidth = enemy.worldWidth || 8192;
    this.eatHealHp = enemy.eatHealHp || 15;
    this.eatExp = enemy.eatExp || 15;
    this.eatStamina = enemy.eatStamina || CombatConfig.STAMINA_EAT_GAIN;
  }

  /**
   * Setzt Fin-Slap-Rückstoß und Fress-Sperrzeit, damit Schlag und Tod klar sichtbar ablaufen.
   * @param {number} knockDirX - Horizontale Schlagrichtung (+1, -1 oder 0).
   * @returns {void}
   */
  initKnockbackAndTimers(knockDirX) {
    this.remainingSec = CombatConfig.CORPSE_DURATION_SEC;
    this.maxDurationSec = CombatConfig.CORPSE_DURATION_SEC;
    if (knockDirX !== 0) {
      this.knockX = knockDirX * 520;
      this.knockY = -125;
      this.eatDelaySec = 0.65;
    } else {
      this.eatDelaySec = 0.35;
    }
  }

  /**
   * Lädt die echten Original-Todes-Sprites des besiegten Gegners (oder Fallback auf enemy.img).
   * @param {Enemy} enemy - Besiegter Gegner.
   * @returns {void}
   */
  initDeathSprites(enemy) {
    const paths = enemy.getDeathSpritePaths();
    if (paths && paths.length > 0) {
      this.deathFrames = paths;
      this.loadImages(paths);
      this.img = this.imageCache[paths[0]];
      return;
    }
    this.img = enemy.img;
  }

  /**
   * Meldet true, sobald die Todes-/Rückstoß-Phase vorbei ist und passives Fressen aktiv ist.
   * @returns {boolean} True wenn der Kadaver passiv eingesammelt werden kann.
   */
  isEdibleReady() {
    return !this.collected && this.eatDelaySec <= 0 && this.remainingSec > 0;
  }

  /**
   * Aktualisiert Todesanimation, gedämpften Rückstoß, Fress-Sperrzeit und sanftes Absinken.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @returns {void}
   */
  updateCorpse(dtSec) {
    if (this.collected) { return; }
    this.stepDeathAnimation(dtSec);
    this.stepKnockbackMotion(dtSec);
    this.bobPhase += dtSec * 4.5;
    if (this.eatDelaySec > 0) {
      this.eatDelaySec = Math.max(0, this.eatDelaySec - dtSec);
      return;
    }
    this.remainingSec = Math.max(0, this.remainingSec - dtSec);
    this.stepSinkMotion(dtSec);
  }

  /**
   * Spielt die geladenen Original-Todes-Sprites einmalig ab und hält das finale Todes-Frame.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @returns {void}
   */
  stepDeathAnimation(dtSec) {
    if (this.deathFrames.length === 0) { return; }
    this.deathAnimSec += dtSec;
    const idx = Math.min(this.deathFrames.length - 1, Math.floor(this.deathAnimSec * 6.5));
    const frame = this.imageCache[this.deathFrames[idx]];
    if (frame) { this.img = frame; }
  }

  /**
   * Integriert den gedämpften Fin-Slap-Rückstoß innerhalb sicherer Wasser- und Weltgrenzen.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @returns {void}
   */
  stepKnockbackMotion(dtSec) {
    if (Math.abs(this.knockX) < 1 && Math.abs(this.knockY) < 1) { return; }
    this.x += this.knockX * dtSec;
    this.y += this.knockY * dtSec;
    const damp = Math.pow(0.04, dtSec);
    this.knockX *= damp;
    this.knockY *= damp;
    this.x = Math.max(60, Math.min(this.worldWidth - this.width - 60, this.x));
    this.y = Math.max(66, Math.min(this.floorStopY - this.height, this.y));
  }

  /**
   * Lässt den toten Gegner nach dem Rückstoß ruhig bis zur geschützten Fress-Bodenlinie sinken.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @returns {void}
   */
  stepSinkMotion(dtSec) {
    const maxSafeY = this.floorStopY - this.height;
    if (this.y < maxSafeY) {
      this.y = Math.min(maxSafeY, this.y + this.sinkSpeed * dtSec);
    }
  }

  /**
   * Prüft, ob der Kadaver bereits gefressen wurde oder seine 3.5s Lebenszeit abgelaufen ist.
   * @returns {boolean} True wenn der Kadaver entfernt werden kann.
   */
  isExpired() {
    return this.collected || this.remainingSec <= 0;
  }

  /**
   * Berechnet den Mittelpunkt des Kadavers in Weltkoordinaten.
   * @returns {{cx: number, cy: number}} Mittelpunkt in Design-Pixeln.
   */
  getCenter() {
    return { cx: this.x + this.width * 0.5, cy: this.y + this.height * 0.5 };
  }

  /**
   * Prüft, ob Sharkys Maul innerhalb des Fress-Radius um den Kadaver liegt.
   * @param {number} mouthX - Weltkoordinate X von Sharkys Maul.
   * @param {number} mouthY - Weltkoordinate Y von Sharkys Maul.
   * @param {number} radiusPx - Fress-Radius in Design-Pixeln.
   * @returns {boolean} True wenn der Kadaver gefressen werden kann.
   */
  isWithinEatRadius(mouthX, mouthY, radiusPx) {
    const c = this.getCenter();
    const dx = c.cx - mouthX;
    const dy = c.cy - mouthY;
    return dx * dx + dy * dy <= radiusPx * radiusPx;
  }

  /**
   * Berechnet die Sichtbarkeit inkl. sanftem Ausblenden in den letzten 0.8 Sekunden.
   * @returns {number} Alpha-Wert im Bereich [0, 1].
   */
  computeFadeAlpha() {
    if (this.remainingSec >= 0.8) { return 0.96; }
    return Math.max(0.15, (this.remainingSec / 0.8) * 0.96);
  }

  /**
   * Zeichnet den toten Gegner über DrawableObject.draw ohne zusätzlichen Ring.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @returns {void}
   */
  draw(ctx) {
    if (!this.isImageLoaded() || this.collected) { return; }
    const baseY = this.y;
    const bobY = Math.sin(this.bobPhase) * 4;
    ctx.save();
    ctx.globalAlpha = this.computeFadeAlpha();
    this.y = baseY + bobY;
    super.draw(ctx);
    this.y = baseY;
    ctx.restore();
  }
}
