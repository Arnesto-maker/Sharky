/**
 * Evaluates Circle-vs-AABB collectible and Sharkie AABB barrier collisions with HUD/audio/haptic dispatch.
 */
class CollisionManager {
  buyThreshold = 2;
  hud = null;
  audioManager = null;
  hapticManager = null;

  /**
   * Initializes collectible and barrier collision thresholds and composed manager references.
   * @param {number} [buyThreshold=2] - Minimum coin count to activate the blinking buy hint.
   * @param {PlayerHud|null} [hud=null] - Composed PlayerHud instance.
   * @param {AudioManager|null} [audioManager=null] - Composed AudioManager instance.
   * @param {HapticManager|null} [hapticManager=null] - Composed HapticManager instance.
   */
  constructor(buyThreshold = 2, hud = null, audioManager = null, hapticManager = null) {
    this.buyThreshold = buyThreshold;
    this.hud = hud;
    this.audioManager = audioManager;
    this.hapticManager = hapticManager;
  }

  /**
   * Tests exact Circle-vs-AABB overlap across all 4 edge cases (1-4) and 4 corner cases (5-8).
   * @param {{cx: number, cy: number, radius: number}} circle - Collectible circle bounds.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Character AABB bounds.
   * @returns {boolean} True when circle touches or intersects the rectangle.
   */
  isCircleCollidingBox(circle, box) {
    const closestX = Math.max(box.left, Math.min(circle.cx, box.right));
    const closestY = Math.max(box.top, Math.min(circle.cy, box.bottom));
    const dx = circle.cx - closestX;
    const dy = circle.cy - closestY;
    return dx * dx + dy * dy <= circle.radius * circle.radius;
  }

  /**
   * Checks Sharkie AABB against all active collectibles backwards to allow safe removal.
   * @param {Character} char - Playable Sharkie instance.
   * @param {Array<CollectibleItem>} items - Active world collectibles array.
   * @returns {number} Number of items collected during this tick.
   */
  checkCollectibles(char, items) {
    if (char.isDead) { return 0; }
    const charBox = char.getHitboxBounds();
    let collected = 0;
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (this.isCircleCollidingBox(item.getCollisionCircle(), charBox)) {
        this.collectItem(char, item, items, i);
        collected += 1;
      }
    }
    return collected;
  }

  /**
   * Dispatches Coin vs Poison increment, removes item, updates buy hint, and plays SFX.
   * @param {Character} char - Playable Sharkie instance.
   * @param {CollectibleItem} item - Colliding collectible instance.
   * @param {Array<CollectibleItem>} items - Active world collectibles array.
   * @param {number} index - Array index of the collected item.
   * @returns {void}
   */
  collectItem(char, item, items, index) {
    items.splice(index, 1);
    if (item instanceof Coin) {
      this.handleCoinPickup(char);
    } else if (item instanceof Bottle) {
      this.handlePoisonPickup(char);
    }
    this.syncBuyHintState(char.coins);
  }

  /**
   * Applies coin increment, updates PlayerHud coin counter, and triggers coin pickup SFX.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  handleCoinPickup(char) {
    char.coins += 1;
    if (typeof char.addScore === "function") { char.addScore(25); }
    if (this.hud) {
      this.hud.setCoins(char.coins);
    }
    this.triggerCollectAudio("coin");
  }

  /**
   * Applies poison increment, updates PlayerHud poison counter, and triggers poison pickup SFX.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  handlePoisonPickup(char) {
    char.poisonBottles += 1;
    if (typeof char.addScore === "function") { char.addScore(40); }
    if (this.hud) {
      this.hud.setPoison(char.poisonBottles);
    }
    this.triggerCollectAudio("poison");
  }

  /**
   * Evaluates coin threshold to show blinking buy hint (2a) or keep it hidden (2b) on PlayerHud.
   * @param {number} coinCount - Current collected coin total.
   * @returns {void}
   */
  syncBuyHintState(coinCount) {
    if (!this.hud) {
      return;
    }
    const canBuy = coinCount >= this.buyThreshold;
    this.hud.setBuyHintState(canBuy, canBuy);
  }

  /**
   * Plays a collectible pickup SFX through the composed OOP AudioManager instance.
   * @param {string} kind - Collected item kind ("coin" or "poison").
   * @returns {void}
   */
  triggerCollectAudio(kind) {
    if (this.audioManager) {
      this.audioManager.playSfx(kind);
    }
  }

  /**
   * Resolves Sharkie AABB collisions against all active rock barriers.
   * @param {Character} char - Playable Sharkie instance.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {AmbientParticleSystem|null} particleSystem - Particle emitter for barrier bursts.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  resolveBarrierCollisions(char, barriers, particleSystem, nowMs) {
    for (let i = 0; i < barriers.length; i++) {
      this.resolveSingleBarrier(char, barriers[i], particleSystem, nowMs);
    }
  }

  /**
   * Tests Sharkie against every hitbox of one rock barrier.
   * @param {Character} char - Playable Sharkie instance.
   * @param {Barrier} barrier - Target barrier entity.
   * @param {AmbientParticleSystem|null} particleSystem - Particle emitter for barrier bursts.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  resolveSingleBarrier(char, barrier, particleSystem, nowMs) {
    const boxes = barrier.getHitboxes();
    for (let i = 0; i < boxes.length; i++) {
      const charBox = char.getHitboxBounds();
      if (char.isBoxColliding(charBox, boxes[i])) {
        this.applySeparationBounce(char, charBox, boxes[i], particleSystem, nowMs);
      }
    }
  }

  /**
   * Separates Sharkie from a colliding barrier hitbox and triggers burst, haptic, and SFX.
   * @param {Character} char - Playable Sharkie instance.
   * @param {Object} charBox - Sharkie world hitbox.
   * @param {Object} wallBox - Barrier world hitbox.
   * @param {AmbientParticleSystem|null} particleSystem - Particle emitter for barrier bursts.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {void}
   */
  applySeparationBounce(char, charBox, wallBox, particleSystem, nowMs) {
    const push = this.computeBoxPush(charBox, wallBox);
    char.x += push.dx; char.y += push.dy;
    char.prevX += push.dx; char.prevY += push.dy;
    char.applyBarrierBounce(push.nx, push.ny);
    if (char.isDead) { return; }
    if (particleSystem) {
      particleSystem.spawnBarrierBurst(char.x + char.width * 0.5, char.y + char.height * 0.55, push.nx);
    }
    if (this.hapticManager) { this.hapticManager.triggerEvent("barrier", nowMs, push.nx, push.ny); }
    if (this.audioManager) { this.audioManager.playBarrierHit(nowMs); }
  }

  /**
   * Computes minimum AABB penetration push vector and rebound normal.
   * @param {Object} boxA - Moving entity hitbox.
   * @param {Object} boxB - Static barrier hitbox.
   * @returns {{dx: number, dy: number, nx: number, ny: number}} Separation vector.
   */
  computeBoxPush(boxA, boxB) {
    const lp = boxA.right - boxB.left;
    const rp = boxB.right - boxA.left;
    const tp = boxA.bottom - boxB.top;
    const bp = boxB.bottom - boxA.top;
    if (Math.min(lp, rp) <= Math.min(tp, bp)) {
      if (lp < rp) { return { dx: -lp, dy: 0, nx: -1, ny: 0 }; }
      return { dx: rp, dy: 0, nx: 1, ny: 0 };
    }
    if (tp < bp) { return { dx: 0, dy: -tp, nx: 0, ny: -1 }; }
    return { dx: 0, dy: bp, nx: 0, ny: 1 };
  }
}
