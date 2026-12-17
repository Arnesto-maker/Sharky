/**
 * Evaluates Circle-vs-AABB collectible collisions and dispatches HUD and audio hooks.
 */
class CollisionManager {
  buyThreshold = 2;

  /**
   * Initializes collectible collision manager thresholds.
   * @param {number} [buyThreshold=2] - Minimum coin count to activate the blinking buy hint.
   */
  constructor(buyThreshold = 2) {
    this.buyThreshold = buyThreshold;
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
   * Dispatches Coin vs Poison increment, removes item, updates buy hint, and plays SFX hook.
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
   * Applies coin increment, updates the HUD coin counter, and triggers the coin audio hook.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  handleCoinPickup(char) {
    char.coins += 1;
    if (typeof setHudCoins === "function") {
      setHudCoins(char.coins);
    }
    this.triggerCollectAudio("coin");
  }

  /**
   * Applies poison increment, updates the HUD poison counter, and triggers the poison audio hook.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  handlePoisonPickup(char) {
    char.poisonBottles += 1;
    if (typeof setHudPoison === "function") {
      setHudPoison(char.poisonBottles);
    }
    this.triggerCollectAudio("poison");
  }

  /**
   * Evaluates coin threshold to show blinking buy hint (2a) or keep it hidden (2b).
   * @param {number} coinCount - Current collected coin total.
   * @returns {void}
   */
  syncBuyHintState(coinCount) {
    if (typeof setHudBuyHintState !== "function") {
      return;
    }
    const canBuy = coinCount >= this.buyThreshold;
    setHudBuyHintState(canBuy, canBuy);
  }

  /**
   * Invokes the loose appFunctions audio bridge for a collected item kind.
   * @param {string} kind - Collected item kind ("coin" or "poison").
   * @returns {void}
   */
  triggerCollectAudio(kind) {
    if (typeof playCollectSound === "function") {
      playCollectSound(kind);
    }
  }
}
