/**
 * OOP game audio manager coordinating 3-voice pooled SFX, simulation cooldowns, and Light Mode music.
 */
class AudioManager {
  poolSize = 3;
  defaultSfxVolume = 0.65;
  defaultMusicVolume = 0.5;
  barrierCooldownMs = 240;
  sandCooldownMs = 320;
  creatureSfxCooldownMs = 260;
  lastBarrierAtMs = -9999;
  lastSandAtMs = -9999;
  lastCreatureSfxAtMs = {
    creatureBump: -9999,
    creatureElectro: -9999,
    creaturePoison: -9999,
  };
  lightMusicPath = "assets/sounds/coral-reef-light-loop.mp3";
  soundPaths = {
    coin: "assets/sounds/coin-pickup.wav",
    poison: "assets/sounds/poison-pickup.wav",
    barrier: "assets/sounds/barrier-hit.wav",
    sand: "assets/sounds/sand-touch.wav",
    creatureBump: "assets/sounds/creature-bump.wav",
    creatureElectro: "assets/sounds/creature-electro.wav",
    creaturePoison: "assets/sounds/creature-poison.wav",
  };
  soundTrackPool = {};
  soundPoolCursor = {};
  musicTrack = null;
  musicUnlocked = false;
  audioCtx = null;
  boundIgnoreError = null;

  /**
   * Initializes promise rejection handler and preloads all SFX pools and Light Mode loop track.
   */
  constructor() {
    this.boundIgnoreError = this.ignorePlayError.bind(this);
    this.preloadAll();
  }

  /**
   * Safely ignores rejected HTMLAudioElement playback promises under browser autoplay policies.
   * @returns {void}
   */
  ignorePlayError() {}

  /**
   * Resets deterministic simulation cooldown timestamps for barrier, sand, and creature SFX.
   * @returns {void}
   */
  resetCooldowns() {
    this.lastBarrierAtMs = -9999;
    this.lastSandAtMs = -9999;
    this.lastCreatureSfxAtMs.creatureBump = -9999;
    this.lastCreatureSfxAtMs.creatureElectro = -9999;
    this.lastCreatureSfxAtMs.creaturePoison = -9999;
  }

  /**
   * Resolves effective SFX channel volume from data.js or falls back to defaultSfxVolume.
   * @returns {number} Effective SFX gain in [0, 1].
   */
  getEffectiveSfxVolume() {
    if (typeof getSfxVolumeRatio === "function") {
      return getSfxVolumeRatio();
    }
    return this.defaultSfxVolume;
  }

  /**
   * Resolves effective Music channel volume from data.js or falls back to defaultMusicVolume.
   * @returns {number} Effective Music gain in [0, 1].
   */
  getEffectiveMusicVolume() {
    if (typeof getMusicVolumeRatio === "function") {
      return getMusicVolumeRatio();
    }
    return this.defaultMusicVolume;
  }

  /**
   * Creates a single preloaded HTMLAudioElement voice configured with current SFX gain.
   * @param {string} path - Relative WAV asset path.
   * @returns {HTMLAudioElement} Configured audio voice instance.
   */
  createSfxVoice(path) {
    const audio = new Audio(path);
    audio.preload = "auto";
    audio.volume = this.getEffectiveSfxVolume();
    return audio;
  }

  /**
   * Populates a 3-voice round-robin audio pool for a sound path once.
   * @param {string} path - Relative WAV asset path.
   * @returns {Array<HTMLAudioElement>} Preloaded voice array or empty array.
   */
  ensureAudioPool(path) {
    if (!path || typeof Audio !== "function") {
      return [];
    }
    if (!this.soundTrackPool[path]) {
      const pool = [];
      for (let i = 0; i < this.poolSize; i++) {
        pool.push(this.createSfxVoice(path));
      }
      this.soundTrackPool[path] = pool;
      this.soundPoolCursor[path] = 0;
    }
    return this.soundTrackPool[path];
  }

  /**
   * Advances round-robin cursor and returns the next pooled voice for overlapping playback.
   * @param {string} path - Relative WAV asset path.
   * @returns {HTMLAudioElement|null} Next pooled voice or null when unavailable.
   */
  getNextVoice(path) {
    const pool = this.ensureAudioPool(path);
    if (pool.length === 0) {
      return null;
    }
    const idx = this.soundPoolCursor[path] % pool.length;
    this.soundPoolCursor[path] = (idx + 1) % pool.length;
    return pool[idx];
  }

