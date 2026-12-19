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
 * Erzeugt den Kaufbutton für eine Markt-Karte (Gold CTA, Ice-Cyan Bottle CTA oder Slate-Lock).
 * @param {string} id - Angebots-ID.
 * @param {string} currency - Zahlungsmittel ("coins" oder "bottles").
 * @param {string} label - Englischer Button-Text.
 * @param {string} lock - Sperrgrund oder leerer String.
 * @returns {string} WCAG-konformer HTML-Button-String.
 */
const setMarketBuyBtnTemplate = (id, currency, label, lock) => {
  let template;
  if (lock) {
    template = `<button type="button" class="market-btn market-btn--locked" aria-disabled="true" onclick="buyMarketItem('${id}', '${currency}')"><span class="btn-lock-glyph" aria-hidden="true">&#128274;</span><span>${label}</span></button>`;
  } else if (currency === "bottles") {
    template = `<button type="button" class="market-btn market-btn--cyan" onclick="buyMarketItem('${id}', 'bottles')">${label}</button>`;
  } else {
    template = `<button type="button" class="market-btn market-btn--gold" onclick="buyMarketItem('${id}', 'coins')">${label}</button>`;
  }
  return template;
};

/**
 * Liefert das passende SVG-Icon-Template für eine Marketplace-Angebotskarte.
 * @param {string} id - Angebots-ID aus MarketPopup.
 * @returns {string} Kompaktes inline SVG-Icon.
 */
const setMarketCardIconTemplate = (id) => {
  let template;
  if (id === "small_armor") {
    template = `<svg class="hub-card-svg hub-card-svg--cyan" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L4 5v6c0 5.5 3.4 10.6 8 12 4.6-1.4 8-6.5 8-12V5l-8-3z"/></svg>`;
  } else if (id === "large_armor") {
    template = `<svg class="hub-card-svg hub-card-svg--cyan" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L3 5v6c0 5.8 3.8 11 9 12.5 5.2-1.5 9-6.7 9-12.5V5l-9-3zm0 4.2l5 1.7v3.6c0 3.6-2.1 6.9-5 8-2.9-1.1-5-4.4-5-8V7.9l5-1.7z"/></svg>`;
  } else if (id === "poison_ammo") {
    template = `<svg class="hub-card-svg hub-card-svg--purple" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v2l-1 1v4.2l4.8 7.6A2 2 0 0 1 17.1 21H6.9a2 2 0 0 1-1.7-3.2L10 10.2V6L9 5V3z"/></svg>`;
  } else {
    template = `<svg class="hub-card-svg hub-card-svg--purple" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 2h4v3l4.5 7.5A5.5 5.5 0 0 1 13.8 21h-3.6a5.5 5.5 0 0 1-4.7-8.5L10 5V2zm2 9.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"/></svg>`;
  }
  return template;
};

/**
 * Liefert die prägnante englische Effekt-Unterzeile einer Marketplace-Karte.
 * @param {Object} row - Zeilen-Ansichtsmodell aus MarketPopup.
 * @returns {string} Unterzeile für die Angebotskarte.
 */
const setMarketCardSubTemplate = (row) => {
  let template;
  if (row.id === "small_armor") { template = "+25 BUBBLE ARMOR"; }
  else if (row.id === "large_armor") { template = "+50 BUBBLE ARMOR"; }
  else if (row.id === "poison_ammo") { template = "+3 POISON PROJECTILES"; }
  else { template = "+1s POISON DURATION [" + (row.tier || 0) + "/3]"; }
  return template;
};

/**
 * Erzeugt eine moderne Glass-Marketplace-Karte mit Icon, Effektzeile und 1–2 Währungsbuttons.
 * @param {Object} row - Zeilen-Ansichtsmodell aus MarketPopup.
 * @param {string} iconHtml - Vorgefertigtes SVG-Icon-Template.
 * @param {string} subText - Englische Effekt-Unterzeile.
 * @param {string} coinBtnHtml - Vorgefertigter Gold-Coin-Button.
 * @param {string} bottleBtnHtml - Optionaler Ice-Cyan-Bottle-Button.
 * @returns {string} HTML-Karten-Template für den Marketplace.
 */
const setMarketRowTemplate = (row, iconHtml, subText, coinBtnHtml, bottleBtnHtml) => {
  let template;
  template = `<article class="hub-market-card"><div class="hub-card-head">${iconHtml}<div class="hub-card-titles"><span class="hub-card-title">${row.label}</span><span class="hub-card-sub">${subText}</span></div></div><div class="hub-card-actions">${coinBtnHtml}${bottleBtnHtml}</div></article>`;
  return template;
};

/**
 * Erzeugt die 4 Fortschritts-Pips (0 bis 4 gefüllt) für eine Skill-Upgrade-Karte ohne Schleifen.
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
 * Erzeugt den Aktions-Button (+1 SKILL oder Slate-Lock) einer Skill-Upgrade-Karte.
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
 * Erzeugt eine moderne Skill-Upgrade-Karte mit Titel, 4 Pips und Aktions-Button.
 * @param {Object} row - Zeilen-Ansichtsmodell aus SkillUpgradePopup.
 * @param {string} pipsHtml - Vorgefertigtes 4-Pip-HTML-Template.
 * @param {string} btnHtml - Vorgefertigtes Button-HTML-Template.
 * @returns {string} HTML-Karten-Template für Skill Upgrades.
 */
const setSkillRowTemplate = (row, pipsHtml, btnHtml) => {
  let template;
  template = `<article class="hub-skill-card"><div class="hub-skill-info"><span class="hub-card-title">${row.label}</span>${pipsHtml}</div>${btnHtml}</article>`;
  return template;
};
