// The two rules of the shared activity runtime: a hint on every miss and never the
// answer (on the keypad the hint also says what to type), and one star for a finished
// round, never for an answer.
const { test, expect } = require('@playwright/test');

const hint = (page) => page.locator('#hint');
const understood = (page) => page.locator('#feedback .btn-got-it');
const stars = (page) => page.evaluate(() => window.App.stars.total());

async function start(page, slug) {
  await page.goto(`tools/${slug}/`);
  await page.locator('#btnStartActivity').click();
}

test('every miss gives a hint, the right answer explains, the finished round gives one star', async ({ page }) => {
  await start(page, 'before-buying');
  const explanations = await page.evaluate(() => ['q1expl', 'q2expl', 'q3expl', 'q4expl'].map((key) => window.App.i18n.t(key)));
  const hints = await page.evaluate(() => ['q1hint', 'q2hint', 'q3hint', 'q4hint'].map((key) => window.App.i18n.t(key)));
  let mostMisses = 0;

  for (let round = 0; round < 4; round++) {
    // The options are tried in their own order, so the case whose answer is the third one is missed twice.
    for (let idx = 0; idx < 3; idx++) {
      await page.locator(`#options .option-btn[data-idx="${idx}"]`).click();
      const text = (await hint(page).textContent()).trim();
      if (explanations.includes(text)) break;
      mostMisses = Math.max(mostMisses, idx + 1);
      expect(hints).toContain(text);
      await expect(page.locator('#options .option-btn.correct')).toHaveCount(0);
      await understood(page).click();
    }
    await expect(page.locator('#options .option-btn.correct')).toHaveCount(1);
    expect(await stars(page)).toBe(0);
    await understood(page).click();
  }

  expect(mostMisses).toBe(2);
  expect(await stars(page)).toBe(1);
});

test('the keypad gives a hint on every miss and the calculation only with the right amount', async ({ page }) => {
  await start(page, 'change-back');
  const type = async (digits) => {
    await page.locator('#options .keypad-key', { hasText: '⌦' }).click();
    for (const digit of digits) await page.locator('#options .keypad-key', { hasText: digit }).click();
    await page.locator('#wizSubmit').click();
  };

  for (let miss = 0; miss < 2; miss++) {
    await type('1');
    await expect(hint(page)).not.toContainText('=');
    await expect(hint(page)).toContainText(/(Escribe|Type): /);
    await understood(page).click();
  }

  // The cases are shuffled: the change of each one is tried until the one on screen is right.
  const changes = await page.evaluate(() => [...new Set(window.DATA.cases.map((c) => String(c.paidCents - c.costCents)))]);
  for (const change of changes) {
    await type(change);
    if ((await hint(page).textContent()).includes('=')) break;
    await understood(page).click();
  }
  await expect(hint(page)).toContainText('=');
  expect(await stars(page)).toBe(0);
});
