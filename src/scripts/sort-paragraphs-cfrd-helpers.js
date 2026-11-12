/**
 * CFRD helpers (instructions, context, play area) — pattern from Multi Choice CFRD.
 */

/**
 * @param {*} value
 * @returns {boolean}
 */
export function isTruthy(value) {
  return value === true || value === 1 || value === '1' || value === 'true';
}

/**
 * @param {object} instance
 * @returns {object|null}
 */
export function getInstructionsOptions(instance) {
  const instructions = instance?.options?.instructions;
  let text;

  if (!instructions || !isTruthy(instructions.enabled)) {
    return null;
  }

  text = (instructions.text === undefined || instructions.text === null) ?
    '' :
    String(instructions.text).trim();

  if (!text) {
    return null;
  }

  return {
    id: instance.contentId || instance.id,
    text: text,
    displayMode: instructions.displayMode || 'both',
    introButtonLabel: instructions.introButtonLabel || 'Start',
    tabButtonLabel: instructions.tabButtonLabel || 'Instructions',
    tabButtonLabelOpen: instructions.tabButtonLabelOpen,
    animation: H5P.jQuery.extend(true, {}, instructions.animation || {}),
    appearance: H5P.jQuery.extend(true, {}, instructions.appearance || {}),
    startCollapsed: instructions.startCollapsed === undefined ?
      true :
      isTruthy(instructions.startCollapsed),
  };
}

/**
 * Embedded instances (Course Presentation, Interactive Video) delegate
 * instructions to the host, which sizes them for the whole activity.
 *
 * @param {object} instance
 * @returns {boolean}
 */
export function isEmbeddedInstance(instance) {
  return !!(instance && typeof instance.isRoot === 'function' && !instance.isRoot());
}

/**
 * @param {object} instance
 * @param {H5P.jQuery} $fallbackContainer
 */
export function scheduleInstructionsAttach(instance, $fallbackContainer) {
  if (isEmbeddedInstance(instance)) {
    return;
  }

  [0, 200, 500].forEach((delay) => {
    setTimeout(() => {
      const instructions = getInstructionsOptions(instance);
      const $target = (instance.$playArea && instance.$playArea.length) ?
        instance.$playArea :
        ((instance.$instructionsTarget && instance.$instructionsTarget.length) ?
          instance.$instructionsTarget :
          ((instance.$container && instance.$container.length) ?
            instance.$container :
            $fallbackContainer));
      let attached;

      if (!instructions || !$target || !$target.length) {
        return;
      }

      if (
        $target.find('.h5p-instructions-root').length ||
        ($target.parent().length && $target.parent().children('.h5p-instructions-root').length)
      ) {
        instance.trigger('resize');
        return;
      }

      if (H5P.Instructions && typeof H5P.Instructions.attach === 'function') {
        attached = H5P.Instructions.attach($target, instructions);

        if (attached) {
          instance.trigger('resize');
        }
      }
    }, delay);
  });
}

/**
 * Wrap activity content in an inner play area; keep evaluation footer outside flex 16:9.
 *
 * @param {H5P.jQuery} $container
 * @returns {H5P.jQuery}
 */
export function setupPlayAreaLayout($container) {
  const $ = H5P.jQuery;
  let $playArea = $container.children('.h5p-sp-play-area').first();
  const playAreaSelectors = [
    '.h5p-question-image',
    '.h5p-question-video',
    '.h5p-question-audio',
    '.h5p-question-introduction',
    '.h5p-question-content',
  ];

  if (!$playArea.length) {
    $playArea = $('<div>', { class: 'h5p-sp-play-area' });
    $container.prepend($playArea);
  }

  playAreaSelectors.forEach((selector) => {
    $container.children(selector).appendTo($playArea);
  });

  return $playArea;
}

/**
 * Whether setFeedback will show overall feedback as a popup in the play area.
 *
 * @param {string} content
 * @param {object} [popupSettings]
 * @returns {boolean}
 */
export function usesFeedbackPopup(content, popupSettings) {
  return popupSettings != null &&
    popupSettings.showAsPopup === true &&
    content !== undefined &&
    String(content).trim().length > 0;
}

