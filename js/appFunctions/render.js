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
