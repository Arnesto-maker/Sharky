/**
 * Preloads Dark Abyss layers and Stage-2 Jurassic creatures, bakes Abyss surfaces, and swaps themes.
 */
class Stage2AbyssBuilder {
  static abyssCache = {};
  static respawnCursor = 0;
  static respawnCount = 0;
  static STAGE2_MAX_ENEMIES = 33;

  /**
   * Registers dark background planes, dark floor bottles, and all 58 Stage-2 creature sprites.
   * @returns {void}
   */
  static preloadAllStage2Assets() {
    const bgPaths = [
      "assets/background/layers/water/dark-1.png", "assets/background/layers/water/dark-2.png",
      "assets/background/layers/midground-1/dark-1.png", "assets/background/layers/midground-1/dark-2.png",
      "assets/background/layers/midground-2/dark-1.png", "assets/background/layers/midground-2/dark-2.png",
      "assets/hud/poison-bottles/dark-left.png", "assets/hud/poison-bottles/dark-right.png",
    ];
    Stage2AbyssBuilder.registerPathList(bgPaths);
    Stage2AbyssBuilder.registerSpeciesSprites("ophthalmosaurus", "bite", 6, 5, 4);
    Stage2AbyssBuilder.registerSpeciesSprites("hybodus", "bite", 6, 5, 4);
    Stage2AbyssBuilder.registerSpeciesSprites("vampyronassa", "pulse", 5, 5, 4);
    Stage2AbyssBuilder.registerSpeciesSprites("belemnite", "jet", 5, 5, 4);
  }

  /**
   * Registers an ordered array of image paths in DrawableObject.assetRegistry with wave priority.
   * @param {Array<string>} paths - Relative asset paths to register.
   * @param {number} [priority=2] - Wave priority (default 2: lazy background wave).
   * @returns {void}
   */
  static registerPathList(paths, priority = 2) {
    for (let i = 0; i < paths.length; i++) {
      DrawableObject.getOrCreateImage(paths[i], priority);
    }
  }

  /**
   * Registers swim, action, and dead PNG frames for one Stage-2 Jurassic species in Wave 2.
   * @param {string} species - Folder name inside assets/enemies/stage2/.
   * @param {string} action - Action subfolder ("bite", "pulse", or "jet").
   * @param {number} swimCount - Swim frame count.
   * @param {number} actCount - Action frame count.
   * @param {number} deadCount - Death frame count.
   * @returns {void}
   */
  static registerSpeciesSprites(species, action, swimCount, actCount, deadCount) {
    const base = "assets/enemies/stage2/" + species + "/";
    Stage2AbyssBuilder.registerRange(base + "swim/", swimCount, 2);
    Stage2AbyssBuilder.registerRange(base + action + "/", actCount, 2);
    Stage2AbyssBuilder.registerRange(base + "dead/", deadCount, 2);
  }

  /**
   * Registers numbered PNG frames 1..count inside a folder path with wave priority.
   * @param {string} prefix - Folder path ending with slash.
   * @param {number} count - Total frame count.
   * @param {number} [priority=2] - Wave priority (default 2: lazy background wave).
   * @returns {void}
   */
  static registerRange(prefix, count, priority = 2) {
    for (let i = 1; i <= count; i++) {
      DrawableObject.getOrCreateImage(prefix + i + ".png", priority);
    }
  }

  /**
   * Returns a 1-time pre-baked Abyss-indigo tinted OffscreenCanvas preserving original alpha mask.
   * @param {HTMLImageElement|OffscreenCanvas} source - Source image or spritesheet.
   * @param {string} key - Stable cache key.
   * @param {number} w - Target surface width.
   * @param {number} h - Target surface height.
   * @param {number} [sx=0] - Source slice X coordinate.
   * @param {number} [sy=0] - Source slice Y coordinate.
   * @param {number} [sw=0] - Source slice width (defaults to w).
   * @param {number} [sh=0] - Source slice height (defaults to h).
   * @returns {OffscreenCanvas|HTMLImageElement} Cached Abyss-tinted surface or raw fallback.
   */
  static getOrBakeAbyssSurface(source, key, w, h, sx = 0, sy = 0, sw = 0, sh = 0) {
    if (!DrawableObject.hasOffscreenCanvas() || !source || w <= 0 || h <= 0) { return source; }
    if (!Stage2AbyssBuilder.abyssCache[key]) {
      Stage2AbyssBuilder.abyssCache[key] = Stage2AbyssBuilder.bakeAbyssCanvas(source, w, h, sx, sy, sw || w, sh || h);
    }
    return Stage2AbyssBuilder.abyssCache[key];
  }

