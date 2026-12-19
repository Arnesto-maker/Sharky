/**
 * Base marine enemy entity extending MovableObject with cascaded speed relative to Sharky.
 */
class Enemy extends MovableObject {
  static SHARKY_REF_ACCEL = 2666.25;
  static SHARKY_REF_DRAG = 4.2;
  worldWidth = 8192;
  surfaceY = 26;
  sandLineY = 1095;
  homeX = 0;
  homeY = 0;
  speedRatio = 0.2;
  baseAccel = 533.25;
  cycleTime = 0;
  affinityType = "NORMAL";
  mass = 1.0;
  collisionRadius = 48;
  restitution = 0.8;
  maxHp = 100;
  hp = 100;
  enemyId = "standard_fish";
  contactDamage = 15;
  eatHealHp = 12;
  eatExp = 15;
  eatStamina = 20;
  baseStunSec = 1.5;
  isBoss = false;
  spikedStateBlocksDashRam = false;
  bossPoisonDps = 6;
  contactCooldownSec = 0;
  stunTimerSec = 0;
  stunSource = "NONE";
  poisonTimerSec = 0;

  /**
   * Initializes shared enemy physics, world water bounds, and cascaded speed.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} config - Spawn and bounds configuration.
   */
  constructor(canvas, config = {}) {
    super(canvas);
    this.dragCoefficient = Enemy.SHARKY_REF_DRAG;
    this.applyWorldBounds(config);
    this.applySpawnConfig(config);
  }

  /**
   * Applies playable world horizontal and vertical water bounds from config.
   * @param {Object} config - Spawn configuration object.
   * @returns {void}
   */
  applyWorldBounds(config) {
    this.worldWidth = config.worldWidth || 8192;
    this.surfaceY = config.surfaceY || 26;
    this.sandLineY = config.sandLineY || 1095;
  }

  /**
   * Applies initial coordinates, home anchor, phase offset, and cascaded speed ratio.
   * @param {Object} config - Spawn configuration object.
   * @returns {void}
   */
  applySpawnConfig(config) {
    this.x = config.x || 0;
    this.y = config.y || 360;
    this.homeX = this.x;
    this.homeY = this.y;
    this.cycleTime = config.cycleTime || 0;
    this.setCascadedSpeed(config.speedRatio || 0.2);
    this.saveRenderSnapshot();
  }

  /**
   * Sets propulsion acceleration as a percentage ratio of Sharky's calm-water reference.
   * @param {number} ratio - Speed ratio relative to Sharky (1.0 = 634.82 px/s).
   * @returns {void}
   */
  setCascadedSpeed(ratio) {
    this.speedRatio = ratio;
    this.baseAccel = Enemy.SHARKY_REF_ACCEL * ratio;
  }

  /**
   * Clamps enemy position inside safe underwater bounds and zeroes boundary velocity.
   * @returns {void}
   */
  clampToWaterBounds() {
    const minX = 80;
    const maxX = this.worldWidth - this.width - 80;
    if (this.x < minX) { this.x = minX; this.vx = 0; }
    if (this.x > maxX) { this.x = maxX; this.vx = 0; }
    this.clampVerticalBounds();
  }

  /**
   * Clamps enemy vertical position between surface ripple band and sea floor sand line.
   * @returns {void}
   */
  clampVerticalBounds() {
    const minY = this.surfaceY + 40;
    const maxY = this.sandLineY - this.height - 30;
    if (this.y < minY) { this.y = minY; this.vy = 0; }
    if (this.y > maxY) { this.y = maxY; this.vy = 0; }
  }

  /**
   * Checks whether the interpolated enemy sprite intersects the active 2048px viewport.
   * @param {number} cameraX - Active camera X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {boolean} True when visible on screen.
   */
  isVisibleInViewport(cameraX, alpha = 1) {
    const rx = this.prevX + (this.x - this.prevX) * alpha;
    const sx = rx + cameraX;
    return sx + this.width > 0 && sx < this.canvasWidth;
  }

  /**
   * Returns world-space center coordinates for circular creature-vs-creature collision checks.
   * @returns {{cx: number, cy: number}} Center coordinates in design pixels.
   */
  getCollisionCenter() {
    return {
      cx: this.x + this.width * 0.5,
      cy: this.y + this.height * 0.5,
    };
  }

  /**
   * Returns an AABB bounding box around the collision circle for broadphase pair pruning.
   * @returns {{left: number, right: number, top: number, bottom: number}} Broadphase AABB.
   */
  getCollisionBox() {
    const c = this.getCollisionCenter();
    const r = this.collisionRadius;
    return { left: c.cx - r, right: c.cx + r, top: c.cy - r, bottom: c.cy + r };
  }

  /**
   * Returns whether this creature is currently under ELECTRO_STUN propulsion lock.
   * @returns {boolean} True while stunTimerSec is positive.
   */
  isStunned() {
    return this.stunTimerSec > 0;
  }

