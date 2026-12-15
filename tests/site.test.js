// Page, data and copy rules. These run without a network.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const FEEDS = require('../js/feeds.js');
const I = require('../js/i18n.js');
const core = require('../js/core.js');

const ROOT = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const HTML = read('index.html');
const ISO = /^\d{4}-\d{2}-\d{2}$/;

test('feed list: unique ids, Pennsylvania NTD ids, https feeds, a registry link for each', () => {
  const ids = new Set();
  const ntd = new Set();
  assert.match(FEEDS.listVerified, ISO);
  for (const a of FEEDS.agencies) {
    assert.match(a.id, /^[a-z0-9-]+$/, a.id);
    assert.ok(!ids.has(a.id), `duplicate id ${a.id}`);
    ids.add(a.id);
    // NTD ids in FTA Region 3 start with 3. Each agency appears once.
    assert.match(a.ntd, /^3\d{4}$/, a.id);
    assert.ok(!ntd.has(a.ntd), `duplicate NTD id ${a.ntd}`);
    ntd.add(a.ntd);
    assert.match(a.atlas, /^https:\/\/github\.com\/transitland\/transitland-atlas\/blob\/main\/feeds\/.+\.dmfr\.json$/, a.id);
    assert.ok(a.website === null || /^https?:\/\//.test(a.website), a.id);
    assert.ok(a.feeds.length >= 1, a.id);
    const feedIds = new Set();
    for (const f of a.feeds) {
      assert.match(f.url, /^https:\/\//, `${a.id}/${f.id} must use https`);
      assert.ok(!feedIds.has(f.id), `${a.id} repeats feed ${f.id}`);
      feedIds.add(f.id);
      assert.ok(typeof I.get('en', 'feeds.' + f.id) === 'string' && typeof I.get('es', 'feeds.' + f.id) === 'string', `no label for feed type ${f.id}`);
    }
  }
  for (const s of Object.values(FEEDS.sources)) assert.match(s.url, /^https:\/\//);
});

test('versions match across package.json, feeds.js and CITATION.cff', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, FEEDS.version);
  assert.match(read('CITATION.cff'), new RegExp(`^version: ${FEEDS.version.replace(/\./g, '\\.')}$`, 'm'));
});

function keysDeep(o, prefix) {
  return Object.keys(o).flatMap(k => (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? keysDeep(o[k], prefix + k + '.') : [prefix + k])).sort();
}
function stringsDeep(o) {
  return Object.values(o).flatMap(v => (typeof v === 'string' ? [v] : Array.isArray(v) ? v : stringsDeep(v)));
}

test('English and Spanish have the same keys, and the method list has the same length', () => {
  assert.deepEqual(keysDeep(I.T.es, ''), keysDeep(I.T.en, ''));
  assert.equal(I.T.es.method.length, I.T.en.method.length);
});

test('every data-i18n key in the page exists in both languages', () => {
  const keys = [...HTML.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]);
  assert.ok(keys.length > 20);
  for (const k of keys) for (const lang of ['en', 'es']) assert.equal(typeof I.get(lang, k), 'string', `${lang}: ${k}`);
});

test('copy rules: no em dashes, identity-first language, placeholders match', () => {
  const visible = HTML.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ');
  const all = [visible, ...stringsDeep(I.T.en), ...stringsDeep(I.T.es)];
  for (const s of all) {
    assert.ok(!s.includes('—'), `em dash in: ${s.slice(0, 60)}`);
    assert.ok(!/(person|people|riders?) with (a )?disabilit/i.test(s), `person-first language in: ${s.slice(0, 60)}`);
  }
  for (const k of keysDeep(I.T.en, '')) {
    const en = I.get('en', k), es = I.get('es', k);
    if (typeof en !== 'string') continue;
    const vars = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join();
    assert.equal(vars(es), vars(en), `placeholders differ for ${k}`);
  }
});

