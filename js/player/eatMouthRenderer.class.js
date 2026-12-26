/**
 * Renders the consumed enemy inside Sharky's jaws behind a stage-matched upper-jaw overlay plus optional underwater blood VFX.
 */
class EatMouthRenderer {
  static BITE_DURATION_SEC = 0.51;
  static BLOOD_INTENSITY = 1.12;
  static BLOOD_LIFE_MULT = 1.8;
  static BLOOD_COLORS = ["#8A081A", "#B80F24", "#D91E36"];
  jawCache = {};
  bloodClouds = [];
  active = false;
  secondBurstFired = false;
  elapsedSec = 0;
  bloodSeed = 0;
  preyImage = null;
  preyKind = "puffer";

  /**
   * Initializes the eat-mouth renderer and preloads all ten stage upper-jaw overlay sprites.
   */
  constructor() {
    this.preloadJawOverlays();
  }

  /**
   * Preloads frame-2 and frame-3 upper-jaw teeth overlays for evolution stages 1 through 5.
   * @returns {void}
   */
  preloadJawOverlays() {
    if (typeof Image !== "function") { return; }
    for (let s = 1; s <= 5; s++) {
      this.loadOverlayPath("s" + s + "f2", "assets/sharkie/eat-mouth/stage-" + s + "-jaw-f2.png");
      this.loadOverlayPath("s" + s + "f3", "assets/sharkie/eat-mouth/stage-" + s + "-jaw-f3.png");
    }
  }

  /**
   * Loads and caches a single upper-jaw overlay PNG under the specified cache key.
   * @param {string} key - Stage-frame key such as "s2f2".
   * @param {string} path - Relative PNG asset path.
   * @returns {void}
   */
  loadOverlayPath(key, path) {
    const img = new Image();
    img.src = path;
    this.jawCache[key] = img;
  }

  /**
   * Checks whether underwater blood diffusion clouds are enabled in persistent user settings.
   * @returns {boolean} True when underwater blood VFX should spawn and render.
   */
  isBloodEnabled() {
    if (typeof isBloodVfxEnabled === "function") { return isBloodVfxEnabled(); }
    return true;
  }

  /**
   * Clears all lingering underwater blood clouds immediately when disabled in Settings.
   * @returns {void}
   */
  clearBloodClouds() {
    this.bloodClouds.length = 0;
  }

  /**
   * Starts a 1.5x extended chewing bite sequence and spawns initial underwater blood clouds.
   * @param {EdibleCorpse|null} corpse - Consumed enemy corpse carrying preyImage and preyKind.
   * @param {Character|null} [char=null] - Playable Sharky instance for world mouth coordinates.
   * @returns {void}
   */
  startBite(corpse, char = null) {
    if (!corpse) { return; }
    const sprite = corpse.preyImage || corpse.img;
    if (!sprite) { return; }
    this.preyImage = sprite;
    this.preyKind = corpse.preyKind || "puffer";
    this.elapsedSec = 0;
    this.secondBurstFired = false;
    this.active = true;
    if (char && this.isBloodEnabled()) { this.triggerMouthBlood(char, 10, 1.0); }
  }

  /**
   * Spawns a deterministic burst of expanding crimson underwater blood clouds at an actor's mouth.
   * @param {Character|FinalBoss} char - Actor providing getMouthPosition().
   * @param {number} count - Number of blood cloud particles to emit.
   * @param {number} spreadScale - Velocity and size scale multiplier.
   * @returns {void}
   */
  triggerMouthBlood(char, count, spreadScale) {
    const mouth = char.getMouthPosition();
    this.spawnWorldBloodAt(mouth.x, mouth.y, mouth.dirX, count, spreadScale);
  }

  /**
   * Spawns deterministic underwater crimson blood clouds at any world-space bite or wound point.
   * @param {number} x - Wound world X coordinate.
   * @param {number} y - Wound world Y coordinate.
   * @param {number} dirX - Horizontal spray direction (+1 or -1).
   * @param {number} count - Number of blood cloud particles to emit.
   * @param {number} spreadScale - Speed and radius multiplier.
   * @returns {void}
   */
  spawnWorldBloodAt(x, y, dirX, count, spreadScale) {
    if (!this.isBloodEnabled()) { return; }
    let sign = 1; if (dirX < 0) { sign = -1; }
    for (let i = 0; i < count; i++) {
      this.bloodSeed += 1;
      if (this.bloodClouds.length >= 96) { this.bloodClouds.shift(); }
      this.bloodClouds.push(this.createBloodCloud(x, y, sign, i, spreadScale));
    }
  }

