/**
 * Player vitals, inventory counters, collision profile, and non-damaging status timers for Sharkie.
 */
class CharacterHealth extends MovableObject {
  maxHealth = 100;
  health = 100;
  maxStamina = 100;
  stamina = 100;
  exp = 45;
  hasBubbleArmor = true;
  coins = 0;
  poisonBottles = 0;
  affinityType = "NORMAL";
  mass = 2.2;
  collisionRadius = 64;
  restitution = 0.82;
  contactCooldownSec = 0;
  stunTimerSec = 0;
  poisonTimerSec = 0;
  statusVisualSec = 0;

  /**
   * Initializes MovableObject physics state for Sharkie's health and status base layer.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   */
  constructor(canvas) {
    super(canvas);
  }

  /**
   * Returns Sharkie world-space hitbox center for circular creature collision checks.
   * @returns {{cx: number, cy: number}} Hitbox center coordinates in design pixels.
   */
  getCollisionCenter() {
    const b = this.getHitboxBounds();
    return { cx: (b.left + b.right) * 0.5, cy: (b.top + b.bottom) * 0.5 };
  }

  /**
   * Linearly decrements Sharkie collision cooldown and visual stun/poison timers without HP loss.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepStatusTimers(dtSec) {
    this.statusVisualSec += dtSec;
    this.contactCooldownSec = Math.max(0, this.contactCooldownSec - dtSec);
    this.stunTimerSec = Math.max(0, this.stunTimerSec - dtSec);
    this.poisonTimerSec = Math.max(0, this.poisonTimerSec - dtSec);
  }

  /**
   * Checks whether Sharkie is currently stunned from an electric creature collision.
   * @returns {boolean} True while stunTimerSec is positive.
   */
  isStunned() {
    return this.stunTimerSec > 0;
  }

  /**
   * Checks whether Sharkie is currently displaying a non-damaging poison collision status.
   * @returns {boolean} True while poisonTimerSec is positive.
   */
  isPoisoned() {
    return this.poisonTimerSec > 0;
  }

  /**
   * Computes deterministic horizontal shock jitter or poison wobble offset in pixels.
   * @returns {number} Visual horizontal status offset in pixels.
   */
  getStatusOffsetX() {
    if (this.stunTimerSec > 0) {
      return Math.sin(this.statusVisualSec * 58) * 5.5;
    }
    if (this.poisonTimerSec > 0) {
      return Math.sin(this.statusVisualSec * 14) * 3.5;
    }
    return 0;
  }

  /**
   * Clears active collision cooldown, electric stun, and poison visual timers cleanly.
   * @returns {void}
   */
  resetStatusEffects() {
    this.contactCooldownSec = 0;
    this.stunTimerSec = 0;
    this.poisonTimerSec = 0;
  }
}