test('page: one h1, a skip link, language set, and only local scripts plus GoatCounter', () => {
  assert.equal((HTML.match(/<h1\b/g) || []).length, 1);
  assert.match(HTML, /<html lang="en">/);
  assert.match(HTML, /class="skip" href="#main"/);
  const scripts = [...HTML.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]);
  for (const s of scripts) assert.ok(s.startsWith('js/') || s === 'https://gc.zgo.at/count.js', s);
  for (const s of scripts.filter(x => x.startsWith('js/'))) assert.ok(fs.existsSync(path.join(ROOT, s)), `missing ${s}`);
  assert.ok(!/\balert\(/.test(read('js/app.js')), 'use role="status" messages, not alert()');
  assert.ok(!/innerHTML/.test(read('js/app.js')), 'build the page with textContent, not innerHTML');
});

test('page: the Content-Security-Policy lists exactly the outside hosts the page uses', () => {
  const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(HTML)[1];
  const hosts = new Set([...csp.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map(m => m[1]));
  assert.deepEqual([...hosts].sort(), ['fonts.googleapis.com', 'fonts.gstatic.com', 'gc.zgo.at', 'meyeringn.goatcounter.com']);
  const used = new Set([...HTML.matchAll(/(?:src|href)="https:\/\/([a-z0-9.-]+)/g)].map(m => m[1]));
  for (const h of ['fonts.googleapis.com', 'gc.zgo.at']) assert.ok(used.has(h));
  assert.match(csp, /object-src 'none'/);
  // No query strings or typed text ever go to GoatCounter.
  assert.match(read('js/gc.js'), /return location\.pathname;/);
});

// WCAG relative luminance contrast.
function lum(hex) {
  const c = hex.replace('#', '').match(/../g).map(x => parseInt(x, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('colors: text pairs meet 4.5:1, and the bar segments meet 3:1 against white', () => {
  const css = read('css/styles.css');
  const v = name => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(css)[1];
  const pairs = [
    ['ink', 'paper'], ['ink', 'card'], ['muted', 'paper'], ['muted', 'card'], ['yes', 'card'], ['no', 'card'],
    ['unknown', 'card'], ['warn-ink', 'warn-bg'], ['gold', 'ink'], ['focus', 'paper'],
  ];
  for (const [fg, bg] of pairs) assert.ok(ratio(v(fg), v(bg)) >= 4.5, `${fg} on ${bg}: ${ratio(v(fg), v(bg)).toFixed(2)}`);
  assert.ok(ratio('#ffffff', v('ink')) >= 4.5);
  assert.ok(ratio('#e8ebf2', v('ink')) >= 4.5, 'lede text on navy');
  assert.ok(ratio('#4a5262', '#f2eee4') >= 4.5, 'muted text on the list band');
  for (const seg of ['yes', 'no']) assert.ok(ratio(v(seg), '#ffffff') >= 3, `${seg} segment`);
});

test('published data: the page file matches data/scorecard.json and every agency is in the feed list', () => {
  const json = JSON.parse(read('data/scorecard.json'));
  const sandbox = { window: {} };
  vm.runInNewContext(read('js/scorecard-data.js'), sandbox);
  const page = sandbox.window.STEPFREE_SCORECARD;
  assert.equal(page.checked, json.checked);
  assert.equal(page.agencies.length, json.agencies.length);
  if (json.checked === null) return; // before the first weekly check
  assert.match(json.checked, ISO);
  const ids = new Set(FEEDS.agencies.map(a => a.id));
  for (const a of json.agencies) {
    assert.ok(ids.has(a.id), `${a.id} is not in js/feeds.js`);
    assert.ok(['ok', 'stale', 'error'].includes(a.status), a.id);
    if (a.score) {
      for (const k of ['stops', 'trips']) assert.equal(a.score[k].yes + a.score[k].no + a.score[k].unknown, a.score[k].total, `${a.id} ${k}`);
      assert.match(a.lastGood, ISO);
    }
  }
  assert.deepEqual(json.summary, core.summarize(json));
  const csvRows = read('data/scorecard.csv').trim().split('\n');
  assert.equal(csvRows.length, json.agencies.length + 1);
});

test('README states when the feed list was last verified, and the accessibility check covers the page', () => {
  const readme = read('README.md');
  assert.ok(readme.includes(`**Feed list last verified:** ${core.formatDate(FEEDS.listVerified, 'en')}`));
  const pages = JSON.parse(read('.github/a11y/pages.json')).pages.map(p => (typeof p === 'string' ? p : p.path));
  assert.ok(pages.includes('/'));
  assert.ok(pages.some(p => /lang=es/.test(p)), 'check the Spanish page too');
});
