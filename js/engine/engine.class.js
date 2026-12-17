/**
 * Fixed-timestep 60-FPS game engine coordinating Euler physics, haptics, and rendering.
 */
class GameEngine {
  /**
   * Initializes canvas context, design dimensions, controller, world, and starts the loop.
   * @param {HTMLCanvasElement} canvasElement - Target game canvas (2048x1280).
   * @param {Controller} inputController - Normalized input controller.
   * @param {World} world - Active light underwater World instance.
   */
  constructor(canvasElement, inputController, world) {
    this.ctx = canvasElement.getContext("2d", { alpha: false });
    this.designCanvas = { width: 2048, height: 1280 };
    this.controller = inputController;
    this.world = world;
    this.collisionManager = new CollisionManager();
    this.boundRenderLoop = this.renderLoop.bind(this);
    this.initLoopState();
    this.initKickState();
    this.animationFrameId = requestAnimationFrame(this.boundRenderLoop);
  }

  /**
   * Initializes fixed-timestep accumulator and loop timing flags.
   * @returns {void}
   */
  initLoopState() {
    this.isPaused = false;
    this.isRunning = true;
    this.animationFrameId = null;
    this.lastFrameTime = 0;
    this.fixedDt = 1 / 60;
    this.accumulatorSec = 0;
    this.simTimeMs = 0;
    this.dtSec = 1 / 60;
    this.frameScale = 1;
  }

  /**
   * Initializes deterministic camera micro-kick fallback state.
   * @returns {void}
   */
  initKickState() {
    this.activeKick = null;
    this.kickElapsedSec = 0;
    this.kickOffsetX = 0;
    this.kickOffsetY = 0;
    this.wasInSunbeam = false;
  }

  /**
   * Pauses or resumes simulation and resets frame timer and accumulator.
   * @param {boolean} paused - True to pause simulation.
   * @returns {void}
   */
  setPausedState(paused) {
    this.isPaused = Boolean(paused);
    this.lastFrameTime = 0;
    this.accumulatorSec = 0;
    if (this.isPaused) {
      this.controller.resetStates();
    }
  }

