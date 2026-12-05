/* Okeymoney — texts of the stars goal line ("Ya tienes N estrellas · A por las M estrellas").
   Used by stars.js through stars-engine.js. Loaded after i18n.js, on the home and on every activity. */
(function () {
  'use strict';

  App.i18n.register({
    starsReached: 'Ya tienes {n} estrellas',
    starsGoal: 'A por las {n} estrellas'
  }, 'es');

  App.i18n.register({
    starsReached: 'You already have {n} stars',
    starsGoal: 'Going for {n} stars'
  }, 'en');
})();
