/**
 * Manages Mosasaurus Stage 1-3 wound sprites, Rage Evolution 1 (< 40% HP), stealth emblems, and species SFX routing.
 */
class BossMosasaurusStages {
  static EMBLEM_PATHS = [
    "assets/hud/icons/menu/mosasaurus-emblem.png",
    "assets/hud/icons/menu/mosasaurus-emblem-gone.png",
    "assets/hud/icons/menu/boss-emblem.png",
    "assets/hud/icons/menu/boss-emblem-gone.png",
  ];
  woundedCatalogs = {};
  evolution1 = null;
  visibleEmblem = "assets/hud/icons/menu/mosasaurus-emblem.png";
  goneEmblem = "assets/hud/icons/menu/mosasaurus-emblem-gone.png";

  /**
   * Registers and preloads all three Mosasaurus wound stages and Rage Evolution 1 into imageCache.
   * @param {FinalBoss|null} [boss=null] - Owning FinalBoss instance.
   */
  constructor(boss = null) {
    if (boss) {
      this.registerAllStages(boss);
      this.registerEvolution1(boss);
      this.preloadEmblems(boss);
    }
  }

  /**
   * Safely ignores rejected image decode promises without unhandled console warnings.
   * @returns {void}
   */
  static ignoreDecodeError() {}

  /**
   * Registers and decodes all four Boss stealth emblem icons at queue positions 0-3 during boot.
   * @returns {void}
   */
  static preloadBossEmblemsEarly() {
    const paths = BossMosasaurusStages.EMBLEM_PATHS;
    for (let i = 0; i < paths.length; i++) {
      const img = DrawableObject.getOrCreateImage(paths[i], 0);
      if (img && img.decode) {
        const p = img.decode();
        if (p && p.catch) { p.catch(BossMosasaurusStages.ignoreDecodeError); }
      }
    }
  }

  /**
   * Binds all four pre-registered Boss stealth emblem icons into the Boss imageCache.
   * @param {FinalBoss} boss - Owning FinalBoss instance providing loadImages.
   * @returns {void}
   */
  preloadEmblems(boss) {
    boss.loadImages(BossMosasaurusStages.EMBLEM_PATHS);
    BossMosasaurusStages.preloadBossEmblemsEarly();
  }

  /**
   * Builds floating (13), attack (6), hurt (4), and dead (6) path arrays under a stage root folder.
   * @param {FinalBoss} boss - Owning FinalBoss instance providing loadSpriteRange.
   * @param {string} base - Relative stage asset directory ending with a slash.
   * @returns {{floating: Array<string>, attack: Array<string>, hurt: Array<string>, dead: Array<string>}} Mode catalog.
   */
  buildStageCatalog(boss, base) {
    return {
      floating: boss.loadSpriteRange(base + "floating/", 1, 13),
      attack: boss.loadSpriteRange(base + "attack/", 1, 6),
      hurt: boss.loadSpriteRange(base + "hurt/", 1, 4),
      dead: boss.loadSpriteRange(base + "dead/", 1, 6),
    };
  }

  /**
   * Preloads all four combat mode sprite arrays of one stage catalog into the Boss imageCache.
   * @param {FinalBoss} boss - Owning FinalBoss instance providing loadImages.
   * @param {{floating: Array<string>, attack: Array<string>, hurt: Array<string>, dead: Array<string>}} cat - Stage catalog.
   * @returns {void}
   */
  preloadCatalog(boss, cat) {
    boss.loadImages(cat.floating, 2);
    boss.loadImages(cat.attack, 2);
    boss.loadImages(cat.hurt, 2);
    boss.loadImages(cat.dead, 2);
  }

