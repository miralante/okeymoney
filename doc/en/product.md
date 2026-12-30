# Product — Okeymoney

> What Okeymoney is, what it offers and what it does not do. The principles of the suite are in
> [`spec.md`](spec.md), and who it is for, in [`accessibility.md`](accessibility.md): here is only what belongs
> to Okeymoney.
>
> 🌐 **Other language:** [Español](../es/producto.md)

## 1. What Okeymoney is

Okeymoney helps the person manage their money on their own: knowing how much they have, telling apart what they need
from what can wait, organising payments and spending, saving towards a goal, buying calmly and protecting themselves
from scams or strange requests.

It is not a bank, a financial adviser, a clinical assessment or a competitive game.

### 1.1 Objectives

Okeymoney should:

1. support autonomy in small money decisions;
2. make amounts, purchases, payments, saving and requests for money easier
   to understand;
3. transfer learning to everyday situations;
4. provide clear language, one idea at a time and understandable support;
5. let people make mistakes, ask for help and try again without fear;
6. show what will happen before a decision is confirmed;
7. turn each exercise into a recognisable and useful practice.

## 2. Learning with scenes from daily life

Okeymoney has **real flows** (receive money, register an expense,
create a goal, add money to a goal, plan a payment and recount the
balance). It also offers safe simulations for rights, communication,
safety and unexpected problems. Each flow is built as a
**mini-simulation of everyday life**, a recognisable scene (a purchase,
saving up for something they want) in which the person makes a **real
decision** and sees its **immediate consequence** in the safe space of
the app (their balance, their goal, their history).

This applies to every flow the app already has:

In `tools/` activities, the person first sees a short explanation with an
everyday example. They then press **Try situations** and answer cases to
check their understanding. The explanation prepares the decision; the
activity checks whether they can use it, without turning the screen into a
course lesson.

