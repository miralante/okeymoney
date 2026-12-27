/* ==========================================================================
   Okeymoney — Activity runtime (shared core for tools/<slug>/)
   Exposes window.App.activity.run(opts), a generic Socratic loop used by
   every practice activity. Activities only need to provide:
     - DATA.cases            — array of { id, sceneHtmlKey: <key of a text with markup>,
                                 or sceneHtml: <html> when it holds no words,
                                 options: [...]
                                 or { paidCents, costCents, agentName } for
                                 sceneMode 'keypad' }
     - a strings.<locale>.js  with the keys the runtime asks for
     - a DOM with #scene, #options, #hint, #feedback, #practiceTokens,
       #btnRestart (and #wizAmount/#wizPreview for 'keypad' mode)

   Before the cases, it shows a short didactic explanation and example. The
   person then starts the cases as a separate understanding check. On
   completion, credits the practice wallet via App.wallet and marks
   the activity done (idempotent: second run does not double-credit).
   See doc/en/technical.md §10 for the contract.

   sceneMode values:
     'html' (default) — case.options is [labelKey, labelKey, labelKey],
                        correctIndex is 0..2. Rendered in #options.
     'money-token'    — case.cents is a number; renders a token in #scene.
                        options as in 'html'.
     'money-bundle'   — case.pieces is an array of denominations; renders
                        several pieces for a counting question.
     'money-equivalent' — case.targetCents is the value to match; options
                        can describe alternative groups of pieces.
     'money-change'   — case.paidCents and case.costCents show a payment and
                        a price; options contain possible change amounts.
     'sort'           — the scene is a card to place: the person taps the card,
                        then the box (an option) it goes in. The boxes stay
                        disabled until the card is chosen. Same Socratic loop
                        as 'html'; used by needs-vs-wants.
     'keypad'         — case.paidCents/costCents define a subtraction. The
                        runtime renders a numeric keypad inside #options,
                        a large display, and a "Check" button.
                        Correction is decided by opts.checkAnswer(value,
                        current) — returns true/false. The 2nd hint and
                        correct-answer reveal are decided by
                        opts.explainAnswer(current) — returns string.
   ========================================================================== */
