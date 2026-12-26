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
  bossPeek = false;
  modeKey = 0;
  pointerActive = false;
  pointerX = 0; pointerY = 0;
  lastOriginX = 1024; lastOriginY = 640;
  touchDx = 0;
  touchDy = 0;
  touchStrength = 0;
  touchActive = false;
  moveX = 0;
  moveY = 0;
  moveStrength = 0;
  moveActive = false;
  activeSource = "none";
  actionPulses = { dash: false, finSlap: false, range: false, cycleMode: false };
  deadzoneRadius = 18; arrivalRadius = 140; virtualJoystick = null;

  /**
   * Initializes keyboard, canvas pointer, and 360-degree touch joystick inputs without addEventListener.
   * @param {HTMLCanvasElement|null} [canvasElement=null] - Target canvas for 360-degree pointer steering.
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
   * Binds the optional 360-degree touch joystick to the hud-touch-joystick DOM element.
   * @returns {void}
   */
  initVirtualJoystick() {
    if (typeof VirtualJoystick !== "function" || typeof document === "undefined") { return; }
    const pad = document.getElementById("hud-touch-joystick");
    if (pad) { this.virtualJoystick = new VirtualJoystick(pad, this); }
  }

  /**
   * Binds pointer down, move, up, and cancel handlers onto the canvas element.
   * @returns {void}
   */
  bindPointerEvents() {
    if (!this.canvasElement) { return; }
    this.canvasElement.onpointerdown = this.handlePointerDown.bind(this);
    this.canvasElement.onpointermove = this.handlePointerMove.bind(this);
    this.canvasElement.onpointerup = this.handlePointerUp.bind(this);
    this.canvasElement.onpointercancel = this.handlePointerUp.bind(this);
    this.canvasElement.onpointerleave = this.handlePointerUp.bind(this);
  }

  /**
   * Clears all held directional, touch, pointer, and action pulse states and centers the knob.
   * @returns {void}
   */
  resetStates() {
    this.left = false; this.right = false; this.up = false; this.down = false;
    this.dash = false; this.finSlap = false; this.range = false; this.cycleMode = false;
    this.bossPeek = false;
    this.modeKey = 0; this.pointerActive = false;
    this.touchDx = 0; this.touchDy = 0; this.touchStrength = 0; this.touchActive = false;
    this.actionPulses = { dash: false, finSlap: false, range: false, cycleMode: false };
    if (this.virtualJoystick) { this.virtualJoystick.activePointerId = null; }
    if (typeof releaseBossPeekDom === "function") { releaseBossPeekDom(); }
    this.syncMoveSource();
  }

  /**
   * Applies the normalized touch joystick vector to the canonical single source of truth.
   * @param {number} dx - Normalized touch X direction.
   * @param {number} dy - Normalized touch Y direction.
   * @param {number} strength - Touch strength in [0, 1].
   * @param {boolean} active - True while the thumb is steering outside the deadzone.
   * @returns {void}
   */
  setTouchVector(dx, dy, strength, active) {
    this.touchDx = dx; this.touchDy = dy;
    this.touchStrength = strength; this.touchActive = Boolean(active);
    this.syncMoveSource();
  }

  /**
   * Queues an edge-triggered one-shot action pulse (touch/HUD button) in the single source of truth.
   * @param {string} action - Action key ("dash", "finSlap", "range", or "cycleMode").
   * @returns {void}
   */
  pulseAction(action) {
    if (Object.prototype.hasOwnProperty.call(this.actionPulses, action)) {
      this.actionPulses[action] = true;
    }
  }

  /**
   * Consumes a pending one-shot action pulse exactly once per simulation tick.
   * @param {string} action - Action key ("dash", "finSlap", "range", or "cycleMode").
   * @returns {boolean} True when a pending pulse was consumed.
   */
  consumeAction(action) {
    if (!this.actionPulses[action]) { return false; }
    this.actionPulses[action] = false;
    return true;
  }

  /**
   * Checks whether the canonical movement source or pointer steering is currently active.
   * @returns {boolean} True when any movement input is active.
   */
  isMoving() {
    return this.moveActive || this.left || this.right || this.up || this.down || this.touchActive || this.pointerActive;
  }

  /**
   * Checks whether Mouse-as-Knob mode is active (Mouse Mode ON with cursor OFF or fullscreen active).
   * @returns {boolean} True when the mouse steers directly as a 360-degree knob on the canvas.
   */
  isMouseKnobMode() {
    if (typeof isMouseModeEnabled !== "function" || !isMouseModeEnabled()) { return false; }
    if (typeof isFullscreenActiveDom === "function" && isFullscreenActiveDom()) { return true; }
    return typeof isMouseCursorEnabled === "function" && !isMouseCursorEnabled();
  }

  /**
   * Checks whether a canvas pointer event may steer (mouse only in Mouse-as-Knob mode, touch always).
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {boolean} True when the canvas pointer is allowed to steer.
   */
  isPointerInputAllowed(event) {
    if (event && event.pointerType === "mouse") { return this.isMouseKnobMode(); }
    return true;
  }

  /**
   * Activates 360-degree pointer steering on touch or Mouse-as-Knob canvas press.
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  handlePointerDown(event) {
    if (typeof unlockBackgroundMusic === "function") { unlockBackgroundMusic(); }
    if (!this.isPointerInputAllowed(event)) { return; }
    this.pointerActive = true;
    this.updatePointerPosition(event);
  }

  /**
   * Updates 360-degree pointer target (activates live on mouse hover when Mouse-as-Knob is active).
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  handlePointerMove(event) {
    if (!this.isPointerInputAllowed(event)) { return; }
    if (event && event.pointerType === "mouse" && this.isMouseKnobMode()) { this.pointerActive = true; }
    if (!this.pointerActive) { return; }
    this.updatePointerPosition(event);
    this.syncMoveSource(this.lastOriginX, this.lastOriginY);
  }

  /**
   * Releases 360-degree pointer steering on pointer release or cancel.
   * @returns {void}
   */
  handlePointerUp() {
    this.pointerActive = false;
    this.syncMoveSource();
  }

  /**
   * Maps viewport client pointer coordinates to 2048x1280 design canvas coordinates.
   * @param {PointerEvent} event - Browser pointer event.
   * @returns {void}
   */
  updatePointerPosition(event) {
    if (!this.canvasElement || typeof this.canvasElement.getBoundingClientRect !== "function") { return; }
    const rect = this.canvasElement.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) { return; }
    this.pointerX = ((event.clientX - rect.left) / rect.width) * this.canvasElement.width;
    this.pointerY = ((event.clientY - rect.top) / rect.height) * this.canvasElement.height;
  }

  /**
   * Returns a normalized unit vector (|d| = 1) and full strength from 4-way keyboard state.
   * @returns {{dx: number, dy: number, strength: number, active: boolean}} Normalized keyboard direction.
   */
  getKeyboardDirection() {
    let rawX = 0; let rawY = 0;
    if (this.right) { rawX += 1; } if (this.left) { rawX -= 1; }
    if (this.down) { rawY += 1; } if (this.up) { rawY -= 1; }
    const len = Math.hypot(rawX, rawY);
    if (len === 0) { return { dx: 0, dy: 0, strength: 0, active: false }; }
    return { dx: rawX / len, dy: rawY / len, strength: 1, active: true };
  }

  /**
   * Computes C1-smooth arrival strength in [0, 1] between deadzoneRadius and arrivalRadius.
   * @param {number} dist - Distance in pixels from origin to pointer.
   * @returns {number} Smooth throttle strength in [0, 1].
   */
  computeArrivalStrength(dist) {
    let sens = 1;
    if (typeof getMouseSensitivityRatio === "function") { sens = getMouseSensitivityRatio(); }
    const span = (this.arrivalRadius - this.deadzoneRadius) / Math.max(0.25, sens);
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
    if (!this.pointerActive) { return { dx: 0, dy: 0, strength: 0, active: false }; }
    const dx = this.pointerX - originX; const dy = this.pointerY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist <= this.deadzoneRadius) { return { dx: 0, dy: 0, strength: 0, active: false }; }
    return { dx: dx / dist, dy: dy / dist, strength: this.computeArrivalStrength(dist), active: true };
  }

  /**
   * Resolves keyboard, touch joystick, and canvas pointer into a single source of truth and syncs the knob.
   * @param {number|null} [originX=null] - Optional canvas origin X coordinate for pointer steering.
   * @param {number|null} [originY=null] - Optional canvas origin Y coordinate for pointer steering.
   * @returns {{dx: number, dy: number, strength: number, active: boolean, source: string}} Canonical vector.
   */
  syncMoveSource(originX = null, originY = null) {
    if (originX !== null && originY !== null) { this.lastOriginX = originX; this.lastOriginY = originY; }
    const resolved = this.resolveCanonicalVector(originX, originY);
    this.moveX = resolved.dx; this.moveY = resolved.dy;
    this.moveStrength = resolved.strength; this.moveActive = resolved.active;
    this.activeSource = resolved.source;
    if (this.virtualJoystick) { this.virtualJoystick.syncKnobFromVector(this.moveX, this.moveY, this.moveStrength, this.moveActive); }
    return resolved;
  }

  /**
   * Determines the active unit vector by priority (keyboard -> touch -> pointer -> neutral).
   * @param {number|null} originX - Optional canvas origin X coordinate.
   * @param {number|null} originY - Optional canvas origin Y coordinate.
   * @returns {{dx: number, dy: number, strength: number, active: boolean, source: string}} Resolved vector.
   */
  resolveCanonicalVector(originX, originY) {
    const keyDir = this.getKeyboardDirection();
    if (keyDir.active) { return { dx: keyDir.dx, dy: keyDir.dy, strength: keyDir.strength, active: true, source: "keyboard" }; }
    if (this.touchActive) { return { dx: this.touchDx, dy: this.touchDy, strength: this.touchStrength, active: true, source: "touch" }; }
    if (this.pointerActive) {
      let ox = this.lastOriginX; let oy = this.lastOriginY;
      if (originX !== null && originY !== null) { ox = originX; oy = originY; }
      const pDir = this.getPointerDirection(ox, oy);
      if (pDir.active) { return { dx: pDir.dx, dy: pDir.dy, strength: pDir.strength, active: true, source: "pointer" }; }
    }
    return { dx: 0, dy: 0, strength: 0, active: false, source: "none" };
  }

  /**
   * Resolves normalized unit direction (|d| = 1) through the canonical Single Source of Truth.
   * @param {number} originX - Origin X coordinate in canvas space.
   * @param {number} originY - Origin Y coordinate in canvas space.
   * @returns {{dx: number, dy: number, strength: number, active: boolean, source: string}} Active unit direction vector.
   */
  getNormalizedDirection(originX, originY) {
    return this.syncMoveSource(originX, originY);
  }

  /**
   * Forwards keydown events to the active pause overlay bridge when registered.
   * @param {KeyboardEvent} event - Browser keyboard event.
   * @returns {boolean} True when key was consumed by the overlay.
   */
  dispatchOverlayKey(event) {
    if (typeof window !== "undefined" && window.gameEngine && window.gameEngine.assetLoader && window.gameEngine.assetLoader.handleKeyDown(event)) { return true; }
    if (typeof window !== "undefined" && window.gameEngine && window.gameEngine.bossDossier && window.gameEngine.bossDossier.handleKeyDown(event)) { return true; }
    if (typeof handlePauseOverlayKey === "function") { return handlePauseOverlayKey(event); }
    return false;
  }

  /**
   * Handles keydown events for overlays, swim direction, and combat skills (Q/Shift, Space, E, 1/2/3).
   * @param {KeyboardEvent} event - Browser keyboard event.
   * @returns {void}
   */
  handleKeyDown(event) {
    if (typeof unlockBackgroundMusic === "function") { unlockBackgroundMusic(); }
    if (this.dispatchOverlayKey(event)) { return; }
    this.setDirectionKey(event.code, true);
    this.setCombatKey(event, true);
  }

  /**
   * Handles keyup events to release held movement and combat keys.
   * @param {KeyboardEvent} event - Browser keyboard event.
   * @returns {void}
   */
  handleKeyUp(event) {
    this.setDirectionKey(event.code, false);
    this.setCombatKey(event, false);
  }

  /**
   * Checks whether a KeyboardEvent code matches the MAIN or ALT binding for an action.
   * @param {string} action - Action key ("up", "dash", "finSlap", etc.).
   * @param {string} code - Pressed KeyboardEvent code.
   * @returns {boolean} True when the code triggers this action.
   */
  matchesActionKey(action, code) {
    if (typeof getKeyBindingCode !== "function") { return false; }
    return getKeyBindingCode(action, "main") === code || getKeyBindingCode(action, "alt") === code;
  }

  /**
   * Maps customizable combat key bindings (MAIN & ALT) and 1/2/3 mode keys.
   * @param {KeyboardEvent} event - Browser keyboard event.
   * @param {boolean} pressed - True on keydown, false on keyup.
   * @returns {void}
   */
  setCombatKey(event, pressed) {
    const code = event.code;
    if (this.matchesActionKey("dash", code)) { this.dash = pressed; }
    if (this.matchesActionKey("cycleMode", code)) { this.cycleMode = pressed; }
    if (this.matchesActionKey("finSlap", code)) {
      if (pressed && typeof event.preventDefault === "function") { event.preventDefault(); }
      this.finSlap = pressed;
    }
    if (this.matchesActionKey("range", code)) { this.range = pressed; }
    if (this.matchesActionKey("bossStats", code)) { this.setBossPeekKey(pressed); }
    this.setRangeModeKey(code, pressed);
  }

  /**
   * Updates the hold-to-peek boss score/timer state for the bound bossStats key.
   * @param {boolean} pressed - True on keydown, false on keyup.
   * @returns {void}
   */
  setBossPeekKey(pressed) {
    this.bossPeek = Boolean(pressed);
    if (typeof setBossPeekHoldDom === "function") { setBossPeekHoldDom(this.bossPeek); }
  }

  /**
   * Sets the range mode key signal for Digit1 (STUN), Digit2 (POISON), and Digit3 (DEATHLY).
   * @param {string} code - KeyboardEvent code.
   * @param {boolean} pressed - True on keydown, false on keyup.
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
   * Maps custom key bindings and Arrow fallbacks to horizontal and vertical input flags.
   * @param {string} code - KeyboardEvent code string.
   * @param {boolean} pressed - True on keydown, false on keyup.
   * @returns {void}
   */
  setDirectionKey(code, pressed) {
    if (this.matchesActionKey("right", code)) { this.right = pressed; }
    else if (this.matchesActionKey("left", code)) { this.left = pressed; }
    else if (this.matchesActionKey("up", code)) { this.up = pressed; }
    else if (this.matchesActionKey("down", code)) { this.down = pressed; }
    this.syncMoveSource();
  }
}
