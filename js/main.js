window.gameEngine = null;

/**
 * Verifies once at boot that the canvas, core OOP classes, and app DOM bridges exist.
 * @param {HTMLCanvasElement|null} canvas - Target game canvas element.
 * @returns {boolean} True when the boot contract is satisfied.
 */
function assertGameBootContract(canvas) {
  const hasCore = typeof AudioManager === "function" && typeof Controller === "function" && typeof World === "function" && typeof GameEngine === "function" && typeof Stage2AbyssBuilder === "function" && typeof PlotSectionController === "function" && typeof BossMosasaurusStages === "function" && typeof Projectile === "function" && typeof AssetBatchLoader === "function";
  const hasDom = typeof renderTextById === "function" && typeof setElementVisibilityDom === "function" && typeof setElementClassStateDom === "function";
  return Boolean(canvas && canvas.getContext && hasCore && hasDom);
}

/**
 * Registers and decodes high-priority HUD emblems and bubble icons before World assets.
 * @returns {void}
 */
function preloadPriorityAssets() {
  BossMosasaurusStages.preloadBossEmblemsEarly();
  Projectile.preloadSprites();
  Stage2AbyssBuilder.preloadAllStage2Assets();
}

/**
 * Bootstraps default catcher bridge, settings, controller, world, and OOP GameEngine.
 * @returns {void}
 */
function initGame() {
  initDefaultCatcherBridge("engine", "catcher/catcher.html");
  initAppSettings();
  const canvas = document.getElementById("game-canvas");
  if (!assertGameBootContract(canvas)) { showDefaultCatcher("boot", "engine"); return; }
  const audioManager = new AudioManager();
  preloadPriorityAssets();
  const controller = new Controller(canvas);
  const world = new World({ width: 2048, height: 1280 });
  window.gameEngine = new GameEngine(canvas, controller, world, audioManager);
  window.gameEngine.pausePopup.initControls();
  bindAutoPauseFocusDom();
}
