/**
 * Builds deterministic Coin and Poison Bottle world layouts across Frames 1-4 and barrier variants.
 */
class ItemLayoutBuilder {
  canvas = null;
  worldWidth = 8192;
  frameWidth = 2048;
  maxHeightY = 121;
  floorBottleY = 1010;
  coinW = 68;
  coinH = 64;
  bottleW = 88;
  bottleH = 120;

  /**
   * Initializes world dimensions and vertical coin ceiling and bottle floor baselines.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {number} worldWidth - Playable world width in design pixels.
   * @param {number} surfaceY - Top water surface Y coordinate.
   * @param {number} sandLineY - Sea floor sand baseline Y coordinate.
   */
  constructor(canvas, worldWidth, surfaceY, sandLineY) {
    this.canvas = canvas;
    this.worldWidth = worldWidth;
    this.frameWidth = canvas.width;
    this.maxHeightY = surfaceY + 95;
    this.floorBottleY = sandLineY - this.bottleH + 35;
  }

  /**
   * Creates a normalized coin placement descriptor.
   * @param {number} x - World X coordinate.
   * @param {number} y - World Y coordinate.
   * @returns {Object} Coin placement specification.
   */
  makeCoinSpec(x, y) {
    return { kind: "coin", x: Math.round(x), y: Math.round(y), w: this.coinW, h: this.coinH, isOnFloor: false };
  }

  /**
   * Creates a normalized poison bottle placement descriptor.
   * @param {number} x - World X coordinate.
   * @param {number} y - World Y coordinate.
   * @param {boolean} isOnFloor - True when resting on the sandy floor.
   * @returns {Object} Bottle placement specification.
   */
  makeBottleSpec(x, y, isOnFloor) {
    return { kind: "bottle", x: Math.round(x), y: Math.round(y), w: this.bottleW, h: this.bottleH, isOnFloor: isOnFloor };
  }

  /**
   * Evaluates normalized analytical sine-sine convolution in [-1, +1] for w1=2pi, w2=5pi.
   * @param {number} u - Normalized world coordinate (x / frameWidth).
   * @returns {number} Convolved wave height factor in [-1, +1].
   */
  computeSineConvolution(u) {
    const w1 = Math.PI * 2;
    const w2 = Math.PI * 5;
    const raw = w2 * Math.sin(w1 * u) - w1 * Math.sin(w2 * u);
    return raw / (w2 + w1);
  }

  /**
   * Appends coins following the normalized sine-sine convolution across [minY, maxY].
   * @param {Array<Object>} specs - Mutable target spec array.
   * @param {number} startX - Frame left world X coordinate.
   * @param {number} count - Number of coins to place.
   * @param {number} minY - Upper wave ceiling Y.
   * @param {number} maxY - Lower wave floor Y.
   * @returns {void}
   */
  addConvolvedCoinRow(specs, startX, count, minY, maxY) {
    const mid = (minY + maxY) * 0.5;
    const amp = (maxY - minY) * 0.5;
    const step = (this.frameWidth - 240) / Math.max(1, count - 1);
    for (let i = 0; i < count; i++) {
      const wx = startX + 120 + i * step;
      const y = mid + this.computeSineConvolution(wx / this.frameWidth) * amp;
      specs.push(this.makeCoinSpec(wx, y));
    }
  }

  /**
   * Appends static floor poison bottles at local frame horizontal offsets.
   * @param {Array<Object>} specs - Mutable target spec array.
   * @param {number} startX - Frame left world X coordinate.
   * @param {Array<number>} offsets - Local horizontal offsets inside the frame.
   * @returns {void}
   */
  addFloorBottles(specs, startX, offsets) {
    for (let i = 0; i < offsets.length; i++) {
      specs.push(this.makeBottleSpec(startX + offsets[i], this.floorBottleY, true));
    }
  }

  /**
   * Appends floating animated poison bottles at explicit local [x, y] offsets.
   * @param {Array<Object>} specs - Mutable target spec array.
   * @param {number} startX - Frame left world X coordinate.
   * @param {Array<Array<number>>} points - List of [dx, y] pairs.
   * @returns {void}
   */
  addFloatingBottles(specs, startX, points) {
    for (let i = 0; i < points.length; i++) {
      specs.push(this.makeBottleSpec(startX + points[i][0], points[i][1], false));
    }
  }

