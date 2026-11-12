var H5PPresave = H5PPresave || {};

/**
 * Unwrap a range entry when the editor nests fields under overallFeedback.
 * @param {object} entry
 * @return {object}
 */
function flattenFeedbackRange(entry) {
  entry = entry || {};
  if (entry.overallFeedback && typeof entry.overallFeedback === 'object') {
    return entry.overallFeedback;
  }
  return entry;
}

/**
 * Collect score ranges from legacy array, nested group, or numeric-key object.
 * @param {object|Array} overallFeedback
 * @return {Array}
 */
function collectFeedbackRanges(overallFeedback) {
  var ranges = [];
  var key, i;

  if (!overallFeedback) { return ranges; }

  if (Array.isArray(overallFeedback)) {
    for (i = 0; i < overallFeedback.length; i++) {
      ranges.push(flattenFeedbackRange(overallFeedback[i]));
    }
    return ranges;
  }

  if (Array.isArray(overallFeedback.overallFeedback) && overallFeedback.overallFeedback.length > 0) {
    for (i = 0; i < overallFeedback.overallFeedback.length; i++) {
      ranges.push(flattenFeedbackRange(overallFeedback.overallFeedback[i]));
    }
  }
  else {
    for (key in overallFeedback) {
      if (Object.prototype.hasOwnProperty.call(overallFeedback, key) && /^\d+$/.test(key)) {
        ranges.push(flattenFeedbackRange(overallFeedback[key]));
      }
    }
  }

  return ranges;
}

/**
 * Migrate legacy parameters that upgrades.js could not process (patch-level
 * migrations under 1.0.x are ignored by the H5P core upgrade runner).
 * Every step is idempotent.
 *
 * @param {Object} p – full content parameters
 */
