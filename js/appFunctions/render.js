/**
 * Writes plain text XSS-safely into a target DOM element via innerText.
 * @param {string} elementId - Target DOM element ID.
 * @param {string} textValue - Plain text content to assign.
 * @returns {void}
 */
const renderTextById = (elementId, textValue) => {
  const el = document.getElementById(elementId);
  if (el) {
    el.innerText = String(textValue);
  }
};

/**
 * Sets an HTML or ARIA attribute XSS-safely on a target DOM element.
 * @param {string} elementId - Target DOM element ID.
 * @param {string} attrName - Attribute name to update.
 * @param {string} attrValue - Attribute string value.
 * @returns {void}
 */
const renderAttrById = (elementId, attrName, attrValue) => {
  const el = document.getElementById(elementId);
  if (el && typeof el.setAttribute === "function") {
    el.setAttribute(attrName, String(attrValue));
  }
};

/**
 * Renders the purple life status-bar sprite and ARIA progress value for a discrete step.
 * @param {number} step - Discrete health step (0, 20, 40, 60, 80, or 100).
 * @returns {void}
 */
const renderHealthBarDom = (step) => {
  const path = setHealthSpritePathTemplate(step);
  renderAttrById("hud-health-img", "src", path);
  renderAttrById("hud-health-bar", "aria-valuenow", String(step));
};

/**
 * Renders fill width and ARIA progress value on a CSS progressbar track.
 * @param {string} trackId - Outer progressbar track DOM ID.
 * @param {string} fillId - Inner colored fill bar DOM ID.
 * @param {number} clampedPercent - Clamped integer percentage in [0, 100].
 * @returns {void}
 */
const renderBarFillDom = (trackId, fillId, clampedPercent) => {
  const fill = document.getElementById(fillId);
  if (fill && fill.style) {
    fill.style.width = clampedPercent + "%";
  }
  renderAttrById(trackId, "aria-valuenow", String(clampedPercent));
};

/**
 * Renders a range slider value and its matching percentage readout label.
 * @param {string} sliderId - Range input DOM ID.
 * @param {string} percentId - Percentage text span DOM ID.
 * @param {number} percent - Clamped integer percentage in [0, 100].
 * @returns {void}
 */
const renderSliderValueDom = (sliderId, percentId, percent) => {
  const slider = document.getElementById(sliderId);
  if (slider) {
    slider.value = String(percent);
  }
  renderTextById(percentId, percent + "%");
};

/**
 * Rendert das komplette MARKET-Modal (Header-Zähler, Armor-Balken, 4 Angebotszeilen, Status).
 * @param {Character} char - Aktiver Spieler.
 * @param {Array<Object>} rows - Aufbereitete Markt-Zeilenmodelle.
 * @param {string} statusText - Optionaler englischer Sperr- oder Statustext.
 * @returns {void}
 */
const renderMarketModalDom = (char, rows, statusText) => {
  renderTextById("market-coins-readout", "COINS: " + char.coins);
  renderTextById("market-bottles-readout", "BOTTLES: " + char.poisonBottles);
  renderTextById("market-armor-readout", "ARMOR: " + char.bubbleArmor + "/" + char.maxBubbleArmor);
  const pct = Math.round((char.bubbleArmor / Math.max(1, char.maxBubbleArmor)) * 100);
  renderBarFillDom("market-armor-track", "market-armor-fill", pct);
  renderMarketRowListDom("market-offer-list", rows);
  renderTextById("market-status-msg", statusText || "");
};

/**
 * Erzeugt optional den Royal-Blue-Flaschen-Kaufbutton für eine Markt-Angebotszeile.
 * @param {Object} row - Aufbereitetes Markt-Zeilenmodell.
 * @returns {string} HTML-Button-String oder leerer String.
 */
