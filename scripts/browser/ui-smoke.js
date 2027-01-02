'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');

const ROOT = path.resolve(__dirname, '..', '..');

/* The app identifies itself by the name it declares (data-suite-name), not by the
   folder it is deployed from: the miralante/enroca repo is the Ludia app, and CI
   deploys it as `enroca` while the workspace calls it `ludia`. With the folder name,
   the crawler took it for another app and walked the wrong routes. */
const APP = (function () {
  try {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const declared = html.match(/data-suite-name="([^"]+)"/);
    if (declared && declared[1].trim()) return declared[1].trim().toLowerCase();
  } catch (error) {
    /* No index.html: fall back to the folder name. */
  }
  return path.basename(ROOT);
})();
const BASE_PATH = '/';
const NAV_TIMEOUT = 15000;
const SETTLE_MS = 120;
const MAX_CONTROLS_PER_ROUTE = 180;
/* Routes walked at the same time, each in its own context (its own storage and its own page). Two: CI and
   validate.js already run two parts of the crawl side by side. */
const WORKERS = Math.max(1, Number(process.env.UI_SMOKE_WORKERS) || 2);
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};
function walk(dir, relative) {
  const result = [];
  relative = relative || '';
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || ['node_modules', 'doc', 'scripts',
      'graphify-out', 'graphify-out-meta', '_mojibake_test'].includes(entry.name)) continue;
    const absolute = path.join(dir, entry.name);
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) result.push.apply(result, walk(absolute, child));
    else result.push({ relative: child.split(path.sep).join('/') });
  }
  return result;
}

function publicRoutes() {
  const routes = walk(ROOT).filter(item => item.relative.endsWith('.html'))
    .filter(item => !item.relative.startsWith('doc/'))
    .filter(item => !item.relative.includes('/templates/'))
    .filter(item => !/(^|\/)(404|offline|refresh)\.html$/.test(item.relative))
    .map(item => {
      if (item.relative === 'index.html') return '/';
      if (item.relative.endsWith('/index.html')) return '/' + item.relative.slice(0, -10);
      return '/' + item.relative;
    });
  const hashes = ((APP_CONFIG.hashRoutes) || []).map(hash => BASE_PATH + hash);
  const dynamic = APP_CONFIG.dynamicRoutes ? APP_CONFIG.dynamicRoutes(ROOT, BASE_PATH) : [];
  return Array.from(new Set([BASE_PATH].concat(routes, hashes, dynamic))).sort();
}

