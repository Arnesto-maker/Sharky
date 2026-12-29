/**
 * Drives the 58-frame Portrait-Lock animation (barrel-roll in, 1s wink hold, tail-away exit) and Pause handoff.
 */
class PortraitLockController {
  static FRAME_COUNT = 58;
  static WINK_FRAME = 29;
  static FRAME_FPS = 24;
  static ENTRY_PLAY_SEC = 1.2083;
  static HOLD_SEC = 1.0;
  static EXIT_PLAY_SEC = 1.2083;

  /**
   * Initializes PortraitLockController bound to GameEngine and preloads all 58 sequence frames.
   * @param {GameEngine} engine - Active GameEngine orchestrator.
   */
  constructor(engine) {
    this.engine = engine;
    this.wasLocked = false;
    this.cycleSec = 0;
    this.currentFrame = 1;
    this.frameCache = [];
    this.framesPreloaded = false;
    if (this.isTouchViewport()) { this.preloadFrames(); }
  }

  /**
   * Detects touch or coarse-pointer devices so Desktop never downloads 58 Portrait-Lock frames.
   * @returns {boolean} True on touch or coarse-pointer viewports.
   */
  isTouchViewport() {
    if (typeof window === "undefined") { return false; }
    const hasTouch = Boolean(window.navigator && window.navigator.maxTouchPoints > 0);
    const coarse = Boolean(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
    return hasTouch || coarse;
  }

  /**
   * Preloads all 58 isolated transparent Portrait-Lock frames lazily into Wave 2.
   * @returns {void}
   */
  preloadFrames() {
    if (this.framesPreloaded) { return; }
    this.framesPreloaded = true;
    for (let i = 1; i <= PortraitLockController.FRAME_COUNT; i++) {
      this.frameCache.push(DrawableObject.getOrCreateImage("assets/ui/portrait-lock/anim/" + i + ".png", 2));
    }
  }

  /**
   * Synchronizes orientation lock state, immediate simulation pause, and Landscape Pause-Menu handoff.
   * @param {boolean} isLocked - True when the viewport is currently in Portrait or Square lock.
   * @param {number} dtSec - Frame delta in seconds.
   * @returns {boolean} True while portrait lock holds the simulation paused.
   */
  syncOrientation(isLocked, dtSec) {
    if (isLocked) {
      this.enterLockIfNeeded();
      this.stepSequenceAnimation(dtSec);
      return true;
    }
    if (this.wasLocked) {
      this.handoffToPauseMenu();
    }
    return false;
  }

  /**
   * Immediately pauses gameplay simulation, timers, and inputs when entering portrait lock.
   * @returns {void}
   */
  enterLockIfNeeded() {
    if (this.wasLocked) { return; }
    this.wasLocked = true;
    this.cycleSec = 0;
    this.preloadFrames();
    if (this.engine) {
      this.engine.setPausedState(true);
    }
  }

  /**
   * Transitions from Portrait Lock into the Pause Main Menu upon returning to Landscape mode.
   * @returns {void}
   */
  handoffToPauseMenu() {
    this.wasLocked = false;
    if (!this.engine) { return; }
    if (this.engine.pausePopup && !this.engine.pausePopup.isOpen) {
      this.engine.pausePopup.openPopup();
    } else {
      this.engine.setPausedState(true);
    }
  }

  /**
   * Advances the 24-FPS 58-frame loop: approach 1..29, 1s wink hold on 29, tail-away exit 30..58.
   * @param {number} dtSec - Frame delta in seconds.
   * @returns {void}
   */
  stepSequenceAnimation(dtSec) {
    if (this.engine && this.engine.isMotionReduced()) {
      this.applyFrame(PortraitLockController.WINK_FRAME);
      return;
    }
    const step = Math.max(0, Math.min(dtSec || 0.016, 0.05));
    const totalSec = PortraitLockController.ENTRY_PLAY_SEC + PortraitLockController.HOLD_SEC + PortraitLockController.EXIT_PLAY_SEC;
    this.cycleSec = (this.cycleSec + step) % totalSec;
    this.applyFrame(this.computeFrameIndex(this.cycleSec));
  }

  /**
   * Resolves the 1-based frame index in [1, 58] for the current cycle timestamp.
   * @param {number} sec - Elapsed loop time in seconds.
   * @returns {number} Active 1-based frame index.
   */
  computeFrameIndex(sec) {
    const entryEnd = PortraitLockController.ENTRY_PLAY_SEC;
    const holdEnd = entryEnd + PortraitLockController.HOLD_SEC;
    if (sec < entryEnd) {
      return Math.min(PortraitLockController.WINK_FRAME, Math.floor(sec * PortraitLockController.FRAME_FPS) + 1);
    }
    if (sec < holdEnd) { return PortraitLockController.WINK_FRAME; }
    const exitIdx = PortraitLockController.WINK_FRAME + 1 + Math.floor((sec - holdEnd) * PortraitLockController.FRAME_FPS);
    return Math.min(PortraitLockController.FRAME_COUNT, exitIdx);
  }

  /**
   * Forwards the resolved PNG sequence path to the uiLogic.js DOM presentation bridge.
   * @param {number} frame - Active 1-based frame number in [1, 58].
   * @returns {void}
   */
  applyFrame(frame) {
    this.currentFrame = frame;
    const src = "assets/ui/portrait-lock/anim/" + frame + ".png";
    renderPortraitLockFrameDom(src);
  }
}
