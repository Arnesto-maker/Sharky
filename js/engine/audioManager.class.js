/**
 * OOP game audio manager coordinating 3-voice pooled SFX, simulation cooldowns, and Light Mode music.
 */
class AudioManager {
  poolSize = 3; defaultSfxVolume = 0.65; defaultMusicVolume = 0.5;
  barrierCooldownMs = AudioCatalog.COOLDOWNS.barrier; sandCooldownMs = AudioCatalog.COOLDOWNS.sand;
  surfaceCooldownMs = AudioCatalog.COOLDOWNS.surface; creatureSfxCooldownMs = AudioCatalog.COOLDOWNS.creature;
  lastBarrierAtMs = -9999; lastSandAtMs = -9999; lastSurfaceAtMs = -9999;
  lastCreatureSfxAtMs = { creatureBump: -9999, creatureElectro: -9999, creaturePoison: -9999 };
  lightMusicPath = AudioCatalog.LIGHT_MUSIC_PATH; bossMusicPath = AudioCatalog.BOSS_MUSIC_PATH; bossMusicActive = false;
  lightMusicTrack = null; bossMusicTrack = null; musicTrack = null;
  soundPaths = AudioCatalog.createSoundPaths();
  soundTrackPool = {}; soundPoolCursor = {};
  musicUnlocked = false; audioCtx = null; webDeck = null; boundIgnoreError = null;

  /**
   * Initializes WebAudioDeck when available, rejection handler, and preloads all audio channels.
   */
  constructor() {
    this.boundIgnoreError = this.ignorePlayError.bind(this);
    if (typeof WebAudioDeck === "function") { this.webDeck = new WebAudioDeck(); }
    this.preloadAll();
  }

  /**
   * Checks whether the zero-latency WebAudioDeck AudioBuffer engine is active.
   * @returns {boolean} True when WebAudioDeck handles HTTP/HTTPS AudioBuffer playback.
   */
  isWebDeckActive() {
    return Boolean(this.webDeck && this.webDeck.enabled);
  }

  /**
   * Safely ignores rejected HTMLAudioElement playback promises under browser autoplay policies.
   * @returns {void}
   */
  ignorePlayError() {}

  /**
   * Resets deterministic simulation cooldown timestamps for barrier, sand, surface, and creature SFX.
   * @returns {void}
   */
  resetCooldowns() {
    this.lastBarrierAtMs = -9999; this.lastSandAtMs = -9999; this.lastSurfaceAtMs = -9999;
    this.lastCreatureSfxAtMs.creatureBump = -9999; this.lastCreatureSfxAtMs.creatureElectro = -9999; this.lastCreatureSfxAtMs.creaturePoison = -9999;
  }

  /**
   * Resolves effective SFX channel volume from data.js or falls back to defaultSfxVolume.
   * @returns {number} Effective SFX gain in [0, 1].
   */
  getEffectiveSfxVolume() {
    if (typeof getSfxVolumeRatio === "function") { return getSfxVolumeRatio(); }
    return this.defaultSfxVolume;
  }

  /**
   * Resolves effective Music channel volume from data.js or falls back to defaultMusicVolume.
   * @returns {number} Effective Music gain in [0, 1].
   */
  getEffectiveMusicVolume() {
    if (typeof getMusicVolumeRatio === "function") { return getMusicVolumeRatio(); }
    return this.defaultMusicVolume;
  }

  /**
   * Creates a single preloaded HTMLAudioElement voice configured with current SFX gain.
   * @param {string} path - Relative audio asset path.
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
   * @param {string} path - Relative audio asset path.
   * @returns {Array<HTMLAudioElement>} Preloaded voice array or empty array.
   */
  ensureAudioPool(path) {
    if (!path || typeof Audio !== "function") { return []; }
    if (!this.soundTrackPool[path]) {
      const pool = [];
      for (let i = 0; i < this.poolSize; i++) { pool.push(this.createSfxVoice(path)); }
      this.soundTrackPool[path] = pool; this.soundPoolCursor[path] = 0;
    }
    return this.soundTrackPool[path];
  }

  /**
   * Advances round-robin cursor and returns the next pooled voice for overlapping playback.
   * @param {string} path - Relative audio asset path.
   * @returns {HTMLAudioElement|null} Next pooled voice or null when unavailable.
   */
  getNextVoice(path) {
    const pool = this.ensureAudioPool(path);
    if (pool.length === 0) { return null; }
    const idx = this.soundPoolCursor[path] % pool.length;
    this.soundPoolCursor[path] = (idx + 1) % pool.length;
    return pool[idx];
  }

  /**
   * Creates a single preloaded looping music HTMLAudioElement for the given path.
   * @param {string} path - Relative music asset path.
   * @returns {HTMLAudioElement|null} Configured looping music element or null.
   */
  createMusicAudio(path) {
    if (!path || typeof Audio !== "function") { return null; }
    const audio = new Audio(path); audio.preload = "auto"; audio.loop = true; audio.volume = this.getEffectiveMusicVolume();
    return audio;
  }

