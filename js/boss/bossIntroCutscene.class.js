/**
 * Orchestrates the 5-phase Boss Introduction Cutscene, Cutscene HUD rules, and the "Skip Cutscene?" dialog.
 */
class BossIntroCutscene extends BaseOverlayPopup {
  isPlaying = false; hasTriggeredOnce = false; hudActivated = false;
  elapsedSec = 0; totalDurationSec = 10.6;
  boss = null; destruction = null; frame5Scenery = null;
  cutsceneCamX = 0; prevCutsceneCamX = 0;
  arenaCamX = -4920; frame5CamX = -8140;
  hideTargetX = 6235; hideTargetY = 700;
  startSharkyX = 6235; startSharkyY = 120;

  /**
   * Initializes BossIntroCutscene with composed FinalBoss, BossBarrierDestruction, Frame 5 scenery, and skip dialog ID.
   * @param {GameEngine} engine - Active GameEngine instance.
   */
  constructor(engine) {
    super(engine, "cutscene-skip-overlay");
    this.destruction = new BossBarrierDestruction();
    const cfg = { worldWidth: engine.world.worldWidth, surfaceY: engine.world.surfaceY, sandLineY: engine.world.sandLineY };
    this.boss = new FinalBoss(engine.designCanvas, cfg);
    this.frame5Scenery = new BossFrame5Scenery(engine.designCanvas, engine.world.backgroundPackage.floorFlora);
  }
  /**
   * Evaluates C1-smooth cubic Hermite interpolation in [0, 1].
   * @param {number} t - Raw normalized phase progress.
   * @returns {number} Smoothly eased progress in [0, 1].
   */
  smooth(t) { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); }
  /**
   * Checks whether Sharky has reached at least Level 6 to auto-start the Boss Introduction Cutscene.
   * @param {Character} char - Playable Sharky instance.
   * @returns {boolean} True when the Boss Introduction Cutscene should auto-start.
   */
  shouldAutoTrigger(char) { if (this.hasTriggeredOnce || this.isPlaying || !char || char.isDead) { return false; } return char.level >= 6; }
  /**
   * Starts or replays the 5-phase Boss Introduction Cutscene and switches HUD into Cutscene Mode.
   * @param {boolean} [isDebugReplay=false] - True when launched manually from the Debug UI button.
   * @returns {void}
   */
  startCutscene(isDebugReplay = false) {
    const char = this.engine.world.character;
    if (isDebugReplay) { this.prepareDebugReplay(); }
    if (this.isOpen) { super.resumeAndHide(); }
    this.hasTriggeredOnce = true; this.isPlaying = true;
    this.elapsedSec = 0; this.hudActivated = false;
    this.prepareCutsceneActors(char);
    this.setCutsceneHudMode(true);
    if (this.engine.audioManager) { this.engine.audioManager.setBossMusicActive(true); }
  }
  /**
   * Restores Pillar Barrier b3 and deactivates BossHud before replaying the cutscene from Debug UI.
   * @returns {void}
   */
  prepareDebugReplay() {
    this.destruction.resetAll(this.engine.world.barriers);
    if (this.boss && this.boss.attackPhases) { this.boss.attackPhases.reset(); }
    if (this.engine.bossHud) { this.engine.bossHud.deactivate(); }
  }
  /**
   * Places Sharky at the top entry above Flora P in Frame 3.5-4 and resets camera and boss state.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  prepareCutsceneActors(char) {
    this.engine.controller.resetStates();
    char.isDead = false; char.vx = 0; char.vy = 0; char.otherDirection = false;
    char.resetActionStates(); if (char.stealth) { char.stealth.reset(); }
    char.x = this.startSharkyX; char.y = this.startSharkyY; char.saveRenderSnapshot();
    this.cutsceneCamX = this.arenaCamX; this.prevCutsceneCamX = this.arenaCamX;
    char.cameraX = this.arenaCamX; char.prevCameraX = this.arenaCamX;
    this.boss.active = false; this.boss.bubbleVisible = false;
    if (this.boss.predatorCombat && this.boss.predatorCombat.sonarHunt) { this.boss.predatorCombat.sonarHunt.resetCutsceneHunt(); }
  }
  /**
   * Toggles the stage cutscene--active CSS class (hides all Desktop HUD; keeps only Mobile Pause icon).
   * @param {boolean} active - True while the cutscene is active.
   * @returns {void}
   */
  setCutsceneHudMode(active) {
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("game-stage", "cutscene--active", Boolean(active));
    }
    if (active && typeof releaseBossPeekDom === "function") { releaseBossPeekDom(); }
  }
  /**
   * Opens the "Skip Cutscene?" prompt when TAB (Desktop) or Pause icon (Mobile) is pressed during cutscene.
   * @returns {boolean} True when handled by the active cutscene.
   */
  handleTabOrPauseInput() {
    if (!this.isPlaying) { return false; }
    if (this.isOpen) { this.resumeCutsceneWatch(); return true; }
    super.pauseAndShow();
    if (typeof focusElementDom === "function") { focusElementDom("cutscene-skip-confirm-btn"); }
    return true;
  }
  /**
   * Resumes watching the Boss Introduction Cutscene from the "Skip Cutscene?" dialog.
   * @returns {void}
   */
  resumeCutsceneWatch() { super.resumeAndHide(); if (typeof focusElementDom === "function") { focusElementDom("game-canvas"); } }
  /**
   * Immediately skips to Ende Introduction with identical deterministic world, stealth, barrier, and Boss state.
   * @returns {void}
   */
  confirmSkipCutscene() {
    super.resumeAndHide();
    const char = this.engine.world.character;
    const b3 = this.engine.world.barriers[2];
    if (b3 && !b3.isHalfDestroyed) { this.destruction.shatterBarrier(b3, b3.x + 200, b3.y + 320, this.engine); }
    this.destruction.shakeTimerSec = 0;
    this.placeSharkyHiddenInFlora(char);
    this.finishCutscene();
    if (typeof focusElementDom === "function") { focusElementDom("game-canvas"); }
  }
  /**
   * Places Sharky cleanly inside Flora P at full stealth blend ("gone") when skipping.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  placeSharkyHiddenInFlora(char) {
    char.x = this.hideTargetX; char.y = this.hideTargetY;
    char.vx = 0; char.vy = 0;
    char.saveRenderSnapshot();
    if (char.stealth) {
      char.stealth.progress = 1; char.stealth.prevProgress = 1;
      char.stealth.update(1 / 60, this.engine.world, this.engine.bossHud);
    }
  }
  /**
   * Main engine hook: auto-triggers when enemies finish, steps active cutscene, or steps live Boss gameplay.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} True while cutscene owns simulation control.
   */
  stepCutscene(char, dtSec) {
    this.destruction.update(dtSec, this.engine.world.barriers);
    if (!this.isPlaying && this.shouldAutoTrigger(char)) { this.startCutscene(false); }
    if (!this.isPlaying) { this.stepLiveBossGameplay(char, dtSec); return false; }
    this.advanceActiveCutscene(char, dtSec);
    return true;
  }
  /**
   * Steps post-cutscene FinalBoss AI and Sharky-vs-Boss contact damage.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepLiveBossGameplay(char, dtSec) {
    if (this.boss.attackPhases) { this.boss.attackPhases.stepProjectiles(char, this.boss, dtSec, this.engine); }
    if (!this.boss.active) { return; }
    this.boss.stepGameplay(dtSec, char, this.engine.world.barriers, this.destruction, this.engine);
    this.destruction.checkBossPredatorKills(this.boss, this.engine, false);
    if (this.boss.predatorCombat) { this.boss.predatorCombat.stepSharkyVsBoss(char, this.boss, this.engine); }
  }
  /**
   * Advances ambient world layers, live creatures, and the 5-phase cutscene timeline over 1/60s.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  advanceActiveCutscene(char, dtSec) {
    this.engine.saveSimulationSnapshots(char);
    if (this.boss.active) { this.boss.saveRenderSnapshot(); }
    this.prevCutsceneCamX = this.cutsceneCamX; this.engine.simTimeMs += dtSec * 1000;
    this.engine.world.flowField.update(dtSec); this.engine.world.sunbeamLayer.update(dtSec * 60);
    this.engine.world.particleSystem.update(this.engine.world.flowField, this.engine.world.barriers, dtSec);
    this.elapsedSec += dtSec; this.evaluateTimelinePhase(char, dtSec);
    this.stepCutsceneCreatures(dtSec);
    this.applyCutsceneCameraWithShake(char);
    if (this.engine.bossHud && this.hudActivated) { this.engine.bossHud.update(dtSec); }
    if (this.elapsedSec >= this.totalDurationSec) { this.finishCutscene(); }
  }
  /**
   * Keeps regular creatures and corpses moving live during the cutscene and applies Boss predator kills.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepCutsceneCreatures(dtSec) {
    const w = this.engine.world;
    this.boss.stepBubblePulse(dtSec); this.boss.eatAnimSec = Math.max(0, this.boss.eatAnimSec - dtSec);
    if (this.boss.predatorCombat) { this.boss.predatorCombat.updateMeal(dtSec, this.boss, this.engine); }
    if (this.boss.predatorCombat && this.boss.predatorCombat.sonarHunt) { this.boss.predatorCombat.sonarHunt.stepCutsceneSonarAndPrey(this.boss, this.engine, this.elapsedSec, dtSec); }
    if (this.boss.attackPhases) { this.boss.attackPhases.stepProjectiles(null, this.boss, dtSec, this.engine); }
    w.spawner.updateEnemies(w.flowField, w.barriers, dtSec, this.engine.isMotionReduced());
    this.engine.creatureStatus.stepAll(w.spawner.getAllEnemies(), dtSec, w.barriers, this.engine.simTimeMs, this.cutsceneCamX);
    this.engine.combatManager.corpseSystem.stepCutsceneCorpses(dtSec);
    this.destruction.checkBossPredatorKills(this.boss, this.engine, true);
  }
  /**
   * Routes the current cutscene timestamp to Phase 1..5 choreography handlers.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  evaluateTimelinePhase(char, dtSec) {
    const t = this.elapsedSec;
    if (t < 2.2) { this.stepPhase1SharkyDive(char, t, dtSec); }
    else if (t < 4.6) { this.stepPhase2Frame5UpwardJump(char, t, dtSec); }
    else if (t < 6.8) { this.stepPhase3BossPlungeAndArmor(char, t, dtSec); }
    else if (t < 8.8) { this.stepPhase4BarrierRam(char, t, dtSec); }
    else { this.stepPhase5BossSwimsOnward(char, t, dtSec); }
  }
  /**
   * Phase 1 (0.0-2.2s): Sharky swims down from above into Flora P right of Pillar b3 and enters Stealth.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} t - Cutscene elapsed time in seconds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepPhase1SharkyDive(char, t, dtSec) {
    const u = this.smooth(t / 1.9);
    this.cutsceneCamX = this.arenaCamX;
    char.x = this.hideTargetX;
    char.y = this.startSharkyY + (this.hideTargetY - this.startSharkyY) * u;
    char.rangeCooldownSec = Math.max(0, char.rangeCooldownSec - dtSec);
    if (t < 1.55) { this.destruction.stepSharkyDiveCombo(char, this.engine); }
    else { char.otherDirection = false; }
    char.updateAnimation(t < 1.85, dtSec * 60);
    if (char.stealth) { char.stealth.update(dtSec, this.engine.world, this.engine.bossHud); }
  }
  /**
   * Phase 2 (2.2-4.6s): Camera pans right to turbulent rocky Frame 5; Orca Boss jumps straight up out of water.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} t - Cutscene elapsed time in seconds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepPhase2Frame5UpwardJump(char, t, dtSec) {
    this.cutsceneCamX = this.arenaCamX + (this.frame5CamX - this.arenaCamX) * this.smooth((t - 2.2) / 0.8);
    char.updateAnimation(false, dtSec * 60);
    if (char.stealth) { char.stealth.update(dtSec, this.engine.world, this.engine.bossHud); }
    if (t < 2.9) { this.boss.active = false; return; }
    this.poseBossUpwardJump((t - 2.9) / 1.65);
  }
  /**
   * Poses the Orca Boss along its straight upward Frame 5 jump using native floating sprites and nose-up tilt.
   * @param {number} raw - Normalized jump progress in [0, 1].
   * @returns {void}
   */
  poseBossUpwardJump(raw) {
    const u = this.smooth(raw);
    this.boss.active = true; this.boss.bubbleVisible = false;
    const bx = 8860 - 180 * u; const by = 780 - 1420 * u;
    this.boss.setCutscenePose(bx, by, "floating", Math.floor(u * 18) % 13, 76 - 10 * u, false);
    if (raw > 0.36 && raw < 0.52) { this.emitBreachTurbulence(bx + 195); }
  }
  /**
   * Emits surface splash ripples, bubble bursts, and splash SFX as the Boss breaches the waterline.
   * @param {number} splashX - World X coordinate of the water surface breach.
   * @returns {void}
   */
  emitBreachTurbulence(splashX) {
    const sy = this.engine.world.surfaceY;
    this.engine.world.particleSystem.spawnSurfaceRipple(splashX, sy);
    this.engine.world.particleSystem.spawnBarrierBurst(splashX, sy + 28, -1);
    this.engine.audioManager.playSurfaceSplash(this.engine.simTimeMs);
    BossMosasaurusStages.playBossSfx(this.boss, this.engine, "mosaRoar", "");
  }
  /**
   * Phase 3 (4.6-6.8s): Camera pans back to Frame 3.5-4; Boss plunges in & activates 100% Bubble Armor + BossHud.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} t - Cutscene elapsed time in seconds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepPhase3BossPlungeAndArmor(char, t, dtSec) {
    this.cutsceneCamX = this.frame5CamX + (this.arenaCamX - this.frame5CamX) * this.smooth((t - 4.6) / 0.8);
    char.updateAnimation(false, dtSec * 60);
    if (char.stealth) { char.stealth.update(dtSec, this.engine.world, this.engine.bossHud); }
    if (t < 5.05) { this.boss.active = false; return; }
    this.poseBossPlungeAndShield(t);
  }
  /**
   * Plays introduce/1..10 vertical dive then expands the 100% 3D Bubble Armor and turns on BossHud.
   * @param {number} t - Cutscene elapsed time in seconds.
   * @returns {void}
   */
  poseBossPlungeAndShield(t) {
    this.boss.active = true;
    if (t < 6.05) {
      const u = this.smooth((t - 5.05) / 1.0);
      this.boss.setCutscenePose(6240 - 140 * u, -260 + 395 * u, "introduce", Math.floor(u * 9.99), 0, false);
      return;
    }
    const su = this.smooth((t - 6.05) / 0.65);
    this.boss.bubbleVisible = true; this.boss.bubbleScale = 0.55 + 0.45 * su;
    this.boss.setCutscenePose(6100, 135, "floating", Math.floor((t - 6.05) * 12) % 13, 0, false);
    this.activateBossHudOnce();
  }
  /**
   * Turns on the bottom-center BossHud with 100% Bubble Armor exactly once during Phase 3.
   * @returns {void}
   */
  activateBossHudOnce() {
    if (this.hudActivated || !this.engine.bossHud) { return; }
    this.hudActivated = true;
    this.engine.bossHud.activate("PREDATOR BOSS", this.boss.maxHp, this.boss.maxArmor);
    this.engine.bossHud.setTargetGone(true);
  }
  /**
   * Phase 4 (6.8-8.8s): Boss charges left, rams Pillar Barrier b3 to 50% height, and vibrates phone/screen.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} t - Cutscene elapsed time in seconds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepPhase4BarrierRam(char, t, dtSec) {
    this.cutsceneCamX = this.arenaCamX;
    char.updateAnimation(false, dtSec * 60);
    if (char.stealth) { char.stealth.update(dtSec, this.engine.world, this.engine.bossHud); }
    this.activateBossHudOnce();
    this.boss.active = true; this.boss.bubbleVisible = true; this.boss.bubbleScale = 1;
    let mode = "attack"; if (this.boss.predatorCombat && this.boss.predatorCombat.eatTimerSec > 0) { mode = BossDevourMotion.resolveJawMode(this.boss); }
    this.boss.setCutscenePose(this.computePhase4BossX(t), 140, mode, Math.floor((t - 6.8) * 14) % 6, 0, false);
    if (!this.engine.world.barriers[2].isHalfDestroyed) { this.destruction.checkArmoredBossVsBarriers(this.boss, this.engine.world.barriers, this.engine); }
  }
  /**
   * Computes Boss X charge into Pillar b3 (6.8-7.55s) followed by aggressive recoil hover (7.55-8.8s).
   * @param {number} t - Cutscene elapsed time in seconds.
   * @returns {number} World X coordinate of the Orca Boss.
   */
  computePhase4BossX(t) {
    if (t < 7.55) { return 6100 - 680 * this.smooth((t - 6.8) / 0.75); }
    return 5420 + Math.sin(this.smooth((t - 7.55) / 1.25) * Math.PI) * 95;
  }
  /**
   * Phase 5 (8.8-10.6s): Sharky is "gone" in Flora P -> Boss swims onward left over broken b3 to Frame 3.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} t - Cutscene elapsed time in seconds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepPhase5BossSwimsOnward(char, t, dtSec) {
    const u = this.smooth((t - 8.8) / 1.8);
    const targetCam = this.computeGameplayCameraX(char);
    this.cutsceneCamX = this.arenaCamX + (targetCam - this.arenaCamX) * u;
    char.updateAnimation(false, dtSec * 60);
    if (char.stealth) { char.stealth.update(dtSec, this.engine.world, this.engine.bossHud); }
    this.boss.setCutscenePose(5420 - 1050 * u, 140 + 10 * u, "floating", Math.floor((t - 8.8) * 12) % 13, 0, false);
  }
  /**
   * Computes Sharky's standard clamped gameplay camera X offset.
   * @param {Character} char - Playable Sharky instance.
   * @returns {number} Clamped gameplay camera X offset.
   */
  computeGameplayCameraX(char) {
    const vpW = this.engine.designCanvas.width;
    const minCam = -(char.worldWidth - vpW);
    return Math.max(minCam, Math.min(0, -char.x + vpW * 0.34));
  }
  /**
   * Applies cutscene camera X plus barrier-shatter shake offset to Sharky's camera interpolation fields.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  applyCutsceneCameraWithShake(char) {
    const shake = this.destruction.getShakeOffset(this.engine.simTimeMs);
    char.prevCameraX = this.prevCutsceneCamX + shake.x;
    char.cameraX = this.cutsceneCamX + shake.x;
  }
  /**
   * Ends the introduction cutscene, restores Player HUD, activates BossHud (100% Armor, GONE), and spawns gameplay Boss.
   * @returns {void}
   */
  finishCutscene() {
    this.isPlaying = false;
    this.setCutsceneHudMode(false);
    this.activateBossHudOnce();
    this.boss.activateGameplayBoss(4370, 150);
    const char = this.engine.world.character;
    const cam = this.computeGameplayCameraX(char);
    char.cameraX = cam; char.prevCameraX = cam;
    if (char.stealth) { char.stealth.update(1 / 60, this.engine.world, this.engine.bossHud); }
    this.engine.lastFrameTime = 0;
    if (this.engine.bossDossier) { this.engine.bossDossier.openDossier(); }
  }
  /**
   * Renders Frame 5 rocky/turbulent layers, flying barrier debris, and the interpolated FinalBoss.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @param {number|null} [camX=null] - Active camera X offset for Frame 5 culling.
   * @returns {void}
   */
  drawBossAndDebris(ctx, alpha, camX = null) {
    const simSec = (this.engine.simTimeMs + alpha * this.engine.fixedDt * 1000) * 0.001;
    const reduced = this.engine.isMotionReduced();
    this.frame5Scenery.drawBackLayer(ctx, camX, simSec, reduced, this.isPlaying);
    this.destruction.drawDebris(ctx);
    if (this.boss && this.boss.predatorCombat && this.boss.predatorCombat.sonarHunt) { this.boss.predatorCombat.sonarHunt.drawSonarWaves(ctx, this.engine.world.spawner.getAllEnemies()); }
    if (this.boss && this.boss.attackPhases) { this.boss.attackPhases.drawProjectiles(ctx, alpha, camX); }
    if (this.boss && this.boss.active) {
      this.boss.drawInterpolated(ctx, alpha);
      if (this.boss.predatorCombat) { this.boss.predatorCombat.drawBossStatusVfx(ctx, this.boss, this.engine, camX, alpha); }
    }
    this.frame5Scenery.drawFrontLayer(ctx, camX, simSec, reduced, this.isPlaying);
  }
}
