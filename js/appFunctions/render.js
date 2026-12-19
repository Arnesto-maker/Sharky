/**
 * Schreibt reinen Text XSS-sicher über innerText in ein Ziel-DOM-Element.
 * @param {string} elementId - Ziel-DOM-ID.
 * @param {string} textValue - Zuzuweisender Klartext.
 * @returns {void}
 */
const renderTextById = (elementId, textValue) => {
  const el = document.getElementById(elementId);
  if (el) { el.innerText = String(textValue); }
};
/**
 * Setzt ein HTML- oder ARIA-Attribut XSS-sicher auf einem Ziel-DOM-Element.
 * @param {string} elementId - Ziel-DOM-ID.
 * @param {string} attrName - Attributname.
 * @param {string} attrValue - Attributwert.
 * @returns {void}
 */
const renderAttrById = (elementId, attrName, attrValue) => {
  const el = document.getElementById(elementId);
  if (el && typeof el.setAttribute === "function") { el.setAttribute(attrName, String(attrValue)); }
};
/**
 * Formatiert eine ganze Zahl deterministisch mit Tausender-Kommas (z. B. 1,450).
 * @param {number} num - Nicht-negative Ganzzahl.
 * @returns {string} Formatierter Zahlenstring.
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
 * Aktualisiert den stroke-dashoffset eines konzentrischen SVG-Vitalitätsbogens.
 * @param {string} arcId - SVG-Path-DOM-ID.
 * @param {number} percent - Füllstand in Prozent [0, 100].
 * @param {number} arcLen - Gesamtlänge des Viertelkreisbogens in SVG-Einheiten.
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
 * Aktualisiert Breite und ARIA-Wert eines horizontalen CSS-Fortschrittsbalkens.
 * @param {string} trackId - Äußere Progressbar-ID.
 * @param {string} fillId - Innere Füllbalken-ID.
 * @param {number} clampedPercent - Geklemmter Prozentwert [0, 100].
 * @returns {void}
 */
const renderBarFillDom = (trackId, fillId, clampedPercent) => {
  const fill = document.getElementById(fillId);
  if (fill && fill.style) { fill.style.width = clampedPercent + "%"; }
  renderAttrById(trackId, "aria-valuenow", String(clampedPercent));
};
/**
 * Setzt die vertikale Dunkel-zu-Hell-Füllung eines runden Status-Orbs inklusive ARIA-Wert.
 * @param {string} orbId - Progressbar-Container-ID.
 * @param {string} veilId - Dunkler oberer Schleier-Span.
 * @param {string} fillId - Helle untere Füllungs-Span.
 * @param {number} percent - Füllstand in Prozent [0, 100].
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
 * Aktualisiert Lila-HP-Bogen (Desktop) und Meshy-Herz-Füll-Orb inkl. <=25%-Warnpuls (Mobile).
 * @param {number} percent - Lebensenergie in Prozent [0, 100].
 * @returns {void}
 */
const renderHealthBarDom = (percent) => {
  renderSvgArcDom("hud-arc-hp", percent, 336.15);
  renderAttrById("hud-hp-meter", "aria-valuenow", String(percent));
  renderOrbFillDom("mob-hp-bar", "mob-hp-veil", "mob-hp-fill", percent);
  if (typeof setElementClassStateDom === "function") { setElementClassStateDom("mob-hp-bar", "mob-orb--critical", percent > 0 && percent <= 25); }
};
/**
 * Aktualisiert Mint-Stamina-Bogen (Desktop) und Meshy-Stamina-Füll-Orb (Mobile).
 * @param {number} percent - Ausdauer in Prozent [0, 100].
 * @returns {void}
 */
const renderStaminaBarDom = (percent) => {
  renderSvgArcDom("hud-arc-stamina", percent, 292.17);
  renderAttrById("hud-stamina-meter", "aria-valuenow", String(percent));
  renderOrbFillDom("mob-stamina-bar", "mob-stamina-veil", "mob-stamina-fill", percent);
};
/**
 * Aktualisiert die Dunkel-zu-Hell-EXP-Füllung im römischen Stufen-Orb auf Desktop und Mobile.
 * @param {number} percent - EXP-Fortschritt in Prozent [0, 100].
 * @returns {void}
 */
