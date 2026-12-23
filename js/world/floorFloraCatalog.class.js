/**
 * Holds static v2 sea-floor manifest specs, calibrated sway stepPx values, and asset paths.
 */
class FloorFloraCatalog {
  assetBase = "assets/background/layers/floor/sharky_floor_flora_assets_v2/";

  /**
   * Creates a cluster descriptor from manifest rect [x, y, w, h], stepPx, and stealth eligibility.
   * @param {string} name - Cluster identifier.
   * @param {string} zLayer - Layer order key.
   * @param {number} anchorX - Local tile X anchor for FlowField phase sampling.
   * @param {Array<number>} rect - Local engine rect [x, y, w, h].
   * @param {number} stepPx - Calibrated top-edge horizontal shift per state step.
   * @param {string} relPath - Path relative to assetBase.
   * @param {boolean} [canHide=true] - True for large flora clusters #1-#9 supporting Sharky stealth.
   * @returns {Object} Cluster descriptor object.
   */
  createClusterSpec(name, zLayer, anchorX, rect, stepPx, relPath, canHide = true) {
    return {
      name: name, zLayer: zLayer, anchorX: anchorX,
      x: rect[0], y: rect[1], w: rect[2], h: rect[3],
      frames: 9, stepPx: stepPx, path: this.assetBase + relPath,
      canHide: Boolean(canHide),
    };
  }

  /**
   * Creates a foreground occluder descriptor from manifest rect [x, y, w, h].
   * @param {string} name - Occluder identifier.
   * @param {Array<number>} rect - Local engine rect [x, y, w, h].
   * @param {string} relPath - Path relative to assetBase.
   * @returns {Object} Occluder descriptor object.
   */
  createOccluderSpec(name, rect, relPath) {
    return { name: name, x: rect[0], y: rect[1], w: rect[2], h: rect[3], path: this.assetBase + relPath };
  }

  /**
   * Builds the alternating light-1 and light-2 floor tile definition list.
   * @returns {Array<Object>} Two-element tile definition array.
   */
  buildTileDefs() {
    return [this.buildLight1TileDef(), this.buildLight2TileDef()];
  }

  /**
   * Builds the light-1 tile descriptor with procedural accents, split flora, and occluders.
   * @returns {Object} Tile 0 floor flora definition.
   */
  buildLight1TileDef() {
    const pre = "split_original/engine_2048x1280/";
    const pro = "procedural_flora/engine_2048x1280/flow_states/";
    return {
      tileIndex: 0,
      floorPath: this.assetBase + pre + "static_floor/light-1_floor_base.png",
      behindClusters: [
        this.createClusterSpec("proc_seagrass_green", "behind_floor", 795, [690, 768, 211, 324], 10.05, pro + "proc_seagrass_green/proc_seagrass_green_flow_strip.png"),
        this.createClusterSpec("proc_anemone_orange", "behind_floor", 1215, [1065, 876, 300, 229], 5.98, pro + "proc_anemone_orange/proc_anemone_orange_flow_strip.png"),
      ],
      frontClusters: this.buildLight1FrontClusters(pre),
      occluders: this.buildOccluders(pre, 0),
    };
  }

  /**
   * Returns split-original flora clusters rendered above floor_base on light-1.
   * @param {string} pre - Relative split_original prefix.
   * @returns {Array<Object>} Front flora clusters for light-1.
   */
  buildLight1FrontClusters(pre) {
    return [
      this.createClusterSpec("l1_kelp_left", "above_floor_behind_occluder", 393, [159, 715, 463, 440], 7.81, pre + "flow_states/l1_kelp_left/l1_kelp_left_flow_strip.png"),
      this.createClusterSpec("l1_grass_right", "above_floor_behind_occluder", 1448, [1395, 903, 106, 210], 4.29, pre + "flow_states/l1_grass_right/l1_grass_right_flow_strip.png", false),
      this.createClusterSpec("l1_anemone_right", "above_floor_behind_occluder", 1742, [1623, 966, 235, 233], 3.19, pre + "flow_states/l1_anemone_right/l1_anemone_right_flow_strip.png"),
    ];
  }

