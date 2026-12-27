/**
 * Spawns, updates, and renders deterministic jellyfish, solo puffers, and a puffer colony.
 */
class WorldSpawner {
  canvas = null;
  worldWidth = 8192;
  surfaceY = 26;
  sandLineY = 1095;
  colonyDirX = 1;
  colonyTime = 0;
  maxConcurrentEnemies = 25;
  respawnIntervalSec = 2.8;
  respawnTimerSec = 0;
  respawnCursor = 0;
  reinforcementSpawnedCount = 0;
  isStage2 = false;
  soloEnemies = [];
  colony = [];
  items = [];

  /**
   * Initializes world bounds, solo enemy patrols, puffer colony, and flora-safe items.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} worldWidth - Playable world width in design pixels.
   * @param {number} surfaceY - Upper water surface coordinate.
   * @param {number} sandLineY - Sea floor sand baseline coordinate.
   * @param {Array<Barrier>} [barriers=[]] - Active level barriers for item placement.
   * @param {FloorFloraLayer|null} [floorFlora=null] - Active v2 floor flora layer.
   */
  constructor(canvas, worldWidth, surfaceY, sandLineY, barriers = [], floorFlora = null) {
    this.canvas = canvas;
    this.worldWidth = worldWidth;
    this.surfaceY = surfaceY;
    this.sandLineY = sandLineY;
    this.soloEnemies = this.buildJellyFishList().concat(this.buildSoloPufferList());
    this.colony = this.buildPufferColony();
    let floraBoxes = [];
    if (floorFlora) { floraBoxes = floorFlora.getWorldFloraBoxes(barriers); }
    this.items = new ItemLayoutBuilder(canvas, worldWidth, surfaceY, sandLineY).buildWorldItems(barriers, true, floraBoxes);
  }

  /**
   * Merges base world bounds and coordinates with enemy-specific options.
   * @param {number} x - Initial world X coordinate.
   * @param {number} y - Initial world Y coordinate.
   * @param {Object} extra - Variant, color, and patrol options.
   * @returns {Object} Complete enemy config object.
   */
  createConfig(x, y, extra) {
    const cfg = Object.assign({}, extra);
    cfg.x = x;
    cfg.y = y;
    cfg.worldWidth = this.worldWidth;
    cfg.surfaceY = this.surfaceY;
    cfg.sandLineY = this.sandLineY;
    return cfg;
  }

  /**
   * Builds ten deterministic jellyfish across regular and super-dangerous variants.
   * @returns {Array<JellyFish>} Spawned jellyfish instances.
   */
  buildJellyFishList() {
    return [
      new JellyFish(this.canvas, this.createConfig(940, 420, { variant: "regular", color: "purple", minY: 180, maxY: 660, cycleTime: 0.0 })),
      new JellyFish(this.canvas, this.createConfig(1240, 260, { variant: "super-dangerous", color: "green", minY: 160, maxY: 520, cycleTime: 0.4 })),
      new JellyFish(this.canvas, this.createConfig(3040, 360, { variant: "super-dangerous", color: "green", minY: 160, maxY: 760, cycleTime: 0.8 })),
      new JellyFish(this.canvas, this.createConfig(3740, 560, { variant: "regular", color: "yellow", minY: 480, maxY: 760, cycleTime: 1.2 })),
      new JellyFish(this.canvas, this.createConfig(4480, 620, { variant: "super-dangerous", color: "pink", minY: 490, maxY: 770, cycleTime: 1.6 })),
      new JellyFish(this.canvas, this.createConfig(5080, 420, { variant: "regular", color: "purple", minY: 180, maxY: 740, cycleTime: 2.0 })),
      new JellyFish(this.canvas, this.createConfig(5960, 360, { variant: "regular", color: "yellow", minY: 180, maxY: 720, cycleTime: 2.4 })),
      new JellyFish(this.canvas, this.createConfig(6480, 560, { variant: "super-dangerous", color: "pink", minY: 180, maxY: 740, cycleTime: 2.8 })),
      new JellyFish(this.canvas, this.createConfig(7180, 250, { variant: "regular", color: "purple", minY: 150, maxY: 450, cycleTime: 3.2 })),
      new JellyFish(this.canvas, this.createConfig(7780, 310, { variant: "super-dangerous", color: "green", minY: 150, maxY: 460, cycleTime: 3.6 })),
    ];
  }

