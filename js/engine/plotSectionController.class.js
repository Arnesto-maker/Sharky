/**
 * Central 8-section plot controller (STAGE_1, C1, BF1, C2, STAGE_2, C3, BF2, C4) for isolated F9 testing.
 */
class PlotSectionController {
  static SECTIONS = ["STAGE_1", "C1", "BF1", "C2", "STAGE_2", "C3", "BF2", "C4"];
  engine = null;
  activeSection = "STAGE_1";
  c3TriggeredOnce = false;
  bannerText = "";
  bannerTimerSec = 0;

  /**
   * Binds PlotSectionController to the active GameEngine instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   */
  constructor(engine) {
    this.engine = engine;
  }

  /**
   * Central &&-gate verifying engine, world, character, and combatManager before section transitions.
   * @returns {boolean} True when jumping sections is safe.
   */
  canSwitchSection() {
    return Boolean(this.engine && this.engine.world && this.engine.world.character && this.engine.combatManager);
  }

  /**
   * Handles F9 DebugPanel section actions prefixed with "sec:".
   * @param {string} action - Debug action key.
   * @returns {boolean} True when handled by PlotSectionController.
   */
  runDebugAction(action) {
    const key = String(action || "");
    if (key.indexOf("sec:") !== 0) { return false; }
    return this.jumpToSection(key.slice(4));
  }

  /**
   * Jumps cleanly to any of the 8 plot sections with full teardown and theme/entity preset setup.
   * @param {string} sectionId - Section ID from PlotSectionController.SECTIONS.
   * @returns {boolean} True when section transition succeeded.
   */
  jumpToSection(sectionId) {
    if (!this.canSwitchSection() || PlotSectionController.SECTIONS.indexOf(sectionId) === -1) { return false; }
    this.teardownSection();
    this.activeSection = sectionId;
    const isDark = sectionId === "C2" || sectionId === "STAGE_2" || sectionId === "C3" || sectionId === "BF2" || sectionId === "C4";
    Stage2AbyssBuilder.applyWorldTheme(this.engine.world, isDark);
    this.configureSectionState(sectionId, this.engine.world.character);
    this.syncSectionBarUi();
    return true;
  }

  /**
   * Clears cutscenes, dossier, boss state, hit feedback, barriers, projectiles, and corpses.
   * @returns {void}
   */
  teardownSection() {
    this.resetCutsceneAndBoss();
    BossCriticalZones.clearHitFeedback();
    if (this.engine.combatManager) {
      this.engine.combatManager.projectiles.length = 0;
      this.engine.combatManager.corpses.length = 0;
      this.engine.combatManager.shockwaves.length = 0;
    }
    const bars = this.engine.world.barriers;
    for (let i = 0; i < bars.length; i++) { bars[i].resetDestruction(); }
  }

  /**
   * Stops active cutscene/dossier overlays and deactivates Boss and BossHud cleanly.
   * @returns {void}
   */
  resetCutsceneAndBoss() {
    const cs = this.engine.bossCutscene;
    if (cs) {
      if (cs.isOpen) { cs.resumeCutsceneWatch(); }
      cs.isPlaying = false; cs.hudActivated = false; cs.setCutsceneHudMode(false);
      if (cs.boss) { cs.boss.active = false; cs.boss.bubbleVisible = false; cs.boss.woundDotSec = 0; }
      if (cs.boss && cs.boss.predatorCombat) { cs.boss.predatorCombat.resetBossForCutscene(cs.boss); }
      if (cs.boss && cs.boss.attackPhases) { cs.boss.attackPhases.reset(); }
    }
    if (this.engine.bossDossier && this.engine.bossDossier.isOpen) { this.engine.bossDossier.confirmContinue(); }
    if (this.engine.bossHud) { this.engine.bossHud.deactivate(); }
  }

  /**
   * Switches AudioManager to the matching 4-channel music track for the target plot section.
   * @param {string} id - Target plot section ID.
   * @returns {void}
   */
  syncSectionMusic(id) {
    if (!this.engine || !this.engine.audioManager) { return; }
    let track = "stage1";
    if (id === "C1" || id === "BF1") { track = "boss1"; }
    else if (id === "C3" || id === "BF2") { track = "boss2"; }
    else if (id === "C2" || id === "STAGE_2" || id === "C4") { track = "stage2"; }
    this.engine.audioManager.setMusicTrack(track);
  }

