/**
 * Central catalog of Sharky's 4 music tracks, 31 pooled SFX asset paths, cooldowns, and synth fallbacks.
 */
class AudioCatalog {
  static LIGHT_MUSIC_PATH = "assets/sounds/coral-reef-light-loop.mp3";
  static BOSS_MUSIC_PATH = "assets/sounds/mosasaurus-boss-fight-loop.mp3";
  static STAGE2_MUSIC_PATH = "assets/sounds/dark-abyss-stage2-loop.mp3";
  static BOSS2_MUSIC_PATH = "assets/sounds/stage2-boss-fight-loop.mp3";
  static MUSIC_PATHS = {
    stage1: AudioCatalog.LIGHT_MUSIC_PATH,
    boss1: AudioCatalog.BOSS_MUSIC_PATH,
    stage2: AudioCatalog.STAGE2_MUSIC_PATH,
    boss2: AudioCatalog.BOSS2_MUSIC_PATH,
  };
  static COOLDOWNS = {
    barrier: 240,
    sand: 320,
    surface: 380,
    creature: 260,
  };
  static SOUND_PATHS = {
    coin: "assets/sounds/coin-pickup.wav",
    poison: "assets/sounds/poison-pickup.wav",
    barrier: "assets/sounds/barrier-hit.wav",
    barrierCrack: "assets/sounds/barrier-crack.wav",
    barrierCollapse: "assets/sounds/barrier-collapse.wav",
    sand: "assets/sounds/sand-touch.wav",
    surface: "assets/sounds/ocean-breach-splash.mp3",
    creatureBump: "assets/sounds/creature-bump.wav",
    creatureElectro: "assets/sounds/creature-electro.wav",
    creaturePoison: "assets/sounds/creature-poison.wav",
    dash: "assets/sounds/shark-dash-whoosh.mp3",
    finSlap: "assets/sounds/underwater-tail-fin-whip-slap.wav",
    shoot: "assets/sounds/bubble-cannon-shoot.mp3",
    poisonShoot: "assets/sounds/toxic-acid-bubble-launch.wav",
    eat: "assets/sounds/shark-bite-gulp.mp3",
    armorHit: "assets/sounds/bubble-shield-bounce.wav",
    bubblePop: "assets/sounds/bubble-shield-break.wav",
    enemyStun: "assets/sounds/underwater-dizzy-stun-chime.mp3",
    enemyDeath: "assets/sounds/sea-creature-defeat-sfx.mp3",
    levelUp: "assets/sounds/underwater-level-up-fanfare.wav",
    evolution: "assets/sounds/shark-evolution-power-up.wav",
    sharkyDeath: "assets/sounds/underwater-game-over-sfx.mp3",
    buy: "assets/sounds/underwater-shop-purchase-sfx.mp3",
    upgrade: "assets/sounds/underwater-glass-powerup-chime.mp3",
    modeSwitch: "assets/sounds/underwater-glass-toggle-click.mp3",
    mosaRoar: "assets/sounds/mosasaurus-roar.wav",
    mosaBite: "assets/sounds/mosasaurus-bite.wav",
    mosaDevour: "assets/sounds/mosasaurus-devour.wav",
    mosaSonar: "assets/sounds/mosasaurus-sonar.wav",
    mosaHurt: "assets/sounds/mosasaurus-hurt.wav",
    mosaDeath: "assets/sounds/mosasaurus-death.wav",
  };

  /**
   * Returns all four unique looping music track paths for preloading and Stage 5 tracking.
   * @returns {Array<string>} Ordered list of music track asset paths.
   */
  static getAllMusicPaths() {
    return [
      AudioCatalog.LIGHT_MUSIC_PATH,
      AudioCatalog.BOSS_MUSIC_PATH,
      AudioCatalog.STAGE2_MUSIC_PATH,
      AudioCatalog.BOSS2_MUSIC_PATH,
    ];
  }

  /**
   * Resolves a music channel key ("stage1", "boss1", "stage2", "boss2") to its asset path.
   * @param {string} key - Named music channel key.
   * @returns {string} Relative audio asset path defaulting to Stage 1 reef music.
   */
  static resolveMusicPath(key) {
    return AudioCatalog.MUSIC_PATHS[key] || AudioCatalog.LIGHT_MUSIC_PATH;
  }

  /**
   * Returns a shallow copy of all 31 registered SFX asset paths for AudioManager preloading.
   * @returns {Object<string, string>} Sound key to relative audio asset path map.
   */
  static createSoundPaths() {
    return Object.assign({}, AudioCatalog.SOUND_PATHS);
  }

  /**
   * Returns deterministic fallback Web Audio synthesis specs for Mosasaurus Boss SFX.
   * @param {string} kind - Mosasaurus sound key ("mosaRoar", "mosaBite", "mosaDevour", "mosaSonar", "mosaHurt", or "mosaDeath").
   * @returns {{f0: number, f1: number, dur: number, type: string}} Deterministic oscillator specification.
   */
  static getBossSynthSpec(kind) {
    if (kind === "mosaRoar") { return { f0: 145, f1: 48, dur: 0.42, type: "sawtooth" }; }
    if (kind === "mosaBite") { return { f0: 230, f1: 62, dur: 0.16, type: "sawtooth" }; }
    if (kind === "mosaDevour") { return { f0: 195, f1: 54, dur: 0.48, type: "sawtooth" }; }
    if (kind === "mosaSonar") { return { f0: 920, f1: 680, dur: 0.36, type: "sine" }; }
    if (kind === "mosaHurt") { return { f0: 185, f1: 82, dur: 0.22, type: "triangle" }; }
    return { f0: 135, f1: 36, dur: 0.52, type: "sawtooth" };
  }

  /**
   * Returns deterministic fallback Web Audio synthesis parameters when HTMLAudio is unavailable.
   * @param {string} kind - Sound key (e.g. "finSlap", "shoot", "eat", "levelUp", "bubblePop", "buy").
   * @returns {{f0: number, f1: number, dur: number, type: string}} Deterministic oscillator specification.
   */
  static getSynthSpec(kind) {
    if (kind && kind.indexOf("mosa") === 0) { return AudioCatalog.getBossSynthSpec(kind); }
    if (kind === "barrierCrack") { return { f0: 260, f1: 68, dur: 0.24, type: "sawtooth" }; }
    if (kind === "barrierCollapse") { return { f0: 155, f1: 34, dur: 0.44, type: "sawtooth" }; }
    if (kind === "finSlap") { return { f0: 210, f1: 75, dur: 0.11, type: "triangle" }; }
    if (kind === "shoot") { return { f0: 520, f1: 780, dur: 0.12, type: "sine" }; }
    if (kind === "eat") { return { f0: 280, f1: 560, dur: 0.14, type: "sine" }; }
    if (kind === "levelUp") { return { f0: 440, f1: 880, dur: 0.32, type: "triangle" }; }
    if (kind === "bubblePop") { return { f0: 660, f1: 140, dur: 0.14, type: "sine" }; }
    if (kind === "buy") { return { f0: 587, f1: 880, dur: 0.16, type: "sine" }; }
    return { f0: 494, f1: 740, dur: 0.18, type: "triangle" };
  }
}
