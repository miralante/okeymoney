#!/usr/bin/env node
/* ============================================================
   Okeymoney: scripts/checks/check.js
   Structural check with no dependencies (plain Node only).
   Usage: node scripts/checks/check.js

   Shared rules (Cloudflare limits, CSP quoting, inline scripts, the
   zero-mention rule, es/en parity) come from scripts/checks/check-common.js.

   Checks:
   1. Every .js file at the root, in assets/js/, legal/, scripts/ and
      tools/ parses (node --check).
   2. es/en key parity: root app, legal/ and each tools/<slug>/ folder.
   3. sw.js FILES paths exist on disk.
   4. manifest.json icons exist on disk.
   5. Zero-mention rule: no user-facing page names disability, occupational
      therapy or minors (doc/<locale>/SPEC.md §4).
   6. _headers: CSP source expressions are quoted correctly.
   7. Usage vs. registration: every data-i18n* attribute and every literal
      App.i18n.t('key') reachable from a page must be registered, per locale,
      by that page's own <script src> bundle. Otherwise the key renders as
      raw text, because t() returns the key on a miss.
   8. Content catalog integrity: DATA.learningPath, DATA.activities and
      DATA.simulations point at existing units, routes and i18n keys.
   9. _redirects within Cloudflare's per-file limits.
   10. _headers within the 100-rule limit and the line-length limit.
   11. Per-file size: fails at 25 MiB, warns at 20 MiB.
   12. No executable inline <script> (the production CSP drops it).

   Output: list of failures with the exact file. Exit code 1 if there
   are any, "OK (N checks)" otherwise.
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');
const common = require('./check-common.js');

const ROOT = path.join(__dirname, '..', '..');
const report = common.newReport();
const I18N_ATTR_RE = common.I18N_ATTRIBUTES.join('|');

function listJsRecursive(dir) {
  if (!fs.existsSync(dir)) return [];
  return common.walk(dir).filter((f) => f.endsWith('.js'));
}

function existingDirs(...parts) {
  const dir = path.join(ROOT, ...parts);
  return fs.existsSync(dir) ? dir : null;
}

function deepMerge(target, src) {
  Object.keys(src || {}).forEach((k) => {
    const sv = src[k];
    const tv = target[k];
    if (sv && typeof sv === 'object' && !Array.isArray(sv) && tv && typeof tv === 'object' && !Array.isArray(tv)) {
      deepMerge(tv, sv);
    } else {
      target[k] = sv;
    }
  });
  return target;
}

/* 1. JS syntax */
const jsFiles = [
  ...common.listDir(ROOT, /\.js$/),
  ...['assets/js', 'legal', 'scripts', 'tools'].flatMap((d) => listJsRecursive(path.join(ROOT, d))),
];
jsFiles.forEach((file) => {
  report.checks++;
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (e) {
    const stderr = e.stderr ? e.stderr.toString().trim().split('\n')[0] : e.message;
    report.failures.push(`${common.rel(ROOT, file)}: does not parse (node --check): ${stderr}`);
  }
});

/* 2. es/en key parity: root, legal/ and every tools/<slug>/ folder. The
   legal/ folder is optional, so the check is guarded before it runs. */
common.checkLocaleParity(report, ROOT, 'strings.<locale>.js');
const legalDir = existingDirs('legal');
if (legalDir) common.checkLocaleParity(report, legalDir, 'legal/');
const toolsDir = existingDirs('tools');
if (toolsDir) {
  fs.readdirSync(toolsDir).forEach((name) => {
    const full = path.join(toolsDir, name);
    if (fs.statSync(full).isDirectory()) common.checkLocaleParity(report, full, `tools/${name}/`);
  });
}