  /**
   * Registers and preloads Mosasaurus wounded Stage 1 through Stage 3 sprite families.
   * @param {FinalBoss} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  registerAllStages(boss) {
    for (let s = 1; s <= 3; s++) {
      const cat = this.buildStageCatalog(boss, "assets/enemies/mosasaurus_wounded/stage-" + s + "/");
      this.woundedCatalogs[s] = cat;
      this.preloadCatalog(boss, cat);
    }
  }

  /**
   * Registers and preloads the Mosasaurus Rage Evolution 1 (< 40% HP) sprite family.
   * @param {FinalBoss} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  registerEvolution1(boss) {
    this.evolution1 = this.buildStageCatalog(boss, "assets/enemies/mosasaurus_evolution_1/");
    this.preloadCatalog(boss, this.evolution1);
  }

  /**
   * Resolves Rage Evolution 1, Blood-VFX-gated Stage 1-3 wound sprites, or pristine Mosasaurus frames.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {string} mode - Animation mode ("introduce", "floating", "attack", "hurt", or "dead").
   * @param {Object} pristine - Pristine Mosasaurus sprite catalog.
   * @returns {Array<string>} Ordered sprite path array for the active stage and mode.
   */
  resolveFrames(boss, mode, pristine) {
    if (mode === "introduce") { return pristine.introduce; }
    const stage = BossWoundOverlay.computeStage(boss.hp, boss.maxHp);
    if ((stage === 4 || boss.hp <= 0) && this.evolution1) {
      return this.evolution1[mode] || this.evolution1.floating;
    }
    if (BossWoundOverlay.isBloodAllowed() && stage >= 1 && this.woundedCatalogs[stage]) {
      return this.woundedCatalogs[stage][mode] || this.woundedCatalogs[stage].floating;
    }
    return pristine[mode] || pristine.floating;
  }

  /**
   * Resolves Mosasaurus Rage, Stage-3 wounded, or pristine death sprites for EdibleCorpse.
   * @param {FinalBoss|null} boss - Defeated FinalBoss instance.
   * @param {Array<string>} pristineDead - Pristine Mosasaurus 6-frame death sprite list.
   * @returns {Array<string>} Ordered 6-frame death sprite list.
   */
  resolveDeathFrames(boss, pristineDead) {
    if (boss && BossWoundOverlay.computeStage(boss.hp, boss.maxHp) === 4 && this.evolution1) {
      return this.evolution1.dead;
    }
    if (BossWoundOverlay.isBloodAllowed() && this.woundedCatalogs[3]) {
      return this.woundedCatalogs[3].dead;
    }
    return pristineDead;
  }

  /**
   * Returns the Mosasaurus VISIBLE (!) or GONE (?) stealth medallion icon path.
   * @param {boolean} gone - True when Sharky is hidden from the Boss in sea-floor flora.
   * @returns {string} Relative icon path for the Boss HUD emblem.
   */
  resolveEmblemPath(gone) {
    if (gone) { return this.goneEmblem; }
    return this.visibleEmblem;
  }

  /**
   * Checks whether the Mosasaurus Boss species skin is currently active on the Boss.
   * @param {FinalBoss|null} boss - Active FinalBoss instance.
   * @returns {boolean} True when Mosasaurus skin is active.
   */
  static isMosaActive(boss) {
    return Boolean(boss && boss.woundOverlay && boss.woundOverlay.mosasaurus && boss.woundOverlay.mosasaurus.enabled);
  }

  /**
   * Plays species-specific Mosasaurus SFX when active or falls back to the Orca SFX key.
   * @param {FinalBoss|null} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @param {string} mosaKey - Registered AudioCatalog key for Mosasaurus.
   * @param {string} orcaKey - Fallback AudioCatalog key when Orca is active (empty to skip).
   * @returns {void}
   */
  static playBossSfx(boss, engine, mosaKey, orcaKey) {
    if (!engine || !engine.audioManager) { return; }
    let key = orcaKey;
    if (BossMosasaurusStages.isMosaActive(boss)) { key = mosaKey; }
    if (key) { engine.audioManager.playSynthTone(key); }
  }
}
