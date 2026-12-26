/**
 * Controls and renders the bubble armor shield around Sharky (idle, hit jitter, and pop animation) as a DrawableObject.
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
   * Preloads all eight bubble armor sprites (idle, hit, pop) into the cache via DrawableObject.loadImages.
   * @param {HTMLCanvasElement|Object} canvas - Canvas or design dimension object.
   */
  constructor(canvas) {
    super(canvas || { width: 1920, height: 1080 });
    this.loadImages(this.IDLE_FRAMES);
    this.loadImages(this.HIT_FRAMES);
    this.loadImages(this.POP_FRAMES);
  }

  /**
   * Activates damped bubble jitter and hit sprites while the shield absorbs a strike.
   * @returns {void}
   */
  triggerHit() {
    this.state = "hit";
    this.hitTimerSec = 0.38;
  }

  /**
   * Starts the one-shot pop animation (pop_01 -> pop_02) when bubble armor drops to 0.
   * @returns {void}
   */
  triggerPop() {
    this.state = "pop";
    this.hitTimerSec = 0;
    this.popTimerSec = 0.3;
  }

  /**
   * Advances state and deterministic timers (idle, hit, pop, hidden) by dtSec.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {boolean} hasArmor - True while Sharky has active bubble armor (> 0).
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
   * Decrements the pop timer and transitions to hidden (or idle if armor was repurchased).
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {boolean} hasArmor - True if new armor was acquired during the pop animation.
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
   * Resolves the sprite path to display for the active idle, hit, or pop state.
   * @returns {string} Relative PNG path, or an empty string when hidden.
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
   * Computes deterministic damped bubble jitter offset during the hit state.
   * @returns {{dx: number, dy: number}} Offset in design pixels.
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
   * Pre-bakes all eight bubble armor frames (idle, hit, pop) at Sharky's render size before gameplay.
   * @param {number} width - Sharky draw width in pixels.
   * @param {number} height - Sharky draw height in pixels.
   * @returns {void}
   */
  warmupBakes(width, height) {
    DrawableObject.prebakePathList(this.IDLE_FRAMES, width, height);
    DrawableObject.prebakePathList(this.HIT_FRAMES, width, height);
    DrawableObject.prebakePathList(this.POP_FRAMES, width, height);
  }

  /**
   * Draws the 1:1 pre-baked bubble armor aligned over Sharky's body via DrawableObject.draw.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} x - Interpolated Sharky X position.
   * @param {number} y - Interpolated Sharky Y position.
   * @param {number} width - Sharky draw width.
   * @param {number} height - Sharky draw height.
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
