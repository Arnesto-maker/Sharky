const MATERIAL_HAPTIC_SPECS = {
  sunbeam: { ms: 8, cooldownMs: 550, ampX: 1.5, ampY: 1.0, durationSec: 0.14, freq: 38 },
  sand: { ms: 10, cooldownMs: 320, ampX: 2.0, ampY: 2.5, durationSec: 0.16, freq: 42 },
  dash: { ms: 14, cooldownMs: 280, ampX: 3.5, ampY: 1.5, durationSec: 0.18, freq: 48 },
  surface: { ms: 16, cooldownMs: 380, ampX: 2.0, ampY: 4.5, durationSec: 0.22, freq: 44 },
  barrier: { ms: 28, cooldownMs: 240, ampX: 7.5, ampY: 4.0, durationSec: 0.28, freq: 56 },
};

const hapticLastTriggerAt = {
  sunbeam: -9999,
  sand: -9999,
  dash: -9999,
  surface: -9999,
  barrier: -9999,
};

/**
 * Resets all material haptic cooldown timestamps.
 * @returns {void}
 */
const resetHapticCooldowns = () => {
  const keys = Object.keys(hapticLastTriggerAt);
  for (let i = 0; i < keys.length; i++) {
    hapticLastTriggerAt[keys[i]] = -9999;
  }
};

/**
 * Triggers Android hardware vibration for the given duration when supported.
 * @param {number} durationMs - Vibration pulse duration in milliseconds.
 * @returns {boolean} True when navigator.vibrate accepted the pulse.
 */
const runDeviceVibration = (durationMs) => {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return false;
  }
  return Boolean(navigator.vibrate(durationMs));
};

/**
 * Checks whether a material haptic event is ready beyond its cooldown window.
 * @param {string} eventType - Material haptic event key.
 * @param {number} nowMs - Current monotonic timestamp in milliseconds.
 * @returns {boolean} True when cooldown has elapsed.
 */
const isHapticCooldownReady = (eventType, nowMs) => {
  const spec = MATERIAL_HAPTIC_SPECS[eventType];
  if (!spec) {
    return false;
  }
  const lastMs = hapticLastTriggerAt[eventType];
  return nowMs - lastMs >= spec.cooldownMs;
};

/**
 * Resolves a directional kick axis scalar preserving explicit 0, -1, and +1 values.
 * @param {number} axisBias - Directional normal or axis sign.
 * @returns {number} Explicit numeric bias or default 1.
 */
const resolveKickAxis = (axisBias) => {
  if (typeof axisBias === "number") {
    return axisBias;
  }
  return 1;
};

/**
 * Builds deterministic camera micro-kick parameters for desktop and iOS fallback.
 * @param {string} eventType - Material haptic event key.
 * @param {Object} spec - Haptic specification entry.
 * @param {number} dirX - Horizontal impulse sign (-1, 0, or 1).
 * @param {number} dirY - Vertical impulse sign (-1, 0, or 1).
 * @returns {Object} Camera micro-kick payload.
 */
const buildCameraKickPayload = (eventType, spec, dirX, dirY) => {
  return {
    eventType: eventType,
    ms: spec.ms,
    ampX: spec.ampX,
    ampY: spec.ampY,
    durationSec: spec.durationSec,
    freq: spec.freq,
    dirX: resolveKickAxis(dirX),
    dirY: resolveKickAxis(dirY),
  };
};

/**
 * Fires a cooldown-protected material haptic event with vibration and camera micro-kick fallback.
 * @param {string} eventType - One of sunbeam, sand, dash, surface, barrier.
 * @param {number} nowMs - Current simulation or performance timestamp in milliseconds.
 * @param {number} [dirX=1] - Optional horizontal bias for camera micro-kick.
 * @param {number} [dirY=1] - Optional vertical bias for camera micro-kick.
 * @returns {Object|null} Camera micro-kick descriptor or null when disabled/on cooldown.
 */
const triggerMaterialHaptic = (eventType, nowMs, dirX = 1, dirY = 1) => {
  if (!isHapticsAllowed() || !isHapticCooldownReady(eventType, nowMs)) {
    return null;
  }
  const spec = MATERIAL_HAPTIC_SPECS[eventType];
  hapticLastTriggerAt[eventType] = nowMs;
  runDeviceVibration(spec.ms);
  if (!isCameraKickAllowed()) {
    return null;
  }
  return buildCameraKickPayload(eventType, spec, dirX, dirY);
};