  /**
   * Returns ordered Stage 5 loading entries for WebAudioDeck buffers or HTMLAudio fallback voices.
   * @returns {Array<{path: string, asset: Object}>} Ordered Stage 5 asset descriptors.
   */
  getStageAudioEntries() {
    if (this.isWebDeckActive()) { return this.webDeck.getStageEntries(this.lightMusicPath, this.bossMusicPath, this.soundPaths); }
    const entries = [];
    if (this.musicTrack) { entries.push({ path: "musicTrack", asset: this.musicTrack }); }
    if (this.bossMusicTrack && this.bossMusicTrack !== this.musicTrack) { entries.push({ path: "bossMusic", asset: this.bossMusicTrack }); }
    const keys = Object.keys(AudioCatalog.SOUND_PATHS);
    for (let i = 0; i < keys.length; i++) {
      const path = AudioCatalog.SOUND_PATHS[keys[i]];
      const pool = this.soundTrackPool && this.soundTrackPool[path];
      if (pool && pool[0]) { entries.push({ path: path, asset: pool[0] }); }
    }
    return entries;
  }

  /**
   * Preloads Reef music first, Boss music second, and SFX via WebAudioDeck or HTMLAudio fallback.
   * @returns {void}
   */
  preloadAll() {
    if (this.isWebDeckActive()) {
      this.webDeck.setMusicVolume(this.getEffectiveMusicVolume()); this.webDeck.setSfxVolume(this.getEffectiveSfxVolume());
      this.webDeck.preloadAll(this.lightMusicPath, this.bossMusicPath, this.soundPaths); return;
    }
    if (!this.lightMusicTrack) { this.lightMusicTrack = this.createMusicAudio(this.lightMusicPath); }
    if (!this.bossMusicTrack) { this.bossMusicTrack = this.createMusicAudio(this.bossMusicPath); }
    this.ensureMusicTrack();
    const keys = Object.keys(this.soundPaths);
    for (let i = 0; i < keys.length; i++) { this.ensureAudioPool(this.soundPaths[keys[i]]); }
  }

  /**
   * Returns the active looping background music path (Boss Fight theme or calm Reef loop).
   * @returns {string} Relative audio path for the active music track.
   */
  resolveActiveMusicPath() {
    if (this.bossMusicActive && this.bossMusicPath) { return this.bossMusicPath; }
    return this.lightMusicPath;
  }

  /**
   * Switches looping background music seamlessly between Boss Fight music and calm Reef music.
   * @param {boolean} active - True to play Boss Fight music, false to restore Reef music.
   * @returns {void}
   */
  setBossMusicActive(active) {
    const next = Boolean(active);
    if (this.bossMusicActive === next) { return; }
    this.bossMusicActive = next;
    if (this.isWebDeckActive()) { this.webDeck.switchMusic(this.resolveActiveMusicPath(), this.musicUnlocked && this.getEffectiveMusicVolume() > 0); return; }
    if (this.musicTrack && typeof this.musicTrack.pause === "function") { this.musicTrack.pause(); }
    this.musicTrack = null; this.ensureMusicTrack();
    if (this.musicTrack) { this.musicTrack.currentTime = 0; }
    this.syncMusicVolume();
  }

  /**
   * Returns the cached looping background music HTMLAudioElement for the active track.
   * @returns {HTMLAudioElement|null} Configured looping music element or null.
   */
  ensureMusicTrack() {
    if (typeof Audio !== "function") { return null; }
    if (this.bossMusicActive && this.bossMusicPath) {
      if (!this.bossMusicTrack) { this.bossMusicTrack = this.createMusicAudio(this.bossMusicPath); }
      this.musicTrack = this.bossMusicTrack;
      return this.musicTrack;
    }
    if (!this.lightMusicTrack) { this.lightMusicTrack = this.createMusicAudio(this.lightMusicPath); }
    this.musicTrack = this.lightMusicTrack;
    return this.musicTrack;
  }

  /**
   * Invokes play on an HTMLAudioElement and attaches the bound rejection handler safely.
   * @param {HTMLAudioElement} audio - Target audio element.
   * @returns {void}
   */
  playAudioSafely(audio) {
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") { playPromise.catch(this.boundIgnoreError); }
  }

  /**
   * Plays a registered SFX via WebAudioDeck AudioBuffer or HTMLAudio fallback pool.
   * @param {string} kind - Registered SFX key from AudioCatalog.SOUND_PATHS.
   * @returns {void}
   */
  playSfx(kind) {
    const vol = this.getEffectiveSfxVolume(); const path = this.soundPaths[kind] || "";
    if (vol <= 0 || !path) { return; }
    if (this.isWebDeckActive()) { this.webDeck.unlockContext(); this.webDeck.playSfxBuffer(path, vol); return; }
    const voice = this.getNextVoice(path);
    if (!voice) { return; }
    voice.volume = vol; voice.currentTime = 0;
    this.playAudioSafely(voice);
  }

