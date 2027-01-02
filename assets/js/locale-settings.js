/* ============================================================
   Suite locale-settings: the ⚙️ drawer (language, theme, text size, contrast,
   sounds, the app's own rows and the data rows). locale-picker.js loads this file
   next to itself, and only on pages that show the gear. Do not load it on its
   own: create() needs what locale-picker.js passes in (env), including copy(),
   which gives the texts of locale-strings.js.

   The drawer is a native modal <dialog>: the browser makes the page behind it
   inert and handles Escape.

   Canonical source: apptonomia/doc/templates/assets/js/locale-settings.js. Copies
   in each app must stay byte-identical.
   ============================================================ */
(function () {
  /* Only light and dark are chosen here. A saved "auto" of an old version is not
     in the list, so it reads as "light". High contrast wins over both. */
  var THEMES = ['light', 'dark'];
  var SIZES = ['small', 'normal', 'large'];
  var SCALE = { small: 0.9, normal: 1, large: 1.15 };

  function readJson(key) {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) {}
    return saved && typeof saved === 'object' ? saved : {};
  }

  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  /* Removes only this app's keys (by prefix), never the whole storage, because
     the browser may share the origin with other apps of the suite. */
  function clearAppStorage(prefix) {
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && key.indexOf(prefix) === 0) keys.push(key);
      }
    } catch (e) { /* storage may be off */ }
    keys.forEach(function (key) {
      try { localStorage.removeItem(key); } catch (e) { /* tolerated */ }
    });
  }

  /* ---------- markup ---------- */

  /* A row of buttons where one is pressed: <name> is "theme" or "size". */
  function choiceRow(name, labelKey, values, valueKeys) {
    var id = 'locale-settings-' + name;
    return '<div class="locale-settings-row"><span id="' + id + '" data-t="' + labelKey + '"></span>' +
      '<div class="locale-settings-options" role="group" aria-labelledby="' + id + '">' +
      values.map(function (value, i) {
        return '<button type="button" data-settings-' + name + '="' + value + '" data-t="' + valueKeys[i] + '"></button>';
      }).join('') +
      '</div></div>';
  }

  function checkRow(name, labelKey) {
    return '<label class="locale-settings-row locale-settings-check"><span data-t="' + labelKey + '"></span>' +
      '<input type="checkbox" data-settings-' + name + '></label>';
  }

  /* A destructive action: a button, then "are you sure?" with its two answers. */
  function confirmRow(name) {
    var id = 'locale-settings-' + name + '-warn';
    var attr = 'data-settings-' + name;
    return '<div class="locale-settings-row" ' + attr + '-row>' +
      '<p data-t="' + name + 'Label"></p>' +
      '<button type="button" class="locale-settings-action" ' + attr + ' data-t="' + name + 'Button"></button>' +
      '<div ' + attr + '-confirm hidden>' +
        '<p id="' + id + '" data-t="' + name + 'Warn"></p>' +
        '<div class="locale-settings-options" role="group" aria-labelledby="' + id + '">' +
          '<button type="button" ' + attr + '-no data-t="' + name + 'No"></button>' +
          '<button type="button" ' + attr + '-yes data-t="' + name + 'Yes"></button>' +
        '</div>' +
      '</div>' +
      '<p ' + attr + '-done aria-live="polite"></p>' +
    '</div>';
  }

  function create(env) {
    var cfg = env.cfg;
    var hasPersonReset = typeof cfg.personalReset === 'function';
    var state = null;
    var sounds = null;
    var textSizeIsExplicit = false;
    var baseRootFontSize = null;
    var baseTextBaseSize = null;
    var trigger = null;
    var drawer = null;

    function $(selector) { return drawer.querySelector(selector); }
    function $$(selector) { return Array.prototype.slice.call(drawer.querySelectorAll(selector)); }
    function on(selector, type, handler) {
      $$(selector).forEach(function (el) { el.addEventListener(type, handler); });
    }

    /* ---------- state ---------- */

    function loadSettings() {
      var saved = readJson(env.SETTINGS_KEY);
      textSizeIsExplicit = saved.textSizeSet === true || saved.textSize === 'small' || saved.textSize === 'large';
      return {
        textSize: SIZES.indexOf(saved.textSize) !== -1 ? saved.textSize : 'normal',
        textSizeSet: textSizeIsExplicit,
        theme: THEMES.indexOf(saved.theme) !== -1 ? saved.theme : 'light',
        contrast: saved.contrast === true
      };
    }

    function loadSounds() {
      var saved = readJson(env.SOUND_SETTINGS_KEY);
      return { success: saved.success !== false, error: saved.error === true };
    }

    /* Paints the saved choices on <html>. Apps with their own rows
       (standardRows: false) paint their own. */
    function applyAppearance() {
      if (!env.STANDARD_ROWS) return;
      var html = document.documentElement;
      if (baseRootFontSize === null) baseRootFontSize = parseFloat(window.getComputedStyle(html).fontSize) || 16;
      var scale = SCALE[state.textSize];
      html.setAttribute('data-a11y-text', state.textSize);
      html.setAttribute('data-a11y-contrast', state.contrast ? 'high' : 'normal');
      html.style.fontSize = scale === 1 ? '' : (baseRootFontSize * scale) + 'px';
      if (textSizeIsExplicit) {
        if (env.TEXT_BASE_TOKEN) {
          if (baseTextBaseSize === null) {
            baseTextBaseSize = parseFloat(window.getComputedStyle(html).getPropertyValue('--text-base')) || 18;
          }
          html.style.setProperty('--text-base', (baseTextBaseSize * scale) + 'px');
        }
        html.style.setProperty('--text-scale', scale);
      } else if (env.TEXT_BASE_TOKEN) {
        /* Without an explicit choice the tokens stay with the stylesheet: pinned
           on <html>, "Normal" would no longer mean the stylesheet's size. */
        html.style.removeProperty('--text-base');
        html.style.removeProperty('--text-scale');
      }
      /* The attribute is always set, so no stylesheet decides from the system theme. */
      html.setAttribute('data-theme', state.contrast ? 'contrast' : state.theme);
    }

    /* ---------- drawer ---------- */

    function drawerMarkup() {
      var rows = '';
      /* The language goes first: it is the most used setting, and from the top its
         list opens over the next rows instead of past the bottom edge. */
      if (env.LANGUAGE_IN_DRAWER) {
        rows += '<div class="locale-settings-row locale-settings-language" data-settings-language-row>' +
          '<span data-t="language"></span></div>';
      }
      if (env.STANDARD_ROWS) {
        rows += choiceRow('theme', 'theme', THEMES, ['themeLight', 'themeDark']) +
          choiceRow('size', 'textSize', SIZES, SIZES) +
          checkRow('contrast', 'contrast');
      }
      if (env.SOUND_SETTINGS_ENABLED) {
        rows += checkRow('success', 'successSound') + checkRow('error', 'errorSound');
      }
      /* The app's own rows are moved in here, before the data rows: deleting stays last. */
      rows += '<div data-settings-app-rows hidden></div>';
      if (hasPersonReset) rows += confirmRow('person');
      if (env.RESET_PREFIX) rows += confirmRow('reset');
      if (env.STANDARD_ROWS) rows += '<p class="locale-settings-help" data-settings-help data-t="help"></p>';
      return '<div class="locale-settings-drawer-header">' +
          '<h2 id="accessibility-settings-title" data-settings-title data-t="title"></h2>' +
          '<button type="button" class="locale-settings-close" data-settings-close>✕</button>' +
        '</div>' +
        '<div class="locale-settings-drawer-body">' + rows + '</div>';
    }

    function placeAppRows() {
      var marker = $('[data-settings-app-rows]');
      var source = env.EXTRA_ROWS_ID && document.getElementById(env.EXTRA_ROWS_ID);
      if (source) {
        /* Moved, not copied: ids and listeners survive. */
        while (source.firstChild) marker.parentNode.insertBefore(source.firstChild, marker);
        source.remove();
      }
      marker.remove();
    }

    /* Texts in the current language and the controls in the current state. */
    function render() {
      var copy = env.copy();
      $$('[data-t]').forEach(function (el) { el.textContent = copy[el.getAttribute('data-t')]; });
      $('[data-settings-close]').setAttribute('aria-label', copy.close);
      trigger.setAttribute('aria-label', copy.title);
      $$('[data-settings-size]').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-settings-size') === state.textSize));
      });
      $$('[data-settings-theme]').forEach(function (button) {
        button.setAttribute('aria-pressed', String(button.getAttribute('data-settings-theme') === state.theme));
      });
      if (env.STANDARD_ROWS) $('[data-settings-contrast]').checked = state.contrast;
      if (env.SOUND_SETTINGS_ENABLED) {
        $('[data-settings-success]').checked = sounds.success;
        $('[data-settings-error]').checked = sounds.error;
      }
    }

    function choose(change) {
      Object.keys(change).forEach(function (key) { state[key] = change[key]; });
      writeJson(env.SETTINGS_KEY, state);
      applyAppearance();
      render();
    }

    function bindStandardRows() {
      on('[data-settings-size]', 'click', function (event) {
        textSizeIsExplicit = true;
        choose({ textSize: event.currentTarget.getAttribute('data-settings-size'), textSizeSet: true });
      });
      /* Choosing a theme turns high contrast off: otherwise the button would show
         pressed with nothing to see. */
      on('[data-settings-theme]', 'click', function (event) {
        choose({ theme: event.currentTarget.getAttribute('data-settings-theme'), contrast: false });
      });
      on('[data-settings-contrast]', 'change', function (event) {
        choose({ contrast: event.target.checked });
      });
      ['success', 'error'].forEach(function (name) {
        on('[data-settings-' + name + ']', 'change', function (event) {
          sounds[name] = event.target.checked;
          writeJson(env.SOUND_SETTINGS_KEY, sounds);
        });
      });
    }

    /* Puts a confirmation row back to its first step. */
    function cancelRow(name) {
      var attr = '[data-settings-' + name;
      if (!$(attr + '-row]')) return;
      $(attr + '-confirm]').hidden = true;
      $(attr + ']').hidden = false;
      $(attr + '-done]').textContent = '';
    }

    /* Two steps; "No" takes the focus. */
    function bindConfirmRow(name, confirmed) {
      var attr = '[data-settings-' + name;
      if (!$(attr + '-row]')) return;
      on(attr + ']', 'click', function (event) {
        event.currentTarget.hidden = true;
        $(attr + '-confirm]').hidden = false;
        $(attr + '-no]').focus();
      });
      on(attr + '-no]', 'click', function () {
        cancelRow(name);
        $(attr + ']').focus();
      });
      on(attr + '-yes]', 'click', confirmed);
    }

    function bindDataRows() {
      bindConfirmRow('reset', function () {
        clearAppStorage(env.RESET_PREFIX);
        window.location.reload();
      });
      /* The app's personalReset() says whether it needs a reload. */
      bindConfirmRow('person', function () {
        if (cfg.personalReset() === true) { window.location.reload(); return; }
        cancelRow('person');
        $('[data-settings-person-done]').textContent = env.copy().personDone;
        $('[data-settings-person]').focus();
      });
    }

    /* ---------- open and close ---------- */

    function open() {
      /* A confirmation left pending when the drawer was closed is a "no". */
      cancelRow('reset');
      cancelRow('person');
      render();
      if (!drawer.open) drawer.showModal();
      drawer.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
      $('[data-settings-close]').focus();
    }

    /* Closes at once, so the page is usable again; the slide-out is CSS alone. */
    function close() {
      if (!drawer || !drawer.open) return;
      drawer.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
      drawer.close();
      trigger.focus();
    }

    function bindDrawer() {
      trigger.addEventListener('click', open);
      on('[data-settings-close]', 'click', close);
      /* A click on the backdrop reaches the dialog itself, outside its box. */
      drawer.addEventListener('click', function (event) {
        if (event.target !== drawer) return;
        var box = drawer.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right) close();
      });
      /* Escape. The browser may close the dialog anyway (a second Escape), so
         "close" leaves the gear in step too. */
      drawer.addEventListener('cancel', function (event) {
        event.preventDefault();
        close();
      });
      /* The event arrives later: by then the drawer may be open again. */
      drawer.addEventListener('close', function () {
        if (drawer.open) return;
        drawer.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
      });
      /* A modal dialog lets Tab reach the browser's own bar: here it cycles inside. */
      drawer.addEventListener('keydown', function (event) {
        if (event.key !== 'Tab') return;
        var focusable = $$('button, [href], input, select, textarea').filter(function (el) {
          return !el.disabled && el.getClientRects().length > 0;
        });
        if (!focusable.length) return;
        var edge = focusable[event.shiftKey ? 0 : focusable.length - 1];
        if (document.activeElement !== edge) return;
        event.preventDefault();
        focusable[event.shiftKey ? focusable.length - 1 : 0].focus();
      });
    }

    /* The gear goes in the header row of #locale-picker. That row is read before
       the picker moves into the drawer. */
    function mountTrigger(picker) {
      trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'locale-settings-trigger';
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', 'accessibility-settings');
      trigger.textContent = '⚙️';
      var row = picker && picker.parentNode;
      if (!row) return;
      /* Beside the language list, which keeps #locale-picker as its anchor; alone
         at the end of the row when the language lives in the drawer. */
      if (env.LANGUAGE_IN_DRAWER) row.appendChild(trigger);
      else row.insertBefore(trigger, picker.nextSibling);
    }

    function build() {
      state = loadSettings();
      sounds = loadSounds();
      if (env.SOUND_SETTINGS_ENABLED) writeJson(env.SOUND_SETTINGS_KEY, sounds);
      applyAppearance();

      var picker = document.getElementById('locale-picker');
      mountTrigger(picker);
      drawer = document.createElement('dialog');
      drawer.id = 'accessibility-settings';
      drawer.className = 'locale-settings-drawer';
      drawer.setAttribute('role', 'dialog');
      drawer.setAttribute('aria-modal', 'true');
      drawer.setAttribute('aria-labelledby', 'accessibility-settings-title');
      drawer.innerHTML = drawerMarkup();
      placeAppRows();
      /* The app's container is moved, not rebuilt, so it keeps its id and listeners. */
      if (env.LANGUAGE_IN_DRAWER && picker) $('[data-settings-language-row]').appendChild(picker);
      document.body.appendChild(drawer);
      render();
      bindStandardRows();
      bindDataRows();
      bindDrawer();
    }

    return {
      build: build,
      close: close,
      refresh: function () { if (drawer) render(); }
    };
  }
  window.LocalePickerSettings = { create: create };
})();
