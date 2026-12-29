/**
 * Zero-latency Web Audio API buffer engine eliminating HTMLAudioElement suspend stalls and voice pools.
 */
class WebAudioDeck {
  enabled = false;
  audioCtx = null;
  musicGain = null;
  sfxGain = null;
  buffers = {};
  states = {};
  musicSource = null;
  activeMusicPath = "";
  musicPlaying = false;
  musicPaused = false;
  musicStartedAtSec = 0;
  musicPausedOffsetSec = 0;
  musicVolume = 0.5;
  sfxVolume = 0.65;
  boundIgnoreError = null;

  /**
   * Checks whether HTTP/HTTPS fetch and Web Audio API are available for AudioBuffer decoding.
   * @returns {boolean} True when WebAudioDeck can fetch and decode audio assets directly into RAM.
   */
  static isSupported() {
    if (typeof window === "undefined" || typeof fetch !== "function") { return false; }
    const hasCtx = typeof window.AudioContext === "function" || typeof window.webkitAudioContext === "function";
    const proto = window.location && window.location.protocol;
    return Boolean(hasCtx && (proto === "http:" || proto === "https:"));
  }

  /**
   * Initializes feature detection, rejection handler, and AudioContext mixer graph when supported.
   */
  constructor() {
    this.enabled = WebAudioDeck.isSupported();
    this.boundIgnoreError = this.ignoreError.bind(this);
    if (this.enabled) { this.initGraph(); }
  }

  /**
   * Safely ignores rejected AudioContext resume promises without unhandled rejection logs.
   * @returns {void}
   */
  ignoreError() {}

  /**
   * Creates the shared AudioContext plus dedicated Music and SFX GainNodes wired to destination.
   * @returns {void}
   */
  initGraph() {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    try {
      this.audioCtx = new Ctor();
      this.musicGain = this.audioCtx.createGain();
      this.sfxGain = this.audioCtx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.sfxGain.gain.value = this.sfxVolume;
      this.musicGain.connect(this.audioCtx.destination);
      this.sfxGain.connect(this.audioCtx.destination);
    } catch (err) {
      this.enabled = false;
    }
  }

  /**
   * Fetches and decodes one audio asset into a reusable RAM AudioBuffer exactly once.
   * @param {string} path - Relative audio asset path.
   * @returns {void}
   */
  preloadPath(path) {
    if (!this.enabled || !path || this.states[path]) { return; }
    this.states[path] = "loading";
    fetch(path)
      .then(this.handleFetchResponse.bind(this, path))
      .then(this.handleArrayBuffer.bind(this, path))
      .catch(this.handleLoadError.bind(this, path));
  }

  /**
   * Preloads all looping music tracks and every registered SFX file once each (35 total).
   * @param {Array<string>} musicPaths - Ordered list of looping music track paths.
   * @param {Object<string, string>} soundPaths - Map of registered SFX keys to relative paths.
   * @returns {void}
   */
  preloadAll(musicPaths, soundPaths) {
    for (let m = 0; m < musicPaths.length; m++) {
      this.preloadPath(musicPaths[m]);
    }
    const keys = Object.keys(soundPaths || {});
    for (let i = 0; i < keys.length; i++) {
      this.preloadPath(soundPaths[keys[i]]);
    }
  }

  /**
   * Validates fetch response status and reads raw ArrayBuffer bytes for decoding.
   * @param {string} path - Relative audio asset path.
   * @param {Response} res - Browser fetch response object.
   * @returns {Promise<ArrayBuffer>|null} ArrayBuffer promise or null on HTTP error.
   */
  handleFetchResponse(path, res) {
    if (!res || !res.ok) {
      this.states[path] = "failed";
      return null;
    }
    return res.arrayBuffer();
  }