const buildBottleBtnHtml = (row) => {
  if (row.bottleCost <= 0) { return ""; }
  let unit = " BOTTLES";
  if (row.bottleCost === 1) { unit = " BOTTLE"; }
  return setMarketBuyBtnTemplate(row.id, "bottles", row.bottleCost + unit, row.bottleLock);
};

/**
 * Schreibt alle Markt-Angebotszeilen per klassischer for-Schleife aus template.js ins DOM.
 * @param {string} listId - Container-DOM-ID.
 * @param {Array<Object>} rows - Aufbereitete Markt-Zeilenmodelle.
 * @returns {void}
 */
const renderMarketRowListDom = (listId, rows) => {
  const box = document.getElementById(listId);
  if (!box) { return; }
  box.innerHTML = "";
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const cBtn = setMarketBuyBtnTemplate(r.id, "coins", r.coinCost + " COINS", r.coinLock);
    box.innerHTML += setMarketRowTemplate(r, cBtn, buildBottleBtnHtml(r));
  }
};

/**
 * Rendert das komplette SKILL-UPGRADE-Modal (Header-Werte, 3 Pip-Zeilen, Status).
 * @param {Character} char - Aktiver Spieler.
 * @param {Array<Object>} rows - Aufbereitete Skill-Zeilenmodelle.
 * @param {string} statusText - Optionaler englischer Sperr- oder Statustext.
 * @returns {void}
 */
const renderSkillModalDom = (char, rows, statusText) => {
  renderTextById("skill-level-readout", "LEVEL: " + char.level);
  renderTextById("skill-points-readout", "SKILL POINTS: " + char.skillPoints);
  renderTextById("skill-spent-readout", "SPENT: " + char.spentSkillPoints + "/4");
  renderSkillRowListDom("skill-upgrade-list", rows);
  renderTextById("skill-status-msg", statusText || "");
};

/**
 * Schreibt alle 3 Skill-Upgrade-Zeilen per klassischer for-Schleife aus template.js ins DOM.
 * @param {string} listId - Container-DOM-ID.
 * @param {Array<Object>} rows - Aufbereitete Skill-Zeilenmodelle.
 * @returns {void}
 */
const renderSkillRowListDom = (listId, rows) => {
  const box = document.getElementById(listId);
  if (!box) { return; }
  box.innerHTML = "";
  for (let i = 0; i < rows.length; i++) {
    const pips = setSkillPipsTemplate(rows[i].tier);
    const btn = setSkillActionBtnTemplate(rows[i].id, rows[i].lock);
    box.innerHTML += setSkillRowTemplate(rows[i], pips, btn);
  }
};

/**
 * Aktualisiert Level-Badge, Bubble-Armor-Wert, Modus-Status und Cooldown-Ladebalken XSS-sicher.
 * @param {Character} char - Aktiver Spieler.
 * @returns {void}
 */
const renderCombatHudDom = (char) => {
  renderTextById("hud-level-badge", "LVL " + char.level);
  renderTextById("hud-armour-value", char.bubbleArmor + "/" + char.maxBubbleArmor);
  renderRangeModeVisualDom(char.activeRangeMode, char.poisonAmmo);
  const dashMax = CombatConfig.getDashCooldownSec(char.level);
  const rangeMax = CombatConfig.getRangeCooldownSec(char.level, char.activeRangeMode);
  const slapMax = CombatConfig.getFinSlapCooldownSec(char.level);
  renderSkillCooldownVisualDom("dash", char.dashCooldownSec, dashMax);
  renderSkillCooldownVisualDom("range", char.rangeCooldownSec, rangeMax);
  renderSkillCooldownVisualDom("slap", char.finSlapCooldownSec, slapMax);
};

/**
 * Aktualisiert Projektil-Icon (Stun/Poison/Deathly), Rahmenfarbe und Screenreader-Label.
 * @param {string} mode - Aktive Projektil-Art ("STUN", "POISON" oder "DEATHLY").
 * @param {number} poisonAmmo - Verbleibende Gift-Munition.
 * @returns {void}
 */