function migrateLegacyParameters(p) {
  if (!p) { return; }

  /* ── Patch 2: taskDescription → instructions ── */
  if (p.taskDescription && !p.instructions) {
    p.instructions = {
      enabled: true,
      text: p.taskDescription,
      displayMode: 'both',
      introButtonLabel: 'Start',
      tabButtonLabel: 'Instructions',
      tabButtonLabelOpen: 'Hide',
      startCollapsed: true
    };
    delete p.taskDescription;
  }

  /* ── Patch 2: media → context.media ── */
  if (p.media && p.media.type && !p.context) {
    var lib = p.media.type;
    if (lib && lib.library && lib.library.indexOf('H5P.Image') === 0) {
      p.context = {
        media: {
          type: lib,
          disableImageZooming: p.media.disableImageZooming || false
        }
      };
    }
    delete p.media;
  }

  /* ── Patch 2: l10n → UI ── */
  if (p.l10n && !p.UI) {
    p.UI = {
      checkAnswerButton: p.l10n.checkAnswer,
      submitAnswerButton: p.l10n.submitAnswer,
      tryAgainButton: p.l10n.tryAgain,
      showSolutionButton: p.l10n.showSolution,
      scoreBarLabel: 'You got :num out of :total points',
      feedbackPopupCloseLabel: 'Close',
      showFeedbackButtonLabel: 'Show feedback',
      up: p.l10n.up,
      down: p.l10n.down,
      disabled: p.l10n.disabled
    };
    delete p.l10n;
  }

  /* ── Patch 2: overallFeedback array → object with popup colours ── */
  var of = p.overallFeedback;
  if (Array.isArray(of)) {
    p.overallFeedback = {
      popupBackgroundColor: '#ffffff',
      feedbackTextColor: '#333333',
      feedbackBodyFontSize: 1,
      feedbackCloseIconSize: 1.2,
      overallFeedback: of
    };
    of = p.overallFeedback;
  }
  else if (of && typeof of === 'object' && !of.popupBackgroundColor) {
    of.popupBackgroundColor = '#ffffff';
    if (!of.feedbackTextColor) { of.feedbackTextColor = '#333333'; }
    if (of.feedbackBodyFontSize == null) { of.feedbackBodyFontSize = 1; }
    if (of.feedbackCloseIconSize == null) { of.feedbackCloseIconSize = 1.2; }
  }

  /* ── Patch 3: normalize ranges saved as numeric object keys ── */
  of = p.overallFeedback;
  if (of) {
    var ranges = collectFeedbackRanges(of);
    var key;
    p.overallFeedback = {
      popupBackgroundColor: of.popupBackgroundColor || '#ffffff',
      feedbackTextColor: of.feedbackTextColor || '#333333',
      feedbackBodyFontSize: of.feedbackBodyFontSize == null ? 1 : of.feedbackBodyFontSize,
      feedbackCloseIconSize: of.feedbackCloseIconSize == null ? 1.2 : of.feedbackCloseIconSize,
      overallFeedback: ranges
    };
    for (key in p.overallFeedback) {
      if (/^\d+$/.test(key)) { delete p.overallFeedback[key]; }
    }
  }

  /* ── Patch 4: behaviour.showScorePoints default + ensure appearance ── */
  if (p.behaviour && p.behaviour.showScorePoints === undefined) {
    p.behaviour.showScorePoints = false;
  }
  if (!p.appearance || typeof p.appearance !== 'object') {
    p.appearance = {};
  }

  var appearance = p.appearance;

  /* ── Patch 28: move active colours from paragraphInteraction to paragraphColors ── */
  var interaction = appearance.paragraphInteraction || {};
  var paragraphs = appearance.paragraphColors || {};
  var activeKeys = ['activeBackground', 'activeTextColor', 'activeBorderColor'];
  var ai;
  for (ai = 0; ai < activeKeys.length; ai++) {
    var ak = activeKeys[ai];
    if ((paragraphs[ak] === undefined || paragraphs[ak] === null || paragraphs[ak] === '') &&
        interaction[ak] !== undefined && interaction[ak] !== null && interaction[ak] !== '') {
      paragraphs[ak] = interaction[ak];
    }
    if (Object.prototype.hasOwnProperty.call(interaction, ak)) {
      delete interaction[ak];
    }
  }
  appearance.paragraphColors = paragraphs;
  appearance.paragraphInteraction = interaction;

  /* ── Patch 29: nest paragraphColors by state (normal/hover/active) ── */
  var isInvisibleColor = function (color) {
    if (color === undefined || color === null || color === '') { return true; }
    var v = String(color).trim().toLowerCase();
    if (v === 'transparent') { return true; }
    return /^rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*0(?:\.0+)?\s*\)$/i.test(v);
  };
  var pickValue = function () {
    for (var vi = 0; vi < arguments.length; vi++) {
      if (arguments[vi] !== undefined && arguments[vi] !== null && arguments[vi] !== '') { return arguments[vi]; }
    }
    return undefined;
  };
  var migrateBorder = function (state, legacyColor, defaultUseBorder, defaultColor) {
    if (state.useBorder === true || state.useBorder === false) {
      /* already migrated */
    }
    else if (!isInvisibleColor(state.borderColor)) {
      state.useBorder = true;
    }
    else if (legacyColor !== undefined && legacyColor !== null && legacyColor !== '') {
      state.useBorder = !isInvisibleColor(legacyColor);
      state.borderColor = isInvisibleColor(legacyColor) ? defaultColor : legacyColor;
    }
    else {
      state.useBorder = defaultUseBorder;
      state.borderColor = defaultColor;
    }
    if (state.useBorder && (!state.borderColor || isInvisibleColor(state.borderColor))) {
      state.borderColor = defaultColor;
    }
    if (!state.borderColor) { state.borderColor = defaultColor; }
    return state;
  };
  var hasNestedState = function (group, name) {
    var s = group && group[name];
    return !!(s && typeof s === 'object' && (
      s.background !== undefined || s.useGradientBackground !== undefined ||
      s.gradientBackground !== undefined || s.text !== undefined ||
      s.useBorder !== undefined || s.borderColor !== undefined
    ));
  };

  paragraphs = appearance.paragraphColors || {};
  interaction = appearance.paragraphInteraction || {};

  if (!hasNestedState(paragraphs, 'normal')) {
    var next = {};
    if (paragraphs.borderRadius !== undefined) { next.borderRadius = paragraphs.borderRadius; }

    next.normal = {
      useGradientBackground: paragraphs.useGradientBackground,
      background: paragraphs.background,
      gradientBackground: paragraphs.gradientBackground,
      text: paragraphs.text
    };
    next.normal = migrateBorder(next.normal, paragraphs.borderColor, false, '#999999');

    if (hasNestedState(paragraphs, 'hover')) {
      next.hover = paragraphs.hover;
    }
    else {
      next.hover = {
        useGradientBackground: paragraphs.useHoverGradientBackground,
        background: paragraphs.hoverBackground,
        gradientBackground: paragraphs.hoverGradientBackground,
        text: paragraphs.hoverText
      };
    }
    next.hover = migrateBorder(next.hover || {}, paragraphs.hoverBorderColor, false, '#999999');

    if (hasNestedState(paragraphs, 'active')) {
      next.active = paragraphs.active;
    }
    else {
      next.active = {
        useGradientBackground: paragraphs.useActiveGradientBackground,
        background: pickValue(paragraphs.activeBackground, interaction.activeBackground),
        gradientBackground: paragraphs.activeGradientBackground,
        text: pickValue(paragraphs.activeTextColor, interaction.activeTextColor)
      };
    }
    next.active = migrateBorder(
      next.active || {},
      pickValue(paragraphs.activeBorderColor, interaction.activeBorderColor),
      true, '#0825ff'
    );

    var legacyFlatKeys = [
      'useGradientBackground', 'background', 'gradientBackground', 'text',
      'useHoverGradientBackground', 'hoverBackground', 'hoverGradientBackground', 'hoverText',
      'borderColor', 'hoverBorderColor',
      'activeBackground', 'activeTextColor', 'activeBorderColor',
      'useActiveGradientBackground', 'activeGradientBackground',
      'useBorder', 'useHoverBorder', 'useActiveBorder'
    ];
    for (ai = 0; ai < legacyFlatKeys.length; ai++) {
      if (Object.prototype.hasOwnProperty.call(paragraphs, legacyFlatKeys[ai])) {
        delete paragraphs[legacyFlatKeys[ai]];
      }
    }
    for (ai = 0; ai < activeKeys.length; ai++) {
      if (Object.prototype.hasOwnProperty.call(interaction, activeKeys[ai])) {
        delete interaction[activeKeys[ai]];
      }
    }

    appearance.paragraphColors = next;
    appearance.paragraphInteraction = interaction;
  }

  /* ── Patch 32: textColors string → { context } ── */
  if (appearance.textColors !== undefined) {
    if (typeof appearance.textColors === 'string') {
      appearance.textColors = { context: appearance.textColors };
    }
  }

  /* ── Patch 33: textColors → textStyle ── */
  if (appearance.textColors && !appearance.textStyle) {
    var legacy = appearance.textColors;
    var parseEmNumber = function (value, fallback) {
      if (value === undefined || value === null || value === '') { return fallback; }
      if (typeof value === 'number' && !isNaN(value)) { return value; }
      var parsed = parseFloat(String(value).replace(/em/gi, '').trim());
      return isNaN(parsed) ? fallback : parsed;
    };
    var style = {};
    if (typeof legacy === 'string' && legacy !== '') {
      style.contextColor = legacy;
    }
    else if (legacy && typeof legacy === 'object') {
      style.paragraphFontSize = legacy.paragraphFontSize;
      style.contextColor = legacy.contextColor || legacy.context;
      style.contextFontSize = legacy.contextFontSize;
    }
    style.paragraphFontSize = parseEmNumber(style.paragraphFontSize, 1);
    style.contextFontSize = parseEmNumber(style.contextFontSize, 1);
    style.contextColor = (style.contextColor && String(style.contextColor).trim()) || '#555555';
    if (style.context) { delete style.context; }
    appearance.textStyle = style;
    delete appearance.textColors;
  }
}

