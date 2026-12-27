/* ==========================================================================
   tools/safe-money/app.js
   Activity: "Mi dinero está seguro" — practice recognising erroneous
   transfers and common scams (phishing, fake bank calls, urgent Bizum
   impersonation, fake resale listings) and choosing the right action.
   6 cases, Socratic help, +15 tokens on completion.
   ========================================================================== */
(function () {
  'use strict';

  App.activity.run({
    slug: 'safe-money',
    pairedDidactic: true,
    rewardCents: 1500,
    cases: [
      {
        id: 'sm1',
        instructionKey: 's1instr',
        sceneHtmlKey: 'sm1scene',
        options: ['opLlamarBanco', 'opGastar', 'opDevolver'],
        correctIndex: 0,
        hintKey: 's1pista',
        explanationKey: 's1expl'
      },
      {
        id: 'sm2',
        instructionKey: 's2instr',
        sceneHtmlKey: 'sm2scene',
        options: ['opLlamarBanco', 'opPedirMas', 'opNoGastar'],
        correctIndex: 0,
        hintKey: 's2pista',
        explanationKey: 's2expl'
      },
      {
        id: 'sm3',
        instructionKey: 's3instr',
        sceneHtmlKey: 'sm3scene',
        options: ['opBorrar', 'opPinchar', 'opLlamarBanco'],
        correctIndex: 0,
        hintKey: 's3pista',
        explanationKey: 's3expl'
      },
      {
        id: 'sm4',
        instructionKey: 's4instr',
        sceneHtmlKey: 'sm4scene',
        options: ['opCortar', 'opDecirClaves', 'opSeguirLlamada'],
        correctIndex: 0,
        hintKey: 's4pista',
        explanationKey: 's4expl'
      },
      {
        id: 'sm5',
        instructionKey: 's5instr',
        sceneHtmlKey: 'sm5scene',
        options: ['opLlamarFamiliar', 'opPagarRapido', 'opPedirMas'],
        correctIndex: 0,
        hintKey: 's5pista',
        explanationKey: 's5expl'
      },
      {
        id: 'sm6',
        instructionKey: 's6instr',
        sceneHtmlKey: 'sm6scene',
        options: ['opQuedarBanco', 'opPagarAdelanto', 'opComprarYa'],
        correctIndex: 0,
        hintKey: 's6pista',
        explanationKey: 's6expl'
      }
    ]
  });
})();