  /**
   * Returns open sandy pocket horizontal offsets matching alternating light-1 and light-2 floor tiles.
   * @param {number} startX - Frame left world X coordinate.
   * @returns {Array<number>} Local X offsets clear of floor flora and rock occluders.
   */
  getSandyPocketOffsets(startX) {
    const tileIdx = Math.round(startX / this.frameWidth);
    if (tileIdx % 2 === 0) {
      return [28, 935, 1890];
    }
    return [890, 1880];
  }

  /**
   * Builds open-water Frame 1 and Frame 3 convolved coin wave plus floor and floating bottles.
   * @param {number} startX - Frame left world X coordinate.
   * @returns {Array<Object>} Placement specs for odd frames (0, 2).
   */
  buildOddFrameBaseSpecs(startX) {
    const specs = [];
    this.addConvolvedCoinRow(specs, startX, 10, this.maxHeightY, 540);
    this.addFloorBottles(specs, startX, this.getSandyPocketOffsets(startX));
    this.addFloatingBottles(specs, startX, [[520, 440], [1050, 470], [1540, 510]]);
    return specs;
  }

  /**
   * Builds open-water Frame 2 and Frame 4 convolved coin wave and bottles.
   * @param {number} startX - Frame left world X coordinate.
   * @returns {Array<Object>} Placement specs for even frames (1, 3).
   */
  buildEvenFrameBaseSpecs(startX) {
    const specs = [];
    this.addConvolvedCoinRow(specs, startX, 10, this.maxHeightY, 540);
    this.addFloorBottles(specs, startX, this.getSandyPocketOffsets(startX));
    this.addFloatingBottles(specs, startX, [[420, 380], [950, 520], [1580, 420]]);
    return specs;
  }

  /**
   * Finds the primary barrier whose horizontal center lies inside [startX, endX).
   * @param {number} startX - Frame left X.
   * @param {number} endX - Frame right X.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {Barrier|null} Matching barrier or null for open-water frames.
   */
  findBarrierInFrame(startX, endX, barriers) {
    for (let i = 0; i < (barriers || []).length; i++) {
      const b = barriers[i];
      const cx = b.x + b.width * 0.5;
      if (cx >= startX && cx < endX) {
        return b;
      }
    }
    return null;
  }

  /**
   * Builds Frame 1a specs routing convolved coins and floating bottles above a floor rock.
   * @param {number} startX - Frame left world X coordinate.
   * @param {Barrier} barrier - Variant 2 floor rock barrier.
   * @returns {Array<Object>} Barrier-safe placement specs.
   */
  buildFrame1aSpecs(startX, barrier) {
    const specs = [];
    const box = barrier.getHitboxes()[0];
    const maxY = Math.min(540, box.top - 150);
    this.addConvolvedCoinRow(specs, startX, 9, this.maxHeightY, maxY);
    this.addFloorBottleSides(specs, startX, box);
    this.addFloatingAboveRock(specs, startX, box);
    return specs;
  }

  /**
   * Places floor bottles strictly to the left and right flanks outside a rock hitbox.
   * @param {Array<Object>} specs - Mutable target spec array.
   * @param {number} startX - Frame left world X coordinate.
   * @param {{left: number, right: number}} box - Rock barrier hitbox bounds.
   * @returns {void}
   */
  addFloorBottleSides(specs, startX, box) {
    const pockets = this.getSandyPocketOffsets(startX);
    for (let i = 0; i < pockets.length; i++) {
      const px = startX + pockets[i];
      if (px + this.bottleW < box.left - 30 || px > box.right + 30) {
        specs.push(this.makeBottleSpec(px, this.floorBottleY, true));
      }
    }
  }

  /**
   * Places floating bottles safely in water above a floor rock hitbox.
   * @param {Array<Object>} specs - Mutable target spec array.
   * @param {number} startX - Frame left world X coordinate.
   * @param {{top: number}} box - Rock barrier hitbox bounds.
   * @returns {void}
   */
  addFloatingAboveRock(specs, startX, box) {
    const safeY = Math.max(this.maxHeightY + 40, box.top - 300);
    this.addFloatingBottles(specs, startX, [[660, safeY], [1060, safeY - 30], [1480, safeY + 15]]);
  }

