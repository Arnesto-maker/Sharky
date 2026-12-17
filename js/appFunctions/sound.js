const SOUND_ASSET_PATHS = {
  coin: "assets/sounds/coin-pickup.wav",
  poison: "assets/sounds/poison-pickup.wav",
};

const SOUND_POOL_SIZE = 3;
const SOUND_DEFAULT_VOLUME = 0.65;
const soundTrackPool = {};
const soundPoolCursor = {};

/**
 * Safely ignores rejected audio playback promises caused by browser autoplay restrictions.
 * @returns {void}
 */
const ignoreAudioPlayError = () => {};

/**
 * Resolves the configured audio asset path for a collectible pickup kind.
 * @param {string} kind - Collected item kind ("coin" or "poison").
 * @returns {string} Relative WAV asset path or empty string.
 */
const getCollectSoundPath = (kind) => {
  if (SOUND_ASSET_PATHS[kind]) {
    return SOUND_ASSET_PATHS[kind];
  }
  return "";
};

/**
 * Resolves effective SFX volume from appSettings or falls back to default gain.
 * @returns {number} Effective SFX volume in [0, 1].
 */
const getEffectiveSfxVolume = () => {
  if (typeof getSfxVolumeRatio === "function") {
    return getSfxVolumeRatio();
  }
  return SOUND_DEFAULT_VOLUME;
};

/**
 * Creates a preloaded Audio voice configured with current effective SFX volume.
 * @param {string} path - Relative path to the sound effect asset.
 * @returns {HTMLAudioElement} Configured HTMLAudioElement instance.
 */
const createAudioVoice = (path) => {
  const audio = new Audio(path);
  audio.preload = "auto";
  audio.volume = getEffectiveSfxVolume();
  return audio;
};

/**
 * Populates a 3-voice round-robin Audio pool for the specified asset path once.
 * @param {string} path - Relative path to the sound effect asset.
 * @returns {Array<HTMLAudioElement>} Preloaded Audio voice array or empty array.
 */
const ensureAudioPool = (path) => {
  if (!path || typeof Audio !== "function") {
    return [];
  }
  if (!soundTrackPool[path]) {
    const pool = [];
    for (let i = 0; i < SOUND_POOL_SIZE; i++) {
      pool.push(createAudioVoice(path));
    }
    soundTrackPool[path] = pool;
    soundPoolCursor[path] = 0;
  }
  return soundTrackPool[path];
};

/**
 * Advances the round-robin cursor and returns the next available Audio voice for overlap.
 * @param {string} path - Relative path to the sound effect asset.
 * @returns {HTMLAudioElement|null} Next pooled voice or null when Audio is unavailable.
 */
const getNextAudioVoice = (path) => {
  const pool = ensureAudioPool(path);
  if (pool.length === 0) {
    return null;
  }
  const idx = soundPoolCursor[path] % pool.length;
  soundPoolCursor[path] = (idx + 1) % pool.length;
  return pool[idx];
};

/**
 * Preloads all registered collectible WAV sound pools on game initialization.
 * @returns {void}
 */
const preloadCollectSounds = () => {
  const keys = Object.keys(SOUND_ASSET_PATHS);
  for (let i = 0; i < keys.length; i++) {
    ensureAudioPool(SOUND_ASSET_PATHS[keys[i]]);
  }
};

/**
 * Synchronizes the live volume property on all pooled collectible SFX Audio voices.
 * @returns {void}
 */
const syncSfxPoolVolumes = () => {
  const vol = getEffectiveSfxVolume();
  const keys = Object.keys(soundTrackPool);
  for (let i = 0; i < keys.length; i++) {
    const pool = soundTrackPool[keys[i]];
    for (let j = 0; j < pool.length; j++) {
      pool[j].volume = vol;
    }
  }
};

/**
 * Plays the next pooled voice of a collectible pickup sound effect if SFX gain > 0.
 * @param {string} kind - Collected item kind ("coin" or "poison").
 * @returns {void}
 */
const playCollectSound = (kind) => {
  const vol = getEffectiveSfxVolume();
  if (vol <= 0) { return; }
  const voice = getNextAudioVoice(getCollectSoundPath(kind));
  if (!voice) { return; }
  voice.volume = vol;
  voice.currentTime = 0;
  const playPromise = voice.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(ignoreAudioPlayError);
  }
};
