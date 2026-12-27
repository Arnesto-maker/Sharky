/**
 * Fixed-timestep 60-FPS game engine composing OOP HUD, popups, audio, haptics, physics, and rendering.
 */
class GameEngine {
  /**
   * Initializes canvas context, design dimensions, composed OOP managers, and starts the loop.
   * @param {HTMLCanvasElement} canvasElement - Target game canvas (2048x1280).
   * @param {Controller} inputController - Normalized input controller.
   * @param {World} world - Active light underwater World instance.
   * @param {AudioManager|null} [audioManager=null] - Optional pre-initialized AudioManager started before World images.
   */
  constructor(canvasElement, inputController, world, audioManager = null) {
    this.canvasElement = canvasElement; this.ctx = canvasElement.getContext("2d", { alpha: false });
    this.designCanvas = { width: 2048, height: 1280 };
    this.viewportManager = new ViewportManager(canvasElement, this.designCanvas);
    this.controller = inputController; this.world = world;
    this.initComponents(audioManager); this.boundRenderLoop = this.renderLoop.bind(this);
    this.initLoopState(); this.assetLoader = new AssetStageLoader(this);
    this.assetLoader.startPreloadGate();
  }

  /**
   * Instantiates composed OOP audio, haptic, HUD, collision, and pause popup components.
   * @param {AudioManager|null} [audioManager=null] - Optional pre-initialized AudioManager.
   * @returns {void}
   */
  initComponents(audioManager = null) {
    this.audioManager = audioManager || new AudioManager();
    this.hapticManager = new HapticManager();
    this.hud = new PlayerHud();
    this.collisionManager = new CollisionManager(2, this.hud, this.audioManager, this.hapticManager);
    this.combatManager = new CombatManager(this.world, this.hud, this.audioManager, this.hapticManager);
    this.creatureMatrix = new CreatureCollisionMatrix();
    this.creatureStatus = new CreatureStatusSystem(this.creatureMatrix, this.audioManager, this.hapticManager, this.combatManager);
    this.combatManager.creatureStatus = this.creatureStatus;
    this.initPopups();
  }

  /**
   * Initializes composed pause, boss HUD, unified hub, market, skill, and debug components.
   * @returns {void}
   */
  initPopups() {
    this.pausePopup = new PausePopup(this);
    this.portraitLock = new PortraitLockController(this);
    this.marketPopup = new MarketPopup(this);
    this.skillPopup = new SkillUpgradePopup(this);
    this.hubPopup = new UnifiedHubPopup(this, this.marketPopup, this.skillPopup);
    this.bossHud = new BossHud();
    this.bossCutscene = new BossIntroCutscene(this); this.bossHud.cutscene = this.bossCutscene;
    this.bossDossier = new BossDossierPopup(this);
    this.targetArrowRenderer = new TargetArrowRenderer();
    this.debugPanel = new DebugPanel(this); this.plotSection = new PlotSectionController(this);
    this.wasInSunbeam = false;
  }

  /**
   * Initializes fixed-timestep accumulator and loop timing flags.
   * @returns {void}
   */
  initLoopState() {
    this.isPaused = false; this.isRunning = false; this.pausedFrameDrawn = false;
    this.animationFrameId = null; this.lastFrameTime = 0;
    this.fixedDt = 1 / 60; this.accumulatorSec = 0; this.simTimeMs = 0;
    this.dtSec = 1 / 60; this.frameScale = 1;
  }

  /**
   * Releases the engine render and simulation loop once AssetStageLoader completes all stages.
   * @returns {void}
   */
  startEngineLoop() {
    if (this.isRunning) { return; }
    this.isRunning = true; this.lastFrameTime = 0; this.accumulatorSec = 0;
    this.animationFrameId = requestAnimationFrame(this.boundRenderLoop);
  }

  /**
   * Pauses or resumes simulation and resets frame timer, accumulator, and paused-redraw flag.
   * @param {boolean} paused - True to pause simulation.
   * @returns {void}
   */
  setPausedState(paused) {
    this.isPaused = Boolean(paused); this.pausedFrameDrawn = false;
    this.lastFrameTime = 0; this.accumulatorSec = 0;
    if (this.isPaused) { this.controller.resetStates(); }
  }

