/**
 * Staged pre-start asset gate delaying GameEngine startup until all image and audio stages finish loading.
 */
class AssetStageLoader {
  engine = null;
  stages = [];
  gateState = "PENDING";
  isReady = false;
  awaitingStart = false;
  startedAtMs = 0;
  elapsedMs = 0;
  maxWaitMs = 45000;
  audioTimeoutMs = 10000;
  pollTimerId = null;
  boundPoll = null;

  /**
   * Binds the stage loader to GameEngine and prepares the five deterministic loading stages.
   * @param {GameEngine} engine - Owning GameEngine instance gated until readiness.
   */
  constructor(engine) {
    this.engine = engine;
    this.hasPerfNow = typeof performance === "object" && Boolean(performance && typeof performance.now === "function");
    this.hasTimers = typeof setTimeout === "function" && typeof clearTimeout === "function";
    this.boundPoll = this.pollStages.bind(this);
    this.stages = this.createEmptyStages();
  }

  /**
   * Builds the five empty loading stage descriptors mirrored inside the Debug UI.
   * @returns {Array<Object>} Ordered stage descriptor array (S1 through S5).
   */
  createEmptyStages() {
    return [
      { id: "S1", label: "S1 WORLD", domId: "dbg-stage-1", kind: "image", entries: [], loaded: 0, failed: 0, total: 0, status: "PENDING" },
      { id: "S2", label: "S2 SHARKY", domId: "dbg-stage-2", kind: "image", entries: [], loaded: 0, failed: 0, total: 0, status: "PENDING" },
      { id: "S3", label: "S3 ENEMIES", domId: "dbg-stage-3", kind: "image", entries: [], loaded: 0, failed: 0, total: 0, status: "PENDING" },
      { id: "S4", label: "S4 BOSS", domId: "dbg-stage-4", kind: "image", entries: [], loaded: 0, failed: 0, total: 0, status: "PENDING" },
      { id: "S5", label: "S5 AUDIO", domId: "dbg-stage-5", kind: "audio", entries: [], loaded: 0, failed: 0, total: 0, status: "PENDING" },
    ];
  }

  /**
   * Returns a monotonic millisecond timestamp using performance.now or Date.now fallback.
   * @returns {number} Current timestamp in milliseconds.
   */
  nowMs() {
    if (this.hasPerfNow) { return performance.now(); }
    return Date.now();
  }

  /**
   * Classifies a relative image asset path into stage index 0 (World), 1 (Sharky), 2 (Enemies), or 3 (Boss).
   * @param {string} path - Relative asset path.
   * @returns {number} Stage array index in [0, 3].
   */
  classifyImageStageIndex(path) {
    const p = String(path || "").toLowerCase();
    if (p.indexOf("emblem") >= 0) { return 1; }
    if (p.indexOf("final-boss") >= 0 || p.indexOf("mosasaurus") >= 0 || p.indexOf("boss_wounded") >= 0 || p.indexOf("vfx/boss") >= 0) { return 3; }
    if (p.indexOf("jelly-fish") >= 0 || p.indexOf("puffer-fish") >= 0 || p.indexOf("enemies/stage2") >= 0 || p.indexOf("/items/") >= 0 || p.indexOf("/coin") >= 0 || p.indexOf("/bottle") >= 0 || p.indexOf("coins") >= 0 || p.indexOf("poison") >= 0) { return 2; }
    if (p.indexOf("sharkie") >= 0 || p.indexOf("/hud/") >= 0 || p.indexOf("/ui/") >= 0) { return 1; }
    return 0;
  }