/**
 * Resolve the presave logic for Sort the Paragraphs (CFRD).
 *
 * Max score matches the player:
 * - scoringMode "positions" → number of paragraphs
 * - scoringMode "transitions" → number of paragraphs − 1
 *
 * @param {object} content
 * @param {function} finished
 * @constructor
 */
H5PPresave['H5P.SortParagraphsCFRD'] = function (content, finished) {
  var presave = H5PEditor.Presave;
  var paragraphs;
  var score = 0;
  var scoringMode = 'positions';

  migrateLegacyParameters(content);

  if (isContentInvalid()) {
    throw new presave.exceptions.InvalidContentSemanticsException(
      'Invalid Sort Paragraphs Error'
    );
  }

  paragraphs = content.paragraphs.filter(function (paragraph) {
    return typeof paragraph === 'string' && paragraph.trim().length > 0;
  });

  if (
    presave.checkNestedRequirements(content, 'content.behaviour.scoringMode') &&
    content.behaviour.scoringMode
  ) {
    scoringMode = content.behaviour.scoringMode;
  }

  if (scoringMode === 'transitions') {
    score = Math.max(paragraphs.length - 1, 0);
  }
  else {
    score = paragraphs.length;
  }

  presave.validateScore(score);

  finished({ maxScore: score });

  /**
   * Check if required parameters are present.
   * @return {boolean}
   */
  function isContentInvalid() {
    return !presave.checkNestedRequirements(content, 'content.paragraphs') ||
      !Array.isArray(content.paragraphs) ||
      content.paragraphs.length === 0;
  }
};