  /**
   * Executes one display frame and steps fixed 1/60s simulation ticks.
   * @param {number} timestamp - Frame timestamp in milliseconds.
   * @returns {void}
   */
  renderLoop(timestamp) {
    if (!this.isRunning || !this.world) { return; }
    this.updateDeltaSeconds(timestamp || performance.now());
    if (!this.isPaused && !this.isViewportLocked()) {
      this.advanceFixedSteps(this.world.character);
    } else {
      this.lastFrameTime = 0;
      this.accumulatorSec = 0;
    }
    this.finishRenderFrame();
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
   * Checks whether mobile portrait lock pauses simulation.
   * @returns {boolean} True when locked.
   */
  isViewportLocked() {
    if (typeof isLandscapeLocked === "function") {
      return isLandscapeLocked();
    }
    return false;
  }

  /**
   * Checks whether reduced-motion preference disables animated flora sway.
   * @returns {boolean} True when prefers-reduced-motion is active.
   */
  isMotionReduced() {
    if (typeof isReducedMotionActive === "function") {
      return isReducedMotionActive();
    }
    return false;
  }

  /**
   * Draws current frame and schedules next animation frame.
   * @returns {void}
   */
  finishRenderFrame() {
    if (!this.isRunning) { return; }
    this.drawScene(this.world.character);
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
    this.world.flowField.saveRenderSnapshot();
    this.world.sunbeamLayer.saveRenderSnapshot();
    this.world.particleSystem.saveRenderSnapshot();
    this.world.spawner.saveEnemySnapshots();
  }

  /**
   * Steps flow field, player Euler physics, collisions, particles, camera, and haptics over dtSec.
   * @param {Character} char - Playable Sharkie instance.
   * @param {number} [dtSec=1/60] - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepSimulation(char, dtSec = 1 / 60) {
    this.saveSimulationSnapshots(char);
    this.simTimeMs += dtSec * 1000;
    this.world.flowField.update(dtSec);
    this.world.sunbeamLayer.update(dtSec * 60);
    char.updateCharacter(this.controller, this.world.flowField, this.world.barriers, dtSec);
    this.processDashFeedback(char);
    this.resolveWorldCollisions(char);
    this.processEnvironmentFeedback(char);
    this.world.spawner.updateEnemies(this.world.flowField, this.world.barriers, dtSec, this.isMotionReduced());
    this.world.particleSystem.update(this.world.flowField, this.world.barriers, dtSec);
    char.updateCameraControl(this.designCanvas.width, dtSec);
    this.updateCameraKick(dtSec);
  }

  /**
   * Emits dash bubble trail and 14ms material haptic on fresh dash.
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
   * Resolves AABB collisions against all rock barriers.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  resolveBarrierCollisions(char) {
    const barriers = this.world.barriers;
    for (let i = 0; i < barriers.length; i++) {
      this.resolveSingleBarrier(char, barriers[i]);
    }
  }

  /**
   * Tests Sharkie against every hitbox of one barrier.
   * @param {Character} char - Playable Sharkie instance.
   * @param {Barrier} barrier - Target barrier entity.
   * @returns {void}
   */
  resolveSingleBarrier(char, barrier) {
    const boxes = barrier.getHitboxes();
    for (let i = 0; i < boxes.length; i++) {
      const charBox = char.getHitboxBounds();
      if (char.isBoxColliding(charBox, boxes[i])) {
        this.applySeparationBounce(char, charBox, boxes[i]);
      }
    }
  }

  /**
   * Separates Sharkie from colliding hitbox and triggers barrier burst plus 28ms haptic.
   * @param {Character} char - Playable Sharkie instance.
   * @param {Object} charBox - Sharkie world hitbox.
   * @param {Object} wallBox - Barrier world hitbox.
   * @returns {void}
   */
  applySeparationBounce(char, charBox, wallBox) {
    const push = this.computeBoxPush(charBox, wallBox);
    char.x += push.dx;
    char.y += push.dy;
    char.prevX += push.dx;
    char.prevY += push.dy;
    char.applyBarrierBounce(push.nx, push.ny);
    const hitX = char.x + char.width * 0.5;
    const hitY = char.y + char.height * 0.55;
    this.world.particleSystem.spawnBarrierBurst(hitX, hitY, push.nx);
    this.triggerHapticEvent("barrier", push.nx, push.ny);
    if (typeof playBarrierHitSound === "function") { playBarrierHitSound(this.simTimeMs); }
  }

  /**
   * Computes minimum AABB penetration push vector and rebound normal.
   * @param {Object} boxA - Moving entity hitbox.
   * @param {Object} boxB - Static barrier hitbox.
   * @returns {{dx: number, dy: number, nx: number, ny: number}} Separation vector.
   */
  computeBoxPush(boxA, boxB) {
    const lp = boxA.right - boxB.left;
    const rp = boxB.right - boxA.left;
    const tp = boxA.bottom - boxB.top;
    const bp = boxB.bottom - boxA.top;
    if (Math.min(lp, rp) <= Math.min(tp, bp)) {
      if (lp < rp) { return { dx: -lp, dy: 0, nx: -1, ny: 0 }; }
      return { dx: rp, dy: 0, nx: 1, ny: 0 };
    }
    if (tp < bp) { return { dx: 0, dy: -tp, nx: 0, ny: -1 }; }
    return { dx: 0, dy: bp, nx: 0, ny: 1 };
  }

  /**
   * Checks surface, sand floor, and active sunbeam entry for haptics and particles.
   * @param {Character} char - Playable Sharkie instance.
   * @returns {void}
   */
  processEnvironmentFeedback(char) {
    const cx = char.x + char.width * 0.5;
    const cy = char.y + char.height * 0.52;
    if (char.touchingSurface && this.triggerHapticEvent("surface", 1)) {
      this.world.particleSystem.spawnSurfaceRipple(cx, this.world.surfaceY);
    }
    if (char.touchingFloor && this.triggerHapticEvent("sand", 1)) {
      this.world.particleSystem.spawnSandCloud(cx, this.world.sandLineY);
    }
    if (char.touchingFloor && typeof playSandTouchSound === "function") { playSandTouchSound(this.simTimeMs); }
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
    if (inSunbeam && !this.wasInSunbeam && isMoving) {
      this.triggerHapticEvent("sunbeam", 1);
    }
    this.wasInSunbeam = inSunbeam;
  }

  /**
   * Fires haptic bridge event and starts camera micro-kick fallback.
   * @param {string} eventType - Material haptic key.
   * @param {number} dirX - Horizontal kick direction sign.
   * @param {number} [dirY=1] - Vertical kick direction sign.
   * @returns {boolean} True when haptic event fired.
   */
  triggerHapticEvent(eventType, dirX, dirY = 1) {
    if (typeof triggerMaterialHaptic !== "function") { return false; }
    const kick = triggerMaterialHaptic(eventType, this.simTimeMs, dirX, dirY);
    if (!kick) { return false; }
    this.activeKick = kick;
    this.kickElapsedSec = 0;
    return true;
  }

  /**
   * Advances deterministic damped sinusoidal camera micro-kick offsets.
   * @param {number} dtSec - Clamped frame delta in seconds.
   * @returns {void}
   */
  updateCameraKick(dtSec) {
    if (!this.activeKick) {
      this.kickOffsetX = 0; this.kickOffsetY = 0; return;
    }
    this.kickElapsedSec += dtSec;
    if (this.kickElapsedSec >= this.activeKick.durationSec) {
      this.activeKick = null; this.kickOffsetX = 0; this.kickOffsetY = 0; return;
    }
    this.computeCameraKickOffsets();
  }

  /**
   * Evaluates C1-continuous sinusoidal camera kick offsets starting and ending at exact 0.
   * @returns {void}
   */
  computeCameraKickOffsets() {
    const progress = Math.max(0, Math.min(1, this.kickElapsedSec / this.activeKick.durationSec));
    const envelope = Math.sin(progress * Math.PI) * (1 - progress);
    const angle = this.kickElapsedSec * this.activeKick.freq;
    let dirY = 1;
    if (typeof this.activeKick.dirY === "number") { dirY = this.activeKick.dirY; }
    this.kickOffsetX = Math.sin(angle) * this.activeKick.ampX * envelope * this.activeKick.dirX;
    this.kickOffsetY = Math.sin(angle * 1.35) * this.activeKick.ampY * envelope * dirY;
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
    const camX = char.getInterpolatedCameraX(alpha) + this.kickOffsetX;
    const waterDrift = this.world.flowField.getInterpolatedWaterDriftX(alpha);
    this.ctx.save();
    this.ctx.translate(0, this.kickOffsetY);
    this.world.backgroundPackage.drawDeepLayers(this.ctx, camX, waterDrift);
    this.world.sunbeamLayer.drawWithCamera(this.ctx, camX, alpha);
    this.world.backgroundPackage.drawFloorLayer(this.ctx, camX, this.world.flowField, this.world.barriers, alpha, this.isMotionReduced());
    this.drawForegroundWorld(char, camX, alpha);
    this.ctx.restore();
  }

  /**
   * Renders visible barriers, culled interpolated particles, and Sharkie at parallax 1.00.
   * @param {Character} char - Playable Sharkie instance.
   * @param {number} camX - Subpixel camera X offset with micro-kick.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawForegroundWorld(char, camX, alpha) {
    this.ctx.save();
    this.ctx.translate(camX, 0);
    for (let i = 0; i < this.world.barriers.length; i++) {
      const b = this.world.barriers[i];
      if (b.x + camX + b.width > 0 && b.x + camX < this.designCanvas.width) {
        b.draw(this.ctx);
      }
    }
    this.world.particleSystem.drawInterpolated(this.ctx, alpha, camX);
    this.world.spawner.drawEnemies(this.ctx, camX, alpha);
    char.drawInterpolated(this.ctx, alpha);
    this.ctx.restore();
  }
}