const renderExpOrbDom = (percent) => {
  renderOrbFillDom("hud-exp-bar", "hud-exp-veil", "hud-exp-fill", percent);
  renderOrbFillDom("mob-exp-bar", "mob-exp-veil", "mob-exp-fill", percent);
};
/**
 * Aktualisiert die kontrastreiche Innen-Zahl im Coin-Orb auf Desktop und Mobile.
 * @param {string} kind - Währungsart ("coin" oder "poison").
 * @param {number} count - Aktueller Zählerstand ohne Max-Limit.
 * @returns {void}
 */
const renderCurrencyCountDom = (kind, count) => {
  if (kind === "coin") { renderTextById("hud-coin-count", String(count)); renderTextById("mob-coin-count", String(count)); }
};
/**
 * Aktualisiert einen Lautstärke-Regler samt Prozentanzeige im Pause-Menü.
 * @param {string} sliderId - Range-Input-DOM-ID.
 * @param {string} percentId - Prozent-Span-DOM-ID.
 * @param {number} percent - Geklemmter Prozentwert [0, 100].
 * @returns {void}
 */
const renderSliderValueDom = (sliderId, percentId, percent) => {
  const slider = document.getElementById(sliderId);
  if (slider) { slider.value = String(percent); }
  renderTextById(percentId, percent + "%");
};
/**
 * Aktualisiert Römische Stufe, Bubble-Füll-Orb, Score, Skill-Badges, Projektil-Button & Cooldowns.
 * @param {Character} char - Aktiver Spieler.
 * @param {string} roman - Römische Stufe ("I" bis "X").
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
 * Prüft, ob mindestens 1 Poison-Ladung bzw. ein alternativer Projektil-Modus zum Wechseln bereitsteht.
 * @param {Character} char - Aktiver Spieler.
 * @returns {boolean} True wenn der pulsierende () Wechsel-Hinweis sichtbar sein soll.
 */
const computeCanCycleProjectile = (char) => {
  if (!char) { return false; }
  if (char.isRangeModeUnlocked("POISON") && (char.poisonAmmo >= 1 || char.poisonBottles >= 1)) { return true; }
  return char.isRangeModeUnlocked("DEATHLY") || char.activeRangeMode !== "STUN";
};
/**
 * Synchronisiert Römische Ziffer, Bubble-Armor-Füll-Orb (dunkel -> hell) und kompakten Score.
 * @param {Character} char - Aktiver Spieler.
 * @param {string} roman - Römische Stufe ("I" bis "X").
 * @returns {void}
 */
const renderCornerVitalsDom = (char, roman) => {
  const armorPct = Math.round((char.bubbleArmor / Math.max(1, char.maxBubbleArmor)) * 100);
  const scoreTxt = formatScoreNumber(char.score || 0);
  const safeRoman = roman || PlayerHud.toRomanLevel(char.level);
  renderTextById("hud-roman-level", safeRoman); renderTextById("mob-roman-level", safeRoman);
  renderTextById("hud-score-val", scoreTxt); renderTextById("mob-score-val", scoreTxt);
  renderOrbFillDom("hud-armor-group", "hud-armor-veil", "hud-armor-fill", armorPct);
  renderOrbFillDom("mob-armor-row", "mob-armor-veil", "mob-armor-fill", armorPct);
};
/**
 * Aktualisiert die kompakten +N-Badges an den reinen Upgrade-Icon-Orbs sowie den Hub-Tab.
 * @param {number} points - Verfügbare Skillpunkte.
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
 * Aktualisiert Boss-HUD (zentrierter Name, Bubble-Armor-Layer über Rot-HP, Timer & +15.000 Bonus).
 * @param {Object} state - Normierter Zustand aus BossHud.buildViewState.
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
 * Schaltet Boss-Sektion, 30-%-Menü-Dimming und Debug-Button um.
 * @param {boolean} active - True während eines aktiven Bosskampfs bzw. der Vorschau.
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
 * Schaltet die aktiven Glow-Klassen für Poison, Stun und den Boss-Bubble-Armor-Rahmen.
 * @param {boolean} poisonActive - True solange Gift-DoT auf dem Boss aktiv ist.
 * @param {boolean} stunActive - True solange der Boss betäubt ist.
 * @param {boolean} [hasArmor=false] - True solange Boss-Bubble-Armor > 0 ist.
 * @returns {void}
 */