- **Scene + decision** (e.g. `Register an expense`: "what did you
  spend on?" → 6 large categories).
- **Step-by-step guidance** (e.g. `Create goal`: picture + name +
  price).
- **Immediate reinforcement** (e.g. `Add money to a goal`: the progress
  bar advances live and the amount is subtracted from the Mi dinero
  balance on confirm).
- **Reversible rehearsal** (e.g. a safety or complaint decision): the
  person practises a response without changing the ledger.
- **Asset life**: estimate depreciation with a transparent formula and
  decide how to respond to obsolescence (repair, reuse or replace),
  without automatically recording an expense.
- **Return and risk**: calculate a hypothetical gain and check whether it
  fits the time horizon, access to money and diversification; a return is
  never presented as a promise.
- **Investment operations**: distinguish buying or contributing, selling or
  redeeming, collecting returns and transferring, without connecting to a
  broker or executing any order.
- **Bank cards and accounts**: distinguish debit, credit, prepaid, current
  and savings products by where the money comes from and when it is charged,
  without recommending providers or opening products.
- **Housing**: compare renting and owning by reviewing upfront costs,
  payments, maintenance, flexibility and time horizon, without presenting one
  option as universally better.

The mandatory anatomy of an Okeymoney flow is:

1. **Everyday context**: each step opens with one short, concrete
   sentence ("What did you spend on?", "How much?", "How much do you
   want to save?") that anchors what is about to happen in the
   person's real life.
2. **Real decision**: 1–6 large, visible options; one unambiguous
   decision should cost one tap, not two.
3. **Immediate preview**: in the numeric step, the amount is broken
   down into coins and banknotes live ([`design.md`](design.md) §2) — the
   person sees the visual consequence before confirming.
4. **Explicit confirmation**: there is always a final step with a
   summary + one big "Save" button; nothing is saved silently.
5. **Visible consequence**: on save, the person returns to Mi dinero
   and sees the balance, the goal and the history already updated —
   the direct cause and effect of what they just did.

### 2.1 Socratic method and significant learning

Okeymoney does not train "skills in the abstract": it trains **everyday
life with money**. This rests on two foundations the product formally
declares as non-negotiable:

- **Significant learning** (in the Ausubel–Novak sense): practice is
  anchored in what the person already knows about home, neighbourhood
  and routines — never in abstract examples or technical vocabulary.
  The new is connected to the known (the *substantive relation*
  criterion), and what was practised closes with an explicit line that
  returns it to the moment of the day it will be useful — the
  *transfer*.
- **Socratic method**: faced with a decision, the person **chooses
  first**; every time they fail they are offered **a hint**, which
  does not give the answer away; **the explanation** that justifies
  the correct answer comes with the right answer. They are never told
  "incorrect" and nothing is taken from them: each mistake is one
  step closer to understanding, not punishment. This is the basis of
  the `hint → explanation → transfer` pattern the practice activities
  (`tools/`) already use — and that any future practice flow must
  respect.

The full Socratic anatomy, step by step:

1. **Anchored question**: the screen opens with an everyday scene and
   one clear, concrete question (not rhetorical, not decorative).
2. **The person's decision**: 3–6 large options. The person chooses
   first.
3. **Every mistake**: encouragement message (`App.feedback.encourage`)
   + **a hint** (`App.feedback.lockUntilAck` or equivalent: reading
   pause + continue button). The person chooses again, as many times
   as they need. Failing never gives the answer.
4. **Correct answer**: positive reinforcement
   (`App.feedback.success`) and the **explanation** that justifies why
   it is right.
5. **Transfer**: on closing the round, one line connects what was
   learned to a real moment of the day when it will be useful (e.g.
   "you'll use this the next time you go to the bakery").
6. **Star**: a finished round earns one star, also when it is
   repeated. A single answer earns none.

In v1's numeric flows (register expense, recount balance, create goal,
add to goal) this pattern **is not applied literally** because they
are data entries, not exercises: the person is not "failing" by
choosing a category — they are describing what happened. What **is**
always applied is the **transfer**: every confirmation closes with a
line that returns the action to the moment of the day ("now your hucha
has 3,00 € for the headphones").

## 3. Two planes of money: euros and Tokens

Okeymoney internally handles **two clearly separated money planes**:

- **Real plane** — `okeymoney:data` (€): the person's euro balance,
  expenses and goals. It is the accounting truth the app exposes, and
  it never mixes with the fictitious currency. It is governed by the
  principles of [`spec.md`](spec.md) §2.
- **Practice plane** — `okeymoney:practiceWallet` (Tokens 🔑): a
  **fictitious** currency, with no real monetary value, that the
  person **earns** by completing practice activities (each
  `tools/<slug>/` credits a fixed amount once per activity, recorded
  in `App.wallet.markActivityDone`). Today Tokens
  are only earned. Spending or withdrawing them is decided, but not implemented (§7.1 and §7.2).
  Neither plane modifies the other: a € expense never credits Tokens,
  and spending Tokens never touches the € balance.

This dual plane is a **prioritised design decision**, not an
exception to justify case by case: it lets the person practise money
situations with real consequences (their balance changes) and, at the
same time, accumulate a fictitious balance that reinforces practice
without confusing it with real money — preserving [`spec.md`](spec.md) §2.4 (privacy and no
personal data) and [`spec.md`](spec.md) §2.2 (no pressure: Tokens only ever add, never
subtract as punishment).

The person sees Tokens as **points**. The app tells them they are not real money.

### 3.1 Income and balance

Okeymoney provides a separate **receive money** flow for recording real
income (pocket money, work, a gift or a refund). Tapping the balance still
opens the recount wizard: it recalculates the starting point without
rewriting history. Both paths write movements to the same ledger and keep
the balance coherent.

## 4. Modules

### 4.1 Mi dinero (Home / dashboard)

Shows, front and center: how much money the person has right now, as a
big number **and** as coins/banknotes. Tapping the number opens a
one-step wizard to recount and update it. Below it, the
five most recent movements (expenses and goal contributions), each with
its icon, name and signed amount.

### 4.2 Mis metas (Mi hucha / savings goals)

A list of goals (icon + name + target price, chosen by the person),
each with a progress bar and the exact amounts ("3,00 € de 8,00 €").
Creating a goal is two steps (pick a picture and a name; write the
price). Adding money to a goal reuses the same one-step amount wizard as
everything else, and the contribution is subtracted from the money shown
in Mi dinero — saving means that money is set aside, not spent freely.
Reaching the target marks the goal as achieved with a small celebration;
achieved goals are never deleted automatically.

### 4.3 Registrar un gasto (Register an expense)

The flagship three-step flow (fully specified in `technical.md` §6, and
already implemented in `app.js`): pick a category, enter the price,
confirm and save. See §5 below for the exact rationale of each step.

### 4.4 Practice activities

The home page shows the **11 activities** as direct cards, grouped by theme. Below them are the **15 explanatory
topics**, with their examples and practice links. The person can start with an activity or read an explanation first.

| Progress theme | Activity | Slug | Tokens |
|---|---|---|---|
| Count your money | Count your money | `concepts-money` | 12 |
| Count your money | Save towards a goal | `save-step-by-step` | 12 |
| Choose before buying | Need or want | `needs-vs-wants` | 8 |
| Choose before buying | Four questions before buying | `before-buying` | 10 |
| Choose before buying | Compare before paying | `compare-prices` | 12 |
| Organise your shop | What do I buy first? | `budget-first` | 12 |
| Organise your shop | Going to the shop | `go-shopping` | 20 |
| Organise your shop | Organise your payments | `monthly-payments` | 12 |
| Pay and check | Working out change | `change-back` | 30 |
| Pay and check | My shopping day | `my-shopping-day` | 60 |
| Keep your money safe | My money is safe | `safe-money` | 15 |

- The order is a recommendation. The activities are independent and can be repeated.
- Each activity gives its Tokens **once only**. Repeating it gives no more, but is always possible.
- The amount comes from `rewardCents`, in the code of each activity.
- Hints and explanations stay on screen until "Got it" is pressed.
- Attempts are not saved and the euro balance does not change.
- **Content is preserved.** Simplifying the navigation does not remove or hide activities or topics.

### 4.5 Euro simulations

The simulations are grouped by purpose: recording, shopping, comparing, investing and protecting yourself. The purchase
one lets the person choose between **rehearsing** with a fictional €100 and **recording an expense**. The rehearsal shows
the initial amount, the cost and what is left, and offers another purchase. It never writes to the real history or gives
Tokens.

## 5. Recording an expense, step by step

This is the component every other amount-entry flow in the app reuses
for its numeric step (`renderAmountStep` in `app.js`).

1. **"¿En qué gastaste?" (what did you spend on?)** — a grid of 6 big
   icon buttons (food, fun, transport, clothes, health, other). Tapping
   one *is* the answer: it immediately advances to step 2. No separate
   "confirm your category" tap — a single unambiguous choice should cost
   one tap, not two.
2. **"¿Cuánto gastaste?" (how much?)** — a large formatted amount display
   ("0,00 €") above a big-button numeric keypad (0–9, delete-last-digit,
   clear-all) and, live underneath, the same amount broken into coins and
   banknotes (`App.money.breakdown` + `paintTokens`) — the visual
   metaphor of [`design.md`](design.md) §2, updated on every keystroke. "Next" stays
   disabled while the amount is 0: there is nothing to explain, the
   button simply isn't ready yet (constructive, not an error message).
3. **Confirm** — a summary card (icon, category name, formatted amount)
   and one big "✅ Guardar gasto" button. Going back preserves the
   amount already typed; closing discards the whole entry silently.

On save: the expense is appended to the shared ledger (`technical.md`
§3), a positive sound + message plays (`App.feedback.celebrate`), and
the app returns to Mi dinero with the updated balance and coin preview
already visible — the person sees the direct cause and effect of what
they just did.

## 6. How it is presented: manage your money better

The internal foundation is learning and practice, but the interface must
not feel like a course. It should feel like a money tool for real life:
close, useful and easy to start.

- The main entry is called **See**, not "Learn".
- The home is organised into three large sections inside **Your money**:
  **Your money, every day**, **What you can do with your money**, and **More
  ideas for caring for your money**. The first shows everyday situations; the
  second gathers actions for noting, preparing and reviewing money; the third
  offers practical advice for making better decisions.
- Buttons use familiar, low-friction verbs: **See**, **Try**, **Note**,
  **Organise**, **Check** and **Protect**. Each topic opens with **See**;
  the concrete situation starts with **Try**.
- The interface does not show "unit", "lesson", "test" or "activity" as
  its navigation frame. Those names may remain in ids, catalogues and
  internal code so the technical contract does not break.
- Copy starts with the decision or outcome that matters in everyday life,
  then explains the idea needed. Every card makes clear what the person can
  do with their money.
- Cards have no visible numbering (no "Topic 1", "Topic 2" or equivalent
  sequence). They start with a value proposition or a recognisable situation;
  the visual order must not look like a syllabus.
- Titles must say which everyday problem the card helps solve. Prefer direct
  phrases such as "Count how much money you have", "Do not run out of money"
  or "Make sure you get the right change". Avoid metaphors and abstract
  formulas such as "Your starting point" or "See and decide".
- Do not add labels that merely describe the screen without helping someone
  use it, such as "What to do in this situation". The title should lead
  directly to one context sentence and the next action.
- Each view should have one main idea. If the title and context already
  explain the situation, remove lists, summaries or messages that repeat it.

The financial angle is practical, not commercial: use balance, budget,
saving, payments, purchases and safety. The tone may be attractive and
benefit-led, but it never uses pressure, promises of returns, false urgency
or aggressive sales language. Easy reading, autonomy and the communication
rules in [`spec.md`](spec.md) §2.8 remain in force.

## 7. Deliberate simplifications

They are decisions, not gaps:

- **Planned payments do not subtract balance.** The person notes a payment and, if they want, a date. The app marks
  past dates, but only a confirmed expense changes the history. So there are no automatic charges.
- **Money cannot be taken out of a goal.** What was contributed stays in that goal.

### 7.1 Symbolic shop (decided, not implemented)

Okeymoney contemplates a **symbolic shop** where the person can
"spend" Tokens on cosmetic rewards: changing the icon or colour of
an achieved goal, screen backgrounds, stickers, etc. The catalogue
would be a fixed array in `data.js` (`tokenShop`), each reward
declared as `{id, nameKey, icon, costCents}`. Buying one is a
one-step wizard (similar to "Add money to a goal"): pick reward →
confirm.

Design decisions already locked in for when it gets implemented:

- **No pressure**: no reward is "exclusive for a limited time"; every
  one is optional and unlockable purely by preference.
- **Cosmetic, never monetary**: nothing in the shop modifies the €
  balance. The Tokens spend comes out of the practice ledger
  (`App.wallet.credit(-costCents, 'shop:<id>')`) and never out of the
  real one.
- **No real money**: no reward is bought with €. Tokens only.
- **No leaderboards, no scarcity**: no "last one available" or "only
  3 left" messaging ([`spec.md`](spec.md) §2.8).

### 7.2 Entity representative (decided, not implemented)

A person, a family member, a bank, a business or an organisation can
act as an **entity representative** who **credits** Tokens to the
person (external reward, transfer) or **withdraws** Tokens from the
person (refund, symbolic charge). The planned flow has two steps:
pick representative type (person 👤 / bank 🏦 / business 🏢 /
organisation 🏛) → write a free-text name ("my cousin Laura", "mum's
bank"). Maximum 4 options per screen ([`accessibility.md`](accessibility.md) §4 accessibility rule).

Design decisions already locked in for when it gets implemented:

- **Closed list of types** in `data.js` (`representativeTypes`), with
  one icon and one name per type. The representative's name is free
  text typed by the person.
- **Operates on Tokens only**, never on €. It is the symbolic
  equivalent of an income or a withdrawal for the practice plane, and
  respects [`spec.md`](spec.md) §2.4 (privacy: the representative's name never leaves the
  device, only saved into the Tokens history).
- **Full history**: every Tokens movement is recorded in
  `okeymoney:practiceWallet.history` with its reason
  (`representative:<type>:<name>`, `shop:<id>` or `activity:<slug>`),
  just like the activities (`activity:<slug>`). History is capped at
  the last 50 movements for UX (see `wallet.js`).
- **No pressure**: Tokens are never withdrawn as punishment. A
  representative can withdraw them as part of an agreed exchange or
  symbolic charge, not as a penalty.

## 8. What Okeymoney does and does not do

| Okeymoney does | Okeymoney does not do |
|---|---|
| Explains money concepts in plain language. | It does not teach finance as an abstract school subject. |
| Presents one situation and one decision at a time. | It does not fill the screen with several decisions or instructions. |
| Gives a hint and explanation when needed. | It does not punish mistakes or reveal the answer before an attempt. |
| Lets people practise purchases, payments, saving and safety. | It does not execute payments, transfers or investments. |
| Shows the consequence of a confirmed action. | It does not change money without clear confirmation. |
| Helps prepare real everyday decisions. | It does not replace a bank, adviser or support person. |
| Keeps learning individual and pressure-free. | It does not use rankings, competition, false urgency, streaks or fear of loss. |
| Protects trust and privacy. | It does not request personal data in order to learn or turn use into advertising. |

## 9. When it works

Okeymoney works when a person can:

1. explain a basic money idea in their own words;
2. recognise that idea in a simple test;
3. apply it in an everyday situation;
4. check the consequence of their decision;
5. repeat the process without fear of making a mistake.

Success is not completing many screens. It is for a learned idea to help
someone make a slightly safer decision outside the app.