/* 3. sw.js FILES exist on disk */
report.checks++;
const swText = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const filesMatch = swText.match(/var FILES = \[([\s\S]*?)\];/);
if (!filesMatch) {
  report.failures.push('sw.js: FILES array not found');
} else {
  const body = filesMatch[1].replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const re = /'([^']+)'/g;
  let m;
  while ((m = re.exec(body)) !== null) {
    if (!fs.existsSync(path.join(ROOT, m[1].replace(/^\.\//, '')))) {
      report.failures.push(`sw.js: FILES lists ${m[1]} but it does not exist on disk`);
    }
  }
}

/* 4. manifest.json icons exist */
report.checks++;
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
(manifest.icons || []).forEach((icon) => {
  if (!fs.existsSync(path.join(ROOT, icon.src.replace(/^\.\//, '')))) {
    report.failures.push(`manifest.json: icon ${icon.src} does not exist on disk`);
  }
});

/* 5. Zero-mention rule over the pages a visitor reaches */
const forbiddenTargets = [path.join(ROOT, 'index.html')]
  .concat(common.listDir(legalDir || '', /\.(html?|js)$/))
  .concat(toolsDir ? fs.readdirSync(toolsDir)
    .map((name) => path.join(toolsDir, name, 'index.html'))
    .filter((f) => fs.existsSync(f)) : []);
common.checkForbiddenTerms(report, ROOT, forbiddenTargets.filter((f) => fs.existsSync(f)));

/* 6. CSP source-expression quoting */
common.checkCspQuoting(report, ROOT);

/* 7. Usage vs. registration */
(function checkUsageVsRegistration() {
  function extractCoreDict() {
    const src = fs.readFileSync(path.join(ROOT, 'assets', 'js', 'i18n.js'), 'utf8');
    const block = common.extractObjectLiteral(src, 'var DICT = ');
    if (!block) return { es: {}, en: {} };
    try {
      return vm.runInNewContext('(' + block + ')');
    } catch (e) {
      return { es: {}, en: {} };
    }
  }

  /* Dictionary each locale registers in a script, merged across calls. */
  function extractRegisterCalls(file) {
    const result = { es: {}, en: {} };
    const { registered } = common.runWithRegister(file);
    registered.forEach(({ dict, locale }) => {
      if (!dict || typeof dict !== 'object') return;
      if (locale !== 'es' && locale !== 'en') return;
      deepMerge(result[locale], dict);
    });
    return result;
  }

  function scriptSrcs(htmlFile) {
    const src = fs.readFileSync(htmlFile, 'utf8');
    const out = [];
    const re = /<script\s+[^>]*\bsrc=(["'])([^"']+)\1[^>]*>\s*<\/script>/g;
    let m;
    while ((m = re.exec(src)) !== null) {
      if (!/^https?:\/\//i.test(m[2])) out.push(m[2].split(/[?#]/)[0]);
    }
    return out;
  }

  const coreDict = extractCoreDict();

  function buildDomain(htmlFile) {
    const dir = path.dirname(htmlFile);
    const scripts = scriptSrcs(htmlFile)
      .map((s) => path.join(dir, s))
      .filter((f) => f.endsWith('.js') && path.basename(f) !== 'i18n.js' && fs.existsSync(f));
    const registered = { es: JSON.parse(JSON.stringify(coreDict.es || {})), en: JSON.parse(JSON.stringify(coreDict.en || {})) };
    scripts.forEach((f) => {
      const reg = extractRegisterCalls(f);
      ['es', 'en'].forEach((loc) => deepMerge(registered[loc], reg[loc]));
    });
    const htmlSrc = fs.readFileSync(htmlFile, 'utf8');
    let used = [];
    const attrRe = new RegExp(`\\b(?:${I18N_ATTR_RE})="([^"]+)"`, 'g');
    let m;
    while ((m = attrRe.exec(htmlSrc)) !== null) used.push(m[1]);
    scripts.forEach((f) => {
      const re = /App\.i18n\.t\(\s*(['"])([^'"]+)\1/g;
      const text = fs.readFileSync(f, 'utf8');
      while ((m = re.exec(text)) !== null) used.push(m[2]);
    });
    return {
      es: common.flattenKeys(registered.es).sort(),
      en: common.flattenKeys(registered.en).sort(),
      used: Array.from(new Set(used)),
    };
  }

  function checkDomain(htmlFile) {
    report.checks++;
    const domain = buildDomain(htmlFile);
    ['es', 'en'].forEach((loc) => {
      const set = domain[loc];
      domain.used.forEach((key) => {
        if (set.indexOf(key) !== -1) return;
        if (set.some((rk) => rk.indexOf(key) === 0)) return;
        report.failures.push(`${common.rel(ROOT, htmlFile)}: [${loc}] key "${key}" is used (data-i18n* or App.i18n.t) but not registered by any script this page loads`);
      });
    });
  }

  const targets = [path.join(ROOT, 'index.html'), path.join(ROOT, 'legal', 'index.html')].filter((f) => fs.existsSync(f));
  if (toolsDir) {
    fs.readdirSync(toolsDir).forEach((name) => {
      const idx = path.join(toolsDir, name, 'index.html');
      if (fs.existsSync(idx)) targets.push(idx);
    });
  }
  targets.forEach(checkDomain);
})();

/* 8. Content catalog integrity: learning path, activities and simulations */
(function checkCatalog() {
  report.checks++;
  const sandbox = {};
  try {
    vm.createContext(sandbox);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'data.js'), 'utf8'), sandbox);
  } catch (e) {
    report.failures.push('data.js: could not load DATA for the catalog check');
    return;
  }
  const data = sandbox.DATA || {};
  const rootEs = common.extractDict(path.join(ROOT, 'strings.es.js')) || {};
  const rootEn = common.extractDict(path.join(ROOT, 'strings.en.js')) || {};
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function hasKey(dict, key) {
    return String(key || '').split('.').reduce((value, part) => (value && hasOwn(value, part) ? value[part] : null), dict) !== null;
  }

  const units = data.learningPath || [];
  const unitIds = {};
  units.forEach((unit) => {
    if (!unit || !unit.id) return;
    if (unitIds[unit.id]) report.failures.push(`data.js: duplicate learning unit ${unit.id}`);
    unitIds[unit.id] = true;
  });

  const activitySlugs = {};
  (data.activities || []).forEach((activity) => {
    if (!activity || !activity.slug) return;
    if (activitySlugs[activity.slug]) report.failures.push(`data.js: duplicate activity ${activity.slug}`);
    activitySlugs[activity.slug] = true;
    if (!activity.unitId || !unitIds[activity.unitId]) {
      report.failures.push(`data.js: activity ${activity.slug} points to missing unit ${activity.unitId}`);
    }
    if (!activity.available) return;
    const target = path.join(ROOT, String(activity.href || '').replace(/^\.\//, ''));
    if (!activity.href || !fs.existsSync(target)) {
      report.failures.push(`data.js: activity ${activity.slug} points to a missing route ${activity.href}`);
    }
  });

  units.forEach((lesson) => {
    const mapped = (data.activities || []).filter((a) => a.unitId === lesson.id && a.available);
    if (!mapped.length) {
      report.failures.push(`data.js: learning unit ${lesson.id} has no mapped activity`);
      return;
    }
    if (!Array.isArray(lesson.steps) || lesson.steps.length !== 3) {
      report.failures.push(`data.js: learning unit ${lesson.id} must have exactly 3 explanation steps`);
    }
    if (!lesson.exampleKey) report.failures.push(`data.js: learning unit ${lesson.id} has no explanation example`);
  });

  const simulationIds = {};
  const allowedGroups = { organise: true, buy: true, check: true };
  const allowedActions = {
    balance: true, income: true, goals: true, expense: true, plan: true,
    purchase: true, commitment: true, depreciation: true, obsolescence: true,
    return: true, risk: true, investment: true, bankProducts: true,
    housing: true, change: true, safety: true, rights: true,
    communication: true, emergency: true,
  };
  (data.simulations || []).forEach((simulation) => {
    if (!simulation || !simulation.id) return;
    const where = `data.js: simulation ${simulation.id}`;
    if (simulationIds[simulation.id]) report.failures.push(`data.js: duplicate simulation ${simulation.id}`);
    simulationIds[simulation.id] = true;
    if (!simulation.unitId || !unitIds[simulation.unitId]) report.failures.push(`${where} points to missing unit ${simulation.unitId}`);
    if (!allowedGroups[simulation.group]) report.failures.push(`${where} has unknown group ${simulation.group}`);
    if (!allowedActions[simulation.action]) report.failures.push(`${where} has unknown action ${simulation.action}`);
    if (!simulation.titleKey || !simulation.detailKey) report.failures.push(`${where} needs titleKey and detailKey`);
    if (!hasKey(rootEs, simulation.titleKey) || !hasKey(rootEn, simulation.titleKey)) report.failures.push(`${where} has an unregistered titleKey`);
    if (!hasKey(rootEs, simulation.detailKey) || !hasKey(rootEn, simulation.detailKey)) report.failures.push(`${where} has an unregistered detailKey`);
  });
})();

/* 9 and 10. Cloudflare Pages limits for _redirects and _headers */
common.checkRedirects(report, ROOT);
common.checkHeaders(report, ROOT);

/* 11. Per-file size limit */
common.checkFileSizes(report, ROOT, common.walk(ROOT));

/* 12. No executable inline <script> */
common.checkInlineScripts(report, ROOT, { skip: common.skipDirs('doc', 'test-results'), fatal: true });

common.finish(report);