  /**
   * Central &&-gate verifying active loop state, world, and player before stepping a frame.
   * @returns {boolean} True when renderLoop may advance simulation and draw.
   */
  canRunFrame() {
    return Boolean(this.isRunning && this.world && this.world.character);
  }

  /**
   * Executes one display frame and steps fixed 1/60s simulation ticks.
   * @param {number} timestamp - Frame timestamp in milliseconds.
   * @returns {void}
   */
  renderLoop(timestamp) {
    if (!this.canRunFrame()) { return; }
    this.updateDeltaSeconds(timestamp || performance.now());
    const locked = this.syncPortraitLockState();
    if (!this.isPaused && !locked) { this.advanceFixedSteps(this.world.character); }
    else { this.lastFrameTime = 0; this.accumulatorSec = 0; }
    this.finishRenderFrame();
  }

  /**
   * Delegates portrait orientation lock pause and Landscape Pause-Menu handoff to PortraitLockController.
   * @returns {boolean} True while portrait lock holds simulation paused.
   */
  syncPortraitLockState() {
    const locked = this.isViewportLocked();
    if (this.portraitLock) { return this.portraitLock.syncOrientation(locked, this.dtSec); }
    return locked;
  }

  /**
   * Advances simulation in exact fixed 1/60s increments independent of monitor refresh rate.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  advanceFixedSteps(char) {
    this.accumulatorSec += this.dtSec;
    let steps = 0;
    while (this.accumulatorSec + 1e-9 >= this.fixedDt && steps < 4) {
      this.stepSimulation(char, this.fixedDt);
      this.accumulatorSec = Math.max(0, this.accumulatorSec - this.fixedDt);
      steps += 1;
    }
  }

  /**
   * Checks whether mobile portrait lock pauses simulation via ui.js bridge.
   * @returns {boolean} True when locked.
   */
  isViewportLocked() {
    if (typeof isLandscapeLocked === "function") { return isLandscapeLocked(); }
    return false;
  }

  /**
   * Checks whether reduced-motion preference disables animated flora sway via ui.js bridge.
   * @returns {boolean} True when prefers-reduced-motion is active.
   */
  isMotionReduced() {
    if (typeof isReducedMotionActive === "function") { return isReducedMotionActive(); }
    return false;
  }

  /**
   * Draws active frames (or one frozen frame when paused) and schedules next animation frame.
   * @returns {void}
   */
  finishRenderFrame() {
    if (!this.isRunning) { return; }
    if (!this.isPaused || !this.pausedFrameDrawn) {
      this.drawScene(this.world.character);
      this.pausedFrameDrawn = this.isPaused;
    }
    this.animationFrameId = requestAnimationFrame(this.boundRenderLoop);
  }

  /**
   * Calculates clamped frame delta seconds and 60-FPS scale.
   * @param {number} now - Current timestamp in milliseconds.
   * @returns {void}
   */
  updateDeltaSeconds(now) {
    if (this.lastFrameTime === 0) { this.lastFrameTime = now; }
    const rawSec = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    this.dtSec = Math.max(0, Math.min(rawSec, 0.05));
    if (Math.abs(rawSec - this.fixedDt) < 0.0012) { this.dtSec = this.fixedDt; }
    this.frameScale = this.dtSec * 60;
  }

