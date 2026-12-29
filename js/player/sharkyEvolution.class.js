/**
 * Controls Sharky's 5-stage evolution (Level 1 Reef Sharky to Level 10 Megalodon) across all 16 states.
 */
class SharkyEvolution {
  static BASE_W = 290;
  static BASE_H = 356;
  static BASE_RADIUS = 64;
  static STAGE_BY_LEVEL = [1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5];
  static WIDTH_SCALES = [1.0, 1.0, 1.05, 1.11, 1.16, 1.21, 1.25, 1.3, 1.34, 1.39, 1.44];
  static HEIGHT_SCALES = [1.0, 1.0, 1.03, 1.07, 1.11, 1.15, 1.18, 1.22, 1.25, 1.28, 1.32];
  static STAGE_LABELS = ["", "REEF", "MAKO", "OTODUS", "ANGUSTIDENS", "MEGALODON"];
  static STAGE_LEVELS = [1, 3, 5, 7, 10];
  owner = null;
  stage = 1;
  syncedLevel = 1;
  animSec = 0;
  morphPending = false;
  stageSprites = {};

  /**
   * Binds the evolution system to Character, loading stages 2-3 in Wave 1 and 4-5 in Wave 2.
   * @param {Character} owner - Playable Sharky instance.
   */
  constructor(owner) {
    this.owner = owner;
    this.registerAllStageCatalogs();
    this.preloadStagesRange(2, 3, 1);
    this.preloadStagesRange(4, 5, 2);
  }

  /**
   * Registers sprite paths for a range of evolution stages into the specified wave priority.
   * @param {number} fromStage - First evolution stage index (inclusive).
   * @param {number} toStage - Last evolution stage index (inclusive).
   * @param {number} priority - Wave priority forwarded to AssetBatchLoader.
   * @returns {void}
   */
  preloadStagesRange(fromStage, toStage, priority) {
    const paths = [];
    for (let s = fromStage; s <= toStage; s++) {
      this.appendCatalogPaths(paths, this.stageSprites[s]);
    }
    this.owner.loadImages(paths, priority);
  }

  /**
   * Promotes Wave-2 evolution sprites immediately when Sharky advances to stage 4 or 5.
   * @param {number} stageNum - Active evolution stage number (1 to 5).
   * @returns {void}
   */
  ensureStageLoaded(stageNum) {
    if (stageNum < 4 || !this.stageSprites[stageNum] || !DrawableObject.hasBatchLoader()) { return; }
    const paths = [];
    this.appendCatalogPaths(paths, this.stageSprites[stageNum]);
    AssetBatchLoader.promoteList(paths);
  }

  /**
   * Registers all 11 animation sequences for morph stages 2 through 5 matching baseline Sharky.
   * @returns {void}
   */
  registerAllStageCatalogs() {
    for (let s = 2; s <= 5; s++) {
      const base = "assets/sharkie/evolution/stage-" + s + "/";
      this.stageSprites[s] = this.buildStageCatalog(base);
    }
  }

  /**
   * Builds idle (8), long-idle (14), swim (12), eat (4), and fin-slap (8) frame lists for one stage.
   * @param {string} base - Base asset folder for the stage.
   * @returns {Object} Catalog object mapping state keys to frame arrays.
   */
  buildStageCatalog(base) {
    const r = this.owner;
    const cat = {
      idle: r.loadSpriteRange(base + "idle/", 1, 8),
      longIdle: r.loadSpriteRange(base + "long-idle/", 1, 14),
      swim: r.loadSpriteRange(base + "swim/", 1, 12),
      eat: r.loadSpriteRange(base + "eat/", 1, 4),
      finSlap: r.loadSpriteRange(base + "fin-slap/", 1, 8),
    };
    this.attachCombatCatalogs(cat, base);
    return cat;
  }

  /**
   * Attaches bubble, hurt, and death frame lists to the stage catalog.
   * @param {Object} cat - Target stage catalog.
   * @param {string} base - Base asset folder for the stage.
   * @returns {void}
   */
  attachCombatCatalogs(cat, base) {
    const r = this.owner;
    cat.bubbleNormal = r.loadSpriteRange(base + "bubble-normal/", 1, 8);
    cat.bubblePoison = r.loadSpriteRange(base + "bubble-poison/", 1, 8);
    cat.hurtNormal = r.loadSpriteRange(base + "hurt-normal/", 1, 4);
    cat.hurtPoison = r.loadSpriteRange(base + "hurt-poison/", 1, 5);
    cat.hurtElectro = r.loadSpriteRange(base + "hurt-electro/", 1, 3);
    cat.dead = r.loadSpriteRange(base + "dead/", 1, 12);
  }

