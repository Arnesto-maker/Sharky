/**
 * Evaluates Circle-vs-AABB collectible collisions and dispatches OOP PlayerHud and AudioManager updates.
 */
class CollisionManager {
  buyThreshold = 2;
  hud = null;
  audioManager = null;

  /**
   * Initializes collectible collision manager thresholds and composed HUD and AudioManager references.
   * @param {number} [buyThreshold=2] - Minimum coin count to activate the blinking buy hint.
   * @param {PlayerHud|null} [hud=null] - Composed PlayerHud instance.
   * @param {AudioManager|null} [audioManager=null] - Composed AudioManager instance.
   */
  constructor(buyThreshold = 2, hud = null, audioManager = null) {
    this.buyThreshold = buyThreshold;
    this.hud = hud;
    this.audioManager = audioManager;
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
}
