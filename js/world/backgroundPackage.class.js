/**
 * Composes seamless single-layer light underwater parallax planes across the world width.
 */
class BackgroundPackage {
  /**
   * Builds water, layer 3, layer 2, and layer 1 floor tiles from verified single-layer assets.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension reference.
   * @param {number} worldWidth - Total playable world width in design pixels.
   */
  constructor(canvas, worldWidth) {
    this.canvas = canvas;
    this.worldWidth = worldWidth;
    this.tileWidth = canvas.width;
    this.waterTiles = this.createWaterTiles();
    this.layer3Tiles = this.createTiledLayer("layer3", 0.2, this.getLayer3Paths());
    this.layer2Tiles = this.createTiledLayer("layer2", 0.45, this.getLayer2Paths());
    this.floorTiles = this.createTiledLayer("floor", 1.0, this.getFloorPaths());
  }

  /**
   * Returns verified single-layer paths for background layer 3 (midground-2).
   * @returns {Array<string>} Asset paths for layer 3.
   */
  getLayer3Paths() {
    return [
      "assets/background/layers/midground-2/light-1.png",
      "assets/background/layers/midground-2/light-2.png",
    ];
  }

  /**
   * Returns verified single-layer paths for background layer 2 (midground-1).
   * @returns {Array<string>} Asset paths for layer 2.
   */
  getLayer2Paths() {
    return [
      "assets/background/layers/midground-1/light-1.png",
      "assets/background/layers/midground-1/light-2.png",
    ];
  }

  /**
   * Returns verified single-layer paths for background layer 1 and sand floor.
   * @returns {Array<string>} Asset paths for layer 1 and floor.
   */
  getFloorPaths() {
    return [
      "assets/background/layers/floor/light-1.png",
      "assets/background/layers/floor/light-2.png",
    ];
  }

  /**
   * Creates full-proportion periodic opaque water tiles with 8px vertical kick bleed.
   * @returns {Array<Background>} Water tile instances at parallax 0.00.
   */
  createWaterTiles() {
    const paths = ["assets/background/layers/water/light-1.png", "assets/background/layers/water/light-2.png"];
    const tiles = [];
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * this.tileWidth;
      const tile = new Background(this.canvas, paths[i % 2], x, this.tileWidth + 2, 0.0, "water");
      tile.y = -8; tile.height = this.canvas.height + 16;
      tiles.push(tile);
    }
    return tiles;
  }

  /**
   * Creates alternating single-layer tiles with 2px overlap spanning past worldWidth.
   * @param {string} layerName - Logical layer identifier.
   * @param {number} parallaxFactor - Parallax factor for this layer.
   * @param {Array<string>} paths - Alternating image paths.
   * @returns {Array<Background>} Seamless tile instances.
   */
  createTiledLayer(layerName, parallaxFactor, paths) {
    const tiles = [];
    const maxX = this.worldWidth + this.tileWidth;
    let index = 0;
    for (let x = -this.tileWidth; x <= maxX; x += this.tileWidth) {
      const path = paths[index % paths.length];
      tiles.push(new Background(this.canvas, path, x, this.tileWidth + 2, parallaxFactor, layerName));
      index += 1;
    }
    return tiles;
  }

  /**
   * Renders a list of background tiles using their configured parallax factor.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Array<Background>} tiles - Tile list to draw.
   * @param {number} cameraX - Active camera X offset.
   * @returns {void}
   */
  drawTileList(ctx, tiles, cameraX) {
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].drawWithCamera(ctx, cameraX);
    }
  }

  /**
   * Renders visible periodic water tiles wrapped over one 2-tile cycle driven by FlowField.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} waterDriftX - Interpolated FlowField water drift offset in pixels.
   * @returns {void}
   */
  drawWaterLayer(ctx, waterDriftX) {
    const span = this.tileWidth * 2;
    const shift = (((waterDriftX % span) + span) % span) - this.tileWidth;
    ctx.save();
    ctx.translate(shift, 0);
    for (let i = 0; i < this.waterTiles.length; i++) {
      const tile = this.waterTiles[i];
      if (tile.x + shift + tile.width > 0 && tile.x + shift < this.tileWidth) {
        tile.draw(ctx);
      }
    }
    ctx.restore();
  }

  /**
   * Renders flowing water (0.00), layer 3 (0.20), and layer 2 (0.45) behind sunbeams.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @param {number} [waterDriftX=0] - Interpolated FlowField drift offset for water caustics.
   * @returns {void}
   */
  drawDeepLayers(ctx, cameraX, waterDriftX = 0) {
    this.drawWaterLayer(ctx, waterDriftX);
    this.drawTileList(ctx, this.layer3Tiles, cameraX);
    this.drawTileList(ctx, this.layer2Tiles, cameraX);
  }

  /**
   * Renders layer 1 and floor tiles (1.00) in front of sunbeams.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @returns {void}
   */
  drawFloorLayer(ctx, cameraX) {
    this.drawTileList(ctx, this.floorTiles, cameraX);
  }

  /**
   * Draws all background layers in Z-order when rendered standalone.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cameraX - Active camera X offset.
   * @param {number} [waterDriftX=0] - Interpolated FlowField drift offset for water caustics.
   * @returns {void}
   */
  draw(ctx, cameraX, waterDriftX = 0) {
    this.drawDeepLayers(ctx, cameraX, waterDriftX);
    this.drawFloorLayer(ctx, cameraX);
  }

  /**
   * Returns unique active asset-to-layer metadata entries for verification and audit.
   * @returns {Array<{asset: string, layer: string, parallax: number}>} Layer manifest entries.
   */
  getLayerManifest() {
    return [
      { asset: "assets/background/layers/water/light-1.png", layer: "water", parallax: 0.0 },
      { asset: "assets/background/layers/water/light-2.png", layer: "water", parallax: 0.0 },
      { asset: "assets/background/layers/midground-2/light-1.png", layer: "layer3", parallax: 0.2 },
      { asset: "assets/background/layers/midground-2/light-2.png", layer: "layer3", parallax: 0.2 },
      { asset: "assets/background/layers/midground-1/light-1.png", layer: "layer2", parallax: 0.45 },
      { asset: "assets/background/layers/midground-1/light-2.png", layer: "layer2", parallax: 0.45 },
      { asset: "assets/background/layers/floor/light-1.png", layer: "layer1-floor", parallax: 1.0 },
      { asset: "assets/background/layers/floor/light-2.png", layer: "layer1-floor", parallax: 1.0 },
    ];
  }
}
