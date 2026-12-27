// tests/dates-okeymoney.spec.js — a stored day is shown as the same day, in the words of the language.
//
// A commitment keeps its date as 'YYYY-MM-DD'. new Date('YYYY-MM-DD') is midnight UTC, which is
// still the day before in the Americas, so these tests run in Los Angeles. The date is the first
// of a month: one day less would change the month too.
'use strict';

const { test, expect } = require('./playwright.js');

test.use({ timezoneId: 'America/Los_Angeles' });

const EXPECTED = { es: '1 de julio de 2099', en: 'July 1, 2099' };

for (const [locale, text] of Object.entries(EXPECTED)) {
  test(`a planned payment shows its own day (${locale})`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('okeymoney:data', JSON.stringify({
        commitments: [{ id: 'c1', name: 'Test', amountCents: 1000, dueDate: '2099-07-01', createdAt: '2026-01-01' }],
      }));
    });
    await page.goto(`/?lang=${locale}`);
    await expect(page.locator('#commitmentsSummary li small')).toContainText(text);
  });
}