  /**
   * Builds the light-2 tile descriptor with behind-floor grass, procedural accents, and occluders.
   * @returns {Object} Tile 1 floor flora definition.
   */
  buildLight2TileDef() {
    const pre = "split_original/engine_2048x1280/";
    const pro = "procedural_flora/engine_2048x1280/flow_states/";
    return {
      tileIndex: 1,
      floorPath: this.assetBase + pre + "static_floor/light-2_floor_base.png",
      behindClusters: this.buildLight2BehindClusters(pre, pro),
      frontClusters: this.buildLight2FrontClusters(pre),
      occluders: this.buildOccluders(pre, 1),
    };
  }

  /**
   * Returns behind-floor flora clusters rendered behind light-2 static floor sand.
   * @param {string} pre - Relative split_original prefix.
   * @param {string} pro - Relative procedural_flora prefix.
   * @returns {Array<Object>} Behind-floor flora clusters for light-2.
   */
  buildLight2BehindClusters(pre, pro) {
    return [
      this.createClusterSpec("proc_kelp_tropical", "behind_floor", 246, [70, 720, 353, 390], 10.34, pro + "proc_kelp_tropical/proc_kelp_tropical_flow_strip.png"),
      this.createClusterSpec("l2_grass_mid", "behind_floor", 1155, [1038, 756, 235, 316], 8.39, pre + "flow_states/l2_grass_mid/l2_grass_mid_flow_strip.png"),
      this.createClusterSpec("proc_teal_fan", "behind_floor", 1895, [1690, 724, 411, 305], 6.39, pro + "proc_teal_fan/proc_teal_fan_flow_strip.png"),
    ];
  }

  /**
   * Returns split-original flora clusters rendered above floor_base on light-2.
   * @param {string} pre - Relative split_original prefix.
   * @returns {Array<Object>} Front flora clusters for light-2.
   */
  buildLight2FrontClusters(pre) {
    return [
      this.createClusterSpec("l2_fan_left", "above_floor_behind_occluder", 629, [403, 807, 450, 358], 5.05, pre + "flow_states/l2_fan_left/l2_fan_left_flow_strip.png"),
      this.createClusterSpec("l2_kelp_right", "above_floor_behind_occluder", 1495, [1308, 721, 375, 442], 7.82, pre + "flow_states/l2_kelp_right/l2_kelp_right_flow_strip.png"),
    ];
  }

  /**
   * Returns foreground rock and sand occluder descriptors for light-1 (0) or light-2 (1).
   * @param {string} pre - Relative split_original prefix.
   * @param {number} tileIndex - Tile variant index (0 or 1).
   * @returns {Array<Object>} Occluder descriptor list.
   */
  buildOccluders(pre, tileIndex) {
    if (tileIndex === 0) {
      return [
        this.createOccluderSpec("l1_occluder_left", [282, 1032, 367, 199], pre + "occluders/l1_occluder_left.png"),
        this.createOccluderSpec("l1_occluder_right", [1354, 919, 355, 263], pre + "occluders/l1_occluder_right.png"),
      ];
    }
    return [
      this.createOccluderSpec("l2_occluder_left", [302, 967, 362, 261], pre + "occluders/l2_occluder_left.png"),
      this.createOccluderSpec("l2_occluder_right", [1580, 823, 260, 344], pre + "occluders/l2_occluder_right.png"),
    ];
  }

  /**
   * Collects all unique floor, flora strip, and occluder asset paths for preloading.
   * @param {Array<Object>} tileDefs - Tile definition list.
   * @returns {Array<string>} Ordered list of relative asset paths.
   */
  collectAllPaths(tileDefs) {
    const paths = [];
    for (let i = 0; i < tileDefs.length; i++) {
      this.collectTilePaths(tileDefs[i], paths);
    }
    return paths;
  }

  /**
   * Appends all asset paths of one tile definition to the preload list.
   * @param {Object} def - Tile definition object.
   * @param {Array<string>} paths - Mutable target array of relative asset paths.
   * @returns {void}
   */
  collectTilePaths(def, paths) {
    paths.push(def.floorPath);
    for (let i = 0; i < def.behindClusters.length; i++) { paths.push(def.behindClusters[i].path); }
    for (let i = 0; i < def.frontClusters.length; i++) { paths.push(def.frontClusters[i].path); }
    for (let i = 0; i < def.occluders.length; i++) { paths.push(def.occluders[i].path); }
  }
}
