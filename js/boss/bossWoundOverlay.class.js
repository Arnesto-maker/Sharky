/**
 * Manages the pre-baked assets/enemies/boss_wounded/stage-1..3 sprite family and Stage-3 blood trail by Boss HP.
 */
class BossWoundOverlay {
  owner = null;
  catalogs = {};
  evolution1 = null;
  mosasaurus = null;
  orcaPreloaded = false;
  trailTimerSec = 0;

  /**
   * Registers Mosasaurus Boss skin and loads legacy Orca wounds only when Orca is active.
   * @param {FinalBoss|null} [boss=null] - Owning FinalBoss instance.
   */
  constructor(boss = null) {
    this.owner = boss;
    if (boss) {
      this.mosasaurus = new BossMosasaurusSkin(boss);
      if (!this.mosasaurus.enabled) { this.ensureOrcaWoundsLoaded(); }
    }
  }

  /**
   * Lazily registers and promotes legacy Orca wound and Rage Evolution 1 sprites on demand.
   * @returns {void}
   */
  ensureOrcaWoundsLoaded() {
    if (this.orcaPreloaded || !this.owner) { return; }
    this.orcaPreloaded = true;
    this.registerAllStages(this.owner);
    this.registerEvolution1(this.owner);
    if (DrawableObject.hasBatchLoader()) { AssetBatchLoader.promotePrefix("assets/enemies/boss_"); }
  }

  /**
   * Returns whether visible bloody Boss wound sprites are permitted by the user's Blood VFX setting.
   * @returns {boolean} True when Blood Effects are enabled in Settings.
   */
  static isBloodAllowed() {
    if (typeof isBloodVfxEnabled === "function") { return Boolean(isBloodVfxEnabled()); }
    return true;
  }

  /**
   * Maps current Boss HP and maxHp to stage 0 (pristine), 1-3 (wounded), or 4 (Boss Evolution 1 < 40% HP).
   * @param {number} hp - Current Boss health points.
   * @param {number} maxHp - Maximum Boss health points.
   * @returns {number} Integer visual stage in [0, 4].
   */
  static computeStage(hp, maxHp) {
    const cap = Math.max(1, maxHp || 1000);
    if (hp >= cap) { return 0; }
    const ratio = hp / cap;
    if (ratio > 0.72) { return 1; }
    if (ratio > 0.52) { return 2; }
    if (ratio >= 0.4) { return 3; }
    return 4;
  }

  /**
   * Registers and preloads the Boss Evolution 1 (Rage Mode + fangs) sprite family.
   * @param {FinalBoss} boss - Owning FinalBoss instance providing loadSpriteRange and loadImages.
   * @returns {void}
   */
  registerEvolution1(boss) {
    const base = "assets/enemies/boss_evolution_1/";
    this.evolution1 = {
      floating: boss.loadSpriteRange(base + "floating/", 1, 13),
      attack: boss.loadSpriteRange(base + "attack/", 1, 6),
      hurt: boss.loadSpriteRange(base + "hurt/", 1, 4),
      dead: boss.loadSpriteRange(base + "dead/", 1, 6),
    };
    this.preloadStageCatalog(boss, this.evolution1);
  }

  /**
   * Builds and preloads floating (13), attack (6), hurt (4), and dead (6) catalogs for stages 1 to 3.
   * @param {FinalBoss} boss - Owning FinalBoss instance providing loadSpriteRange and loadImages.
   * @returns {void}
   */
  registerAllStages(boss) {
    for (let s = 1; s <= 3; s++) {
      const base = "assets/enemies/boss_wounded/stage-" + s + "/";
      const cat = {
        floating: boss.loadSpriteRange(base + "floating/", 1, 13),
        attack: boss.loadSpriteRange(base + "attack/", 1, 6),
        hurt: boss.loadSpriteRange(base + "hurt/", 1, 4),
        dead: boss.loadSpriteRange(base + "dead/", 1, 6),
      };
      this.catalogs[s] = cat;
      this.preloadStageCatalog(boss, cat);
    }
  }

