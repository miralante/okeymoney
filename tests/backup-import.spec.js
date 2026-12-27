// tests/backup-import.spec.js — a backup file cannot add markup to the page.
//
// The backup is a file the person picks, so somebody else may have written it. Its texts are drawn
// as text on the home, and the money of a normal backup is still restored.
'use strict';

const { test, expect } = require('./playwright.js');

const MARKUP = '<a class="injected" href="https://example.com/">x</a>';

test('the texts of an imported backup are drawn as text', async ({ page }) => {
  const data = {
    version: 1,
    initialBalanceCents: 0,
    movements: [{ type: 'income', amountCents: 1234, date: MARKUP, sourceId: MARKUP }, { type: 'expense', amountCents: 34, date: '2026-01-02', categoryId: MARKUP }],
    goals: [{ id: 'g', name: MARKUP, icon: MARKUP, targetCents: 100, savedCents: 10 }],
    commitments: [{ id: 'c', name: MARKUP, dueDate: `9${MARKUP}`, amountCents: 5 }],
  };
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('');
  await page.locator('#btnSettings').evaluate((button) => button.click());
  const reloaded = page.waitForEvent('load');
  await page.setInputFiles('#dataImport', {
    name: 'backup.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ format: 'okeymoney-backup', version: 1, storage: { data } })),
  });
  await reloaded;
  await expect(page.locator('.movement-summary__amount')).toHaveCount(2);
  await expect(page.locator('#commitmentsSummary li')).toHaveCount(1);
  expect(await page.evaluate(() => App.storage.get('data').movements[0].amountCents)).toBe(1234);
  await expect(page.locator('.injected')).toHaveCount(0);
});