  /**
   * Returns whether this creature is currently taking POISON_DOT damage over time.
   * @returns {boolean} True while poisonTimerSec is positive.
   */
  isPoisoned() {
    return this.poisonTimerSec > 0;
  }

  /**
   * Setzt die deterministischen Kampf-, Kontakt- und Kadaver-Ertragswerte des Gegners.
   * @param {string} id - Gegner-ID aus der Datenmatrix.
   * @param {number} maxHp - Maximale Lebensenergie.
   * @param {number} contactDmg - Kontaktschaden bei Kollision mit Sharky.
   * @param {number} healHp - Heilung beim Fressen des Kadavers.
   * @param {number} expGain - EXP-Ertrag beim Fressen des Kadavers.
   * @param {number} baseStun - Basis-Stun-Dauer in Sekunden.
   * @returns {void}
   */
  applyCombatProfile(id, maxHp, contactDmg, healHp, expGain, baseStun) {
    this.enemyId = id;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.contactDamage = contactDmg;
    this.eatHealHp = healHp;
    this.eatExp = expGain;
    this.baseStunSec = baseStun;
  }

  /**
   * Template-Hook zur Prüfung, ob der Gegner aktuell Stacheln ausgefahren hat (blockiert Dash-Rammen).
   * @returns {boolean} True im stacheligen Zustand.
   */
  isSpiked() {
    return false;
  }

  /**
   * Template-Hook für gegnerspezifische Todes-Sprite-Pfade (überschrieben in JellyFish/PufferFish).
   * @returns {Array<string>} Geordnete Liste relativer PNG-Pfade oder leeres Array.
   */
  getDeathSpritePaths() {
    return [];
  }

  /**
   * Aktiviert einen deterministischen Kampf-Stun mit Quell-Kennung ohne bestehenden längeren Stun zu verkürzen.
   * @param {number} durationSec - Betäubungsdauer in Sekunden.
   * @param {string} [source="BUBBLE"] - Stun-Quelle ("BUBBLE" oder "ELECTRO").
   * @returns {void}
   */
  applyCombatStun(durationSec, source = "BUBBLE") {
    this.stunTimerSec = Math.max(this.stunTimerSec, durationSec);
    this.stunSource = source;
  }

  /**
   * Wendet direkten Giftschaden und zeitlich begrenzten Boss-DoT-Schaden auf diesen Gegner an.
   * @param {number} directDmg - Sofortiger Direktschaden.
   * @param {number} dps - Gift-Schaden pro Sekunde.
   * @param {number} durationSec - DoT-Dauer in Sekunden.
   * @returns {void}
   */
  applyBossPoison(directDmg, dps, durationSec) {
    this.hp = Math.max(0, this.hp - directDmg);
    this.bossPoisonDps = Math.max(this.bossPoisonDps, dps);
    this.poisonTimerSec = Math.max(this.poisonTimerSec, durationSec);
  }

  /**
   * Linearly decrements contact cooldown, stun, and poison timers and applies poison DOT.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} [poisonDps=6] - Poison damage per second while poisoned.
   * @returns {void}
   */
  stepStatusTimers(dtSec, poisonDps = 6) {
    if (this.contactCooldownSec > 0) {
      this.contactCooldownSec = Math.max(0, this.contactCooldownSec - dtSec);
    }
    if (this.stunTimerSec > 0) {
      this.stunTimerSec = Math.max(0, this.stunTimerSec - dtSec);
      if (this.stunTimerSec <= 0) { this.stunSource = "NONE"; }
    }
    if (this.poisonTimerSec > 0) {
      const rate = Math.max(poisonDps, this.bossPoisonDps);
      this.hp = Math.max(0, this.hp - rate * dtSec);
      this.poisonTimerSec = Math.max(0, this.poisonTimerSec - dtSec);
    }
  }

  /**
   * Draws interpolated enemy sprite with deterministic electro shock jitter or poison wobble.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawInterpolated(ctx, alpha = 1) {
    if (!this.isStunned() && !this.isPoisoned()) {
      super.drawInterpolated(ctx, alpha);
      return;
    }
    let jx = 0;
    let jy = 0;
    if (this.isStunned()) { jx = Math.sin(this.stunTimerSec * 68) * 5; }
    if (this.isPoisoned()) { jy = Math.sin(this.poisonTimerSec * 14) * 3; }
    ctx.save();
    ctx.translate(jx, jy);
    super.drawInterpolated(ctx, alpha);
    ctx.restore();
  }

  /**
   * Template hook advancing enemy physics over one fixed simulation step.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateEnemy(flowField, barriers, dtSec) {
    this.stepFlowPhysics(0, 0, flowField, barriers, dtSec);
    this.clampToWaterBounds();
  }

  /**
   * Template hook invoked after a normal physical bounce against a solid rock barrier.
   * @param {number} nx - Outward barrier unit normal X.
   * @param {number} ny - Outward barrier unit normal Y.
   * @returns {void}
   */
  onBarrierBounce(nx, ny) {}
}
