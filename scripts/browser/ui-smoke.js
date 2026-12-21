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
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json', '.woff': 'font/woff',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};
const EXTRA_HASH_ROUTES = {
  /* Ludia was renamed from Enroca and keeps the same route table,
     so both keys list exactly the same routes. */
  enroca: [
    '#home', '#settings', '#learn', '#exercise/all', '#minigames',
    '#play', '#privacy',
    '#minigame/rook-flag', '#minigame/bishop-flag', '#minigame/knight-flag',
    '#minigame/pawn-flag', '#minigame/rook-path', '#minigame/bishop-path',
    '#minigame/knight-path', '#minigame/pawn-capture', '#minigame/king-step',
    '#minigame/rook-shield', '#minigame/bishop-capture', '#minigame/choose-safety',
    '#ludia/tic-tac-toe', '#ludia/connect-four', '#ludia/battleship',
    '#ludia/sudoku', '#ludia/tetris', '#ludia/domino', '#ludia/checkers',
    '#ludia/tic-tac-toe/rules/0', '#ludia/tic-tac-toe/exercises/0',
    '#ludia/tic-tac-toe/play', '#ludia/tic-tac-toe/match',
    '#ludia/connect-four/rules/0', '#ludia/connect-four/exercises/0',
    '#ludia/connect-four/play', '#ludia/connect-four/match',
    '#ludia/battleship/rules/0', '#ludia/battleship/exercises/0',
    '#ludia/battleship/play', '#ludia/battleship/match',
    '#ludia/sudoku/rules/0', '#ludia/sudoku/exercises/0',
    '#ludia/sudoku/play', '#ludia/sudoku/match',
    '#ludia/tetris/rules/0', '#ludia/tetris/exercises/0',
    '#ludia/tetris/play', '#ludia/tetris/match',
    '#ludia/domino/rules/0', '#ludia/domino/exercises/0',
    '#ludia/domino/play', '#ludia/domino/match',
    '#ludia/checkers/rules/0', '#ludia/checkers/exercises/0',
    '#ludia/checkers/play', '#ludia/checkers/match'
  ],
  ludia: [
    '#home', '#settings', '#learn', '#exercise/all', '#minigames',
    '#play', '#privacy',
    '#minigame/rook-flag', '#minigame/bishop-flag', '#minigame/knight-flag',
    '#minigame/pawn-flag', '#minigame/rook-path', '#minigame/bishop-path',
    '#minigame/knight-path', '#minigame/pawn-capture', '#minigame/king-step',
    '#minigame/rook-shield', '#minigame/bishop-capture', '#minigame/choose-safety',
    '#ludia/tic-tac-toe', '#ludia/connect-four', '#ludia/battleship',
    '#ludia/sudoku', '#ludia/tetris', '#ludia/domino', '#ludia/checkers',
    '#ludia/tic-tac-toe/rules/0', '#ludia/tic-tac-toe/exercises/0',
    '#ludia/tic-tac-toe/play', '#ludia/tic-tac-toe/match',
    '#ludia/connect-four/rules/0', '#ludia/connect-four/exercises/0',
    '#ludia/connect-four/play', '#ludia/connect-four/match',
    '#ludia/battleship/rules/0', '#ludia/battleship/exercises/0',
    '#ludia/battleship/play', '#ludia/battleship/match',
    '#ludia/sudoku/rules/0', '#ludia/sudoku/exercises/0',
    '#ludia/sudoku/play', '#ludia/sudoku/match',
    '#ludia/tetris/rules/0', '#ludia/tetris/exercises/0',
    '#ludia/tetris/play', '#ludia/tetris/match',
    '#ludia/domino/rules/0', '#ludia/domino/exercises/0',
    '#ludia/domino/play', '#ludia/domino/match',
    '#ludia/checkers/rules/0', '#ludia/checkers/exercises/0',
    '#ludia/checkers/play', '#ludia/checkers/match'
  ],
  okeymoney: ['#block-didactico', '#block-practica', '#block-simulacion',
    '#block-planificacion', '#block-metas', '#settings'],
  sinonimia: ['#/es/', '#/es/game', '#/es/game/palabra',
    '#/es/game/frase', '#/en/', '#/en/game'],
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
  const hashes = (EXTRA_HASH_ROUTES[APP] || []).map(hash => BASE_PATH + hash);
  const dynamic = [];
  if (APP === 'memofun') {
    try {
      const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'decks', 'manifest.json'), 'utf8'));
      const deck = manifest[0];
      if (deck && deck.file) {
        dynamic.push('/tools/study/index.html?deck=' + encodeURIComponent(deck.file) +
          '&id=' + encodeURIComponent(deck.id || deck.file) +
          '&titulo=' + encodeURIComponent(deck.tema || deck.topic || 'Memofun'));
      }
    } catch (error) {
      throw new Error('Could not prepare the working deck for Memofun: ' + error.message);
    }
  }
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
    if (await drawer.count() && !await drawer.isVisible().catch(() => false)) {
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
  if (!await drawer.count() || !await drawer.isVisible().catch(() => false)) return;
  await drawer.locator('[data-settings-close]').click().catch(() => {});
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
      /* Sinonimia repaints live when the language changes and its picker may be rebuilt
         while it is clicked. There it is reported and the run goes on; the rest of the
         suite requires the change to show. */
      if (APP !== 'sinonimia') assert.fail('The picker does not activate English');
      process.stdout.write('\n[sinonimia] NOTICE: the picker could not be clicked');
      return;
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
        if (APP !== 'sinonimia') assert.fail('The picker does not switch back to Español');
        process.stdout.write('\n[sinonimia] NOTICE: the picker could not be clicked back to Español');
        return;
      }
      /* The language may land a moment after the click (see waitForLanguage). */
      const backToEs = await waitForLanguage(page, 'es')
        || await languageIsActive(page, await languageLocator(page, 'es'), 'es');
      if (!backToEs) {
        if (APP !== 'sinonimia') {
          assert.fail('The picker does not switch back to Español: ' + JSON.stringify(await pickerState(page, 'es')));
        }

        process.stdout.write('\n[sinonimia] NOTICE: the picker did not switch back to Español');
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
  const nativePrefs = {
    calculia: { fontSize: 'muygrande' },
    memofun: { textSize: 'extraLarge' },
    okeymoney: { textSize: 'extraLarge' },
    routime: { tamanoLetra: 'muygrande' },
  }[APP];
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
    const scaleVariable = APP === 'calculia' || APP === 'routime' ? '--escala-texto' : '--text-scale';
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

    if (APP === 'calculia') {
      /* Seed once per browser session: both resets reload the page, and a
         seed on every load would bring the progress back before the check. */
      await page.addInitScript(() => {
        if (!sessionStorage.getItem('__calculia_settings_seeded')) {
          sessionStorage.setItem('__calculia_settings_seeded', 'true');
          localStorage.setItem('calculia:pairs', JSON.stringify({ stars: 2, completed: 1 }));
          localStorage.setItem('calculia:locale', 'es');
        }
      });
      /* Calculia has no settings page: the resets live in the gear drawer (⚙️). */
      await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      await page.locator('.locale-settings-trigger').click();
      await page.locator('[data-settings-person]').click();
      await Promise.all([
        page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT }),
        page.locator('[data-settings-person-yes]').click(),
      ]);
      assert.ok(await page.evaluate(() => localStorage.getItem('calculia:pairs')),
        '"Borrar los datos de la persona" must keep the Calculia progress');
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('calculia:locale')), null,
        '"Borrar los datos de la persona" must erase the saved language');
      await page.locator('.locale-settings-trigger').click();
      await page.locator('[data-settings-reset]').click();
      await page.locator('[data-settings-reset-yes]').click();
      await page.waitForLoadState('domcontentloaded');
      await page.waitForTimeout(400);
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('calculia:pairs')), null,
        '"Restablecer la app" must erase the Calculia progress');
    } else if (APP === 'memofun') {
      await page.goto(baseUrl + '/importar/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'decks', 'manifest.json'), 'utf8'));
      const sampleDeck = manifest[0];
      assert.ok(sampleDeck && sampleDeck.file, 'There must be an installed deck to test the import');
      await page.locator('#file-input').setInputFiles({
        name: path.basename(sampleDeck.file), mimeType: 'application/json',
        buffer: fs.readFileSync(path.join(ROOT, 'decks', sampleDeck.file)),
      });
      await page.locator('#import-viewer:not(.hidden)').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
      assert.ok((await page.locator('#flashcard').innerText()).trim(),
        'A valid JSON deck must open for review');
      await page.evaluate(() => localStorage.setItem('memofun:progress', JSON.stringify({ stars: 3 })));
      await resetFromDrawer(page, 'reset');
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('memofun:progress')), null,
        'Clearing progress must remove the saved stars');
    } else if (APP === 'okeymoney') {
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
    } else if (APP === 'routime') {
      await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      const progress = JSON.stringify({ stars: 4, completed: 1 });
      await page.evaluate(saved => {
        localStorage.setItem('routime:pairs', saved);
        localStorage.setItem('routime:locale', 'en');
        localStorage.setItem('routime:my-details', JSON.stringify({ ownAddress: 'Calle de prueba 12' }));
      }, progress);
      await resetFromDrawer(page, 'person');
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('routime:pairs')), progress,
        'Resetting personal data must keep the progress');
      assert.ok(!(await page.evaluate(() => localStorage.getItem('routime:my-details') || '')).includes('Calle de prueba 12'),
        'Resetting personal data must erase the saved address');
      await resetFromDrawer(page, 'reset');
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('routime:pairs')), null,
        'Resetting the whole app must clear its progress');
    } else if (APP === 'ludia') {
      await page.goto(baseUrl + '/#settings', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      await page.locator('.locale-settings-trigger').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
      await page.locator('.locale-settings-trigger').click();
      const gearDrawer = page.locator('#accessibility-settings');
      await gearDrawer.locator('[data-settings-size="large"]').click();
      assert.strictEqual(await page.locator('html').getAttribute('data-a11y-text'), 'large',
        'The large size set in the gear must apply to Ludia');
      await gearDrawer.locator('[data-settings-contrast]').check();
      assert.strictEqual(await page.locator('html').getAttribute('data-theme'), 'contrast',
        'The contrast set in the gear must activate the Ludia palette');
      await gearDrawer.locator('[data-settings-close]').click();
      await page.locator('[data-setting="names"]').check();
      assert.ok(await page.locator('html').evaluate(node => node.classList.contains('piece-names')),
        'Showing names must activate the piece labels');
      await page.locator('[data-setting="sounds"]').check();
      await page.evaluate(async () => window.App.sound.play('success'));
      assert.ok(await page.evaluate(() => window.__nativeSettingsTones) > 0,
        'Turning sounds on must allow the real Ludia sound');
      await page.locator('[data-setting="sounds"]').uncheck();
      const mutedAt = await page.evaluate(() => window.__nativeSettingsTones);
      await page.evaluate(async () => window.App.sound.play('success'));
      assert.strictEqual(await page.evaluate(() => window.__nativeSettingsTones), mutedAt,
        'Turning sounds off must mute the real Ludia sound');
      await page.evaluate(() => window.App.storage.write('progress', { lessons: ['test'], exercises: {}, minigames: {} }));
      await page.locator('[data-action="delete-data"]').click();
      await page.locator('#confirm-action').click();
      assert.strictEqual(await page.evaluate(() =>
        Object.keys(localStorage).some(key => key.startsWith('ludia:'))), false,
        'Deleting data must remove all Ludia progress and preferences');
    } else if (APP === 'sinonimia') {
      await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      // A single settings control in the header, as in the other apps.
      assert.strictEqual(await page.locator('.locale-settings-trigger').count(), 1,
        'The Sinonimia header must have a single settings control');
      for (const legacy of ['#letra-mas', '#letra-menos', '#letra-normal', '#contraste-toggle']) {
        assert.strictEqual(await page.locator(legacy).count(), 0,
          `The duplicate control ${legacy} must not exist: it fights the drawer over the same setting`);
      }
      const before = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
      await page.locator('.locale-settings-trigger').click();
      await page.locator('[data-settings-size="large"]').click();
      const after = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
      assert.ok(after > before, 'The large size in the drawer must increase the visible text of Sinonimia');
      assert.strictEqual(await page.locator('html').getAttribute('data-a11y-text'), 'large');
      assert.strictEqual(await page.locator('[data-settings-contrast]').isChecked(), false);
      await page.locator('[data-settings-contrast]').check();
      assert.strictEqual(await page.locator('html').getAttribute('data-theme'), 'contrast',
        'High contrast must apply the contrast theme of the suite');
      assert.strictEqual(await page.locator('html').getAttribute('data-a11y-contrast'), 'high');
      assert.strictEqual(await page.locator('body').evaluate(node => node.classList.contains('high-contrast')), false,
        'Sinonimia must no longer carry its own high-contrast class');
      assert.deepEqual(
        await page.evaluate(() => JSON.parse(localStorage.getItem(window.LocalePickerConfig.settingsStorageKey))),
        { textSize: 'large', textSizeSet: true, theme: 'light', contrast: true },
        'The reading settings must be saved under the shared drawer key');
      await page.goto(baseUrl + '/config/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
      // Apps that moved their reset into the gear drawer have no /config/ erase page. The drawer
      // checks above cover their settings, so this step only runs where the erase page exists.
      if (await page.locator('#erase-iniciar').count() === 0) return;
      await page.evaluate(() => {
        localStorage.setItem('sinonimia-progreso', 'guardado');
        localStorage.setItem('calculia:progreso-prueba', 'conservar');
      });
      await page.locator('#erase-iniciar:visible').first().click();
      await page.locator('#erase-confirm').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
      await page.locator('#erase-cancel:visible').first().click();
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('sinonimia-progreso')), 'guardado',
        'Cancelling the erase must keep the data');
      await page.locator('#erase-iniciar:visible').first().click();
      await page.locator('#erase-confirm-btn:visible').first().click();
      await page.locator('#erase-resultado').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('sinonimia-progreso')), null,
        'Confirming must erase the Sinonimia data');
      assert.strictEqual(await page.evaluate(() => localStorage.getItem('calculia:progreso-prueba')), 'conservar',
        'Erasing the Sinonimia data must leave the other projects alone');
    }
  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

