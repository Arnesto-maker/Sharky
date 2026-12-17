window.gameEngine = null;

/**
 * Bootstraps persisted data settings, normalized controller, light reef world, and OOP GameEngine.
 * @returns {void}
 */
function initGame() {
  initAppSettings();
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    return;
  }
  const controller = new Controller(canvas);
  const world = new World(canvas);
  window.gameEngine = new GameEngine(canvas, controller, world);
  window.gameEngine.pausePopup.initControls();
}