function startServer() {
  const server = http.createServer((request, response) => {
    let pathname;
    try { pathname = decodeURIComponent((request.url || '/').split('?')[0]); }
    catch { response.writeHead(400); response.end('Bad request'); return; }

    let filePath = path.resolve(ROOT, pathname.replace(/^\/+/, '') || 'index.html');
    if (pathname === '/') filePath = path.join(ROOT, 'index.html');
    // Cloudflare also serves .html pages without the extension. That route
    // is replicated here so the internal-link check validates the same URLs as production.
    if (!path.extname(filePath) && fs.existsSync(filePath + '.html')) {
      filePath += '.html';
    }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    }
    const relative = path.relative(ROOT, filePath);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      response.writeHead(403); response.end('Forbidden'); return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      response.writeHead(404); response.end('Not found'); return;
    }
    response.writeHead(200, {
      'content-type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(response);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

function listenForErrors(page, baseUrl) {
  const errors = { page: [], console: [], resources: [] };
  const origin = new URL(baseUrl).origin;
  page.on('pageerror', error => errors.page.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.console.push(message.text());
  });
  page.on('response', response => {
    const url = new URL(response.url());
    if (url.origin === origin && response.status() >= 400 && url.pathname !== '/favicon.ico') {
      errors.resources.push(response.status() + ' ' + url.pathname);
    }
  });
  return errors;
}

async function waitForApp(page) {
  await page.waitForLoadState('domcontentloaded', { timeout: NAV_TIMEOUT });
  await page.waitForTimeout(SETTLE_MS);
  await page.locator('body').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
  const main = page.locator('main, #app, #contenido, #main, .container, body').first();
  assert.ok(await main.count() > 0, 'The page has no main container');
  assert.ok(await main.isVisible().catch(() => false), 'The main container is not visible');
  assert.ok((await main.innerText().catch(() => '')).trim(), 'The main container is empty');
}

/* The shared language picker is a panel that opens and closes, so the helper has to
   open it and return the option already resolved: a lazy locator plus an isVisible
   guard would skip the whole exercise silently. The five two-button dialects stay
   as a fallback for a page that still uses them. */
async function languageLocator(page, language) {
  const btn = page.locator('#locale-picker .locale-picker-btn');
  if (await btn.count()) {
    /* With `languageInDrawer` the picker lives INSIDE the drawer, so it is not always
       in view. Opening it once at the start is not enough: `App.i18n.setLocale()` does
       `location.reload()`, and a reload closes the drawer again. It is opened here, right
       before the click, which is when it may be needed. `exerciseLanguages()` closes it
       in its `finally`. */
    const drawer = page.locator('#accessibility-settings');
    /* `open`, not isVisible(): a closed drawer stays painted while it slides out. */
    if (await drawer.count() && !await drawer.evaluate(node => node.open).catch(() => false)) {
      await page.locator('.locale-settings-trigger').click();
      await drawer.waitFor({ state: 'visible', timeout: 5000 });
    }
    const panel = page.locator('#locale-picker .locale-picker-panel');
    /* aria-expanded is the picker's own state (set on open and on close). A panel that is still
       fading out reads as visible, so the button is pressed only when the picker is closed, and
       the panel is awaited before its option is read. */
    if (await btn.getAttribute('aria-expanded') !== 'true') await btn.click();
    await panel.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
    return panel.locator('li[data-locale="' + language + '"]');
  }
  return page.locator([
    'button[data-locale="' + language + '"]:visible',
    'button[data-lang="' + language + '"]:visible',
    'button[data-locale-switch="' + language + '"]:visible',
    'button.idioma-btn[data-lang="' + language + '"]:visible',
    'button.lang-btn[data-lang="' + language + '"]:visible',
  ].join(', ')).first();
}

/* The picker is the first row of the settings drawer, so opening the ⚙️ is part of the
   language exercise — and so is closing it: the backdrop would stay on top and the three
   functions that follow in runRoute() would run into it, failing far from the cause. */
async function closeSettingsDrawer(page) {
  const drawer = page.locator('#accessibility-settings');
  if (!await drawer.count()) return;
  if (await drawer.evaluate(node => node.open).catch(() => false)) {
    await drawer.locator('[data-settings-close]').click().catch(() => {});
  }
  await drawer.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
}

async function languageIsActive(page, button, language) {
  const lang = (await page.locator('html').getAttribute('lang')) || '';
  if (lang.toLowerCase().startsWith(language)) return true;
  if (await button.getAttribute('aria-pressed') === 'true') return true;
  /* The picker marks the active option with aria-selected, not aria-pressed. */
  if (await button.getAttribute('aria-selected') === 'true') return true;
  return /\b(active|selected)\b/.test(
    (await button.getAttribute('class')) || '');
}

/* Waits up to 5 seconds for the picker to show the language: the page language, or the
   option the picker marks as active. A click that changes the language may take effect a
   little after it returns (the page reloads or repaints), so reading the state at once
   can miss it. Returns whether the language was reached. */
async function waitForLanguage(page, language) {
  const deadline = Date.now() + 5000;
  do {
    const reached = await page.evaluate((loc) => {
      if ((document.documentElement.lang || '').toLowerCase().startsWith(loc)) return true;
      const option = document.querySelector('.locale-picker-panel li[data-locale="' + loc + '"]');
      return !!option && option.getAttribute('aria-selected') === 'true';
    }, language).catch(() => false);
    if (reached) return true;
    await page.waitForTimeout(100);
  } while (Date.now() < deadline);
  return false;
}

/* What the picker shows and what sits under the option, for the failure message: a click
   can land on another element when the layout differs. */
async function pickerState(page, language) {
  return page.evaluate((loc) => {
    const option = document.querySelector('.locale-picker-panel li[data-locale="' + loc + '"]');
    let under = null;
    if (option) {
      const box = option.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      under = hit ? hit.tagName + (hit.id ? '#' + hit.id : '') + (typeof hit.className === 'string' && hit.className ? '.' + hit.className.trim().split(/\s+/).join('.') : '') : null;
    }
    return {
      lang: document.documentElement.lang || '',
      option: !!option,
      selected: option ? option.getAttribute('aria-selected') : null,
      under: under,
    };
  }, language).catch(error => ({ error: error.message.split('\n')[0] }));
}

/* Clicks a language option and waits for the app to settle. Returns
   false when the click could not be completed: some apps rebuild the
   picker while it is clicked (Sinonimia repaints live when the language changes:
   the hash changes and the route is painted again), and then the
   element may never become stable. */
async function clickLanguageOption(page, language) {
  const option = await languageLocator(page, language);
  if (!await option.count()) return false;
  await option.waitFor({ state: 'visible', timeout: 3000 }).catch(() => {});
  if (!await option.isVisible().catch(() => false)) return false;
  try {
    await option.click({ timeout: 5000 });
  } catch (error) {
    /* With `force` it is clicked anyway, without waiting for the element to be stable. */
    try {
      await option.click({ timeout: 5000, force: true });
    } catch (retryError) {
      return false;
    }
  }
  await page.waitForLoadState('domcontentloaded', { timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(SETTLE_MS);
  return true;
}

async function exerciseLanguages(page) {
  /* Opening the ⚙️ is the job of `languageLocator()`, which is the one that needs it and
     knows whether it is required: between one call and the next the app may reload and
     close it. Here we only record whether it exists, so it can be put back where it was
     in the `finally` below. */
  const hasDrawer = await page.locator('#accessibility-settings').count();
  try {
    const en = await languageLocator(page, 'en');
    if (!await en.count() || !await en.isVisible().catch(() => false)) return;
    const before = await page.locator('main, #app, #contenido, #main, .container, body').first()
      .innerText().catch(() => '');
    if (!await clickLanguageOption(page, 'en')) {
      assert.fail('The picker does not activate English');
    }
    const after = await page.locator('main, #app, #contenido, #main, .container, body').first()
      .innerText().catch(() => '');
    /* The option is requested again: the panel closes on choice, so the earlier one
       is no longer visible. */
    const enAgain = await languageLocator(page, 'en');
    assert.ok(await languageIsActive(page, enAgain, 'en') || before !== after,
      'The picker does not activate English');
    const es = await languageLocator(page, 'es');
    if (await es.count() && await es.isVisible().catch(() => false)) {
      if (!await clickLanguageOption(page, 'es')) {
        assert.fail('The picker does not switch back to Español');
      }
      /* The language may land a moment after the click (see waitForLanguage). */
      const backToEs = await waitForLanguage(page, 'es')
        || await languageIsActive(page, await languageLocator(page, 'es'), 'es');
      if (!backToEs) {
        assert.fail('The picker does not switch back to Español: ' + JSON.stringify(await pickerState(page, 'es')));
      }
    }
  } finally {
    if (hasDrawer) await closeSettingsDrawer(page);
  }
}

async function exerciseUnsupportedBrowserLanguage(browser, baseUrl) {
  const context = await browser.newContext({
    locale: 'fr-FR', serviceWorkers: 'block', viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  try {
    await page.addInitScript(() => localStorage.clear());
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
    await page.waitForSelector('#locale-picker', { state: 'attached', timeout: NAV_TIMEOUT });
    /* The picker's button is built after the locale probes and the settings module load,
       so the element can be attached while its text is still empty. Wait for the text. */
    await page.waitForFunction(() => (document.querySelector('.locale-picker-current')?.textContent || '').trim() !== '',
      null, { timeout: NAV_TIMEOUT });
    const result = await page.evaluate(() => ({
      htmlLocale: (document.documentElement.lang || '').slice(0, 2).toLowerCase(),
      pickerLocale: (document.querySelector('.locale-picker-current')?.textContent || '').trim(),
    }));
    assert.strictEqual(result.htmlLocale, 'en',
      'An fr-FR browser must load English when French is not implemented');
    assert.strictEqual(result.pickerLocale, 'EN',
      'The picker must show EN when fr-FR is not implemented');
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

async function exerciseSoundSettings(browser, baseUrl) {
  const context = await browser.newContext({
    locale: 'es-ES', serviceWorkers: 'block', viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  try {
    await page.addInitScript(() => {
      window.__settingsTestTones = 0;
      window.AudioContext = class {
        constructor() { this.currentTime = 0; this.destination = {}; }
        createOscillator() {
          window.__settingsTestTones++;
          return { frequency: { value: 0 }, connect() {}, start() {}, stop() {} };
        }
        createGain() {
          return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
        }
      };
    });
    await page.addInitScript(() => localStorage.clear());
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
    await page.locator('.locale-settings-trigger').click();
    const success = page.locator('[data-settings-success]');
    const error = page.locator('[data-settings-error]');
    await success.waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    assert.strictEqual(await success.isChecked(), true, 'The success sound must be on by default');
    assert.strictEqual(await error.isChecked(), false, 'The error sound must be off by default');
    await success.uncheck();
    await error.check();
    /* The sounds key is not the same in every app: the shared chrome uses
       `cfg.soundStorageKey || 'apptonomia:sounds'` and Ludia keeps its own in
       `miralante:sounds` (assets/js/core.js). Instead of guessing it, we look for the key
       the drawer has just written: first the one the app declares and, failing that, the
       only localStorage entry that holds the {success, error} state. */
    const soundsKey = await page.evaluate(() => {
      const cfg = window.LocalePickerConfig || {};
      const preferred = cfg.soundStorageKey || 'apptonomia:sounds';
      if (localStorage.getItem(preferred)) return preferred;
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        let value = null;
        try { value = JSON.parse(localStorage.getItem(key)); } catch { continue; }
        if (value && typeof value === 'object' && !Array.isArray(value) &&
            typeof value.success === 'boolean' && typeof value.error === 'boolean') return key;
      }
      return preferred;
    });
    assert.deepEqual(await page.evaluate(key => JSON.parse(localStorage.getItem(key)), soundsKey),
      { success: false, error: true }, 'The sounds must be saved in the shared settings');
    const audio = await page.evaluate(async () => {
      let playSuccess, playError;
      if (window.App && window.App.feedback) {
        playSuccess = () => window.App.feedback.success();
        playError = () => window.App.feedback.encourage();
      } else if (window.App && window.App.sound) {
        playSuccess = () => window.App.sound.play('success');
        playError = () => window.App.sound.play('error');
      } else {
        return null;
      }
      await playSuccess();
      await new Promise(resolve => setTimeout(resolve, 250));
      const tonesWithSuccessMuted = window.__settingsTestTones;
      await playError();
      await new Promise(resolve => setTimeout(resolve, 80));
      return { tonesWithSuccessMuted, tonesWithErrorEnabled: window.__settingsTestTones };
    });
    if (audio) {
      assert.strictEqual(audio.tonesWithSuccessMuted, 0,
        'The switch must mute the app\'s real success sound');
      assert.ok(audio.tonesWithErrorEnabled > 0,
        'The switch must enable the app\'s real error sound');
    }
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

async function exerciseFontSizeSettings(browser, baseUrl) {
  const nativePrefs = APP_CONFIG.fontSizePrefs || null;
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  try {
    await page.addInitScript(({ app, prefs }) => {
      if (!sessionStorage.getItem('__font_size_test_initialized')) {
        localStorage.clear();
        if (prefs) localStorage.setItem(app + ':prefs', JSON.stringify(prefs));
        sessionStorage.setItem('__font_size_test_initialized', 'true');
      }
    }, { app: APP, prefs: nativePrefs });
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
    await page.locator('.locale-settings-trigger').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    const scaleVariable = '--text-scale';
    const readScale = () => page.evaluate(variable =>
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue(variable)), scaleVariable);
    if (nativePrefs) {
      assert.strictEqual(await readScale(), 1.3,
        'The text size saved in the app must apply on load');
    }
    const fontSizeBefore = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));

    await page.locator('.locale-settings-trigger').click();
    await page.locator('[data-settings-size="large"]').click();
    assert.strictEqual(await readScale(), 1.15,
      'The chosen size must change the visible type scale of the app');
    const fontSizeAfter = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
    assert.notStrictEqual(fontSizeAfter, fontSizeBefore,
      'The chosen size must change the computed text size of the app');
    assert.strictEqual(await page.locator('[data-settings-size="large"]').getAttribute('aria-pressed'), 'true');
    /* The settings key is chosen by each app (LocalePickerConfig), so it is read at
       runtime instead of assumed: `sinonimia:accessibility`,
       `ludia:locale:accessibility`, `calculia:locale:accessibility`, ... */
    const settingsKey = await page.evaluate(() => {
      const cfg = window.LocalePickerConfig || {};
      return cfg.settingsStorageKey || ((cfg.storageKey || 'apptonomia:locale') + ':accessibility');
    });
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), settingsKey);
    assert.strictEqual(saved.textSize, 'large', 'The chosen size must be saved');

    await page.reload({ waitUntil: 'domcontentloaded' });
    /* The saved choice is applied by the settings module, which loads after the first
       paint (the picker discovers the locales and then loads the drawer). The trigger
       is built right after that application, so waiting for it avoids reading the
       size the page had before the saved choice was applied. */
    await page.locator('.locale-settings-trigger').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    assert.strictEqual(await readScale(), 1.15,
      'The chosen size must stay applied after reloading the app');
    assert.strictEqual(await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize)), fontSizeAfter,
      'The computed text size must persist after reloading the app');
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

async function exerciseAppearanceSettings(browser, baseUrl) {
  const context = await browser.newContext({
    serviceWorkers: 'block', viewport: { width: 1280, height: 900 }, colorScheme: 'dark',
  });
  const page = await context.newPage();
  try {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__appearance_settings_initialized')) {
        localStorage.clear();
        sessionStorage.setItem('__appearance_settings_initialized', 'true');
      }
    });
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
    const trigger = page.locator('.locale-settings-trigger');
    await trigger.waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    await trigger.click();
    const drawer = page.locator('#accessibility-settings');
    await drawer.waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    assert.strictEqual(await drawer.getAttribute('aria-modal'), 'true');

    const bodyColors = () => page.evaluate(() => ({
      background: getComputedStyle(document.body).backgroundColor,
      color: getComputedStyle(document.body).color,
      palette: ['--color-bg', '--color-bg', '--color-bg', '--color-background',
        '--color-text', '--color-text', '--color-text'].map(name =>
        getComputedStyle(document.documentElement).getPropertyValue(name).trim()),
    }));
    await drawer.locator('[data-settings-theme="light"]').click();
    assert.strictEqual(await page.locator('html').getAttribute('data-theme'), 'light',
      'The light theme must apply to the document');
    const light = await bodyColors();
    await drawer.locator('[data-settings-theme="dark"]').click();
    assert.strictEqual(await page.locator('html').getAttribute('data-theme'), 'dark',
      'The dark theme must apply to the document');
    const dark = await bodyColors();
    assert.notDeepEqual(dark.palette, light.palette, 'The theme must change the visible palette of the app: ' + JSON.stringify({ dark: dark.palette, light: light.palette }));
    await drawer.locator('[data-settings-contrast]').check();
    assert.strictEqual(await page.locator('html').getAttribute('data-theme'), 'contrast',
      'High contrast must activate the contrast palette');
    const contrast = await bodyColors();
    assert.notDeepEqual(contrast.palette, dark.palette,
      'High contrast must change the visible palette compared with the dark theme');
    const settingsKey = await page.evaluate(() => {
      const cfg = window.LocalePickerConfig || {};
      return cfg.settingsStorageKey || ((cfg.storageKey || 'apptonomia:locale') + ':accessibility');
    });
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), settingsKey);
    assert.strictEqual(saved.theme, 'dark');
    assert.strictEqual(saved.contrast, true);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('.locale-settings-trigger').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    assert.strictEqual(await page.locator('html').getAttribute('data-theme'), 'contrast',
      'High contrast must stay active after reloading');
    /* The language lives INSIDE the settings drawer (`languageInDrawer` in this app's
       config), not as a loose control in the header: the ⚙️ has to be opened to change it.
       The reload above leaves the drawer closed, so it is opened here. */
    await page.locator('.locale-settings-trigger').click();
    const languageDrawer = page.locator('#accessibility-settings');
    await languageDrawer.waitFor({ state: 'visible', timeout: NAV_TIMEOUT });

    const languagePicker = languageDrawer.locator('.locale-picker-btn');
    await languagePicker.click();
    const english = languageDrawer.locator('.locale-picker-panel li[data-locale="en"]');
    await english.waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    await english.click();
    /* Choosing a language swaps the document, so for an instant there is
       no documentElement at all. The predicate has to answer "not yet"
       instead of throwing, otherwise the TypeError ends the wait instead
       of polling through the navigation. */
    /* The document must switch to English when chosen in the drawer.
       All 6 apps take the same path: no per-app exceptions. */
    await page.waitForFunction(() =>
      !!(document.documentElement && document.documentElement.lang.slice(0, 2) === 'en'),
    null, { timeout: NAV_TIMEOUT });
    assert.strictEqual((await page.locator('html').getAttribute('lang') || '').slice(0, 2), 'en',
      'The drawer picker must change the active language of the app');
    assert.strictEqual((await languagePicker.locator('.locale-picker-current').textContent()).trim(), 'EN');

    /* The ⚙️ stays only in the header row, with the language inside it.
       The check is that the gear is the last of its row rather than alone in it,
       because that row may hold other controls. */
    const gearRow = await page.evaluate(() => {
      const gear = document.querySelector('.locale-settings-trigger');
      const drawer = document.getElementById('accessibility-settings');
      const picker = document.getElementById('locale-picker');
      const row = gear ? gear.parentNode : null;
      const style = row ? getComputedStyle(row) : null;
      return {
        pickerInDrawer: !!(drawer && picker && drawer.contains(picker)),
        gearIsLast: !!gear && row.lastElementChild === gear,
        /* `justify-content: flex-end` does not always come back from the CSSOM as
           "flex-end": CSS Box Alignment 3 renamed the flow alignment to
           "flow-end" and Chrome already returns that name. Both spellings
           mean the same, so both are accepted. */
        alignsEnd: !!style && (style.justifyContent === 'flex-end' ||
          style.justifyContent === 'flow-end' || style.justifyContent === 'end'),
        /* Diagnostics: if the check fails, the message says which row the gear is in and
           how it is aligned, so nobody has to guess. */
        row: row ? row.tagName + '.' + (row.className || '') : '(no gear)',
        justify: style ? style.justifyContent : null,
        display: style ? style.display : null,
        url: location.href,
        lang: document.documentElement.lang,
      };
    });
    assert.strictEqual(await page.locator('#accessibility-settings .locale-picker-btn').count(), 1,
      'The drawer must contain the language picker');
    assert.ok(gearRow.pickerInDrawer, 'The language picker must live inside the settings drawer');
    assert.ok(gearRow.gearIsLast, 'The gear must sit top right, last in its row: ' + JSON.stringify(gearRow));
    assert.ok(gearRow.alignsEnd, 'The controls row must align to the end so the gear sits top right: ' + JSON.stringify(gearRow));
    assert.strictEqual(await page.locator('#accessibility-settings [data-settings-more]').count(), 0,
      'The drawer must not link to the project own settings page');
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

/* The resets live in the gear drawer (⚙️), not in a settings page. Each one asks
   for a second click and reloads the app. */
async function resetFromDrawer(page, kind) {
  await page.locator('.locale-settings-trigger').click();
  await page.locator('[data-settings-' + kind + ']').click();
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT }),
    page.locator('[data-settings-' + kind + '-yes]').click(),
  ]);
}

