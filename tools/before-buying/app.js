/* tools/before-buying — Four calm questions before a purchase.
   Adapted as an original learning activity from the linked Preahorro idea. */
(function () {
  'use strict';
  App.activity.run({
    slug: 'before-buying',
    rewardCents: 1000,
    pairedDidactic: true,
    cases: [
      { id: 'q1', instructionKey: 'q1instr', sceneHtmlKey: 'q1scene',
        options: ['opNeed', 'opWant', 'opNotSure'], correctIndex: 1,
        hintKey: 'q1hint', explanationKey: 'q1expl' },
      { id: 'q2', instructionKey: 'q2instr', sceneHtmlKey: 'q2scene',
        options: ['opBuyNow', 'opBorrow', 'opWait'], correctIndex: 2,
        hintKey: 'q2hint', explanationKey: 'q2expl' },
      { id: 'q3', instructionKey: 'q3instr', sceneHtmlKey: 'q3scene',
        options: ['opCompare', 'opBuyNow', 'opSkip'], correctIndex: 0,
        hintKey: 'q3hint', explanationKey: 'q3expl' },
      { id: 'q4', instructionKey: 'q4instr', sceneHtmlKey: 'q4scene',
        options: ['opFeelGood', 'opThinkLong', 'opNoThink'], correctIndex: 1,
        hintKey: 'q4hint', explanationKey: 'q4expl' }
    ]
  });
})();