  /**
   * Creates one deterministic underwater crimson blood cloud descriptor without Math.random().
   * @param {number} x - Mouth world X coordinate.
   * @param {number} y - Mouth world Y coordinate.
   * @param {number} dirX - Horizontal facing sign (+1 or -1).
   * @param {number} index - Local burst particle index.
   * @param {number} spreadScale - Speed and radius multiplier.
   * @returns {Object} Blood cloud particle state.
   */
  createBloodCloud(x, y, dirX, index, spreadScale) {
    const angle = -1.25 + (index * 0.28) + Math.sin(this.bloodSeed * 1.7) * 0.22;
    const speed = (58 + (index % 4) * 34) * spreadScale;
    const vx = Math.cos(angle) * speed * dirX;
    const vy = Math.sin(angle) * speed - 12;
    const r0 = (7 + (index % 4) * 4.5) * spreadScale;
    const lifeSec = (1.05 + (index % 3) * 0.28) * EatMouthRenderer.BLOOD_LIFE_MULT;
    return { x: x, y: y, vx: vx, vy: vy, r0: r0, ageSec: 0, lifeSec: lifeSec, colorIdx: index % 3 };
  }

  /**
   * Advances the extended chewing timer, triggers mid-chew blood puff, and steps blood clouds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {Character|null} [char=null] - Playable Sharky instance for mid-chew burst.
   * @returns {void}
   */
  update(dtSec, char = null) {
    this.stepBloodClouds(dtSec);
    if (!this.active) { return; }
    this.elapsedSec += dtSec;
    if (char && !this.secondBurstFired && this.elapsedSec >= EatMouthRenderer.BITE_DURATION_SEC * 0.45) {
      this.secondBurstFired = true;
      if (this.isBloodEnabled()) { this.triggerMouthBlood(char, 6, 0.8); }
    }
    if (this.elapsedSec >= EatMouthRenderer.BITE_DURATION_SEC) {
      this.active = false;
      this.preyImage = null;
    }
  }

  /**
   * Integrates underwater drag, gentle upward diffusion, and expiration across blood clouds.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepBloodClouds(dtSec) {
    const drag = Math.pow(0.14, dtSec);
    for (let i = this.bloodClouds.length - 1; i >= 0; i--) {
      const c = this.bloodClouds[i];
      c.ageSec += dtSec;
      c.x += c.vx * dtSec;
      c.y += c.vy * dtSec;
      c.vx *= drag;
      c.vy = c.vy * drag - 6 * dtSec;
      if (c.ageSec >= c.lifeSec) { this.bloodClouds.splice(i, 1); }
    }
  }

  /**
   * Resolves normalized mouth center and throat clip coordinates for the active Sharky stage.
   * @param {number} stage - Active evolution stage (1 to 5).
   * @param {number} progress - Normalized bite progress in [0, 1].
   * @returns {{u: number, v: number, throatU: number, jawFrame: number}} Normalized mouth geometry.
   */
  getMouthAnchor(stage, progress) {
    let jawFrame = 2;
    if (progress >= 0.46) { jawFrame = 3; }
    if (stage <= 1) {
      return { u: 0.715, v: 0.655, throatU: 0.59, jawFrame: jawFrame };
    }
    if (jawFrame === 3) {
      return { u: 0.805, v: 0.612, throatU: 0.70, jawFrame: 3 };
    }
    return { u: 0.818, v: 0.590, throatU: 0.71, jawFrame: 2 };
  }

  /**
   * Computes deterministic 1.5x chewing prey pose with two distinct jaw-crunch pulses.
   * @param {number} p - Normalized bite progress in [0, 1].
   * @param {string} kind - Prey species ("jelly" or "puffer").
   * @returns {{dxU: number, sx: number, sy: number, rot: number, alpha: number}} Prey transform state.
   */
  computePreyPose(p, kind) {
    let baseRot = 0.14;
    if (kind === "jelly") { baseRot = -1.24; }
    if (p < 0.18) { return { dxU: 0.055, sx: 0.34, sy: 0.34, rot: baseRot, alpha: 0.98 }; }
    if (p < 0.84) {
      const chew = Math.sin(((p - 0.18) / 0.66) * Math.PI * 4);
      const t = (p - 0.18) / 0.66;
      return { dxU: 0.020 - t * 0.036, sx: 0.31 - t * 0.05, sy: 0.25 + chew * 0.055, rot: baseRot + chew * 0.14, alpha: 1 };
    }
    const g = (p - 0.84) / 0.16;
    return { dxU: -0.038, sx: 0.24 * (1 - g * 0.55), sy: 0.18 * (1 - g * 0.55), rot: baseRot, alpha: Math.max(0, 1 - g) };
  }

  /**
   * Renders lingering world-space underwater blood clouds decoupled from Sharky's body stealth state.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {boolean} True when at least one blood cloud rendered.
   */
  drawWorldBlood(ctx) {
    if (this.bloodClouds.length === 0 || !this.isBloodEnabled()) { return false; }
    this.drawBloodClouds(ctx);
    return true;
  }

  /**
   * Central &&-gate verifying canvas context, actor, active bite, and prey sprite before draw.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @returns {boolean} True when in-mouth prey rendering may execute.
   */
  canDrawMouthBite(ctx, char) {
    return Boolean(ctx && char && this.active && this.preyImage);
  }