  /**
   * Preloads all registered SFX voice pools and the looping Light Mode music track.
   * @returns {void}
   */
  preloadAll() {
    const keys = Object.keys(this.soundPaths);
    for (let i = 0; i < keys.length; i++) {
      this.ensureAudioPool(this.soundPaths[keys[i]]);
    }
    this.ensureMusicTrack();
  }

  /**
   * Lazily creates and caches the looping Light Mode background music HTMLAudioElement.
   * @returns {HTMLAudioElement|null} Configured looping music element or null.
   */
  ensureMusicTrack() {
    if (typeof Audio !== "function") {
      return null;
    }
    if (!this.musicTrack) {
      this.musicTrack = new Audio(this.lightMusicPath);
      this.musicTrack.preload = "auto";
      this.musicTrack.loop = true;
      this.musicTrack.volume = this.getEffectiveMusicVolume();
    }
    return this.musicTrack;
  }

  /**
   * Invokes play on an HTMLAudioElement and attaches the bound rejection handler safely.
   * @param {HTMLAudioElement} audio - Target audio element.
   * @returns {void}
   */
  playAudioSafely(audio) {
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(this.boundIgnoreError);
    }
  }

  /**
   * Plays the next pooled SFX voice for a registered sound kind when SFX gain is positive.
   * @param {string} kind - Registered SFX key ("coin", "poison", "barrier", "sand", or creature collision keys).
   * @returns {void}
   */
  playSfx(kind) {
    const vol = this.getEffectiveSfxVolume();
    const path = this.soundPaths[kind] || "";
    if (vol <= 0 || !path) { return; }
    const voice = this.getNextVoice(path);
    if (!voice) { return; }
    voice.volume = vol;
    voice.currentTime = 0;
    this.playAudioSafely(voice);
  }

  /**
   * Plays the barrier collision SFX protected by a deterministic 240ms simulation cooldown.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {boolean} True when barrier SFX fired.
   */
  playBarrierHit(nowMs) {
    if (nowMs - this.lastBarrierAtMs < this.barrierCooldownMs) {
      return false;
    }
    this.lastBarrierAtMs = nowMs;
    this.playSfx("barrier");
    return true;
  }

  /**
   * Plays the sand seabed brush SFX protected by a deterministic 320ms simulation cooldown.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {boolean} True when sand touch SFX fired.
   */
  playSandTouch(nowMs) {
    if (nowMs - this.lastSandAtMs < this.sandCooldownMs) {
      return false;
    }
    this.lastSandAtMs = nowMs;
    this.playSfx("sand");
    return true;
  }

  /**
   * Plays one creature collision SFX channel protected by a deterministic 260ms cooldown.
   * @param {string} key - Registered creature SFX key ("creatureBump", "creatureElectro", or "creaturePoison").
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {boolean} True when the SFX channel fired.
   */
  playCooldownedCreatureSfx(key, nowMs) {
    const lastAt = this.lastCreatureSfxAtMs[key];
    if (typeof lastAt !== "number" || nowMs - lastAt < this.creatureSfxCooldownMs) {
      return false;
    }
    this.lastCreatureSfxAtMs[key] = nowMs;
    this.playSfx(key);
    return true;
  }

  /**
   * Maps a creature-vs-creature matrix VFX kind to its matching cooldowned collision SFX.
   * @param {string} vfxKind - Matrix VFX token ("NONE", "ELECTRO_SPARK", "SHORT_CIRCUIT", "POISON_BUBBLE", "ACID_BUBBLE", "DUAL_CLASH").
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {boolean} True when at least one creature collision SFX fired.
   */
  playCreatureCollisionSfx(vfxKind, nowMs) {
    if (vfxKind === "ELECTRO_SPARK" || vfxKind === "SHORT_CIRCUIT") {
      return this.playCooldownedCreatureSfx("creatureElectro", nowMs);
    }
    if (vfxKind === "POISON_BUBBLE" || vfxKind === "ACID_BUBBLE") {
      return this.playCooldownedCreatureSfx("creaturePoison", nowMs);
    }
    if (vfxKind === "DUAL_CLASH") {
      const eFired = this.playCooldownedCreatureSfx("creatureElectro", nowMs);
      const pFired = this.playCooldownedCreatureSfx("creaturePoison", nowMs);
      return eFired || pFired;
    }
    return this.playCooldownedCreatureSfx("creatureBump", nowMs);
  }

  /**
   * Synchronizes live volume across every pooled SFX voice.
   * @returns {void}
   */
  syncSfxPoolVolumes() {
    const vol = this.getEffectiveSfxVolume();
    const keys = Object.keys(this.soundTrackPool);
    for (let i = 0; i < keys.length; i++) {
      const pool = this.soundTrackPool[keys[i]];
      for (let j = 0; j < pool.length; j++) {
        pool[j].volume = vol;
      }
    }
  }

  /**
   * Synchronizes live Light Mode music volume and pauses or resumes based on mute state.
   * @returns {void}
   */
  syncMusicVolume() {
    const track = this.ensureMusicTrack();
    if (!track) { return; }
    const vol = this.getEffectiveMusicVolume();
    track.volume = vol;
    if (vol <= 0) {
      if (typeof track.pause === "function") { track.pause(); }
      return;
    }
    if (this.musicUnlocked && track.paused !== false) {
      this.playAudioSafely(track);
    }
  }

  /**
   * Synchronizes both pooled SFX voices and looping background music volume.
   * @returns {void}
   */
  syncAllVolumes() {
    this.syncSfxPoolVolumes();
    this.syncMusicVolume();
  }

  /**
   * Marks user gesture unlock and starts looping Light Mode music when Music gain is positive.
   * @returns {void}
   */
  unlockMusic() {
    this.musicUnlocked = true;
    const track = this.ensureMusicTrack();
    if (!track) { return; }
    const vol = this.getEffectiveMusicVolume();
    track.volume = vol;
    if (vol > 0 && track.paused !== false) {
      this.playAudioSafely(track);
    }
  }

  /**
   * Liefert oder initialisiert einen geteilten Web-Audio-Kontext für deterministische SFX.
   * @returns {AudioContext|null} Aktiver AudioContext oder null in Headless-Umgebungen.
   */
  ensureAudioContext() {
    if (this.audioCtx) { return this.audioCtx; }
    const Ctor = (typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext));
    if (typeof Ctor !== "function") { return null; }
    this.audioCtx = new Ctor();
    return this.audioCtx;
  }

  /**
   * Liefert deterministische Frequenz- und Dauerparameter für Kampf-, Markt- und Level-SFX.
   * @param {string} kind - Klangschlüssel ("finSlap", "shoot", "eat", "levelUp", "buy", "upgrade").
   * @returns {{f0: number, f1: number, dur: number, type: string}} Synthese-Deskriptor.
   */
  getSynthSpec(kind) {
    if (kind === "finSlap") { return { f0: 210, f1: 75, dur: 0.11, type: "triangle" }; }
    if (kind === "shoot") { return { f0: 520, f1: 780, dur: 0.12, type: "sine" }; }
    if (kind === "eat") { return { f0: 280, f1: 560, dur: 0.14, type: "sine" }; }
    if (kind === "levelUp") { return { f0: 440, f1: 880, dur: 0.32, type: "triangle" }; }
    if (kind === "bubblePop") { return { f0: 660, f1: 140, dur: 0.14, type: "sine" }; }
    if (kind === "buy") { return { f0: 587, f1: 880, dur: 0.16, type: "sine" }; }
    return { f0: 494, f1: 740, dur: 0.18, type: "triangle" };
  }

  /**
   * Synthetisiert deterministische Web-Audio-SFX ohne Zufallscode unter Beachtung der SFX-Lautstärke.
   * @param {string} kind - Klangschlüssel ("finSlap", "shoot", "eat", "levelUp", "buy", "upgrade").
   * @returns {boolean} True wenn ein Ton synthetisiert wurde.
   */
  playSynthTone(kind) {
    const vol = this.getEffectiveSfxVolume();
    if (vol <= 0) { return false; }
    const ctx = this.ensureAudioContext();
    if (!ctx) { return false; }
    const spec = this.getSynthSpec(kind);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    this.scheduleSynthEnvelope(ctx, osc, gain, spec, vol);
    return true;
  }

  /**
   * Konfiguriert Oszillator-Sweep und Hüllkurve deterministisch auf dem geteilten AudioContext.
   * @param {AudioContext} ctx - Aktiver AudioContext.
   * @param {OscillatorNode} osc - Oszillator-Knoten.
   * @param {GainNode} gain - Gain-Knoten.
   * @param {{f0: number, f1: number, dur: number, type: string}} spec - Klang-Parameter.
   * @param {number} vol - Effektive SFX-Lautstärke in [0, 1].
   * @returns {void}
   */
  scheduleSynthEnvelope(ctx, osc, gain, spec, vol) {
    const t = ctx.currentTime;
    osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.f0, t);
    osc.frequency.exponentialRampToValueAtTime(spec.f1, t + spec.dur);
    gain.gain.setValueAtTime(vol * 0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + spec.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + spec.dur);
  }
}
