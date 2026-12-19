/**
 * Steuert Sharkys 5-stufige Evolution (Level 1 Gen-Z Reef Sharky bis Level 10 Ur-Megalodon) ueber alle 16 States.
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
   * Bindet das Evolutionssystem an Character und laedt alle Stufen-Sequenzen in imageCache vor.
   * @param {Character} owner - Spielbarer Sharky.
   */
  constructor(owner) {
    this.owner = owner;
    this.registerAllStageCatalogs();
    this.owner.loadImages(this.getAllEvolutionPaths());
  }

  /**
   * Registriert fuer die Morph-Stufen 2 bis 5 alle 11 Animations-Sequenzen exakt nach Bestands-Sharky.
   * @returns {void}
   */
  registerAllStageCatalogs() {
    for (let s = 2; s <= 5; s++) {
      const base = "assets/sharkie/evolution/stage-" + s + "/";
      this.stageSprites[s] = this.buildStageCatalog(base);
    }
  }

  /**
   * Erzeugt Basis- (8), Schlaf- (14), Schwimm- (12), Fress- (4) und Fin-Slap-Listen (8) einer Stufe.
   * @param {string} base - Basisordner der Stufe.
   * @returns {Object} Katalogobjekt aller Zustands-Frame-Arrays.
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
   * Ergaenzt Blasen-, Treffer- und Todes-Frame-Listen im Stufenkatalog.
   * @param {Object} cat - Ziel-Stufenkatalog.
   * @param {string} base - Basisordner der Stufe.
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
   * Sammelt alle Evolutions-Sprite-Pfade aller 4 Stufen zum einmaligen Preloading.
   * @returns {Array<string>} Flache Liste aller Evolutions-PNG-Pfade.
   */
  getAllEvolutionPaths() {
    const paths = [];
    for (let s = 2; s <= 5; s++) {
      this.appendCatalogPaths(paths, this.stageSprites[s]);
    }
    return paths;
  }

  /**
   * Haengt alle Frame-Pfade eines einzelnen Stufenkatalogs per klassischer for-Schleife an.
   * @param {Array<string>} out - Ziel-Array fuer Pfade.
   * @param {Object} cat - Stufenkatalog.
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
   * Ermittelt die aktive Morph-Stufe (1 bis 5) fuer ein gegebenes Spielerlevel (1 bis 10).
   * @param {number} level - Aktuelles Spielerlevel.
   * @returns {number} Morph-Stufe von 1 bis 5.
   */
  getStageForLevel(level) {
    const clamped = Math.max(1, Math.min(10, Math.round(level || 1)));
    return SharkyEvolution.STAGE_BY_LEVEL[clamped];
  }

  /**
   * Liefert den englischen Kurznamen der aktuellen Evolutionsform fuer HUD und Debug-Anzeige.
   * @returns {string} Englischer Stufenname.
   */
  getStageLabel() {
    return SharkyEvolution.STAGE_LABELS[this.stage] || "REEF";
  }

  /**
   * Synchronisiert Morph-Stufe, 2025-Koerperproportionen und Hitboxen bei Level-Aenderung.
   * @param {number} level - Aktuelles Spielerlevel (1 bis 10).
   * @returns {boolean} True wenn ein sichtbarer Morph-Stufenwechsel ausgeloest wurde.
   */
  syncToLevel(level) {
    const clamped = Math.max(1, Math.min(10, Math.round(level || 1)));
    if (clamped === this.syncedLevel) { return false; }
    const prevStage = this.stage;
    this.syncedLevel = clamped;
    this.stage = this.getStageForLevel(clamped);
    this.applyScaledGeometry(clamped);
    if (this.stage !== prevStage) {
      this.morphPending = true;
      if (this.stage === 1) { this.owner.resetActionStates(); }
      return true;
    }
    return false;
  }

  /**
   * Skaliert Breite, Hoehe, Hitbox-Offsets und Kollisionsradius zentriert ohne Boden-Clipping.
   * @param {number} level - Geklemmtes Spielerlevel (1 bis 10).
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
    if (typeof this.owner.clampWorldBounds === "function") { this.owner.clampWorldBounds(); }
  }

  /**
   * Passt Hitbox-Raender und Kreiskollisions-Radius proportional zur aktuellen Morph-Groesse an.
   * @param {number} ws - Horizontaler Wachstumsfaktor.
   * @param {number} hs - Vertikaler Wachstumsfaktor.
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
   * Liest und quittiert ein ausstehendes Morph-Ereignis zum Starten des Evolution-VFX-Bursts.
   * @returns {boolean} True wenn gerade ein Formwandel stattgefunden hat.
   */
  consumeMorphTrigger() {
    if (!this.morphPending) { return false; }
    this.morphPending = false;
    return true;
  }

  /**
   * Synchronisiert Level und ueberschreibt owner.img ab Stufe 2 taktsynchron zu CharacterAnimations.
   * @param {number} dtSec - Fester Simulationsschritt in Sekunden.
   * @param {number} speed - Aktuelle Schwimmgeschwindigkeit in px/s.
   * @returns {void}
   */
  stepAndApplySprite(dtSec, speed) {
    this.animSec += dtSec + speed * 0;
    this.syncToLevel(this.owner.level);
    if (this.stage <= 1) { return; }
    const cat = this.stageSprites[this.stage];
    const state = this.owner.getActiveAnimationState();
    const list = this.resolveStateFrames(cat, state);
    const idx = this.resolveFrameIndex(state, list.length);
    const frame = this.owner.imageCache[list[idx]];
    if (frame) { this.owner.img = frame; }
  }

  /**
   * Ordnet einen CharacterAnimations-Basis- oder Angriffs-State der passenden Stufen-Frame-Liste zu.
   * @param {Object} cat - Aktiver Stufenkatalog.
   * @param {string} state - Aktiver CharacterAnimations-State-Key.
   * @returns {Array<string>} Geordnete PNG-Pfadliste fuer diesen Zustand.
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
   * Ordnet Blasen-, Treffer- und Todes-States der passenden Stufen-Frame-Liste zu.
   * @param {Object} cat - Aktiver Stufenkatalog.
   * @param {string} state - Aktiver CharacterAnimations-State-Key.
   * @returns {Array<string>} Geordnete PNG-Pfadliste fuer diesen Zustand.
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
   * Berechnet den aktiven Frame-Index aus owner.imageCounter fuer Loops, One-Shots und Terminal-States.
   * @param {string} state - Aktiver State-Key.
   * @param {number} len - Anzahl der Frames in der Stufen-Liste.
   * @returns {number} Gueltiger 0-basierter Frame-Index.
   */
  resolveFrameIndex(state, len) {
    const raw = Math.max(0, this.owner.imageCounter - 1);
    if (state === "swim" || state === "idle") {
      return raw % len;
    }
    return Math.min(len - 1, raw);
  }

  /**
   * Schaltet im Debug-Modus zyklisch durch alle 5 Evolutionsformen (Lvl 1 -> 3 -> 5 -> 7 -> 10 -> 1).
   * @returns {number} Neu gesetztes Spielerlevel.
   */
  cycleToNextForm() {
    const nextIdx = this.stage % SharkyEvolution.STAGE_LEVELS.length;
    const targetLvl = SharkyEvolution.STAGE_LEVELS[nextIdx];
    this.applyDebugLevelState(targetLvl);
    this.syncToLevel(targetLvl);
    this.owner.resetActionStates();
    this.owner.animations.update(false, false, 0, 0);
    this.stepAndApplySprite(0, 0);
    this.morphPending = true;
    return targetLvl;
  }

  /**
   * Setzt Level, EXP-Schwelle, Max-HP und Max-Armor konsistent fuer einen direkten Formwechsel.
   * @param {number} targetLvl - Ziellevel (1 bis 10).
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
