/**
 * Fliegendes Spieler-Projektil (STUN, POISON oder DEATHLY) abgeleitet von MovableObject.
 */
class Projectile extends MovableObject {
  mode = "STUN";
  dirX = 1;
  maxRangePx = 696;
  travelledPx = 0;
  active = true;
  animSec = 0;

  /**
   * Initialisiert Position, Flugrichtung, Modus-Sprite und Reichweite eines Spieler-Projektils.
   * @param {HTMLCanvasElement|Object} canvas - Design-Dimensionsobjekt.
   * @param {number} startX - Start-Weltkoordinate X am Maul von Sharky.
   * @param {number} startY - Start-Weltkoordinate Y am Maul von Sharky.
   * @param {number} dirX - Horizontale Flugrichtung (+1 rechts, -1 links).
   * @param {string} mode - Projektil-Modus ("STUN", "POISON" oder "DEATHLY").
   * @param {number} maxRangePx - Maximale Flugdistanz in Design-Pixeln.
   */
  constructor(canvas, startX, startY, dirX, mode, maxRangePx) {
    super(canvas);
    this.width = CombatConfig.PROJECTILE_SIZE_PX;
    this.height = CombatConfig.PROJECTILE_SIZE_PX;
    this.x = startX - this.width * 0.5;
    this.y = startY - this.height * 0.5;
    this.dirX = dirX;
    this.mode = mode || "STUN";
    this.maxRangePx = maxRangePx || 696;
    this.initModeSprite();
    this.saveRenderSnapshot();
  }

  /**
   * Lädt das passende Blasen-Sprite für STUN-, POISON- oder DEATHLY-Projektile.
   * @returns {void}
   */
  initModeSprite() {
    let path = "assets/sharkie/attack/bubble-trap/bubble.png";
    if (this.mode === "POISON") {
      path = "assets/sharkie/attack/bubble-trap/poisoned-bubble.png";
    }
    this.loadImage(path);
  }

  /**
   * Bewegt das Projektil deterministisch per dtSec und beendet es nach maxRangePx oder Weltgrenze.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @param {number} worldWidth - Gesamtbreite der Spielwelt in Pixeln.
   * @returns {void}
   */
  updateProjectile(dtSec, worldWidth) {
    if (!this.active) { return; }
    this.saveRenderSnapshot();
    this.animSec += dtSec;
    const stepX = this.dirX * CombatConfig.PROJECTILE_SPEED_PX * dtSec;
    this.x += stepX;
    this.y += Math.sin(this.animSec * 12) * 32 * dtSec;
    this.travelledPx += Math.abs(stepX);
    if (this.travelledPx >= this.maxRangePx || this.x < 0 || this.x > worldWidth) {
      this.active = false;
    }
  }

  /**
   * Liefert die kompakte Kollisions-AABB des Projektils für präzise Trefferprüfungen.
   * @returns {{left: number, right: number, top: number, bottom: number}} Projektil-Hitbox.
   */
  getProjectileHitbox() {
    const pad = 4;
    return {
      left: this.x + pad,
      right: this.x + this.width - pad,
      top: this.y + pad,
      bottom: this.y + this.height - pad,
    };
  }

  /**
   * Zeichnet das Blasen-Projektil inklusive deterministischem Durchschlag-Ring im DEATHLY-Modus.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @returns {void}
   */
  draw(ctx) {
    super.draw(ctx);
    if (this.mode === "DEATHLY") {
      this.drawDeathlyAura(ctx);
    }
  }

  /**
   * Zeichnet einen kontrastreichen golden-cyanen Ring um DEATHLY-Durchschlagsprojektile.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @returns {void}
   */
  drawDeathlyAura(ctx) {
    const cx = this.x + this.width * 0.5;
    const cy = this.y + this.height * 0.5;
    const r = this.width * 0.54 + Math.sin(this.animSec * 24) * 3;
    ctx.save();
    ctx.strokeStyle = "#FFE36E";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