  /**
   * Builds ten solo patrolling pufferfish covering green, orange, and pink colors.
   * @returns {Array<PufferFish>} Spawned solo pufferfish instances.
   */
  buildSoloPufferList() {
    return [
      new PufferFish(this.canvas, this.createConfig(960, 620, { color: "pink", patrolSpanX: 200, cycleTime: 4.1 })),
      new PufferFish(this.canvas, this.createConfig(1140, 340, { color: "green", patrolSpanX: 200, cycleTime: 1.2 })),
      new PufferFish(this.canvas, this.createConfig(2040, 280, { color: "orange", patrolSpanX: 280, cycleTime: 0.0 })),
      new PufferFish(this.canvas, this.createConfig(3560, 740, { color: "green", patrolSpanX: 300, cycleTime: 2.1 })),
      new PufferFish(this.canvas, this.createConfig(4180, 540, { color: "orange", patrolSpanX: 340, cycleTime: 2.8 })),
      new PufferFish(this.canvas, this.createConfig(4980, 280, { color: "pink", patrolSpanX: 180, cycleTime: 6.0 })),
      new PufferFish(this.canvas, this.createConfig(5920, 660, { color: "pink", patrolSpanX: 200, cycleTime: 5.4 })),
      new PufferFish(this.canvas, this.createConfig(6380, 290, { color: "green", patrolSpanX: 240, cycleTime: 3.3 })),
      new PufferFish(this.canvas, this.createConfig(6960, 380, { color: "orange", patrolSpanX: 240, cycleTime: 1.0 })),
      new PufferFish(this.canvas, this.createConfig(7560, 420, { color: "green", patrolSpanX: 240, cycleTime: 3.6 })),
    ];
  }

  /**
   * Builds a five-member green pufferfish school stepped synchronously as one colony.
   * @returns {Array<PufferFish>} Spawned colony member instances.
   */
  buildPufferColony() {
    return [
      new PufferFish(this.canvas, this.createConfig(2420, 250, { color: "green", isColonyMember: true })),
      new PufferFish(this.canvas, this.createConfig(2520, 320, { color: "green", isColonyMember: true })),
      new PufferFish(this.canvas, this.createConfig(2570, 210, { color: "green", isColonyMember: true })),
      new PufferFish(this.canvas, this.createConfig(2650, 290, { color: "green", isColonyMember: true })),
      new PufferFish(this.canvas, this.createConfig(2710, 220, { color: "green", isColonyMember: true })),
    ];
  }

  /**
   * Returns all solo enemies and colony members concatenated in a single array.
   * @returns {Array<Enemy>} Combined list of active enemies.
   */
  getAllEnemies() {
    const all = [];
    for (let i = 0; i < this.soloEnemies.length; i++) {
      all.push(this.soloEnemies[i]);
    }
    for (let i = 0; i < this.colony.length; i++) {
      all.push(this.colony[i]);
    }
    return all;
  }

