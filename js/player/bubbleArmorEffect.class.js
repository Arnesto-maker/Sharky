/**
 * Steuert und rendert die Bubble-Armor-Schutzblase um Sharky (idle, hit-Zittern und pop-Platzanimation) als DrawableObject.
 */
class BubbleArmorEffect extends DrawableObject {
  state = "hidden";
  animSec = 0;
  hitTimerSec = 0;
  popTimerSec = 0;
  IDLE_FRAMES = [
    "assets/sharkie/sharky_bubble_armor/bubble_armor_idle_01.png",
    "assets/sharkie/sharky_bubble_armor/bubble_armor_idle_02.png",
    "assets/sharkie/sharky_bubble_armor/bubble_armor_idle_03.png",
    "assets/sharkie/sharky_bubble_armor/bubble_armor_idle_04.png",
  ];
  HIT_FRAMES = [
    "assets/sharkie/sharky_bubble_armor/bubble_armor_hit_01.png",
    "assets/sharkie/sharky_bubble_armor/bubble_armor_hit_02.png",
  ];
  POP_FRAMES = [
    "assets/sharkie/sharky_bubble_armor/bubble_armor_pop_01.png",
    "assets/sharkie/sharky_bubble_armor/bubble_armor_pop_02.png",
  ];

  /**
   * Lädt alle 8 Bubble-Armor-Sprites (idle, hit, pop) über DrawableObject.loadImages in den Cache.
   * @param {HTMLCanvasElement|Object} canvas - Canvas- oder Design-Dimensionsobjekt.
   */
  constructor(canvas) {
    super(canvas || { width: 1920, height: 1080 });
    this.loadImages(this.IDLE_FRAMES);
    this.loadImages(this.HIT_FRAMES);
    this.loadImages(this.POP_FRAMES);
  }

  /**
   * Aktiviert das gedämpfte Bubble-Zittern und die Treffer-Sprites bei aktiver Schutzblase.
   * @returns {void}
   */
  triggerHit() {
    this.state = "hit";
    this.hitTimerSec = 0.38;
  }

  /**
   * Startet die einmalige Platz-Animation (pop_01 -> pop_02), sobald Bubble Armor auf 0 fällt.
   * @returns {void}
   */
  triggerPop() {
    this.state = "pop";
    this.hitTimerSec = 0;
    this.popTimerSec = 0.3;
  }

  /**
   * Aktualisiert Zustand und deterministische Timer (idle, hit, pop, hidden) per dtSec.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @param {boolean} hasArmor - True solange Sharky aktive Bubble Armor (> 0) besitzt.
   * @returns {void}
   */
  update(dtSec, hasArmor) {
    this.animSec += dtSec;
    if (this.state === "pop") { this.stepPopTimer(dtSec, hasArmor); return; }
    if (!hasArmor) { this.state = "hidden"; this.hitTimerSec = 0; return; }
    if (this.state === "hit") {
      this.hitTimerSec = Math.max(0, this.hitTimerSec - dtSec);
      if (this.hitTimerSec <= 0) { this.state = "idle"; }
      return;
    }
    this.state = "idle";
  }

  /**
   * Lässt den Pop-Timer ablaufen und wechselt danach auf hidden (oder idle bei Neukauf).
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @param {boolean} hasArmor - True falls währenddessen neue Rüstung erworben wurde.
   * @returns {void}
   */
  stepPopTimer(dtSec, hasArmor) {
    this.popTimerSec = Math.max(0, this.popTimerSec - dtSec);
    if (this.popTimerSec <= 0) {
      if (hasArmor) { this.state = "idle"; }
      else { this.state = "hidden"; }
    }
  }

  /**
   * Bestimmt den aktuell anzuzeigenden Sprite-Pfad für idle, hit oder pop.
   * @returns {string} Relativer PNG-Pfad oder leerer String bei hidden.
   */
  getActiveFramePath() {
    if (this.state === "pop") {
      if (this.popTimerSec > 0.15) { return this.POP_FRAMES[0]; }
      return this.POP_FRAMES[1];
    }
    if (this.state === "hit") { return this.HIT_FRAMES[Math.floor(this.animSec * 16) % 2]; }
    if (this.state === "idle") { return this.IDLE_FRAMES[Math.floor(this.animSec * 8) % 4]; }
    return "";
  }

  /**
   * Berechnet das deterministische, gedämpfte Bubble-Zittern während des hit-Zustands.
   * @returns {{dx: number, dy: number}} Versatz in Design-Pixeln.
   */
  getJitterOffset() {
    if (this.state !== "hit") { return { dx: 0, dy: 0 }; }
    const decay = Math.max(0, this.hitTimerSec / 0.38);
    return {
      dx: Math.sin(this.animSec * 72) * 9 * decay,
      dy: Math.cos(this.animSec * 58) * 6 * decay,
    };
  }

  /**
   * Zeichnet die 1:1 vorgebackene Bubble Armor passgenau über Sharkys Körper via DrawableObject.draw.
   * @param {CanvasRenderingContext2D} ctx - Canvas-2D-Kontext.
   * @param {number} x - Interpolierte Sharky-X-Position.
   * @param {number} y - Interpolierte Sharky-Y-Position.
   * @param {number} width - Sharky-Zeichenbreite.
   * @param {number} height - Sharky-Zeichenhöhe.
   * @returns {void}
   */
  drawAt(ctx, x, y, width, height) {
    if (this.state === "hidden") { return; }
    this.img = this.imageCache[this.getActiveFramePath()];
    if (!this.isImageLoaded()) { return; }
    const jit = this.getJitterOffset();
    this.x = x + jit.dx;
    this.y = y + jit.dy;
    this.width = width;
    this.height = height;
    super.draw(ctx);
  }
}