async function exerciseNativeSettings(browser, baseUrl) {
  const context = await browser.newContext({
    serviceWorkers: 'block', viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  try {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('__native_settings_initialized')) {
        localStorage.clear();
        sessionStorage.setItem('__native_settings_initialized', 'true');
      }
      window.__nativeSettingsTones = 0;
      window.AudioContext = class {
        constructor() { this.currentTime = 0; this.destination = {}; }
        createOscillator() {
          window.__nativeSettingsTones++;
          return { frequency: { value: 0 }, connect() {}, start() {}, stop() {} };
        }
        createGain() {
          return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
        }
      };
    });

    if (APP_CONFIG.nativeSettings) await APP_CONFIG.nativeSettings(page, baseUrl);
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

async function exerciseForms(page) {
  const items = await page.locator('input:visible, select:visible, textarea:visible')
    .evaluateAll(nodes => nodes.map((node, index) => ({
      index, tag: node.tagName, type: node.type || '',
    })));
  for (const item of items) {
    const locator = page.locator('input:visible, select:visible, textarea:visible').nth(item.index);
    if (!await locator.isVisible().catch(() => false)) continue;
    if (item.tag === 'SELECT') {
      const options = await locator.locator('option:not([disabled])').evaluateAll(nodes =>
        nodes.map(node => node.value).filter(value => value !== ''));
      if (options.length) await locator.selectOption(options[0]);
    } else if (item.type === 'file') {
      continue;
    } else if (item.type === 'checkbox' || item.type === 'radio') {
      if (!await locator.isChecked().catch(() => false)) await locator.check();
    } else if (item.type === 'range') {
      await locator.press('ArrowRight').catch(() => {});
    } else if (item.type === 'date') {
      await locator.fill('2026-01-15');
    } else if (item.type === 'number') {
      await locator.fill('1');
    } else {
      await locator.fill('prueba');
    }
  }
}

const ANSWER_SELECTOR = [
  'button.game-option:visible', 'button.btn-option:visible',
  'button.option-btn:visible', '.course-answers button:visible',
  '#options button:visible', '#quizOptions button:visible',
  '#chatOpciones button:visible', '#opcionesSaber button:visible',
  '#opcionesReconocer button:visible', '#choiceOptions button:visible',
  '[data-action="answer"]:visible',
].join(', ');
const NEXT_SELECTOR = [
  '#btnNext:visible', '#btnNextQuiz:visible', '#btnNextPay:visible',
  '#btnSiguienteSaber:visible', '#btnSiguienteReconocer:visible',
  '#nextFact:visible', '#nextCardBtn:visible', '#nextBtn:visible',
  '#juego-siguiente:visible', '[data-action="next"]:visible',
].join(', ');

async function clickFirstVisible(page, selector) {
  const locators = page.locator(selector);
  const count = await locators.count();
  for (let i = 0; i < count; i += 1) {
    const locator = locators.nth(i);
    if (!await locator.isVisible().catch(() => false)) continue;
    if (!await locator.isEnabled().catch(() => true)) continue;
    // The page may still be animating (see waitInsideViewport): let it stop, and try again before
    // the control is reported.
    await waitForMotion(page);
    await waitInsideViewport(page, locator);
    try {
      await locator.click({ timeout: 3000, force: true });
    } catch (error) {
      if (!await clickControl(page, locator)) throw error;
    }
    await page.waitForTimeout(SETTLE_MS);
    return true;
  }
  return false;
}

async function answerVisibleQuestions(page, maxRounds) {
  let interactions = 0;
  for (let round = 0; round < (maxRounds || 8); round += 1) {
    const options = page.locator(ANSWER_SELECTOR);
    const count = await options.count();
    if (!count) break;
    for (let i = 0; i < count; i += 1) {
      const option = options.nth(i);
      if (!await option.isVisible().catch(() => false)) continue;
      if (!await option.isEnabled().catch(() => false)) continue;
      await option.click({ timeout: 3000, force: true });
      interactions += 1;
      await page.waitForTimeout(SETTLE_MS);
    }
    const next = page.locator(NEXT_SELECTOR).first();
    if (await next.isVisible().catch(() => false) &&
        await next.isEnabled().catch(() => true)) {
      await next.click({ timeout: 3000, force: true });
      interactions += 1;
      await page.waitForTimeout(SETTLE_MS);
      continue;
    }
    // A link marked aria-current points at the page already open (the active phase
    // tab, or the current step): clicking it does not move on, so skip it.
    const ludiaNext = page.locator('a[href*="/exercises/"]:not([aria-current]), [data-ludia="next-rule"]')
      .first();
    if (await ludiaNext.isVisible().catch(() => false)) {
      await ludiaNext.click({ timeout: 3000, force: true });
      interactions += 1;
      await page.waitForTimeout(SETTLE_MS);
      continue;
    }
    break;
  }
  return interactions;
}

async function exerciseActivityApp(page) {
  const route = new URL(page.url()).pathname;
  let actions = 0;
  const starter = [
    '.btn-level', '[data-activity]', '.activity-card button',
    '.card-activity button', '#startButton', '#btnStart',
    '#btnStartActivity', '.btn-play', '.btn-activity', '.btn-mode',
    '.btn-jugar', '.menu-grid button', '#optionsGrid .option-btn',
    '#btnConfirmSet',
  ].join(', ');
  if (await clickFirstVisible(page, starter)) actions += 1;
  actions += await answerVisibleQuestions(page, 32);
  return actions ? 1 : 0;
}
/* Patterns, odd-one-out and stories shipped with an empty start screen: a
   level list that nothing ever filled, so "choose an activity" had nothing
   under it and there was no way to start. The smoke walked all three with
   zero controls and reported OK — a green over a screen a child cannot get
   past, because a route with nothing to click has nothing to fail. Each one
   now has a single "start practising" button, and this walks them for real.

   It does not reimplement any activity's rules: the right answer comes from
   clicking and seeing what the page does, not from knowing it. What it does
   check is the thing that was broken — that the start screen leaves a way in
   and that the round really produces questions. The Socratic hint of these
   three is not checked here: a wrong answer is not guaranteed to happen. */
async function exerciseFullFunctionality(page, route, baseUrl) {
  if (!APP_CONFIG.journeyFor) return 0;
  return (await APP_CONFIG.journeyFor(page, route, baseUrl)) || 0;
}
/* A control can be :visible and still be off-screen while it slides in.
   The shared settings drawer is position:fixed and moves with a 0.16s
   transform, so 25ms after the gear is pressed its ✕ is already
   :visible (the .is-open class flips visibility at once) while it is
   still translated out of the viewport. Playwright cannot scroll a
   fixed element into view and answers "Element is outside of the
   viewport" — a transition race, not a UI defect. Wait, bounded, for
   the centre of the box to come inside the viewport, so a genuinely
   unreachable control still gets reported. */
async function waitInsideViewport(page, locator, timeout = 700) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const inside = await locator.evaluate(node => {
      const box = node.getBoundingClientRect();
      if (!box.width || !box.height) return false;
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      return cx >= 0 && cx <= window.innerWidth && cy >= 0 && cy <= window.innerHeight;
    }).catch(() => false);
    if (inside) return true;
    await page.waitForTimeout(40);
  }
  return false;
}

