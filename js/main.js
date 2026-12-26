window.gameEngine = null;

/**
 * Bootstraps persisted data settings, normalized controller, light reef world, and OOP GameEngine.
 * @returns {void}
 */
function initGame() {
  initAppSettings();
  const canvas = document.getElementById("game-canvas");
  if (!canvas) { return; }
  const audioManager = new AudioManager();
  const controller = new Controller(canvas);
  const world = new World({ width: 2048, height: 1280 });
  window.gameEngine = new GameEngine(canvas, controller, world, audioManager);
  window.gameEngine.pausePopup.initControls();
  if (typeof bindAutoPauseFocusDom === "function") { bindAutoPauseFocusDom(); }
}