  /**
   * Populates all five stages from DrawableObject.assetRegistry and AudioManager pools.
   * @returns {void}
   */
  collectAllStages() {
    this.stages = this.createEmptyStages();
    const reg = DrawableObject.assetRegistry || {}; const keys = Object.keys(reg);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i]; const img = reg[k];
      if (img && img.assetPriority !== 2) { this.stages[this.classifyImageStageIndex(k)].entries.push({ path: k, asset: img }); }
    }
    this.collectAudioStage();
  }

  /**
   * Registers the first voice of every pooled SFX plus the active music track into Stage 5 (AUDIO).
   * @returns {void}
   */
  collectAudioStage() {
    const am = this.engine && this.engine.audioManager;
    if (!am || !am.getStageAudioEntries) { return; }
    this.stages[4].entries = am.getStageAudioEntries();
  }

  /**
   * Evaluates readiness of a single HTMLImageElement without event listeners.
   * @param {HTMLImageElement|Object|null} img - Tracked image instance.
   * @returns {string} One of "loaded", "pending", or "failed".
   */
  static evaluateImageState(img) {
    if (!img || img.assetState === "failed") { return "failed"; }
    if (img.assetState === "ready") { return "loaded"; }
    if (!img.assetState && img.complete && img.naturalWidth > 0) { return "loaded"; }
    return "pending";
  }

  /**
   * Evaluates readiness of a single HTMLAudioElement with deadlock-safe timeout handling.
   * @param {HTMLAudioElement|Object|null} audio - Tracked audio element.
   * @param {boolean} timedOut - True once audioTimeoutMs has elapsed.
   * @returns {string} One of "loaded", "pending", "warn", or "failed".
   */
  static evaluateAudioState(audio, timedOut) {
    if (!audio || audio.error) { return "failed"; }
    if (audio.webDeck) { return audio.webDeck.evaluateStageState(audio.path, timedOut); }
    if (typeof audio.readyState !== "number" || audio.readyState >= 3) { return "loaded"; }
    if (timedOut) { return "warn"; }
    return "pending";
  }

  /**
   * Tallies loaded, failed, and pending entries for one stage and updates its status string.
   * @param {Object} stage - Stage descriptor from this.stages.
   * @param {number} elapsed - Milliseconds elapsed since gate start.
   * @returns {number} Count of still-pending entries in this stage.
   */
  evaluateStage(stage, elapsed) {
    const imgOut = elapsed >= this.maxWaitMs; const audOut = elapsed >= this.audioTimeoutMs;
    let loaded = 0; let failed = 0; let pending = 0;
    for (let i = 0; i < stage.entries.length; i++) {
      let st = AssetStageLoader.evaluateImageState(stage.entries[i].asset);
      if (stage.kind === "audio") { st = AssetStageLoader.evaluateAudioState(stage.entries[i].asset, audOut); }
      else if (st === "pending" && imgOut) { st = "failed"; }
      if (st === "loaded") { loaded += 1; } else if (st === "pending") { pending += 1; } else { failed += 1; }
    }
    this.assignStageMetrics(stage, loaded, failed, pending);
    return pending;
  }

  /**
   * Writes tallied counts and derived status label onto a stage descriptor.
   * @param {Object} stage - Stage descriptor to update.
   * @param {number} loaded - Loaded entry count.
   * @param {number} failed - Failed or timed-out entry count.
   * @param {number} pending - Still-loading entry count.
   * @returns {void}
   */
  assignStageMetrics(stage, loaded, failed, pending) {
    stage.loaded = loaded;
    stage.failed = failed;
    stage.total = stage.entries.length;
    stage.status = "LOADING";
    if (pending === 0 && failed === 0) { stage.status = "READY"; }
    else if (pending === 0 && failed > 0) { stage.status = "WARN"; }
  }

  /**
   * Sums loaded, failed, pending, and total counts across all five stages.
   * @param {number} elapsed - Milliseconds elapsed since gate start.
   * @returns {{loaded: number, failed: number, pending: number, total: number}} Aggregated totals.
   */
  evaluateAllStages(elapsed) {
    let loaded = 0; let failed = 0; let pending = 0; let total = 0;
    for (let i = 0; i < this.stages.length; i++) {
      pending += this.evaluateStage(this.stages[i], elapsed);
      loaded += this.stages[i].loaded;
      failed += this.stages[i].failed;
      total += this.stages[i].total;
    }
    return { loaded: loaded, failed: failed, pending: pending, total: total };
  }

  /**
   * Starts the provisional pre-start asset gate before GameEngine enters requestAnimationFrame.
   * @returns {void}
   */
  startPreloadGate() {
    this.clearPollTimer();
    this.isReady = false; this.awaitingStart = false; this.gateState = "LOADING";
    setElementVisibilityDom("stage-gate-start-btn", false);
    renderTextById("stage-gate-title", "LOADING ASSETS");
    this.startedAtMs = this.nowMs(); this.collectAllStages(); this.pollStages();
  }

  /**
   * Evaluates all stages and either releases GameEngine, reports total failure, or polls again.
   * @returns {void}
   */
  pollStages() {
    const elapsed = Math.max(0, this.nowMs() - this.startedAtMs);
    const totals = this.evaluateAllStages(elapsed);
    this.syncOverlayUi(totals); this.syncDebugStageUi();
    if (totals.pending === 0 && totals.loaded === 0 && totals.failed > 0) { this.handleTotalLoadFailure(elapsed); return; }
    if (totals.pending === 0) { this.releaseEngineGate(totals.failed, elapsed); return; }
    this.setOverlayVisible(true);
    if (this.hasTimers) { this.pollTimerId = setTimeout(this.boundPoll, 50); }
  }

  /**
   * Redirects to the standalone default catcher page if all boot assets fail to load.
   * @param {number} elapsed - Total elapsed load time in milliseconds.
   * @returns {void}
   */
  handleTotalLoadFailure(elapsed) {
    this.clearPollTimer(); this.gateState = "WARN"; this.elapsedMs = Math.round(elapsed);
    showDefaultCatcher("asset", "engine");
  }

  /**
   * Clears any pending poll timeout handle safely.
   * @returns {void}
   */
  clearPollTimer() {
    if (this.pollTimerId !== null && this.hasTimers) { clearTimeout(this.pollTimerId); }
    this.pollTimerId = null;
  }

  /**
   * Delegates Touch/Mobile detection to BossDossierPopup or ui.js DOM bridge (zero DOM access in engine).
   * @returns {boolean} True on phones, tablets, coarse-pointer devices, or compact mobile viewports.
   */
  isTouchMobileDevice() {
    if (this.engine && this.engine.bossDossier && typeof this.engine.bossDossier.isTouchMobileDevice === "function") {
      return this.engine.bossDossier.isTouchMobileDevice();
    }
    return typeof isMobileControlsHiddenDom === "function" && isMobileControlsHiddenDom();
  }

  /**
   * Resolves the start button label for Touch/Mobile versus Desktop keyboard devices.
   * @returns {string} "TAP TO START" on mobile/touch or "PRESS ENTER TO START" on desktop.
   */
  resolveStartLabel() {
    if (this.isTouchMobileDevice()) { return "TAP TO START"; }
    return "PRESS ENTER TO START";
  }

  /**
   * Returns whether the pre-start loading or ready gate currently blocks gameplay input.
   * @returns {boolean} True while assets are loading or waiting for the user start gesture.
   */
  isGateBlocking() {
    return !this.isReady || this.awaitingStart;
  }

  /**
   * Displays the Ready-to-Dive prompt and start button inside the gate overlay.
   * @returns {void}
   */
  syncReadyStartUi() {
    this.setOverlayVisible(true);
    let statusMsg = "Assets & Audio buffered — ready to play";
    if (this.gateState === "WARN") { statusMsg = "Loaded with partial assets (check Debug F9)"; }
    renderTextById("stage-gate-title", "READY TO DIVE"); renderTextById("stage-gate-status", statusMsg);
    renderTextById("stage-gate-start-btn", this.resolveStartLabel());
    setElementVisibilityDom("stage-gate-start-btn", true); focusElementDom("stage-gate-start-btn");
  }

  /**
   * Warms up bubble armor, projectiles, enemy corpses, and combat VFX surfaces before gameplay starts.
   * @returns {void}
   */
  warmupTransitionSurfaces() {
    if (!this.engine || !this.engine.world) { return; }
    const ch = this.engine.world.character;
    if (ch && ch.bubbleEffect && typeof ch.bubbleEffect.warmupBakes === "function") { ch.bubbleEffect.warmupBakes(ch.width, ch.height); }
    if (typeof Projectile === "function" && typeof Projectile.warmupBakes === "function") { Projectile.warmupBakes(); }
    if (typeof DrawableObject === "function" && typeof DrawableObject.warmupEnemyCorpses === "function") { DrawableObject.warmupEnemyCorpses(this.engine.world.spawner); }
    if (this.engine.creatureStatus && this.engine.creatureStatus.vfxRenderer && typeof this.engine.creatureStatus.vfxRenderer.warmupVfxBakes === "function") { this.engine.creatureStatus.vfxRenderer.warmupVfxBakes(); }
    if (typeof BossProjectile === "function" && typeof BossProjectile.warmupBossVisuals === "function") { BossProjectile.warmupBossVisuals(this.engine.bossCutscene && this.engine.bossCutscene.boss); }
  }

  /**
   * Marks stages ready and switches the overlay to awaiting a Start click/tap/Enter gesture.
   * @param {number} failedCount - Total failed or warned asset entries.
   * @param {number} elapsed - Total load time in milliseconds.
   * @returns {void}
   */
  releaseEngineGate(failedCount, elapsed) {
    this.clearPollTimer();
    this.isReady = true; this.awaitingStart = true; this.elapsedMs = Math.round(elapsed);
    this.gateState = "READY";
    if (failedCount > 0) { this.gateState = "WARN"; }
    this.warmupTransitionSurfaces();
    if (DrawableObject.hasBatchLoader()) { AssetBatchLoader.releaseBackgroundWave(); }
    this.syncReadyStartUi();
    this.syncDebugStageUi();
  }

  /**
   * Unlocks browser audio inside the user gesture and starts GameEngine at t = 0 ms.
   * @returns {boolean} True when start transition fired.
   */
  confirmStart() {
    if (!this.awaitingStart) { return false; }
    this.awaitingStart = false; this.setOverlayVisible(false);
    if (this.engine && this.engine.audioManager) { this.engine.audioManager.unlockMusic(); }
    if (this.engine) { this.engine.startEngineLoop(); }
    focusElementDom("game-canvas"); return true;
  }

  /**
   * Handles Enter/Space on the Ready gate while keeping Debug (F9) accessible and blocking gameplay keys.
   * @param {KeyboardEvent} event - Browser keyboard event.
   * @returns {boolean} True when consumed by the gate overlay.
   */
  handleKeyDown(event) {
    if (!this.isGateBlocking() || !event || event.code === "Escape" || event.code === "F9") { return false; }
    if (this.awaitingStart && (event.code === "Enter" || event.code === "Space")) {
      if (event.preventDefault) { event.preventDefault(); }
      this.confirmStart();
    }
    return true;
  }

  /**
   * Toggles the pre-start asset loading overlay via ui.js DOM bridge.
   * @param {boolean} visible - True to display the overlay while assets load.
   * @returns {void}
   */
  setOverlayVisible(visible) {
    setElementVisibilityDom("asset-stage-overlay", Boolean(visible));
  }

  /**
   * Updates percentage, progress bar width, and active status text inside the loading overlay.
   * @param {{loaded: number, failed: number, pending: number, total: number}} totals - Aggregated counts.
   * @returns {void}
   */
  syncOverlayUi(totals) {
    const done = totals.loaded;
    let pct = 100;
    if (totals.total > 0) { pct = Math.min(100, Math.round((done / totals.total) * 100)); }
    renderTextById("stage-gate-percent", pct + "%");
    renderTextById("stage-gate-status", "Assets loaded: " + done + " / " + totals.total);
    renderBarFillDom("stage-gate-bar", "stage-gate-fill", pct);
  }

  /**
   * Synchronizes the gate badge and all five stage status pills inside the Debug UI drawer.
   * @returns {void}
   */
  syncDebugStageUi() {
    renderTextById("dbg-stage-gate", "GATE: " + this.gateState + " | " + this.elapsedMs + "ms");
    this.applyGateStateClasses("dbg-stage-gate", this.gateState);
    for (let i = 0; i < this.stages.length; i++) {
      this.syncSingleStagePill(this.stages[i]);
    }
  }

  /**
   * Writes label, counts, and color state classes for a single Debug UI stage pill.
   * @param {Object} stage - Stage descriptor to render.
   * @returns {void}
   */
  syncSingleStagePill(stage) {
    renderTextById(stage.domId, stage.label + " " + stage.loaded + "/" + stage.total + " [" + stage.status + "]");
    this.applyGateStateClasses(stage.domId, stage.status);
  }

  /**
   * Applies ready, loading, or warn modifier CSS classes to a stage indicator element.
   * @param {string} id - Target DOM element ID.
   * @param {string} state - Status key ("READY", "LOADING", "WARN", or "PENDING").
   * @returns {void}
   */
  applyGateStateClasses(id, state) {
    setElementClassStateDom(id, "debug-stage--ready", state === "READY");
    setElementClassStateDom(id, "debug-stage--loading", state === "LOADING" || state === "PENDING");
    setElementClassStateDom(id, "debug-stage--warn", state === "WARN");
  }

  /**
   * Handles Debug UI actions belonging to AssetStageLoader without resetting active gameplay.
   * @param {string} action - Debug action key.
   * @returns {boolean} True when handled by AssetStageLoader.
   */
  runDebugAction(action) {
    if (action !== "recheckStages") { return false; }
    this.collectAllStages();
    const totals = this.evaluateAllStages(this.maxWaitMs);
    this.gateState = "READY";
    if (totals.failed > 0) { this.gateState = "WARN"; }
    this.syncDebugStageUi();
    return true;
  }

  /**
   * Returns a deterministic snapshot of gate state and per-stage load metrics.
   * @returns {Object} Summary object containing totals and per-stage statuses.
   */
  getSummary() {
    let loaded = 0; let failed = 0; let total = 0;
    for (let i = 0; i < this.stages.length; i++) {
      loaded += this.stages[i].loaded; failed += this.stages[i].failed; total += this.stages[i].total;
    }
    return { gateState: this.gateState, isReady: this.isReady, elapsedMs: this.elapsedMs, total: total, loaded: loaded, failed: failed, stages: this.stages };
  }
}