  /**
   * Builds Frame 1b specs routing convolved coins and floating bottles through a tunnel channel.
   * @param {number} startX - Frame left world X coordinate.
   * @param {Barrier} barrier - Variant 1 tunnel barrier.
   * @returns {Array<Object>} Tunnel-safe placement specs.
   */
  buildFrame1bSpecs(startX, barrier) {
    const specs = [];
    const boxes = barrier.getHitboxes();
    const midY = (boxes[0].bottom + boxes[1].top) * 0.5;
    this.addConvolvedCoinRow(specs, startX, 8, boxes[0].bottom + 55, boxes[1].top - 135);
    this.addFloorBottleSides(specs, startX, boxes[1]);
    specs.push(this.makeBottleSpec(barrier.x + 150, midY - 85, false));
    specs.push(this.makeBottleSpec(barrier.x + 680, midY - 85, false));
    specs.push(this.makeBottleSpec(barrier.x + 1560, midY - 85, false));
    return specs;
  }

  /**
   * Builds Frame 1c specs placing convolved coins around and above a vertical pillar barrier.
   * @param {number} startX - Frame left world X coordinate.
   * @param {Barrier} barrier - Variant 3 vertical pillar barrier.
   * @returns {Array<Object>} Pillar-safe placement specs.
   */
  buildFrame1cSpecs(startX, barrier) {
    const specs = [];
    const box = barrier.getHitboxes()[0];
    this.addConvolvedCoinRow(specs, startX, 9, this.maxHeightY, 520);
    this.addFloorBottleSides(specs, startX, box);
    this.addFloatingBottles(specs, startX, [[Math.round(box.left - startX - 240), 480], [Math.round(box.left - startX - 480), 430]]);
    return specs;
  }

  /**
   * Dispatches barrier replacement patterns (Frame 1a, 1b, or 1c) per variant.
   * @param {number} startX - Frame left world X coordinate.
   * @param {Barrier} barrier - Primary barrier overlapping this frame.
   * @returns {Array<Object>} Replacement placement specs.
   */
  resolveBarrierFrameSpecs(startX, barrier) {
    if (barrier.variant === 2) {
      return this.buildFrame1aSpecs(startX, barrier);
    }
    if (barrier.variant === 1) {
      return this.buildFrame1bSpecs(startX, barrier);
    }
    return this.buildFrame1cSpecs(startX, barrier);
  }

  /**
   * Selects base Frame 1-4 specs or barrier replacement specs for one 2048px frame.
   * @param {number} frameIdx - Zero-based world frame index (0..3).
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {Array<Object>} Unfiltered candidate item specs for this frame.
   */
  buildFrameSpecs(frameIdx, barriers) {
    const startX = frameIdx * this.frameWidth;
    const dom = this.findBarrierInFrame(startX, startX + this.frameWidth, barriers);
    if (dom) {
      return this.resolveBarrierFrameSpecs(startX, dom);
    }
    if (frameIdx % 2 === 0) {
      return this.buildOddFrameBaseSpecs(startX);
    }
    return this.buildEvenFrameBaseSpecs(startX);
  }

  /**
   * Tests whether two axis-aligned bounding boxes intersect.
   * @param {{left: number, right: number, top: number, bottom: number}} a - First bounds.
   * @param {{left: number, right: number, top: number, bottom: number}} b - Second bounds.
   * @returns {boolean} True when boxes overlap.
   */
  boxesOverlap(a, b) {
    if (a.right < b.left || a.left > b.right) { return false; }
    if (a.bottom < b.top || a.top > b.bottom) { return false; }
    return true;
  }

  /**
   * Checks whether an item spec intersects padded barriers or active floor flora for bottles.
   * @param {Object} spec - Item placement spec.
   * @param {Array<Barrier>} barriers - All level barriers.
   * @param {Array<Object>} floraBoxes - Active world floor flora and occluder boxes.
   * @returns {boolean} True when spec is inside a solid barrier or bottle touches flora.
   */
  isSpecBlocked(spec, barriers, floraBoxes) {
    const padX = 34;
    const padY = 24;
    const itemBox = { left: spec.x - padX, right: spec.x + spec.w + padX, top: spec.y - padY, bottom: spec.y + spec.h + padY };
    for (let i = 0; i < (barriers || []).length; i++) {
      const boxes = barriers[i].getHitboxes();
      for (let j = 0; j < boxes.length; j++) {
        if (this.boxesOverlap(itemBox, boxes[j])) { return true; }
      }
    }
    return spec.kind === "bottle" && this.isBottleTouchingFlora(spec, floraBoxes);
  }

