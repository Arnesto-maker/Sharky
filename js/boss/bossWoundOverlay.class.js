/**
 * Manages the pre-baked assets/enemies/boss_wounded/stage-1..3 sprite family and Stage-3 blood trail by Boss HP.
 */
class BossWoundOverlay {
  catalogs = {};
  trailTimerSec = 0;

  /**
   * Registers and preloads all three boss_wounded sprite stages into the owning FinalBoss imageCache.
   * @param {FinalBoss|null} [boss=null] - Owning FinalBoss instance.
   */
  constructor(boss = null) {
    if (boss) { this.registerAllStages(boss); }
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
   * Maps current Boss HP and maxHp to deterministic wound stage 0 (unscathed) through 3 (critical).
   * @param {number} hp - Current Boss health points.
   * @param {number} maxHp - Maximum Boss health points.
   * @returns {number} Integer wound stage in [0, 3].
   */
  static computeStage(hp, maxHp) {
    const cap = Math.max(1, maxHp || 1000);
    if (hp >= cap) { return 0; }
    const ratio = hp / cap;
    if (ratio > 0.66) { return 1; }
    if (ratio > 0.33) { return 2; }
    return 3;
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
   * Resolves the active wounded frame list for a mode, or null when Stage 0 / Blood Effects OFF applies.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {string} mode - Animation mode ("introduce", "floating", "attack", "hurt", or "dead").
   * @returns {Array<string>|null} Wounded sprite path array or null for pristine fallback.
   */
  resolveWoundedFrames(boss, mode) {
    if (mode === "introduce" || !BossWoundOverlay.isBloodAllowed()) { return null; }
    let stage = BossWoundOverlay.computeStage(boss.hp, boss.maxHp);
    if (boss.hp <= 0) { stage = 3; }
    if (stage <= 0 || !this.catalogs[stage]) { return null; }
    return this.catalogs[stage][mode] || this.catalogs[stage].floating || null;
  }

  /**
   * Returns Stage-3 wounded death frames when Blood Effects are ON, or pristine death frames otherwise.
   * @param {Array<string>} pristineDead - Default pristine Boss death frame paths.
   * @returns {Array<string>} Ordered 6-frame death sprite list for EdibleCorpse.
   */
  getCorpseDeathFrames(pristineDead) {
    if (BossWoundOverlay.isBloodAllowed() && this.catalogs[3] && this.catalogs[3].dead) {
      return this.catalogs[3].dead;
    }
    return pristineDead;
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
