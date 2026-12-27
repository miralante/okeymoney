/* ==========================================================================
   Okeymoney — Shared utilities
   Exposes window.App.utils
   Load with: <script src="assets/js/utils.js"></script>
   ========================================================================== */
(function () {
  'use strict';

  window.App = window.App || {};

  /** Shortcut for querySelector. */
  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  /** Shortcut for querySelectorAll (returns an Array). */
  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  /** Today's date as 'YYYY-MM-DD' (local time). */
  function today() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  /** A stored 'YYYY-MM-DD' date in the words of the active language. The date is built in local
      time: new Date('YYYY-MM-DD') is midnight UTC, the day before in the Americas. */
  function formatDate(iso) {
    var parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (!parts) return String(iso);
    return new Intl.DateTimeFormat(App.i18n.lang(), { day: 'numeric', month: 'long', year: 'numeric' })
      .format(new Date(+parts[1], parts[2] - 1, +parts[3]));
  }

  /** true if the user prefers less animation. */
  function reducedMotion() {
    return window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Generates a short, non-cryptographic unique id for local records. */
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  var ESCAPE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  /** Escapes free text (e.g. a goal name typed by the person) before it is
      concatenated into an innerHTML string or an HTML attribute. */
  function escapeHtml(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, function (c) { return ESCAPE_MAP[c]; });
  }

  window.App.utils = {
    $: $,
    $$: $$,
    today: today,
    formatDate: formatDate,
    reducedMotion: reducedMotion,
    uid: uid,
    escapeHtml: escapeHtml
  };
})();
