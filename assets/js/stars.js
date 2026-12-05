/* Okeymoney — the star counter.
   One star for each answer that is right (App.stars.award, called by the
   activity runtime). The total is kept with App.storage ('stars'), so the
   gear reset clears it with the rest of the app's data. The counter and the
   goal line are painted with the suite's stars engine (stars-engine.js). */
(function () {
  'use strict';

  window.App = window.App || {};

  function total() {
    var data = App.storage.get('stars');
    return data && typeof data.total === 'number' && data.total > 0 ? data.total : 0;
  }

  /* Paints the counter on the page that has one (the home). Activity pages have none. */
  function paint() {
    var el = document.querySelector('[data-suite-stars]');
    if (!el) return;
    var n = total();
    if (App.chrome && App.chrome.paintStars) App.chrome.paintStars(n, el);
    if (window.ApptonomiaStars) {
      window.ApptonomiaStars.goal(el, n, {
        reached: App.i18n.t('starsReached'),
        goal: App.i18n.t('starsGoal')
      });
    }
  }

  /* One more star: the total is saved, then the counter is repainted. */
  function award() {
    App.storage.set('stars', { total: total() + 1 });
    paint();
  }

  App.stars = { total: total, award: award, paint: paint };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', paint);
  } else {
    paint();
  }
})();
