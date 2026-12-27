/* ==========================================================================
   Okeymoney — Positive reinforcement and encouragement messages
   Exposes window.App.feedback.success(zone) / .encourage(zone) /
   .celebrate(message, [after]) / .lockUntilAck(buttons, zone, [onConfirm]).
   Mistakes are never punished; celebrations stay under 2 s. Messages
   follow the active language (App.i18n.pick). Requires utils.js and i18n.js.
   ========================================================================== */
(function () {
  'use strict';

  window.App = window.App || {};

  /* Soft sound with Web Audio (no audio files). Fails silently. Honors
     a 'sounds' preference (on by default: only muted if explicitly
     turned off in config). */
  var audioCtx = null;

  function sharedSoundEnabled(kind) {
    try {
      var saved = JSON.parse(localStorage.getItem((window.LocalePickerConfig && LocalePickerConfig.soundStorageKey) || 'apptonomia:sounds') || 'null');
      if (saved && typeof saved[kind] === 'boolean') return saved[kind];
    } catch (e) { /* ignore */ }
    return null;
  }

  function soundsEnabled(kind) {
    var shared = sharedSoundEnabled(kind);
    if (shared !== null) return shared;
    if (!window.App.storage) return kind !== 'error';
    var prefs = App.storage.get('prefs');
    return kind === 'error' ? prefs.sounds === true : prefs.sounds !== false;
  }

  function tone(frequency, duration, type, kind) {
    if (!soundsEnabled(kind || 'success')) return;
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audioCtx = new AC();
      }
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) { /* silent */ }
  }

  function soundSuccess() {
    tone(523.25, 0.15, 'sine', 'success');
    setTimeout(function () { tone(659.25, 0.2, 'sine', 'success'); }, 120);
  }

  function soundEncourage() {
    tone(180, 0.12, 'triangle', 'error');
  }

  /* The sounds the shared feedback block calls (its own names: soundSuccess, soundEncourage). */
  function successSound() { soundSuccess(); }
  function encourageSound() { soundEncourage(); }

  function understoodText() {
    return window.App.i18n ? App.i18n.t('core.understood') : 'Entendido';
  }

  window.App.feedback = {
    success: success,
    encourage: encourage,
  };
  /* Closing celebration hooks (the celebrate block below calls them). */
  function playCelebrationSound() { soundSuccess(); }
  /* No rest reminder in this app. */
  function restDue() { return false; }
  function restDone() {}

  /* suite:answer-round:begin
     Apptonomia answer round. ONE definition for every suite app.
     Canonical source: apptonomia/scripts/suite/answer-round.js. The block between
     the begin/end markers is copied byte-for-byte into assets/js/feedback.js of
     each app by apptonomia/scripts/suite/sync-suite-blocks.js. Never edit a copy by hand.

     Rules (the same in every app):
       - Right answer: the chosen answer stays, the other answers are hidden, and
         the app says it is correct (markCorrect + the app's own success message).
       - Wrong answer: the answers are hidden while the socratic hint is shown;
         the acknowledgement button ("Entendido") brings the answers back. The wrong
         answer stays disabled.
       - Mistakes are never punished and retries are unlimited. */

  /* The label of the acknowledgement button, in the active language. The fallback is the
     Spanish default, used only when the app has no such string. */
  function understoodLabel() {
    var value = window.App.i18n ? App.i18n.t('core.understood') : '';
    return value && value !== 'core.understood' ? value : 'Entendido';
  }

  /* Keeps the reading pause in a stable place, before the option group.
     Activities wrap their options differently, so find the nearest ancestor
     that shares a parent with the zone and put the zone in front of it. */
  function placeZoneBeforeOptions(buttons, zone) {
    var first = buttons && buttons.length ? buttons[0] : null;
    if (!first || !zone || !zone.parentNode) return;

    var optionGroup = first;
    while (optionGroup.parentNode && optionGroup.parentNode !== zone.parentNode) {
      optionGroup = optionGroup.parentNode;
    }
    if (optionGroup.parentNode === zone.parentNode) {
      zone.parentNode.insertBefore(zone, optionGroup);
    }
  }

  /**
   * Pauses the round after a wrong answer. While the hint shows, the round's
   * answers are hidden. Buttons already disabled from an earlier wrong try in
   * this round stay disabled. Shows or reuses the acknowledgement button inside `zone`
   * and focuses it; tapping it shows the answers again, hides the hint and
   * re-enables the buttons this call locked.
   * @param {Element|Element[]|NodeList} buttons - answers of the current round
   * @param {Element} zone - wrap holding the hint (or explanation) text
   * @param {function} [onConfirm] - called after the person taps the acknowledgement button
   * @param {Element} [response] - the response block (the message of the try). It is
   *   emptied when the acknowledgement button is tapped, before onConfirm runs, so the
   *   message of the try never outlives the pause that closes it.
   */
  function lockUntilAck(buttons, zone, onConfirm, response) {
    /* Without a zone there is no acknowledgement button to bring the answers back, so nothing
       is locked: locking here would leave the round with no answer to press. */
    if (!zone) return;
    /* A pause already waiting in this zone (two wrong answers before the acknowledgement) is
       released first, so its buttons and listeners are not lost; the new pause then
       locks them again. */
    if (typeof zone.__suiteRelease === 'function') zone.__suiteRelease();
    var options = buttons && typeof buttons.length === 'number' ? buttons : (buttons ? [buttons] : []);
    var pending = Array.prototype.filter.call(options, function (b) {
      return b && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
    });
    /* `disabled` is enough for native buttons, but some activities use custom
       interactive elements whose click handlers can still run. Capture the
       events as well so no answer can be picked while the pause waits. */
    function blockEvent(event) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    pending.forEach(function (b) {
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
      b.classList.add('blocked');
      b.addEventListener('click', blockEvent, true);
      b.addEventListener('keydown', blockEvent, true);
    });
    placeZoneBeforeOptions(options, zone);
    /* The zone holds the hint: it must show, also after an earlier acknowledgement hid it. */
    zone.classList.remove('hidden');
    /* The answers are hidden while the hint shows, not only disabled. */
    var hiddenItems = Array.prototype.filter.call(options, function (b) {
      return b && !b.classList.contains('hidden');
    });
    hiddenItems.forEach(function (b) { b.classList.add('hidden'); });
    var button = zone.querySelector('.btn-got-it');
    if (!button) {
      button = App.buttons.create('btn btn-got-it');
      zone.appendChild(button);
    }
    button.textContent = understoodLabel();
    button.classList.remove('hidden');
    function release() {
      zone.__suiteRelease = null;
      pending.forEach(function (b) {
        b.removeEventListener('click', blockEvent, true);
        b.removeEventListener('keydown', blockEvent, true);
        b.disabled = false;
        b.removeAttribute('aria-disabled');
        b.classList.remove('blocked');
      });
      hiddenItems.forEach(function (b) { b.classList.remove('hidden'); });
    }
    zone.__suiteRelease = release;
    button.onclick = function () {
      release();
      button.classList.add('hidden');
      zone.classList.add('hidden');
      if (response) {
        response.textContent = '';
        response.className = 'feedback';
      }
      if (onConfirm) onConfirm();
    };
    button.focus();
  }

  /**
   * A right answer is final: the chosen answer stays as it is, the other answers
   * are hidden and none of them can be pressed. The caller marks the answer
   * and says it is correct.
   * @param {Element} control - the answer the person chose
   * @param {Element|Element[]|NodeList} buttons - all the answers of the round
   */
  function markCorrect(control, buttons) {
    var options = buttons && typeof buttons.length === 'number' ? buttons : (buttons ? [buttons] : []);
    Array.prototype.forEach.call(options, function (b) {
      if (!b || b === control) return;
      b.classList.add('hidden');
      b.disabled = true;
      b.setAttribute('aria-disabled', 'true');
    });
    if (control) {
      control.disabled = true;
      control.setAttribute('aria-disabled', 'true');
    }
  }

  window.App.feedback.lockUntilAck = lockUntilAck;
  window.App.feedback.markCorrect = markCorrect;
  /* suite:answer-round:end */

  /* suite:reward-screen:begin
     Apptonomia closing screen of an activity. ONE definition for every suite app.
     Canonical source: apptonomia/scripts/suite/reward-screen.js. The block between
     the begin/end markers is copied byte for byte into assets/js/feedback.js of each
     app by apptonomia/scripts/suite/sync-suite-blocks.js. Never edit a copy by hand.

     The reward is the stars won, with a short summary. Nothing else is shown here
     (no money, no points, no ranking). */

  /**
   * Writes the closing reward into `container`, replacing what it held.
   * @param {Element} container - element that holds the summary of the round
   * @param {number} stars - stars the person has
   * @param {string} summary - the summary sentence of the round
   */
  function paintReward(container, stars, summary) {
    if (!container) return;
    container.textContent = '';
    /* The element names cannot be `stars` and `text`: they would shadow the
       parameters of the same name and the stars count would be lost. */
    var starsEl = document.createElement('span');
    starsEl.className = 'reward-stars';
    starsEl.textContent = stars + ' ⭐';
    var summaryEl = document.createElement('span');
    summaryEl.className = 'reward-summary';
    summaryEl.textContent = summary || '';
    container.appendChild(starsEl);
    container.appendChild(summaryEl);
  }

  window.App.feedback.paintReward = paintReward;
  /* suite:reward-screen:end */

  /* suite:celebrate:begin
     Apptonomia achievement screen. ONE definition for every suite app.
     Canonical source: apptonomia/scripts/suite/celebrate.js. The block between the
     begin/end markers is copied byte for byte into assets/js/feedback.js of each app
     (and into the new-app template) by apptonomia/scripts/suite/sync-suite-blocks.js.
     Never edit a copy by hand.

     The achievement is a state of the page, not a layer over it: it takes the place
     of the activity's content inside <main> (the header and the back link stay), and
     it shows a congratulation, the progress line ("Ya tienes X · A por las Y") and
     the button "A por más". There is no timer: it stays until the person presses
     the button. While it shows, <body> carries .is-celebrating and the page's flow row
     and progress bar are hidden: the achievement screen has neither (celebrate.css).

     "A por más" returns the person to the entry point of the activity (the page as
     it starts: navigation.entry()), unless the activity passes its own action. The
     navigation tree is the one of doc/en/navigation-flow.md: home, hub, activity.

     Each app supplies three small hooks OUTSIDE this block, in the same file:
       playCelebrationSound()  plays the app's success sound
       restDue()               true when this celebration carries the rest reminder
                               (counts the rounds, or the minutes, as the app decides)
       restDone()              resets the rest reminder after it was shown
     The app's own strings must carry core.moreGoal ("A por más" / "Go for more") and,
     when the app has stars, core.starEarned ("¡Has ganado una estrella!"). */

  /* The entry point of an activity is the card in its hub that started it (doc/en/
     navigation-flow.md). "A por más" goes back there: to the hub, restored where the card
     was when it was pressed (history back), when the hub is the page the person came from;
     otherwise to the hub's link. */
  /* The path of a URL, with a trailing "index.html" dropped: the shared header writes a
     folder link ("../") as "../index.html", while the referrer of a hub reached by its
     folder is "/hub/". Both name the same page and must compare equal. */
  function urlPath(u) {
    try {
      return u ? new URL(u, window.location.href).pathname.replace(/\/index\.html$/, '/') : null;
    } catch (e) { return null; }
  }

  /* The app's text for `key`, or `fallback` when the app has no such string. An i18n core
     returns '' or the key itself for a missing string; neither must reach the screen. */
  function textOf(key, fallback) {
    var i18n = window.App.i18n;
    /* These keys are optional: has() asks first, because t() warns about a missing one. */
    if (i18n && typeof i18n.has === 'function' && !i18n.has(key)) return fallback;
    var value = i18n && typeof i18n.t === 'function' ? i18n.t(key) : '';
    return value && value !== key ? value : fallback;
  }

  function pageHref(selector) {
    var el = document.querySelector(selector);
    return el && el.getAttribute('href') ? el.href : null;
  }

  var navigation = {
    /** Goes back to the hub card that started the activity. */
    entry: function () {
      var up = pageHref('[data-suite-flow-block] .suite-chrome-menu');
      if (up && urlPath(document.referrer) === urlPath(up) && window.history.length > 1) {
        window.history.back();
        return;
      }
      if (up) { window.location.href = up; return; }
      window.location.reload();
    }
  };

  /* While the achievement shows, "← Volver" must leave the activity, not step back inside
     it (App.backStep of the page is held off). The page's own step returns when it closes. */
  var heldBackStep;
  function holdBackStep() {
    if (window.App.backStep === holdFalse) return;
    heldBackStep = window.App.backStep;
    window.App.backStep = holdFalse;
  }
  function releaseBackStep() {
    if (window.App.backStep === holdFalse) window.App.backStep = heldBackStep;
  }
  function holdFalse() { return false; }

  /* The suite's completion phrases: the ones that only say "the round is over"
     ("¡Has terminado!", "¡Ronda completada!", "Tema completado"...). They are read
     from the app's own table, so the phrase of a tool (endTitle, roundComplete...) is
     found too, and not only the shared one (core.roundComplete). */
  var GENERIC_KEYS = ['core.roundComplete', 'endTitle', 'roundComplete', 'roundCompletadaTitle'];

  function genericPhrases() {
    var out = [];
    for (var i = 0; i < GENERIC_KEYS.length; i++) {
      var value = textOf(GENERIC_KEYS[i], '');
      if (value && out.indexOf(value) === -1) out.push(value);
    }
    return out;
  }

  /**
   * Shows the achievement screen in the page until the person presses "A por más".
   * @param {string} message - the congratulation
   * @param {function} [after] - the action of "A por más", when the activity has its own
   *                             (e.g. the next question). Without it, the activity is
   *                             back at its entry point.
   * @param {string} [goal] - the progress line, e.g. "Ya tienes 8 estrellas · A por las 15 estrellas"
   */
  function celebrate(message, after, goal) {
    /* The congratulation of the screen. In the apps with stars it is the star, with the
       app's own words: "¡Has ganado una estrella!" (core.starEarned). The generic finish
       message ("¡Has terminado!", "¡Ronda completada!") is replaced by it, because the
       star already says the round is done; an app's own message ("¡Muy bien, Ana!") is
       kept after it. The apps without stars keep their own message.
       The stars engine is told about the celebration (takeNewStar), so its record of
       the last celebrated total stays true; the text does not depend on it. */
    if (window.ApptonomiaStars && window.ApptonomiaStars.takeNewStar) {
      window.ApptonomiaStars.takeNewStar();
    }
    var star = textOf('core.starEarned', '');
    if (star && message !== star) {
      if (!message) {
        message = star;
      } else {
        var phrases = genericPhrases();
        var replaced = false;
        for (var i = 0; i < phrases.length; i++) {
          if (message.indexOf(phrases[i]) !== -1) {
            message = message.split(phrases[i]).join(star);
            replaced = true;
          }
        }
        if (!replaced && message.indexOf(star) === -1) message = (star + ' ' + message).trim();
      }
    }
    if (restDue()) {
      var rest = textOf('core.rest', '');
      if (rest) message = (message + ' ' + rest).trim();
      restDone();
    }
    var stage = document.querySelector('main') || document.body;
    var layer = document.getElementById('app-celebration');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'app-celebration';
      layer.className = 'celebration screen-body hidden';
      layer.setAttribute('role', 'region');
      layer.setAttribute('aria-labelledby', 'app-celebration-message');
      layer.innerHTML = '<div class="emoji" aria-hidden="true">⭐</div>' +
        '<div class="message" id="app-celebration-message"></div>' +
        '<div class="goal"></div>' +
        '<button type="button" class="btn celebration-more"></button>';
    }
    if (layer.parentNode !== stage) stage.insertBefore(layer, stage.firstChild);
    layer.querySelector('.message').textContent = message;
    var goalEl = layer.querySelector('.goal');
    goalEl.textContent = goal || '';
    goalEl.classList.toggle('hidden', !goal);
    var button = layer.querySelector('.celebration-more');
    button.textContent = textOf('core.moreGoal', 'A por más');
    button.onclick = function () {
      releaseBackStep();
      if (after) {
        layer.classList.add('hidden');
        stage.classList.remove('is-celebrating');
        document.body.classList.remove('is-celebrating');
        after();
      } else {
        // Leaving the activity: the achievement stays on screen until the page changes,
        // so the last slide never shows before the entry point.
        navigation.entry();
      }
    };
    holdBackStep();
    stage.classList.add('is-celebrating');
    document.body.classList.add('is-celebrating');
    layer.classList.remove('hidden');
    playCelebrationSound();
    button.focus();
  }

  window.App.feedback.celebrate = celebrate;
  window.App.navigation = navigation;
  /* suite:celebrate:end */

  /* suite:buttons:begin
     Suite buttons made by script. ONE definition for every suite app.
     Canonical source: apptonomia/scripts/suite/buttons.js. The block between the begin/end
     markers is copied byte-for-byte into assets/js/feedback.js of each app by
     apptonomia/scripts/suite/sync-suite-blocks.js. Never edit a copy by hand.

     Rule: a script that needs a button calls App.buttons.create(classes). It never calls
     document.createElement('button') itself, so every button is made the same way: type
     "button", the classes the caller gives, and nothing else.
       - create()                  -> class "btn": an action. Its look is the app's branding
                                      (--accent, --color-on-accent), from its branding stylesheet.
       - create('btn btn-secondary') or create('option-btn') -> the caller's own look (a variant
                                      that is not a branded action, such as a keypad key or an answer option).
     The caller sets the text and the listeners, as it always did. */

  window.App = window.App || {};

  function create(classes) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = classes || 'btn';
    return button;
  }

  window.App.buttons = { create: create };
  /* suite:buttons:end */