// Waits for finite CSS transitions/animations (e.g. the settings drawer
// sliding in or out) so a control is not clicked while it moves offscreen.
async function waitForMotion(page) {
  await page.evaluate(() => Promise.all(document.getAnimations()
    .filter(animation => animation.effect &&
      animation.effect.getComputedTiming().endTime !== Infinity)
    .map(animation => animation.finished.catch(() => {})))).catch(() => {});
}

/* Clicks a control, tolerating transitions. The walk clicks and only
   waits 25 ms, so the next control may be measured while a
   panel opens or a card grows: Playwright rejects it with 'Element is
   outside of the viewport' even though the app is perfectly fine. It lets
   the animation stop, brings the element into the viewport on purpose and
   retries. Returns whether the control was clicked. */
async function clickControl(page, locator) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await locator.click({ timeout: 2000, force: true });
      return true;
    } catch (error) {
      if (!await locator.isVisible().catch(() => false)) return false;
      await locator.scrollIntoViewIfNeeded({ timeout: 1000 }).catch(() => {});
      try {
        await locator.click({ timeout: 2000, force: true });
        return true;
      } catch (retryError) {
        await page.waitForTimeout(220);
      }
    }
  }
  return false;
}

async function exerciseControls(page) {
  const seen = new Set();
  let actions = 0;
  for (let round = 0; round < 12 && actions < MAX_CONTROLS_PER_ROUTE; round += 1) {
    const state = await page.evaluate(() => {
      const root = document.querySelector('main') || document.body;
      return location.hash + '|' + (root.innerText || '').slice(0, 600);
    }).catch(() => '');
    const controls = await page.locator('button:visible, summary:visible, a[href^="#"]:visible')
      .evaluateAll(nodes => {
        let buttonIndex = 0, summaryIndex = 0, anchorIndex = 0;
        return nodes.map(node => {
          const item = {
            tag: node.tagName, id: node.id || '',
            text: (node.innerText || node.getAttribute('aria-label') || '').trim().slice(0, 100),
            href: node.getAttribute('href') || '',
            disabled: node.disabled === true || node.getAttribute('aria-disabled') === 'true',
            language: Boolean(node.matches('[data-locale], [data-lang], [data-locale-switch]')),
            inDrawer: Boolean(node.closest('#accessibility-settings')),
          };
          if (item.tag === 'BUTTON') item.index = buttonIndex++;
          else if (item.tag === 'SUMMARY') item.index = summaryIndex++;
          else item.index = anchorIndex++;
          return item;
        });
      });
    if (!controls.length) break;

    for (const control of controls) {
      if (actions >= MAX_CONTROLS_PER_ROUTE || control.disabled || control.language) continue;
      const identity = state + '|' + control.tag + '|' + control.id + '|' +
        control.href + '|' + control.text;
      if (seen.has(identity)) continue;
      /* The gear leaves the drawer open, and its backdrop covers the page: the next click would close the
         drawer and never reach its control. */
      if (!control.inDrawer) await closeSettingsDrawer(page);
      const selector = control.tag === 'BUTTON' ? 'button:visible' :
        control.tag === 'SUMMARY' ? 'summary:visible' : 'a[href^="#"]:visible';
      const locator = page.locator(selector).nth(control.index);
      if (!await locator.isVisible().catch(() => false)) continue;
      await waitInsideViewport(page, locator);
      await settleDrawerTransition(page);
      /* The index comes from a snapshot of the DOM and the walk keeps clicking: as soon as
         a control is clicked the view may change (a card opens a
         panel, a button navigates) and 'button:visible' is no longer the same list,
         so .nth(control.index) resolves a DIFFERENT element from the inventoried one.
         Without this check the smoke would blame the app for a button it could not
         click: the index was stale, nothing was broken. If the
         element the index resolves to is no longer the inventoried one, it is skipped,
         and retried in the next round with the DOM already refreshed. */
      const stillInventoried = await locator.evaluate((node, expected) => {
        const text = (node.innerText || node.getAttribute('aria-label') || '').trim().slice(0, 100);
        return node.tagName === expected.tag &&
          (node.id || '') === expected.id &&
          (node.getAttribute('href') || '') === expected.href &&
          text === expected.text;
      }, control).catch(() => false);
      if (!stillInventoried) continue;
      /* Only what was really clicked is marked as seen. Marking it
         before checking the index, the control was skipped and never retried
         in any of the 12 rounds: the smoke stopped failing
         but also stopped testing (measured: -54% of interactions). */
      seen.add(identity);
      try {
        if (control.tag === 'A') await locator.evaluate(node => node.click());
        else await locator.click({ timeout: 2000, force: true });
        actions += 1;
        await page.waitForTimeout(25);
        /* Ludia animates the board and the panels: without waiting for them to finish
           the transitions, the next click is measured with the view half
           moved. The other apps do not need it, and waiting for every animation
           lengthens the walk, so the wait is kept for Ludia. */
        if (APP_CONFIG.beforeControl) await APP_CONFIG.beforeControl(page);
        /* Sinonimia marks <main> as aria-busy while it loads the detail block of
           a word: the next click is measured with the view
           half changed. The other apps have no aria-busy and the
           check is a no-op. */
        await page.waitForFunction(() => !document.querySelector('main[aria-busy="true"]'),
          null, { timeout: NAV_TIMEOUT }).catch(() => {});
      } catch (error) {
        /* If the element is still on screen after the failure, it is retried once,
           letting it into the viewport before it is declared a real failure.
           The typical error is 'Element is outside of the viewport'
           caused by a half-finished transition, not a broken button (okeymoney
           reproduced it on /#block-practica with #unidad-bankProducts, which a real
           click does accept). */
        if (!await locator.isVisible().catch(() => false)) continue;
        if (await clickControl(page, locator)) {
          actions += 1;
          await page.waitForTimeout(25);
          continue;
        }
        throw new Error('Could not activate ' + control.tag + '#' +
          (control.id || '(no id)') + ' "' + control.text + '": ' + error.message);
      }
    }
  }
  return actions;
}

