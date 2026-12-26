/**
 * Implements the 4-phase Mosasaurus devour motion (open jaw, clamp/crush, bilateral blood, rising bubbles).
 */
class BossDevourMotion {
  static EAT_DURATION_SEC = 1.40;
  static OPEN_JAW_SEC = 0.46;
  clampFired = false;
  blood1Fired = false;
  blood2Fired = false;
  bubbleAccumSec = 0;
  bubbleSeed = 0;
  bubbles = [];

  /**
   * Resolves the Boss jaw animation mode ("attack" open jaw while biting, "floating" closed jaw after clamp).
   * @param {FinalBoss|null} boss - Active FinalBoss instance.
   * @returns {string} Sprite mode key ("attack" or "floating").
   */
  static resolveJawMode(boss) {
    if (boss && boss.eatAnimSec > 0) { return "attack"; }
    return "floating";
  }

  /**
   * Clears all phase trigger flags and removes any active rising bite bubbles immediately.
   * @returns {void}
   */
  reset() {
    this.clampFired = false;
    this.blood1Fired = false;
    this.blood2Fired = false;
    this.bubbleAccumSec = 0;
    this.bubbles.length = 0;
  }

  /**
   * Resets per-meal phase triggers when a new creature enters the Boss jaws without cutting off old bubbles.
   * @returns {void}
   */
  start() {
    this.clampFired = false;
    this.blood1Fired = false;
    this.blood2Fired = false;
    this.bubbleAccumSec = 0;
  }

  /**
   * Advances rising bite bubbles and fires clamp recoil, bilateral blood plumes, and bubble emission by phase.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {FinalBoss|null} boss - Active FinalBoss instance.
   * @param {BossPredatorCombat|null} combat - Owning combat controller carrying eatTimerSec.
   * @param {GameEngine|null} engine - Active GameEngine reference.
   * @returns {void}
   */
  update(dtSec, boss, combat, engine) {
    this.stepBubbles(dtSec);
    if (!boss || !combat || combat.eatTimerSec <= 0) { return; }
    const dur = Math.max(0.01, combat.eatDurationSec || BossDevourMotion.EAT_DURATION_SEC);
    const p = Math.max(0, Math.min(1, 1 - combat.eatTimerSec / dur));
    this.stepPhaseTriggers(p, dtSec, boss, engine);
  }

  /**
   * Fires deterministic jaw-clamp shake, bilateral blood bursts, and bubble stream across normalized progress p.
   * @param {number} p - Normalized devour progress in [0, 1].
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine reference.
   * @returns {void}
   */
  stepPhaseTriggers(p, dtSec, boss, engine) {
    if (p >= 0.32 && !this.clampFired) {
      this.clampFired = true; boss.triggerBumpShake(0.18, -boss.getMouthPosition().dirX);
    }
    if (p >= 0.42 && !this.blood1Fired) {
      this.blood1Fired = true; this.emitBilateralBlood(boss, engine, 6, 1.42);
    }
    if (p >= 0.58 && !this.blood2Fired) {
      this.blood2Fired = true; this.emitBilateralBlood(boss, engine, 5, 1.28);
    }
    this.stepBubbleEmitter(p, dtSec, boss);
  }

  /**
   * Emits rising silvery bite bubbles steadily from the mouth between crunch and post-swallow drift.
   * @param {number} p - Normalized devour progress in [0, 1].
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @returns {void}
   */
  stepBubbleEmitter(p, dtSec, boss) {
    if (p < 0.48 || p > 0.92) { return; }
    this.bubbleAccumSec += dtSec;
    while (this.bubbleAccumSec >= 0.06) {
      this.bubbleAccumSec -= 0.06;
      this.spawnBiteBubble(boss);
    }
  }

  /**
   * Spawns crimson underwater blood clouds from both left and right jaw corners respecting Blood VFX settings.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {GameEngine|null} engine - Active GameEngine reference.
   * @param {number} perSide - Number of blood cloud particles emitted on each side of the mouth.
   * @param {number} scale - Cloud velocity and radius scale multiplier.
   * @returns {void}
   */
  emitBilateralBlood(boss, engine, perSide, scale) {
    const ch = engine && engine.world && engine.world.character;
    const em = ch && ch.eatMouthRenderer;
    if (!em || !em.isBloodEnabled()) { return; }
    const m = boss.getMouthPosition();
    em.spawnWorldBloodAt(m.x + m.dirX * 14, m.y + 4, m.dirX, perSide, scale);
    em.spawnWorldBloodAt(m.x - m.dirX * 26, m.y + 8, -m.dirX, perSide, scale);
  }

  /**
   * Spawns one deterministic rising underwater bite bubble near the Boss mouth without Math.random().
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @returns {void}
   */
  spawnBiteBubble(boss) {
    this.bubbleSeed += 1;
    const s = this.bubbleSeed; const m = boss.getMouthPosition();
    if (this.bubbles.length >= 28) { this.bubbles.shift(); }
    const ox = Math.sin(s * 2.17) * 44;
    const oy = Math.cos(s * 1.73) * 14;
    const vy = -95 - Math.abs(Math.sin(s * 3.11)) * 70;
    const radius = 4 + Math.abs(Math.cos(s * 2.53)) * 6;
    this.bubbles.push({ x: m.x + ox, y: m.y + oy, vy: vy, radius: radius, lifeSec: 1.25, maxLife: 1.25, phase: s * 1.37 });
  }

