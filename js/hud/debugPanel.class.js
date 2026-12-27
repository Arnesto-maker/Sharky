/**
 * Collapsible top debug UI (F9) for live telemetry, parameter control, and hitbox inspection.
 */
class DebugPanel {
  engine = null;
  isOpen = false;
  showHitboxes = false;

  /**
   * Binds the DebugPanel to the active GameEngine instance.
   * @param {GameEngine} engine - Active GameEngine instance.
   */
  constructor(engine) {
    this.engine = engine;
  }

  /**
   * Central &&-gate verifying active engine and world before syncing or running debug tools.
   * @returns {boolean} True when DebugPanel may read telemetry or execute actions.
   */
  canOperateDebug() {
    return Boolean(this.engine && this.engine.world && this.engine.world.character);
  }

  /**
   * Expands or collapses the top debug bar and updates ARIA state and live values.
   * @returns {void}
   */
  togglePanel() {
    this.isOpen = !this.isOpen;
    setElementVisibilityDom("debug-drawer", this.isOpen);
    renderAttrById("debug-toggle-btn", "aria-expanded", String(this.isOpen));
    if (this.isOpen) { this.syncTelemetry(); }
  }

  /**
   * Updates all live instruments in the debug bar (active only when the panel is open).
   * @returns {void}
   */
  syncTelemetry() {
    if (!this.isOpen || !this.canOperateDebug()) { return; }
    const ch = this.engine.world.character;
    this.syncVitalsTelemetry(ch);
    this.syncWorldTelemetry(ch);
    this.syncToggleButtons(ch);
    if (this.engine.assetLoader) { this.engine.assetLoader.syncDebugStageUi(); } if (this.engine.plotSection) { this.engine.plotSection.syncSectionBarUi(); }
  }