/* The shared settings drawer slides in over 160 ms. As soon as the
   gear is pressed its buttons are already :visible for the browser
   (visibility changes with the class) but the transform has not yet brought them
   into the viewport, so the next click fails with
   'Element is outside of the viewport'. Here it waits for the drawer
   to finish sliding in. Without this the control walk fails on the
   pages where the gear falls among the first buttons. */
async function settleDrawerTransition(page) {
  await page.evaluate(() => new Promise((done) => {
    const drawer = document.querySelector('.locale-settings-drawer.is-open');
    if (!drawer) return done();
    const inside = () => {
      const r = drawer.getBoundingClientRect();
      return r.left >= 0 && r.right <= window.innerWidth + 1;
    };
    if (inside()) return done();
    const onEnd = () => {
      if (inside()) { drawer.removeEventListener('transitionend', onEnd); done(); }
    };
    drawer.addEventListener('transitionend', onEnd);
    setTimeout(() => { drawer.removeEventListener('transitionend', onEnd); done(); }, 600);
  }));
}

async function validateLinks(page, baseUrl) {
  const hrefs = await page.locator('a[href]').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('href')).filter(Boolean));
  const links = Array.from(new Set(hrefs)).map(href => {
    try { return new URL(href, page.url()); } catch { return null; }
  }).filter(url => url && url.origin === new URL(baseUrl).origin &&
    url.pathname !== '/favicon.ico');
  for (const url of links) {
    let response;
    try {
      response = await fetch(url.href, { redirect: 'manual' });
    } catch (error) {
      throw new Error('Could not check the internal link ' + url.href +
        ': ' + error.message);
    }
    assert.ok(response.status < 400,
      'Broken internal link (' + response.status + '): ' + url.pathname);
  }
}

