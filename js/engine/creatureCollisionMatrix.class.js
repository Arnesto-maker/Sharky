/**
 * Symmetric O(1) creature-vs-creature collision matrix and momentum-conserving 2D impulse solver.
 */
class CreatureCollisionMatrix {
  matrix = {};

  /**
   * Initializes the symmetric 3x3 affinity lookup table (NORMAL, ELECTRO, POISON).
   */
  constructor() {
    this.initMatrix();
  }

  /**
   * Creates one symmetric matrix lookup entry for a creature affinity pair.
   * @param {string} statusOnA - Status applied to creature A.
   * @param {string} statusOnB - Status applied to creature B.
   * @param {string} vfx - Deterministic VFX burst key.
   * @returns {{statusOnA: string, statusOnB: string, vfx: string}} Matrix entry.
   */
  createEntry(statusOnA, statusOnB, vfx) {
    return { statusOnA: statusOnA, statusOnB: statusOnB, vfx: vfx };
  }

  /**
   * Builds the static O(1) affinity interaction table without runtime allocations.
   * @returns {void}
   */
  initMatrix() {
    const e = this.createEntry.bind(this);
    this.matrix = {
      NORMAL: { NORMAL: e("NONE", "NONE", "NONE"), ELECTRO: e("ELECTRO_STUN", "NONE", "ELECTRO_SPARK"), POISON: e("POISON_DOT", "NONE", "POISON_BUBBLE") },
      ELECTRO: { NORMAL: e("NONE", "ELECTRO_STUN", "ELECTRO_SPARK"), ELECTRO: e("NONE", "NONE", "SHORT_CIRCUIT"), POISON: e("POISON_DOT", "ELECTRO_STUN", "DUAL_CLASH") },
      POISON: { NORMAL: e("NONE", "POISON_DOT", "POISON_BUBBLE"), ELECTRO: e("ELECTRO_STUN", "POISON_DOT", "DUAL_CLASH"), POISON: e("NONE", "NONE", "ACID_BUBBLE") },
    };
  }

  /**
   * Performs O(1) lookup of symmetric status and VFX outcomes for two creature affinities.
   * @param {string} affinityA - Affinity key of creature A.
   * @param {string} affinityB - Affinity key of creature B.
   * @returns {{statusOnA: string, statusOnB: string, vfx: string}} Interaction entry.
   */
  lookupInteraction(affinityA, affinityB) {
    const row = this.matrix[affinityA] || this.matrix.NORMAL;
    if (row[affinityB]) {
      return row[affinityB];
    }
    return row.NORMAL;
  }

  /**
   * Returns an entity's effective collision radius including any active Bubble Armor shell.
   * @param {Enemy|Character} entity - Target entity with a collision radius.
   * @returns {number} Effective collision radius in design pixels.
   */
  getEntityRadius(entity) {
    if (typeof entity.getActiveCollisionRadius === "function") {
      return entity.getActiveCollisionRadius();
    }
    return entity.collisionRadius;
  }

  /**
   * Zero-allocation AABB broadphase overlap test using center coordinates and radii.
   * @param {Enemy|Character} a - First creature entity.
   * @param {Enemy|Character} b - Second creature entity.
   * @returns {boolean} True when broadphase bounding boxes intersect.
   */
  broadphaseOverlap(a, b) {
    const ca = a.getCollisionCenter();
    const cb = b.getCollisionCenter();
    const minDist = this.getEntityRadius(a) + this.getEntityRadius(b);
    const dx = cb.cx - ca.cx;
    if (dx >= minDist || dx <= -minDist) { return false; }
    const dy = cb.cy - ca.cy;
    return dy < minDist && dy > -minDist;
  }

  /**
   * Computes circular narrowphase contact normal, overlap depth, and midpoint with d=0 fallback.
   * @param {Enemy|Character} a - First creature entity.
   * @param {Enemy|Character} b - Second creature entity.
   * @returns {{nx: number, ny: number, dist: number, overlap: number, midX: number, midY: number}|null} Contact or null.
   */
  computeContact(a, b) {
    const ca = a.getCollisionCenter();
    const cb = b.getCollisionCenter();
    const dx = cb.cx - ca.cx; const dy = cb.cy - ca.cy;
    const minDist = this.getEntityRadius(a) + this.getEntityRadius(b);
    const distSq = dx * dx + dy * dy;
    if (distSq >= (minDist - 1e-6) * (minDist - 1e-6)) { return null; }
    const dist = Math.sqrt(distSq);
    let nx = 1; let ny = 0;
    if (dist > 0) { nx = dx / dist; ny = dy / dist; }
    return { nx: nx, ny: ny, dist: dist, overlap: minDist - dist, midX: (ca.cx + cb.cx) * 0.5, midY: (ca.cy + cb.cy) * 0.5 };
  }

  /**
   * Applies inverse-mass weighted positional separation to eliminate sticking and re-triggering.
   * @param {Enemy} a - First creature entity.
   * @param {Enemy} b - Second creature entity.
   * @param {{nx: number, ny: number, overlap: number}} contact - Narrowphase contact descriptor.
   * @returns {void}
   */
  separatePositions(a, b, contact) {
    const w1 = 1 / Math.max(0.01, a.mass);
    const w2 = 1 / Math.max(0.01, b.mass);
    const invSum = 1 / (w1 + w2);
    const shift1 = contact.overlap * w1 * invSum;
    const shift2 = contact.overlap * w2 * invSum;
    a.x -= contact.nx * shift1;
    a.y -= contact.ny * shift1;
    b.x += contact.nx * shift2;
    b.y += contact.ny * shift2;
  }