const applyBossStatusIconsDom = (poisonActive, stunActive, hasArmor = false) => {
  if (typeof setElementClassStateDom !== "function") { return; }
  setElementClassStateDom("boss-icon-poison", "boss-status--active", poisonActive);
  setElementClassStateDom("boss-icon-stun", "boss-status--active", stunActive);
  setElementClassStateDom("boss-hp-track", "boss-hp-track--shielded", Boolean(hasArmor));
};
/**
 * Aktualisiert den gemeinsamen Glass-Hub-Header und den aktiven Tab (Desktop & Mobile).
 * @param {Character} char - Aktiver Spieler.
 * @param {string} activeTab - Aktiver Tab ("market" oder "skills").
 * @param {string} roman - Römische Stufe ("I" bis "X").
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
 * Rendert die 4 Marketplace-Angebotskarten und die Statusmeldung im Unified Glass-Hub.
 * @param {Character} char - Aktiver Spieler.
 * @param {Array<Object>} rows - Aufbereitete Markt-Zeilenmodelle.
 * @param {string} statusText - Optionaler Sperr- oder Statustext.
 * @returns {void}
 */
const renderMarketModalDom = (char, rows, statusText) => {
  renderMarketRowListDom("market-offer-list", rows);
  renderTextById("hub-status-msg", statusText || "");
};
/**
 * Erzeugt optional den Ice-Cyan-Flaschen-Kaufbutton für eine Marketplace-Karte.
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
 * Schreibt alle 4 Marketplace-Karten per klassischer for-Schleife aus template.js ins DOM.
 * @param {string} listId - Ziel-Container-ID.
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
    box.innerHTML += setMarketRowTemplate(r, setMarketCardIconTemplate(r.id), setMarketCardSubTemplate(r), cBtn, buildBottleBtnHtml(r));
  }
};
/**
 * Rendert Skill-Meta-Zeile, alle 3 4-Pip-Skill-Karten und Statusmeldung im Unified Hub.
 * @param {Character} char - Aktiver Spieler.
 * @param {Array<Object>} rows - Aufbereitete Skill-Zeilenmodelle.
 * @param {string} statusText - Optionaler Sperr- oder Statustext.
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
 * Schreibt alle 3 Skill-Upgrade-Karten per klassischer for-Schleife aus template.js ins DOM.
 * @param {string} listId - Ziel-Container-ID.
 * @param {Array<Object>} rows - Aufbereitete Skill-Zeilenmodelle.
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
 * Zeigt direkt die aktive Projektil-Blase am [E]-Button, Poison-Badge bei POISON & pulsierendes ().
 * @param {string} mode - Aktive Projektil-Art ("STUN", "POISON" oder "DEATHLY").
 * @param {number} poisonAmmo - Verbleibende Gift-Munition.
 * @param {boolean} [canCycle=false] - True wenn mindestens 1 Poison-Ladung zum Wechseln bereitsteht.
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
 * Schaltet die aktive Modus-Rahmenklasse (Stun, Poison, Deathly) auf einem Projektil-Button um.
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
 * Visualisiert den Skill-Cooldown als von dunkel nach hell gefülltes Icon-Loading.
 * @param {string} key - Skill-Schlüssel ("dash", "range" oder "slap").
 * @param {number} cdSec - Verbleibende Cooldown-Zeit in Sekunden.
 * @param {number} maxSec - Gesamtdauer des Cooldowns in Sekunden.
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
  const veil = document.getElementById(veilId); const fill = document.getElementById(fillId);
  if (veil && veil.style) { veil.style.height = remPct + "%"; }
  if (fill && fill.style) { fill.style.height = readyPct + "%"; }
  if (typeof setElementClassStateDom === "function") { setElementClassStateDom(tileId, "hud-skill-tile--cooling", isCooling); }
};
/**
 * Bewegt den neutralen Touch-Joystick-Knopf und aktiviert das rote Touch-Leuchten.
 * @param {number} dxPx - Horizontaler Versatz in CSS-Pixeln.
 * @param {number} dyPx - Vertikaler Versatz in CSS-Pixeln.
 * @param {boolean} active - True während der Daumen den Joystick berührt/zieht.
 * @returns {void}
 */
const renderJoystickKnobDom = (dxPx, dyPx, active) => {
  const knob = document.getElementById("hud-joystick-knob");
  if (knob && knob.style) { knob.style.transform = "translate(" + dxPx.toFixed(1) + "px, " + dyPx.toFixed(1) + "px)"; }
  if (typeof setElementClassStateDom === "function") { setElementClassStateDom("hud-touch-joystick", "hud-joystick--active", active); }
};