async function runRoute(browser, baseUrl, route) {
  const context = await browser.newContext({
    locale: 'es-ES', serviceWorkers: 'block', viewport: { width: 1280, height: 900 },
  });
  const page = await context.newPage();
  const errors = listenForErrors(page, baseUrl);
  page.on('dialog', dialog => dialog.dismiss());
  page.on('download', download => download.cancel().catch(() => {}));
  try {
    const response = await page.goto(baseUrl + route, {
      waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT,
    });
    assert.ok(response, 'No response when navigating to ' + route);
    assert.ok(response.status() < 400,
      'Navigating to ' + route + ' returns ' + response.status());
    await waitForApp(page);
    await validateLinks(page, baseUrl);
    await exerciseLanguages(page);
    /* The global search field stays in the header while a game is opened
       by hash route: filling it would leave the game before its own
       walk-through, so the forms are only exercised outside it. */
    if (!(APP_CONFIG.skipForms && APP_CONFIG.skipForms(route))) await exerciseForms(page);
    if (route.includes('#')) {
      await page.goto(baseUrl + route, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      await waitForApp(page);
    }
    const journeys = await exerciseFullFunctionality(page, route, baseUrl);
    const count = await exerciseControls(page);
    assert.deepEqual(errors.page, [], 'Page errors: ' + errors.page.join('; '));
    assert.deepEqual(errors.console, [], 'Console errors: ' + errors.console.join('; '));
    assert.deepEqual(errors.resources, [], 'Broken resources: ' + errors.resources.join('; '));
    return { count, journeys };
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

/* Everything an app file may use from this crawler. The app files receive it once, when
   they are loaded; nothing else of the canon is reachable from them. */
const HELPERS = {
  APP, ROOT, BASE_PATH, NAV_TIMEOUT, SETTLE_MS, MAX_CONTROLS_PER_ROUTE, assert, fs, path, http, MIME_TYPES, walk, publicRoutes, startServer, listenForErrors, waitForApp, languageLocator, closeSettingsDrawer, languageIsActive, waitForLanguage, pickerState, clickLanguageOption, exerciseLanguages, exerciseUnsupportedBrowserLanguage, exerciseSoundSettings, exerciseFontSizeSettings, exerciseAppearanceSettings, resetFromDrawer, exerciseNativeSettings, exerciseForms, ANSWER_SELECTOR, NEXT_SELECTOR, clickFirstVisible, answerVisibleQuestions, exerciseActivityApp, waitInsideViewport, waitForMotion, clickControl, exerciseControls, settleDrawerTransition, validateLinks, runRoute
};
/* The app-owned checks: scripts/browser/ui-smoke.app.js beside this file (apptonomia keeps its own
   in scripts/suite/). Absent file = no app-specific checks. */
const APP_CONFIG = (function () {
  const file = path.join(__dirname, 'ui-smoke.app.js');
  return fs.existsSync(file) ? require(file)(HELPERS) : {};
})();
/* UI_SMOKE_SETTINGS_ONLY=1 runs the full test of the settings drawer and walks no route. The drawer is the same
   in every app, so apptonomia runs it once, on the app of its template (check-template.js --ui). */
const SETTINGS_ONLY = process.env.UI_SMOKE_SETTINGS_ONLY === '1';
/* UI_SMOKE_SHARD="2/4" walks one part of the routes, so CI can run the parts at the same time. The routes are
   dealt one by one: neighbours (the views of one page) take a similar time, so the parts come out even. The
   settings checks are not tied to a route and run in the first part only. */
function shardOf(text) {
  if (!text) return { index: 1, total: 1 };
  const match = /^(\d+)\/(\d+)$/.exec(text);
  const shard = match && { index: Number(match[1]), total: Number(match[2]) };
  assert.ok(shard && shard.index >= 1 && shard.index <= shard.total, 'UI_SMOKE_SHARD must be like 2/4, not ' + text);
  return shard;
}

async function main() {
  const shard = shardOf(process.env.UI_SMOKE_SHARD);
  const allRoutes = publicRoutes();
  const requestedRoutes = process.argv.slice(2);
  const selected = requestedRoutes.length
    ? allRoutes.filter(route => requestedRoutes.includes(route) || requestedRoutes.some(request =>
      request !== '/' && route.includes(request)))
    : allRoutes;
  assert.ok(selected.length, 'No public HTML routes were discovered');
  const routes = selected.filter((route, i) => i % shard.total === shard.index - 1);
  const withSettings = shard.index === 1;
  const server = await startServer();
  const address = server.address();
  const baseUrl = 'http://127.0.0.1:' + address.port;
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  let tested = 0, controls = 0, journeys = 0;
  try {
    const said = text => process.stdout.write('\n[' + APP + '] ' + text);
    if (SETTINGS_ONLY) {
      await exerciseFontSizeSettings(browser, baseUrl);
      said('font-size settings OK');
      await exerciseAppearanceSettings(browser, baseUrl);
      said('theme/contrast/language settings OK');
      await exerciseUnsupportedBrowserLanguage(browser, baseUrl);
      said('fr-FR fallback OK');
    } else if (!withSettings) {
      said('settings covered by part 1');
    } else {
      /* What each app does its own way: its sounds, the text size an older version saved and its own data. */
      if (APP_CONFIG.ownSoundSettings) {
        said('app-specific sound settings covered below');
      } else {
        await exerciseSoundSettings(browser, baseUrl);
        said('sound settings OK');
      }
      if (APP_CONFIG.fontSizePrefs) {
        await exerciseFontSizeSettings(browser, baseUrl);
        said('font-size settings OK');
      }
      await exerciseNativeSettings(browser, baseUrl);
      said('native settings OK');
      if (APP_CONFIG.aboutPage) {
        await APP_CONFIG.aboutPage(browser, baseUrl);
        said((APP_CONFIG.aboutLabel || 'about page') + ' OK');
      }
    }
    const queue = SETTINGS_ONLY ? [] : routes.slice();
    await Promise.all(Array.from({ length: WORKERS }, async () => {
      for (let route = queue.shift(); route !== undefined; route = queue.shift()) {
        /* The line is written whole when the route ends: the routes finish in any order. */
        const line = '\n[' + APP + '] ' + route + ' ';
        try {
          const result = await runRoute(browser, baseUrl, route);
          tested += 1; controls += result.count; journeys += result.journeys;
          process.stdout.write(line + 'OK (' + result.count + ' controls, ' + result.journeys + ' journeys)');
        } catch (error) {
          failures.push({ route, message: error.stack || error.message });
          process.stdout.write(line + 'FAIL');
        }
      }
    }));
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  if (failures.length) {
    console.error('\n\nUI Playwright FAIL: ' + failures.length + ' of ' + routes.length + ' routes');
    for (const failure of failures) {
      console.error('\n--- ' + failure.route + '\n' + failure.message);
    }
    process.exitCode = 1;
    return;
  }
  console.log('\n\nUI Playwright PASS: ' + tested + ' routes, ' + controls +
    ' interactions, ' + journeys + ' complete functional journeys, ES/EN languages when available');
}

main().catch(error => {
  console.error('UI Playwright FAIL: ' + (error.stack || error.message));
  process.exitCode = 1;
})
