/**
 * Base overlay popup controller managing visibility and GameEngine pause transitions.
 */
class BaseOverlayPopup {
  engine = null;
  overlayId = "";
  isOpen = false;

  /**
   * Binds the parent GameEngine reference and target overlay DOM ID.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @param {string} overlayId - DOM element ID of the popup backdrop.
   */
  constructor(engine, overlayId) {
    this.engine = engine;
    this.overlayId = overlayId;
    this.isOpen = false;
  }

  /**
   * Displays the overlay element through the ui.js visibility bridge.
   * @returns {void}
   */
  showOverlay() {
    if (this.overlayId && typeof setElementVisibilityDom === "function") {
      setElementVisibilityDom(this.overlayId, true);
    }
  }

  /**
   * Hides the overlay element through the ui.js visibility bridge.
   * @returns {void}
   */
  hideOverlay() {
    if (this.overlayId && typeof setElementVisibilityDom === "function") {
      setElementVisibilityDom(this.overlayId, false);
    }
  }

  /**
   * Marks the popup open, pauses the engine simulation, and displays the overlay.
   * @returns {void}
   */
  pauseAndShow() {
    this.isOpen = true;
    if (this.engine) {
      this.engine.setPausedState(true);
    }
    if (typeof syncMouseModeCursorDom === "function") { syncMouseModeCursorDom(true); }
    this.showOverlay();
  }

  /**
   * Marks the popup closed, resumes the engine with reset timers, and hides the overlay.
   * @returns {void}
   */
  resumeAndHide() {
    this.isOpen = false;
    if (this.engine) {
      this.engine.setPausedState(false);
    }
    if (typeof syncMouseModeCursorDom === "function") { syncMouseModeCursorDom(false); }
    this.hideOverlay();
  }
}