  /**
   * Checks whether a bottle including max 2D flow sway overlaps any floor flora or occluder.
   * @param {Object} spec - Bottle placement spec.
   * @param {Array<Object>} floraBoxes - Active world floor flora and occluder boxes.
   * @returns {boolean} True when swaying bottle overlaps a flora cluster or occluder.
   */
  isBottleTouchingFlora(spec, floraBoxes) {
    let dx = 32;
    let dy = 22;
    if (spec.isOnFloor) { dx = 6; dy = 4; }
    const box = { left: spec.x + 14 - dx, right: spec.x + spec.w - 14 + dx, top: spec.y + 24 - dy, bottom: spec.y + spec.h - 10 + dy };
    for (let i = 0; i < (floraBoxes || []).length; i++) {
      if (this.boxHitsShearedFlora(box, floraBoxes[i])) { return true; }
    }
    return false;
  }

  /**
   * Tests bottle box intersection against one sheared floor flora or occluder bounding box.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Padded bottle box.
   * @param {{wx: number, y: number, w: number, h: number, maxShift: number}} fb - Flora descriptor.
   * @returns {boolean} True when boxes overlap at worst-case shear reach.
   */
  boxHitsShearedFlora(box, fb) {
    if (box.bottom < fb.y || box.top > fb.y + fb.h) { return false; }
    const overlapTop = Math.max(fb.y, box.top);
    const reach = (fb.maxShift || 0) * (1 - (overlapTop - fb.y) / fb.h);
    return box.right >= fb.wx - reach && box.left <= fb.wx + fb.w + reach;
  }

  /**
   * Filters candidate specs to guarantee zero barrier and flora intersections.
   * @param {Array<Object>} specs - Candidate item specs.
   * @param {Array<Barrier>} barriers - All level barriers.
   * @param {Array<Object>} floraBoxes - Active world floor flora and occluder boxes.
   * @returns {Array<Object>} Barrier-free and flora-free item specs.
   */
  filterClearSpecs(specs, barriers, floraBoxes) {
    const clear = [];
    for (let i = 0; i < specs.length; i++) {
      if (!this.isSpecBlocked(specs[i], barriers, floraBoxes)) {
        clear.push(specs[i]);
      }
    }
    return clear;
  }

  /**
   * Converts filtered item specs into Coin and Light/Dark Bottle instances.
   * @param {Array<Object>} specs - Barrier-free item specs.
   * @param {boolean} isLightBg - True for light theme, false for dark theme.
   * @param {Array<DrawableObject>} items - Mutable output item array.
   * @returns {void}
   */
  instantiateSpecs(specs, isLightBg, items) {
    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      if (s.kind === "coin") {
        items.push(new Coin(this.canvas, s.x, s.y, i));
      } else {
        let side = "right";
        if (i % 2 === 0) { side = "left"; }
        items.push(new Bottle(this.canvas, { x: s.x, y: s.y, isOnFloor: s.isOnFloor, isLightBackground: isLightBg, tiltSide: side, phaseIndex: i }));
      }
    }
  }

  /**
   * Builds all world Coin and Bottle items across Frames 1-4 using barrier and flora rules.
   * @param {Array<Barrier>} [barriers=[]] - Active level barriers.
   * @param {boolean} [isLightBackground=true] - Active background light/dark flag.
   * @param {Array<Object>} [floraBoxes=[]] - Active world floor flora and occluder boxes.
   * @returns {Array<CollectibleItem>} Ordered collectible items across the world.
   */
  buildWorldItems(barriers = [], isLightBackground = true, floraBoxes = []) {
    const items = [];
    const frameCount = Math.max(1, Math.round(this.worldWidth / this.frameWidth));
    for (let f = 0; f < frameCount; f++) {
      const clearSpecs = this.filterClearSpecs(this.buildFrameSpecs(f, barriers), barriers, floraBoxes);
      this.instantiateSpecs(clearSpecs, isLightBackground, items);
    }
    return items;
  }
}
