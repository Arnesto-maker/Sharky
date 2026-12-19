/**
 * Manages Sharkie sprite state catalogs, idle-sleep timer, one-shot playback, and priorities.
 */
class CharacterAnimations {
  owner = null;
  states = {};
  activeState = "idle";
  attackState = null;
  hurtState = null;
  deadState = null;
  restartPending = false;
  idleElapsedSec = 0;
  longIdleDelaySec = 4.5;

  /**
   * Initializes all 14 Sharkie animation state catalogs bound to the owning Character.
   * @param {DrawableObject} owner - Owning Character instance providing sprite helpers.
   */
  constructor(owner) {
    this.owner = owner;
    this.registerBaseStates();
    this.registerAttackStates();
    this.registerEatState();
    this.registerHurtStates();
    this.registerDeadStates();
  }

  /**
   * Registers a single named sprite state specification.
   * @param {string} key - State identifier key.
   * @param {Array<string>} frames - Ordered PNG sprite paths.
   * @param {string} mode - Playback mode ("loop", "oneShot", or "terminal").
   * @param {number} delay - Default 60-FPS tick delay per frame.
   * @param {number} [loopStart=0] - Frame index where looping sequences wrap.
   * @returns {void}
   */
  registerState(key, frames, mode, delay, loopStart = 0) {
    this.states[key] = {
      key: key,
      frames: frames,
      mode: mode,
      delay: delay,
      loopStart: loopStart,
    };
  }

  /**
   * Registriert Idle, Schlaf-Long-Idle sowie rückschwung-symmetrische 8-Frame-Swim-Sequenz.
   * @returns {void}
   */
  registerBaseStates() {
    const idle = this.owner.loadSpriteRange("assets/sharkie/idle/", 1, 18);
    const longIdle = this.owner.loadSpriteRange("assets/sharkie/long-idle/", 1, 14);
    const s = this.owner.loadSpriteRange("assets/sharkie/swim/", 1, 6);
    const swim = [s[0], s[1], s[2], s[1], s[3], s[4], s[5], s[4]];
    this.registerState("idle", idle, "loop", 6, 0);
    this.registerState("longIdle", longIdle, "loop", 8, 10);
    this.registerState("swim", swim, "loop", 4.65, 0);
  }

  /**
   * Registriert Fin-Slap (mit Rückdreh-Frames gegen 180-Grad-Sprung) und alle Bubble-Trap-Angriffe.
   * @returns {void}
   */
  registerAttackStates() {
    const trap = "assets/sharkie/attack/bubble-trap/";
    const sf = this.owner.loadSpriteRange("assets/sharkie/attack/fin-slap/", 1, 8);
    const slap = [sf[0], sf[1], sf[2], sf[3], sf[4], sf[5], sf[6], sf[7], sf[3], sf[1]];
    this.registerState("finSlap", slap, "oneShot", 3.5, 0);
    this.registerState("bubbleNormalWith", this.owner.loadSpriteRange(trap + "normal-with-bubble/", 1, 8), "oneShot", 4.5, 0);
    this.registerState("bubbleNormalWithout", this.owner.loadSpriteRange(trap + "normal-without-bubble/", 1, 7), "oneShot", 4.5, 0);
    this.registerState("bubblePoisonedWith", this.owner.loadSpriteRange(trap + "poisoned-with-bubble/", 1, 8), "oneShot", 4.5, 0);
    this.registerState("bubblePoisonedWithout", this.owner.loadSpriteRange(trap + "poisoned-without-bubble/", 1, 8), "oneShot", 4.5, 0);
  }

  /**
   * Registriert die 4-Frame-Fressanimation für eingesammelte Kadaver.
   * @returns {void}
   */
  registerEatState() {
    const base = "assets/sharkie/sharky_eat_frames/sharky_eat_0";
    const eat = [base + "1.png", base + "2.png", base + "3.png", base + "4.png"];
    this.registerState("eat", eat, "oneShot", 4.5, 0);
  }

  /**
   * Registers normal-bump, poisoned, and electric-shock one-shot hurt states.
   * @returns {void}
   */
  registerHurtStates() {
    const elec = "assets/sharkie/hurt/electric-shock/";
    const normal = this.owner.loadSpriteRange("assets/sharkie/hurt/normal/", 1, 4);
    const poisoned = this.owner.loadSpriteRange("assets/sharkie/hurt/poisoned/", 1, 5);
    const shock = this.owner.loadSpriteRange(elec, 1, 3);
    const shockAlt = [elec + "alt-1.png", elec + "alt-2.png"];
    this.registerState("hurtNormal", normal, "oneShot", 4.5, 0);
    this.registerState("hurtPoisoned", poisoned, "oneShot", 5, 0);
    this.registerState("hurtElectricShock", shock, "oneShot", 4.5, 0);
    this.registerState("hurtElectricShockAlt", shockAlt, "oneShot", 5, 0);
  }