/**
 * QuestionCFRD appends the feedback popup inside .h5p-question-content.
 * Move popup + tail to .h5p-sp-play-area so centering uses the play area.
 * Must run before Question's deferred positionFeedbackPopup.
 *
 * @param {object} instance
 */
export function hoistFeedbackPopupToPlayArea(instance) {
  const $playArea = instance && instance.$playArea;
  let $popup;
  let $tail;

  if (!$playArea || !$playArea.length) {
    return;
  }

  $popup = $playArea.find('.h5p-question-feedback.h5p-question-popup').first();
  if (!$popup.length) {
    return;
  }

  $tail = $popup.siblings('.h5p-question-feedback-tail');
  if (!$tail.length) {
    $tail = $playArea.find('.h5p-question-feedback-tail').first();
  }

  if (!$popup.parent().is($playArea)) {
    $popup.appendTo($playArea);
  }

  if ($tail.length && !$tail.parent().is($playArea)) {
    $tail.appendTo($playArea);
  }
}

/**
 * Move inline scorebar/feedback out of the play area (QuestionCFRD insert() anchors
 * after content, which lives inside .h5p-sp-play-area after setupPlayAreaLayout).
 * Popup feedback stays in the play area (direct child after hoist).
 *
 * @param {H5P.jQuery} $container
 */
export function normalizeInlineEvaluationLayout($container) {
  const $ = H5P.jQuery;
  const $playArea = $container.children('.h5p-sp-play-area').first();
  let $feedback;
  let $scorebar;
  let $buttons;

  if (!$playArea.length) {
    return;
  }

  $playArea.children('.h5p-question-feedback:not(.h5p-question-popup)').appendTo($container);
  $playArea.children('.h5p-question-scorebar').appendTo($container);

  $feedback = $container.children('.h5p-question-feedback:not(.h5p-question-popup)');
  $scorebar = $container.children('.h5p-question-scorebar');
  $buttons = $container.children('.h5p-question-buttons');

  if ($scorebar.length && $buttons.length) {
    $scorebar.insertBefore($buttons);
  }

  if ($feedback.length && $scorebar.length) {
    $feedback.insertBefore($scorebar);
  }
  else if ($feedback.length && $buttons.length) {
    $feedback.insertBefore($buttons);
  }
}

/**
 * Restore action button labels if QuestionCFRD truncated them to icons only.
 *
 * @param {H5P.jQuery} $container
 */
export function restoreTruncatedActionButtonLabels($container) {
  const $ = H5P.jQuery;
  let $buttons;

  if (!$container || !$container.length) {
    return;
  }

  $buttons = $container.children('.h5p-question-buttons');

  if (!$buttons.length) {
    return;
  }

  $buttons.find('.h5p-joubelui-button.truncated').each(function () {
    const $btn = $(this);
    const label = $btn.attr('data-tooltip') || $btn.attr('aria-label') || '';

    if (!label) {
      return;
    }

    $btn.html(label).removeClass('truncated').removeAttr('data-tooltip');
  });
}

/**
 * @param {H5P.jQuery} $container
 * @param {object} [instance]
 * @param {object} [options]
 * @param {boolean} [options.normalizeInline=true]
 */
export function scheduleInlineEvaluationLayout($container, instance, options) {
  const normalizeInline = !options || options.normalizeInline !== false;

  [0, 50, 160, 350].forEach((delay) => {
    setTimeout(() => {
      if ($container && $container.length) {
        if (normalizeInline) {
          normalizeInlineEvaluationLayout($container);
        }

        restoreTruncatedActionButtonLabels($container);

        if (instance && typeof instance.trigger === 'function') {
          instance.trigger('resize');
        }
      }
    }, delay);
  });
}

/**
 * @param {object} instance
 */
export function scheduleDeferredResize(instance) {
  requestAnimationFrame(() => {
    instance.trigger('resize');

    requestAnimationFrame(() => {
      instance.trigger('resize');
    });
  });

  [50, 150, 350].forEach((delay) => {
    setTimeout(() => {
      instance.trigger('resize');
    }, delay);
  });
}

/**
 * @param {object} instance
 */
