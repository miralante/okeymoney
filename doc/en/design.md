# Design — Okeymoney

> What the screens of Okeymoney are like and why. The principles are in [`spec.md`](spec.md); who the design is for
> and the 13 interface rules, in [`accessibility.md`](accessibility.md); what the app does, in
> [`product.md`](product.md).
>
> 🌐 **Other language:** [Español](../es/diseno.md)

<!-- suite:design:begin -->
## C. Common design of the suite

This block is the same in every app and is locked: it is changed in
`apptonomia/doc/templates/doc/en/design.md` and replicated.

### C.1 Every screen

1. **One main action per screen.** A single button stands out; the others are secondary.
2. **The button says what it does.** "See it in real life", not "Next". The screen it leads to keeps the
   promise.
3. **The same pieces, in the same order**: header, instruction, body, button bar and footer. Each piece has
   one shared definition; no app writes it again.
4. **All the content fits.** Nothing is cut off and there is no sideways scrolling at 320, 375, 768 and
   1280 px.
5. **The explanation comes before the practice**, above it on a phone. A screen explains or asks for an
   action, and it is clear which of the two it is.
6. **Nothing appears or disappears by surprise.** No carousels that move on their own and no windows that
   interrupt.

### C.2 Header, title and card

- The header and the footer are shared components. The header is compact to leave the room to the activity:
  brand, title, stars and gear.
- The language, the reading settings and the data deletion are in the gear drawer.
- The title of a page is the name of its card in the menu, and its icon is the icon of that card. The person
  sees the same thing before and after pressing.
- "Menu" and "Exit" always go one level up.

### C.3 Colour, type and size

- **Never a literal colour when there is a variable.** That is what makes the three themes work: light (the
  default), dark and high contrast. If the background changes with the theme, the text on it comes from a
  variable too.
- Each app has its **accent colour**, declared in its `brand.css`. The common look comes from the `--suite-*`
  variables.
- Two typefaces, served by the app itself: **Atkinson Hyperlegible** for reading and **Nunito** for titles. A
  third one is not added.
- The person can change the text size. No screen breaks at the largest size.

### C.4 Motion, sound and response

- One animation at a time, slow (300 ms or more), with no flashes. It is turned off with
  `prefers-reduced-motion`.
- Success, hint and mistake are told apart by shape, icon and text, as well as colour.
- Encouragement uses a warm colour, never an aggressive red.
- The celebration appears inside the page, does not cover it, has no clock and offers to go on or to leave.

### C.5 How it is checked

A screen that has not been opened in the browser is not checked. The code checks do not see an invisible
button.

1. Open the screen and go through it in the three themes and at 320, 375, 768 and 1280 px.
2. `npm run lint` and `npm run test:ui`.
3. From `apptonomia/`, `npm run test:contrast`.

The detail of the shared pieces is in `apptonomia/doc/en/shared-blocks.md`; the order of each kind of page,
in `apptonomia/doc/en/page-structure.md`; the navigation, in `apptonomia/doc/en/navigation-flow.md`.
<!-- suite:design:end -->

## 1. Shape of the navigation

- **Level 0 — home with three parts**: one scrolling screen with an anchor
  bar leading to **Your money, every day**, **What you can do with your money**
  and **More ideas for caring for your money**. All three belong to the same
  **Your money** space and separate situations, actions and advice without
  creating new screens.
- **Level 1 — a step-by-step wizard**: opened from level 0 (register an
  expense, create a goal, add money to a goal, change how much money you
  have). Every step shows dots for progress, a "← Back" to the previous
  step, and a "✕" that closes the wizard and discards nothing-yet-saved
  data without asking (low stakes — re-entering is easy).
- There is no level 2. A wizard step never opens another wizard.

### Why the home is one scrolling screen

The home is the only level-0 screen, for product reasons:

- **See what to do next.** The person opens the app and sees at a glance how
  much money they have, what they can practise and what they can do with it.
  Nothing sits behind a tab they must remember to open.
- **Keep the money visible.** The balance and the goals stay within reach of
  the activities, so practice and the real ledger are seen together ([`product.md`](product.md) §3).
- **Never hide an activity.** The activities are listed on the home itself.
  Simplifying navigation must not remove or hide any of them ([`product.md`](product.md) §4.4).

## 2. Money is seen

- Every amount is always shown in two ways: as a price ("€3.50") **and** as drawn coins and banknotes. Never as a bare
  decimal.
- While an amount is typed, the coins and banknotes change with each press: the person sees the consequence before
  confirming.
- Before saving there is a summary and one large button. Nothing is saved silently.

## 3. Explanation and practice on the same screen

On a desktop, the explanation goes on the left and the practice on the right. On a phone they stack, with the
explanation first. The practice never appears before its explanation. The activities of the shared engine apply it with
the `pairedDidactic` option.

## 4. Themes

There are light (the default), dark and high-contrast themes, chosen in the gear drawer. The colours are in
[`assets/css/tokens.css`](../../assets/css/tokens.css).
