/* tools/safe-money — Texts (EN) */
(function () {
  'use strict';
  App.i18n.register({
    title: 'Keep your money safe',
    metaDescription: 'Spot unusual transfers and scams, and decide how to act.',
    objetivo: 'When something does not add up, spot the risk before moving money.',
    instruccion: 'Read the situation and choose what you would do.',
    didacticTitle: 'Stop if something looks strange',
    didacticBody: 'Do not share passwords or codes. Check who wants your money.',
    didacticExampleLabel: 'Example',
    didacticExample: 'If you get an urgent text, do not open the link. Call your bank.',
    didacticContinue: 'Try situations',

    s1instr: 'You got an unexpected Bizum of 50 €. What do you do?',
    s2instr: 'You sent 100 € to the wrong number by mistake. What do you do?',
    s3instr: 'You get an SMS from your "bank" with a link to "verify your account". What do you do?',
    s4instr: 'Someone calls saying they are from your bank and asks for your passwords. What do you do?',
    s5instr: 'A "family member" asks you for an urgent Bizum because of a problem. What do you do?',
    s6instr: 'You are about to buy a second-hand phone on a resale app. What do you do?',

    opLlamarBanco: '📞 I call my bank first',
    opNoGastar: '🚫 I do not spend it and I do not send it back',
    opGastar: '💸 I spend it on something I want',
    opDevolver: '↩️ I send it back to the number that wrote me',
    opAvisar: '🗣️ I hang up and tell my family',
    opSeguirLlamada: '🗣️ I keep talking to check that it is really the bank',
    opCortar: '🚫 I hang up and I do not share my passwords',
    opDecirClaves: '🔑 I share my passwords to "verify" myself',
    opPinchar: '🔗 I tap the link to see what it says',
    opBorrar: '🗑️ I delete the SMS and tell my bank',
    opPagarRapido: '💸 I pay quickly before the offer runs out',
    opLlamarFamiliar: '📞 I call that family member another way to confirm',
    opPedirMas: '💸 I send more money if they ask for it',
    opPagarAdelanto: '💸 I pay a deposit to "reserve" it',
    opQuedarBanco: '🏦 I meet in person and pay at the bank',
    opComprarYa: '✅ I buy it now before someone else gets it',

    s1pista: 'Money you were not expecting may be someone else\'s mistake. The first step is to call your bank, not to spend it.',
    s2pista: 'If you sent money by mistake, act fast. Tell your bank as soon as you can.',
    s3pista: 'Banks never ask you to verify anything via SMS links. Be careful and check on your own.',
    s4pista: 'Your real bank already has your details. They will never ask for your passwords on the phone.',
    s5pista: 'Even if it seems urgent, first check who it is. Do it through another channel.',
    s6pista: 'Deals that look too good are usually a trap. Better to meet in person and pay safely.',

    s1expl: 'Do not spend that money or send it to that number. Tell your bank. If you spend it, you may have to pay it back yourself.',
    s2expl: 'Tell your bank as soon as you can. This makes it easier to get the money back or stop the payment.',
    s3expl: 'Banks do not send SMS links to check your details. Delete the message. If you are unsure, call your bank using the number on your card.',
    s4expl: 'Your bank already has your details. It does not need your passwords. Hang up and call the bank using its official number.',
    s5expl: 'It may not be your relative. Hang up and call them yourself on the number you already have.',
    s6expl: 'When buying from a person, meet in a safe place. Do not send money in advance. A deal that is too good may be a scam.',

    completado: 'Well done! You know how to look after your money.',
    reiniciar: 'Try it again',
    fallo: 'Almost. Read the situation again, calmly.',
    yaCompletada: 'You have already tried this situation. You can try it again.',
    sm1scene: '📩 <strong>+€50.00</strong><br>Bizum received<br>From: unknown number',
    sm2scene: '📤 Bizum sent<br>To: 612 345 678<br>Amount: €100.00',
    sm3scene: '📩 SMS from "Bank"<br>"Check your account here:<br>🔗 bbanco-seguro.info"',
    sm4scene: '📞 "Hello, I am from your bank.<br>I need your passwords<br>to protect your account."',
    sm5scene: '📱 WhatsApp<br>"I am your cousin. I am<br>in trouble. Can you<br>send me €200 now?"',
    sm6scene: '📱 New mobile phone, €200<br>(it costs €600 new)<br>"Only today. Pay part of it<br>by Bizum and I will send it."'
  }, 'en');
})();
