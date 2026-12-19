/**
 * Touch adapter and knob view for the 360-degree joystick: writes to Controller and mirrors its single source.
 */
class VirtualJoystick {
  padElement = null;
  controller = null;
  activePointerId = null;
  dx = 0;
  dy = 0;
  strength = 0;
  active = false;
  maxRadiusPx = 44;
  deadzoneRatio = 0.14;

  /**
   * Optionally binds the joystick to the hud-touch-joystick DOM element and central Controller.
   * @param {HTMLElement|null} [padElement=null] - Outer joystick pad element.
   * @param {Controller|null} [controller=null] - Central single-source-of-truth instance.
   */
  constructor(padElement = null, controller = null) {
    this.padElement = padElement;
    this.controller = controller;
    this.bindPadEvents();
  }

  /**
   * Wires pointer handlers directly via element properties without addEventListener.
   * @returns {void}
   */
  bindPadEvents() {
    if (!this.padElement) { return; }
    this.padElement.onpointerdown = this.handlePointerDown.bind(this);
    this.padElement.onpointermove = this.handlePointerMove.bind(this);
    this.padElement.onpointerup = this.handlePointerUp.bind(this);
    this.padElement.onpointercancel = this.handlePointerUp.bind(this);
  }

  /**
   * Activates the 360-degree joystick on left-thumb press and blocks canvas bubbling.
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  handlePointerDown(event) {
    if (!event) { return; }
    if (typeof event.stopPropagation === "function") { event.stopPropagation(); }
    if (typeof unlockBackgroundMusic === "function") { unlockBackgroundMusic(); }
    this.activePointerId = event.pointerId;
    if (this.padElement && typeof this.padElement.setPointerCapture === "function") {
      this.padElement.setPointerCapture(event.pointerId);
    }
    this.updateFromClientPoint(event.clientX, event.clientY);
  }

  /**
   * Updates the direction vector and knob position while dragging the thumb.
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  handlePointerMove(event) {
    if (!event || this.activePointerId !== event.pointerId) { return; }
    if (typeof event.stopPropagation === "function") { event.stopPropagation(); }
    this.updateFromClientPoint(event.clientX, event.clientY);
  }

  /**
   * Immediately re-centers the joystick to (0, 0) on thumb release or pointer cancel.
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  handlePointerUp(event) {
    if (event && this.activePointerId !== null && event.pointerId !== this.activePointerId) { return; }
    this.reset();
  }

  /**
   * Resets raw touch values and reports the neutral state to the central controller source.
   * @returns {void}
   */
  reset() {
    this.activePointerId = null;
    this.dx = 0;
    this.dy = 0;
    this.strength = 0;
    this.active = false;
    if (this.controller) { this.controller.setTouchVector(0, 0, 0, false); return; }
    this.syncKnobFromVector(0, 0, 0, false);
  }

  /**
   * Computes the effective deflection radius of the joystick pad in CSS pixels.
   * @returns {number} Active maximum radius in CSS pixels.
   */
  getEffectiveRadius() {
    if (this.padElement && typeof this.padElement.getBoundingClientRect === "function") {
      const rect = this.padElement.getBoundingClientRect();
      if (rect && rect.width > 0) {
        return Math.max(24, Math.min(this.maxRadiusPx, rect.width * 0.36));
      }
    }
    return this.maxRadiusPx;
  }

  /**
   * Computes the normalized 360-degree unit vector and smoothed strength from client coordinates.
   * @param {number} clientX - Viewport X coordinate.
   * @param {number} clientY - Viewport Y coordinate.
   * @returns {void}
   */
  updateFromClientPoint(clientX, clientY) {
    if (!this.padElement || typeof this.padElement.getBoundingClientRect !== "function") { return; }
    const rect = this.padElement.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) { return; }
    const ox = clientX - (rect.left + rect.width * 0.5);
    const oy = clientY - (rect.top + rect.height * 0.5);
    this.applyOffsetVector(ox, oy, this.getEffectiveRadius());
  }

  /**
   * Clamps thumb offset to the max radius and feeds the central controller source.
   * @param {number} ox - Horizontal distance from pad center.
   * @param {number} oy - Vertical distance from pad center.
   * @param {number} radius - Maximum deflection radius in CSS pixels.
   * @returns {void}
   */
  applyOffsetVector(ox, oy, radius) {
    const dist = Math.hypot(ox, oy);
    const ratio = Math.min(dist, radius) / radius;
    if (dist <= 0.001 || ratio <= this.deadzoneRatio) { this.applyDeadzoneState(ox * 0.5, oy * 0.5); return; }
    let sens = 1;
    if (typeof getMouseSensitivityRatio === "function") { sens = getMouseSensitivityRatio(); }
    this.dx = ox / dist; this.dy = oy / dist;
    this.strength = Math.min(1, ((ratio - this.deadzoneRatio) / (1 - this.deadzoneRatio)) * sens);
    this.active = true;
    if (this.controller) { this.controller.setTouchVector(this.dx, this.dy, this.strength, true); return; }
    this.syncKnobFromVector(this.dx, this.dy, this.strength, true);
  }

  /**
   * Keeps the direction vector neutral inside the deadzone with subtle knob feedback.
   * @param {number} kx - Damped knob offset X.
   * @param {number} ky - Damped knob offset Y.
   * @returns {void}
   */
  applyDeadzoneState(kx, ky) {
    this.dx = 0; this.dy = 0; this.strength = 0; this.active = false;
    if (this.controller) { this.controller.setTouchVector(0, 0, 0, false); }
    if (typeof renderJoystickKnobDom === "function") { renderJoystickKnobDom(kx, ky, true); }
  }

  /**
   * Projects the canonical controller direction vector (keyboard, touch, or pointer) onto the knob.
   * @param {number} dx - Normalized X direction in [-1, 1].
   * @param {number} dy - Normalized Y direction in [-1, 1].
   * @param {number} strength - Active strength in [0, 1].
   * @param {boolean} active - True while any input source is actively steering.
   * @returns {void}
   */
  syncKnobFromVector(dx, dy, strength, active) {
    const mag = Math.max(0, Math.min(1, strength)) * this.getEffectiveRadius();
    if (typeof renderJoystickKnobDom === "function") {
      renderJoystickKnobDom(dx * mag, dy * mag, Boolean(active));
    }
  }

  /**
   * Returns the current normalized direction descriptor for Controller.getNormalizedDirection.
   * @returns {{dx: number, dy: number, strength: number, active: boolean}} Normalized direction vector.
   */
  getDirection() {
    return { dx: this.dx, dy: this.dy, strength: this.strength, active: this.active };
  }
}