  /**
   * Renders only Layer 2 clipped chewing prey and Layer 3 upper-jaw teeth overlay inside Sharky's mouth.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @returns {boolean} True when an active in-mouth bite rendered.
   */
  drawMouthPrey(ctx, char) {
    if (!this.canDrawMouthBite(ctx, char)) { return false; }
    this.drawChewComposite(ctx, char);
    return true;
  }

  /**
   * Renders lingering world-space blood clouds plus Layer 2 prey and Layer 3 upper-jaw overlay.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @returns {boolean} True when either blood clouds or an active in-mouth bite rendered.
   */
  drawInMouth(ctx, char) {
    const drewBlood = this.drawWorldBlood(ctx);
    const drewMouth = this.drawMouthPrey(ctx, char);
    return drewBlood || drewMouth;
  }

  /**
   * Draws Layer 2 (clipped chewing prey) and Layer 3 (upper jaw & teeth overlay) in local space.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  drawChewComposite(ctx, char) {
    const p = Math.max(0, Math.min(1, this.elapsedSec / EatMouthRenderer.BITE_DURATION_SEC));
    let stage = 1;
    if (char.evolution) { stage = char.evolution.stage; }
    const anchor = this.getMouthAnchor(stage, p);
    const pose = this.computePreyPose(p, this.preyKind);
    ctx.save();
    this.applySharkyLocalTransform(ctx, char);
    this.drawClippedPrey(ctx, char, anchor, pose);
    this.drawUpperJawOverlay(ctx, char, stage, anchor.jawFrame, p);
    ctx.restore();
  }

  /**
   * Draws all active underwater crimson blood clouds in world space without string allocations.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawBloodClouds(ctx) {
    ctx.save();
    for (let i = 0; i < this.bloodClouds.length; i++) {
      this.drawSingleBloodCloud(ctx, this.bloodClouds[i]);
    }
    ctx.restore();
  }

  /**
   * Renders one expanding underwater blood mist halo and inner crimson core.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Object} c - Blood cloud particle descriptor.
   * @returns {void}
   */
  drawSingleBloodCloud(ctx, c) {
    const t = Math.max(0, Math.min(1, c.ageSec / c.lifeSec));
    const fade = (1 - t) * (1 - t) * EatMouthRenderer.BLOOD_INTENSITY;
    const mistR = c.r0 * (1 + t * 2.6);
    ctx.fillStyle = EatMouthRenderer.BLOOD_COLORS[c.colorIdx];
    ctx.globalAlpha = fade * 0.42;
    ctx.beginPath();
    ctx.arc(c.x, c.y, mistR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = fade * 0.68;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r0 * (1 + t * 0.65), 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Aligns the canvas transform to Sharky's local right-facing sprite space including mirroring.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @returns {void}
   */
  applySharkyLocalTransform(ctx, char) {
    if (char.otherDirection) {
      ctx.translate(char.x + char.width, char.y);
      ctx.scale(-1, 1);
      return;
    }
    ctx.translate(char.x, char.y);
  }

  /**
   * Draws the consumed enemy sprite clipped cleanly to the right of the jaw throat hinge.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @param {{u: number, v: number, throatU: number, jawFrame: number}} anchor - Mouth geometry.
   * @param {{dxU: number, sx: number, sy: number, rot: number, alpha: number}} pose - Prey phase pose.
   * @returns {void}
   */
  drawClippedPrey(ctx, char, anchor, pose) {
    const pw = char.width * pose.sx;
    let ph = char.width * pose.sy * 0.84;
    if (this.preyKind === "jelly") { ph = char.width * pose.sy * 1.24; }
    ctx.save();
    ctx.beginPath();
    ctx.rect(anchor.throatU * char.width, char.height * 0.36, char.width * 0.65, char.height * 0.48);
    ctx.clip();
    ctx.globalAlpha = pose.alpha;
    ctx.translate((anchor.u + pose.dxU) * char.width, anchor.v * char.height);
    ctx.rotate(pose.rot);
    ctx.drawImage(this.preyImage, -pw * 0.5, -ph * 0.5, pw, ph);
    ctx.restore();
  }

  /**
   * Draws the preloaded upper-jaw and upper-teeth overlay on top of the prey during bite & crunch.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} char - Playable Sharky instance.
   * @param {number} stage - Active evolution stage (1 to 5).
   * @param {number} jawFrame - Overlay frame number (2 or 3).
   * @param {number} p - Normalized bite progress in [0, 1].
   * @returns {void}
   */
  drawUpperJawOverlay(ctx, char, stage, jawFrame, p) {
    if (p < 0.14 || p > 0.90) { return; }
    const overlay = this.jawCache["s" + stage + "f" + jawFrame];
    if (!overlay || !overlay.complete || overlay.naturalWidth <= 0) { return; }
    ctx.drawImage(overlay, 0, 0, char.width, char.height);
  }
}
