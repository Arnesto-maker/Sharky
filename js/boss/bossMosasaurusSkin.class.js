/**
 * Manages the Colab-generated Mosasaurus Boss sprite family, proportional bounds, and live toggle to Orca.
 */
class BossMosasaurusSkin {
  enabled = true;
  catalog = null;
  stages = null;
  mosaBubble = null;
  orcaBubble = null;

  /**
   * Preloads Mosasaurus animation sprites, wound/Haki stages, and proportional bounds when active.
   * @param {FinalBoss|null} [boss=null] - Owning FinalBoss instance.
   */
  constructor(boss = null) {
    if (boss) {
      this.stages = new BossMosasaurusStages(boss);
      this.registerCatalog(boss);
      this.applyBossGeometry(boss);
    }
  }

  /**
   * Builds and preloads all five animation mode sprite sequences for the Mosasaurus Boss.
   * @param {FinalBoss} boss - Owning FinalBoss instance providing loadSpriteRange and loadImages.
   * @returns {void}
   */
  registerCatalog(boss) {
    const base = "assets/enemies/mosasaurus_boss/";
    this.catalog = {
      introduce: boss.loadSpriteRange(base + "introduce/", 1, 10),
      floating: boss.loadSpriteRange(base + "floating/", 1, 13),
      attack: boss.loadSpriteRange(base + "attack/", 1, 6),
      hurt: boss.loadSpriteRange(base + "hurt/", 1, 4),
      dead: boss.loadSpriteRange(base + "dead/", 1, 6),
    };
    this.preloadCatalog(boss);
    this.registerBubbleCatalog(boss);
    if (this.enabled) { boss.IMAGES_SWIM = this.catalog.floating; }
  }

  /**
   * Builds the eight custom elliptical Mosasaurus Bubble Armor sprite paths.
   * @returns {{idle: Array<string>, hit: Array<string>, pop: Array<string>}} Bubble sprite catalog.
   */
  buildMosaBubbleCatalog() {
    const b = "assets/enemies/mosasaurus_boss/bubble/";
    return {
      idle: [b + "bubble_idle_01.png", b + "bubble_idle_02.png", b + "bubble_idle_03.png", b + "bubble_idle_04.png"],
      hit: [b + "bubble_hit_01.png", b + "bubble_hit_02.png"],
      pop: [b + "bubble_pop_01.png", b + "bubble_pop_02.png"],
    };
  }

  /**
   * Saves Orca bubble sprites and preloads the elliptical Mosasaurus bubble sprites into BubbleArmorEffect.
   * @param {FinalBoss|null} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  registerBubbleCatalog(boss) {
    if (!boss || !boss.bubbleEffect) { return; }
    const fx = boss.bubbleEffect;
    this.orcaBubble = { idle: fx.IDLE_FRAMES, hit: fx.HIT_FRAMES, pop: fx.POP_FRAMES };
    this.mosaBubble = this.buildMosaBubbleCatalog();
    fx.loadImages(this.mosaBubble.idle);
    fx.loadImages(this.mosaBubble.hit);
    fx.loadImages(this.mosaBubble.pop);
  }

  /**
   * Assigns an idle/hit/pop sprite triple to the Boss BubbleArmorEffect instance.
   * @param {FinalBoss|null} boss - Owning FinalBoss instance.
   * @param {{idle: Array<string>, hit: Array<string>, pop: Array<string>}|null} set - Target bubble sprite set.
   * @returns {void}
   */
  applyBubbleFrames(boss, set) {
    if (!boss || !boss.bubbleEffect || !set) { return; }
    boss.bubbleEffect.IDLE_FRAMES = set.idle;
    boss.bubbleEffect.HIT_FRAMES = set.hit;
    boss.bubbleEffect.POP_FRAMES = set.pop;
  }