  /**
   * Decodes fetched audio bytes into an AudioBuffer on the Web Audio decoding thread.
   * @param {string} path - Relative audio asset path.
   * @param {ArrayBuffer|null} arrBuf - Raw audio file bytes.
   * @returns {void}
   */
  handleArrayBuffer(path, arrBuf) {
    if (!arrBuf || !this.audioCtx) {
      this.states[path] = "failed";
      return;
    }
    this.audioCtx.decodeAudioData(arrBuf)
      .then(this.handleDecodedBuffer.bind(this, path))
      .catch(this.handleLoadError.bind(this, path));
  }

  /**
   * Caches the decoded AudioBuffer and starts playback immediately if already requested.
   * @param {string} path - Relative audio asset path.
   * @param {AudioBuffer} audioBuf - Decoded PCM audio buffer.
   * @returns {void}
   */
  handleDecodedBuffer(path, audioBuf) {
    this.buffers[path] = audioBuf;
    this.states[path] = "ready";
    if (this.musicPlaying && this.activeMusicPath === path && !this.musicSource && this.musicVolume > 0) {
      this.startMusicLoop(path);
    }
  }

  /**
   * Marks an audio asset as failed when network fetch or decoding throws.
   * @param {string} path - Relative audio asset path.
   * @returns {void}
   */
  handleLoadError(path) {
    this.states[path] = "failed";
  }

  /**
   * Builds AssetStageLoader Stage 5 entries covering all unique music tracks and SFX buffers.
   * @param {Array<string>} musicPaths - Ordered list of looping music track paths.
   * @param {Object<string, string>} soundPaths - Registered SFX key-to-path map.
   * @returns {Array<{path: string, asset: Object}>} Ordered Stage 5 descriptor entries.
   */
  getStageEntries(musicPaths, soundPaths) {
    const entries = []; const seen = {};
    for (let m = 0; m < musicPaths.length; m++) {
      const mp = musicPaths[m];
      if (mp && !seen[mp]) { seen[mp] = true; entries.push({ path: mp, asset: { webDeck: this, path: mp } }); }
    }
    const keys = Object.keys(soundPaths || {});
    for (let i = 0; i < keys.length; i++) {
      const p = soundPaths[keys[i]];
      entries.push({ path: p, asset: { webDeck: this, path: p } });
    }
    return entries;
  }

  /**
   * Evaluates one buffer path's loading status for AssetStageLoader Stage 5 polling.
   * @param {string} path - Relative audio asset path.
   * @param {boolean} timedOut - True once audioTimeoutMs has elapsed.
   * @returns {string} One of "loaded", "pending", "warn", or "failed".
   */
  evaluateStageState(path, timedOut) {
    const st = this.states[path] || "pending";
    if (st === "ready") { return "loaded"; }
    if (st === "failed") { return "failed"; }
    if (timedOut) { return "warn"; }
    return "pending";
  }

  /**
   * Resumes a suspended AudioContext inside a trusted user interaction gesture.
   * @returns {void}
   */
  unlockContext() {
    if (!this.enabled || !this.audioCtx) { return; }
    if (this.audioCtx.state === "suspended" && this.audioCtx.resume) {
      const p = this.audioCtx.resume();
      if (p && p.catch) { p.catch(this.boundIgnoreError); }
    }
  }

