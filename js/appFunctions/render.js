/**
 * Writes plain text safely into a target DOM element via innerText to prevent XSS.
 * @param {string} elementId - Target DOM element ID.
 * @param {string} textValue - Plain text value to assign.
 * @returns {void}
 */
const renderTextById = (elementId, textValue) => {
  const el = document.getElementById(elementId);
  const val = String(textValue);
  if (el && el.innerText !== val) { el.innerText = val; }
};
/**
 * Sets an HTML or ARIA attribute safely on a target DOM element only when changed.
 * @param {string} elementId - Target DOM element ID.
 * @param {string} attrName - Attribute name.
 * @param {string} attrValue - Attribute value.
 * @returns {void}
 */
const renderAttrById = (elementId, attrName, attrValue) => {
  const el = document.getElementById(elementId);
  const val = String(attrValue);
  if (!el || typeof el.setAttribute !== "function") { return; }
  if (typeof el.getAttribute !== "function" || el.getAttribute(attrName) !== val) { el.setAttribute(attrName, val); }
};
/**
 * Formats a non-negative integer deterministically with thousand commas (e.g. 1,450).
 * @param {number} num - Non-negative integer.
 * @returns {string} Formatted number string.
 */
const formatScoreNumber = (num) => {
  const raw = String(Math.max(0, Math.round(num || 0)));
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    if (i > 0 && (raw.length - i) % 3 === 0) { out += ","; }
    out += raw[i];
  }
  return out;
};
/**
 * Updates the stroke-dashoffset of a concentric SVG vitality arc.
 * @param {string} arcId - SVG path DOM ID.
 * @param {number} percent - Fill percentage in [0, 100].
 * @param {number} arcLen - Total quarter-circle arc length in SVG units.
 * @returns {void}
 */
const renderSvgArcDom = (arcId, percent, arcLen) => {
  const el = document.getElementById(arcId);
  if (!el || !el.style) { return; }
  const clamped = Math.max(0, Math.min(100, percent));
  el.style.strokeDasharray = arcLen.toFixed(2);
  el.style.strokeDashoffset = (arcLen * (1 - clamped / 100)).toFixed(2);
};
/**
 * Updates the width and ARIA value of a horizontal CSS progress bar.
 * @param {string} trackId - Outer progressbar ID.
 * @param {string} fillId - Inner fill bar ID.
 * @param {number} clampedPercent - Clamped percentage value in [0, 100].
 * @returns {void}
 */
const renderBarFillDom = (trackId, fillId, clampedPercent) => {
  const fill = document.getElementById(fillId);
  if (fill && fill.style) { fill.style.width = clampedPercent + "%"; }
  renderAttrById(trackId, "aria-valuenow", String(clampedPercent));
};
/**
 * Sets the vertical dark-to-light fill of a circular status orb and its ARIA value.
 * @param {string} orbId - Progressbar container ID.
 * @param {string} veilId - Dark upper veil span ID.
 * @param {string} fillId - Bright lower fill span ID.
 * @param {number} percent - Fill percentage in [0, 100].
 * @returns {void}
 */
const renderOrbFillDom = (orbId, veilId, fillId, percent) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const veil = document.getElementById(veilId); const fill = document.getElementById(fillId);
  if (veil && veil.style) { veil.style.height = (100 - clamped) + "%"; }
  if (fill && fill.style) { fill.style.height = clamped + "%"; }
  renderAttrById(orbId, "aria-valuenow", String(clamped));
};
/**
 * Updates the desktop and mobile top-left medallion HP rings with <=25% warning pulse.
 * @param {number} percent - Health percentage in [0, 100].
 * @returns {void}
 */
const renderHealthBarDom = (percent) => {
  renderSvgArcDom("hud-arc-hp", percent, 263.89); renderAttrById("hud-hp-meter", "aria-valuenow", String(percent));
  renderSvgArcDom("mob-hp-arc", percent, 263.89); renderAttrById("mob-hp-bar", "aria-valuenow", String(percent));
  if (typeof setElementClassStateDom === "function") {
    setElementClassStateDom("hud-hp-meter", "mob-orb--critical", percent > 0 && percent <= 25); setElementClassStateDom("mob-hp-bar", "mob-orb--critical", percent > 0 && percent <= 25);
  }
};
/**
 * Updates the horizontal mint stamina bars below the desktop and mobile medallions.
 * @param {number} percent - Stamina percentage in [0, 100].
 * @returns {void}
 */
