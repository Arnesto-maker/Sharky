/**
 * Renders pulsing crimson directional edge arrows for the final two offscreen enemies until the level goal.
 */
class TargetArrowRenderer {
  static MAX_REMAINING_TARGETS = 2;
  static EDGE_MARGIN_PX = 62;
  static MIN_Y_PX = 170;
  static MAX_Y_PX = 1060;
  static VERTICAL_GAP_PX = 82;

  /**
   * Checks whether Sharky is down to the final 1-2 enemies required to reach the Light Mode level goal.
   * @param {Character|null} char - Playable Sharky instance.
   * @param {WorldSpawner|null} spawner - Active world enemy spawner.
   * @param {Array<EdibleCorpse>} [corpses=[]] - Active edible corpses.
   * @returns {boolean} True when final-target directional arrows should be evaluated.
   */
  shouldTrackFinalEnemies(char, spawner, corpses = []) {
    if (!char || !spawner || char.isDead) { return false; }
    const cap = CombatConfig.getLightModeExpCap();
    if (char.exp >= cap) { return false; }
    const enemies = spawner.getAllEnemies();
    if (enemies.length === 0 || enemies.length > TargetArrowRenderer.MAX_REMAINING_TARGETS) {
      return false;
    }
    return spawner.computeReachableExp(char, corpses) >= cap;
  }

  /**
   * Collects screen-edge arrow descriptors only for final target enemies outside Sharky's active viewport.
   * @param {Character} char - Playable Sharky instance.
   * @param {WorldSpawner} spawner - Active world enemy spawner.
   * @param {Array<EdibleCorpse>} corpses - Active edible corpses.
   * @param {number} camX - Active camera X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor.
   * @returns {Array<{x: number, y: number, dirX: number}>} Offscreen directional arrow descriptors.
   */
  collectOffscreenArrows(char, spawner, corpses, camX, alpha = 1) {
    if (!this.shouldTrackFinalEnemies(char, spawner, corpses)) { return []; }
    const enemies = spawner.getAllEnemies();
    const vpW = DrawableObject.viewportWidth || 2048;
    const arrows = [];
    for (let i = 0; i < enemies.length; i++) {
      if (!enemies[i].isVisibleInViewport(camX, alpha)) {
        arrows.push(this.buildArrowDescriptor(enemies[i], camX, vpW));
      }
    }
    this.separateOverlappingArrows(arrows);
    return arrows;
  }

  /**
   * Projects one offscreen enemy onto the left or right viewport margin at clamped water height.
   * @param {Enemy} enemy - Offscreen target enemy.
   * @param {number} camX - Active camera X offset.
   * @param {number} vpW - Active logical viewport width.
   * @returns {{x: number, y: number, dirX: number}} Clamped screen-edge arrow descriptor.
   */
  buildArrowDescriptor(enemy, camX, vpW) {
    const center = enemy.getCollisionCenter();
    const screenX = center.cx + camX;
    let dirX = 1;
    let drawX = vpW - TargetArrowRenderer.EDGE_MARGIN_PX;
    if (screenX < 0) {
      dirX = -1;
      drawX = TargetArrowRenderer.EDGE_MARGIN_PX;
    }
    const drawY = Math.max(TargetArrowRenderer.MIN_Y_PX, Math.min(TargetArrowRenderer.MAX_Y_PX, center.cy));
    return { x: drawX, y: drawY, dirX: dirX };
  }

  /**
   * Separates two arrows vertically when both final targets lie offscreen on the same viewport side.
   * @param {Array<{x: number, y: number, dirX: number}>} arrows - Mutable arrow descriptor list.
   * @returns {void}
   */
  separateOverlappingArrows(arrows) {
    if (arrows.length < 2 || arrows[0].dirX !== arrows[1].dirX) { return; }
    if (Math.abs(arrows[1].y - arrows[0].y) >= TargetArrowRenderer.VERTICAL_GAP_PX) { return; }
    const mid = (arrows[0].y + arrows[1].y) * 0.5;
    const half = TargetArrowRenderer.VERTICAL_GAP_PX * 0.5;
    arrows[0].y = Math.max(TargetArrowRenderer.MIN_Y_PX, mid - half);
    arrows[1].y = Math.min(TargetArrowRenderer.MAX_Y_PX, mid + half);
  }

  /**
   * Draws pulsing crimson edge arrows for all offscreen final target enemies in screen space.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @param {WorldSpawner} spawner - Active world enemy spawner.
   * @param {Array<EdibleCorpse>} corpses - Active edible corpses.
   * @param {number} camX - Active camera X offset.
   * @param {number} [alpha=1] - Sub-frame interpolation factor.
   * @param {number} [simTimeMs=0] - Deterministic simulation timestamp in milliseconds.
   * @param {boolean} [reducedMotion=false] - True when prefers-reduced-motion disables pulsing.
   * @returns {number} Number of red arrows rendered on this frame.
   */
  drawTargetArrows(ctx, char, spawner, corpses, camX, alpha = 1, simTimeMs = 0, reducedMotion = false) {
    const arrows = this.collectOffscreenArrows(char, spawner, corpses, camX, alpha);
    if (arrows.length === 0) { return 0; }
    let pulse = 0;
    if (!reducedMotion) { pulse = Math.sin(simTimeMs * 0.0065); }
    for (let i = 0; i < arrows.length; i++) {
      this.drawSingleRedArrow(ctx, arrows[i], pulse);
    }
    return arrows.length;
  }

  /**
   * Renders one high-contrast crimson directional arrow with dark halo and crisp white rim.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, dirX: number}} arrow - Screen-edge arrow descriptor.
   * @param {number} pulse - Normalized sine pulse in [-1, 1].
   * @returns {void}
   */
  drawSingleRedArrow(ctx, arrow, pulse) {
    const shift = arrow.dirX * (pulse * 7);
    const scale = 1 + pulse * 0.06;
    ctx.save();
    ctx.translate(arrow.x + shift, arrow.y);
    ctx.scale(arrow.dirX * scale, scale);
    this.traceArrowPolygon(ctx);
    this.paintArrowFillAndRim(ctx);
    ctx.restore();
  }

  /**
   * Paints the dark outer halo, crimson arrow body, and crisp inner highlight border.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  paintArrowFillAndRim(ctx) {
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#480610";
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fillStyle = "#FF2442";
    ctx.fill();
    ctx.strokeStyle = "#FFDCE2";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  /**
   * Traces a right-pointing directional arrow polygon centered at (0, 0).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  traceArrowPolygon(ctx) {
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(4, -24);
    ctx.lineTo(9, -10);
    ctx.lineTo(-26, -10);
    ctx.lineTo(-26, 10);
    ctx.lineTo(9, 10);
    ctx.lineTo(4, 24);
    ctx.closePath();
  }
}
