/**
 * Builds the normalized default application settings data template.
 * @returns {{hapticsEnabled: boolean, cameraKickEnabled: boolean, musicEnabled: boolean, musicVolume: number, sfxEnabled: boolean, sfxVolume: number}} Default settings object.
 */
const setDefaultSettingsTemplate = () => {
  let template;
  template = {
    hapticsEnabled: true,
    cameraKickEnabled: true,
    musicEnabled: true,
    musicVolume: 50,
    sfxEnabled: true,
    sfxVolume: 65,
  };
  return template;
};

/**
 * Builds the purple life status-bar sprite path template for a discrete 20-percent step.
 * @param {number} step - Discrete health step (0, 20, 40, 60, 80, or 100).
 * @returns {string} Relative PNG asset path for the health bar sprite.
 */
const setHealthSpritePathTemplate = (step) => {
  let template;
  template = "assets/hud/status-bars/purple/life/" + step + ".png";
  return template;
};