  /**
   * Captures previous positions and animation phases before stepping fixed simulation state.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  saveSimulationSnapshots(char) {
    char.saveRenderSnapshot();
    char.saveCameraSnapshot();
    if (char.stealth) { char.stealth.saveRenderSnapshot(); }
    this.world.flowField.saveRenderSnapshot();
    this.world.sunbeamLayer.saveRenderSnapshot();
    this.world.particleSystem.saveRenderSnapshot();
    this.world.spawner.saveEnemySnapshots();
    this.hapticManager.saveRenderSnapshot();
  }

  /**
   * Steps flow field, player Euler physics, collisions, particles, camera, and haptics over dtSec.
   * @param {Character} char - Playable Sharkie instance.
   * @param {number} [dtSec=1/60] - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepSimulation(char, dtSec = 1 / 60) {
    if (this.bossCutscene && this.bossCutscene.stepCutscene(char, dtSec)) { return; }
    this.saveSimulationSnapshots(char);
    this.simTimeMs += dtSec * 1000;
    this.world.flowField.update(dtSec); this.world.sunbeamLayer.update(dtSec * 60);
    char.updateCharacter(this.controller, this.world.flowField, this.world.barriers, dtSec);
    this.processDashFeedback(char);
    this.resolveWorldCollisions(char);
    this.processEnvironmentFeedback(char);
    this.updateEnemiesAndParticles(dtSec);
    char.updateCameraControl(this.designCanvas.width, dtSec);
    this.hapticManager.updateKick(dtSec);
    if (this.plotSection) { this.plotSection.update(dtSec); } if (this.debugPanel) { this.debugPanel.syncTelemetry(); }
  }

  /**
   * Advances enemy patrols, creature-vs-creature collision matrix, and ambient particles.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  updateEnemiesAndParticles(dtSec) {
    const enemies = this.world.spawner.getAllEnemies();
    this.world.spawner.updateEnemies(this.world.flowField, this.world.barriers, dtSec, this.isMotionReduced(), this.world.character);
    this.creatureStatus.stepAll(enemies, dtSec, this.world.barriers, this.simTimeMs, this.world.character.cameraX);
    if (this.creatureStatus.stepSharkyCollisions(this.world.character, enemies, dtSec) > 0) {
      this.resolveBarrierCollisions(this.world.character);
    }
    this.combatManager.stepCombat(this.world.character, this.controller, dtSec, this.simTimeMs);
    this.world.spawner.stepLightModeRespawn(this.world.character, this.combatManager.corpses, dtSec);
    if (this.world.character.stealth) { this.world.character.stealth.update(dtSec, this.world, this.bossHud); }
    if (this.bossHud) { this.bossHud.update(dtSec); }
    this.hud.updateProximityFade(this.world.character, enemies, this.combatManager.corpses, this.world.character.cameraX);
    this.world.particleSystem.update(this.world.flowField, this.world.barriers, dtSec);
  }

  /**
   * Emits dash bubble trail, dash SFX, and 14ms material haptic on fresh dash.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  processDashFeedback(char) {
    if (!char.dashTriggered) { return; }
    let dirSign = 1;
    if (char.otherDirection) { dirSign = -1; }
    const cx = char.x + char.width * 0.5;
    const cy = char.y + char.height * 0.52;
    this.world.particleSystem.spawnDashTrail(cx, cy, dirSign);
    this.triggerHapticEvent("dash", dirSign);
    this.audioManager.playSfx("dash");
  }

  /**
   * Resolves barrier AABB bounces and Circle-vs-AABB collectible pickups.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  resolveWorldCollisions(char) {
    this.resolveBarrierCollisions(char);
    this.collisionManager.checkCollectibles(char, this.world.spawner.items);
  }

  /**
   * Delegates Sharkie AABB barrier collision resolution to the composed CollisionManager.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  resolveBarrierCollisions(char) {
    this.collisionManager.resolveBarrierCollisions(char, this.world.barriers, this.world.particleSystem, this.simTimeMs);
  }

  /**
   * Checks surface, sand floor, and active sunbeam entry for haptics, SFX, and particles.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  processEnvironmentFeedback(char) {
    if (char.isDead) { return; }
    const cx = char.x + char.width * 0.5;
    const cy = char.y + char.height * 0.52;
    if (char.touchingSurface && this.triggerHapticEvent("surface", 1)) {
      this.world.particleSystem.spawnSurfaceRipple(cx, this.world.surfaceY);
    }
    if (char.touchingSurface) { this.audioManager.playSurfaceSplash(this.simTimeMs); }
    if (char.touchingFloor && this.triggerHapticEvent("sand", 1)) {
      this.world.particleSystem.spawnSandCloud(cx, this.world.sandLineY);
    }
    if (char.touchingFloor) { this.audioManager.playSandTouch(this.simTimeMs); }
    this.checkSunbeamEntry(char, cx, cy);
  }

  /**
   * Triggers 8ms sunbeam haptic only on fresh shaft entry while Sharkie is actively moving.
   * @param {Character} char - Playable Sharkie instance.
   * @param {number} cx - Sharkie center world X.
   * @param {number} cy - Sharkie center world Y.
   * @returns {void}
   */
  checkSunbeamEntry(char, cx, cy) {
    const inSunbeam = this.world.sunbeamLayer.isPointInSunbeam(cx, cy, char.cameraX);
    const isMoving = this.controller.isMoving() || char.dashTimerSec > 0;
    if (inSunbeam && !this.wasInSunbeam && isMoving) { this.triggerHapticEvent("sunbeam", 1); }
    this.wasInSunbeam = inSunbeam;
  }

