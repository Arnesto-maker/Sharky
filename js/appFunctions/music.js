const LIGHT_MODE_MUSIC_PATH = "assets/sounds/coral-reef-light-loop.mp3";
const MUSIC_DEFAULT_VOLUME = 0.5;
let backgroundMusicTrack = null;
let backgroundMusicUnlocked = false;

/**
 * Safely ignores rejected audio playback promises caused by browser autoplay restrictions.
 * @returns {void}
 */
const ignoreMusicPlayError = () => {};

/**
 * Resolves effective background music volume from appSettings or falls back to default gain.
 * @returns {number} Effective music volume in [0, 1].
 */
const getEffectiveMusicVolume = () => {
  if (typeof getMusicVolumeRatio === "function") {
    return getMusicVolumeRatio();
  }
  return MUSIC_DEFAULT_VOLUME;
};

/**
 * Creates and caches the looping Light Mode background music HTMLAudioElement once.
 * @returns {HTMLAudioElement|null} Configured looping audio element or null when unsupported.
 */
const ensureLightModeMusic = () => {
  if (typeof Audio !== "function") {
    return null;
  }
  if (!backgroundMusicTrack) {
    backgroundMusicTrack = new Audio(LIGHT_MODE_MUSIC_PATH);
    backgroundMusicTrack.preload = "auto";
    backgroundMusicTrack.loop = true;
    backgroundMusicTrack.volume = getEffectiveMusicVolume();
  }
  return backgroundMusicTrack;
};

/**
 * Starts playback on the looping Light Mode music track safely.
 * @param {HTMLAudioElement} track - Looping background music audio element.
 * @returns {void}
 */
const playMusicTrackSafely = (track) => {
  const playPromise = track.play();
  if (playPromise && typeof playPromise.catch === "function") {
    playPromise.catch(ignoreMusicPlayError);
  }
};

/**
 * Synchronizes live Light Mode music volume and pauses or resumes based on mute state.
 * @returns {void}
 */
const syncBackgroundMusicVolume = () => {
  const track = ensureLightModeMusic();
  if (!track) { return; }
  const vol = getEffectiveMusicVolume();
  track.volume = vol;
  if (vol <= 0) {
    if (typeof track.pause === "function") { track.pause(); }
    return;
  }
  if (backgroundMusicUnlocked && track.paused !== false) {
    playMusicTrackSafely(track);
  }
};

/**
 * Marks user gesture audio unlock and starts Light Mode music when enabled.
 * @returns {void}
 */
const unlockBackgroundMusic = () => {
  backgroundMusicUnlocked = true;
  const track = ensureLightModeMusic();
  if (!track) { return; }
  const vol = getEffectiveMusicVolume();
  track.volume = vol;
  if (vol > 0 && track.paused !== false) {
    playMusicTrackSafely(track);
  }
};

/**
 * Preloads the Light Mode background music track on game initialization.
 * @returns {void}
 */
const initBackgroundMusic = () => {
  ensureLightModeMusic();
};
