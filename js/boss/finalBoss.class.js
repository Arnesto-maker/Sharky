/**
 * Generic Final Boss extending Enemy with BubbleArmorEffect shield, active skin adapter, progressive barrier smashing, and stealth awareness.
 */
class FinalBoss extends Enemy {
  active = false; armor = 500; maxArmor = 500;
  animMode = "floating"; frameIdx = 0; animTimerSec = 0;
  pitchAngleDeg = 0; patrolDirX = -1;
  bubbleVisible = false; bubbleScale = 1; bubblePulseSec = 0; bubbleDrawW = 997.5; bubbleDrawH = 997.5;
  hurtTimerSec = 0; eatAnimSec = 0;
  bubbleEffect = null; predatorCombat = null; woundOverlay = null; attackPhases = null;
  IMAGES_SWIM = []; FRAMES_INTRO = []; FRAMES_FLOAT = [];
  FRAMES_ATTACK = []; FRAMES_HURT = []; FRAMES_DEAD = [];
  /**
   * Initializes the Final Boss dimensions, combat stats, hitbox offsets, and sprite catalogs.
   * @param {HTMLCanvasElement|Object} canvas - Design dimension object.
   * @param {Object} [config={}] - Optional world and spawn configuration.
   */
  constructor(canvas, config = {}) {
    super(canvas, config);
    this.isBoss = true; this.affinityType = "NORMAL";
    this.mass = 5.5; this.restitution = 0.82;
    this.width = 602; this.height = 700; this.collisionRadius = 217;
    this.applyCombatProfile("orca_boss", 1000, 35, 100, 350, 1.15);
    this.eatStamina = 100; this.configureBossOffsetsAndSprites();
    this.contractReady = Boolean(canvas && this.predatorCombat && this.attackPhases);
  }
  /**
   * Configures calibrated Final Boss hitbox offsets, BubbleArmorEffect shield, default sprites, and active skin overlay.
   * @returns {void}
   */
  configureBossOffsetsAndSprites() {
    this.offset.top = 231; this.offset.bottom = 77; this.offset.left = 59; this.offset.right = 59;
    this.setCascadedSpeed(0.58);
    this.bubbleEffect = new BubbleArmorEffect({ width: 998, height: 998 }); this.predatorCombat = new BossPredatorCombat();
    this.FRAMES_INTRO = this.loadSpriteRange("assets/enemies/final-boss/introduce/", 1, 10);
    this.FRAMES_FLOAT = this.loadSpriteRange("assets/enemies/final-boss/floating/", 1, 13);
    this.FRAMES_ATTACK = this.loadSpriteRange("assets/enemies/final-boss/attack/", 1, 6);
    this.FRAMES_HURT = this.loadSpriteRange("assets/enemies/final-boss/hurt/", 1, 4);
    this.FRAMES_DEAD = this.loadSpriteRange("assets/enemies/final-boss/dead/", 1, 6);
    this.IMAGES_SWIM = this.FRAMES_FLOAT; this.preloadBossCache(); this.woundOverlay = new BossWoundOverlay(this); this.attackPhases = new BossAttackPhases();
  }
  /**
   * Returns the six Final Boss death sprites (resolved via active skin/overlay) for the EdibleCorpse phase.
   * @returns {Array<string>} Ordered list of Boss death sprite paths.
   */
  getDeathSpritePaths() {
    if (this.woundOverlay) { return this.woundOverlay.getCorpseDeathFrames(this.FRAMES_DEAD); }
    return this.FRAMES_DEAD;
  }
  /**
   * Preloads all default Final Boss animation frames into the inherited imageCache.
   * @returns {void}
   */
  preloadBossCache() {
    const lists = [this.FRAMES_INTRO, this.FRAMES_FLOAT, this.FRAMES_ATTACK, this.FRAMES_HURT, this.FRAMES_DEAD];
    for (let i = 0; i < lists.length; i++) { this.loadImages(lists[i], 2); }
    this.img = this.imageCache[this.FRAMES_FLOAT[0]];
  }
  /**
   * Returns the ordered frame list corresponding to an animation mode key.
   * @param {string} mode - Animation mode ("introduce", "floating", "attack", "hurt", or "dead").
   * @returns {Array<string>} Sprite path array.
   */
  getFramesForMode(mode) {
    if (this.woundOverlay) {
      const wounded = this.woundOverlay.resolveWoundedFrames(this, mode);
      if (wounded) { return wounded; }
    }
    if (mode === "introduce") { return this.FRAMES_INTRO; }
    if (mode === "attack") { return this.FRAMES_ATTACK; }
    if (mode === "hurt") { return this.FRAMES_HURT; }
    if (mode === "dead") { return this.FRAMES_DEAD; } return this.FRAMES_FLOAT;
  }
  /**
   * Positions and poses the Final Boss deterministically during a cutscene keyframe.
   * @param {number} x - World X coordinate.
   * @param {number} y - World Y coordinate.
   * @param {string} mode - Active animation mode key.
   * @param {number} frameIdx - Zero-based frame index within mode.
   * @param {number} [pitchAngleDeg=0] - Steady body pitch angle in degrees for upward jump alignment.
   * @param {boolean} [otherDir=false] - True when facing right instead of native left.
   * @returns {void}
   */
  setCutscenePose(x, y, mode, frameIdx, pitchAngleDeg = 0, otherDir = false) {
    const snap = Math.hypot(x - this.x, y - this.y) > 180;
    this.x = x; this.y = y;
    if (snap) { this.prevX = x; this.prevY = y; }
    this.animMode = mode; this.pitchAngleDeg = pitchAngleDeg;
    this.otherDirection = Boolean(otherDir);
    const list = this.getFramesForMode(mode);
    const clamped = Math.max(0, Math.min(list.length - 1, Math.floor(frameIdx)));
    this.frameIdx = clamped;
    if (this.imageCache[list[clamped]]) { this.img = this.imageCache[list[clamped]]; }
  }
  /**
   * Activates live gameplay patrol after the introduction cutscene finishes or is skipped.
   * @param {number} spawnX - Initial patrol world X coordinate (e.g. Frame 3 entry).
   * @param {number} spawnY - Initial patrol world Y coordinate.
   * @returns {void}
   */
  activateGameplayBoss(spawnX, spawnY) {
    this.active = true; this.hp = this.maxHp; this.armor = this.maxArmor; this.woundDotSec = 0;
    this.bubbleVisible = true; this.bubbleScale = 1; this.vx = 0; this.vy = 0;
    this.pitchAngleDeg = 0; this.hurtTimerSec = 0; this.eatAnimSec = 0;
    this.clearPoisonStatus(); this.stunTimerSec = 0; this.stunSource = "NONE";
    this.patrolDirX = -1; this.otherDirection = false;
    if (this.bubbleEffect) { this.bubbleEffect.state = "idle"; this.bubbleEffect.hitTimerSec = 0; this.bubbleEffect.popTimerSec = 0; }
    if (this.attackPhases) { this.attackPhases.reset(); }
    this.setCutscenePose(spawnX, spawnY, "floating", 0, 0, false);
  }
  /**
   * Returns the active collision radius: 1.5x Boss Bubble while armored or normal body radius when unarmored.
   * @returns {number} Active collision radius in design pixels.
   */
  getActiveCollisionRadius() {
    if (this.bubbleVisible && this.armor > 0) { return Math.round(this.bubbleDrawW * this.bubbleScale * 0.42); }
    return this.collisionRadius;
  }
  /**
   * Returns the Final Boss mouth anchor and horizontal facing sign for eating and blood VFX.
   * @returns {{x: number, y: number, dirX: number}} Mouth world position and facing direction.
   */
  getMouthPosition() {
    let fx = 0.16; let fy = 0.72; let dirX = -1;
    if (this.width >= 760) { fx = 0.135; fy = 0.625; }
    if (this.otherDirection) { dirX = 1; fx = 1 - fx; }
    return { x: this.x + this.width * fx, y: this.y + this.height * fy, dirX: dirX };
  }
  /**
   * Triggers the brief attack-jaw chomp animation when the Boss devours a colliding creature.
   * @returns {void}
   */
  onPreyDevoured() {
    this.eatAnimSec = BossDevourMotion.OPEN_JAW_SEC; this.animTimerSec = 0;
  }
  /**
   * Returns the world-space center and collision radius matching the 1.5x Boss Bubble Armor sphere.
   * @returns {{cx: number, cy: number, radius: number}} Bubble Armor collision circle.
   */
  getBubbleArmorBounds() {
    return { cx: this.x + this.width * 0.486, cy: this.y + this.height * 0.58, radius: this.bubbleDrawW * this.bubbleScale * 0.42 };
  }
  /**
   * Triggers a cyan-white collision shock pulse and BubbleArmorEffect hit jitter.
   * @returns {void}
   */
  triggerBubbleImpactPulse() {
    this.bubblePulseSec = 0.26;
    if (this.bubbleEffect && this.armor > 0) { this.bubbleEffect.triggerHit(); }
  }
  /**
   * Decays Boss Bubble impact pulse, hurt timer, and BubbleArmorEffect animation state.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  stepBubblePulse(dtSec) {
    this.bubblePulseSec = Math.max(0, this.bubblePulseSec - dtSec); this.hurtTimerSec = Math.max(0, this.hurtTimerSec - dtSec);
    if (this.bubbleEffect) { this.bubbleEffect.update(dtSec, this.bubbleVisible && this.armor > 0); }
  }
  /**
   * Applies damage strictly to Boss Bubble Armor first (100% absorption), then red HP when unarmored.
   * @param {number} amount - Incoming damage amount.
   * @param {GameEngine|null} engine - Active GameEngine for audio and BossHud sync.
   * @returns {void}
   */
  applyBossDamage(amount, engine) {
    if (!this.active || amount <= 0 || this.hp <= 0) { return; }
    const armorHit = this.absorbBossArmorOrHp(amount, engine);
    if (!armorHit) {
      this.hp = Math.max(0, this.hp - amount); this.hurtTimerSec = 0.48;
      if (this.predatorCombat) { this.predatorCombat.emitBossWoundBlood(this, engine, 10, 1.2); }
      if (this.hp <= 0 && this.predatorCombat) {
        this.predatorCombat.spawnBossCorpseOnDeath(this, engine && engine.world && engine.world.character, engine); return;
      }
      BossMosasaurusStages.playBossSfx(this, engine, "mosaHurt", "armorHit");
    }
    this.syncBossHudVitals(engine, armorHit);
  }
  /**
   * Absorbs damage in active Boss Bubble Armor with hit jitter or pop shatter at 0.
   * @param {number} amount - Positive incoming damage amount.
   * @param {GameEngine|null} engine - Active GameEngine for shield audio feedback.
   * @returns {boolean} True if Boss Bubble Armor absorbed the strike.
   */
  absorbBossArmorOrHp(amount, engine) {
    if (this.armor > amount) {
      this.armor -= amount; this.triggerBubbleImpactPulse();
      if (engine && engine.audioManager) { engine.audioManager.playSynthTone("armorHit"); } return true;
    }
    if (this.armor > 0) {
      this.armor = 0; this.bubblePulseSec = 0.3; if (this.bubbleEffect) { this.bubbleEffect.triggerPop(); }
      if (engine && engine.audioManager) { engine.audioManager.playSynthTone("bubblePop"); } return true;
    }
    return false;
  }
  /**
   * Mirrors Boss armor and HP totals directly into BossHud when active.
   * @param {GameEngine|null} engine - Active GameEngine reference.
   * @param {boolean} armorHit - True when the hit struck active Boss Bubble Armor.
   * @returns {void}
   */
  syncBossHudVitals(engine, armorHit) {
    const hud = engine && engine.bossHud; if (!hud || !hud.active) { return; }
    hud.armor = this.armor; hud.hp = this.hp;
    if (armorHit) { hud.onBossArmorDamaged(); } hud.syncDom();
  }
  /**
   * Returns true when a player projectile overlaps the Boss Bubble circle or body AABB.
   * @param {Projectile} p - Active player projectile.
   * @returns {boolean} True on collision.
   */
  hitsBossProjectile(p) {
    const pb = p.getProjectileHitbox();
    if (this.armor > 0 && this.bubbleVisible) {
      const bc = this.getBubbleArmorBounds();
      return Math.hypot((pb.left + pb.right) * 0.5 - bc.cx, (pb.top + pb.bottom) * 0.5 - bc.cy) <= bc.radius + 18;
    }
    return BossCriticalZones.overlapsBossBody(this, pb);
  }
  /**
   * Advances post-cutscene Boss AI, normal status timers, prey eating, player attacks, and barrier smashing.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {Character} sharky - Playable Sharky instance.
   * @param {Array<Barrier>} barriers - Active world barriers.
   * @param {BossBarrierDestruction} destruction - Barrier destruction controller.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  stepGameplay(dtSec, sharky, barriers, destruction, engine) {
    if (!this.active) { return; }
    this.saveRenderSnapshot(); this.stepBubblePulse(dtSec);
    this.eatAnimSec = Math.max(0, this.eatAnimSec - dtSec);
    if (this.predatorCombat) { this.predatorCombat.updateMeal(dtSec, this, engine); }
    if (this.hp <= 0) { if (this.predatorCombat) { this.predatorCombat.spawnBossCorpseOnDeath(this, sharky, engine); } return; }
    this.stepActiveBossTick(dtSec, sharky, barriers, destruction, engine);
  }
  /**
   * Integrates damped collision recoil velocity so CreatureCollisionMatrix impulses push the Boss.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  integrateRecoilVelocity(dtSec) {
    if (Math.abs(this.vx) < 0.5 && Math.abs(this.vy) < 0.5) { return; }
    this.x += this.vx * dtSec; this.y += this.vy * dtSec;
    const damp = Math.pow(0.08, dtSec);
    this.vx *= damp; this.vy *= damp;
  }
  /**
   * Executes active Boss status timers, movement (unless stunned), attacks, and barrier smashing.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {Character} sharky - Playable Sharky instance.
   * @param {Array<Barrier>} barriers - Active world barriers.
   * @param {BossBarrierDestruction} destruction - Barrier destruction controller.
   * @param {GameEngine} engine - Active GameEngine instance.
   * @returns {void}
   */
  stepActiveBossTick(dtSec, sharky, barriers, destruction, engine) {
    const wasPoisoned = this.isPoisoned();
    this.cycleTime += dtSec; this.stepStatusTimers(dtSec, 0);
    BossCriticalZones.stepWoundDot(this, dtSec, engine);
    if (wasPoisoned) { this.syncBossHudVitals(engine, false); }
    if (this.hp <= 0) { if (this.predatorCombat) { this.predatorCombat.spawnBossCorpseOnDeath(this, sharky, engine); } return; }
    const gone = Boolean(sharky && sharky.stealth && sharky.stealth.isTargetGone());
    if (this.attackPhases) { this.attackPhases.onBossStunnedOrInactive(this); }
    if (!this.isStunned()) { this.steerBossMovement(dtSec, sharky, gone, engine); }
    this.integrateRecoilVelocity(dtSec); this.clampToWaterBounds(); this.advanceLoopSprite(dtSec);
    if (this.woundOverlay) { this.woundOverlay.stepCriticalTrail(this, dtSec, engine); }
    if (this.predatorCombat) { this.predatorCombat.stepPlayerAttacksOnBoss(sharky, this, engine); }
    if (destruction) { destruction.checkArmoredBossVsBarriers(this, barriers, engine); }
  }
  /**
   * Steers active Boss attack phases, calm patrol when hidden, or pursuit when Sharky is visible nearby.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {Character} sharky - Playable Sharky instance.
   * @param {boolean} sharkyGone - True while Sharky is hidden in Flora #1-#9.
   * @param {GameEngine|null} [engine=null] - Active GameEngine instance.
   * @returns {void}
   */
  steerBossMovement(dtSec, sharky, sharkyGone, engine = null) {
    if (this.attackPhases && this.attackPhases.stepPhases(this, sharky, sharkyGone, dtSec, engine)) { return; }
    const bc = this.getCollisionCenter(); const sc = sharky.getCollisionCenter();
    const dx = sc.cx - bc.cx; const dy = sc.cy - bc.cy;
    const canSee = !sharkyGone && !sharky.isDead && Math.hypot(dx, dy) <= 960;
    if (canSee) { this.pursueVisibleSharky(dtSec, dx, dy); return; }
    this.patrolAcrossFrames(dtSec);
  }
  /**
   * Charges toward a visible Sharky in attack animation mode.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @param {number} dx - Horizontal vector to Sharky.
   * @param {number} dy - Vertical vector to Sharky.
   * @returns {void}
   */
  pursueVisibleSharky(dtSec, dx, dy) {
    const dist = Math.max(1, Math.hypot(dx, dy)); this.animMode = "attack"; this.otherDirection = dx > 12;
    this.x += (dx / dist) * 330 * dtSec; this.y += (dy / dist) * 235 * dtSec;
  }
  /**
   * Patrols smoothly across Frames 1 through 4 when Sharky is hidden ("gone") or out of sight.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  patrolAcrossFrames(dtSec) {
    this.animMode = "floating";
    if (this.x <= 420) { this.patrolDirX = 1; } if (this.x >= this.worldWidth - this.width - 420) { this.patrolDirX = -1; }
    this.otherDirection = this.patrolDirX > 0;
    this.x += this.patrolDirX * 245 * dtSec; this.y += Math.sin(this.cycleTime * 1.9) * 65 * dtSec;
  }
  /**
   * Cycles the active Final Boss sprite loop (or hurt/dead overrides) at deterministic FPS.
   * @param {number} dtSec - Fixed simulation step in seconds.
   * @returns {void}
   */
  advanceLoopSprite(dtSec) {
    if (!this.isStunned() || this.hp <= 0) { this.animTimerSec += dtSec; }
    if (this.hp <= 0) {
      const deadList = this.getFramesForMode("dead");
      this.frameIdx = Math.min(deadList.length - 1, Math.floor(this.animTimerSec * 8));
      this.img = this.imageCache[deadList[this.frameIdx]]; return;
    }
    let list = this.getFramesForMode(this.animMode);
    if (this.hurtTimerSec > 0) { list = this.getFramesForMode("hurt"); }
    else if (this.eatAnimSec > 0 || (this.predatorCombat && this.predatorCombat.eatTimerSec > 0)) { list = this.getFramesForMode(BossDevourMotion.resolveJawMode(this)); }
    if (list.length === 0) { return; }
    this.frameIdx = Math.floor(this.animTimerSec * 12) % list.length;
    this.img = this.imageCache[list[this.frameIdx]];
  }
  /**
   * Renders the Final Boss (with optional upward pitch tilt) and its animated BubbleArmorEffect sphere.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  draw(ctx) {
    if (!this.active || !this.isImageLoaded()) { return; }
    if (Math.abs(this.pitchAngleDeg) > 0.2) { this.drawRotatedBoss(ctx); } else { super.draw(ctx); }
    this.drawBossOverlays(ctx);
  }
  /**
   * Renders full-body poison or electro silhouette while preserving Boss prey and bubble overlays.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} alpha - Sub-frame interpolation factor in [0, 1].
   * @returns {void}
   */
  drawAfflictedSprite(ctx, alpha) {
    super.drawAfflictedSprite(ctx, alpha);
    this.drawBossOverlays(ctx);
  }
  /**
   * Draws active mouth-prey and 1.5x animated BubbleArmorEffect overlays on top of the Boss sprite.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawBossOverlays(ctx) {
    if (this.predatorCombat) { this.predatorCombat.drawMouthPrey(ctx, this); }
    BossCriticalZones.drawHitFeedback(ctx, this);
    if (this.attackPhases) { this.attackPhases.drawTelegraph(ctx, this); }
    if (this.bubbleVisible && (this.armor > 0 || (this.bubbleEffect && this.bubbleEffect.state === "pop"))) { this.drawBossBubbleSphere(ctx); }
  }
  /**
   * Draws the Final Boss sprite tilted cleanly nose-up around its body center during the Frame 5 jump.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawRotatedBoss(ctx) {
    ctx.save(); ctx.translate(this.x + this.width * 0.5, this.y + this.height * 0.58);
    ctx.rotate((this.pitchAngleDeg * Math.PI) / 180); if (this.otherDirection) { ctx.scale(-1, 1); }
    ctx.drawImage(this.img, -this.width * 0.5, -this.height * 0.58, this.width, this.height); ctx.restore();
  }
  /**
   * Draws the animated Boss BubbleArmorEffect shield (elliptical or spherical) and impact shock ring.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawBossBubbleSphere(ctx) {
    if (!this.bubbleEffect) { return; }
    const pulse = this.bubblePulseSec / 0.26; const scale = this.bubbleScale * (1 + 0.08 * Math.sin(pulse * Math.PI));
    const midX = this.x + this.width * 0.486; const midY = this.y + this.height * 0.58;
    ctx.save(); ctx.globalAlpha = 0.86; ctx.translate(midX, midY); ctx.scale(scale, scale);
    this.bubbleEffect.drawAt(ctx, -this.bubbleDrawW * 0.5, -this.bubbleDrawH * 0.5, this.bubbleDrawW, this.bubbleDrawH); ctx.restore();
    if (pulse > 0) { this.drawBubbleImpactRing(ctx, midX, midY, this.bubbleDrawW * scale * 0.45, this.bubbleDrawH * scale * 0.43, pulse); }
  }
  /**
   * Draws an expanding electric-cyan destruction shock ellipse around the Boss Bubble Armor.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cx - Center world X coordinate.
   * @param {number} cy - Center world Y coordinate.
   * @param {number} rx - Horizontal ring radius in pixels.
   * @param {number} ry - Vertical ring radius in pixels.
   * @param {number} pulse - Normalized remaining pulse intensity in (0, 1].
   * @returns {void}
   */
  drawBubbleImpactRing(ctx, cx, cy, rx, ry, pulse) {
    const k = 0.92 + 0.24 * (1 - pulse); ctx.save(); ctx.strokeStyle = "#bdf9ff"; ctx.globalAlpha = 0.85 * pulse; ctx.lineWidth = 6 * pulse;
    ctx.beginPath(); if (ctx.ellipse) { ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2); } else { ctx.arc(cx, cy, rx * k, 0, Math.PI * 2); }
    ctx.stroke(); ctx.restore();
  }
}