  /**
   * Updates live Music GainNode volume and stops or resumes the active loop cleanly.
   * @param {number} vol - Normalized music gain in [0, 1].
   * @returns {void}
   */
  setMusicVolume(vol) {
    this.musicVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.musicGain) { this.musicGain.gain.value = this.musicVolume; }
    if (this.musicVolume <= 0) { this.stopMusicLoop(); return; }
    if (this.musicPlaying && !this.musicPaused && this.activeMusicPath && !this.musicSource) { this.startMusicLoop(this.activeMusicPath, this.musicPausedOffsetSec); }
  }

  /**
   * Updates live SFX GainNode volume for overlapping AudioBufferSourceNode playback.
   * @param {number} vol - Normalized SFX gain in [0, 1].
   * @returns {void}
   */
  setSfxVolume(vol) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.sfxGain) { this.sfxGain.gain.value = this.sfxVolume; }
  }

  /**
   * Stops and disconnects the currently active looping music AudioBufferSourceNode if any.
   * @returns {void}
   */
  stopMusicLoop() {
    if (!this.musicSource) { return; }
    try {
      this.musicSource.stop();
      this.musicSource.disconnect();
    } catch (err) {
      this.musicSource = null;
    }
    this.musicSource = null;
  }

  /**
   * Pauses active looping music preserving playback offset, or resumes seamlessly at that offset.
   * @param {boolean} paused - True to pause background music, false to resume.
   * @returns {void}
   */
  setMusicPaused(paused) {
    const next = Boolean(paused); if (this.musicPaused === next) { return; }
    this.musicPaused = next;
    if (next) {
      const buf = this.buffers[this.activeMusicPath];
      if (this.musicSource && this.audioCtx && buf) {
        const dur = buf.duration || 1;
        this.musicPausedOffsetSec = (((this.audioCtx.currentTime - this.musicStartedAtSec) % dur) + dur) % dur;
      }
      this.stopMusicLoop(); return;
    }
    if (this.musicPlaying && this.musicVolume > 0 && this.activeMusicPath) { this.startMusicLoop(this.activeMusicPath, this.musicPausedOffsetSec); }
  }

  /**
   * Starts seamless RAM-buffered looping playback on the real-time audio thread with optional offset.
   * @param {string} path - Relative music asset path.
   * @param {number} [offsetSec=0] - Start offset in seconds for exact resume after pause.
   * @returns {boolean} True when a new looping AudioBufferSourceNode started immediately.
   */
  startMusicLoop(path, offsetSec = 0) {
    if (!this.enabled || !this.audioCtx || !this.musicGain || !path) { return false; }
    this.activeMusicPath = path; this.musicPlaying = true;
    const offReq = Math.max(0, Number(offsetSec) || 0);
    if (this.musicPaused) { return false; }
    if (this.musicVolume <= 0) { return false; }
    const buf = this.buffers[path]; if (!buf) { this.preloadPath(path); return false; }
    const dur = buf.duration || 1; const off = ((offReq % dur) + dur) % dur;
    this.stopMusicLoop(); const src = this.audioCtx.createBufferSource();
    src.buffer = buf; src.loop = true; src.connect(this.musicGain); src.start(0, off);
    this.musicSource = src; this.musicStartedAtSec = this.audioCtx.currentTime - off;
    this.musicPausedOffsetSec = off; return true;
  }

  /**
   * Switches active music path cleanly between stage and boss loops without overlapping nodes.
   * @param {string} path - Target music asset path.
   * @param {boolean} shouldPlay - True when unlocked and music volume is positive.
   * @returns {boolean} True when the target music loop is now playing.
   */
  switchMusic(path, shouldPlay) {
    if (this.activeMusicPath === path && this.musicSource && shouldPlay) { return true; }
    if (this.activeMusicPath !== path) { this.musicPausedOffsetSec = 0; }
    this.stopMusicLoop(); this.activeMusicPath = path; this.musicPlaying = Boolean(shouldPlay);
    if (this.musicPaused) { return false; }
    if (this.musicPlaying && this.musicVolume > 0) { return this.startMusicLoop(path, this.musicPausedOffsetSec); }
    return false;
  }

  /**
   * Triggers a polyphonic zero-latency SFX AudioBufferSourceNode from decoded RAM memory.
   * @param {string} path - Relative SFX asset path.
   * @param {number} vol - Normalized SFX gain in [0, 1].
   * @returns {boolean} True when playback started immediately.
   */
  playSfxBuffer(path, vol) {
    if (!this.enabled || !this.audioCtx || !this.sfxGain || vol <= 0 || !path) { return false; }
    const buf = this.buffers[path];
    if (!buf) { this.preloadPath(path); return false; }
    this.sfxGain.gain.value = Math.max(0, Math.min(1, Number(vol) || 0));
    const src = this.audioCtx.createBufferSource();
    src.buffer = buf; src.connect(this.sfxGain); src.start(0);
    return true;
  }
}