  /**
   * Captures previous coordinates for all solo enemies, colony members, and items before stepping.
   * @returns {void}
   */
  saveEnemySnapshots() {
    for (let i = 0; i < this.soloEnemies.length; i++) {
      this.soloEnemies[i].saveRenderSnapshot();
    }
    for (let i = 0; i < this.colony.length; i++) {
      this.colony[i].saveRenderSnapshot();
    }
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].saveRenderSnapshot();
    }
  }

  /**
   * Advances all solo enemies, puffer colony, and flow-coupled item animations by dtSec.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {boolean} [reducedMotion=false] - True when prefers-reduced-motion freezes motion.
   * @param {Character|null} [sharky=null] - Playable Sharky target passed to Stage-2 hunters.
   * @returns {void}
   */
  updateEnemies(flowField, barriers, dtSec, reducedMotion = false, sharky = null) {
    for (let i = 0; i < this.soloEnemies.length; i++) {
      this.soloEnemies[i].updateEnemy(flowField, barriers, dtSec, sharky);
    }
    this.stepColonyGroup(flowField, barriers, dtSec);
    this.updateItems(flowField, barriers, dtSec, reducedMotion);
  }

  /**
   * Moves all items in X/Y with FlowField and animates coins plus floating bottles.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {boolean} reducedMotion - True when prefers-reduced-motion freezes motion.
   * @returns {void}
   */
  updateItems(flowField, barriers, dtSec, reducedMotion) {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].updateItem(flowField, barriers, dtSec, reducedMotion);
    }
  }

  /**
   * Steers the pufferfish colony via MovableObject.stepColony and updates swim frames.
   * @param {FlowField} flowField - Active underwater flow field.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepColonyGroup(flowField, barriers, dtSec) {
    if (this.colony.length === 0) { return; }
    this.colonyTime += dtSec;
    const leadX = this.colony[0].x;
    if (leadX < 2200) { this.colonyDirX = 1; }
    if (leadX > 2980) { this.colonyDirX = -1; }
    const steerX = this.colonyDirX * this.colony[0].baseAccel;
    const steerY = Math.sin(this.colonyTime * 1.1) * 140;
    MovableObject.stepColony(this.colony, flowField, barriers, dtSec, steerX, steerY);
    for (let i = 0; i < this.colony.length; i++) {
      this.colony[i].updateColonyPostStep(dtSec);
    }
  }

  /**
   * Draws all viewport-visible coins, bottles, and enemies cleanly in depth order.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawEnemies(ctx, cameraX, alpha = 1) {
    this.drawItems(ctx, cameraX, alpha);
    const all = this.getAllEnemies();
    for (let i = 0; i < all.length; i++) {
      if (all[i].isVisibleInViewport(cameraX, alpha)) {
        all[i].drawInterpolated(ctx, alpha);
      }
    }
  }

  /**
   * Draws interpolated viewport-visible coins and poison bottles before enemies and player.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawItems(ctx, cameraX, alpha = 1) {
    for (let i = 0; i < this.items.length; i++) {
      if (this.items[i].isVisibleInViewport(cameraX, alpha)) {
        this.items[i].drawInterpolated(ctx, alpha);
      }
    }
  }

  /**
   * Safely removes a defeated enemy from soloEnemies or the pufferfish colony.
   * @param {Enemy} enemy - Enemy instance to remove.
   * @returns {boolean} True if the enemy was found and removed.
   */
  removeEnemy(enemy) {
    const sIdx = this.soloEnemies.indexOf(enemy);
    if (sIdx !== -1) { this.soloEnemies.splice(sIdx, 1); return true; }
    const cIdx = this.colony.indexOf(enemy);
    if (cIdx !== -1) { this.colony.splice(cIdx, 1); return true; }
    return false;
  }

  /**
   * Deterministically spawns a centered coin or floating poison bottle drop at world coordinates.
   * @param {number} x - Drop center world X coordinate.
   * @param {number} y - Drop center world Y coordinate.
   * @param {boolean} isBottle - True for a poison bottle, false for a single gold coin.
   * @returns {CollectibleItem} Newly spawned collectible item instance.
   */
  spawnCombatDrop(x, y, isBottle) {
    let item = null;
    if (isBottle) {
      item = new Bottle(this.canvas, { x: x - 44, y: y - 60, isOnFloor: false, isLightBackground: !this.isStage2 });
    } else {
      item = new Coin(this.canvas, x - 34, y - 32, 0);
    }
    item.isCombatDrop = true;
    this.items.push(item);
    return item;
  }

  /**
   * Returns twelve barrier-safe reef spawn anchors distributed across all Light Mode zones.
   * @returns {Array<{x: number, y: number, minY: number, maxY: number}>} Safe spawn anchors.
   */
  getReinforcementAnchors() {
    return [
      { x: 920, y: 420, minY: 180, maxY: 660 }, { x: 1180, y: 300, minY: 170, maxY: 520 },
      { x: 1900, y: 290, minY: 160, maxY: 500 }, { x: 2860, y: 400, minY: 180, maxY: 680 },
      { x: 3680, y: 580, minY: 480, maxY: 740 }, { x: 4320, y: 580, minY: 480, maxY: 740 },
      { x: 5040, y: 380, minY: 180, maxY: 680 }, { x: 6060, y: 480, minY: 180, maxY: 700 },
      { x: 6440, y: 340, minY: 180, maxY: 680 }, { x: 7040, y: 300, minY: 160, maxY: 500 },
      { x: 7460, y: 320, minY: 160, maxY: 500 }, { x: 7860, y: 360, minY: 170, maxY: 520 },
    ];
  }

  /**
   * Computes total reachable EXP across Sharky's current EXP, alive enemies, and active corpses.
   * @param {Character|null} char - Playable Sharky instance.
   * @param {Array<EdibleCorpse>} [corpses=[]] - Active edible corpses in the world.
   * @returns {number} Cumulative reachable EXP in the current Light Mode state.
   */
  computeReachableExp(char, corpses = []) {
    let total = 0;
    if (char && Number.isFinite(char.exp)) { total += char.exp; }
    const enemies = this.getAllEnemies();
    for (let i = 0; i < enemies.length; i++) { total += enemies[i].eatExp || 0; }
    for (let i = 0; i < corpses.length; i++) {
      if (!corpses[i].collected && corpses[i].remainingSec > 0) { total += corpses[i].eatExp || 0; }
    }
    return total;
  }

  /**
   * Spawns offscreen reinforcements until total reachable EXP reaches Level 6.5 (1400 EXP).
   * @param {Character} char - Playable Sharky instance.
   * @param {Array<EdibleCorpse>} corpses - Active edible corpses.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {boolean} True when a reinforcement enemy was spawned on this tick.
   */
  stepLightModeRespawn(char, corpses, dtSec) {
    if (this.isStage2) { return Stage2AbyssBuilder.stepStage2Respawn(this, char, corpses, dtSec); }
    if (!char || char.isDead) { return false; }
    const deficit = CombatConfig.getLightModeExpCap() - this.computeReachableExp(char, corpses || []);
    if (deficit <= 0 || this.getAllEnemies().length >= this.maxConcurrentEnemies) {
      this.respawnTimerSec = 0;
      return false;
    }
    this.respawnTimerSec += dtSec;
    if (this.respawnTimerSec < this.respawnIntervalSec) { return false; }
    this.respawnTimerSec = 0;
    return this.spawnReinforcementEnemy(char, deficit);
  }

  /**
   * Checks whether a candidate spawn X coordinate lies outside the active camera viewport.
   * @param {number} worldX - Candidate anchor world X coordinate.
   * @param {number} cameraX - Active camera X offset.
   * @returns {boolean} True when safely outside the visible screen span.
   */
  isAnchorOffscreen(worldX, cameraX) {
    const screenX = worldX + (cameraX || 0);
    const vpW = DrawableObject.viewportWidth || 2048;
    return screenX + 220 < 0 || screenX - 220 > vpW;
  }

  /**
   * Selects the next cyclic offscreen reef anchor at least 750px from Sharky, or farthest fallback.
   * @param {Character} char - Playable Sharky instance.
   * @returns {{x: number, y: number, minY: number, maxY: number}} Selected spawn anchor.
   */
  selectOffscreenAnchor(char) {
    const anchors = this.getReinforcementAnchors();
    const charX = char.x + char.width * 0.5;
    let bestIdx = 0; let bestDist = -1;
    for (let step = 0; step < anchors.length; step++) {
      const idx = (this.respawnCursor + step) % anchors.length;
      const dist = Math.abs(anchors[idx].x - charX);
      if (this.isAnchorOffscreen(anchors[idx].x, char.cameraX) && dist >= 750) { bestIdx = idx; break; }
      if (dist > bestDist) { bestDist = dist; bestIdx = idx; }
    }
    this.respawnCursor = (bestIdx + 1) % anchors.length;
    return anchors[bestIdx];
  }

  /**
   * Instantiates and registers one reinforcement enemy sized to the remaining EXP deficit.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} deficit - Remaining EXP needed to reach the Level 6.5 cap.
   * @returns {boolean} True once added to soloEnemies.
   */
  spawnReinforcementEnemy(char, deficit) {
    const anchor = this.selectOffscreenAnchor(char);
    const seq = this.reinforcementSpawnedCount;
    this.reinforcementSpawnedCount += 1;
    const tier = this.chooseReinforcementTier(deficit, seq);
    this.soloEnemies.push(this.createReinforcementInstance(anchor, tier, seq));
    return true;
  }

  /**
   * Picks an enemy tier (45, 25, or 15 EXP) matching the remaining Level 6.5 EXP deficit.
   * @param {number} deficit - Remaining EXP needed to reach 1400 EXP.
   * @param {number} seq - Deterministic reinforcement sequence counter.
   * @returns {string} Tier key ("puffer", "superJelly", or "regularJelly").
   */
  chooseReinforcementTier(deficit, seq) {
    if (deficit < 25) { return "regularJelly"; }
    if (deficit < 45) { return "superJelly"; }
    const cycle = ["puffer", "superJelly", "puffer", "regularJelly"];
    return cycle[seq % cycle.length];
  }

  /**
   * Creates a configured PufferFish or JellyFish instance at the selected reef anchor.
   * @param {{x: number, y: number, minY: number, maxY: number}} anchor - Reef spawn anchor.
   * @param {string} tier - Enemy tier key.
   * @param {number} seq - Deterministic sequence counter for color and phase cycling.
   * @returns {Enemy} Configured reinforcement enemy instance.
   */
  createReinforcementInstance(anchor, tier, seq) {
    const phase = (seq % 8) * 0.45;
    if (tier === "puffer") {
      const colors = ["green", "orange", "pink"];
      return new PufferFish(this.canvas, this.createConfig(anchor.x, anchor.y, { color: colors[seq % 3], patrolSpanX: 180, cycleTime: phase }));
    }
    if (tier === "superJelly") {
      const colors = ["green", "pink"];
      return new JellyFish(this.canvas, this.createConfig(anchor.x, anchor.y, { variant: "super-dangerous", color: colors[seq % 2], minY: anchor.minY, maxY: anchor.maxY, cycleTime: phase }));
    }
    const colors = ["purple", "yellow"];
    return new JellyFish(this.canvas, this.createConfig(anchor.x, anchor.y, { variant: "regular", color: colors[seq % 2], minY: anchor.minY, maxY: anchor.maxY, cycleTime: phase }));
  }
}