const renderStaminaBarDom = (percent) => {
  renderBarFillDom("hud-stamina-meter", "hud-arc-stamina", percent);
  renderBarFillDom("mob-stamina-bar", "mob-stamina-fill", percent);
};
/**
 * Updates the dark-to-light EXP fill in the Roman level orb on desktop and mobile.
 * @param {number} percent - EXP progress percentage in [0, 100].
 * @returns {void}
 */
const renderExpOrbDom = (percent) => {
  renderOrbFillDom("hud-exp-bar", "hud-exp-veil", "hud-exp-fill", percent);
  renderOrbFillDom("mob-exp-bar", "mob-exp-veil", "mob-exp-fill", percent);
};
/**
 * Updates the high-contrast inner counter inside the coin orb on desktop and mobile.
 * @param {string} kind - Currency kind ("coin" or "poison").
 * @param {number} count - Current unbounded counter value.
 * @returns {void}
 */
const renderCurrencyCountDom = (kind, count) => {
  if (kind === "coin") { renderTextById("hud-coin-count", String(count)); renderTextById("mob-coin-count", String(count)); }
};
/**
 * Updates a volume range slider and its percentage label in the pause menu.
 * @param {string} sliderId - Range input DOM ID.
 * @param {string} percentId - Percentage span DOM ID.
 * @param {number} percent - Clamped percentage value in [0, 100].
 * @returns {void}
 */
const renderSliderValueDom = (sliderId, percentId, percent) => {
  const slider = document.getElementById(sliderId);
  if (slider) { slider.value = String(percent); }
  renderTextById(percentId, percent + "%");
};
/**
 * Updates Roman level, bubble fill orb, score, skill badges, projectile button, and cooldowns.
 * @param {Character} char - Active player character.
 * @param {string} roman - Roman numeral level ("I" to "X").
 * @returns {void}
 */
const renderCombatHudDom = (char, roman) => {
  renderCornerVitalsDom(char, roman);
  renderSkillBadgesDom(char.skillPoints);
  renderRangeModeVisualDom(char.activeRangeMode, char.poisonAmmo, computeCanCycleProjectile(char));
  renderSkillCooldownVisualDom("dash", char.dashCooldownSec, CombatConfig.getDashCooldownSec(char.level));
  renderSkillCooldownVisualDom("range", char.rangeCooldownSec, CombatConfig.getRangeCooldownSec(char.level, char.activeRangeMode));
  renderSkillCooldownVisualDom("slap", char.finSlapCooldownSec, CombatConfig.getFinSlapCooldownSec(char.level));
};
/**
 * Checks whether at least 1 poison charge or an alternate projectile mode is ready to cycle.
 * @param {Character} char - Active player character.
 * @returns {boolean} True when the pulsing cycle hint should be visible.
 */
const computeCanCycleProjectile = (char) => {
  if (!char) { return false; }
  if (char.isRangeModeUnlocked("POISON") && (char.poisonAmmo >= 1 || char.poisonBottles >= 1)) { return true; }
  return char.isRangeModeUnlocked("DEATHLY") || char.activeRangeMode !== "STUN";
};
/**
 * Syncs the Roman numeral, bubble armor fill orb (dark to light), and compact score.
 * @param {Character} char - Active player character.
 * @param {string} roman - Roman numeral level ("I" to "X").
 * @returns {void}
 */
const renderCornerVitalsDom = (char, roman) => {
  const armorPct = Math.round((char.bubbleArmor / Math.max(1, char.maxBubbleArmor)) * 100);
  const scoreTxt = formatScoreNumber(char.score || 0);
  const safeRoman = roman || PlayerHud.toRomanLevel(char.level);
  renderTextById("hud-roman-level", safeRoman); renderTextById("mob-roman-level", safeRoman);
  renderTextById("hud-score-val", scoreTxt); renderTextById("mob-score-val", scoreTxt);
  renderAttrById("hud-armor-group", "aria-valuenow", String(armorPct));
  renderAttrById("mob-armor-row", "aria-valuenow", String(armorPct));
};
/**
 * Updates the compact +N badges on the upgrade icon orbs and the hub tab label.
 * @param {number} points - Available skill points.
 * @returns {void}
 */
const renderSkillBadgesDom = (points) => {
  const hasPts = points > 0;
  renderTextById("hud-skill-badge", "+" + points); renderTextById("mob-skill-badge", "+" + points);
  if (typeof setElementVisibilityDom === "function") { setElementVisibilityDom("hud-skill-badge", hasPts); setElementVisibilityDom("mob-skill-badge", hasPts); }
  let tabSuffix = "";
  if (hasPts) { tabSuffix = " (+" + points + ")"; }
  renderTextById("hub-tab-skill-label", "SKILL UPGRADES" + tabSuffix);
};
/**
 * Updates the boss HUD (centered name, bubble armor layer over red HP, timer, and +15,000 bonus).
 * @param {Object} state - Normalized view state from BossHud.buildViewState.
 * @returns {void}
 */