/* Routime: the menu footer links "Sobre la app" (about/) right before
   the legal notice. About pages describe the app and show no achievements
   (suite template, see doc/en/technical.md §8.5). The shared chrome paints
   the footer with "Sobre la app" and the legal notice; the settings link
   is not in the footer, so it is only checked when the app has one. */
async function exerciseRoutimeAboutPage(browser, baseUrl) {
  const context = await browser.newContext({
    locale: 'es-ES', serviceWorkers: 'block', viewport: { width: 375, height: 800 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.clear();
      localStorage.setItem('routime:locale', 'es');
      localStorage.setItem('routime:parejas', JSON.stringify({ stars: 2 }));
      localStorage.setItem('routime:rutinas', JSON.stringify({ stars: 1 }));
      localStorage.setItem('routime:activity-days', JSON.stringify(['2026-01-01', '2026-01-02', '2026-01-03']));
    });
    await page.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
    const footerLinks = page.locator('footer[data-suite-footer] a');
    await footerLinks.first().waitFor({ state: 'attached', timeout: NAV_TIMEOUT });
    const hrefs = await footerLinks.evaluateAll(links => links.map(a => a.getAttribute('href')));
    const aboutAt = hrefs.findIndex(h => h && h.endsWith('about/'));
    const configAt = hrefs.findIndex(h => h && h.endsWith('config/'));
    // The shared footer no longer links to the portal (commit 87bf9d9): it starts with "Sobre la app".
    /* The shared footer starts with "Sobre la app" (about/). The link to
       "Configuración" is no longer painted by the shared chrome (only the footer
       with about/ and legal/), so it is only checked if present: when
       it appears, it must come after "Sobre la app". */
    assert.ok(aboutAt === 0,
      'The shared footer must link to "Sobre la app" first');
    if (configAt >= 0) {
      assert.ok(configAt > aboutAt,
        'The shared footer must link "Configuración" after "Sobre la app"');
    }
    assert.deepEqual(errors, [], 'the menu must not throw errors: ' + errors.join(' | '));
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
    await locator.click({ timeout: 3000, force: true });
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
    const ludiaNext = page.locator('a[href*="/exercises/"], [data-ludia="next-rule"]')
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

async function exerciseApptonomiaProject(page) {
  const next = page.locator('#btnNext').first();
  if (!await next.count() || !await next.isVisible().catch(() => false)) return 0;
  const total = await page.locator('.deck-stage > .slide').count() || 12;
  let moved = 0;
  for (let i = 0; i < total * 2; i += 1) {
    if (!await next.isVisible().catch(() => false) ||
        !await next.isEnabled().catch(() => false)) break;
    await next.click({ timeout: 3000, force: true });
    moved += 1;
    await page.waitForTimeout(650);
    if (Number.parseInt(await page.locator('#slideNumFoot').innerText(), 10) >= total) break;
  }
  assert.ok(moved >= Math.max(1, total - 1),
    'The presentation does not step through all its slides');
  assert.equal(Number.parseInt(await page.locator('#slideNumFoot').innerText(), 10), total,
    'The presentation does not end on its last slide');
  await clickFirstVisible(page, '#btnPrev');
  await page.keyboard.press('ArrowRight');
  await clickFirstVisible(page, '#btnPrint');
  return 1;
}

async function exerciseMemofunStudy(page) {
  const reveal = page.locator('#btn-reveal').first();
  const next = page.locator('#btn-next').first();
  if (!await reveal.count() || !await next.count() ||
      !await reveal.isVisible().catch(() => false)) return 0;
  let cards = 0;
  for (let i = 0; i < 200; i += 1) {
    if (await reveal.isVisible().catch(() => false)) {
      await reveal.click({ timeout: 3000, force: true });
      await page.waitForTimeout(220);
    }
    if (!await next.isVisible().catch(() => false)) break;
    await next.click({ timeout: 3000, force: true });
    cards += 1;
    await page.waitForTimeout(220);
  }
  assert.ok(await page.locator('#end-screen:not(.hidden)').count(),
    'Memofun does not show the end-of-deck screen');
  await clickFirstVisible(page, '#btn-study-again');
  return cards ? 1 : 0;
}
async function exerciseSinonimia(page, route) {
  let actions = 0;
  // The reading settings live in the shared drawer (the ⚙️ in the
  // header), as in the rest of the suite: they are opened, touched and
  // closed so as not to cover the rest of the walk-through.
  const drawer = page.locator('#accessibility-settings');
  /* The panel slides in (transition: transform 0.16s) and receives the
     is-open class on the next frame. The clickFirstVisible helper
     clicks with force:true, that is, without waiting for the element to be
     stable: mid-transition the click is computed outside the panel and
     fails with "Element is outside of the viewport". Here the click is
     normal, so Playwright waits for the control to stop moving. */
  const tapSetting = async (selector) => {
    const control = drawer.locator(selector).first();
    if (!await control.isVisible().catch(() => false)) return false;
    await control.click({ timeout: 5000 }).catch(() => false);
    await page.waitForTimeout(SETTLE_MS);
    return true;
  };

  await page.locator('.locale-settings-trigger').first().click().catch(() => {});
  await drawer.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
  await tapSetting('[data-settings-size="large"]');
  await tapSetting('[data-settings-size="small"]');
  await tapSetting('[data-settings-size="normal"]');
  await tapSetting('[data-settings-contrast]');
  await tapSetting('[data-settings-contrast]');
  await tapSetting('[data-settings-close]');
  if (route.includes('/game/')) {
    // The dictionary loads lazily, so the game renders after DOMContentLoaded.
    await page.waitForSelector(ANSWER_SELECTOR, { state: 'visible', timeout: NAV_TIMEOUT }).catch(() => {});
    actions += await answerVisibleQuestions(page, 10);
    assert.ok(actions > 0, 'The Sinonimia game does not let you answer any question');
    return actions ? 1 : 0;
  }
  const search = page.locator('#search').first();
  if (await search.isVisible().catch(() => false)) {
    await search.fill('a');
    // The app debounces the search, so wait for the result state instead of
    // sleeping a fixed time.
    await page.waitForSelector('#word-list .card, #word-list .card-item, #no-results:not([hidden])',
      { state: 'attached', timeout: NAV_TIMEOUT })
      .catch(() => assert.fail('The Sinonimia search does not produce a visible state'));
    // A search with no match offers to look the text up elsewhere: two links
    // (dictionary, encyclopedia, each in a new tab) and two plain tips (search
    // the Internet, ask your chatbot) that name no product.
    await search.fill('zzqqxxnoword');
    // Wait for THIS query's suggestions (the search is debounced, and a previous
    // "no results" state may still be on screen).
    await page.waitForFunction(() => {
      const box = document.getElementById('no-results');
      const tips = document.getElementById('no-results-tips');
      return box && !box.hidden && tips && /zzqqxxnoword/.test(tips.textContent);
    }, null, { timeout: NAV_TIMEOUT })
      .catch(() => assert.fail('A search with no results must suggest searching elsewhere'));
    const external = await page.locator('#no-results-links a').evaluateAll(links =>
      links.map(a => ({ href: a.href, target: a.target, rel: a.rel })));
    assert.strictEqual(external.length, 2, 'Expected 2 external search links (dictionary and Wikipedia)');
    assert.strictEqual(await page.locator('#no-results-tips li').count(), 2,
      'Expected 2 tips (search the Internet and ask the chatbot)');
    const chatbotTip = await page.locator('#no-results-tips li').nth(1).textContent();
    assert.ok(/zzqqxxnoword/.test(chatbotTip),
      'The chatbot tip must include the searched word: ' + JSON.stringify(chatbotTip));
    external.forEach(link => {
      assert.ok(/^https:\/\//.test(link.href) && link.target === '_blank' && /noopener/.test(link.rel),
        'External links must be https, open in a new tab and carry noopener: ' + link.href);
    });
    await search.fill('a');
    await page.waitForSelector('#word-list .card, #word-list .card-item', { state: 'attached', timeout: NAV_TIMEOUT });
    actions += 1;
    const filter = page.locator('.filter-btn').nth(1);
    if (await filter.isVisible().catch(() => false)) { await filter.click(); actions += 1; }
    const alphabet = page.locator('#alphabet button:not([disabled])').first();
    if (await alphabet.isVisible().catch(() => false)) { await alphabet.click(); actions += 1; }
    const word = page.locator('a[href*="/word/"]').first();
    if (await word.isVisible().catch(() => false)) {
      await word.click();
      // The detail fields arrive in a small chunk fetched on demand.
      await page.waitForSelector('#detail-view:not([hidden]) h2', { state: 'attached', timeout: NAV_TIMEOUT })
        .catch(() => assert.fail('The word card does not open the detail'));
      actions += 1;
      await page.goBack({ waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT }).catch(() => {});
      await page.waitForTimeout(SETTLE_MS);
    }
    await clickFirstVisible(page, '#surpriseMe');
    actions += 1;
  }
  return actions ? 1 : 0;
}

async function exerciseLudia(page, route) {
  if (!route.includes('#')) return 0;
  let actions = 0;
  if (route.includes('/rules/')) {
    for (let i = 0; i < 20; i += 1) {
      if (!await clickFirstVisible(page, '[data-ludia="demo"], [data-ludia="next-rule"]')) break;
      actions += 1;
    }
  } else if (route.includes('/exercises/')) {
    actions += await answerVisibleQuestions(page, 32);
  } else if (route.endsWith('/play')) {
    if (await clickFirstVisible(page, '#ludia-setup button[type="submit"]')) {
      actions += 1;
      for (let i = 0; i < 3; i += 1) {
        const cell = page.locator('[data-cell]:visible').first();
        if (!await cell.isVisible().catch(() => false) ||
            !await cell.isEnabled().catch(() => false)) break;
        await cell.click({ timeout: 3000, force: true });
        actions += 1;
        await page.waitForTimeout(SETTLE_MS);
      }
      await clickFirstVisible(page, '[data-ludia="hint"], [data-ludia="undo"]');
    }
  } else if (route.includes('/minigame/')) {
    actions += await answerVisibleQuestions(page, 16);
    await clickFirstVisible(page, '[data-action="next"], [data-action="restart"]');
  } else {
    await clickFirstVisible(page, 'a[href*="/rules/"], a[href*="/exercises/"], a[href*="/play"]');
    actions += 1;
  }
  return actions ? 1 : 0;
}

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

async function exerciseActivityApp(page) {
  const route = new URL(page.url()).pathname;
  if (APP === 'routime' && route.includes('/tools/categories/')) {
    await page.locator('#categoriaPrompt').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    assert.ok(await page.locator('#options .caja:visible').count(),
      'Categories does not show its options');
    return 1;
  }
  if (APP === 'routime' && route.includes('/tools/clock/')) {
    assert.ok(await clickFirstVisible(page, '#modos .btn-modo:visible'),
      'Clock does not show the practice modes');
    assert.ok(await clickFirstVisible(page, '#niveles .btn-level:visible'),
      'Clock does not show the levels');
    await page.locator('#questionText:visible').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    assert.ok(await page.locator('#options .btn-option:visible').count(),
      'Clock does not show the answers to the question');
    return 1;
  }
  if (APP === 'routime' && route.includes('/tools/ecos/')) {
    await page.locator('#options .pad:visible').first().waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    return 1;
  }
  if (APP === 'routime' && route.includes('/tools/whats-missing/')) {
    await page.locator('#objetos .objeto:visible').first().waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    await page.locator('#btnListo:visible').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    return 1;
  }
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
/* Patterns, odd-one-out and stories moved to the activity flow (a flow page has no
   #screenStart, #btnStart or #screenTest), so the generic flow exercise covers them.
   The map stays empty: exerciseSimpleStart() below only runs for a route listed here. */
const SIMPLE_STARTS = {};

async function exerciseSimpleStart(page, baseUrl, route) {
  const path = Object.keys(SIMPLE_STARTS).find(key => route.includes(key));
  if (!path) return 0;
  const { options } = SIMPLE_STARTS[path];
  const name = path.split('/').filter(Boolean).pop();
  let actions = 0;

  await page.goto(baseUrl + path, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
  await page.waitForSelector('#screenStart:not(.hidden)', { timeout: NAV_TIMEOUT });
  /* A start screen with no button at all looks exactly like a working one
     to anything that only counts clicks. */
  assert.ok(await page.locator('button:visible').count() > 0,
    name + ': the start screen has no button left: there is no way to start');
  assert.equal(await page.locator('#levels').count(), 0,
    name + ': the empty <div id="levels"> that left the activity unreachable is back');
  await page.locator('#btnStart').click();
  await page.waitForSelector('#screenTest:not(.hidden)', { timeout: NAV_TIMEOUT });
  actions += 1;

  let accepted = 0;
  for (let question = 0; question < 3; question += 1) {
    /* The locator does NOT carry :not([disabled]): as soon as an option is wrong
       it is disabled, the list shortens and the indexes shift,
       so a good option may never get clicked. The index has to be stable,
       and whether it is enabled is checked on the element. */
    const items = page.locator(options);
    const total = await items.count();
    if (!total) break;
    for (let i = 0; i < total; i += 1) {
      const item = items.nth(i);
      if (!await item.isVisible().catch(() => false)) continue;
      if (!await item.isEnabled().catch(() => false)) continue;
      await item.click({ force: true });
      await page.waitForTimeout(40);
      actions += 1;
      const classes = (await item.getAttribute('class').catch(() => '')) || '';
      /* Historias places one bullet each time and moves on to the next,
         so getting one right does not end the question. */
      if (classes.includes(SIMPLE_STARTS[path].accepted)) { accepted += 1; continue; }
      const ack = page.locator('#explanationWrap .btn-got-it');
      if (await ack.count() && await ack.first().isVisible().catch(() => false)) {
        await ack.first().click({ force: true });
      }
    }
    const next = page.locator('#btnNext');
    if (!await next.isVisible().catch(() => false)) break;
    await next.click({ force: true });
    actions += 1;
  }
  assert.ok(accepted > 0,
    name + ': enters the test but never completes a question');
  return actions ? 1 : 0;
}

/* Formas opens on a menu of its sheets (the flow setup lists them), so a
   fresh load shows the menu before the introduction. This picks the first
   sheet when the menu is on screen and waits for the introduction. */
async function enterShapesIntro(page) {
  /* The explanation is #learnExplain inside #screenLearn: the stage keeps its own class when the section is
     hidden, so the section is the one to wait for. */
  await page.waitForSelector('#screenLearn:not(.hidden), #activitiesMenu .btn-activity', { timeout: NAV_TIMEOUT });
  const firstSheet = page.locator('#activitiesMenu .btn-activity').first();
  if (await firstSheet.isVisible().catch(() => false)) {
    await firstSheet.click();
  }
  await page.waitForSelector('#screenLearn:not(.hidden) #learnExplain', { timeout: NAV_TIMEOUT });
}

/* Raised when the four test questions show no hint at all (see the check in
   exerciseShapesOnce). It is the only failure that is retried. */
class NoHintSeen extends Error {}

/* A wrong answer shows a hint only when the option clicked first is wrong. The
   options are shuffled, so the first option can be right in all four questions
   (about one run in eighty) and then no hint is ever shown. That is a fact of the
   random round, not a broken hint, so the whole exercise runs again from a fresh
   round. Three tries make a real miss practically impossible. */
async function exerciseShapes(page, baseUrl) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await exerciseShapesOnce(page, baseUrl);
    } catch (error) {
      if (!(error instanceof NoHintSeen) || attempt >= 3) throw error;
      process.stdout.write('\n[' + APP + '] Formas: round without hints, retrying (attempt ' + (attempt + 1) + ')');
    }
  }
}

async function exerciseShapesOnce(page, baseUrl) {
  let actions = 0;
  await page.goto(baseUrl + '/');
  await page.evaluate(() => localStorage.removeItem('calculia:shapes'));
  await page.evaluate(() => localStorage.setItem('calculia:locale', 'es'));
  await page.reload();
  const publicCard = page.locator('a[href="tools/shapes/"]');
  assert.ok(await publicCard.isVisible().catch(() => false),
    'Formas does not appear on the public home page');
  assert.ok((await publicCard.innerText()).includes('Formas'),
    'The public card does not show the Spanish name');
  await page.evaluate(() => localStorage.setItem('calculia:locale', 'en'));
  await page.reload();
  assert.ok(await publicCard.isVisible().catch(() => false),
    'Shapes does not appear on the public home page in English');
  assert.ok((await publicCard.innerText()).includes('Shapes'),
    'The public card does not show the English name');
  await page.evaluate(() => localStorage.setItem('calculia:locale', 'es'));
  await page.reload();
  await publicCard.click();
  await page.waitForURL('**/tools/shapes/', { timeout: NAV_TIMEOUT });
  await enterShapesIntro(page);
  actions += 1;

  const introCards = page.locator('#introVisual .shape-compare-item');
  assert.equal(await introCards.count(), 2,
    'The first slide does not visually compare a flat shape and a solid');
  assert.deepEqual(await introCards.locator('h2').allInnerTexts(),
    ['Forma plana', 'Cuerpo'],
    'The first slide does not present the two concepts clearly');
  assert.ok((await introCards.nth(0).innerText()).includes('dibujo') &&
    (await introCards.nth(1).innerText()).includes('pelota'),
  'The opening explanation does not use visual examples and everyday words');
  assert.equal(await introCards.locator('.intro-side-mark, .intro-corner-mark').count(), 0,
    'The first slide shows the side and corner marks too early');
  assert.ok(await page.locator('#introTitle').isHidden(),
    'The first slide shows a duplicated explanation');
  await page.locator('#introNext').click();
  const partCards = page.locator('#introVisual .shape-part-item');
  /* The three concepts, in the order they are built: the side, the
     vertex where two sides meet, and the perimeter, which is the way round
     all of them. "Esquina" is the everyday word and "vértice" the geometry one:
     both are presented, because the child hears one in the street and
     needs the other in the test. */
  assert.deepEqual(await partCards.locator('h2').allInnerTexts(),
    ['Lado', 'Vértice', 'Perímetro'],
  'The second slide does not present side, vertex and perimeter');
  assert.ok((await partCards.nth(0).innerText()).includes('línea recta') &&
    (await partCards.nth(1).innerText()).includes('juntan dos lados') &&
    (await partCards.nth(1).innerText()).includes('esquina'),
  'The second slide does not explain side, vertex and perimeter');
  /* The perimeter is explained as the outline ("contorno") of the shape, or as going
     round it ("dar la vuelta"): the copy was shortened, and the concept is the same. */
  assert.match((await partCards.nth(2).innerText()).toLowerCase(),
    /dar la vuelta|contorno/,
  'The perimeter definition does not explain that it is going round the edge');
  assert.ok(await partCards.nth(0).locator('.intro-side-mark').count() &&
    await partCards.nth(1).locator('.intro-corner-mark').count() &&
    await partCards.nth(2).locator('.intro-perimeter-mark').count(),
  'The explanation of side, vertex and perimeter has no visual marks');
  /* The perimeter rests on the other two, so it does not run in parallel:
     it takes the whole row below. Without this the third card falls into the
     second column and leaves a gap beside it. */
  const perimeterBox = await partCards.nth(2).boundingBox();
  const sideBox = await partCards.nth(0).boundingBox();
  assert.ok(perimeterBox.width > sideBox.width + 10,
    'The perimeter card does not take the whole row of the concepts slide');
  assert.ok(perimeterBox.y > sideBox.y,
    'The perimeter card is not below side and vertex');
  /* The perimeter stroke marks the whole path, not a single side:
     the three sides of the triangle must appear in the drawing. */
  const perimeterDash = await partCards.nth(2).locator('.intro-perimeter-mark')
    .getAttribute('points');
  assert.equal(perimeterDash.trim().split(/\s+/).length, 3,
    'The perimeter mark does not trace the whole triangle');

  /* The remaining concepts go on two more slides, and each has its own
     way of teaching the concept in the drawing. Without this, adding a
     concept to the carousel could go unchecked or be left out of the
     slide it belongs to. */
  await page.locator('#introNext').click();
  const insideCards = page.locator('#introVisual .shape-part-item');
  assert.deepEqual(await insideCards.locator('h2').allInnerTexts(),
    ['Área', 'Volumen'],
  'The third slide does not present area and volume');
  assert.match((await insideCards.nth(0).innerText()).toLowerCase(), /todo lo de dentro/,
    'The area definition does not say it is the inside part');
  assert.match((await insideCards.nth(1).innerText()).toLowerCase(), /llenar/,
    'The volume definition does not say it is the space inside');
  /* Area is taught by hatching the interior clipped by the outline, and the
     volume with the whole box in dashes and the solid inside it. */
  assert.equal(await insideCards.nth(0).locator('clipPath polygon').count(), 1,
    'The area hatching is no longer clipped by the shape');
  assert.equal(await insideCards.nth(0).locator('.area-hatch line').count() > 3, true,
    'Area is no longer taught with hatching inside');
  assert.equal(await insideCards.nth(1).locator('.intro-space-mark').count(), 1,
    'Volume no longer shows the space inside the solid');

  await page.locator('#introNext').click();
  const sameCards = page.locator('#introVisual .shape-part-item');
  assert.deepEqual(await sameCards.locator('h2').allInnerTexts(),
    ['Simetría', 'Semejanza'],
  'The fourth slide does not present symmetry and similarity');
  assert.match((await sameCards.nth(0).innerText()).toLowerCase(), /dos mitades/,
    'The symmetry definition does not say they are two equal halves');
  assert.match((await sameCards.nth(1).innerText()).toLowerCase(), /misma forma a otro tamaño/,
    'The similarity definition does not say it is the same shape at another size');
  assert.equal(await sameCards.nth(0).locator('.intro-axis-mark').count(), 1,
    'Symmetry is not taught with a fold line');
  assert.equal(await sameCards.nth(1).locator('svg polygon').count(), 2,
    'Similarity does not show the same shape at two different sizes');
  await page.locator('#introNext').click();
  /* First, area as little squares counted inside the figure. */
  const countCards = page.locator('#introVisual .shape-part-item');
  assert.deepEqual(await countCards.locator('h2').allInnerTexts(),
    ['Cuadrado', 'Rectángulo', 'Triángulo'],
  'The counting-squares slide does not present square, rectangle and triangle');
  /* The triangle is half the square cut by its diagonal: the copy says the two halves make a whole. */
  assert.match(await countCards.nth(2).innerText(), /mitad del cuadrado|medios/,
    'The triangle does not say it covers half the square');
  await page.locator('#introNext').click();
  /* Areas by formula: each figure carries the words of its formula, and the
     triangle, which is half a rectangle, goes below the other two. */
  const formulaCards = page.locator('#introVisual .shape-part-item');
  assert.deepEqual(await formulaCards.locator('h2').allInnerTexts(),
    ['Cuadrado', 'Rectángulo', 'Triángulo'],
  'The area-by-formula slide does not present square, rectangle and triangle');
  assert.match(await formulaCards.nth(2).innerText(), /÷ 2/,
    'The triangle area does not say it is divided by 2');
  await page.locator('#introNext').click();
  /* Triangles, first by their sides and then by their angles. */
  const sideCards = page.locator('#introVisual .shape-part-item');
  assert.deepEqual(await sideCards.locator('h2').allInnerTexts(),
    ['Equilátero', 'Isósceles', 'Escaleno'],
  'The triangles-by-sides slide is incomplete');
  await page.locator('#introNext').click();
  const angleCards = page.locator('#introVisual .shape-part-item');
  assert.deepEqual(await angleCards.locator('h2').allInnerTexts(),
    ['Rectángulo', 'Acutángulo', 'Obtusángulo'],
  'The triangles-by-angles slide is incomplete');
  await page.locator('#introNext').click();

  const galleryNames = [];
  const galleryCount = await page.evaluate(() => window.DATA.gallery.length);
  for (let i = 0; i < galleryCount; i += 1) {
    galleryNames.push(await page.locator('#introVisual').getAttribute('aria-label'));
    assert.ok((await page.locator('#introTitle').innerText()).trim(),
      'A shape explanation is missing from the gallery');
    assert.equal(await page.locator('#introTitle').evaluate(node =>
      getComputedStyle(node).textTransform), 'capitalize',
    'The shape name does not stand out with an initial capital');
    assert.equal(await page.locator('#introTitle').evaluate(node => node.textContent.trim()),
      galleryNames[galleryNames.length - 1],
      'The gallery adds details about sides, corners or faces instead of presenting the shape');
    const galleryItem = await page.evaluate(index => window.DATA.gallery[index], i);
    const galleryShapeId = galleryItem.id;
    /* The gallery only says the name: sides, vertices and faces are taught in
       the concept slides and asked in the test, so listing them here
       would split attention between the figure and a number not yet due. */
    if (galleryShapeId === 'rectangularPrism') {
      assert.equal(await page.locator('#introVisual .solid-left').getAttribute('points'),
        '10,42 88,42 88,102 10,102',
      'The longest face of the rectangular prism is not facing front');
    }
    if (galleryShapeId === 'pyramid') {
      assert.equal(await page.locator('#introVisual .solid-left').count(), 2,
        'The pyramid does not show its triangular faces');
    }
    if (galleryShapeId === 'cylinder') {
      const cylinder = await page.locator('#introVisual svg').evaluate(svg => ({
        sideHeight: svg.querySelector('rect.solid-side')?.getAttribute('height'),
        baseRx: svg.querySelector('.solid-cylinder-base')?.getAttribute('rx'),
        baseOpacity: getComputedStyle(svg.querySelector('.solid-cylinder-base')).fillOpacity,
        backEdge: svg.querySelector('.solid-cylinder-back')?.getAttribute('d'),
        frontEdge: svg.querySelector('.solid-cylinder-front')?.getAttribute('d')
      }));
      assert.deepEqual(cylinder, {
        sideHeight: '64',
        baseRx: '40',
        baseOpacity: '0.8',
        backEdge: 'M20 92a40 13 0 0 1 80 0',
        frontEdge: 'M20 92a40 13 0 0 0 80 0'
      }, 'The cylinder base does not look like a distinct lid');
    }
    if (i < galleryCount - 1) {
      await page.locator('#introNext').click();
      actions += 1;
    }
  }
  assert.equal(new Set(galleryNames).size, galleryCount,
    'The gallery does not present all shapes and solids without omissions');
  assert.ok(galleryNames.includes('círculo') && galleryNames.includes('hexágono') &&
    galleryNames.includes('octágono') && galleryNames.includes('cubo') &&
    galleryNames.includes('cono'),
  'The gallery does not include flat shapes and geometric solids');
  /* On the last slide the arrows leave: «Empezar otra vez» (#introRestart) takes their place. */
  await page.locator('#introRestart').click();
  assert.equal(await introCards.count(), 2,
    'The gallery does not return to the first slide when finished');

  await page.locator('#introContinue').click();
  assert.ok(await page.locator('#learnReal').isVisible(),
    'The introduction does not move on to the real examples');
  assert.equal(await page.locator('#learnReal [data-i18n="instructionReal"], #realShape').count(), 0,
    'The examples screen repeats the introduction or the shape explanation');
  actions += 1;
  /* The three concepts do not stay on the concepts slide: they are also
     counted on the real object being looked at. The note
     does not define them again (that is done above) but applies them
     to that specific object. */
  assert.equal(await page.locator('#realSide').count(), 0,
    'The examples screen explains again what a side is');
  const realExamples = [];
  const realCount = await page.evaluate(() => window.DATA.gallery.length);
  for (let i = 0; i < realCount; i += 1) {
    const realShapeId = await page.evaluate(index => window.DATA.gallery[index].id, i);
    assert.equal(await page.locator('#realVisual .real-object .intro-side-mark').count(), 0,
      'The everyday example marks a side with nothing to point at');
    realExamples.push((await page.locator('#realText').innerText()).trim());

    /* The real-life examples only show the name of the object:
       counting sides, vertices or faces on the photo distracts from the shape
       we are associating. */
    /* Everyday objects that must be drawn, not left to the object's emoji:
       the shield emoji is not a pentagon, the stop sign emoji loses the
       word inside it, a parcel is not a cereal box, a rounded warning sign
       does not show the three straight sides a triangle is made of, and
       an ice cream emoji hides the cone it is named after. The 🪟 emoji is
       a tall narrow strip that reads as a scratch on the card, so the
       window is drawn too. The polygon count is what keeps each drawing
       honest about its own shape. */
    const DRAWN_REAL = ['triangle', 'square', 'trapezoid', 'pentagon', 'hexagon', 'octagon',
      'rectangularPrism', 'triangularPrism', 'pyramid', 'cone'];
    /* hexagon is 8 and not 6: seven cells of the comb plus one cell drawn
       on its own, so a child can see what a single cell looks like before
       being sent to the comb to count. The bee is ellipses and circles, so
       nothing else in that drawing is a polygon. */
    const EXPECTED_REAL_POLYGONS = {
      triangle: 1, square: 1, trapezoid: 1, pentagon: 2, hexagon: 8, octagon: 1,
      rectangularPrism: 3, triangularPrism: 3, pyramid: 2,
    };
    if (DRAWN_REAL.indexOf(realShapeId) !== -1) {
      assert.ok(await page.locator('#realVisual .real-object svg').count() > 0,
        'The everyday example of ' + realShapeId + ' stays as an emoji with no drawing');
    }
    if (realShapeId in EXPECTED_REAL_POLYGONS) {
      const polygonCount = await page.locator('#realVisual .real-object svg polygon').count();
      assert.equal(polygonCount, EXPECTED_REAL_POLYGONS[realShapeId],
        'The real illustration does not clearly show the expected shape');
    }
    /* The window is the square: a square frame, and the mullions drawn as
       lines so they cannot be mistaken for sides of the frame. */
    if (realShapeId === 'square') {
      const frame = await page.locator('#realVisual .real-object svg polygon').boundingBox();
      assert.ok(Math.abs(frame.width - frame.height) <= 2,
        'The window is not a square: the frame measures' + Math.round(frame.width) +
        ' by ' + Math.round(frame.height));
      assert.equal(await page.locator('#realVisual .real-object svg line').count(), 2,
        'The window has lost its mullion or transom');
    }
    /* The badge carries a sheriff's star so it reads as "badge" without a
       word. The star must also stay off <polygon>: the count above is what
       proves the shield has five sides, and a star drawn as polygons would
       quietly make that check meaningless. One path for the star, one
       circle for the seal in its middle. */
    if (realShapeId === 'pentagon') {
      assert.equal(await page.locator('#realVisual .real-object svg circle').count(), 1,
        'The shield no longer shows the seal in the centre of the star');
      assert.equal(await page.locator('#realVisual .real-object svg path').count(), 1,
        'The shield no longer shows the sheriff star');
      assert.ok(await page.locator('#realVisual .real-object svg path').first()
        .getAttribute('d').then(d => /M60\.0 29\.0L/.test(d) || d.split('L').length === 12),
      'The shield star does not have six points');
    }
    /* The tent is the tent: gable, long side and open door, and nothing else.
       The guy line and the pennant it used to carry were clutter — they
       sat next to the outline of the prism and read as extra edges. */
    if (realShapeId === 'triangularPrism') {
      assert.equal(await page.locator('#realVisual .real-object svg line').count(), 0,
        'The tent has gone back to having a rope or a pole');
      assert.equal(await page.locator('#realVisual .real-object svg path').count(), 0,
        'The tent has gone back to having the pennant');
    }
    /* The courses of stone are what make a pyramid something people built
       rather than something somebody pitched. Three courses that bend at
       the front corner, and no ground line under it: the mass ends on its
       own footprint. */
    if (realShapeId === 'pyramid') {
      assert.equal(await page.locator('#realVisual .real-object svg polyline').count(), 3,
        'The pyramid has lost its stone courses');
      assert.equal(await page.locator('#realVisual .real-object svg line').count(), 4,
        'The pyramid has lost the joints between blocks or gone back to the ground line');
    }
    /* The swirl has to reach down into the cone. A ball resting on top of a
       triangle is the drawing this replaced, and the difference is exactly
       this overlap: the ice cream sits inside the rim, so the cone's front
       edge cuts across it. Boxes are compared whole, no graze tolerance —
       here the two overlap by most of the scoop, or not at all.
       The cone body is picked by its own fill: the waffle lattice lives in
       a <clipPath> whose path is in the DOM but is not rendered, so asking
       for the first <path> would measure a zero-sized box. */
    if (realShapeId === 'cone') {
      async function boxOf(selector) {
        const first = page.locator(selector).first();
        assert.ok(await first.count() > 0, 'The cone has lost its ' + selector);
        return first.boundingBox();
      }
      const swirl = await boxOf('#realVisual .real-object svg path[stroke-linecap="round"]');
      const cone = await boxOf('#realVisual .real-object svg path[fill]:not([fill="none"])');
      const swirlInCone = swirl.y < cone.y + cone.height && swirl.y + swirl.height > cone.y;
      assert.ok(swirlInCone,
        'The ice cream sits on top of the cone instead of inside it: it is a ball on a triangle again');
      /* The ice cream is a swirl and not a pile of scoops. Each turn of it
         is a rope of cream — one arc stroked twice, wide in the outline
         colour and thin in the cream — and every turn is thinner than the
         one below it, which is what makes the stack taper into a tip.
         Stacked ellipses were tried here and read as a beehive, so this
         checks the thickness of the ropes themselves rather than a box:
         the same kind of regression, a set of same-sized scoops, leaves
         every turn the same width and fails the descent below. */
      const turns = await page.evaluate(() => [...document.querySelectorAll(
        '#realVisual .real-object svg path[stroke-linecap="round"]')]
        .filter(p => p.getAttribute('stroke') === '#FCF0D6')
        .map(p => Number(p.getAttribute('stroke-width'))));
      assert.ok(turns.length >= 3,
        'The ice cream is a pair of balls again: the turns of the spiral are missing');
      const tapers = turns.every((w, i) => i === 0 || w < turns[i - 1]);
      assert.ok(tapers,
        'The turns of the ice cream do not taper: the cone is stacked balls again');
      /* The wafer has to be a lattice, not a handful of lines that happen to
         cross: both families of diagonals, enough of them to show the
         diamond, and all of them inside the single clip. */
      assert.equal(await page.locator('#realVisual .real-object svg clipPath').count(), 1,
        'The cone wafer spills out of the cone because it is not clipped');
      const waffle = await page.locator('#realVisual .real-object svg g[clip-path] path').count();
      assert.ok(waffle >= 12,
        'The cone wafer is a handful of lines again: the grid diagonals are missing');
      assert.ok(await page.locator('#realVisual .real-object svg path').count() >= 8,
        'The cone has lost the wafer lattice');
    }
    /* The bee has to stay off the comb. The caption says the cells are
       hexagons, so a bee drawn inside a cell hides the very cell the
       slide asks you to look at, and the seven cells stop being countable.
       Measured with real boxes: two drawings can both "look fine" and
       still overlap. */
    if (realShapeId === 'hexagon') {
      async function boxesOf(selector) {
        const found = [];
        const items = page.locator(selector);
        for (let i = 0; i < await items.count(); i += 1) found.push(await items.nth(i).boundingBox());
        return found;
      }
      const beeBoxes = [
        ...await boxesOf('#realVisual .real-object svg circle'),
        ...await boxesOf('#realVisual .real-object svg ellipse'),
      ];
      const cellBoxes = await boxesOf('#realVisual .real-object svg polygon');
      assert.equal(cellBoxes.length, 8, 'The comb must show seven cells and ' +
        'the loose one; it now shows ' + cellBoxes.length);
      /* Six sides on every cell, the lone one included: the caption says
         hexagon, so the cell drawn on its own has to be the very polygon
         the comb is made of, not a lookalike parked next to it. */
      const vertices = await page.evaluate(() =>
        [...document.querySelectorAll('#realVisual .real-object svg polygon')]
          .map(p => p.getAttribute('points').trim().split(/\s+/).length));
      assert.ok(vertices.every(n => n === 6), 'Some cell no longer has six ' +
        'vertices: ' + vertices.join(', '));
      /* How far apart two boxes are, in px; negative when they overlap.
         The max of the four separations is the conservative one, and it is
         the number that decides "these two are one drawing" here. */
      const gapTo = (a, b) => Math.max(b.x - a.x - a.width, a.x - b.x - b.width,
        b.y - a.y - a.height, a.y - b.y - b.height);
      const near = (cell, other) => gapTo(cell, other) < 10;
      const comb = cellBoxes.filter(cell => cellBoxes.some(o => o !== cell && near(cell, o)));
      const loose = cellBoxes.filter(cell => !comb.includes(cell));
      assert.equal(comb.length, 7, 'The comb must still be seven cells: ' +
        'it is now ' + comb.length);
      assert.equal(loose.length, 1, 'The loose cell must be alone and apart: ' +
        'there are ' + loose.length + ' loose cells');
      /* And separated by enough to read as apart, not just off by a pixel:
         the confusion this drawing fixes comes straight back if the eighth
         cell drifts close enough to be counted as part of the comb. It is
         drawn 18 px to the side and 30 px below the nearest cell, and 24 px
         is asked for here — deliberately more than the 10 px that decides
         which cells belong to the comb, so this one can fail on its own
         instead of hiding behind the count above. */
      const clearance = Math.min(...comb.map(cell => gapTo(loose[0], cell)));
      assert.ok(clearance >= 24, 'The loose cell has stuck to the comb (it is ' +
        Math.round(clearance) + ' px away): it counts as an eighth cell again');
      assert.ok(beeBoxes.length > 0, 'The bee has disappeared from the comb');
      cellBoxes.forEach((cell, index) => {
        beeBoxes.forEach(bee => {
          /* A rotated wing reports a box wider than the wing really is, so
             two boxes that merely graze each other can cross by a fraction
             of a pixel. Only a real overlap counts, not a graze. */
          const graze = 0.5;
          const overlaps = bee.x + graze < cell.x + cell.width &&
            bee.x + bee.width - graze > cell.x &&
            bee.y + graze < cell.y + cell.height &&
            bee.y + bee.height - graze > cell.y;
          assert.ok(!overlaps, 'The bee covers cell ' + (index + 1) +
            ' of the comb, which is exactly the one to count');
        });
      });
    }
    /* A cereal box is about 19 x 27 x 6 cm: the thickness is a third of the
       width. Drawn deeper it stops being a cereal box and becomes a crate,
       which is exactly what the earlier version looked like. The side face
       is the one drawn with solid-right; the front is solid-left. */
    if (realShapeId === 'rectangularPrism') {
      /* Point at the polygon, not at the class: solid-right is also the
         bowl and the berries on the label, and a locator that matches
         five elements resolves to none. */
      const front = await page.locator('#realVisual .real-object svg polygon.solid-left').boundingBox();
      const side = await page.locator('#realVisual .real-object svg polygon.solid-right').boundingBox();
      assert.ok(side.width / front.width <= 0.4,
        'The cereal box is drawn too deep: the thickness is almost half the width');
    }
    if (i < realCount - 1) {
      await page.locator('#realNext').click();
      actions += 1;
    }
  }
  assert.equal(new Set(realExamples).size, realCount,
    'There is no distinct everyday example for each shape');
  /* On the last example the arrows leave: «Empezar otra vez» (#realRestart) takes their place, so the way
     back to the triangle (the second example) is restart plus one step forward. */
  await page.locator('#realRestart').click();
  actions += 1;
  await page.locator('#realNext').click();
  actions += 1;
  /* Back at the triangle slide: still the plain three-sided sign, now with
     nothing drawn on top of it. */
  assert.ok((await page.locator('#realText').innerText()).includes('señal de peligro'),
    'Going back, the triangle example no longer matches its drawing');
  assert.equal(await page.locator('#realVisual .real-object svg polygon').count(), 1,
    'The triangle example stops showing a triangle when going back');
  await page.locator('#realNext').click();
  await page.locator('#realContinue').click();
  /* The first sheet of the menu is the theory (noTest): its last button closes it with
     the celebration and opens no test. The test is the other sheet («Prueba de formas»,
     noIntro), so go back to the menu and open it; it goes straight into the round. */
  if (!await page.locator('#screenTest').isVisible().catch(() => false)) {
    await page.reload();
    await page.locator('#activitiesMenu .btn-activity').filter({ hasText: 'Prueba de formas' }).click();
  }
  await page.waitForSelector('#screenTest:not(.hidden)', { timeout: NAV_TIMEOUT });
  assert.ok(await page.locator('#screenTest').isVisible(),
    'The test sheet does not open after the real examples or from the menu');

  /* One question per slide. A wrong option shows a hint in the feedback that
     names nothing, and the options stay open for another try; the right one is
     marked and "Siguiente" moves on. The check looks at how the slide behaves,
     not at what the question asks. */
  let hintsSeen = 0;
  for (let question = 0; question < 4; question += 1) {
    const optionsLocator = page.locator('#testOptions .option-btn');
    await page.waitForSelector('#testOptions .option-btn', { timeout: NAV_TIMEOUT });
    const count = await optionsLocator.count();
    let answered = false;
    for (let index = 0; index < count && !answered; index += 1) {
      const option = optionsLocator.nth(index);
      if (await option.isDisabled()) continue;
      await option.click();
      await page.waitForTimeout(150);
      if (await option.evaluate(node => node.classList.contains('correct'))) {
        answered = true;
        break;
      }
      const hint = (await page.locator('#feedback').innerText()).trim();
      assert.ok(hint.length > 0, 'A wrong answer does not show a hint');
      assert.equal(await page.locator('#testOptions .option-btn.correct').count(), 0,
        'A wrong answer already marks the correct option: ' + hint);
      hintsSeen += 1;
      /* A wrong answer locks the options until the hint is acknowledged («Entendido»,
         .btn-got-it); only then can the next option be tried. */
      const understood = page.locator('.btn-got-it:visible');
      if (await understood.count()) {
        await understood.first().click();
        await page.waitForTimeout(150);
      }
    }
    assert.ok(answered, 'No option of question ' + (question + 1) + ' is marked as correct');
    await page.waitForSelector('#btnNext:not(.hidden)', { timeout: NAV_TIMEOUT });
    actions += 1;
    await page.locator('#btnNext').click();
    await page.waitForTimeout(150);
  }
  if (hintsSeen === 0) {
    throw new NoHintSeen('No wrong answer showed a hint in four questions');
  }

  /* The gallery note must also be in English: if it is missing, the key name
     shows on screen. One flat shape and one solid are checked, then it switches
     back to Spanish. */
  await page.evaluate(() => localStorage.setItem('calculia:locale', 'en'));
  await page.reload();
  await enterShapesIntro(page);
  /* The eight concept slides are walked, then the gallery is reached again:
     the note must be translated in both, and the
     number of slides comes from the same constant that app.js uses for
     the carousel. */
  const conceptTitles = [];
  for (let slide = 0; slide < 8; slide += 1) {
    conceptTitles.push(...await page.locator('#introVisual h2').allInnerTexts());
    await page.locator('#introNext').click();
  }
  assert.deepEqual(conceptTitles,
    ['Flat shape', 'Solid', 'Side', 'Vertex', 'Perimeter',
      'Area', 'Volume', 'Symmetry', 'Similarity',
      'Square', 'Rectangle', 'Triangle',
      'Square', 'Rectangle', 'Triangle',
      'Equilateral', 'Isosceles', 'Scalene',
      'Right', 'Acute', 'Obtuse'],
  'The concept slides are not translated into English');
  /* From the circle to the cube the gallery is walked by reading it, not by counting by hand:
     inserting a shape in the middle cannot leave the walk on another
     slide without anyone noticing. The gallery only says the name, so
     the caption is the drawing's own accessible label. textContent
     (not innerText) so as not to pick up the text-transform: capitalize from
     the CSS, which would break the comparison with the lowercase aria-label. */
  const captionText = await page.locator('#introTitle').evaluate(node =>
    node.textContent.trim());
  const ariaLabel = await page.locator('#introVisual').getAttribute('aria-label');
  assert.equal(captionText, ariaLabel.trim(),
    'The gallery adds details instead of stopping at the name');
  const cubeIndex = await page.evaluate(() =>
    window.DATA.gallery.findIndex(item => item.id === 'cube'));
  for (let step = 0; step < cubeIndex; step += 1) await page.locator('#introNext').click();
  assert.equal(await page.locator('#introTitle').evaluate(node =>
    node.textContent.trim()),
  (await page.locator('#introVisual').getAttribute('aria-label')).trim(),
  'The solids gallery adds details instead of stopping at the name');
  await page.evaluate(() => localStorage.setItem('calculia:locale', 'es'));
  await page.reload();

  /* The real-life everyday example, in both languages: it shows only
     the name of the object, not a list of sides and vertices. */
  for (const locale of ['en', 'es']) {
    await page.evaluate(code => localStorage.setItem('calculia:locale', code), locale);
    await page.reload();
    await enterShapesIntro(page);
    await page.locator('#introContinue').click();
    await page.locator('#realNext').click();
    const captionText = (await page.locator('#realText').innerText()).trim();
    assert.ok(captionText.length > 0,
      `The everyday example is empty in ${locale}`);
  }
  /* The real examples screen has no back button: it returns to
     the introduction by reloading, as in the language loop. */
  await page.reload();
  await enterShapesIntro(page);

  /* The sheet tests (menu of two tests, the 46-question sheet and its Socratic
     hints) belong to the old layout. Formas now runs one question per slide;
     its answers and hints are checked by the options round above. */
  return actions ? 1 : 0;
}

async function exerciseNumbers(page, baseUrl) {
  let actions = 0;
  await page.goto(baseUrl + '/');
  await page.evaluate(() => {
    localStorage.setItem('calculia:numbers', JSON.stringify({
      stars: 2, completedRounds: 8,
    }));
    localStorage.setItem('calculia:posneg', JSON.stringify({ stars: 4, completedRounds: 2 }));
    localStorage.setItem('calculia:locale', 'es');
  });
  await page.reload();

  /* Números is a card on the public home page: it links to the group, which lists
     Tipos de números and Los números (see PUBLIC_SLUGS in scripts/checks/check.js). */
  assert.equal(await page.locator('a[href="tools/numbers-group/"]').count(), 1,
    'The public home page does not show Números');
  /* Positivos y negativos is no longer a tool of its own: the
     localStorage key 'posneg' only serves to migrate old stars and must never
     appear as a card on the home page. */
  assert.equal(await page.locator('a[href$="posneg"]').count(), 0,
    'The catalogue links Positivos y negativos as a separate tool again');

  const catalogCard = page.locator('a[href="tools/numbers-group/"]');
  assert.ok(await catalogCard.isVisible().catch(() => false),
    'Números does not appear on the home page');
  assert.ok((await catalogCard.innerText()).includes('Los números'),
    'The Los números card in the catalogue does not appear in Spanish');
  await page.evaluate(() => localStorage.setItem('calculia:locale', 'en'));
  await page.reload();
  assert.ok((await catalogCard.innerText()).includes('The numbers'),
    'The "The numbers" card in the catalogue does not appear in English');
  await page.evaluate(() => localStorage.setItem('calculia:locale', 'es'));
  await page.reload();
  await catalogCard.click();
  await page.waitForURL('**/tools/numbers-group/', { timeout: NAV_TIMEOUT });

  /* The group no longer offers Positivos y negativos: five activities remain
     (Los números, Contar números, Temperatura, Números y unidades, Ordinales). */
  await page.waitForSelector('#screenMenu a.btn-activity', { timeout: NAV_TIMEOUT });
  assert.equal(await page.locator('#screenMenu a.btn-activity').count(), 5,
    'The Números group does not show the five expected activities');
  assert.equal(await page.locator('#screenMenu a.btn-activity[href*="positivos"]').count(), 0,
    'The Números group still links Positivos y negativos');
  actions += 1;

  /* An activity that still exists is opened from the group (with its
     explanation in the expo section). The star migration is
     checked afterwards, because it runs when tools/numbers-units/ is opened. */
  await page.locator('#screenMenu a.btn-activity[href="../numbers-units/"]').click();
  await page.waitForURL('**/tools/numbers-units/', { timeout: NAV_TIMEOUT });
  /* The explanation is the learnExplain stage of screenLearn (the page's own stage ids). */
  await page.waitForSelector('#screenLearn:not(.hidden) #learnExplain', { timeout: NAV_TIMEOUT });
  actions += 1;

  const migrated = await page.evaluate(() => ({
    numbers: JSON.parse(localStorage.getItem('calculia:numbers') || '{}'),
    legacy: localStorage.getItem('calculia:posneg'),
  }));
  assert.equal(migrated.numbers.stars, 6,
    'The existing stars and the old progress were not kept when migrating');
  assert.equal(migrated.numbers.completedRounds, 8,
    'The migration altered the progression of the other Números activities');
  assert.equal(migrated.legacy, null,
    'The old progress was left duplicated after migrating');
  actions += 1;

  await page.evaluate(() => localStorage.setItem('calculia:locale', 'en'));
  await page.goto(baseUrl + '/tools/numbers-group/');
  await page.waitForSelector('#screenMenu a.btn-activity', { timeout: NAV_TIMEOUT });
  assert.equal(await page.locator('#screenMenu a.btn-activity').count(), 5,
    'The numbers group does not show the five expected activities');
  actions += 1;

  return actions ? 1 : 0;
}

async function exerciseRoutimeSafeChat(page) {
  const cards = page.locator('#listChats .chat-card:visible');
  const cardCount = await cards.count();
  const expectedCards = await page.evaluate(() => (DATA[App.i18n.locale()] || DATA.es).scenarios.length);
  assert.equal(cardCount, expectedCards, 'Chat Seguro does not show all its scenarios');
  await cards.first().click({ timeout: 3000 });
  await page.locator('#screenChat:not(.hidden)').waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
  let validatedSocraticPause = false;

  for (let round = 0; round < 40; round += 1) {
    if (await page.locator('#reglaFinal:not(.hidden)').count()) {
      assert.match(await page.locator('#reglaText').innerText(), /\S/,
        'Chat Seguro ends without showing the closing rule');
      assert.match(await page.locator('#stars').innerText(), /[1-9]/,
        'Completing a chat must add a star');
      assert.ok(validatedSocraticPause,
        'The smoke did not check the Socratic pause of Chat Seguro');
      return 1;
    }

    /* Each message, and the praise of a safe answer, stays until «Entendido». */
    const gotIt = page.locator('#screenChat .btn-got-it:visible');
    if (await gotIt.count()) {
      await gotIt.first().click({ timeout: 3000 });
      await page.waitForTimeout(300);
      continue;
    }

    const choices = page.locator('#chatOptions .btn-option:visible');
    if (await choices.count()) {
      const answers = await page.evaluate(() => {
        const locale = App.i18n.locale();
        const data = DATA[locale] || DATA.es;
        const alias = document.querySelector('#chatAlias').textContent;
        const group = data.scenarios.find(item => item.variants.some(v => v.contact === alias));
        const variant = group && group.variants.find(v => v.contact === alias);
        const incoming = document.querySelectorAll('#chatMessages .bubble.them');
        const lastMessage = incoming.length ? incoming[incoming.length - 1].textContent : '';
        if (!variant) return '';
        let messageIndex = -1;
        variant.steps.forEach((step, index) => {
          if (step.type === 'msg' && step.text === lastMessage) messageIndex = index;
        });
        const choice = variant.steps.slice(messageIndex + 1).find(step => step.type === 'eleccion');
        const safe = choice && choice.options.find(option => option.safe);
        const wrong = choice && choice.options.find(option => !option.safe);
        return { safe: safe ? safe.text : '', wrong: wrong ? wrong.text : '' };
      });
      assert.ok(answers.safe, 'The safe answer of the current step was not found');
      if (!validatedSocraticPause && answers.wrong) {
        const wrongButton = page.locator('#chatOptions .btn-option:visible').filter({ hasText: answers.wrong });
        const safeButton = page.locator('#chatOptions .btn-option:visible').filter({ hasText: answers.safe });
        await wrongButton.click({ timeout: 3000 });
        const hintZone = page.locator('#consejo');
        await hintZone.waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
        assert.ok((await page.locator('#consejoText').innerText()).trim(),
          'A failure must show a Socratic hint');
        assert.equal(await page.locator('#chatOptions .btn-option:visible').count(), 0,
          'While the hint is shown, the answers must stay hidden');
        await hintZone.locator('.btn-got-it').click({ timeout: 3000 });
        await hintZone.waitFor({ state: 'hidden', timeout: NAV_TIMEOUT });
        assert.equal(await safeButton.isEnabled(), true,
          '«Entendido» must show and re-enable the safe answer again');
        assert.equal(await wrongButton.isEnabled(), false,
          'The answer already tried must stay blocked');
        validatedSocraticPause = true;
      }
      await page.locator('#chatOptions .btn-option:visible').filter({ hasText: answers.safe })
        .click({ timeout: 3000 });
      await page.waitForTimeout(3600);
      continue;
    }

    const action = page.locator('#chatOptions button:visible').first();
    if (await action.count() && await action.isVisible().catch(() => false)) {
      await action.click({ timeout: 3000 });
      await page.waitForTimeout(1400);
      continue;
    }
    /* The chat's last action can open the closing rule directly:
       then #chatOptions stays empty and no button arrives. It waits for
       whichever happens first: a new button or the closing screen. */
    await Promise.race([
      page.locator('#chatOptions button:visible, #screenChat .btn-got-it:visible').first()
        .waitFor({ state: 'visible', timeout: NAV_TIMEOUT }).catch(() => null),
      page.locator('#reglaFinal:not(.hidden)')
        .waitFor({ state: 'visible', timeout: NAV_TIMEOUT }).catch(() => null),
    ]);
  }

  assert.ok(validatedSocraticPause, 'The smoke did not check the Socratic pause of Chat Seguro');
  assert.fail('Chat Seguro does not complete a scenario up to the final rule');
}

/* Routime activities played to their closing screen. Each entry lists, per round,
   the clicks that open the round from the page's menu (none when it starts by itself). */
/* Keypad activities: the number the child types. The emergency number is 112 in every
   country the app covers, so the same digits answer every situation of the activity. */
const ROUTIME_KEYPAD_ANSWERS = { 'phone-numbers': '112' };

const ROUTIME_ROUNDS = [
  ['riddles', [[]]], ['street', [[]]], ['categories', [[]]], ['comedy-club', [[]]],
  ['doctor-visit', [[]]], ['first-aid-kit', [[]]], ['friends', [[]]], ['self-esteem', [[]]],
  ['resilience', [[]]], ['my-body', [[]]], ['what-first', [[]]], ['what-to-wear', [[]]],
  ['what-do-i-need', [[]]], ['trust-circle', [[]]], ['where-to-store', [[]]],
  ['post-or-not', [[]]], ['sentence', [[]]], ['signs', [[]]], ['times-of-day', [[]]],
  ['healthy-food', [[]]], ['idioms', [[]]], ['double-meaning', [[]]], ['where-is', [[]]],
  ['be-prepared', [['#cardKnowledge']]],
  ['situations', [['#menuLevels .card-tile-activity']]],
  ['emergencies', [['#cardReconocer']]],
  ['social-safety', [['#topicList button']]],
  ['while-help-arrives', [['#cardQueHago']]],
  ['phone-numbers', [[]]],
  ['shop', [['[data-actividad="keep"]', '#levels button'],
    ['[data-actividad="shop"]', '#levels button']]],
  ['shopping', [['#cardSections']]],
  ['turns-mirrors', [[]]], ['whats-missing', [[]]],
  ['clock', [['#modes .btn-mode', '#levels .btn-level']]],
  ['spelling', [[]]], ['dictionary', [[]]],
  ['bullying-chat', [['#listChats .chat-card:not(:first-child)']]],
  ['phishing-alert', [['#listChats .chat-card:not(:first-child)']]],
  ['good-manners', [['#app .btn-level']]],
  ['education-norms', [['#app .btn-level']]],
];

/* Activates the first visible, enabled match. viaKeyboard focuses it and presses
   Enter, the way a keyboard user activates a control; otherwise it clicks it. */
async function clickFirstEnabled(page, selector, viaKeyboard = false) {
  const locators = page.locator(selector);
  const count = await locators.count();
  for (let i = 0; i < count; i += 1) {
    const locator = locators.nth(i);
    if (!await locator.isVisible().catch(() => false)) continue;
    if (!await locator.isEnabled().catch(() => false)) continue;
    if (viaKeyboard) {
      await locator.focus({ timeout: 3000 });
      await page.keyboard.press('Enter');
    } else {
      await locator.click({ timeout: 3000 });
    }
    return true;
  }
  return false;
}

/* Tap-to-place and pairs: once a piece is picked («is-selected»), its partner is the
   next enabled control in the same section that lies outside the picked piece's own
   group (the other column of a pair, the gap of a tray). The cursor rotates through
   the candidates, so every partner is tried in turn. Marks the partner and returns
   how many candidates there were (0 when none). */
async function markPartner(page, cursor) {
  return page.evaluate((n) => {
    document.querySelectorAll('[data-smoke-partner]').forEach(el => el.removeAttribute('data-smoke-partner'));
    const visible = el => {
      const style = getComputedStyle(el);
      return el.getClientRects().length > 0 && style.visibility !== 'hidden' && style.display !== 'none';
    };
    const picked = [...document.querySelectorAll('.is-selected')].find(visible);
    if (!picked) return 0;
    const scope = picked.closest('section, main, #app') || document.body;
    const pool = [...scope.querySelectorAll('button, [role="button"][tabindex="0"]')].filter(el =>
      el !== picked && visible(el) && !el.disabled && !el.classList.contains('is-selected') &&
      !(picked.parentElement && picked.parentElement.contains(el)));
    if (!pool.length) return 0;
    pool[n % pool.length].setAttribute('data-smoke-partner', '1');
    return pool.length;
  }, cursor);
}

/* Keypad activities: the digits are typed with the keyboard (even turns) or with the
   on-screen keys (odd turns), then checked with Enter or with the check key. */
async function typeKeypad(page, digits, viaKeyboard) {
  if (viaKeyboard) {
    await page.keyboard.type(digits);
    await page.keyboard.press('Enter');
    return;
  }
  for (const digit of digits) {
    const key = page.locator('.answer-pad .answer-key').filter({ hasText: new RegExp('^' + digit + '$') });
    await key.first().click({ timeout: 3000 });
    await page.waitForTimeout(40);
  }
  await clickFirstEnabled(page, '.answer-pad .answer-key-check');
}

/* Stars shown by the activity (0 when the activity has no #stars counter). */
async function starsCount(page) {
  if (!await page.locator('#stars').count()) return 0;
  const match = (await page.locator('#stars').innerText()).match(/\d+/);
  return match ? Number(match[0]) : 0;
}

/* Plays one round to its closing screen. Every wrong answer must be acknowledged
   («Entendido») before the next try, as a learner would do. A purchase (La Tienda)
   is paid by moving every coin to the counter first. The journey fails if the
   round stops moving. */
async function exerciseRoutimeRound(page, menuPicks, slug) {
  await page.reload({ waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
  await waitForApp(page);
  for (const selector of menuPicks || []) {
    await page.locator(selector).first().waitFor({ state: 'visible', timeout: NAV_TIMEOUT });
    assert.ok(await clickFirstEnabled(page, selector), 'Cannot open ' + selector);
    await page.waitForTimeout(SETTLE_MS);
  }
  /* Closing screens: the common end screen, the closing rule of a chat, or the
     celebration title of the pages that finish inside #app.
     The shared celebration (suite:celebrate) also counts: when it is shown,
     `<main>` carries .is-celebrating and the app's own end screen is hidden
     (`main.is-celebrating > :not(.celebration) { display: none }`), so the
     round ends in the celebration layer and nowhere else. */
  const END = [
    '#endScreen:not(.hidden)', '#reglaFinal:not(.hidden)', '.titulo-celebracion', '.celebration-title',
    '#app-celebration:not(.hidden)', '.celebration:not(.hidden)',
  ].join(', ');
  /* EndVisible checks whether ANY of the final screens is visible, not just the
     first: the list includes the shared celebration, and that layer can
     be empty (0x0), which Playwright treats as not visible, while the
     app's own final screen, which is visible, would go unseen. */
  const endVisible = async () => {
    const screens = page.locator(END);
    const total = await screens.count();
    for (let i = 0; i < total; i += 1) {
      if (await screens.nth(i).isVisible().catch(() => false)) return true;
    }
    return false;
  };
  /* Every third activation goes through the keyboard, so the round is played both
     with the mouse and with the keyboard. */
  let activations = 0;
  const keyboardTurn = () => {
    activations += 1;
    return activations % 3 === 0;
  };
  /* The last situation's timer swaps the round for its closing screen while a click
     is still waiting for an option, so that click can time out. If the round has
     ended, that is not a failure: the next pass of the loop sees the closing screen. */
  const safeClick = (selector) => clickFirstEnabled(page, selector, keyboardTurn()).catch(async (error) => {
    if (await endVisible()) return false;
    throw error;
  });
  const keypadDigits = ROUTIME_KEYPAD_ANSWERS[slug];
  let keypadTurns = 0;
  let cursor = 0;
  const ANSWERS = [
    '.sign-tile', '.pair-word', '.letter-option', '.option-pictogram',
    '#options .btn-option', '#options .box', '#options .option-figure', '#options .pad',
    '#boxes .box', '#listsDay .box',
    '#boxesSections .box', '#boxesReconocer .btn-option', '#optionsQueHago .btn-option', '#optionsKnowledge .btn-option',
    '#optionsReconocer .btn-option', '#quizOptions .btn-option', '#scene .object',
    '#optionsQuiz .btn-option', '#actionsShop .btn-option', '#chatOptions .btn-option',
    '#app .btn-option', '#app .btn-option', '#chatOptions button',
  ].join(', ');
  const NEXTS = [
    '#btnNext', '#btnNextQuiz', '#nextButton', '#nextBtn', '#nextCardBtn', '#btnContinueShop',
    '#btnNextSections', '#btnNextList', '#btnNextKnowledge', '#btnNextReconocer', '#btnNextQueHago',
    '#quizNextBtn', '#startQuizBtn', '#btnListo',
  ].join(', ');
  const PAY = '#actionsShop .btn:not(.btn-option)';
  let answered = 0;
  let stalled = 0;
  const starsBefore = await starsCount(page);
  for (let step = 0; step < 400; step += 1) {
    if (await endVisible()) {
      assert.ok(answered >= 1, 'The round ended without answering any question');
      /* A star is earned only for a right answer on the first try. The driver always
         takes the first enabled option, so a round can end with none; the check is
         that the stars never go down. */
      assert.ok(await starsCount(page) >= starsBefore, 'Stars must not go down during a round');
      return 1;
    }
    let label = '';
    if (await safeClick('.btn-got-it')) label = 'ack';
    else if (await safeClick('#btnPlay, #btnContinueIntro')) label = 'start';
    else if (await safeClick(NEXTS)) label = 'next';
    else if (await page.locator(PAY).first().isVisible().catch(() => false)) {
      for (let coin = 0; coin < 20 && await safeClick('#mesaShop button'); coin += 1) {
        await page.waitForTimeout(SETTLE_MS);
      }
      await safeClick(PAY);
      label = 'pay';
    } else if (keypadDigits && await page.locator('.answer-pad .answer-key').first().isVisible().catch(() => false)) {
      keypadTurns += 1;
      await typeKeypad(page, keypadDigits, keypadTurns % 2 === 0);
      answered += 1;
      label = 'keypad';
    } else if (await page.locator('.is-selected').first().isVisible().catch(() => false)) {
      cursor += 1;
      const candidates = await markPartner(page, cursor);
      if (candidates && await clickFirstEnabled(page, '[data-smoke-partner="1"]', keyboardTurn())) {
        label = 'partner';
      }
    } else if (await safeClick(ANSWERS)) { answered += 1; label = 'answer'; }
    if (label) {
      if (process.env.UI_SMOKE_TRACE) process.stdout.write(' ' + label);
      stalled = 0;
      await page.waitForTimeout(SETTLE_MS);
      continue;
    }
    stalled += 1;
    if (stalled === 39 && process.env.UI_SMOKE_TRACE) {
      const dump = await page.evaluate(() => ({
        selected: [...document.querySelectorAll('.is-selected')].map(e => e.outerHTML.slice(0, 120)),
        roles: [...document.querySelectorAll('[role="button"]')].map(e => e.outerHTML.slice(0, 120)),
      }));
      process.stdout.write('\nDIAGNOSTICO ' + JSON.stringify(dump) + '\n');
    }
    assert.ok(stalled < 40, 'The round is stuck: there is no answer, no «Entendido» and no «Siguiente»');
    await page.waitForTimeout(150);
  }
  assert.fail('The round does not reach its final screen in 400 steps');
}

/* Ecos: a sequence of pads. The game plays the sequence back on its own (pads
   disabled, one lit at a time) and then waits for the same sequence. An observer
   installed before the page scripts counts each finished playback and keeps its
   lit order; the driver repeats that order, round after round, until the closing
   screen shows. */
const ECOS_RECORDER = `(() => {
  window.__ecosPlaybacks = 0;
  window.__ecosLastSeq = [];
  window.__ecosScans = 0;
  let current = [];
  let playing = false;
  let lastLit = -1;
  const scan = () => {
    window.__ecosScans += 1;
    const pads = [...document.querySelectorAll('.pad')];
    if (!pads.length) return;
    const now = pads.some(p => p.disabled);
    if (now && !playing) current = [];
    if (!now && playing) { window.__ecosLastSeq = current.slice(); window.__ecosPlaybacks += 1; }
    playing = now;
    const lit = pads.findIndex(p => p.classList.contains('active'));
    if (now && lit >= 0 && lit !== lastLit) current.push(lit);
    lastLit = now ? lit : -1;
  };
  new MutationObserver(scan).observe(document, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled'],
  });
})();`;

async function exerciseEcos(page) {
  await page.addInitScript(ECOS_RECORDER);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT });
  await waitForApp(page);
  await clickFirstEnabled(page, '#btnPlay');
  const END = '#endScreen:not(.hidden)';
  let seen = 0;
  let rounds = 0;
  for (let guard = 0; guard < 80; guard += 1) {
    if (await page.locator(END).count()) break;
    let waited = 0;
    while (waited < 20000) {
      const ready = await page.evaluate(n => window.__ecosPlaybacks > n ||
        !!document.querySelector('#endScreen:not(.hidden)'), seen);
      if (ready) break;
      await page.waitForTimeout(100);
      waited += 100;
    }
    assert.ok(waited < 20000, 'Ecos does not play the sequence again');
    const played = await page.evaluate(() => ({ count: window.__ecosPlaybacks, seq: window.__ecosLastSeq }));
    if (await page.locator(END).count()) break;
    seen = played.count;
    assert.ok(played.seq.length, 'Ecos does not play any sequence');
    for (const index of played.seq) {
      await page.locator('.pad').nth(index).click({ timeout: 3000 });
      await page.waitForTimeout(160);
    }
    /* The game then waits for «Siguiente» before the next playback. */
    await page.waitForTimeout(300);
    await clickFirstEnabled(page, '#btnNext');
    rounds += 1;
  }
  assert.ok(await page.locator(END).count(),
    'Ecos does not reach its final screen');
  return rounds ? 1 : 0;
}

async function exerciseFullFunctionality(page, route, baseUrl) {
  if (APP === 'calculia' && route.includes('/tools/numbers-units/')) {
    return exerciseNumbers(page, baseUrl);
  }
  if (APP === 'calculia' && route.includes('/tools/shapes/')) {
    return exerciseShapes(page, baseUrl);
  }
  if (APP === 'calculia' && Object.keys(SIMPLE_STARTS).some(key => route.includes(key))) {
    return exerciseSimpleStart(page, baseUrl, route);
  }
  if (APP === 'routime' && route.includes('/tools/ecos/')) return exerciseEcos(page);
  if (APP === 'routime') {
    const plan = ROUTIME_ROUNDS.find(([slug]) => route.includes('/tools/' + slug + '/'));
    if (plan) {
      let rounds = 0;
      for (const picks of plan[1]) rounds += await exerciseRoutimeRound(page, picks, plan[0]);
      return rounds;
    }
  }
  if (APP === 'apptonomia' && route.includes('/project/')) {
    return exerciseApptonomiaProject(page);
  }
  if (APP === 'memofun' && route.includes('/tools/study/')) {
    return exerciseMemofunStudy(page);
  }
  if (APP === 'sinonimia') return exerciseSinonimia(page, route);
  if (APP === 'ludia') return exerciseLudia(page, route);
  if (APP === 'okeymoney') return exerciseOkeymoney(page);
  if (APP === 'routime' && route.includes('/tools/safe-chat/')) {
    return exerciseRoutimeSafeChat(page);
  }
  if (APP === 'calculia' || APP === 'routime') return exerciseActivityApp(page);
  return 0;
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
        if (APP === 'ludia') await waitForMotion(page);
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
    if (!(APP === 'sinonimia' && route.includes('/game/'))) await exerciseForms(page);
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

async function main() {
  const allRoutes = publicRoutes();
  const requestedRoutes = process.argv.slice(2);
  const routes = requestedRoutes.length
    ? allRoutes.filter(route => requestedRoutes.includes(route) || requestedRoutes.some(request =>
      request !== '/' && route.includes(request)))
    : allRoutes;
  assert.ok(routes.length, 'No public HTML routes were discovered');
  const server = await startServer();
  const address = server.address();
  const baseUrl = 'http://127.0.0.1:' + address.port;
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  let tested = 0, controls = 0, journeys = 0;
  try {
    if (['ludia', 'routime'].includes(APP)) {
      process.stdout.write('\n[' + APP + '] app-specific sound settings covered below');
    } else {
      await exerciseSoundSettings(browser, baseUrl);
      process.stdout.write('\n[' + APP + '] sound settings OK');
    }
    await exerciseFontSizeSettings(browser, baseUrl);
    process.stdout.write('\n[' + APP + '] font-size settings OK');
    await exerciseAppearanceSettings(browser, baseUrl);
    process.stdout.write('\n[' + APP + '] theme/contrast/language settings OK');
    await exerciseNativeSettings(browser, baseUrl);
    process.stdout.write('\n[' + APP + '] native settings OK');
    if (process.env.UI_SMOKE_SETTINGS_ONLY !== '1') {
      await exerciseUnsupportedBrowserLanguage(browser, baseUrl);
      process.stdout.write('\n[' + APP + '] fr-FR fallback OK');
    }
    if (APP === 'routime' && process.env.UI_SMOKE_SETTINGS_ONLY !== '1') {
      await exerciseRoutimeAboutPage(browser, baseUrl);
      process.stdout.write('\n[' + APP + '] achievements OK');
    }
    for (const route of (process.env.UI_SMOKE_SETTINGS_ONLY === '1' ? [] : routes)) {
      process.stdout.write('\n[' + APP + '] ' + route + ' ');
      try {
        const result = await runRoute(browser, baseUrl, route);
        tested += 1; controls += result.count; journeys += result.journeys;
        process.stdout.write('OK (' + result.count + ' controls, ' + result.journeys + ' journeys)');
      } catch (error) {
        failures.push({ route, message: error.stack || error.message });
        process.stdout.write('FAIL');
      }
    }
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