  /**
   * Resolves 2D elastic impulse J conserving total linear momentum exactly when approaching.
   * @param {Enemy} a - First creature entity.
   * @param {Enemy} b - Second creature entity.
   * @param {{nx: number, ny: number}} contact - Unit normal pointing from A toward B.
   * @returns {number} Applied scalar impulse J (0 if already separating).
   */
  resolveMomentum(a, b, contact) {
    const vRelN = (a.vx - b.vx) * contact.nx + (a.vy - b.vy) * contact.ny;
    if (vRelN <= 0) { return 0; }
    const w1 = 1 / Math.max(0.01, a.mass);
    const w2 = 1 / Math.max(0.01, b.mass);
    const e = Math.min(a.restitution, b.restitution);
    const j = (-(1 + e) * vRelN) / (w1 + w2);
    a.vx += j * w1 * contact.nx;
    a.vy += j * w1 * contact.ny;
    b.vx -= j * w2 * contact.nx;
    b.vy -= j * w2 * contact.ny;
    return j;
  }

  /**
   * Computes total linear momentum vector P = m1*v1 + m2*v2 for invariant verification.
   * @param {Enemy} a - First creature entity.
   * @param {Enemy} b - Second creature entity.
   * @returns {{px: number, py: number}} Total linear momentum components.
   */
  computeMomentumInvariant(a, b) {
    return {
      px: a.mass * a.vx + b.mass * b.vx,
      py: a.mass * a.vy + b.mass * b.vy,
    };
  }

  /**
   * Evaluates one creature pair through broadphase, narrowphase, separation, impulse, and lookup.
   * @param {Enemy} a - First creature entity.
   * @param {Enemy} b - Second creature entity.
   * @returns {{contact: Object, impulse: number, interaction: Object}|null} Collision outcome or null.
   */
  resolvePair(a, b) {
    if (!this.broadphaseOverlap(a, b)) { return null; }
    const contact = this.computeContact(a, b);
    if (!contact) { return null; }
    this.separatePositions(a, b, contact);
    const impulse = this.resolveMomentum(a, b, contact);
    a.clampToWaterBounds();
    b.clampToWaterBounds();
    const interaction = this.lookupInteraction(a.affinityType, b.affinityType);
    return { contact: contact, impulse: impulse, interaction: interaction };
  }

  /**
   * Resolves shallowest outward exit normal when a creature center lies deep inside a barrier box.
   * @param {number} cx - Creature center X.
   * @param {number} cy - Creature center Y.
   * @param {number} r - Creature collision radius.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Barrier AABB.
   * @returns {{nx: number, ny: number, overlap: number}} Minimum translation vector contact.
   */
  computeDeepBoxContact(cx, cy, r, box) {
    const pL = cx - box.left; const pR = box.right - cx;
    const pT = cy - box.top; const pB = box.bottom - cy;
    if (Math.min(pL, pR) <= Math.min(pT, pB)) {
      if (pL <= pR) { return { nx: -1, ny: 0, overlap: r + pL }; }
      return { nx: 1, ny: 0, overlap: r + pR };
    }
    if (pT <= pB) { return { nx: 0, ny: -1, overlap: r + pT }; }
    return { nx: 0, ny: 1, overlap: r + pB };
  }

  /**
   * Computes exact Circle-vs-AABB contact normal and overlap against one solid barrier hitbox.
   * @param {Enemy} enemy - Target marine creature entity.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Barrier AABB.
   * @returns {{nx: number, ny: number, overlap: number}|null} Outward contact or null.
   */
  computeBarrierContact(enemy, box) {
    const cx = enemy.x + enemy.width * 0.5; const cy = enemy.y + enemy.height * 0.5;
    const r = enemy.collisionRadius;
    const qx = Math.max(box.left, Math.min(cx, box.right));
    const qy = Math.max(box.top, Math.min(cy, box.bottom));
    const dx = cx - qx; const dy = cy - qy;
    const distSq = dx * dx + dy * dy;
    if (distSq >= (r - 1e-6) * (r - 1e-6)) { return null; }
    if (distSq === 0) { return this.computeDeepBoxContact(cx, cy, r, box); }
    const dist = Math.sqrt(distSq);
    return { nx: dx / dist, ny: dy / dist, overlap: r - dist };
  }

  /**
   * Separates a creature from a static barrier box and reflects inbound velocity elastically.
   * @param {Enemy} enemy - Target marine creature entity.
   * @param {{left: number, right: number, top: number, bottom: number}} box - Barrier AABB.
   * @returns {boolean} True when a normal collision was resolved.
   */
  resolveBarrierBox(enemy, box) {
    const c = this.computeBarrierContact(enemy, box);
    if (!c) { return false; }
    enemy.x += c.nx * c.overlap;
    enemy.y += c.ny * c.overlap;
    const vn = enemy.vx * c.nx + enemy.vy * c.ny;
    if (vn < 0) {
      const scale = (1 + enemy.restitution) * vn;
      enemy.vx -= scale * c.nx;
      enemy.vy -= scale * c.ny;
    }
    enemy.onBarrierBounce(c.nx, c.ny);
    return true;
  }

  /**
   * Resolves normal physical collisions between one creature and all solid barrier hitboxes.
   * @param {Enemy} enemy - Target marine creature entity.
   * @param {Array<Barrier>} barriers - Active level barriers.
   * @returns {number} Number of barrier hitbox collisions resolved.
   */
  resolveBarrierCollisions(enemy, barriers) {
    let hits = 0;
    for (let i = 0; i < barriers.length; i++) {
      const boxes = barriers[i].getHitboxes();
      for (let j = 0; j < boxes.length; j++) {
        if (this.resolveBarrierBox(enemy, boxes[j])) { hits += 1; }
      }
    }
    if (hits > 0) { enemy.clampToWaterBounds(); }
    return hits;
  }
}