  /**
   * Preloads all four mode frame arrays of one wounded stage into the Boss imageCache.
   * @param {FinalBoss} boss - Owning FinalBoss instance.
   * @param {Object} cat - Stage catalog mapping modes to path arrays.
   * @returns {void}
   */
  preloadStageCatalog(boss, cat) {
    boss.loadImages(cat.floating);
    boss.loadImages(cat.attack);
    boss.loadImages(cat.hurt);
    boss.loadImages(cat.dead);
  }

  /**
   * Resolves Rage Evolution 1 (< 40% HP), bloody Stage 1-3 wound frames, or null for pristine sprites.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {string} mode - Animation mode ("introduce", "floating", "attack", "hurt", or "dead").
   * @returns {Array<string>|null} Active sprite path array or null for pristine fallback.
   */
  resolveWoundedFrames(boss, mode) {
    if (this.mosasaurus && this.mosasaurus.enabled) { return this.mosasaurus.resolveFrames(mode, boss); }
    if (mode === "introduce") { return null; }
    const stage = BossWoundOverlay.computeStage(boss.hp, boss.maxHp);
    if ((stage === 4 || boss.hp <= 0) && this.evolution1) {
      return this.evolution1[mode] || this.evolution1.floating || null;
    }
    if (!BossWoundOverlay.isBloodAllowed() || stage <= 0 || !this.catalogs[stage]) { return null; }
    return this.catalogs[stage][mode] || this.catalogs[stage].floating || null;
  }

  /**
   * Returns Mosasaurus, Evolution-1 Rage, Stage-3 wounded, or pristine death frames.
   * @param {Array<string>} pristineDead - Default pristine Boss death frame paths.
   * @returns {Array<string>} Ordered 6-frame death sprite list for EdibleCorpse.
   */
  getCorpseDeathFrames(pristineDead) {
    if (this.mosasaurus && this.mosasaurus.enabled) { return this.mosasaurus.resolveDeathFrames(this.owner); }
    if (this.owner && BossWoundOverlay.computeStage(this.owner.hp, this.owner.maxHp) === 4 && this.evolution1) {
      return this.evolution1.dead;
    }
    if (BossWoundOverlay.isBloodAllowed() && this.catalogs[3] && this.catalogs[3].dead) {
      return this.catalogs[3].dead;
    }
    return pristineDead;
  }

  /**
   * Toggles the active Mosasaurus Boss skin and synchronizes the Boss HUD display title.
   * @param {BossHud|null} bossHud - Active BossHud instance.
   * @returns {boolean} True when handled.
   */
  toggleMosasaurusSkin(bossHud) {
    if (!this.mosasaurus) { return false; }
    if (this.mosasaurus.enabled) { this.ensureOrcaWoundsLoaded(); }
    this.mosasaurus.toggle(this.owner);
    if (bossHud) {
      bossHud.bossName = this.mosasaurus.getDisplayName();
      bossHud.syncDom();
    }
    return true;
  }

  /**
   * Emits one subtle trailing blood wisp every 0.45s while the Boss swims in critical Stage 3 (<= 33% HP).
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {GameEngine|null} engine - Active GameEngine instance.
   * @returns {void}
   */
  stepCriticalTrail(boss, dtSec, engine) {
    const stage = BossWoundOverlay.computeStage(boss.hp, boss.maxHp);
    if (!boss.active || boss.hp <= 0 || stage < 3 || !BossWoundOverlay.isBloodAllowed()) {
      this.trailTimerSec = 0; return;
    }
    this.trailTimerSec += dtSec;
    if (this.trailTimerSec < 0.45 || !boss.predatorCombat) { return; }
    this.trailTimerSec = 0;
    const bc = boss.getCollisionCenter(); const mouth = boss.getMouthPosition();
    boss.predatorCombat.emitCombatBlood(engine, bc.cx - mouth.dirX * 45, bc.cy + 12, -mouth.dirX, 1, 0.68);
  }
}
