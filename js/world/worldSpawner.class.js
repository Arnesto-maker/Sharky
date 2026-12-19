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
   * @returns {void}
   */
  updateEnemies(flowField, barriers, dtSec, reducedMotion = false) {
    for (let i = 0; i < this.soloEnemies.length; i++) {
      this.soloEnemies[i].updateEnemy(flowField, barriers, dtSec);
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
   * Entfernt einen besiegten Gegner sicher aus soloEnemies oder der Pufferfish-Kolonie.
   * @param {Enemy} enemy - Zu entfernender Gegner.
   * @returns {boolean} True wenn der Gegner gefunden und entfernt wurde.
   */
  removeEnemy(enemy) {
    const sIdx = this.soloEnemies.indexOf(enemy);
    if (sIdx !== -1) { this.soloEnemies.splice(sIdx, 1); return true; }
    const cIdx = this.colony.indexOf(enemy);
    if (cIdx !== -1) { this.colony.splice(cIdx, 1); return true; }
    return false;
  }

  /**
   * Erzeugt deterministisch einen Coin- oder Giftflaschen-Drop nach dem Besiegen eines Gegners.
   * @param {number} x - Weltkoordinate X des Drops.
   * @param {number} y - Weltkoordinate Y des Drops.
   * @param {boolean} isBottle - True für Giftflasche, false für Einzel-Münze.
   * @returns {void}
   */
  spawnCombatDrop(x, y, isBottle) {
    if (isBottle) {
      this.items.push(new Bottle(this.canvas, { x: x, y: y, isOnFloor: false, isLightTheme: true }));
    } else {
      this.items.push(new Coin(this.canvas, { x: x, y: y }));
    }
  }
}