  /**
   * Registers terminal poisoned and electric-shock death states.
   * @returns {void}
   */
  registerDeadStates() {
    const p = this.owner.loadSpriteRange("assets/sharkie/dead/poisoned/", 1, 12);
    const ps = this.owner.loadSpriteRange("assets/sharkie/dead/poisoned-static/", 1, 12);
    const es = this.owner.loadSpriteRange("assets/sharkie/dead/electric-shock/", 1, 10);
    this.registerState("deadPoisoned", p, "terminal", 5.5, 0);
    this.registerState("deadPoisonedStatic", ps, "terminal", 5.5, 0);
    this.registerState("deadElectricShock", es, "terminal", 5.5, 0);
  }

  /**
   * Returns ordered sprite paths for a registered animation state key.
   * @param {string} key - State identifier key.
   * @returns {Array<string>} Sprite asset paths or empty array.
   */
  getStateFrames(key) {
    const spec = this.states[key];
    if (spec) {
      return spec.frames;
    }
    return [];
  }

  /**
   * Returns all registered animation state keys.
   * @returns {Array<string>} List of state keys.
   */
  getStateKeys() {
    return Object.keys(this.states);
  }

  /**
   * Sammelt alle eindeutigen Sprite-Pfade über sämtliche Sharkie-Zustände zum Vorladen.
   * @returns {Array<string>} Kombinierte Liste aller 129 eindeutigen Sharkie-PNG-Pfade.
   */
  getAllSpritePaths() {
    const keys = this.getStateKeys();
    const paths = [];
    for (let i = 0; i < keys.length; i++) {
      const frames = this.states[keys[i]].frames;
      for (let j = 0; j < frames.length; j++) {
        if (paths.indexOf(frames[j]) === -1) {
          paths.push(frames[j]);
        }
      }
    }
    return paths;
  }

  /**
   * Triggers a one-shot attack animation unless blocked by death or invalid key.
   * @param {string} key - Attack state key.
   * @returns {boolean} True if attack animation was activated.
   */
  triggerAttack(key) {
    const spec = this.states[key];
    if (this.deadState || !spec || spec.mode !== "oneShot") {
      return false;
    }
    if (key.indexOf("hurt") === 0) {
      return false;
    }
    this.attackState = key;
    this.idleElapsedSec = 0;
    this.restartPending = true;
    return true;
  }

  /**
   * Triggers a one-shot hurt animation, preempting any active attack state.
   * @param {string} key - Hurt state key.
   * @returns {boolean} True if hurt animation was activated.
   */
  triggerHurt(key) {
    const spec = this.states[key];
    if (this.deadState || !spec || key.indexOf("hurt") !== 0) {
      return false;
    }
    this.hurtState = key;
    this.attackState = null;
    this.idleElapsedSec = 0;
    this.restartPending = true;
    return true;
  }

  /**
   * Triggers a terminal death animation, overriding active hurt and attack states.
   * @param {string} key - Death state key.
   * @returns {boolean} True if terminal death animation was activated.
   */
  triggerDead(key) {
    const spec = this.states[key];
    if (!spec || spec.mode !== "terminal") {
      return false;
    }
    this.deadState = key;
    this.hurtState = null;
    this.attackState = null;
    this.idleElapsedSec = 0;
    this.restartPending = true;
    return true;
  }

  /**
   * Clears transient attack, hurt, and death states back to baseline idle.
   * @returns {void}
   */
  resetStates() {
    this.attackState = null;
    this.hurtState = null;
    this.deadState = null;
    this.idleElapsedSec = 0;
    this.activeState = "idle";
    this.restartPending = true;
  }

  /**
   * Advances or resets the inactivity timer governing automatic long-idle transition.
   * @param {boolean} isActiveInput - True when player steering input is active.
   * @param {boolean} isSwimming - True when swim hysteresis is active.
   * @param {number} dtSec - Step duration in seconds.
   * @returns {void}
   */
  updateIdleTimer(isActiveInput, isSwimming, dtSec) {
    if (isActiveInput || isSwimming || this.deadState || this.hurtState || this.attackState) {
      this.idleElapsedSec = 0;
      return;
    }
    this.idleElapsedSec += dtSec;
  }

  /**
   * Resolves the highest-priority Sharkie animation state key for the current step.
   * @param {boolean} isSwimming - True when swim hysteresis is active.
   * @returns {string} Active state key.
   */
  resolveStateKey(isSwimming) {
    if (this.deadState) { return this.deadState; }
    if (this.hurtState) { return this.hurtState; }
    if (this.attackState) { return this.attackState; }
    if (isSwimming) { return "swim"; }
    if (this.idleElapsedSec >= this.longIdleDelaySec) {
      return "longIdle";
    }
    return "idle";
  }

  /**
   * Prüft, ob Sharky aktuell eine evolvierte Morph-Stufe (>= 2) aktiv nutzt.
   * @returns {boolean} True ab Evolutionsstufe 2.
   */
  isEvolvedStage() {
    if (this.owner && this.owner.evolution && this.owner.evolution.stage >= 2) {
      return true;
    }
    return false;
  }