const renderBossHudDom = (state) => {
  toggleBossHudVisibilityDom(state.active);
  renderTextById("boss-hud-name", state.name);
  renderBarFillDom("boss-hp-track", "boss-hp-fill", state.hpPct);
  const ghost = document.getElementById("boss-ghost-fill"); const armor = document.getElementById("boss-armor-fill");
  if (ghost && ghost.style) { ghost.style.width = state.ghostPct + "%"; }
  if (armor && armor.style) { armor.style.width = (state.armorPct || 0) + "%"; }
  renderTextById("boss-timer-text", state.timerText);
  renderTextById("hud-boss-bonus-val", "+" + formatScoreNumber(state.bonus));
  applyBossStatusIconsDom(state.poisonActive, state.stunActive, state.hasArmor);
};
/**
 * Toggles the boss HUD section, 30% menu dimming, and debug button state.
 * @param {boolean} active - True during an active boss fight or preview.
 * @returns {void}
 */
const toggleBossHudVisibilityDom = (active) => {
  if (typeof setElementVisibilityDom === "function") { setElementVisibilityDom("boss-hud-section", active); }
  if (typeof setElementClassStateDom === "function") {
    setElementClassStateDom("hud-menu-strip", "hud-focus--dimmed", active);
    setElementClassStateDom("hud-mobile-menus", "hud-focus--dimmed", active);
    setElementClassStateDom("dbg-btn-boss", "debug-btn--active", active);
  }
  let dbgTxt = "BOSS HUD: OFF";
  if (active) { dbgTxt = "BOSS HUD: ON"; }
  renderTextById("dbg-btn-boss", dbgTxt);
};
/**
 * Toggles active glow classes for poison, stun, and the boss bubble armor frame.
 * @param {boolean} poisonActive - True while poison DoT is active on the boss.
 * @param {boolean} stunActive - True while the boss is stunned.
 * @param {boolean} [hasArmor=false] - True while boss bubble armor is > 0.
 * @returns {void}
 */
const applyBossStatusIconsDom = (poisonActive, stunActive, hasArmor = false) => {
  if (typeof setElementClassStateDom !== "function") { return; }
  setElementClassStateDom("boss-icon-poison", "boss-status--active", poisonActive);
  setElementClassStateDom("boss-icon-stun", "boss-status--active", stunActive);
  setElementClassStateDom("boss-hp-track", "boss-hp-track--shielded", Boolean(hasArmor));
};
/**
 * Updates the shared glass hub header and active tab across desktop and mobile.
 * @param {Character} char - Active player character.
 * @param {string} activeTab - Active tab ("market" or "skills").
 * @param {string} roman - Roman numeral level ("I" to "X").
 * @returns {void}
 */
const renderHubHeaderDom = (char, activeTab, roman) => {
  renderTextById("hub-roman-badge", roman); renderTextById("hub-score-val", formatScoreNumber(char.score || 0));
  renderTextById("hub-hp-val", Math.round(char.health) + "/" + char.maxHealth);
  renderTextById("hub-armor-val", Math.round(char.bubbleArmor) + "/" + char.maxBubbleArmor);
  renderTextById("hub-coins-val", String(char.coins)); renderTextById("hub-bottles-val", String(char.poisonBottles));
  if (typeof setElementClassStateDom === "function") {
    setElementClassStateDom("hub-tab-market", "hub-tab--active", activeTab === "market");
    setElementClassStateDom("hub-tab-skills", "hub-tab--active", activeTab === "skills");
    setElementClassStateDom("hub-columns", "hub-columns--skills", activeTab === "skills");
  }
  renderAttrById("hub-tab-market", "aria-selected", String(activeTab === "market"));
  renderAttrById("hub-tab-skills", "aria-selected", String(activeTab === "skills"));
};
/**
 * Renders the 4 marketplace offer cards and status message in the unified glass hub.
 * @param {Character} char - Active player character.
 * @param {Array<Object>} rows - Prepared market row view models.
 * @param {string} statusText - Optional lock or status message.
 * @returns {void}
 */