/* suite:feedback-messages:begin
   Apptonomia feedback messages. ONE definition for every suite app.
   Canonical source: apptonomia/scripts/suite/feedback-messages.js. The block between the
   markers is copied byte for byte into assets/js/feedback.js of each app by
   apptonomia/scripts/suite/sync-suite-blocks.js. Never edit a copy by hand.

   The standard (calculia is the model):
     - a right try: the phrase of feedback.success («¡Muy bien!») and the 👍 thumb. The
       explanation of the answer, when the activity gives one, is written on the line below;
     - a wrong try: the phrase of feedback.encourage («Casi. ¡Inténtalo otra vez!») and the 👀
       eyes. The hint of the activity, when there is one, is written on the line below;
     - never a red message and never the word «incorrecto»; the same icons in every app.

   The app supplies, OUTSIDE this block, in its own feedback.js:
     successSound()   plays the soft right-answer sound
     encourageSound() plays the soft, neutral encouragement sound (never harsh)
     noteMistake()    (optional) tells the app that the round had a mistake
   The phrases and icons are not in the app's strings: they are the same in every app. */

  /* The hint icon the strings carry is left out of the hint: the phrase and the hint are two
     different things, and an icon in the middle of the message would blur them. */
  var HINT_ICON = '🤔';
  function withoutHintIcon(texto) {
    var t = String(texto || '');
    if (t.indexOf(HINT_ICON) === 0) t = t.slice(HINT_ICON.length);
    return t.replace(/^\s+/, '');
  }

  /**
   * Positive reinforcement in a feedback zone (element with aria-live).
   * @param {Element} [zona] - element to write the message into
   * @param {string} [detail] - the explanation of the answer, when the activity gives one
   * @returns {string} the phrase used
   */
  function success(zona, detail) {
    var msg = window.App.i18n ? App.i18n.t('feedback.success') : '';
    if (zona) {
      zona.textContent = '';
      var span = document.createElement('span');
      /* The praise and the explanation of the answer are two different things: the praise is
         the greeting and the explanation is what to take from the answer, so they are written
         on two lines and the explanation is the one that stands out. Without an explanation the
         praise alone keeps the big line, so a right answer is never a small line. */
      var explanation = String(detail || '').trim();
      if (explanation) {
        var praise = document.createElement('span');
        praise.className = 'feedback-praise';
        praise.textContent = msg + ' 👍';
        span.appendChild(praise);
        var detailSpan = document.createElement('span');
        detailSpan.className = 'feedback-detail';
        detailSpan.textContent = explanation;
        span.appendChild(detailSpan);
      } else {
        span.className = 'feedback-main';
        span.textContent = msg + ' 👍';
      }
      zona.appendChild(span);
      zona.classList.remove('encourage');
      zona.classList.add('success');
    }
    successSound();
    return msg;
  }

  /**
   * Encouragement message after a mistake. Never punitive.
   * @param {Element} [zona]
   * @param {string} [hint] - the hint of the activity, written on the line below the phrase
   * @returns {string} the phrase used
   */
  function encourage(zona, hint) {
    if (typeof noteMistake === 'function') noteMistake();
    /* One phrase for the whole suite: the same gentle nudge every time. */
    var msg = window.App.i18n ? App.i18n.t('feedback.encourage') : '';
    if (zona) {
      zona.textContent = '';
      var span = document.createElement('span');
      /* The phrase and the hint of the activity are two different things: the phrase is the
         gentle nudge and the hint is what to do next, so they are written on two lines and the
         hint is the one that stands out. */
      var hintText = withoutHintIcon(hint);
      if (hintText) {
        var phrase = document.createElement('span');
        phrase.className = 'feedback-phrase';
        phrase.textContent = msg + ' 👀';
        span.appendChild(phrase);
        var hintSpan = document.createElement('span');
        hintSpan.className = 'feedback-hint';
        hintSpan.textContent = hintText;
        span.appendChild(hintSpan);
      } else {
        /* Without a hint the phrase is the whole message: it takes the big line (.feedback-main,
           the same class as the praise of a right try). */
        span.className = 'feedback-main';
        span.textContent = msg + ' 👀';
      }
      zona.appendChild(span);
      zona.classList.remove('success');
      zona.classList.add('encourage');
    }
    encourageSound();
    return msg;
  }
  /* suite:feedback-messages:end */

})();