  /**
   * Plays the barrier collision SFX protected by a deterministic 240ms simulation cooldown.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {boolean} True when barrier SFX fired.
   */
  playBarrierHit(nowMs) {
    if (nowMs - this.lastBarrierAtMs < this.barrierCooldownMs) { return false; }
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
    if (nowMs - this.lastSandAtMs < this.sandCooldownMs) { return false; }
    this.lastSandAtMs = nowMs;
    this.playSfx("sand");
    return true;
  }

  /**
   * Plays the water surface breach splash SFX protected by a deterministic 380ms cooldown.
   * @param {number} nowMs - Current simulation timestamp in milliseconds.
   * @returns {boolean} True when surface splash SFX fired.
   */
  playSurfaceSplash(nowMs) {
    if (nowMs - this.lastSurfaceAtMs < this.surfaceCooldownMs) { return false; }
    this.lastSurfaceAtMs = nowMs;
    this.playSfx("surface");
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
    if (typeof lastAt !== "number" || nowMs - lastAt < this.creatureSfxCooldownMs) { return false; }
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
    if (this.isWebDeckActive()) { this.webDeck.setSfxVolume(vol); return; }
    const keys = Object.keys(this.soundTrackPool);
    for (let i = 0; i < keys.length; i++) {
      const pool = this.soundTrackPool[keys[i]];
      for (let j = 0; j < pool.length; j++) { pool[j].volume = vol; }
    }
  }

  /**
   * Synchronizes live background music volume and pauses or resumes based on mute state.
   * @returns {void}
   */
  syncMusicVolume() {
    const vol = this.getEffectiveMusicVolume();
    if (this.isWebDeckActive()) {
      this.webDeck.setMusicVolume(vol);
      if (vol > 0 && this.musicUnlocked && !this.webDeck.musicSource) { this.webDeck.startMusicLoop(this.resolveActiveMusicPath()); }
      return;
    }
    const track = this.ensureMusicTrack(); if (!track) { return; }
    track.volume = vol;
    if (vol <= 0) { if (typeof track.pause === "function") { track.pause(); } return; }
    if (this.musicUnlocked && track.paused !== false) { this.playAudioSafely(track); }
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
    this.musicUnlocked = true; const vol = this.getEffectiveMusicVolume();
    if (this.isWebDeckActive()) {
      this.webDeck.unlockContext(); this.webDeck.setMusicVolume(vol);
      if (vol > 0 && !this.webDeck.musicSource) { this.webDeck.startMusicLoop(this.resolveActiveMusicPath()); }
      return;
    }
    if (this.audioCtx && this.audioCtx.state === "suspended" && typeof this.audioCtx.resume === "function") {
      const p = this.audioCtx.resume(); if (p && typeof p.catch === "function") { p.catch(this.boundIgnoreError); }
    }
    const track = this.ensureMusicTrack(); if (!track) { return; }
    track.volume = vol; if (vol > 0 && track.paused !== false) { this.playAudioSafely(track); }
  }

  /**
   * Returns or lazily initializes a shared Web Audio context for fallback SFX synthesis.
   * @returns {AudioContext|null} Active AudioContext or null in headless environments.
   */
  ensureAudioContext() {
    if (this.audioCtx) { return this.audioCtx; }
    const Ctor = (typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext));
    if (typeof Ctor !== "function") { return null; }
    this.audioCtx = new Ctor();
    return this.audioCtx;
  }

  /**
   * Plays a registered pooled SFX asset or falls back to deterministic Web Audio synthesis.
   * @param {string} kind - Registered SFX key (e.g. "finSlap", "shoot", "eat", "levelUp", "buy", "upgrade").
   * @returns {boolean} True when playback or fallback synthesis succeeded.
   */
  playSynthTone(kind) {
    const vol = this.getEffectiveSfxVolume();
    if (vol <= 0) { return false; }
    if (this.soundPaths[kind] && (this.isWebDeckActive() || typeof Audio === "function")) {
      this.playSfx(kind);
      return true;
    }
    const ctx = this.ensureAudioContext();
    if (!ctx) { return false; }
    const spec = AudioCatalog.getSynthSpec(kind);
    this.scheduleSynthEnvelope(ctx, ctx.createOscillator(), ctx.createGain(), spec, vol);
    return true;
  }

  /**
   * Configures oscillator sweep and envelope deterministically on the shared AudioContext.
   * @param {AudioContext} ctx - Active AudioContext.
   * @param {OscillatorNode} osc - Oscillator node.
   * @param {GainNode} gain - Gain node.
   * @param {{f0: number, f1: number, dur: number, type: string}} spec - Synthesis parameters.
   * @param {number} vol - Effective SFX volume in [0, 1].
   * @returns {void}
   */
  scheduleSynthEnvelope(ctx, osc, gain, spec, vol) {
    const t = ctx.currentTime; osc.type = spec.type;
    osc.frequency.setValueAtTime(spec.f0, t); osc.frequency.exponentialRampToValueAtTime(spec.f1, t + spec.dur);
    gain.gain.setValueAtTime(vol * 0.22, t); gain.gain.exponentialRampToValueAtTime(0.001, t + spec.dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(t); osc.stop(t + spec.dur);
  }
}