const renderMarketModalDom = (char, rows, statusText) => {
  renderMarketRowListDom("market-offer-list", rows);
  renderTextById("hub-status-msg", statusText || "");
};
/**
 * Builds the optional ice-cyan bottle purchase button for a marketplace card.
 * @param {Object} row - Prepared market row view model.
 * @returns {string} HTML button string or empty string.
 */
const buildBottleBtnHtml = (row) => {
  if (row.bottleCost <= 0) { return ""; }
  let unit = " BOTTLES";
  if (row.bottleCost === 1) { unit = " BOTTLE"; }
  return setMarketBuyBtnTemplate(row.id, "bottles", row.bottleCost + unit, row.bottleLock);
};
/**
 * Writes all 4 marketplace cards into the DOM using a classic for loop and template.js.
 * @param {string} listId - Target container ID.
 * @param {Array<Object>} rows - Prepared market row view models.
 * @returns {void}
 */
const renderMarketRowListDom = (listId, rows) => {
  const box = document.getElementById(listId);
  if (!box) { return; }
  box.innerHTML = "";
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const cBtn = setMarketBuyBtnTemplate(r.id, "coins", r.coinCost + " COINS", r.coinLock);
    box.innerHTML += setMarketRowTemplate(r, setMarketCardIconTemplate(r.id), setMarketCardSubTemplate(r), cBtn, buildBottleBtnHtml(r));
  }
};
/**
 * Renders the skill meta line, all 3 four-pip skill cards, and status message in the unified hub.
 * @param {Character} char - Active player character.
 * @param {Array<Object>} rows - Prepared skill row view models.
 * @param {string} statusText - Optional lock or status message.
 * @returns {void}
 */
const renderSkillModalDom = (char, rows, statusText) => {
  let ptUnit = " PTS";
  if (char.skillPoints === 1) { ptUnit = " PT"; }
  renderTextById("hub-skill-meta", char.skillPoints + ptUnit + " · SPENT " + char.spentSkillPoints + "/4");
  renderSkillRowListDom("skill-upgrade-list", rows);
  if (statusText) { renderTextById("hub-status-msg", statusText); }
};
/**
 * Writes all 3 skill upgrade cards into the DOM using a classic for loop and template.js.
 * @param {string} listId - Target container ID.
 * @param {Array<Object>} rows - Prepared skill row view models.
 * @returns {void}
 */
const renderSkillRowListDom = (listId, rows) => {
  const box = document.getElementById(listId);
  if (!box) { return; }
  box.innerHTML = "";
  for (let i = 0; i < rows.length; i++) {
    box.innerHTML += setSkillRowTemplate(rows[i], setSkillPipsTemplate(rows[i].tier), setSkillActionBtnTemplate(rows[i].id, rows[i].lock));
  }
};
/**
 * Displays the active projectile bubble on the [E] button, poison badge on POISON, and pulsing cycle hint.
 * @param {string} mode - Active projectile mode ("STUN", "POISON", or "DEATHLY").
 * @param {number} poisonAmmo - Remaining poison ammunition.
 * @param {boolean} [canCycle=false] - True when at least 1 poison charge is available to cycle.
 * @returns {void}
 */
const renderRangeModeVisualDom = (mode, poisonAmmo, canCycle = false) => {
  const isPoison = mode === "POISON";
  let icon = "assets/sharkie/attack/bubble-trap/bubble.png";
  if (isPoison) { icon = "assets/sharkie/attack/bubble-trap/poisoned-bubble.png"; }
  renderAttrById("hud-mode-icon", "src", icon); renderAttrById("hud-touch-mode-icon", "src", icon);
  renderAttrById("hud-skill-range", "aria-label", "Projectile attack: " + mode);
  renderAttrById("hud-touch-range", "aria-label", "Projectile attack: " + mode);
  renderTextById("hud-ammo-badge", String(poisonAmmo)); renderTextById("mob-ammo-badge", String(poisonAmmo));
  if (typeof setElementVisibilityDom === "function") {
    setElementVisibilityDom("hud-ammo-badge", isPoison); setElementVisibilityDom("mob-ammo-badge", isPoison);
    setElementVisibilityDom("hud-shift-hint", Boolean(canCycle)); setElementVisibilityDom("hud-touch-mode", Boolean(canCycle));
  }
  applyRangeModeClassDom("hud-skill-range", mode); applyRangeModeClassDom("hud-touch-range", mode);
};
/**
 * Toggles the active mode border class (Stun, Poison, Deathly) on a projectile button.
 * @param {string} btnId - Target button ID.
 * @param {string} mode - Active range mode.
 * @returns {void}
 */
