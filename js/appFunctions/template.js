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

/**
 * Erzeugt den HTML-Kaufbutton für eine Markt-Zeile (Gold CTA, Royal Blue oder Crimson Lock).
 * @param {string} id - Angebots-ID.
 * @param {string} currency - Zahlungsmittel ("coins" oder "bottles").
 * @param {string} label - Englischer Button-Text.
 * @param {string} lock - Sperrgrund oder leerer String.
 * @returns {string} WCAG-konformer HTML-Button-String.
 */
const setMarketBuyBtnTemplate = (id, currency, label, lock) => {
  let template;
  if (lock) {
    template = `<button type="button" class="market-btn market-btn--locked" aria-disabled="true" onclick="buyMarketItem('${id}', '${currency}')">${lock}</button>`;
  } else if (currency === "bottles") {
    template = `<button type="button" class="market-btn market-btn--blue" onclick="buyMarketItem('${id}', 'bottles')">${label}</button>`;
  } else {
    template = `<button type="button" class="market-btn market-btn--gold" onclick="buyMarketItem('${id}', 'coins')">${label}</button>`;
  }
  return template;
};

/**
 * Erzeugt eine vollständige Markt-Angebotszeile mit englischem Label und 1–2 Kaufbuttons.
 * @param {Object} row - Zeilen-Ansichtsmodell aus MarketPopup.
 * @param {string} coinBtnHtml - Vorgefertigter Coin-Button-HTML-String.
 * @param {string} bottleBtnHtml - Optionaler Bottle-Button-HTML-String.
 * @returns {string} HTML-Zeilen-Template für das MARKET-Modal.
 */
const setMarketRowTemplate = (row, coinBtnHtml, bottleBtnHtml) => {
  let template;
  template = `<div class="modal-offer-row"><span class="modal-offer-label">${row.label}</span><div class="modal-offer-actions">${coinBtnHtml}${bottleBtnHtml}</div></div>`;
  return template;
};

/**
 * Erzeugt die 4 Fortschritts-Pips (0 bis 4 gefüllt) für eine Skill-Upgrade-Zeile ohne Schleifen.
 * @param {number} tier - Aktuelle Ausbaustufe (0 bis 4).
 * @returns {string} HTML-Container mit 4 Pip-Indikatoren.
 */
const setSkillPipsTemplate = (tier) => {
  let template;
  if (tier >= 4) { template = `<div class="skill-pips" aria-label="Tier 4 of 4"><span class="skill-pip skill-pip--on"></span><span class="skill-pip skill-pip--on"></span><span class="skill-pip skill-pip--on"></span><span class="skill-pip skill-pip--on"></span></div>`; }
  else if (tier === 3) { template = `<div class="skill-pips" aria-label="Tier 3 of 4"><span class="skill-pip skill-pip--on"></span><span class="skill-pip skill-pip--on"></span><span class="skill-pip skill-pip--on"></span><span class="skill-pip"></span></div>`; }
  else if (tier === 2) { template = `<div class="skill-pips" aria-label="Tier 2 of 4"><span class="skill-pip skill-pip--on"></span><span class="skill-pip skill-pip--on"></span><span class="skill-pip"></span><span class="skill-pip"></span></div>`; }
  else if (tier === 1) { template = `<div class="skill-pips" aria-label="Tier 1 of 4"><span class="skill-pip skill-pip--on"></span><span class="skill-pip"></span><span class="skill-pip"></span><span class="skill-pip"></span></div>`; }
  else { template = `<div class="skill-pips" aria-label="Tier 0 of 4"><span class="skill-pip"></span><span class="skill-pip"></span><span class="skill-pip"></span><span class="skill-pip"></span></div>`; }
  return template;
};

/**
 * Erzeugt den Aktions-Button (+1 SKILL oder Crimson Lock) einer Skill-Upgrade-Zeile.
 * @param {string} id - Spezialisierungs-ID.
 * @param {string} lock - Sperrgrund ("0 POINTS", "MAX TIER") oder leerer String.
 * @returns {string} HTML-Button-Template.
 */
const setSkillActionBtnTemplate = (id, lock) => {
  let template;
  if (lock) {
    template = `<button type="button" class="market-btn market-btn--locked" aria-disabled="true" onclick="spendSkillUpgrade('${id}')">${lock}</button>`;
  } else {
    template = `<button type="button" class="market-btn market-btn--gold" onclick="spendSkillUpgrade('${id}')">+1 SKILL</button>`;
  }
  return template;
};

/**
 * Erzeugt eine vollständige Spezialisierungszeile im SKILL-UPGRADE-Modal.
 * @param {Object} row - Zeilen-Ansichtsmodell aus SkillUpgradePopup.
 * @param {string} pipsHtml - Vorgefertigtes 4-Pip-HTML-Template.
 * @param {string} btnHtml - Vorgefertigtes Button-HTML-Template.
 * @returns {string} HTML-Zeilen-Template für das SKILL-UPGRADE-Modal.
 */
const setSkillRowTemplate = (row, pipsHtml, btnHtml) => {
  let template;
  template = `<div class="modal-offer-row"><span class="modal-offer-label">${row.label}</span><div class="modal-offer-actions">${pipsHtml}${btnHtml}</div></div>`;
  return template;
};
