/**
 * Returns the normalized default key bindings template (main & alt) for all 10 actions.
 * @returns {Object} Default key codes with main and alt slots each.
 */
const setDefaultKeyBindingsTemplate = () => {
  let template;
  template = {
    up: { main: "KeyW", alt: "ArrowUp" }, down: { main: "KeyS", alt: "ArrowDown" },
    left: { main: "KeyA", alt: "ArrowLeft" }, right: { main: "KeyD", alt: "ArrowRight" },
    dash: { main: "KeyQ", alt: "" }, finSlap: { main: "Space", alt: "" },
    range: { main: "KeyE", alt: "" }, cycleMode: { main: "ShiftLeft", alt: "ShiftRight" },
    market: { main: "KeyB", alt: "" }, bossStats: { main: "KeyF", alt: "" },
  };
  return template;
};

/**
 * Builds the normalized default application settings data template.
 * @returns {Object} Default settings object including mouseModeEnabled, mouseSensitivity, and keyBindings.
 */
const setDefaultSettingsTemplate = () => {
  let template;
  template = {
    hapticsEnabled: true, cameraKickEnabled: true, bloodVfxEnabled: true, hitZoneFeedbackEnabled: false,
    musicEnabled: true, musicVolume: 50,
    sfxEnabled: true, sfxVolume: 65,
    mouseModeEnabled: false, mouseCursorEnabled: true, mouseSensitivity: 100,
    keyBindings: setDefaultKeyBindingsTemplate(),
  };
  return template;
};

/**
 * Builds the purchase button for a market card (gold CTA, ice-cyan bottle CTA, or slate lock).
 * @param {string} id - Offer ID.
 * @param {string} currency - Payment currency ("coins" or "bottles").
 * @param {string} label - English button label.
 * @param {string} lock - Lock reason or empty string.
 * @returns {string} WCAG-compliant HTML button string.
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
 * Returns the matching SVG icon template for a marketplace offer card.
 * @param {string} id - Offer ID from MarketPopup.
 * @returns {string} Compact inline SVG icon.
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
 * Returns the concise English effect subtitle for a marketplace card.
 * @param {Object} row - Row view model from MarketPopup.
 * @returns {string} Offer card subtitle.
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
 * Builds a modern glass marketplace card with icon, effect line, and 1-2 currency buttons.
 * @param {Object} row - Row view model from MarketPopup.
 * @param {string} iconHtml - Pre-built SVG icon template.
 * @param {string} subText - English effect subtitle.
 * @param {string} coinBtnHtml - Pre-built gold coin button.
 * @param {string} bottleBtnHtml - Optional ice-cyan bottle button.
 * @returns {string} HTML card template for the marketplace.
 */
const setMarketRowTemplate = (row, iconHtml, subText, coinBtnHtml, bottleBtnHtml) => {
  let template;
  template = `<article class="hub-market-card"><div class="hub-card-head">${iconHtml}<div class="hub-card-titles"><span class="hub-card-title">${row.label}</span><span class="hub-card-sub">${subText}</span></div></div><div class="hub-card-actions">${coinBtnHtml}${bottleBtnHtml}</div></article>`;
  return template;
};

/**
 * Builds the 4 progress pips (0 to 4 filled) for a skill upgrade card without loops.
 * @param {number} tier - Current upgrade tier (0 to 4).
 * @returns {string} HTML container with 4 pip indicators.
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
 * Builds the action button (+1 SKILL or slate lock) for a skill upgrade card.
 * @param {string} id - Specialization ID.
 * @param {string} lock - Lock reason ("0 POINTS", "MAX TIER") or empty string.
 * @returns {string} HTML button template.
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
 * Builds a modern skill upgrade card with title, 4 pips, and action button.
 * @param {Object} row - Row view model from SkillUpgradePopup.
 * @param {string} pipsHtml - Pre-built 4-pip HTML template.
 * @param {string} btnHtml - Pre-built button HTML template.
 * @returns {string} HTML card template for skill upgrades.
 */
const setSkillRowTemplate = (row, pipsHtml, btnHtml) => {
  let template;
  template = `<article class="hub-skill-card"><div class="hub-skill-info"><span class="hub-card-title">${row.label}</span>${pipsHtml}</div>${btnHtml}</article>`;
  return template;
};

/**
 * Builds a single rebind button for a MAIN or ALT key slot.
 * @param {string} action - Action key ("up", "dash", etc.).
 * @param {string} slot - Slot key ("main" or "alt").
 * @param {string} label - English action label.
 * @param {string} keyLabel - Formatted key label.
 * @param {boolean} isListening - True while this slot waits for key input.
 * @returns {string} HTML button template.
 */
const setKeyBindingSlotBtnTemplate = (action, slot, label, keyLabel, isListening) => {
  let template;
  if (isListening) {
    template = `<button type="button" id="keybind-btn-${action}-${slot}" class="keybind-btn keybind-btn--listening" aria-label="Press new ${slot} key for ${label}" onclick="startKeyRebind('${action}', '${slot}')">PRESS...</button>`;
  } else {
    template = `<button type="button" id="keybind-btn-${action}-${slot}" class="keybind-btn" aria-label="Change ${slot} key for ${label}: ${keyLabel}" onclick="startKeyRebind('${action}', '${slot}')">${keyLabel}</button>`;
  }
  return template;
};

/**
 * Builds a WCAG-compliant controls row with action label plus MAIN and ALT slots.
 * @param {string} label - English action label.
 * @param {string} mainBtnHtml - Pre-built MAIN button.
 * @param {string} altBtnHtml - Pre-built ALT button.
 * @returns {string} HTML row for the 2-slot controller matrix.
 */
const setKeyBindingRowTemplate = (label, mainBtnHtml, altBtnHtml) => {
  let template;
  template = `<div class="keybind-row"><span class="keybind-label">${label}</span><div class="keybind-slots">${mainBtnHtml}${altBtnHtml}</div></div>`;
  return template;
};