const applyRangeModeClassDom = (btnId, mode) => {
  if (typeof setElementClassStateDom !== "function") { return; }
  setElementClassStateDom(btnId, "hud-skill-tile--mode-stun", mode === "STUN");
  setElementClassStateDom(btnId, "hud-skill-tile--mode-poison", mode === "POISON");
  setElementClassStateDom(btnId, "hud-skill-tile--mode-deathly", mode === "DEATHLY");
};
/**
 * Visualizes a skill cooldown as a dark-to-light icon loading fill.
 * @param {string} key - Skill key ("dash", "range", or "slap").
 * @param {number} cdSec - Remaining cooldown time in seconds.
 * @param {number} maxSec - Total cooldown duration in seconds.
 * @returns {void}
 */
const renderSkillCooldownVisualDom = (key, cdSec, maxSec) => {
  const ratio = Math.max(0, Math.min(1, cdSec / Math.max(0.01, maxSec)));
  const isCooling = cdSec > 0.01;
  let remPct = 0; let readyPct = 0;
  if (isCooling) { remPct = Math.round(ratio * 100); readyPct = 100 - remPct; }
  applyCooldownFillDom("hud-skill-" + key, "hud-veil-" + key, "hud-fill-" + key, remPct, readyPct, isCooling);
  applyCooldownFillDom("hud-touch-" + key, "hud-touch-veil-" + key, "hud-touch-fill-" + key, remPct, readyPct, isCooling);
};
/**
 * Sets veil height, ready fill height, and cooling class on a single skill icon tile.
 * @param {string} tileId - Button DOM ID.
 * @param {string} veilId - Dark cooldown veil DOM ID.
 * @param {string} fillId - Bright ready fill DOM ID.
 * @param {number} remPct - Remaining dark percentage (0 to 100).
 * @param {number} readyPct - Ready light percentage (0 to 100).
 * @param {boolean} isCooling - True while the cooldown is actively running.
 * @returns {void}
 */
const applyCooldownFillDom = (tileId, veilId, fillId, remPct, readyPct, isCooling) => {
  const veil = document.getElementById(veilId); const fill = document.getElementById(fillId);
  if (veil && veil.style) { veil.style.height = remPct + "%"; } if (fill && fill.style) { fill.style.height = readyPct + "%"; }
  if (typeof setElementClassStateDom === "function") { setElementClassStateDom(tileId, "hud-skill-tile--cooling", isCooling); }
};
/**
 * Moves the neutral touch joystick knob and toggles the active red touch glow.
 * @param {number} dxPx - Horizontal offset in CSS pixels.
 * @param {number} dyPx - Vertical offset in CSS pixels.
 * @param {boolean} active - True while the thumb touches or drags the joystick.
 * @returns {void}
 */
const renderJoystickKnobDom = (dxPx, dyPx, active) => {
  const knob = document.getElementById("hud-joystick-knob");
  const next = "translate(" + dxPx.toFixed(1) + "px, " + dyPx.toFixed(1) + "px)";
  if (knob && knob.style && knob.style.transform !== next) { knob.style.transform = next; }
  if (typeof setElementClassStateDom === "function") { setElementClassStateDom("hud-touch-joystick", "hud-joystick--active", active); }
};
/**
 * Renders MAIN/ALT key rows in the Controls sub-menu and syncs HUD key badges.
 * @param {string|null} listening - Active rebind ID ("action:slot") or null.
 * @returns {void}
 */
const renderKeyBindingsDom = (listening) => {
  const list = document.getElementById("pause-keybind-list");
  if (list) { list.innerHTML = ""; for (let i = 0; i < KEY_BINDING_ACTIONS.length; i++) { const it = KEY_BINDING_ACTIONS[i]; list.innerHTML += setKeyBindingRowTemplate(it.label, setKeyBindingSlotBtnTemplate(it.id, "main", it.label, formatKeyCodeLabel(getKeyBindingCode(it.id, "main")), listening === it.id + ":main"), setKeyBindingSlotBtnTemplate(it.id, "alt", it.label, formatKeyCodeLabel(getKeyBindingCode(it.id, "alt")), listening === it.id + ":alt")); } }
  renderTextById("hud-key-slap", formatKeyCodeLabel(getKeyBindingCode("finSlap", "main"))); renderTextById("hud-key-dash", formatKeyCodeLabel(getKeyBindingCode("dash", "main"))); renderTextById("hud-key-range", formatKeyCodeLabel(getKeyBindingCode("range", "main"))); renderTextById("hud-key-cycle", formatKeyCodeLabel(getKeyBindingCode("cycleMode", "main")));
};