  /**
   * Rasterizes one multiply + indigo-tint + destination-in alpha-masked Abyss surface.
   * @param {HTMLImageElement|OffscreenCanvas} source - Source image element.
   * @param {number} w - Output width.
   * @param {number} h - Output height.
   * @param {number} sx - Source slice X.
   * @param {number} sy - Source slice Y.
   * @param {number} sw - Source slice width.
   * @param {number} sh - Source slice height.
   * @returns {OffscreenCanvas} Pre-baked Abyss surface.
   */
  static bakeAbyssCanvas(source, w, h, sx, sy, sw, sh) {
    const surf = new OffscreenCanvas(w, h);
    const ctx = surf.getContext("2d");
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
    ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = "#2b4980"; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = "rgba(10, 26, 56, 0.34)"; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    return surf;
  }

  /**
   * Builds 33 barrier-safe Jurassic deep-sea creatures distributed across Stage 2 (Dark Abyss).
   * @param {WorldSpawner} spawner - Active WorldSpawner instance.
   * @returns {Array<Enemy>} Stage-2 creature roster (Ophthalmosaurus, Hybodus, Vampyronassa, Belemnite).
   */
  static buildStage2Enemies(spawner) {
    const list = [];
    Stage2AbyssBuilder.appendSwimmers(spawner, list);
    Stage2AbyssBuilder.appendCephalopods(spawner, list);
    return list;
  }

  /**
   * Appends 8 Ophthalmosaurus and 8 Hybodus patrols safely spaced around rock barriers.
   * @param {WorldSpawner} spawner - Active WorldSpawner instance.
   * @param {Array<Enemy>} list - Target enemy list.
   * @returns {void}
   */
  static appendSwimmers(spawner, list) {
    const oph = [[960, 320, 0.0], [1920, 290, 0.5], [2720, 340, 1.0], [3620, 560, 1.5], [4340, 580, 2.0], [5060, 310, 2.5], [6120, 360, 3.0], [7440, 300, 3.5]];
    const hyb = [[1120, 480, 0.3], [2180, 430, 0.8], [2920, 520, 1.3], [3860, 620, 1.8], [4620, 540, 2.3], [5960, 600, 2.8], [6420, 610, 3.3], [7720, 430, 3.8]];
    for (let i = 0; i < oph.length; i++) {
      list.push(new Ophthalmosaurus(spawner.canvas, spawner.createConfig(oph[i][0], oph[i][1], { cycleTime: oph[i][2] })));
    }
    for (let j = 0; j < hyb.length; j++) {
      list.push(new Hybodus(spawner.canvas, spawner.createConfig(hyb[j][0], hyb[j][1], { cycleTime: hyb[j][2] })));
    }
  }

  /**
   * Appends 9 Vampyronassa (ELECTRO) and 8 Belemnite (POISON) patrols across Stage 2.
   * @param {WorldSpawner} spawner - Active WorldSpawner instance.
   * @param {Array<Enemy>} list - Target enemy list.
   * @returns {void}
   */
  static appendCephalopods(spawner, list) {
    const vamp = [[880, 540, 0.2], [1640, 360, 0.8], [2420, 290, 1.4], [3440, 580, 2.0], [4120, 610, 2.6], [4920, 520, 3.2], [6000, 640, 3.8], [6880, 330, 4.4], [7260, 290, 5.0]];
    const bele = [[1220, 250, 0.4], [2040, 240, 1.0], [2980, 410, 1.6], [3980, 540, 2.2], [4780, 320, 2.8], [5160, 260, 3.4], [6340, 300, 4.0], [7700, 280, 4.6]];
    for (let i = 0; i < vamp.length; i++) {
      list.push(new Vampyronassa(spawner.canvas, spawner.createConfig(vamp[i][0], vamp[i][1], { cycleTime: vamp[i][2] })));
    }
    for (let j = 0; j < bele.length; j++) {
      list.push(new Belemnite(spawner.canvas, spawner.createConfig(bele[j][0], bele[j][1], { cycleTime: bele[j][2] })));
    }
  }

