/**
 * Normalized input controller supporting 4-way keyboard and 360-degree mouse/touch aiming.
 */
class Controller {
  left = false;
  right = false;
  up = false;
  down = false;
  dash = false;
  finSlap = false;
  range = false;
  cycleMode = false;
  modeKey = 0;
  pointerActive = false;
  pointerX = 0;
  pointerY = 0;
  deadzoneRadius = 18;
  arrivalRadius = 140;
  virtualJoystick = null;

  /**
   * Initialisiert Tastatur-, Canvas-Pointer- und 360-Grad-Touch-Joystick-Eingaben ohne addEventListener.
   * @param {HTMLCanvasElement|null} [canvasElement=null] - Ziel-Canvas für 360-Grad-Pointer-Steuerung.
   */
  constructor(canvasElement = null) {
    this.canvasElement = canvasElement;
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    window.onkeydown = this.boundKeyDown;
    window.onkeyup = this.boundKeyUp;
    this.bindPointerEvents();
    this.initVirtualJoystick();
  }

  /**
   * Bindet den optionalen 360-Grad-Touch-Joystick an das DOM-Element hud-touch-joystick.
   * @returns {void}
   */
  initVirtualJoystick() {
    if (typeof VirtualJoystick !== "function" || typeof document === "undefined") { return; }
    const pad = document.getElementById("hud-touch-joystick");
    if (pad) { this.virtualJoystick = new VirtualJoystick(pad); }
  }

  /**
   * Binds pointer down, move, up, and cancel handlers onto the canvas element.
   * @returns {void}
   */
  bindPointerEvents() {
    if (!this.canvasElement) {
      return;
    }
    this.canvasElement.onpointerdown = this.handlePointerDown.bind(this);
    this.canvasElement.onpointermove = this.handlePointerMove.bind(this);
    this.canvasElement.onpointerup = this.handlePointerUp.bind(this);
    this.canvasElement.onpointercancel = this.handlePointerUp.bind(this);
  }

  /**
   * Clears all held directional, pointer, and dash input flags.
   * @returns {void}
   */
  resetStates() {
    this.left = false;
    this.right = false;
    this.up = false;
    this.down = false;
    this.dash = false;
    this.finSlap = false;
    this.range = false;
    this.cycleMode = false;
    this.modeKey = 0;
    this.pointerActive = false;
    if (this.virtualJoystick) { this.virtualJoystick.reset(); }
  }

  /**
   * Checks whether directional keys, virtual joystick, or pointer steering are active.
   * @returns {boolean} True when any movement input is active.
   */
  isMoving() {
    const joy = Boolean(this.virtualJoystick && this.virtualJoystick.active);
    return this.left || this.right || this.up || this.down || this.pointerActive || joy;
  }

  /**
   * Activates 360-degree pointer steering on pointer press and maps coordinates.
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  handlePointerDown(event) {
    if (typeof unlockBackgroundMusic === "function") { unlockBackgroundMusic(); }
    this.pointerActive = true;
    this.updatePointerPosition(event);
  }

  /**
   * Updates 360-degree pointer target while pointer steering is active.
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  handlePointerMove(event) {
    if (!this.pointerActive) {
      return;
    }
    this.updatePointerPosition(event);
  }

  /**
   * Releases 360-degree pointer steering on pointer release or cancel.
   * @returns {void}
   */
  handlePointerUp() {
    this.pointerActive = false;
  }

  /**
   * Maps viewport client pointer coordinates to 2048x1280 design canvas coordinates.
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  updatePointerPosition(event) {
    if (!this.canvasElement || typeof this.canvasElement.getBoundingClientRect !== "function") {
      return;
    }
    const rect = this.canvasElement.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return;
    }
    this.pointerX = ((event.clientX - rect.left) / rect.width) * this.canvasElement.width;
    this.pointerY = ((event.clientY - rect.top) / rect.height) * this.canvasElement.height;
  }

  /**
   * Returns a normalized unit vector (|d| = 1) and full strength from 4-way keyboard state.
   * @returns {{dx: number, dy: number, strength: number, active: boolean}} Normalized keyboard direction.
   */
  getKeyboardDirection() {
    let rawX = 0;
    let rawY = 0;
    if (this.right) { rawX += 1; }
    if (this.left) { rawX -= 1; }
    if (this.down) { rawY += 1; }
    if (this.up) { rawY -= 1; }
    const len = Math.hypot(rawX, rawY);
    if (len === 0) {
      return { dx: 0, dy: 0, strength: 0, active: false };
    }
    return { dx: rawX / len, dy: rawY / len, strength: 1, active: true };
  }

  /**
   * Computes C1-smooth arrival strength in [0, 1] between deadzoneRadius and arrivalRadius.
   * @param {number} dist - Distance in pixels from origin to pointer.
   * @returns {number} Smooth throttle strength in [0, 1].
   */
  computeArrivalStrength(dist) {
    const span = this.arrivalRadius - this.deadzoneRadius;
    const u = Math.max(0, Math.min(1, (dist - this.deadzoneRadius) / span));
    return u * u * (3 - 2 * u);
  }