  /**
   * Checks whether Stage 2 should auto-trigger C3 strictly once Sharky reaches Level 9.
   * @param {Character|null} char - Playable Sharky instance.
   * @returns {boolean} True when C3 should launch automatically.
   */
  shouldAutoTriggerC3(char) {
    return this.activeSection === "STAGE_2" && !this.c3TriggeredOnce && Boolean(char && !char.isDead && char.level >= 9);
  }

  /**
   * Promotes queued Wave-2 assets immediately when jumping into boss or Stage-2 sections.
   * @param {string} id - Target plot section ID.
   * @returns {void}
   */
  promoteSectionAssets(id) {
    if (!DrawableObject.hasBatchLoader()) { return; }
    if (id === "C1" || id === "BF1") { AssetBatchLoader.promotePrefix("assets/enemies/mosasaurus_"); return; }
    if (id === "C2" || id === "STAGE_2" || id === "C3" || id === "BF2" || id === "C4") {
      AssetBatchLoader.promotePrefix("assets/enemies/stage2/");
      AssetBatchLoader.promotePrefix("assets/sharkie/evolution/stage-");
    }
  }

  /**
   * Routes per-section presets, boss activation, and canvas banner captions.
   * @param {string} id - Target plot section ID.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  configureSectionState(id, char) {
    this.promoteSectionAssets(id);
    const cs = this.engine.bossCutscene;
    if (cs) { cs.hasTriggeredOnce = id !== "STAGE_1"; }
    this.c3TriggeredOnce = id === "C3" || id === "BF2" || id === "C4";
    this.syncSectionMusic(id);
    if (id === "STAGE_1") { this.enterSpot(char, 1, 0, 240, 430, "STAGE 1 · SUNLIT REEF"); return; }
    if (id === "C1" && cs) { this.applySharkyLevelPreset(char, 6, 3); cs.startCutscene(true); this.showBanner("C1 · BOSS INTRO CUTSCENE"); return; }
    if (id === "BF1") { this.enterBossFight1(char); return; }
    this.configureStage2Sections(id, char);
  }

  /**
   * Configures modular Stage-2 and placeholder sections (C2, STAGE_2, C3, BF2, C4).
   * @param {string} id - Stage-2 section ID.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  configureStage2Sections(id, char) {
    if (id === "C2") { this.enterSpot(char, 7, 4, 320, 440, "C2 · TRANSITION TO DARK ABYSS (PLACEHOLDER)"); return; }
    if (id === "STAGE_2") { this.enterSpot(char, 7, 4, 260, 430, "STAGE 2 · DARK ABYSS (JURASSIC)"); return; }
    if (id === "C3") { this.enterSpot(char, 9, 6, 6200, 430, "C3 · STAGE 2 BOSS INTRO (PLACEHOLDER)"); return; }
    if (id === "BF2") { this.enterSpot(char, 9, 6, 5400, 430, "BF2 · STAGE 2 BOSS FIGHT (PLACEHOLDER)"); return; }
    this.enterSpot(char, 10, 6, 6800, 430, "C4 · ENDING CUTSCENE (PLACEHOLDER)");
  }

  /**
   * Spawns Sharky into a clean test position with level/ammo preset and section banner.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} level - Preset Sharky level (1..10).
   * @param {number} ammo - Starting poison projectile count.
   * @param {number} x - Spawn world X coordinate.
   * @param {number} y - Spawn world Y coordinate.
   * @param {string} label - Temporary canvas section banner text.
   * @returns {void}
   */
  enterSpot(char, level, ammo, x, y, label) {
    this.applySharkyLevelPreset(char, level, ammo);
    char.x = x; char.y = y; char.vx = 0; char.vy = 0; char.otherDirection = false;
    char.saveRenderSnapshot();
    const cam = this.computeClampedCameraX(char);
    char.cameraX = cam; char.prevCameraX = cam;
    this.showBanner(label);
  }

