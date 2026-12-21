/**
 * OOP material haptics and deterministic C1 camera micro-kick manager composed by GameEngine.
 */
class HapticManager {
  specs = {};
  lastTriggerAt = {};
  activeKick = null;
  kickElapsedSec = 0;
  kickOffsetX = 0;
  kickOffsetY = 0;
  prevKickOffsetX = 0;
  prevKickOffsetY = 0;

  /**
   * Initializes material haptic specifications and resets all cooldown timestamps.
   */
  constructor() {
    this.initSpecs();
    this.resetCooldowns();
  }

  /**
   * Populates deterministic vibration and camera micro-kick parameters per material channel.
   * @returns {void}
   */
  initSpecs() {
    this.specs = {
      sunbeam: { ms: 8, cooldownMs: 550, ampX: 1.5, ampY: 1.0, durationSec: 0.14, freq: 38 },
      sand: { ms: 10, cooldownMs: 320, ampX: 2.0, ampY: 2.5, durationSec: 0.16, freq: 42 },
      dash: { ms: 14, cooldownMs: 280, ampX: 3.5, ampY: 1.5, durationSec: 0.18, freq: 48 },
      surface: { ms: 16, cooldownMs: 380, ampX: 2.0, ampY: 4.5, durationSec: 0.22, freq: 44 },
      barrier: { ms: 28, cooldownMs: 240, ampX: 7.5, ampY: 4.0, durationSec: 0.28, freq: 56 },
    };
  }

  /**
   * Resets all material haptic cooldown timestamps and clears any active camera micro-kick.
   * @returns {void}
   */
  resetCooldowns() {
    const keys = Object.keys(this.specs);
    for (let i = 0; i < keys.length; i++) {
      this.lastTriggerAt[keys[i]] = -9999;
    }
    this.clearActiveKick();
    this.prevKickOffsetX = 0;
    this.prevKickOffsetY = 0;
  }

  /**
   * Checks whether a material haptic channel has passed its simulation cooldown window.
   * @param {string} eventType - Material haptic channel key.
   * @param {number} nowMs - Current monotonic simulation timestamp in milliseconds.
   * @returns {boolean} True when ready to trigger.
   */
  isCooldownReady(eventType, nowMs) {
    const spec = this.specs[eventType];
    if (!spec) {
      return false;
    }
    return nowMs - this.lastTriggerAt[eventType] >= spec.cooldownMs;
  }

  /**
   * Preserves explicit 0, -1, and +1 directional kick axis signs with default fallback 1.
   * @param {number} axisBias - Directional normal or axis sign.
   * @returns {number} Resolved numeric axis scalar.
   */
  resolveKickAxis(axisBias) {
    if (typeof axisBias === "number") {
      return axisBias;
    }
    return 1;
  }

  /**
   * Builds a deterministic camera micro-kick descriptor for desktop and iOS fallback.
   * @param {string} eventType - Material haptic channel key.
   * @param {Object} spec - Channel specification entry.
   * @param {number} dirX - Horizontal impulse sign (-1, 0, or 1).
   * @param {number} dirY - Vertical impulse sign (-1, 0, or 1).
   * @returns {Object} Camera micro-kick descriptor.
   */
  buildKickPayload(eventType, spec, dirX, dirY) {
    return {
      eventType: eventType,
      ms: spec.ms,
      ampX: spec.ampX,
      ampY: spec.ampY,
      durationSec: spec.durationSec,
      freq: spec.freq,
      dirX: this.resolveKickAxis(dirX),
      dirY: this.resolveKickAxis(dirY),
    };
  }

  /**
   * Fires a cooldown-protected material haptic pulse and returns a camera micro-kick descriptor.
   * @param {string} eventType - One of sunbeam, sand, dash, surface, or barrier.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @param {number} [dirX=1] - Horizontal impulse sign.
   * @param {number} [dirY=1] - Vertical impulse sign.
   * @returns {Object|null} Camera micro-kick descriptor or null when blocked/on cooldown.
   */
  triggerMaterialHaptic(eventType, nowMs, dirX = 1, dirY = 1) {
    const allowed = typeof isHapticsAllowed !== "function" || isHapticsAllowed();
    if (!allowed || !this.isCooldownReady(eventType, nowMs)) {
      return null;
    }
    const spec = this.specs[eventType];
    this.lastTriggerAt[eventType] = nowMs;
    if (typeof runDeviceVibrationDom === "function") { runDeviceVibrationDom(spec.ms); }
    if (typeof isCameraKickAllowed === "function" && !isCameraKickAllowed()) {
      return null;
    }
    return this.buildKickPayload(eventType, spec, dirX, dirY);
  }

  /**
   * Triggers a haptic event and activates the camera micro-kick envelope when permitted.
   * @param {string} eventType - Material haptic channel key.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @param {number} [dirX=1] - Horizontal impulse sign.
   * @param {number} [dirY=1] - Vertical impulse sign.
   * @returns {boolean} True when haptic event fired.
   */
  triggerEvent(eventType, nowMs, dirX = 1, dirY = 1) {
    const kick = this.triggerMaterialHaptic(eventType, nowMs, dirX, dirY);
    if (!kick) { return false; }
    this.activeKick = kick;
    this.kickElapsedSec = 0;
    return true;
  }

  /**
   * Captures current kick offsets before a fixed simulation step for sub-frame interpolation.
   * @returns {void}
   */
  saveRenderSnapshot() {
    this.prevKickOffsetX = this.kickOffsetX;
    this.prevKickOffsetY = this.kickOffsetY;
  }

  /**
   * Returns linearly interpolated camera micro-kick offsets for C0-smooth high-Hz rendering.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {{x: number, y: number}} Interpolated kick offset in design pixels.
   */
  getInterpolatedKick(alpha = 1) {
    return {
      x: this.prevKickOffsetX + (this.kickOffsetX - this.prevKickOffsetX) * alpha,
      y: this.prevKickOffsetY + (this.kickOffsetY - this.prevKickOffsetY) * alpha,
    };
  }

  /**
   * Clears active camera kick state and zeroes both X and Y kick offsets.
   * @returns {void}
   */
  clearActiveKick() {
    this.activeKick = null;
    this.kickElapsedSec = 0;
    this.kickOffsetX = 0;
    this.kickOffsetY = 0;
  }

  /**
   * Advances deterministic damped sinusoidal camera micro-kick offsets over dtSec.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateKick(dtSec) {
    if (!this.activeKick) {
      this.kickOffsetX = 0;
      this.kickOffsetY = 0;
      return;
    }
    this.kickElapsedSec += dtSec;
    if (this.kickElapsedSec >= this.activeKick.durationSec) {
      this.clearActiveKick();
      return;
    }
    this.computeKickOffsets();
  }

  /**
   * Evaluates C1-continuous sinusoidal camera kick offsets starting and ending at exact 0.
   * @returns {void}
   */
  computeKickOffsets() {
    if (!this.activeKick) { return; }
    const progress = Math.max(0, Math.min(1, this.kickElapsedSec / this.activeKick.durationSec));
    const envelope = Math.sin(progress * Math.PI) * (1 - progress);
    const angle = this.kickElapsedSec * this.activeKick.freq;
    const dirY = this.resolveKickAxis(this.activeKick.dirY);
    this.kickOffsetX = Math.sin(angle) * this.activeKick.ampX * envelope * this.activeKick.dirX;
    this.kickOffsetY = Math.sin(angle * 1.35) * this.activeKick.ampY * envelope * dirY;
  }
}