  /**
   * Returns a normalized 360-degree unit vector (|d| = 1) and C1 arrival strength toward pointer.
   * @param {number} originX - Origin X coordinate in canvas space.
   * @param {number} originY - Origin Y coordinate in canvas space.
   * @returns {{dx: number, dy: number, strength: number, active: boolean}} Normalized pointer direction.
   */
  getPointerDirection(originX, originY) {
    if (!this.pointerActive) {
      return { dx: 0, dy: 0, strength: 0, active: false };
    }
    const dx = this.pointerX - originX;
    const dy = this.pointerY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist <= this.deadzoneRadius) {
      return { dx: 0, dy: 0, strength: 0, active: false };
    }
    return { dx: dx / dist, dy: dy / dist, strength: this.computeArrivalStrength(dist), active: true };
  }

  /**
   * Resolves normalized unit direction (|d| = 1) preferring keyboard, then 360-degree pointer.
   * @param {number} originX - Origin X coordinate in canvas space.
   * @param {number} originY - Origin Y coordinate in canvas space.
   * @returns {{dx: number, dy: number, active: boolean}} Active unit direction vector.
   */
  getNormalizedDirection(originX, originY) {
    const keyDir = this.getKeyboardDirection();
    if (keyDir.active) { return keyDir; }
    if (this.virtualJoystick && this.virtualJoystick.active) {
      return this.virtualJoystick.getDirection();
    }
    return this.getPointerDirection(originX, originY);
  }

  /**
   * Forwards keydown events to the active pause overlay bridge when registered.
   * @param {KeyboardEvent} event - Browser keyboard event.
   * @returns {boolean} True when key was consumed by the overlay.
   */
  dispatchOverlayKey(event) {
    if (typeof handlePauseOverlayKey === "function") {
      return handlePauseOverlayKey(event);
    }
    return false;
  }

  /**
   * Verarbeitet Keydown-Ereignisse für Overlays, Schwimmrichtung und Kampf-Skills (Q/Shift, Space, E, 1/2/3).
   * @param {KeyboardEvent} event - Browser-Tastaturereignis.
   * @returns {void}
   */
  handleKeyDown(event) {
    if (typeof unlockBackgroundMusic === "function") { unlockBackgroundMusic(); }
    if (this.dispatchOverlayKey(event)) { return; }
    this.setDirectionKey(event.code, true);
    this.setCombatKey(event, true);
  }

  /**
   * Verarbeitet Keyup-Ereignisse zum Freigeben gehaltener Richtungs- und Kampf-Tasten.
   * @param {KeyboardEvent} event - Browser-Tastaturereignis.
   * @returns {void}
   */
  handleKeyUp(event) {
    this.setDirectionKey(event.code, false);
    this.setCombatKey(event, false);
  }

  /**
   * Ordnet Q (DASH), Space (FIN SLAP), E (RANGE), Shift (Projektil-Wechsel) und 1/2/3 zu.
   * @param {KeyboardEvent} event - Browser-Tastaturereignis.
   * @param {boolean} pressed - True bei keydown, false bei keyup.
   * @returns {void}
   */
  setCombatKey(event, pressed) {
    const code = event.code;
    if (code === "KeyQ") { this.dash = pressed; }
    if (code === "ShiftLeft" || code === "ShiftRight") { this.cycleMode = pressed; }
    if (code === "Space") {
      if (pressed && typeof event.preventDefault === "function") { event.preventDefault(); }
      this.finSlap = pressed;
    }
    if (code === "KeyE") { this.range = pressed; }
    this.setRangeModeKey(code, pressed);
  }

  /**
   * Setzt das Modus-Key-Signal für Digit1 (STUN), Digit2 (POISON) und Digit3 (DEATHLY).
   * @param {string} code - KeyboardEvent-Code.
   * @param {boolean} pressed - True bei keydown, false bei keyup.
   * @returns {void}
   */
  setRangeModeKey(code, pressed) {
    if (!pressed) {
      if (code === "Digit1" || code === "Digit2" || code === "Digit3") { this.modeKey = 0; }
      return;
    }
    if (code === "Digit1") { this.modeKey = 1; }
    else if (code === "Digit2") { this.modeKey = 2; }
    else if (code === "Digit3") { this.modeKey = 3; }
  }

  /**
   * Maps Arrow and WASD codes to horizontal and vertical input flags.
   * @param {string} code - KeyboardEvent code string.
   * @param {boolean} pressed - True on keydown, false on keyup.
   * @returns {void}
   */
  setDirectionKey(code, pressed) {
    if (code === "ArrowRight" || code === "KeyD") {
      this.right = pressed;
    } else if (code === "ArrowLeft" || code === "KeyA") {
      this.left = pressed;
    } else if (code === "ArrowUp" || code === "KeyW") {
      this.up = pressed;
    } else if (code === "ArrowDown" || code === "KeyS") {
      this.down = pressed;
    }
  }
}