  /**
   * Collects all evolution sprite paths across all four evolved stages for one-time preloading.
   * @returns {Array<string>} Flat list of all evolution PNG paths.
   */
  getAllEvolutionPaths() {
    const paths = [];
    for (let s = 2; s <= 5; s++) {
      this.appendCatalogPaths(paths, this.stageSprites[s]);
    }
    return paths;
  }

  /**
   * Appends every frame path from a single stage catalog using classic for loops.
   * @param {Array<string>} out - Target path array.
   * @param {Object} cat - Stage catalog.
   * @returns {void}
   */
  appendCatalogPaths(out, cat) {
    const keys = Object.keys(cat);
    for (let i = 0; i < keys.length; i++) {
      const list = cat[keys[i]];
      for (let j = 0; j < list.length; j++) {
        out.push(list[j]);
      }
    }
  }

  /**
   * Resolves the active morph stage (1 to 5) for a given player level (1 to 10).
   * @param {number} level - Current player level.
   * @returns {number} Morph stage from 1 to 5.
   */
  getStageForLevel(level) {
    const clamped = Math.max(1, Math.min(10, Math.round(level || 1)));
    return SharkyEvolution.STAGE_BY_LEVEL[clamped];
  }

  /**
   * Returns the short English name of the current evolution form for HUD and debug display.
   * @returns {string} English stage label.
   */
  getStageLabel() {
    return SharkyEvolution.STAGE_LABELS[this.stage] || "REEF";
  }

  /**
   * Synchronizes morph stage, scaled body proportions, and hitboxes on level changes.
   * @param {number} level - Current player level (1 to 10).
   * @returns {boolean} True if a visible morph stage change occurred.
   */
  syncToLevel(level) {
    const clamped = Math.max(1, Math.min(10, Math.round(level || 1)));
    if (clamped === this.syncedLevel) { return false; }
    const prevStage = this.stage; this.syncedLevel = clamped;
    this.stage = this.getStageForLevel(clamped);
    this.ensureStageLoaded(this.stage); this.applyScaledGeometry(clamped);
    if (this.stage !== prevStage) {
      this.morphPending = true;
      if (this.stage === 1) { this.owner.resetActionStates(); }
      return true;
    }
    return false;
  }

  /**
   * Scales width, height, hitbox offsets, and collision radius around center without floor clipping.
   * @param {number} level - Clamped player level (1 to 10).
   * @returns {void}
   */
  applyScaledGeometry(level) {
    const ws = SharkyEvolution.WIDTH_SCALES[level];
    const hs = SharkyEvolution.HEIGHT_SCALES[level];
    const cx = this.owner.x + this.owner.width * 0.5;
    const cy = this.owner.y + this.owner.height * 0.5;
    this.owner.width = Math.round(SharkyEvolution.BASE_W * ws);
    this.owner.height = Math.round(SharkyEvolution.BASE_H * hs);
    this.applyScaledOffsets(ws, hs);
    this.owner.x = cx - this.owner.width * 0.5;
    this.owner.y = cy - this.owner.height * 0.5;
    if (this.owner.clampWorldBounds) { this.owner.clampWorldBounds(); }
  }

  /**
   * Adjusts hitbox margins and circular collision radius proportionally to the current morph scale.
   * @param {number} ws - Horizontal scale factor.
   * @param {number} hs - Vertical scale factor.
   * @returns {void}
   */
  applyScaledOffsets(ws, hs) {
    this.owner.offset.top = Math.round(152 * hs);
    this.owner.offset.bottom = Math.round(78 * hs);
    this.owner.offset.left = Math.round(58 * ws);
    this.owner.offset.right = Math.round(58 * ws);
    this.owner.collisionRadius = Math.round(SharkyEvolution.BASE_RADIUS * ((ws + hs) * 0.5));
  }

  /**
   * Reads and clears a pending morph event to trigger the evolution VFX burst.
   * @returns {boolean} True if a form transformation just occurred.
   */
  consumeMorphTrigger() {
    if (!this.morphPending) { return false; }
    this.morphPending = false;
    return true;
  }

  /**
   * Central &&-gate verifying owner sprite cache and evolved stage (>= 2) before override.
   * @returns {boolean} True when evolution sprite override should run.
   */
  canApplyEvolvedSprite() {
    return Boolean(this.owner && this.owner.imageCache && this.stage > 1);
  }