export function refreshInstructionsScale(instance) {
  const instructions = getInstructionsOptions(instance);

  if (!instructions || !instance.$playArea || !instance.$playArea.length) {
    return;
  }

  if (H5P.Instructions && typeof H5P.Instructions.updateScale === 'function') {
    H5P.Instructions.updateScale(instance.$playArea, instructions);
  }
}

/**
 * @param {string} html
 * @returns {string}
 */
export function stripHtmlText(html) {
  const decoder = document.createElement('div');
  decoder.innerHTML = html || '';
  return (decoder.textContent || decoder.innerText || '')
    .replace(/[\n\r]+|[\s]{2,}/g, ' ')
    .trim();
}

/**
 * @param {object} context
 * @returns {boolean}
 */
export function hasContextText(context) {
  return !!(context && context.text && stripHtmlText(context.text));
}

/**
 * @param {object} context
 * @returns {boolean}
 */
export function hasContextImage(context) {
  const media = context && context.media;
  const type = media && media.type;
  return !!(type && type.library && type.params && type.params.file);
}

/**
 * @param {object} context
 * @returns {string|null}
 */
export function getContextLayoutClass(context) {
  const hasText = hasContextText(context);
  const hasImage = hasContextImage(context);

  if (!hasText && !hasImage) {
    return null;
  }

  if (hasText && hasImage) {
    return 'h5p-sp-context--both';
  }

  if (hasText) {
    return 'h5p-sp-context--text-only';
  }

  return 'h5p-sp-context--image-only';
}

/**
 * @param {object} context
 * @param {number} contentId
 * @param {H5P.jQuery} $container
 */
export function attachContextImage(context, contentId, $container) {
  const media = context && context.media;
  const library = media && media.type;

  if (!library || !library.library || !$container || !$container.length) {
    return;
  }

  H5P.newRunnable(library, contentId, $container);
}

/**
 * Attach context image after the play area is in the DOM.
 * @param {object} instance
 */
export function scheduleContextImageAttach(instance) {
  const pending = instance.pendingContextImage;

  if (!pending || !pending.$container || !pending.$container.length) {
    return;
  }

  [0, 50, 200].forEach((delay) => {
    setTimeout(() => {
      if (!pending.$container || !pending.$container.length) {
        return;
      }

      if (pending.$container.children().length) {
        return;
      }

      attachContextImage(pending.context, instance.contentId, pending.$container);
    }, delay);
  });
}

/**
 * Apply shared action button appearance (Check, Retry, Show solution).
 * @param {object} instance
 */
export function applyActionButtonAppearance(instance) {
  const appearance = (instance && instance.options && instance.options.appearance) ||
    (instance && instance.params && instance.params.appearance);
  const actionButtons = appearance && appearance.actionButtons;

  if (!actionButtons || typeof instance.setActionButtonAppearance !== 'function') {
    return;
  }

  if (H5P.QuestionCFRD.hasActionButtonAppearance &&
      H5P.QuestionCFRD.hasActionButtonAppearance(actionButtons)) {
    instance.setActionButtonAppearance(actionButtons);
  }
}

/**
 * Apply activity appearance CSS variables to the play area and root wrapper.
 * @param {object} instance
 */
export function applyActivityAppearance(instance) {
  const AppearanceModule = H5P.SortParagraphsCFRD && H5P.SortParagraphsCFRD.Appearance;
  let appearance;
  let overallFeedback;

  if (!AppearanceModule || !instance) {
    return;
  }

  // Prefer options (Multi Choice / Single Choice convention); params is the same reference after merge.
  appearance = (instance.options && instance.options.appearance) ||
    (instance.params && instance.params.appearance);
  overallFeedback = (instance.options && instance.options.overallFeedback) ||
    (instance.params && instance.params.overallFeedback);

  if (instance.$playArea && instance.$playArea.length) {
    AppearanceModule.scheduleAppearance(instance.$playArea, appearance, overallFeedback);
  }

  if (instance.$container && instance.$container.length) {
    AppearanceModule.schedulePlayAreaRootBackground(
      instance.$container,
      appearance,
      overallFeedback,
    );
  }

  applyActionButtonAppearance(instance);
}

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
 * Collect score ranges from legacy array, nested group, or numeric-key object shapes.
 * @param {object|Array} overallFeedback
 * @return {Array}
 */
