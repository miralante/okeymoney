/* ==========================================================================
   Okeymoney — Shared visual money (euros only, worded in the active language)

   Real wallet amounts always use euros; locale changes wording and decimal separators.

   The Practice wallet keeps its fictitious "Tokens" currency, regardless
   of locale (the practice plane is intentionally separated from the real
   plane; see product.md §3).

   All amounts are ALWAYS in cents (integers): avoids floating-point
   errors. The catalog below lists the euro coins and notes; its `currencies`
   field holds the languages that show each one, and today every language
   shows them all.

   CSS classes (.money-token, .money-coin-1-cent … .money-coin-2,
   .money-note-5 … .money-note-50) live in assets/css/components.css.
   Load after feedback.js, before strings.<locale>.js.
   ========================================================================== */
(function () {
  'use strict';

  window.App = window.App || {};

  App.i18n.register({
    money: {
      major: { one: 'euro', other: 'euros' },
      minor: { one: 'céntimo', other: 'céntimos' },
      minorSymbol: 'c',
      and: 'y',
      symbol: '€'
    },
    practice: {
      name: { one: 'token', other: 'tokens' },
      sub: 'subtokens',
      symbol: '🔑'
    }
  }, 'es');
  App.i18n.register({
    money: {
      major: { one: 'euro', other: 'euros' },
      minor: { one: 'cent', other: 'cents' },
      minorSymbol: '¢',
      and: 'and',
      symbol: '€'
    },
    practice: {
      name: { one: 'token', other: 'tokens' },
      sub: 'subtokens',
      symbol: '🔑'
    }
  }, 'en');

  var CATALOG = [
    { cents: 1,     css: 'money-coin-1-cent', currencies: ['es', 'en'] },
    { cents: 2,     css: 'money-coin-2-cent', currencies: ['es', 'en'] },
    { cents: 5,     css: 'money-coin-5',    currencies: ['es', 'en'] },
    { cents: 10,    css: 'money-coin-10',   currencies: ['es', 'en'] },
    { cents: 20,    css: 'money-coin-20',   currencies: ['es', 'en'] },
    { cents: 50,    css: 'money-coin-50',   currencies: ['es', 'en'] },
    { cents: 100,   css: 'money-coin-1',    currencies: ['es', 'en'] },
    { cents: 200,   css: 'money-coin-2',    currencies: ['es', 'en'] },
    { cents: 500,   css: 'money-note-5',    currencies: ['es', 'en'] },
    { cents: 1000,  css: 'money-note-10',   currencies: ['es', 'en'] },
    { cents: 2000,  css: 'money-note-20',   currencies: ['es', 'en'] },
    { cents: 5000,  css: 'money-note-50',   currencies: ['es', 'en'] },
  ];

  function info(cents, loc) {
    loc = loc || App.i18n.locale();
    var entries = CATALOG.filter(function (d) {
      return d.cents === cents && d.currencies.indexOf(loc) !== -1;
    });
    return entries[0];
  }

  function kindFromCss(css) {
    return /^money-note-/.test(css) ? 'note' : 'coin';
  }

  function label(cents) {
    var sym = App.i18n.has('money.symbol') ? App.i18n.t('money.symbol') : '€';
    if (cents >= 100) return sym + ' ' + (cents / 100);
    return String(cents) + ' ' + (App.i18n.has('money.minorSymbol') ? App.i18n.t('money.minorSymbol') : 'c');
  }

  /* The decimal separator of the active language, read from Intl: ',' in Spanish, '.' in English. */
  function decimalSeparator() {
    var parts = new Intl.NumberFormat(App.i18n.lang()).formatToParts(1.5);
    for (var i = 0; i < parts.length; i++) if (parts[i].type === 'decimal') return parts[i].value;
    return ',';
  }

  function format(cents) {
    var sym = App.i18n.has('money.symbol') ? App.i18n.t('money.symbol') : '€';
    var num = (cents / 100).toFixed(2).replace('.', decimalSeparator());
    return num + ' ' + sym;
  }

  function formatPractice(cents) {
    var symbol = (App.i18n.has('practice.symbol') ? App.i18n.t('practice.symbol') : '🔑') + ' ';
    return symbol + (cents / 100).toFixed(2).replace('.', decimalSeparator());
  }

  function spokenPractice(cents) {
    var n = Math.floor(cents / 100);
    var c = cents % 100;
    var nameText = n + ' ' + App.i18n.t('practice.name', { count: n });
    if (n && c) return nameText + ' ' + App.i18n.t('money.and') + ' ' + c + ' ' + App.i18n.t('practice.sub');
    if (n) return nameText;
    return c + ' ' + App.i18n.t('practice.sub');
  }

  function spoken(cents) {
    var e = Math.floor(cents / 100);
    var c = cents % 100;
    var majorText = e + ' ' + App.i18n.t('money.major', { count: e });
    var minorText = c + ' ' + App.i18n.t('money.minor', { count: c });
    if (e && c) return majorText + ' ' + App.i18n.t('money.and') + ' ' + minorText;
    if (e) return majorText;
    return minorText;
  }

  function createToken(cents) {
    var loc = App.i18n.locale();
    var d = info(cents, loc);
    if (!d) d = info(cents, 'es');
    var el = document.createElement('span');
    el.className = 'money-token ' + kindFromCss(d.css) + ' ' + d.css;
    el.setAttribute('data-value', String(cents));
    el.textContent = label(cents);
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', spoken(cents));
    return el;
  }

  function breakdown(cents) {
    var loc = App.i18n.locale();
    var pool = CATALOG
      .filter(function (d) { return d.currencies.indexOf(loc) !== -1; })
      .slice()
      .sort(function (a, b) { return b.cents - a.cents; });
    var pieces = [];
    var remaining = cents;
    pool.forEach(function (d) {
      while (remaining >= d.cents) {
        pieces.push(d.cents);
        remaining -= d.cents;
      }
    });
    return pieces;
  }

  function paintTokens(container, pieces) {
    if (!container) return;
    container.innerHTML = '';
    (pieces || []).forEach(function (cents) {
      var token = createToken(cents);
      container.appendChild(token);
    });
  }

  window.App.money = {
    CATALOG: CATALOG,
    info: info,
    label: label,
    format: format,
    formatPractice: formatPractice,
    spokenPractice: spokenPractice,
    spoken: spoken,
    createToken: createToken,
    breakdown: breakdown,
    paintTokens: paintTokens
  };
})();
