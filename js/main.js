window.gameEngine = null;

/**
 * Bootstraps settings, normalized input controller, light underwater world, and the 2048x1280 GameEngine.
 * @returns {void}
 */
function initGame() {
  initAppSettings();
  initHudDefaults();
  preloadCollectSounds();
  initBackgroundMusic();
  initPauseOverlay();
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    return;
  }
  const controller = new Controller(canvas);
  const world = new World(canvas);
  window.gameEngine = new GameEngine(canvas, controller, world);
}
