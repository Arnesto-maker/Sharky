/**
 * Renders the rocky canyon barriers, densely packed swaying flora, and intense water turbulence for Cutscene Frame 5.
 */
class BossFrame5Scenery extends DrawableObject {
  minSceneX = 7720; maxSceneX = 10560;
  rockProps = []; floraProps = []; occluderProps = []; turbulenceBubbles = [];
  floorFloraRef = null;
  /**
   * Initializes Frame 5 scenery assets, rocky canyon layout, dense flora, and deterministic turbulence pool.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {FloorFloraLayer|null} floorFlora - Existing floor flora layer providing calibrated cluster specs and sprites.
   */
  constructor(canvas, floorFlora) {
    super(canvas);
    this.floorFloraRef = floorFlora || null;
    this.hasFloraContract = Boolean(this.floorFloraRef && this.floorFloraRef.tileDefs);
    this.preloadRockAssets(); this.buildRockCanyon();
    this.buildDenseFlora(); this.buildTurbulencePool();
  }
  /**
   * Preloads barrier variants and foreground rock occluders into the inherited imageCache.
   * @returns {void}
   */
  preloadRockAssets() {
    const ob = "assets/background/layers/floor/sharky_floor_flora_assets_v2/split_original/engine_2048x1280/occluders/";
    this.loadImages([
      "assets/background/barrier/1.png", "assets/background/barrier/2.png", "assets/background/barrier/3.png",
      ob + "l1_occluder_left.png", ob + "l1_occluder_right.png", ob + "l2_occluder_left.png", ob + "l2_occluder_right.png",
    ]);
  }
  /**
   * Constructs the full Frame 5 rocky gorge with an open-sky central launch chimney for the Boss jump.
   * @returns {void}
   */
  buildRockCanyon() {
    this.addBackCanyonWalls();
    this.addBackCanyonShelves();
    this.addFrontCanyonRocks();
    this.buildRockOccluders();
  }
  /**
   * Places the towering back cave walls and vertical canyon pillars framing x = 8880..9380.
   * @returns {void}
   */
  addBackCanyonWalls() {
    this.addRockProp("back", 1, 7720, -18, 1150, 1300);
    this.addRockProp("back", 1, 9390, -18, 1160, 1300);
    this.addRockProp("back", 3, 8110, 190, 390, 900);
    this.addRockProp("back", 3, 8530, 145, 405, 945);
    this.addRockProp("back", 3, 9310, 135, 415, 955);
    this.addRockProp("back", 3, 9780, 185, 395, 905);
  }
  /**
   * Places the rocky floor shelves and central sunken gorge sill along the Frame 5 sea floor.
   * @returns {void}
   */
  addBackCanyonShelves() {
    this.addRockProp("back", 2, 8050, 650, 960, 540);
    this.addRockProp("back", 2, 8740, 845, 820, 395);
    this.addRockProp("back", 2, 9340, 640, 990, 550);
  }
  /**
   * Places foreground reef boulders framing the lower left and right corners of Frame 5.
   * @returns {void}
   */
  addFrontCanyonRocks() {
    this.addRockProp("front", 2, 8140, 865, 760, 430);
    this.addRockProp("front", 2, 9410, 855, 780, 440);
  }
  /**
   * Appends one barrier rock prop descriptor targeting the given depth layer.
   * @param {string} layer - Depth layer name ("back" or "front").
   * @param {number} variant - Barrier asset variant (1, 2, or 3).
   * @param {number} wx - World X coordinate.
   * @param {number} wy - World Y coordinate.
   * @param {number} w - Draw width in design pixels.
   * @param {number} h - Draw height in design pixels.
   * @returns {void}
   */
  addRockProp(layer, variant, wx, wy, w, h) {
    this.rockProps.push({ layer: layer, path: "assets/background/barrier/" + variant + ".png", wx: wx, wy: wy, w: w, h: h });
  }
  /**
   * Adds foreground rock occluders masking plant roots and the lower gorge lip.
   * @returns {void}
   */
  buildRockOccluders() {
    const b = "assets/background/layers/floor/sharky_floor_flora_assets_v2/split_original/engine_2048x1280/occluders/";
    this.occluderProps.push({ path: b + "l1_occluder_left.png", wx: 8340, wy: 1020, w: 367, h: 199 });
    this.occluderProps.push({ path: b + "l2_occluder_left.png", wx: 8790, wy: 965, w: 362, h: 261 });
    this.occluderProps.push({ path: b + "l1_occluder_right.png", wx: 9260, wy: 930, w: 355, h: 263 });
    this.occluderProps.push({ path: b + "l2_occluder_right.png", wx: 9740, wy: 920, w: 260, h: 344 });
  }
  /**
   * Populates 14 lush, strongly swaying flora clusters across the rocky Frame 5 ledges and gorge walls.
   * @returns {void}
   */
  buildDenseFlora() {
    if (!this.floorFloraRef || !this.floorFloraRef.tileDefs) { return; }
    const catalog = this.collectCatalogClusters();
    this.populateBackFlora(catalog);
    this.populateFrontFlora(catalog);
  }
  /**
   * Indexes all calibrated flora cluster specs from floorFloraRef by cluster name.
   * @returns {Object} Map from cluster name to cluster spec descriptor.
   */
  collectCatalogClusters() {
    const map = {};
    const defs = this.floorFloraRef.tileDefs;
    for (let i = 0; i < defs.length; i++) {
      this.registerClusterList(map, defs[i].behindClusters);
      this.registerClusterList(map, defs[i].frontClusters);
    }
    return map;
  }
  /**
   * Copies cluster descriptors from a tile definition array into the lookup map.
   * @param {Object} map - Mutable cluster lookup object.
   * @param {Array<Object>} list - Cluster array from tileDef.
   * @returns {void}
   */
  registerClusterList(map, list) {
    for (let i = 0; i < (list || []).length; i++) { map[list[i].name] = list[i]; }
  }
  /**
   * Places 9 back-layer flora clusters densely across the rocky Frame 5 canyon backdrop.
   * @param {Object} cat - Lookup map of calibrated flora cluster specs.
   * @returns {void}
   */
  populateBackFlora(cat) {
    this.addFloraEntry(cat, "back", "l1_kelp_left", 8130, 620, 440, 440);
    this.addFloraEntry(cat, "back", "proc_kelp_tropical", 8360, 650, 353, 390);
    this.addFloraEntry(cat, "back", "proc_teal_fan", 8540, 680, 411, 305);
    this.addFloraEntry(cat, "back", "proc_seagrass_green", 8790, 740, 211, 324);
    this.addFloraEntry(cat, "back", "l2_grass_mid", 9060, 755, 235, 316);
    this.addFloraEntry(cat, "back", "l2_fan_left", 9280, 690, 450, 358);
    this.addFloraEntry(cat, "back", "l2_kelp_right", 9540, 610, 375, 442);
    this.addFloraEntry(cat, "back", "proc_kelp_tropical", 9810, 640, 353, 390);
    this.addFloraEntry(cat, "back", "proc_teal_fan", 9920, 695, 411, 305);
  }
  /**
   * Places 5 front-layer flora clusters framing the lower rocky rim and foreground boulders.
   * @param {Object} cat - Lookup map of calibrated flora cluster specs.
   * @returns {void}
   */
  populateFrontFlora(cat) {
    this.addFloraEntry(cat, "front", "l2_fan_left", 8230, 785, 450, 358);
    this.addFloraEntry(cat, "front", "proc_anemone_orange", 8610, 895, 300, 229);
    this.addFloraEntry(cat, "front", "proc_seagrass_green", 8940, 860, 211, 324);
    this.addFloraEntry(cat, "front", "l1_anemone_right", 9350, 910, 235, 233);
    this.addFloraEntry(cat, "front", "l1_kelp_left", 9740, 730, 440, 440);
  }
  /**
   * Appends one positioned Frame 5 flora cluster if its calibrated spec exists in the catalog.
   * @param {Object} cat - Lookup map of calibrated flora cluster specs.
   * @param {string} layer - Depth layer name ("back" or "front").
   * @param {string} name - Cluster identifier key.
   * @param {number} wx - World X coordinate.
   * @param {number} wy - World Y coordinate.
   * @param {number} w - Draw width in pixels.
   * @param {number} h - Draw height in pixels.
   * @returns {void}
   */
  addFloraEntry(cat, layer, name, wx, wy, w, h) {
    const spec = cat[name];
    if (!spec) { return; }
    this.floraProps.push({ layer: layer, spec: spec, wx: wx, wy: wy, w: w, h: h });
  }
  /**
   * Generates 54 deterministic turbulence bubble descriptors concentrated in the launch gorge chimney.
   * @returns {void}
   */
  buildTurbulencePool() {
    for (let i = 0; i < 54; i++) { this.turbulenceBubbles.push(this.createTurbulenceBubble(i)); }
  }
  /**
   * Creates one deterministic rising vortex bubble descriptor from its pool index.
   * @param {number} idx - Bubble index in [0, 53].
   * @returns {Object} Bubble state descriptor.
   */
  createTurbulenceBubble(idx) {
    let baseX = 8160 + ((idx * 157 + 41) % 2000);
    if (idx < 24) { baseX = 8780 + ((idx * 113 + 19) % 660); }
    return {
      baseX: baseX, baseY: (idx * 97 + 23) % 1104, speedY: 220 + (idx % 9) * 30,
      ampX: 18 + (idx % 6) * 5.6, freq: 2.6 + (idx % 8) * 0.4, phase: idx * 0.73,
      radius: 3 + (idx % 6) * 1.5, alpha: 0.35 + (idx % 5) * 0.13,
    };
  }
  /**
   * Returns true only during an active cutscene while Frame 5 intersects the visible viewport.
   * @param {number|null} camX - Active camera X offset, or null when unculled.
   * @param {boolean} activeCutscene - True while BossIntroCutscene is actively playing.
   * @returns {boolean} True when Frame 5 layers should render.
   */
  isSceneryVisible(camX, activeCutscene) {
    if (!activeCutscene) { return false; }
    if (typeof camX !== "number") { return true; }
    return this.maxSceneX + camX > 0 && this.minSceneX + camX < DrawableObject.viewportWidth;
  }
  /**
   * Renders back canyon rocks, dense swaying background flora, and deep swirling current ribbons.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number|null} camX - Active camera X offset.
   * @param {number} simSec - Interpolated simulation time in seconds.
   * @param {boolean} reduced - True when prefers-reduced-motion disables turbulence motion.
   * @param {boolean} activeCutscene - True while the cutscene is active.
   * @returns {void}
   */
  drawBackLayer(ctx, camX, simSec, reduced, activeCutscene) {
    if (!this.isSceneryVisible(camX, activeCutscene)) { return; }
    this.drawRockLayer(ctx, "back");
    this.drawFloraLayer(ctx, "back", simSec, reduced);
    this.drawTurbulenceCurrents(ctx, simSec, reduced, 0, 8);
  }
  /**
   * Renders foreground boulders, flora, rock occluders, vortex ribbons, rising bubbles, and boiling surface.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number|null} camX - Active camera X offset.
   * @param {number} simSec - Interpolated simulation time in seconds.
   * @param {boolean} reduced - True when prefers-reduced-motion disables turbulence motion.
   * @param {boolean} activeCutscene - True while the cutscene is active.
   * @returns {void}
   */
  drawFrontLayer(ctx, camX, simSec, reduced, activeCutscene) {
    if (!this.isSceneryVisible(camX, activeCutscene)) { return; }
    this.drawRockLayer(ctx, "front");
    this.drawFloraLayer(ctx, "front", simSec, reduced);
    this.drawOccluders(ctx);
    this.drawTurbulenceCurrents(ctx, simSec, reduced, 8, 16);
    this.drawTurbulenceBubbles(ctx, simSec, reduced);
    this.drawSurfaceBoil(ctx, simSec, reduced);
  }
  /**
   * Draws all barrier rock props belonging to the requested depth layer.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {string} layerName - Target layer ("back" or "front").
   * @returns {void}
   */
  drawRockLayer(ctx, layerName) {
    for (let i = 0; i < this.rockProps.length; i++) {
      const r = this.rockProps[i]; const img = this.imageCache[r.path];
      if (r.layer === layerName && img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, r.wx, r.wy, r.w, r.h);
      }
    }
  }
  /**
   * Draws foreground rock occluders masking plant roots along the Frame 5 rocky floor.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawOccluders(ctx) {
    for (let i = 0; i < this.occluderProps.length; i++) {
      const o = this.occluderProps[i]; const img = this.imageCache[o.path];
      if (img && img.complete && img.naturalWidth > 0) { ctx.drawImage(img, o.wx, o.wy, o.w, o.h); }
    }
  }
  /**
   * Renders all flora placements on the requested layer with amplified turbulent sway.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {string} layerName - Target layer ("back" or "front").
   * @param {number} simSec - Interpolated simulation time in seconds.
   * @param {boolean} reduced - True when prefers-reduced-motion locks sway to 0.
   * @returns {void}
   */
  drawFloraLayer(ctx, layerName, simSec, reduced) {
    if (!this.floorFloraRef) { return; }
    for (let i = 0; i < this.floraProps.length; i++) {
      const item = this.floraProps[i];
      if (item.layer === layerName) { this.drawTurbulentCluster(ctx, item, simSec, reduced); }
    }
  }
  /**
   * Draws a single root-anchored flora cluster with intense dual-harmonic turbulence shear.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} item - Frame 5 flora placement descriptor.
   * @param {number} simSec - Interpolated simulation time in seconds.
   * @param {boolean} reduced - True when prefers-reduced-motion locks sway to 0.
   * @returns {void}
   */
  drawTurbulentCluster(ctx, item, simSec, reduced) {
    const spec = item.spec;
    const base = this.floorFloraRef.getClusterBaseSurface(spec);
    const raw = this.floorFloraRef.imageCache[spec.path];
    if (!base && (!raw || !raw.complete || raw.naturalWidth <= 0)) { return; }
    let topShift = 0;
    if (!reduced) {
      const sway = 0.68 * Math.sin(simSec * 3.8 + item.wx * 0.007) + 0.32 * Math.cos(simSec * 6.4 + item.wx * 0.013);
      topShift = sway * 6.8 * (spec.stepPx || 6);
    }
    this.blitShearedFlora(ctx, item, base, raw, topShift);
  }
  /**
   * Blits an isolated or sprite-sheet flora frame with affine root-anchored horizontal shear.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} item - Frame 5 flora placement descriptor.
   * @param {OffscreenCanvas|null} base - Cached frame-4 offscreen surface or null.
   * @param {HTMLImageElement|undefined} raw - Raw sprite sheet image fallback.
   * @param {number} topShift - Horizontal shear at the top edge in pixels.
   * @returns {void}
   */
  blitShearedFlora(ctx, item, base, raw, topShift) {
    const canShear = Boolean(topShift !== 0 && ctx.transform);
    const shearC = -topShift / item.h;
    if (canShear) { ctx.save(); ctx.transform(1, 0, shearC, 1, -shearC * (item.wy + item.h), 0); }
    if (base) { ctx.drawImage(base, item.wx, item.wy, item.w, item.h); }
    else { ctx.drawImage(raw, 4 * item.spec.w, 0, item.spec.w, item.spec.h, item.wx, item.wy, item.w, item.h); }
    if (canShear) { ctx.restore(); }
  }
  /**
   * Draws a slice of churning underwater current and vortex ribbons across Frame 5.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} simSec - Interpolated simulation time in seconds.
   * @param {boolean} reduced - True when prefers-reduced-motion freezes current animation.
   * @param {number} startIdx - Inclusive starting ribbon index.
   * @param {number} endIdx - Exclusive ending ribbon index.
   * @returns {void}
   */
  drawTurbulenceCurrents(ctx, simSec, reduced, startIdx, endIdx) {
    let t = 0; if (!reduced) { t = simSec * 4.6; }
    ctx.save();
    for (let i = startIdx; i < endIdx; i++) { this.drawCurrentRibbon(ctx, i, t); }
    ctx.restore();
  }
  /**
   * Renders one animated quadratic underwater current ribbon with deterministic color and thickness.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} idx - Ribbon index in [0, 15].
   * @param {number} t - Scaled turbulence phase time.
   * @returns {void}
   */
  drawCurrentRibbon(ctx, idx, t) {
    const x0 = 8160 + (idx % 4) * 320 + Math.sin(t + idx) * 28;
    const y0 = 110 + idx * 59 + Math.cos(t * 0.8 + idx) * 16;
    const span = 320 + (idx % 3) * 120;
    const wave = Math.sin(t * 1.2 + idx * 1.7) * 58;
    ctx.strokeStyle = "#9ef0ff";
    if (idx % 2 === 1) { ctx.strokeStyle = "#e2fcff"; }
    ctx.globalAlpha = 0.24 + (idx % 3) * 0.08;
    ctx.lineWidth = 2.5 + (idx % 3) * 1.0;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + span * 0.5, y0 + wave, x0 + span, y0 - wave * 0.35);
    ctx.stroke();
  }
  /**
   * Renders 54 deterministically swirling rising turbulence bubbles through the rocky gorge.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} simSec - Interpolated simulation time in seconds.
   * @param {boolean} reduced - True when prefers-reduced-motion freezes bubble travel.
   * @returns {void}
   */
  drawTurbulenceBubbles(ctx, simSec, reduced) {
    let t = 0; if (!reduced) { t = simSec; }
    ctx.save(); ctx.fillStyle = "#d6f9ff"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.8;
    for (let i = 0; i < this.turbulenceBubbles.length; i++) {
      this.drawSingleTurbulenceBubble(ctx, this.turbulenceBubbles[i], t);
    }
    ctx.restore();
  }
  /**
   * Draws one rising vortex-swirled bubble wrapped cleanly inside [36, 1140].
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} p - Turbulence bubble state descriptor.
   * @param {number} t - Active simulation time in seconds.
   * @returns {void}
   */
  drawSingleTurbulenceBubble(ctx, p, t) {
    const travel = t * p.speedY;
    const wrapped = (((p.baseY + travel) % 1104) + 1104) % 1104;
    const wy = 1140 - wrapped;
    const wx = p.baseX + Math.sin(t * p.freq + p.phase) * p.ampX;
    ctx.globalAlpha = p.alpha;
    ctx.beginPath(); ctx.arc(wx, wy, p.radius, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  /**
   * Draws 14 boiling whitewater foam arcs along the Frame 5 waterline (y = 26..58).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} simSec - Interpolated simulation time in seconds.
   * @param {boolean} reduced - True when prefers-reduced-motion freezes wave boil.
   * @returns {void}
   */
  drawSurfaceBoil(ctx, simSec, reduced) {
    let t = 0; if (!reduced) { t = simSec * 5.2; }
    ctx.save(); ctx.strokeStyle = "#e8fdff"; ctx.lineWidth = 3.5;
    for (let i = 0; i < 14; i++) {
      const cx = 8210 + i * 142 + Math.sin(t + i * 1.3) * 18;
      const cy = 34 + Math.abs(Math.cos(t * 1.1 + i * 0.9)) * 20;
      ctx.globalAlpha = 0.42 + (i % 3) * 0.16;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 48 + (i % 3) * 16, 8 + (i % 2) * 5, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
