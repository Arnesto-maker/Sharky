/**
 * Composes the light underwater level, parallax layers, barriers, flow field, particles, and player.
 */
class World {
  /**
   * Instantiates all world subsystems and level barrier placements.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.worldWidth = 8192;
    this.surfaceY = 26;
    this.sandLineY = 1095;
    this.flowField = new FlowField();
    this.backgroundPackage = new BackgroundPackage(canvas, this.worldWidth);
    this.sunbeamLayer = new SunbeamLayer(canvas, this.worldWidth);
    this.barriers = this.createBarriers();
    this.particleSystem = new AmbientParticleSystem(canvas, this.worldWidth);
    this.spawner = new WorldSpawner(canvas, this.worldWidth, this.surfaceY, this.sandLineY, this.barriers, this.backgroundPackage.floorFlora);
    this.character = new Character(canvas, this.worldWidth);
  }

  /**
   * Builds all positioned rock barrier variants across the underwater level.
   * @returns {Array<Barrier>} Level barrier instances.
   */
  createBarriers() {
    const b1 = new Barrier(this.canvas, this.getFloorRockConfig(1350));
    const b2 = new Barrier(this.canvas, this.getTunnelRockConfig(3200));
    const b3 = new Barrier(this.canvas, this.getPillarRockConfig(5350));
    const b4 = new Barrier(this.canvas, this.getFloorRockConfig(6700));
    return [b1, b2, b3, b4];
  }

  /**
   * Returns configuration for floor rock barrier variant 2.
   * @param {number} x - World X position.
   * @returns {Object} Barrier configuration.
   */
  getFloorRockConfig(x) {
    return {
      variant: 2,
      x: x,
      y: 690,
      width: 1120,
      height: 520,
      windShadowWidth: 420,
      offset: { top: 80, bottom: 20, left: 75, right: 75 },
    };
  }

  /**
   * Returns configuration for tunnel barrier variant 1 with open swim channel.
   * @param {number} x - World X position.
   * @returns {Object} Barrier configuration.
   */
  getTunnelRockConfig(x) {
    return {
      variant: 1,
      x: x,
      y: -8,
      width: 1682,
      height: 1296,
      windShadowWidth: 460,
      offset: { top: 8, bottom: 8, left: 65, right: 65 },
    };
  }

  /**
   * Returns configuration for vertical pillar barrier variant 3.
   * @param {number} x - World X position.
   * @returns {Object} Barrier configuration.
   */
  getPillarRockConfig(x) {
    return {
      variant: 3,
      x: x,
      y: 240,
      width: 420,
      height: 860,
      windShadowWidth: 400,
      offset: { top: 45, bottom: 45, left: 55, right: 55 },
    };
  }
}