const renderRangeModeVisualDom = (mode, poisonAmmo) => {
  let label = "Switch projectile type: " + mode;
  let icon = "assets/sharkie/attack/bubble-trap/bubble.png";
  if (mode === "POISON") {
    label = "Switch projectile type: POISON (" + poisonAmmo + ")";
    icon = "assets/sharkie/attack/bubble-trap/poisoned-bubble.png";
  }
  renderAttrById("hud-mode-icon", "src", icon);
  renderAttrById("hud-touch-mode-icon", "src", icon);
  renderAttrById("hud-skill-mode", "aria-label", label);
  renderAttrById("hud-touch-mode", "aria-label", label);
  applyRangeModeClassDom("hud-skill-mode", mode);
  applyRangeModeClassDom("hud-touch-mode", mode);
};

/**
 * Schaltet die aktive Modus-Rahmenklasse (Stun, Poison, Deathly) auf einem Skill-Button um.
 * @param {string} btnId - Ziel-Button-ID.
 * @param {string} mode - Aktiver Range-Modus.
 * @returns {void}
 */
const applyRangeModeClassDom = (btnId, mode) => {
  if (typeof setElementClassStateDom !== "function") { return; }
  setElementClassStateDom(btnId, "hud-skill-tile--mode-stun", mode === "STUN");
  setElementClassStateDom(btnId, "hud-skill-tile--mode-poison", mode === "POISON");
  setElementClassStateDom(btnId, "hud-skill-tile--mode-deathly", mode === "DEATHLY");
};

/**
 * Visualisiert den Skill-Cooldown als von leicht dunkel nach hell gefülltes Icon-Loading.
 * @param {string} key - Skill-Schlüssel ("dash", "range" oder "slap").
 * @param {number} cdSec - Verbleibende Cooldown-Zeit in Sekunden.
 * @param {number} maxSec - Gesamtdauer des Cooldowns in Sekunden.
 * @returns {void}
 */
const renderSkillCooldownVisualDom = (key, cdSec, maxSec) => {
  const ratio = Math.max(0, Math.min(1, cdSec / Math.max(0.01, maxSec)));
  const isCooling = cdSec > 0.01;
  let remPct = 0;
  let readyPct = 0;
  if (isCooling) {
    remPct = Math.round(ratio * 100);
    readyPct = 100 - remPct;
  }
  applyCooldownFillDom("hud-skill-" + key, "hud-veil-" + key, "hud-fill-" + key, remPct, readyPct, isCooling);
  applyCooldownFillDom("hud-touch-" + key, "hud-touch-veil-" + key, "hud-touch-fill-" + key, remPct, readyPct, isCooling);
};

/**
 * Setzt Schleier-Höhe, Ladefüllung und Cooling-Klasse für ein einzelnes Skill-Icon-Element.
 * @param {string} tileId - Button-DOM-ID.
 * @param {string} veilId - Dunkler Cooldown-Schleier DOM-ID.
 * @param {string} fillId - Helle Ladefüllung DOM-ID.
 * @param {number} remPct - Verbleibender dunkler Anteil in Prozent (0 bis 100).
 * @param {number} readyPct - Bereits geladener heller Anteil in Prozent (0 bis 100).
 * @param {boolean} isCooling - True solange der Cooldown aktiv läuft.
 * @returns {void}
 */
const applyCooldownFillDom = (tileId, veilId, fillId, remPct, readyPct, isCooling) => {
  const veil = document.getElementById(veilId);
  const fill = document.getElementById(fillId);
  if (veil && veil.style) { veil.style.height = remPct + "%"; }
  if (fill && fill.style) { fill.style.height = readyPct + "%"; }
  if (typeof setElementClassStateDom === "function") {
    setElementClassStateDom(tileId, "hud-skill-tile--cooling", isCooling);
  }
};