  /**
   * Advances all active rising bite bubbles with gentle sinusoidal underwater sway and removes expired ones.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepBubbles(dtSec) {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.lifeSec -= dtSec;
      b.y += b.vy * dtSec;
      b.x += Math.sin(b.phase + b.lifeSec * 5.2) * 24 * dtSec;
      if (b.lifeSec <= 0) { this.bubbles.splice(i, 1); }
    }
  }

  /**
   * Computes deterministic 4-phase squash-and-stretch devour pose matching the Mosasaurus reference timing.
   * @param {number} p - Normalized devour progress in [0, 1].
   * @returns {{dx: number, scaleX: number, scaleY: number, rot: number, alpha: number}} Prey transform state.
   */
  static computeRefPose(p) {
    if (p < 0.30) { const t = p / 0.30; return { dx: -52 + t * 38, scaleX: 1.0, scaleY: 1.0, rot: -0.06 * (1 - t), alpha: 1.0 }; }
    if (p < 0.52) {
      const t = (p - 0.30) / 0.22; const crunch = Math.sin(t * Math.PI * 3) * 0.05;
      return { dx: -14 + t * 18, scaleX: 1.0 + t * 0.24, scaleY: Math.max(0.36, 1.0 - t * 0.60 + crunch), rot: crunch * 1.4, alpha: 1.0 };
    }
    if (p < 0.78) { const t = (p - 0.52) / 0.26; return { dx: 4 + t * 30, scaleX: 1.24 - t * 0.96, scaleY: 0.40 - t * 0.26, rot: 0.08 * t, alpha: Math.max(0, 1 - t) }; }
    return { dx: 34, scaleX: 0.25, scaleY: 0.14, rot: 0.08, alpha: 0 };
  }

  /**
   * Draws both the crushed prey inside the Boss jaw cavity and any rising silvery bite bubbles.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {BossPredatorCombat} combat - Owning combat controller carrying preyImg and eatTimerSec.
   * @returns {void}
   */
  draw(ctx, boss, combat) {
    this.drawPreyInJaw(ctx, boss, combat);
    this.drawBubbles(ctx);
  }

  /**
   * Draws the captured prey sprite clipped inside the throat-to-jaw window with 4-phase squash/stretch.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {FinalBoss} boss - Active FinalBoss instance.
   * @param {BossPredatorCombat} combat - Owning combat controller carrying preyImg and eatTimerSec.
   * @returns {void}
   */
  drawPreyInJaw(ctx, boss, combat) {
    if (!combat || combat.eatTimerSec <= 0 || !combat.preyImg || !combat.preyImg.complete || combat.preyImg.naturalWidth <= 0) { return; }
    const dur = Math.max(0.01, combat.eatDurationSec || BossDevourMotion.EAT_DURATION_SEC);
    const pose = BossDevourMotion.computeRefPose(Math.max(0, Math.min(1, 1 - combat.eatTimerSec / dur)));
    if (pose.alpha <= 0.01) { return; }
    const m = boss.getMouthPosition(); let baseSize = 116; if (boss.width >= 760) { baseSize = 108; }
    ctx.save(); BossCriticalZones.clipJawCavity(ctx, m, baseSize); ctx.globalAlpha = pose.alpha;
    ctx.translate(m.x - m.dirX * pose.dx, m.y); ctx.rotate(pose.rot * m.dirX);
    ctx.drawImage(combat.preyImg, -baseSize * pose.scaleX * 0.5, -baseSize * pose.scaleY * 0.5, baseSize * pose.scaleX, baseSize * pose.scaleY);
    ctx.restore();
  }

  /**
   * Renders all active silvery-cyan rising bite bubbles with crisp fading highlights.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawBubbles(ctx) {
    if (this.bubbles.length === 0) { return; }
    ctx.save();
    for (let i = 0; i < this.bubbles.length; i++) {
      this.drawSingleBubble(ctx, this.bubbles[i]);
    }
    ctx.restore();
  }

  /**
   * Paints one translucent underwater bubble circle with a subtle top-left specular glint.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{x: number, y: number, radius: number, lifeSec: number, maxLife: number}} b - Bubble state object.
   * @returns {void}
   */
  drawSingleBubble(ctx, b) {
    const fade = Math.max(0, Math.min(1, b.lifeSec / b.maxLife));
    ctx.globalAlpha = fade * 0.72;
    ctx.fillStyle = "rgba(182, 238, 255, 0.24)";
    ctx.strokeStyle = "rgba(220, 248, 255, 0.82)";
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath(); ctx.arc(b.x - b.radius * 0.32, b.y - b.radius * 0.32, Math.max(1.2, b.radius * 0.26), 0, Math.PI * 2); ctx.fill();
  }
}