  /**
   * Writes animation, position, HP, armor, stamina, level, and mode to the debug displays.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  syncVitalsTelemetry(ch) {
    renderTextById("dbg-anim", "ANIM: " + ch.getActiveAnimationState());
    renderTextById("dbg-pos", "POS: " + Math.round(ch.x) + "," + Math.round(ch.y));
    renderTextById("dbg-hp", "HP: " + Math.round(ch.health) + "/" + ch.maxHealth);
    renderTextById("dbg-armor", "ARMOR: " + Math.round(ch.bubbleArmor) + "/" + ch.maxBubbleArmor);
    renderTextById("dbg-stamina", "STAM: " + Math.round(ch.stamina) + "%");
    let form = "REEF";
    if (ch.evolution) { form = ch.evolution.getStageLabel(); }
    renderTextById("dbg-level", "LVL " + ch.level + " " + form + " | EXP " + ch.exp + " | SP " + ch.skillPoints);
    renderTextById("dbg-mode", "MODE: " + ch.activeRangeMode + " (AMMO " + ch.poisonAmmo + ")");
  }

  /**
   * Writes wallet, enemy, stun, corpse, and cooldown telemetry to the debug displays.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  syncWorldTelemetry(ch) {
    const enemies = this.engine.world.spawner.getAllEnemies();
    const stunned = this.countStunnedEnemies(enemies);
    const corpses = this.engine.combatManager.corpses.length;
    const proj = this.engine.combatManager.projectiles.length;
    renderTextById("dbg-wallet", "C:" + ch.coins + " B:" + ch.poisonBottles);
    renderTextById("dbg-entities", "EN:" + enemies.length + " STUN:" + stunned + " DEAD:" + corpses + " PRJ:" + proj);
    renderTextById("dbg-cds", "CD Q:" + ch.dashCooldownSec.toFixed(1) + " E:" + ch.rangeCooldownSec.toFixed(1) + " SPC:" + ch.finSlapCooldownSec.toFixed(1));
  }

  /**
   * Synchronizes labels and active states of the toggle buttons (God Mode & Hitboxes).
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  syncToggleButtons(ch) {
    let godTxt = "GOD: OFF";
    if (ch.godMode) { godTxt = "GOD: ON"; }
    let boxTxt = "HITBOX: OFF";
    if (this.showHitboxes) { boxTxt = "HITBOX: ON"; }
    renderTextById("dbg-btn-god", godTxt);
    renderTextById("dbg-btn-hitbox", boxTxt);
    setElementClassStateDom("dbg-btn-god", "debug-btn--active", Boolean(ch.godMode));
    setElementClassStateDom("dbg-btn-hitbox", "debug-btn--active", this.showHitboxes);
  }

  /**
   * Counts all currently stunned enemies in the game world without array helper methods.
   * @param {Array<Enemy>} enemies - Active enemy list.
   * @returns {number} Number of stunned enemies.
   */
  countStunnedEnemies(enemies) {
    let count = 0;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].isStunned()) { count += 1; }
    }
    return count;
  }

  /**
   * Executes a debug tool action and immediately synchronizes HUD and telemetry.
   * @param {string} action - Action key from the debug buttons.
   * @returns {void}
   */
  executeAction(action) {
    if (!this.engine || !this.engine.world) { return; }
    const ch = this.engine.world.character;
    if (!this.applyVitalAction(ch, action)) {
      if (!this.applyEconomyAction(ch, action)) {
        this.applyCombatAndSystemAction(ch, action);
      }
    }
    this.engine.combatManager.syncHudVitals(ch);
    this.syncHudCounters(ch);
    this.syncTelemetry();
  }

  /**
   * Handles vitals, armor, damage, and God Mode debug actions.
   * @param {Character} ch - Playable Sharky.
   * @param {string} action - Action key.
   * @returns {boolean} True if the action was handled.
   */
  applyVitalAction(ch, action) {
    if (action === "armorFull") { ch.addBubbleArmor(ch.maxBubbleArmor); return true; }
    if (action === "armorZero") { ch.bubbleArmor = 0; ch.hasBubbleArmor = false; ch.onBubbleArmorPop(); return true; }
    if (action === "hit20") { ch.hurtInvulnerableTimer = 0; ch.applyIncomingDamage(20); return true; }
    if (action === "healFull") { this.restoreSharkyVitals(ch); return true; }
    if (action === "toggleGod") { ch.godMode = !ch.godMode; return true; }
    return false;
  }

  /**
   * Fully restores Sharky's HP, stamina, death state, and animation.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  restoreSharkyVitals(ch) {
    ch.isDead = false;
    ch.health = ch.maxHealth;
    ch.stamina = ch.maxStamina;
    ch.stunTimerSec = 0;
    ch.poisonTimerSec = 0;
    ch.resetActionStates();
  }

  /**
   * Handles EXP, level, coins, bottles, ammo, and mode unlock actions.
   * @param {Character} ch - Playable Sharky.
   * @param {string} action - Action key.
   * @returns {boolean} True if the action was handled.
   */
  applyEconomyAction(ch, action) {
    if (action === "addExp") { this.grantDebugExp(ch, 100); return true; }
    if (action === "addLevel") { this.grantNextLevel(ch); return true; }
    if (action === "nextForm") { this.cycleSharkyForm(ch); return true; }
    if (action === "addCoins") { ch.coins += 10; return true; }
    if (action === "addBottles") { ch.poisonBottles += 5; return true; }
    if (action === "addAmmo") { ch.poisonAmmo += 3; return true; }
    if (action === "unlockModes") { this.unlockAllModes(ch); return true; }
    return false;
  }

  /**
   * Grants debug EXP and triggers the level-up shockwave when leveling up.
   * @param {Character} ch - Playable Sharky.
   * @param {number} amount - EXP amount.
   * @returns {void}
   */
  grantDebugExp(ch, amount) {
    const gained = ch.gainExp(amount);
    if (gained > 0) {
      this.engine.combatManager.corpseSystem.triggerLevelUpWave(ch, this.engine.simTimeMs);
    }
  }

  /**
   * Advances Sharky directly to the next level (up to level 10) including shockwave.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  grantNextLevel(ch) {
    if (ch.level >= CombatConfig.MAX_LEVEL) { return; }
    const need = Math.max(1, CombatConfig.EXP_THRESHOLDS[ch.level] - ch.exp);
    this.grantDebugExp(ch, need);
  }

  /**
   * Advances Sharky directly to the next evolution form (Reef -> Mako -> Otodus -> Angustidens -> Megalodon).
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  cycleSharkyForm(ch) {
    if (!ch.evolution) { return; }
    ch.evolution.cycleToNextForm();
    if (this.engine.creatureStatus) { this.engine.creatureStatus.checkEvolutionMorphVfx(ch); }
  }

  /**
   * Raises Sharky to at least level 9 and grants poison ammo to test all 3 range modes.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  unlockAllModes(ch) {
    if (ch.level < 9) {
      const need = Math.max(0, CombatConfig.EXP_THRESHOLDS[8] - ch.exp);
      this.grantDebugExp(ch, need);
    }
    ch.poisonAmmo = Math.max(ch.poisonAmmo, 6);
  }

  /**
   * Handles combat chain testers (Stun Near, Spawn Corpse, Reset CD), hitboxes, and position reset.
   * @param {Character} ch - Playable Sharky.
   * @param {string} action - Action key.
   * @returns {void}
   */
  applyCombatAndSystemAction(ch, action) {
    if (this.engine.plotSection && this.engine.plotSection.runDebugAction(action)) { return; }
    if (this.engine.bossHud && this.engine.bossHud.runDebugAction(action)) { return; }
    if (this.engine.assetLoader && this.engine.assetLoader.runDebugAction(action)) { return; }
    if (action === "stunNear") { this.stunNearestEnemy(ch); return; }
    if (action === "spawnCorpse") { this.defeatNearestEnemy(ch); return; }
    if (action === "resetCd") { ch.dashCooldownSec = 0; ch.rangeCooldownSec = 0; ch.finSlapCooldownSec = 0; return; }
    if (action === "toggleHitbox") { this.showHitboxes = !this.showHitboxes; return; }
    if (action === "resetPos") { this.resetSharkyPosition(ch); }
  }

  /**
   * Finds the nearest active enemy to Sharky for targeted combat chain tests.
   * @param {Character} ch - Playable Sharky.
   * @returns {Enemy|null} Nearest enemy or null.
   */
  findNearestEnemy(ch) {
    const enemies = this.engine.world.spawner.getAllEnemies();
    const sc = ch.getCollisionCenter();
    let best = null;
    let bestD2 = Infinity;
    for (let i = 0; i < enemies.length; i++) {
      const ec = enemies[i].getCollisionCenter();
      const d2 = (ec.cx - sc.cx) * (ec.cx - sc.cx) + (ec.cy - sc.cy) * (ec.cy - sc.cy);
      if (d2 < bestD2) { bestD2 = d2; best = enemies[i]; }
    }
    return best;
  }

  /**
   * Stuns the nearest enemy with a bubble stun for 4 seconds to test Fin Slap directly.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  stunNearestEnemy(ch) {
    const target = this.findNearestEnemy(ch);
    if (target) { target.applyCombatStun(4.0, "BUBBLE"); }
  }

  /**
   * Immediately defeats the nearest enemy with Fin Slap knockback to test enemy death and eating.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  defeatNearestEnemy(ch) {
    const target = this.findNearestEnemy(ch);
    if (target) {
      const dirX = ch.getMouthPosition().dirX;
      this.engine.combatManager.spawnFinSlapVfx(target, dirX);
      this.engine.combatManager.defeatEnemy(target, dirX);
    }
  }

  /**
   * Safely resets Sharky along with full health back to the starting position.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  resetSharkyPosition(ch) {
    ch.x = 240;
    ch.y = 430;
    ch.vx = 0;
    ch.vy = 0;
    this.restoreSharkyVitals(ch);
  }

  /**
   * Synchronizes coin, poison, and buy-hint indicators in the top HUD after debug changes.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  syncHudCounters(ch) {
    if (!this.engine.hud) { return; }
    this.engine.hud.setCoins(ch.coins);
    this.engine.hud.setPoison(ch.poisonBottles);
    this.engine.hud.setBuyHintState(ch.coins >= 2, ch.coins >= 2);
  }

  /**
   * Draws optional live hitboxes for Sharky, the Fin Slap zone, eat radius, enemies, and corpses.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context in foreground world coordinates.
   * @returns {void}
   */
  drawHitboxOverlay(ctx) {
    if (!this.showHitboxes || !this.engine || !this.engine.world) { return; }
    const ch = this.engine.world.character;
    ctx.save();
    this.drawSharkyDebugBoxes(ctx, ch);
    this.drawEnemyDebugBoxes(ctx);
    this.drawCorpseDebugBoxes(ctx);
    ctx.restore();
  }

  /**
   * Draws Sharky's body hitbox, Fin Slap box, eat radius, and active bubble armor shell.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {Character} ch - Playable Sharky.
   * @returns {void}
   */
  drawSharkyDebugBoxes(ctx, ch) {
    const c = ch.getCollisionCenter();
    const mouth = ch.getMouthPosition();
    this.strokeRectBox(ctx, ch.getHitboxBounds(), "#62B8E8");
    this.strokeRectBox(ctx, this.engine.combatManager.computeFinSlapBox(ch), "#FFE36E");
    this.strokeCircle(ctx, mouth.x, mouth.y, CombatConfig.EAT_RADIUS_PX, "#38C96B");
    if (ch.hasBubbleArmor && ch.bubbleArmor > 0) {
      this.strokeCircle(ctx, c.cx, c.cy, ch.getActiveCollisionRadius(), "#7DF9FF");
    }
  }

  /**
   * Draws a single colored debug circle on the canvas.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {number} cx - Center X coordinate.
   * @param {number} cy - Center Y coordinate.
   * @param {number} r - Radius in design pixels.
   * @param {string} color - Hex stroke color.
   * @returns {void}
   */
  strokeCircle(ctx, cx, cy, r, color) {
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }

  /**
   * Draws hitboxes for all enemies (red when active, gold when stunned).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawEnemyDebugBoxes(ctx) {
    const enemies = this.engine.world.spawner.getAllEnemies();
    for (let i = 0; i < enemies.length; i++) {
      let color = "#FF5A6E";
      if (enemies[i].isStunned()) { color = "#FFE36E"; }
      this.strokeRectBox(ctx, enemies[i].getCollisionBox(), color);
    }
  }

  /**
   * Draws status circles for all dead enemy corpses (orange = cooldown lock, green = passively edible).
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @returns {void}
   */
  drawCorpseDebugBoxes(ctx) {
    const corpses = this.engine.combatManager.corpses;
    for (let i = 0; i < corpses.length; i++) {
      const c = corpses[i].getCenter();
      let color = "#FFA94D";
      if (corpses[i].isEdibleReady()) { color = "#38C96B"; }
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.cx, c.cy, 44, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /**
   * Draws a single colored rectangular AABB on the canvas.
   * @param {CanvasRenderingContext2D} ctx - Canvas 2D context.
   * @param {{left: number, right: number, top: number, bottom: number}} box - AABB bounds.
   * @param {string} color - Hex stroke color.
   * @returns {void}
   */
  strokeRectBox(ctx, box, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(box.left, box.top, box.right - box.left, box.bottom - box.top);
  }
}