  /**
   * Continuously spawns Stage-2 offscreen reinforcements up to 33 active creatures cycling all 4 species.
   * @param {WorldSpawner} spawner - Active WorldSpawner instance.
   * @param {Character} char - Playable Sharky instance.
   * @param {Array<EdibleCorpse>} corpses - Active edible corpses.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} True when a Stage-2 reinforcement spawned.
   */
  static stepStage2Respawn(spawner, char, corpses, dtSec) {
    if (!char || char.isDead) { return false; }
    if (spawner.getAllEnemies().length >= Stage2AbyssBuilder.STAGE2_MAX_ENEMIES) {
      spawner.respawnTimerSec = 0; return false;
    }
    spawner.respawnTimerSec += dtSec;
    if (spawner.respawnTimerSec < spawner.respawnIntervalSec) { return false; }
    spawner.respawnTimerSec = 0;
    const anchor = spawner.selectOffscreenAnchor(char);
    const seq = Stage2AbyssBuilder.respawnCount; Stage2AbyssBuilder.respawnCount += 1;
    spawner.soloEnemies.push(Stage2AbyssBuilder.createRespawnCreature(spawner, anchor, seq));
    return true;
  }

  /**
   * Instantiates one cycling Jurassic deep-sea creature for Stage-2 reinforcements.
   * @param {WorldSpawner} spawner - Active WorldSpawner instance.
   * @param {{x: number, y: number, minY: number, maxY: number}} anchor - Safe offscreen anchor.
   * @param {number} seq - Deterministic sequence counter.
   * @returns {Enemy} Newly created Stage-2 enemy.
   */
  static createRespawnCreature(spawner, anchor, seq) {
    const slot = seq % 4;
    const cfg = spawner.createConfig(anchor.x, anchor.y, { cycleTime: (seq % 6) * 0.6, minY: anchor.minY, maxY: anchor.maxY });
    if (slot === 0) { return new Ophthalmosaurus(spawner.canvas, cfg); }
    if (slot === 1) { return new Hybodus(spawner.canvas, cfg); }
    if (slot === 2) { return new Vampyronassa(spawner.canvas, cfg); }
    return new Belemnite(spawner.canvas, cfg);
  }

  /**
   * Switches World visuals, sunbeams, barriers, enemies, and floor bottles between Light and Dark Abyss.
   * @param {World} world - Active World instance.
   * @param {boolean} isDark - True for Stage 2 Dark Abyss, false for Stage 1 sunlit reef.
   * @returns {void}
   */
  static applyWorldTheme(world, isDark) {
    if (isDark && DrawableObject.hasBatchLoader()) {
      AssetBatchLoader.promotePrefix("assets/enemies/stage2/");
      AssetBatchLoader.promotePrefix("assets/background/layers/");
      AssetBatchLoader.promotePrefix("assets/hud/poison-bottles/");
    }
    let mode = "light"; if (isDark) { mode = "dark"; }
    world.backgroundPackage.setTheme(mode);
    world.sunbeamLayer.setDarkAbyssMode(isDark);
    for (let i = 0; i < world.barriers.length; i++) { world.barriers[i].isDarkTheme = Boolean(isDark); }
    world.spawner.isStage2 = Boolean(isDark);
    Stage2AbyssBuilder.rebuildSpawnerRoster(world.spawner, world.barriers, world.backgroundPackage.floorFlora, isDark);
  }

  /**
   * Rebuilds spawner enemies and theme-matched floor bottles cleanly on section switch.
   * @param {WorldSpawner} spawner - Active WorldSpawner instance.
   * @param {Array<Barrier>} barriers - Active rock barriers.
   * @param {FloorFloraLayer} floorFlora - Active floor flora layer.
   * @param {boolean} isDark - True for Dark Abyss Stage-2 roster and dark bottles.
   * @returns {void}
   */
  static rebuildSpawnerRoster(spawner, barriers, floorFlora, isDark) {
    if (isDark) {
      spawner.maxConcurrentEnemies = Stage2AbyssBuilder.STAGE2_MAX_ENEMIES;
      spawner.soloEnemies = Stage2AbyssBuilder.buildStage2Enemies(spawner); spawner.colony = [];
    } else {
      spawner.maxConcurrentEnemies = 25;
      spawner.soloEnemies = spawner.buildJellyFishList().concat(spawner.buildSoloPufferList()); spawner.colony = spawner.buildPufferColony();
    }
    const floraBoxes = floorFlora.getWorldFloraBoxes(barriers);
    const builder = new ItemLayoutBuilder(spawner.canvas, spawner.worldWidth, spawner.surfaceY, spawner.sandLineY);
    spawner.items = builder.buildWorldItems(barriers, !isDark, floraBoxes);
    spawner.respawnTimerSec = 0;
  }
}