(function () {
  'use strict';

  window.App = window.App || {};

  var MAX_CENTS = 9999999; /* same ceiling as the root wizard */

  function $(selector, root) { return (root || document).querySelector(selector); }
  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  /**
   * @param {object} opts
   * @param {string} opts.slug          Activity id (used for wallet + status)
   * @param {number} opts.rewardCents   Tokens credited on first completion
   * @param {Array}  opts.cases         Array of case objects (see header)
   * @param {string} [opts.sceneMode]   'html' (default) | money modes | 'keypad'
   * @param {function} [opts.checkAnswer]  (value, current) => boolean — para keypad
   * @param {function} [opts.explainAnswer] (current) => string   — para keypad
   * @param {function} [opts.formatOption] (value, current) => string — etiqueta de opción
   * @param {boolean} [opts.shuffleCases]  false keeps the learning order
   * @param {Array} [opts.moneyPresentation] denominations shown before cases
   */
  function run(opts) {
    var cases = [];
    var currentIndex = 0;
    var attemptsOnCurrent = 0;
    var totalAttempts = 0;
    var resolved = false;
    var answerLocked = false;
    /* The view on screen (renderDidactic or renderCurrentCase), so a language change can redraw it. */
    var lastRender = null;

    function focusScene() {
      var scene = $('#scene');
      if (scene) { scene.setAttribute('tabindex', '-1'); scene.focus(); }
    }

    function clearFeedback() {
      var hint = $('#hint');
      var feedback = $('#feedback');
      if (hint) {
        hint.hidden = true;
        hint.textContent = '';
      }
      if (feedback) {
        feedback.textContent = '';
        feedback.className = 'feedback';
      }
    }

    /* The instruction line under the header: never empty. It carries its key,
       so a later translation pass keeps the text of the current stage. */
    function setInstruction(key) {
      var instruction = $('#instruction');
      if (!instruction) return;
      instruction.setAttribute('data-i18n', key);
      instruction.textContent = App.i18n.t(key);
      instruction.hidden = false;
    }

    /* The concrete instruction of the current case, inside the activity: one line
       above the scene. Created on first use; hidden when the case has none. */
    function showCaseInstruction(key) {
      var line = $('#caseInstruction');
      if (!line) {
        var scene = $('#scene');
        if (!scene || !scene.parentNode) return;
        line = document.createElement('p');
        line.id = 'caseInstruction';
        line.className = 'case-instruction';
        scene.parentNode.insertBefore(line, scene);
      }
      line.textContent = key ? App.i18n.t(key) : '';
      line.hidden = !key;
    }

    function renderDidactic() {
      lastRender = renderDidactic;
      var escena = $('#scene');
      var options = $('#options');
      var btnReiniciar = $('#btnRestart');
      if (!escena || !options) return;
      /* pairedDidactic: the explanation lives in its own panel on the left; the scene stays empty until the cases start. */
      var explain = opts.pairedDidactic ? ($('#explainPanel') || escena) : escena;

      clearFeedback();
      var progress = $('#activityProgress');
      if (progress) progress.hidden = true;
      resolved = false;
      if (btnReiniciar) btnReiniciar.hidden = true;
      setInstruction('objetivo');

      explain.innerHTML =
        '<div class="activity-didactic">' +
          '<h2>' + App.utils.escapeHtml(App.i18n.t('didacticTitle')) + '</h2>' +
          '<p>' + App.utils.escapeHtml(App.i18n.t('didacticBody')) + '</p>' +
          '<p class="activity-didactic__example"><strong>' +
            App.utils.escapeHtml(App.i18n.t('didacticExampleLabel')) +
            ':</strong> ' + App.utils.escapeHtml(App.i18n.t('didacticExample')) + '</p>' +
        '</div>';
      if (opts.moneyPresentation && opts.moneyPresentation.length) {
        var presentation = document.createElement('div');
        presentation.className = 'activity-presentation';
        var presentationTitle = document.createElement('p');
        presentationTitle.className = 'activity-presentation__title';
        presentationTitle.textContent = App.i18n.t(opts.presentationLabelKey || 'didacticTitle');
        presentation.appendChild(presentationTitle);
        var presentationList = document.createElement('div');
        presentationList.className = 'activity-presentation__list';
        opts.moneyPresentation.forEach(function (cents) {
          var item = document.createElement('div');
          item.className = 'activity-presentation__item';
          var token = App.money.createToken(cents);
          item.appendChild(token);
          var label = document.createElement('span');
          var info = App.money.info(cents);
          var isBanknote = info && /^money-n/.test(info.css);
          var unitKey = isBanknote ? 'banknote' : 'coin';
          label.textContent = '1 ' + App.i18n.t(unitKey, { count: 1 }) + ' ' +
            App.i18n.t(isBanknote ? 'banknoteOfValue' : 'coinOfValue') + ' ' +
            App.money.spoken(cents);
          item.appendChild(label);
          presentationList.appendChild(item);
        });
        presentation.appendChild(presentationList);
        explain.querySelector('.activity-didactic').appendChild(presentation);
      }
      if (explain !== escena) escena.innerHTML = '';
      options.innerHTML =
        '<button type="button" class="btn activity-didactic__start" id="btnStartActivity">' +
          App.utils.escapeHtml(App.i18n.t('didacticContinue')) +
        '</button>';
      $('#btnStartActivity').addEventListener('click', function () {
        renderCurrentCase();
        focusScene();
      });
    }

    function refreshWalletChip() {
      /* Indicador de tokens de práctica (esquina superior derecha de
         la cabecera del tool). El saldo se redondea hacia abajo:
         1 token = 100 céntimos = 1 € de práctica. Pintamos solo el
         número entero; el emoji 🪙 lo añade el CSS via ::before en
         .suite-chrome-activity .practice-tokens. */
      var tokens = $('#practiceTokens');
      if (tokens) {
        var n = Math.floor(App.wallet.balance() / 100);
        tokens.textContent = String(n);
        tokens.setAttribute('aria-label', n + ' ' + App.i18n.t('core.practice.tokensSuffix'));
      }
    }

    function shuffle(arr) {
      var a = arr.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    }

    /* ---- Keypad helpers (sceneMode: 'keypad') ----
       Render display + preview + keypad + submit inside #options.
       Maintain an integer value in cents, same as the root wizard. */
    function paintKeypad(value) {
      var amountEl = $('#wizAmount');
      var previewEl = $('#wizPreview');
      var submitBtn = $('#wizSubmit');
      if (amountEl) amountEl.textContent = App.money.format(value);
      if (previewEl && App.money.breakdown) {
        App.money.paintTokens(previewEl, App.money.breakdown(value));
      }
      if (submitBtn) submitBtn.disabled = value < 0;
    }

    function renderKeypad(onSubmit) {
      var options = $('#options');
      options.innerHTML = '';
      /* If the activity HTML already provides #wizAmount / #wizPreview /
         #wizSubmit outside #options (legacy change-back v1 layout),
         reuse them in place; otherwise create them inside #options. */
      var haveAmount = !!$('#wizAmount');
      var havePreview = !!$('#wizPreview');
      var haveSubmit = !!$('#wizSubmit');
      if (!haveAmount) {
        var amountEl = document.createElement('div');
        amountEl.id = 'wizAmount';
        amountEl.className = 'amount-display';
        amountEl.setAttribute('aria-live', 'polite');
        options.appendChild(amountEl);
      }
      if (!havePreview) {
        var previewEl = document.createElement('div');
        previewEl.id = 'wizPreview';
        previewEl.className = 'money-table';
        previewEl.setAttribute('aria-hidden', 'true');
        options.appendChild(previewEl);
      }

      var keypadEl = document.createElement('div');
      keypadEl.className = 'keypad';
      options.appendChild(keypadEl);

      var submitEl;
      if (!haveSubmit) {
        submitEl = App.buttons.create();
        submitEl.id = 'wizSubmit';
        submitEl.textContent = App.i18n.t('core.keypad.check');
        submitEl.disabled = true;
        options.appendChild(submitEl);
      } else {
        submitEl = $('#wizSubmit');
      }

      var value = 0;
      var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '⌦'];
      keys.forEach(function (k) {
        var btn = App.buttons.create('keypad-key');
        btn.textContent = k;
        if (k === '⌫') btn.setAttribute('aria-label', App.i18n.t('core.keypad.deleteDigit'));
        if (k === '⌦') btn.setAttribute('aria-label', App.i18n.t('core.keypad.clear'));
        btn.addEventListener('click', function () {
          if (k === '⌫') value = Math.floor(value / 10);
          else if (k === '⌦') value = 0;
          else {
            var n = value * 10 + Number(k);
            if (n <= MAX_CENTS) value = n;
          }
          paintKeypad(value);
        });
        keypadEl.appendChild(btn);
      });

      paintKeypad(0);
      submitEl.onclick = function () {
        if (submitEl.disabled) return;
        onSubmit(value);
      };
    }

    function renderMoneyGroup(container, pieces, className) {
      var group = document.createElement('div');
      group.className = className || 'activity-money';
      (pieces || []).forEach(function (cents) {
        var token = App.money.createToken(cents);
        token.classList.add('token-large');
        group.appendChild(token);
      });
      container.appendChild(group);
    }

    function renderMoneyAmount(container, labelKey, cents) {
      var block = document.createElement('div');
      block.className = 'activity-change__amount';
      var label = document.createElement('span');
      label.className = 'activity-change__label';
      label.textContent = App.i18n.t(labelKey);
      block.appendChild(label);
      var token;
      if (App.money.info(cents)) {
        token = App.money.createToken(cents);
        token.classList.add('token-large');
      } else {
        token = document.createElement('span');
        token.className = 'money-amount token-large';
        token.textContent = App.money.format(cents);
        token.setAttribute('role', 'img');
        token.setAttribute('aria-label', App.money.spoken(cents));
      }
      block.appendChild(token);
      container.appendChild(block);
    }

    function renderCurrentCase() {
      lastRender = renderCurrentCase;
      answerLocked = false;
      var current = cases[currentIndex];
      var progress = $('#activityProgress');
      if (progress) {
        progress.hidden = false;
        var total = cases.length;
        progress.setAttribute('aria-valuemax', String(total));
        progress.setAttribute('aria-valuenow', String(currentIndex));
        progress.setAttribute('aria-label', App.i18n.t('core.situationProgress', {
          current: currentIndex + 1, total: total
        }));
        progress.querySelector('.progress-fill').style.width = ((currentIndex / total) * 100) + '%';
      }
      var escena = $('#scene');
      var options = $('#options');
      clearFeedback();
      escena.innerHTML = '';
      options.innerHTML = '';
      var submitEl = $('#wizSubmit');
      if (submitEl) submitEl.disabled = true;

      /* Each case can override the global sceneMode with its own
         current.sceneMode (e.g.: my-shopping-day mixes money-token with
         HTML options in a single activity). */
      var sceneMode = current.sceneMode || opts.sceneMode || 'html';
      var sceneMarkup = current.sceneHtml || current.escenaHtml; /* backwards compat with pre-migration tools */
      if (!sceneMarkup && current.sceneHtmlKey) sceneMarkup = '<p>' + App.i18n.t(current.sceneHtmlKey) + '</p>';

      /* The line under the header keeps the activity's general goal (objetivo); the
         concrete instruction of this case goes inside the activity, above the scene. */
      setInstruction('objetivo');
      showCaseInstruction(current.instructionKey || null);

      if (sceneMode === 'money-token' && typeof current.cents === 'number') {
        var token = App.money.createToken(current.cents);
        token.classList.add('token-large');
        escena.appendChild(token);
      } else if (sceneMode === 'money-bundle') {
        renderMoneyGroup(escena, current.pieces);
      } else if (sceneMode === 'money-equivalent') {
        var equivalentTarget = document.createElement('div');
        equivalentTarget.className = 'activity-equivalent';
        var targetLabel = document.createElement('span');
        targetLabel.className = 'activity-equivalent__label';
      targetLabel.textContent = App.i18n.t(current.targetLabelKey || 'didacticTitle');
        equivalentTarget.appendChild(targetLabel);
        var targetToken = App.money.createToken(current.targetCents);
        targetToken.classList.add('token-large');
        equivalentTarget.appendChild(targetToken);
        escena.appendChild(equivalentTarget);
      } else if (sceneMode === 'money-change') {
        var changeScene = document.createElement('div');
        changeScene.className = 'activity-change';
        renderMoneyAmount(changeScene, current.paidLabelKey || 'didacticTitle', current.paidCents);
        renderMoneyAmount(changeScene, current.priceLabelKey || 'didacticTitle', current.costCents);
        escena.appendChild(changeScene);
      } else if (sceneMode === 'keypad') {
        /* The "scene" for keypad: render the question (you paid X,
           the purchase costs Y) and the visual purse for each amount. If the
           activity provides sceneHtml or escenaHtml, we honour it; otherwise
           we build the scene from paidCents/costCents. */
        if (sceneMarkup) {
          escena.innerHTML = sceneMarkup;
        } else if (current.sceneKey && typeof current.paidCents !== 'number') {
          /* A keypad case that is only a question (no paid/cost amounts): its text. */
          var questionText = document.createElement('p');
          questionText.textContent = App.i18n.t(current.sceneKey);
          escena.appendChild(questionText);
        } else {
          escena.innerHTML = '';
          var lbl1 = document.createElement('span');
          lbl1.textContent = App.i18n.t('core.challenge.paid') + ' ';
          var pay = document.createElement('span');
          pay.className = 'money-token note token-large';
          pay.textContent = App.money.format(current.paidCents);
          pay.setAttribute('role', 'img');
          pay.setAttribute('aria-label', App.money.spoken(current.paidCents));
          var lbl2 = document.createElement('span');
          lbl2.textContent = ' · ' + App.i18n.t('core.challenge.purchase') + ' ';
          var compra = document.createElement('span');
          compra.className = 'money-token note token-large';
          compra.textContent = App.money.format(current.costCents);
          compra.setAttribute('role', 'img');
          compra.setAttribute('aria-label', App.money.spoken(current.costCents));
          escena.appendChild(lbl1); escena.appendChild(pay);
          escena.appendChild(lbl2); escena.appendChild(compra);
        }
        renderKeypad(function (value) { onKeypadAnswer(value, current); });
        attemptsOnCurrent = 0;
        return;
      } else if (sceneMarkup) {
        escena.innerHTML = sceneMarkup;
      } else if (current.sceneKey) {
        var sceneText = document.createElement('p');
        sceneText.textContent = App.i18n.t(current.sceneKey);
        escena.appendChild(sceneText);
      } else if (current.promptKey) {
        var prompt = document.createElement('p');
        prompt.className = 'instruction-internal';
        prompt.textContent = App.i18n.t(current.promptKey);
        escena.appendChild(prompt);
      }

      if (current.agent && current.agentName) {
        var agent = document.createElement('p');
        agent.className = 'agent';
        agent.textContent = ({persona: '👤', empresa: '🏪', banco: '🏦'}[current.agent] || '👤') + ' ' + App.i18n.t(current.agentName);
        escena.appendChild(agent);
      }
      /* sceneMode 'sort': the scene is a card to place. The person taps the card
         first, and only then the box (an option) takes it. The boxes wait disabled. */
      var sortMode = sceneMode === 'sort';
      if (sortMode) {
        var sortCard = document.createElement('div');
        sortCard.className = 'sort-card';
        sortCard.setAttribute('role', 'button');
        sortCard.setAttribute('tabindex', '0');
        sortCard.setAttribute('aria-pressed', 'false');
        while (escena.firstChild) sortCard.appendChild(escena.firstChild);
        escena.appendChild(sortCard);
        var pickCard = function () {
          if (answerLocked) return;
          sortCard.classList.add('is-selected');
          sortCard.setAttribute('aria-pressed', 'true');
          $$('#options .option-btn').forEach(function (b) { b.disabled = false; });
          feedbackFor(App.i18n.t('core.sortPickBox'));
        };
        sortCard.addEventListener('click', pickCard);
        sortCard.addEventListener('keydown', function (event) {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pickCard(); }
        });
        feedbackFor(App.i18n.t('core.sortPickCard'));
      }
      var optionIndices = [];
      for (var oi = 0; oi < current.options.length; oi += 1) {
        optionIndices.push(oi);
      }
      var order = shuffle(optionIndices);
      order.forEach(function (i) {
        var optIdx = i;
        var btn = App.buttons.create('option-btn');
        var label = current.options[optIdx];
        if (typeof opts.formatOption === 'function') {
          btn.textContent = opts.formatOption(label, current);
        } else {
          btn.textContent = typeof label === 'string' ? App.i18n.t(label) : label;
        }
        btn.setAttribute('data-idx', String(optIdx));
        btn.addEventListener('click', function () { onAnswer(btn, optIdx, current); });
        options.appendChild(btn);
      });
      if (sortMode) {
        $$('#options .option-btn').forEach(function (b) { b.disabled = true; });
      }

      attemptsOnCurrent = 0;
    }

    /* A short line of guidance under the scene (sort mode). */
    function feedbackFor(text) {
      var feedback = $('#feedback');
      if (!feedback) return;
      feedback.textContent = text;
      feedback.className = 'feedback';
    }

    /* The basket: the right choices of this activity, in the order they were made.
       Each right answer puts its label in it, so the progress can be seen. */
    function addToBasket(label) {
      var basket = $('#basket');
      if (!basket) {
        basket = document.createElement('div');
        basket.id = 'basket';
        basket.className = 'basket';
        basket.setAttribute('aria-live', 'polite');
        var title = document.createElement('p');
        title.className = 'basket-title';
        title.textContent = App.i18n.t('core.basketTitle');
        basket.appendChild(title);
        var options = $('#options');
        if (options && options.parentNode) options.parentNode.insertBefore(basket, options);
      }
      var chip = document.createElement('span');
      chip.className = 'basket-item';
      chip.textContent = label;
      basket.appendChild(chip);
    }

    function clearBasket() {
      var basket = $('#basket');
      if (basket) {
        var items = basket.querySelectorAll('.basket-item');
        for (var i = 0; i < items.length; i += 1) items[i].remove();
      }
    }

    function onAnswer(btn, chosenIdx, current) {
      if (answerLocked) return;
      var hint = $('#hint');
      var feedback = $('#feedback');
      var allBtns = $$('#options .option-btn');

      if (chosenIdx === current.correctIndex) {
        btn.classList.add('correct');
        hint.hidden = true;
        hint.textContent = '';
        App.feedback.markCorrect(btn, allBtns);
        addToBasket(btn.textContent);
        feedback.textContent = App.i18n.t('core.understood') + ' ✓';
        feedback.className = 'feedback success';
        App.feedback.success();
        if (App.stars) App.stars.award();
        offerContinue();
        return;
      }

      attemptsOnCurrent += 1;
      totalAttempts += 1;
      btn.classList.add('encouraged');
      App.feedback.encourage(feedback, App.i18n.t('fallo'));

      if (attemptsOnCurrent >= 2) {
        allBtns.forEach(function (b) {
          b.disabled = true;
        });
        hint.hidden = false;
        hint.textContent = App.i18n.t(current.hintKey || 'pistaSigue');
        App.feedback.lockUntilAck([], feedback, function () {
          allBtns.forEach(function (b) {
            if (Number(b.getAttribute('data-idx')) === current.correctIndex) b.classList.add('correct');
          });
          hint.textContent = App.i18n.t(current.explanationKey || current.hintKey || 'pistaSigue');
          offerContinue();
        });
      } else {
        hint.hidden = false;
        hint.textContent = App.i18n.t(current.hintKey || 'pistaSigue');
        App.feedback.lockUntilAck(allBtns, feedback);
      }
    }

    /* Socratic loop para sceneMode: 'keypad'. Mismo ritmo que onAnswer:
       acierto → 700 ms y avanza; 1er fallo → pista; 2º fallo → explicación
       con la response correcta visible y avanza. */
    function onKeypadAnswer(value, current) {
      if (answerLocked) return;
      var hint = $('#hint');
      var feedback = $('#feedback');
      var submitBtn = $('#wizSubmit');
      if (submitBtn) submitBtn.disabled = true;

      var ok = typeof opts.checkAnswer === 'function'
        ? !!opts.checkAnswer(value, current)
        : false;

      if (ok) {
        feedback.textContent = App.i18n.t('core.understood') + ' ✓';
        feedback.className = 'feedback success';
        App.feedback.success();
        if (App.stars) App.stars.award();
        offerContinue();
        return;
      }

      attemptsOnCurrent += 1;
      totalAttempts += 1;
      App.feedback.encourage(feedback, App.i18n.t('fallo'));

      if (attemptsOnCurrent >= 2) {
        hint.hidden = false;
        hint.textContent = current.hintKey ? App.i18n.t(current.hintKey) : (App.i18n.has('core.challenge.hint') ? App.i18n.t('core.challenge.hint') : '');
        App.feedback.lockUntilAck([], feedback, function () {
          hint.textContent = typeof opts.explainAnswer === 'function'
            ? opts.explainAnswer(current)
            : (App.i18n.has('core.challenge.hint') ? App.i18n.t('core.challenge.hint') : '');
          offerContinue();
        });
      } else {
        hint.hidden = false;
        hint.textContent = current.hintKey
          ? App.i18n.t(current.hintKey)
          : (App.i18n.has('core.challenge.hintSubtract') ? App.i18n.t('core.challenge.hintSubtract')
            : (App.i18n.has('core.challenge.hint') ? App.i18n.t('core.challenge.hint') : ''));
        App.feedback.lockUntilAck($$('#options .keypad-key'), feedback, function () {
          if (submitBtn) submitBtn.disabled = false;
        });
      }
    }

    function offerContinue() {
      answerLocked = true;
      $$('#options button').forEach(function (b) { b.disabled = true; });
      var submit = $('#wizSubmit');
      if (submit) submit.disabled = true;
      var feedback = $('#feedback');
      App.feedback.lockUntilAck([], feedback, function () {
        currentIndex += 1;
        if (currentIndex >= cases.length) finishActivity();
        else {
          renderCurrentCase();
          focusScene();
        }
      });
    }

    function finishActivity() {
      lastRender = null; /* the finish screen is built once; a language change only repaints the static text */
      resolved = true;
      var progress = $('#activityProgress');
      if (progress) progress.hidden = true;
      var escena = $('#scene');
      var options = $('#options');
      var hint = $('#hint');
      var feedback = $('#feedback');
      var btnReiniciar = $('#btnRestart');
      escena.innerHTML = '';
      options.innerHTML = '';
      setInstruction('objetivo');
      hint.hidden = true;
      feedback.textContent = '';
      feedback.className = 'feedback';
      /* Si la actividad es de keypad, también vaciamos display/preview y
         reseteamos el submit-button para que no quede habilitado. */
      var amountEl = $('#wizAmount');
      if (amountEl) amountEl.textContent = '';
      var previewEl = $('#wizPreview');
      if (previewEl) previewEl.innerHTML = '';
      var submitEl = $('#wizSubmit');
      if (submitEl) {
        submitEl.disabled = true;
        submitEl.style.display = 'none';
      }

      var already = App.wallet.activityStatus(opts.slug);
      if (!already || !already.done) {
        App.wallet.credit(opts.rewardCents, 'activity:' + opts.slug);
        App.wallet.markActivityDone(opts.slug);
        if (App.achievements) App.achievements.onActivityFinished();
        feedback.textContent = App.i18n.t('completado') + ' +' +
          App.money.formatPractice(opts.rewardCents);
        feedback.className = 'feedback success';
        App.feedback.celebrate(App.i18n.t('feedback.success'));
      } else {
        feedback.textContent = App.i18n.t('yaCompletada');
        feedback.className = 'feedback';
      }
      refreshWalletChip();
      var transfer = document.createElement('p');
      transfer.textContent = App.i18n.t(opts.transferKey || 'objetivo');
      escena.appendChild(transfer);
      var back = document.querySelector('[data-suite-flow-block] .suite-chrome-menu');
      if (back) {
        var returnLink = back.cloneNode(true);
        returnLink.className = 'btn';
        options.appendChild(returnLink);
      }
      btnReiniciar.hidden = false;
      focusScene();
    }

    function init() {
      cases = opts.shuffleCases === false ? (opts.cases || opts.casos || []).slice() : shuffle(opts.cases || opts.casos || []);
      clearBasket();
      currentIndex = 0;
      attemptsOnCurrent = 0;
      totalAttempts = 0;
      resolved = false;

      var btnReiniciar = $('#btnRestart');
      if (btnReiniciar) {
        btnReiniciar.addEventListener('click', function () {
          cases = opts.shuffleCases === false ? (opts.cases || opts.casos || []).slice() : shuffle(opts.cases || opts.casos || []);
          currentIndex = 0;
          attemptsOnCurrent = 0;
          totalAttempts = 0;
          btnReiniciar.hidden = true;
          /* If we ended in keypad mode, the submit was hidden by
             finishActivity(); recover it for the new round. */
          var submitEl = $('#wizSubmit');
          if (submitEl) submitEl.style.display = '';
          renderDidactic();
          $('#btnStartActivity').focus();
        });
      }

      /* pairedDidactic: the explanation (left) and the case frame (right) share one row (.flow-pair).
         The frame takes the scene, the options and the feedback as they are; the instruction stays under
         the header, outside the frame. */
      if (opts.pairedDidactic && $('#scene') && !$('#explainPanel')) {
        var first = $('#scene');
        var wrap = document.createElement('div');
        wrap.className = 'flow-pair';
        var explainPanel = document.createElement('div');
        explainPanel.id = 'explainPanel';
        explainPanel.className = 'explain-panel';
        var frame = document.createElement('div');
        frame.className = 'flow-frame';
        first.parentNode.insertBefore(wrap, first);
        wrap.appendChild(explainPanel);
        wrap.appendChild(frame);
        ['#scene', '#options', '#hint', '#feedback'].forEach(function (sel) {
          var node = $(sel);
          if (node) frame.appendChild(node);
        });
        var restart = $('#btnRestart');
        if (restart && restart.parentNode) frame.appendChild(restart.parentNode);
      }
      var progress = document.createElement('div');
      /* The suite's progress bar: the page's only one, #progressBar. The shared chrome
         moves it under the header (data-suite-progress). */
      progress.id = 'progressBar';
      progress.className = 'progress-bar';
      progress.setAttribute('data-suite-progress', '');
      progress.hidden = true;
      progress.setAttribute('role', 'progressbar');
      progress.setAttribute('aria-valuemin', '0');
      progress.innerHTML = '<div class="progress-fill"></div>';
      var scene = $('#scene');
      scene.parentNode.insertBefore(progress, scene);
      refreshWalletChip();
      App.i18n.apply();
      renderDidactic();
    }

    /* Language change without a reload: the picker has saved the new language. Repaint the
       static text and redraw the view on screen from the same state (the case index is kept). */
    document.addEventListener('DOMContentLoaded', function () {
      if (!window.LocalePicker || typeof window.LocalePicker.repaint !== 'function') return;
      window.LocalePicker.repaint(function () {
        refreshWalletChip();
        if (lastRender) lastRender();
      });
    });

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }

  window.App.activity = { run: run };
})();