export function collectFeedbackRanges(overallFeedback) {
  if (!overallFeedback) {
    return [];
  }

  if (Array.isArray(overallFeedback)) {
    return overallFeedback.map(flattenFeedbackRange);
  }

  const ranges = [];

  if (Array.isArray(overallFeedback.overallFeedback) && overallFeedback.overallFeedback.length > 0) {
    ranges.push(...overallFeedback.overallFeedback);
  }
  else {
    Object.keys(overallFeedback).forEach((key) => {
      if (/^\d+$/.test(key)) {
        ranges.push(overallFeedback[key]);
      }
    });
  }

  return ranges.map(flattenFeedbackRange);
}

/**
 * Migrate legacy textColors (string or group) into textStyle with defaults.
 * Font sizes are unitless numbers (1), never "1em".
 *
 * @param {object} appearance
 */
function migrateAppearanceTextStyle(appearance) {
  var legacy;
  var style;
  var next;
  var parseEmNumber;

  if (!appearance || typeof appearance !== 'object') {
    return;
  }

  parseEmNumber = function (value, fallback) {
    var parsed;

    if (value === undefined || value === null || value === '') {
      return fallback;
    }

    if (typeof value === 'number' && !Number.isNaN(value)) {
      return value;
    }

    parsed = parseFloat(String(value).replace(/em/gi, '').trim());
    return Number.isNaN(parsed) ? fallback : parsed;
  };

  legacy = appearance.textColors;
  style = appearance.textStyle;
  next = (style && typeof style === 'object') ? { ...style } : {};

  if (typeof legacy === 'string' && legacy !== '') {
    if (!next.contextColor) {
      next.contextColor = legacy;
    }
  }
  else if (legacy && typeof legacy === 'object') {
    if (next.paragraphFontSize === undefined || next.paragraphFontSize === null || next.paragraphFontSize === '') {
      next.paragraphFontSize = legacy.paragraphFontSize;
    }
    if (!next.contextColor) {
      next.contextColor = legacy.contextColor || legacy.context;
    }
    if (next.contextFontSize === undefined || next.contextFontSize === null || next.contextFontSize === '') {
      next.contextFontSize = legacy.contextFontSize;
    }
  }

  next.paragraphFontSize = parseEmNumber(next.paragraphFontSize, 1);
  next.contextFontSize = parseEmNumber(next.contextFontSize, 1);
  next.contextColor = (next.contextColor && String(next.contextColor).trim()) || '#555555';

  if (Object.prototype.hasOwnProperty.call(next, 'context')) {
    delete next.context;
  }

  appearance.textStyle = next;
  delete appearance.textColors;
}

/**
 * Normalize legacy l10n / overallFeedback / text appearance shapes.
 * @param {object} params
 */
export function normalizeCfrdParams(params) {
  if (params.l10n && !params.UI) {
    params.UI = {
      checkAnswerButton: params.l10n.checkAnswer,
      submitAnswerButton: params.l10n.submitAnswer,
      tryAgainButton: params.l10n.tryAgain,
      showSolutionButton: params.l10n.showSolution,
      up: params.l10n.up,
      down: params.l10n.down,
      disabled: params.l10n.disabled,
    };
  }

  params.UI = params.UI || {};

  if (params.overallFeedback) {
    const source = params.overallFeedback;
    const ranges = collectFeedbackRanges(source);

    params.overallFeedback = {
      popupBackgroundColor: source.popupBackgroundColor || '#ffffff',
      feedbackTextColor: source.feedbackTextColor || '#333333',
      feedbackBodyFontSize: source.feedbackBodyFontSize == null ? 1 : source.feedbackBodyFontSize,
      feedbackCloseIconSize: source.feedbackCloseIconSize == null ? 1.2 : source.feedbackCloseIconSize,
      overallFeedback: ranges,
    };
  }

  if (params.taskDescription && !params.instructions) {
    params.instructions = {
      enabled: true,
      text: params.taskDescription,
      displayMode: 'both',
    };
  }

  if (params.appearance) {
    migrateAppearanceTextStyle(params.appearance);
  }
}