  /**
   * Delegates material haptic and camera micro-kick triggering to the composed HapticManager.
   * @param {string} eventType - Material haptic channel key.
   * @param {number} dirX - Horizontal kick direction sign.
   * @param {number} [dirY=1] - Vertical kick direction sign.
   * @returns {boolean} True when haptic event fired.
   */
  triggerHapticEvent(eventType, dirX, dirY = 1) {
    return this.hapticManager.triggerEvent(eventType, this.simTimeMs, dirX, dirY);
  }

  /**
   * Computes sub-frame render interpolation factor alpha in [0, 1] from accumulator remainder.
   * @returns {number} Normalized interpolation factor alpha.
   */
  getRenderAlpha() {
    return Math.max(0, Math.min(1, this.accumulatorSec / this.fixedDt));
  }

  /**
   * Renders all parallax layers, sunbeams, floor, barriers, particles, and Sharkie smoothly.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  drawScene(char) {
    const alpha = this.getRenderAlpha();
    const kick = this.hapticManager.getInterpolatedKick(alpha);
    const camX = char.getInterpolatedCameraX(alpha) + kick.x;
    const waterDrift = this.world.flowField.getInterpolatedWaterDriftX(alpha);
    this.ctx.save();
    this.ctx.translate(0, kick.y);
    this.world.backgroundPackage.drawDeepLayers(this.ctx, camX, waterDrift);
    this.world.sunbeamLayer.drawWithCamera(this.ctx, camX, alpha);
    this.world.backgroundPackage.drawFloorLayer(this.ctx, camX, this.world.flowField, this.world.barriers, alpha, this.isMotionReduced());
    this.drawForegroundWorld(char, camX, alpha);
    this.ctx.restore(); if (this.plotSection) { this.plotSection.drawSectionBanner(this.ctx); }
    this.targetArrowRenderer.drawTargetArrows(this.ctx, char, this.world.spawner, this.combatManager.corpses, camX, alpha, this.simTimeMs, this.isMotionReduced());
  }

  /**
   * Draws all viewport-visible barriers in camera-translated foreground space.
   * @param {number} camX - Subpixel camera X offset with micro-kick.
   * @returns {void}
   */
  drawVisibleBarriers(camX) {
    for (let i = 0; i < this.world.barriers.length; i++) {
      const b = this.world.barriers[i];
      if (b.x + camX + b.width > 0 && b.x + camX < this.designCanvas.width) { b.draw(this.ctx); }
    }
  }

  /**
   * Renders Sharky with synchronized shock or poison jitter when afflicted.
   * @param {Character} char - Playable Sharkie instance.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawSharkyLayer(char, alpha) {
    if (char.stealth) { char.stealth.setRenderAlpha(alpha); }
    if (!char.isStunned() && !char.isPoisoned()) {
      char.drawInterpolated(this.ctx, alpha);
      return;
    }
    const j = CustomElectroPoisonVfx.computeSharkyJitter(char, this.creatureStatus.getInterpolatedAnimSec(alpha));
    this.ctx.save();
    this.ctx.translate(j.jx, j.jy);
    char.drawInterpolated(this.ctx, alpha);
    this.ctx.restore();
  }

  /**
   * Renders visible barriers, culled interpolated particles, enemies, VFX, and Sharkie.
   * @param {Character} char - Playable Sharkie instance.
   * @param {number} camX - Subpixel camera X offset with micro-kick.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawForegroundWorld(char, camX, alpha) {
    this.ctx.save();
    this.ctx.translate(camX, 0);
    this.drawVisibleBarriers(camX);
    this.world.particleSystem.drawInterpolated(this.ctx, alpha, camX);
    this.world.spawner.drawEnemies(this.ctx, camX, alpha);
    this.combatManager.drawCombatLayer(this.ctx, camX, alpha);
    if (this.bossCutscene) { this.bossCutscene.drawBossAndDebris(this.ctx, alpha, camX); }
    this.drawSharkyLayer(char, alpha);
    this.creatureStatus.drawVfx(this.ctx, camX, this.world.spawner.getAllEnemies(), alpha, char);
    if (this.debugPanel) { this.debugPanel.drawHitboxOverlay(this.ctx); }
    this.ctx.restore();
  }
}
