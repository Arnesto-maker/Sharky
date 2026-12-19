/**
 * Ergonomischer 360-Grad-Virtual-Joystick für den linken Daumen auf Touch-Geräten (ohne addEventListener).
 */
class VirtualJoystick {
  padElement = null;
  activePointerId = null;
  dx = 0;
  dy = 0;
  strength = 0;
  active = false;
  maxRadiusPx = 44;
  deadzoneRatio = 0.14;

  /**
   * Bindet den Joystick optional an das DOM-Element hud-touch-joystick.
   * @param {HTMLElement|null} [padElement=null] - Äußeres Joystick-Pad-Element.
   */
  constructor(padElement = null) {
    this.padElement = padElement;
    this.bindPadEvents();
  }

  /**
   * Verdrahtet Pointer-Handler direkt über Eigenschaften ohne addEventListener.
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
   * Aktiviert den 360-Grad-Joystick beim Aufsetzen des linken Daumens und sperrt Canvas-Bubbling.
   * @param {PointerEvent} event - Browser-Pointer-Ereignis.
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
   * Aktualisiert Richtungsvektor und Knopflage während der Daumen gezogen wird.
   * @param {PointerEvent} event - Browser-Pointer-Ereignis.
   * @returns {void}
   */
  handlePointerMove(event) {
    if (!event || this.activePointerId !== event.pointerId) { return; }
    if (typeof event.stopPropagation === "function") { event.stopPropagation(); }
    this.updateFromClientPoint(event.clientX, event.clientY);
  }

  /**
   * Zentriert den Joystick beim Loslassen oder Abbrechen des Daumens sofort wieder auf (0, 0).
   * @param {PointerEvent} event - Browser-Pointer-Ereignis.
   * @returns {void}
   */
  handlePointerUp(event) {
    if (event && this.activePointerId !== null && event.pointerId !== this.activePointerId) { return; }
    this.reset();
  }

  /**
   * Setzt Vektor, Stärke und visuelle Knob-Position deterministisch auf Ruhestellung zurück.
   * @returns {void}
   */
  reset() {
    this.activePointerId = null;
    this.dx = 0;
    this.dy = 0;
    this.strength = 0;
    this.active = false;
    if (typeof renderJoystickKnobDom === "function") { renderJoystickKnobDom(0, 0, false); }
  }

  /**
   * Berechnet normierten 360-Grad-Einheitsvektor und geglättete Stärke aus Client-Koordinaten.
   * @param {number} clientX - Viewport-X-Koordinate.
   * @param {number} clientY - Viewport-Y-Koordinate.
   * @returns {void}
   */
  updateFromClientPoint(clientX, clientY) {
    if (!this.padElement || typeof this.padElement.getBoundingClientRect !== "function") { return; }
    const rect = this.padElement.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) { return; }
    const ox = clientX - (rect.left + rect.width * 0.5);
    const oy = clientY - (rect.top + rect.height * 0.5);
    const radius = Math.max(24, Math.min(this.maxRadiusPx, rect.width * 0.36));
    this.applyOffsetVector(ox, oy, radius);
  }

  /**
   * Klemmt den Daumen-Versatz auf den Maximalradius und aktualisiert Deadzone sowie Knob-DOM.
   * @param {number} ox - Horizontaler Abstand zur Pad-Mitte.
   * @param {number} oy - Vertikaler Abstand zur Pad-Mitte.
   * @param {number} radius - Maximaler Ausschlagradius in CSS-Pixeln.
   * @returns {void}
   */
  applyOffsetVector(ox, oy, radius) {
    const dist = Math.hypot(ox, oy);
    const clamped = Math.min(dist, radius);
    const ratio = clamped / radius;
    if (dist <= 0.001 || ratio <= this.deadzoneRatio) {
      this.applyDeadzoneState(ox * 0.5, oy * 0.5);
      return;
    }
    this.dx = ox / dist;
    this.dy = oy / dist;
    this.strength = Math.min(1, (ratio - this.deadzoneRatio) / (1 - this.deadzoneRatio));
    this.active = true;
    if (typeof renderJoystickKnobDom === "function") { renderJoystickKnobDom(this.dx * clamped, this.dy * clamped, true); }
  }

  /**
   * Hält den Richtungsvektor innerhalb der Deadzone neutral bei sanfter Knob-Rückmeldung.
   * @param {number} kx - Gedämpfter Knob-Versatz X.
   * @param {number} ky - Gedämpfter Knob-Versatz Y.
   * @returns {void}
   */
  applyDeadzoneState(kx, ky) {
    this.dx = 0; this.dy = 0; this.strength = 0; this.active = false;
    if (typeof renderJoystickKnobDom === "function") { renderJoystickKnobDom(kx, ky, true); }
  }

  /**
   * Liefert den aktuellen normierten Richtungsdeskriptor für Controller.getNormalizedDirection.
   * @returns {{dx: number, dy: number, strength: number, active: boolean}} Normierter Richtungsvektor.
   */
  getDirection() {
    return { dx: this.dx, dy: this.dy, strength: this.strength, active: this.active };
  }
}