  /**
   * Launches Boss Fight 1 (Mosasaurus/Final Boss) immediately with Sharky at Level 6 preset.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  enterBossFight1(char) {
    this.enterSpot(char, 6, 3, 3900, 460, "BF1 · BOSS FIGHT 1");
    const cs = this.engine.bossCutscene;
    if (cs && cs.boss) {
      cs.boss.activateGameplayBoss(4370, 150);
      if (this.engine.bossHud) { this.engine.bossHud.activate("PREDATOR BOSS", cs.boss.maxHp, cs.boss.maxArmor); }
    }
  }

  /**
   * Applies realistic deterministic level, HP, Bubble Armor, stamina, ammo, and form presets.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} targetLevel - Target player level in [1, 10].
   * @param {number} ammo - Poison ammunition count.
   * @returns {void}
   */
  applySharkyLevelPreset(char, targetLevel, ammo) {
    const lvl = Math.max(1, Math.min(CombatConfig.MAX_LEVEL, targetLevel));
    char.isDead = false; char.level = lvl; char.exp = CombatConfig.EXP_THRESHOLDS[lvl - 1];
    char.maxHealth = CombatConfig.getMaxHp(lvl); char.health = char.maxHealth;
    char.maxBubbleArmor = CombatConfig.getMaxBubbleArmor(lvl);
    char.bubbleArmor = char.maxBubbleArmor; char.hasBubbleArmor = true;
    char.stamina = char.maxStamina; char.poisonAmmo = ammo;
    char.dashCooldownSec = 0; char.rangeCooldownSec = 0; char.finSlapCooldownSec = 0;
    char.stunTimerSec = 0; char.poisonTimerSec = 0; char.resetActionStates();
    if (char.stealth) { char.stealth.reset(); }
    if (char.evolution && char.evolution.syncFormForLevel) { char.evolution.syncFormForLevel(lvl); }
  }

  /**
   * Computes clamped gameplay camera X offset matching BossIntroCutscene framing.
   * @param {Character} char - Playable Sharky instance.
   * @returns {number} Clamped camera X coordinate.
   */
  computeClampedCameraX(char) {
    const vpW = this.engine.designCanvas.width;
    const minCam = -(char.worldWidth - vpW);
    return Math.max(minCam, Math.min(0, -char.x + vpW * 0.34));
  }

  /**
   * Displays a temporary non-blocking deep-ocean section banner at the top center of the canvas.
   * @param {string} text - Banner caption text.
   * @returns {void}
   */
  showBanner(text) {
    this.bannerText = text;
    this.bannerTimerSec = 3.2;
  }

  /**
   * Updates the F9 Plot Section Controller active label and highlights the active button.
   * @returns {void}
   */
  syncSectionBarUi() {
    renderTextById("dbg-active-section", "PLOT: " + this.activeSection.replace("_", " "));
    for (let i = 0; i < PlotSectionController.SECTIONS.length; i++) {
      const id = PlotSectionController.SECTIONS[i];
      setElementClassStateDom("dbg-sec-" + id, "debug-btn--active", id === this.activeSection);
    }
  }

  /**
   * Linearly counts down the temporary canvas section banner timer and checks C3 Level 9 auto-trigger.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  update(dtSec) {
    if (this.bannerTimerSec > 0) { this.bannerTimerSec = Math.max(0, this.bannerTimerSec - dtSec); }
    const char = this.engine && this.engine.world && this.engine.world.character;
    if (this.shouldAutoTriggerC3(char)) {
      this.c3TriggeredOnce = true;
      this.jumpToSection("C3");
    }
  }

  /**
   * Draws the temporary non-blocking section title pill at the top center of the canvas.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context in screen space.
   * @returns {void}
   */
  drawSectionBanner(ctx) {
    if (!ctx || this.bannerTimerSec <= 0 || !this.bannerText) { return; }
    const alpha = Math.min(1, this.bannerTimerSec / 0.6);
    const w = this.engine.designCanvas.width;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.font = "900 24px system-ui, sans-serif";
    const boxW = Math.max(360, Math.round(ctx.measureText(this.bannerText).width) + 64);
    ctx.fillStyle = "rgba(5, 19, 38, 0.90)"; ctx.strokeStyle = "#5eead4"; ctx.lineWidth = 2.5;
    ctx.fillRect((w - boxW) * 0.5, 28, boxW, 52); ctx.strokeRect((w - boxW) * 0.5, 28, boxW, 52);
    ctx.fillStyle = "#e0f7ff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(this.bannerText, w * 0.5, 54);
    ctx.restore();
  }
}
