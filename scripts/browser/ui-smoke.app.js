'use strict';
/* App-owned checks for the shared UI crawler (scripts/browser/ui-smoke.js, the suite canon in
   apptonomia). This file belongs to okeymoney: it is not synced, and holds only what okeymoney does.
   The crawler calls the functions below; see apptonomia/doc for the contract. */
module.exports = function (h) {
  const { NAV_TIMEOUT, assert, resetFromDrawer, clickFirstVisible, answerVisibleQuestions } = h;
async function exerciseOkeymoney(page) {
  let actions = 0;
  const startSelectors = [
    '#nextStepAction', '#activityCatalog button', '#didacticLessons button',
    '#simulationCatalog button', '#financialCycle button',
    '.tarjeta button', '.btn-option', '#btnStartActivity',
  ].join(', ');
  if (await clickFirstVisible(page, startSelectors)) actions += 1;
  actions += await answerVisibleQuestions(page, 32);
  for (const selector of ['#wizNext', '#purchaseNext', '#wizSave', '#wizClose', '#wizBack']) {
    if (await clickFirstVisible(page, selector)) actions += 1;
  }
  return actions ? 1 : 0;
}

  return {
    hashRoutes: ["#block-didactico","#block-practica","#block-simulacion","#block-planificacion","#block-metas","#settings"],
    fontSizePrefs: {"textSize":"extraLarge"},
    journeyFor: async function (page) { return exerciseOkeymoney(page); },
    nativeSettings: async function (page, baseUrl) {
      await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      await page.locator('#btnSettings').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
      await page.locator('#btnSettings').click();
      await page.locator('#textSizeOptions [data-size="extraLarge"]').click();
      assert.strictEqual(await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--text-scale').trim()), '1.3',
        'Extra large must change the type scale in Okeymoney');
      assert.strictEqual(await page.evaluate(() =>
        JSON.parse(localStorage.getItem('okeymoney:prefs')).textSize), 'extraLarge');
      const downloadPromise = page.waitForEvent('download');
      await page.locator('#btnExportData').click();
      const download = await downloadPromise;
      assert.match(download.suggestedFilename(), /^okeymoney-backup-.*\.json$/,
        'Exporting must download a JSON backup');
      await page.locator('#dataImport').setInputFiles({
        name: 'backup-invalido.json', mimeType: 'application/json', buffer: Buffer.from('{}'),
      });
      await page.waitForFunction(() => document.querySelector('#settingsFeedback').textContent.trim(),
        null, { timeout: NAV_TIMEOUT });
      assert.ok(await page.locator('#settingsFeedback').innerText(),
        'Importing an invalid backup must explain that it could not be loaded');
      await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      await page.evaluate(() => {
        localStorage.setItem('okeymoney:data', JSON.stringify({ initialBalanceCents: 5000, movements: [] }));
        localStorage.setItem('okeymoney:prefs', JSON.stringify({ textSize: 'extraLarge', sounds: true }));
        localStorage.setItem('okeymoney:locale', 'en');
      });
      await resetFromDrawer(page, 'person');
      assert.ok(await page.evaluate(() => localStorage.getItem('okeymoney:data')),
        'Clearing personal data must keep the balance and progress');
      assert.notStrictEqual(await page.evaluate(() =>
        (JSON.parse(localStorage.getItem('okeymoney:prefs')) || {}).textSize), 'extraLarge',
        'Clearing personal data must forget the chosen text size');
      await resetFromDrawer(page, 'reset');
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('okeymoney:data')), null,
        'Clearing everything must remove the balance kept by Okeymoney');
    },
  };
};