  /**
   * Synchronizes level and overrides owner.img from stage 2 onward in lockstep with CharacterAnimations.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} speed - Current swim speed in px/s.
   * @returns {void}
   */
  stepAndApplySprite(dtSec, speed) {
    this.animSec += dtSec + speed * 0;
    this.syncToLevel(this.owner.level);
    if (!this.canApplyEvolvedSprite()) { return; }
    const cat = this.stageSprites[this.stage];
    const state = this.owner.getActiveAnimationState();
    const list = this.resolveStateFrames(cat, state);
    const idx = this.resolveFrameIndex(state, list.length);
    const frame = this.owner.imageCache[list[idx]];
    if (frame) { this.owner.img = frame; }
  }

  /**
   * Maps a CharacterAnimations base or attack state key to the matching stage frame list.
   * @param {Object} cat - Active stage catalog.
   * @param {string} state - Active CharacterAnimations state key.
   * @returns {Array<string>} Ordered PNG path list for this state.
   */
  resolveStateFrames(cat, state) {
    if (state === "swim") { return cat.swim; }
    if (state === "longIdle") { return cat.longIdle; }
    if (state === "idle") { return cat.idle; }
    if (state === "eat") { return cat.eat; }
    if (state === "finSlap") { return cat.finSlap; }
    return this.resolveActionFrames(cat, state);
  }

  /**
   * Maps bubble, hurt, and death state keys to the matching stage frame list.
   * @param {Object} cat - Active stage catalog.
   * @param {string} state - Active CharacterAnimations state key.
   * @returns {Array<string>} Ordered PNG path list for this state.
   */
  resolveActionFrames(cat, state) {
    if (state === "bubbleNormalWith" || state === "bubbleNormalWithout") { return cat.bubbleNormal; }
    if (state === "bubblePoisonedWith" || state === "bubblePoisonedWithout") { return cat.bubblePoison; }
    if (state === "hurtNormal") { return cat.hurtNormal; }
    if (state === "hurtPoisoned") { return cat.hurtPoison; }
    if (state === "hurtElectricShock" || state === "hurtElectricShockAlt") { return cat.hurtElectro; }
    if (state.indexOf("dead") === 0) { return cat.dead; }
    return cat.idle;
  }

  /**
   * Computes the active frame index from owner.imageCounter for loops, one-shots, and terminal states.
   * @param {string} state - Active state key.
   * @param {number} len - Number of frames in the stage frame list.
   * @returns {number} Valid zero-based frame index.
   */
  resolveFrameIndex(state, len) {
    const raw = Math.max(0, this.owner.imageCounter - 1);
    if (state === "swim" || state === "idle") {
      return raw % len;
    }
    return Math.min(len - 1, raw);
  }

  /**
   * Cycles through all five evolution forms in debug mode (Lvl 1 -> 3 -> 5 -> 7 -> 10 -> 1).
   * @returns {number} Newly applied player level.
   */
  cycleToNextForm() {
    const nextIdx = this.stage % SharkyEvolution.STAGE_LEVELS.length;
    const targetLvl = SharkyEvolution.STAGE_LEVELS[nextIdx];
    this.applyDebugLevelState(targetLvl);
    this.syncToLevel(targetLvl);
    this.ensureStageLoaded(this.stage);
    this.owner.resetActionStates();
    this.owner.animations.update(false, false, 0, 0);
    this.stepAndApplySprite(0, 0);
    this.morphPending = true;
    return targetLvl;
  }

  /**
   * Updates level, EXP threshold, max HP, and max armor consistently for a direct form switch.
   * @param {number} targetLvl - Target player level (1 to 10).
   * @returns {void}
   */
  applyDebugLevelState(targetLvl) {
    const ch = this.owner;
    ch.level = targetLvl;
    ch.exp = CombatConfig.EXP_THRESHOLDS[targetLvl - 1] || 0;
    ch.maxHealth = CombatConfig.getMaxHp(targetLvl);
    ch.health = ch.maxHealth;
    ch.maxBubbleArmor = CombatConfig.getMaxBubbleArmor(targetLvl);
    if (ch.hasBubbleArmor) { ch.bubbleArmor = ch.maxBubbleArmor; }
    if (targetLvl >= 5 && ch.poisonAmmo < 3) { ch.poisonAmmo = 3; }
    if (!ch.isRangeModeUnlocked(ch.activeRangeMode)) { ch.activeRangeMode = "STUN"; }
  }
}