  /**
   * Preloads every Mosasaurus animation mode array into the Boss imageCache.
   * @param {FinalBoss} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  preloadCatalog(boss) {
    boss.loadImages(this.catalog.introduce);
    boss.loadImages(this.catalog.floating);
    boss.loadImages(this.catalog.attack);
    boss.loadImages(this.catalog.hurt);
    boss.loadImages(this.catalog.dead);
  }

  /**
   * Applies either Mosasaurus or Orca bounding box dimensions and hitbox offsets to the Boss.
   * @param {FinalBoss|null} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  applyBossGeometry(boss) {
    if (!boss) { return; }
    if (this.enabled) { this.applyMosasaurusBounds(boss); return; }
    this.applyOrcaBounds(boss);
  }

  /**
   * Configures wide 860x700 Mosasaurus bounds preserving native 2.1:1 proportions inside the Bubble Armor.
   * @param {FinalBoss} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  applyMosasaurusBounds(boss) {
    boss.width = 860; boss.height = 700;
    boss.offset.top = 338; boss.offset.bottom = 115;
    boss.offset.left = 22; boss.offset.right = 80;
    boss.bubbleDrawW = 1180; boss.bubbleDrawH = 760;
    if (this.catalog) { boss.IMAGES_SWIM = this.catalog.floating; }
    this.applyBubbleFrames(boss, this.mosaBubble);
  }

  /**
   * Restores native 602x700 Orca Final Boss bounds, hitbox offsets, and spherical Bubble Armor.
   * @param {FinalBoss} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  applyOrcaBounds(boss) {
    boss.width = 602; boss.height = 700;
    boss.offset.top = 231; boss.offset.bottom = 77;
    boss.offset.left = 59; boss.offset.right = 59;
    boss.bubbleDrawW = 997.5; boss.bubbleDrawH = 997.5;
    if (boss.FRAMES_FLOAT) { boss.IMAGES_SWIM = boss.FRAMES_FLOAT; }
    this.applyBubbleFrames(boss, this.orcaBubble);
  }

  /**
   * Resolves the ordered Mosasaurus sprite paths for the active HP stage and animation mode.
   * @param {string} mode - Animation mode key ("introduce", "floating", "attack", "hurt", or "dead").
   * @param {FinalBoss|null} [boss=null] - Owning FinalBoss instance for wound and Haki stage resolution.
   * @returns {Array<string>|null} Active sprite path array or null when inactive.
   */
  resolveFrames(mode, boss = null) {
    if (!this.enabled || !this.catalog) { return null; }
    if (this.stages && boss) { return this.stages.resolveFrames(boss, mode, this.catalog); }
    if (this.catalog[mode]) { return this.catalog[mode]; }
    return this.catalog.floating;
  }

  /**
   * Resolves Mosasaurus Haki, Stage-3 wounded, or pristine death sprites for EdibleCorpse.
   * @param {FinalBoss|null} boss - Defeated FinalBoss instance.
   * @returns {Array<string>} Ordered 6-frame death sprite list.
   */
  resolveDeathFrames(boss) {
    if (this.stages && this.catalog) { return this.stages.resolveDeathFrames(boss, this.catalog.dead); }
    return this.catalog.dead;
  }

  /**
   * Returns the active Boss stealth medallion icon path for VISIBLE (!) or GONE (?).
   * @param {boolean} gone - True when the Boss perceives Sharky as hidden in sea-floor flora.
   * @returns {string} Relative icon path for the Boss HUD emblem.
   */
  resolveEmblemSrc(gone) {
    if (this.enabled && this.stages) { return this.stages.resolveEmblemPath(gone); }
    if (gone) { return "assets/hud/icons/menu/boss-emblem-gone.png"; }
    return "assets/hud/icons/menu/boss-emblem.png";
  }

  /**
   * Returns the active Boss HUD title matching the currently enabled Boss species.
   * @returns {string} Display title string for the Boss HUD.
   */
  getDisplayName() {
    if (this.enabled) { return "MOSASAURUS"; }
    return "PREDATOR BOSS";
  }

  /**
   * Toggles between the Mosasaurus Boss and the native Orca Boss and refreshes live sprite state.
   * @param {FinalBoss|null} boss - Owning FinalBoss instance.
   * @returns {boolean} True when Mosasaurus skin is active after toggling.
   */
  toggle(boss) {
    this.enabled = !this.enabled;
    this.applyBossGeometry(boss);
    this.refreshActiveSprite(boss);
    this.syncDebugButtonDom();
    return this.enabled;
  }

  /**
   * Re-binds the Boss current image reference immediately after switching active Boss skins.
   * @param {FinalBoss|null} boss - Owning FinalBoss instance.
   * @returns {void}
   */
  refreshActiveSprite(boss) {
    if (!boss) { return; }
    const list = boss.getFramesForMode(boss.animMode);
    if (!list || list.length === 0) { return; }
    boss.frameIdx = boss.frameIdx % list.length;
    boss.img = boss.imageCache[list[boss.frameIdx]];
  }

  /**
   * Updates the F9 debug toggle button label and active highlight state for Boss species switching.
   * @returns {void}
   */
  syncDebugButtonDom() {
    let label = "BOSS: ORCA";
    if (this.enabled) { label = "BOSS: MOSA"; }
    if (typeof renderTextById === "function") { renderTextById("dbg-btn-mosa", label); }
    if (typeof setElementClassStateDom === "function") {
      setElementClassStateDom("dbg-btn-mosa", "debug-btn--active", this.enabled);
    }
  }
}