  /**
   * Liefert die effektive Frame-Länge eines Zustands passend zur aktiven Evolutionsstufe.
   * @param {Object} spec - Registrierter Zustandseintrag.
   * @returns {number} Aktive Frame-Anzahl der Sequenz.
   */
  getEffectiveFrameCount(spec) {
    if (spec.key === "finSlap" && this.isEvolvedStage()) {
      return 8;
    }
    return spec.frames.length;
  }

  /**
   * Berechnet das geschwindigkeits- und stufenabhängige Tick-Delay bei konstanter Schlagfrequenz.
   * @param {Object} spec - Registrierter Animationszustand.
   * @param {number} speed - Resultierende Schwimmgeschwindigkeit in px/s.
   * @returns {number} 60-FPS-Tick-Delay zwischen zwei Frames.
   */
  resolveFrameDelay(spec, speed) {
    if (spec.key === "swim") {
      const base = 6.2 - Math.min(1, speed / 640) * 3.2;
      if (this.isEvolvedStage()) { return base * 0.5; }
      return base * 0.75;
    }
    if (spec.key === "finSlap" && this.isEvolvedStage()) {
      return 4.2;
    }
    return spec.delay;
  }

  /**
   * Updates idle timer, resolves priority state, and steps owner sprite playback.
   * @param {boolean} isActiveInput - True when player steering input is active.
   * @param {boolean} isSwimming - True when swim hysteresis is active.
   * @param {number} speed - Resultant speed magnitude in px/s.
   * @param {number} scale - Normalized 60-FPS animation scale factor.
   * @returns {void}
   */
  update(isActiveInput, isSwimming, speed, scale) {
    this.updateIdleTimer(isActiveInput, isSwimming, scale / 60);
    const key = this.resolveStateKey(isSwimming);
    this.activeState = key;
    const spec = this.states[key];
    const delay = this.resolveFrameDelay(spec, speed);
    this.stepStatePlayback(spec, delay, scale, isSwimming);
  }

  /**
   * Determines whether playback must restart from frame 0 for a newly triggered spec.
   * @param {Object} spec - Active state descriptor.
   * @returns {boolean} True when animation sequence must start cleanly.
   */
  shouldStartSpec(spec) {
    if (this.restartPending || this.owner.currentAnimation !== spec.frames) {
      return true;
    }
    return false;
  }

  /**
   * Dispatches standard loops to DrawableObject and managed playback for one-shots/terminal/tail-loops.
   * @param {Object} spec - Active state descriptor.
   * @param {number} delay - Effective 60-FPS frame delay.
   * @param {number} scale - Normalized 60-FPS delta scale factor.
   * @param {boolean} isSwimming - True when swim hysteresis is active.
   * @returns {void}
   */
  stepStatePlayback(spec, delay, scale, isSwimming) {
    if (this.shouldStartSpec(spec)) {
      this.restartPending = false;
      this.owner.startNewAnimation(spec.frames);
      return;
    }
    if (spec.mode === "loop" && spec.loopStart === 0) {
      this.owner.playAnimation(spec.frames, scale, delay);
      return;
    }
    this.advanceManagedState(spec, delay, scale, isSwimming);
  }

  /**
   * Führt One-Shot-, Terminal- und Tail-Loop-Sequenzen phasentreu innerhalb der Stufen-Framelänge fort.
   * @param {Object} spec - Aktiver Zustandseintrag.
   * @param {number} delay - Effektives 60-FPS-Frame-Delay.
   * @param {number} scale - Normierter 60-FPS-Delta-Faktor.
   * @param {boolean} isSwimming - True bei aktivem Schwimmzustand.
   * @returns {void}
   */
  advanceManagedState(spec, delay, scale, isSwimming) {
    const total = this.getEffectiveFrameCount(spec);
    if (spec.mode === "terminal" && this.owner.imageCounter >= total) { return; }
    this.owner.frameTick += scale;
    if (this.owner.frameTick < delay) { return; }
    this.owner.frameTick = Math.min(delay, this.owner.frameTick - delay);
    if (this.owner.imageCounter < total) {
      this.owner.applyAnimationFrame(spec.frames);
      return;
    }
    this.handleSequenceEnd(spec, isSwimming);
  }

  /**
   * Handles end-of-sequence transitions for tail loops and completed one-shot states.
   * @param {Object} spec - Completed state descriptor.
   * @param {boolean} isSwimming - True when swim hysteresis is active.
   * @returns {void}
   */
  handleSequenceEnd(spec, isSwimming) {
    if (spec.mode === "loop") {
      this.owner.imageCounter = spec.loopStart;
      this.owner.applyAnimationFrame(spec.frames);
      return;
    }
    if (this.hurtState === spec.key) { this.hurtState = null; }
    if (this.attackState === spec.key) { this.attackState = null; }
    this.activeState = this.resolveStateKey(isSwimming);
    this.owner.startNewAnimation(this.states[this.activeState].frames);
  }
}
