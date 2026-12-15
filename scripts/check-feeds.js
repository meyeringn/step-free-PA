#!/usr/bin/env node
// Weekly feed check. Downloads every feed in js/feeds.js, measures how much
// accessibility information it publishes, and writes:
//   data/scorecard.json     full results (the page and the CSV come from this)
//   data/scorecard.csv      one row per agency
//   js/scorecard-data.js    the same results for the page, so index.html works from disk
//   receipts/feeds.json     what each download returned: status, size, SHA-256
//   receipts/changes.md     only when something needs a person: a feed that stopped
//                           working, or a schedule that ran out. The workflow opens an issue.
// It also rewrites the numbers block in README.md.
//
// When a feed can't be downloaded, the agency keeps its last good numbers,
// marked with the date they're from. Nothing is estimated.
//
// Usage: node scripts/check-feeds.js [--only agency-id] [--date YYYY-MM-DD]
// Node 22, no dependencies.

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const FEEDS = require('../js/feeds.js');
const core = require('../js/core.js');
const zip = require('./lib/zip.js');
const gtfs = require('./lib/gtfs.js');
const geo = require('./lib/geo.js');
const csv = require('./lib/csv.js');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const arg = name => { const i = args.indexOf(name); return i === -1 ? null : args[i + 1]; };
const ONLY = arg('--only');
const TODAY = arg('--date') || new Date().toISOString().slice(0, 10);
const TIMEOUT_MS = 120000;
const UA = `step-free-pa/${FEEDS.version} (+${FEEDS.repoUrl})`;

const read = (p, fallback) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')); } catch { return fallback; } };
const write = (p, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, p)), { recursive: true }); fs.writeFileSync(path.join(ROOT, p), s); };

async function download(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'user-agent': UA } });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    const buf = Buffer.from(await res.arrayBuffer());
    return { buf, status: res.status, finalUrl: res.url };
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(`No answer within ${TIMEOUT_MS / 1000} seconds`);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

function sha256(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

// Reads one feed out of a downloaded file: the file itself, or a ZIP inside it.
function openFeed(buf, inner) {
  if (!inner) return buf;
  const found = zip.extract(buf, [inner]);
  if (!found[inner.toLowerCase()]) throw new Error(`${inner} is missing from the download`);
  return found[inner.toLowerCase()];
}

async function main() {
  const counties = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pa-counties.geojson'), 'utf8'));
  const locate = geo.locator(counties);
  const previous = read('data/scorecard.json', { agencies: [] });
  const prevById = new Map(previous.agencies.map(a => [a.id, a]));
  const prevReceipts = read('receipts/feeds.json', { feeds: {} });

  const cache = new Map(); // one download per URL (SEPTA's bus and rail share a file)
  const receipts = { checked: TODAY, userAgent: UA, feeds: {} };
  const agencies = [];
  const problems = [];

  for (const a of FEEDS.agencies) {
    if (ONLY && a.id !== ONLY) { if (prevById.has(a.id)) agencies.push(prevById.get(a.id)); continue; }
    const prev = prevById.get(a.id);
    const feedResults = [];
    for (const f of a.feeds) {
      const key = `${a.id}/${f.id}`;
      const rec = { url: f.url, inner: f.inner || null, checked: TODAY };
      try {
        if (!cache.has(f.url)) cache.set(f.url, download(f.url));
        const got = await cache.get(f.url);
        rec.status = got.status;
        rec.bytes = got.buf.length;
        rec.sha256 = sha256(got.buf);
        const feedBuf = openFeed(got.buf, f.inner);
        const files = zip.extract(feedBuf, gtfs.FILES);
        const score = gtfs.scoreFeed(files);
        const feedCounties = gtfs.stopCounties(files['stops.txt'].toString('utf8'), locate);
        rec.ok = true;
        feedResults.push({ id: f.id, ok: true, score, counties: feedCounties });
        process.stdout.write(`ok    ${key}  ${score.stops.total} stops, ${score.trips.total} trips\n`);
      } catch (e) {
        rec.ok = false;
        rec.error = String(e.message || e).slice(0, 200);
        feedResults.push({ id: f.id, ok: false, error: rec.error });
        process.stdout.write(`FAIL  ${key}  ${rec.error}\n`);
        const wasOk = prevReceipts.feeds[key] ? prevReceipts.feeds[key].ok : true;
        if (wasOk) problems.push(`- **${a.name}** (${f.id}): the feed stopped working. ${rec.error}. Feed: ${f.url}`);
      }
      receipts.feeds[key] = rec;
    }

    const good = feedResults.filter(r => r.ok);
    const entry = { id: a.id, name: a.name, ntd: a.ntd, website: a.website, feeds: feedResults.map(r => ({ id: r.id, ok: r.ok, error: r.error || null })) };
    if (good.length === a.feeds.length) {
      entry.status = 'ok';
      entry.lastGood = TODAY;
      entry.score = gtfs.combine(good.map(r => r.score));
      entry.counties = mergeCounties(good.map(r => r.counties));
      entry.feedScores = Object.fromEntries(good.map(r => [r.id, r.score]));
    } else if (prev && prev.score) {
      // Keep the last complete reading rather than a partial one.
      entry.status = 'stale';
      entry.lastGood = prev.lastGood;
      entry.score = prev.score;
      entry.counties = prev.counties;
      entry.feedScores = prev.feedScores;
    } else {
      entry.status = 'error';
      entry.lastGood = null;
      entry.score = null;
      entry.counties = {};
    }
    if (entry.score && core.isCurrent(entry.score.service.last, TODAY) === false) {
      // Report an expired schedule once: when it was still current at the last check.
      const before = prev && prev.score && core.isCurrent(prev.score.service.last, previous.checked) === false;
      if (!before) problems.push(`- **${a.name}**: the schedule in its feed ends ${entry.score.service.last}. Trip planners may stop showing its service.`);
    }
    agencies.push(entry);
  }

  const card = {
    checked: TODAY,
    version: FEEDS.version,
    scope: 'Pennsylvania public transit agencies that report to the National Transit Database and publish a GTFS Schedule feed',
    agencies,
  };
  card.summary = core.summarize(card);

  write('data/scorecard.json', JSON.stringify(card, null, 1) + '\n');
  write('js/scorecard-data.js', '// Written by scripts/check-feeds.js. Do not edit by hand.\nwindow.STEPFREE_SCORECARD = ' + JSON.stringify(card) + ';\n');
  write('data/scorecard.csv', toCsv(card));
  write('receipts/feeds.json', JSON.stringify(receipts, null, 1) + '\n');
  updateReadme(card);

  const changes = path.join(ROOT, 'receipts/changes.md');
  if (problems.length) {
    write('receipts/changes.md', `The weekly feed check on ${TODAY} found something a person should look at.\n\n${problems.join('\n')}\n\nThe page keeps each agency's last good numbers, marked with their date. If a feed moved, update its URL in js/feeds.js (and tell Transitland Atlas).\n`);
  } else if (fs.existsSync(changes)) fs.unlinkSync(changes);

  const s = card.summary;
  process.stdout.write(`\n${s.scored} of ${s.agencies} agencies read. ${s.stopsWithInfo} of ${s.stopsTotal} stops say whether wheelchair boarding is possible.\n`);
}

function mergeCounties(list) {
  const out = {};
  for (const c of list) for (const [fips, v] of Object.entries(c)) {
    out[fips] = out[fips] || { name: v.name, stops: 0 };
    out[fips].stops += v.stops;
  }
  return out;
}

const CSV_HEADER = ['agency_id', 'agency', 'ntd_id', 'status', 'numbers_from', 'stops', 'stops_boarding_yes', 'stops_boarding_no', 'stops_boarding_unknown',
  'trips', 'trips_vehicle_yes', 'trips_vehicle_no', 'trips_vehicle_unknown', 'stations', 'station_entrances', 'pathways', 'elevator_pathways', 'levels_file',
  'service_last_day', 'main_counties'];

function toCsv(card) {
  return csv.toCsv(CSV_HEADER, card.agencies.map(a => {
    const s = a.score;
    return {
      agency_id: a.id, agency: a.name, ntd_id: a.ntd, status: a.status, numbers_from: a.lastGood || '',
      stops: s ? s.stops.total : '', stops_boarding_yes: s ? s.stops.yes : '', stops_boarding_no: s ? s.stops.no : '', stops_boarding_unknown: s ? s.stops.unknown : '',
      trips: s ? s.trips.total : '', trips_vehicle_yes: s ? s.trips.yes : '', trips_vehicle_no: s ? s.trips.no : '', trips_vehicle_unknown: s ? s.trips.unknown : '',
      stations: s ? s.stations.total : '', station_entrances: s ? s.stations.entrances : '', pathways: s ? s.stations.pathways.total : '',
      elevator_pathways: s ? s.stations.pathways.elevators : '', levels_file: s ? (s.stations.pathways.levels ? 'yes' : 'no') : '',
      service_last_day: s && s.service.last ? s.service.last : '',
      main_counties: core.mainCounties(a.counties).map(c => c.name).join('; '),
    };
  }));
}

function updateReadme(card) {
  const p = path.join(ROOT, 'README.md');
  if (!fs.existsSync(p)) return;
  const s = card.summary;
  const block = [
    '<!-- numbers:start -->',
    `*From the weekly check on ${core.formatDate(card.checked, 'en')}.*`,
    '',
    `- **${s.scored} of ${s.agencies}** agencies' feeds read${s.stale ? ` (${s.stale} showing their last good numbers)` : ''}`,
    `- **${core.formatNumber(s.stopsWithInfo)} of ${core.formatNumber(s.stopsTotal)}** stops (${core.pct(s.stopsWithInfo, s.stopsTotal)}) say whether you can board with a wheelchair`,
    `- **${s.stopsAllInfo}** agencies say it for every stop. **${s.stopsNoInfo}** say it for none.`,
    `- **${core.formatNumber(s.tripsWithInfo)} of ${core.formatNumber(s.tripsTotal)}** scheduled trips (${core.pct(s.tripsWithInfo, s.tripsTotal)}) say whether the vehicle has a wheelchair space`,
    `- **${s.withPathways} of ${s.withStations}** agencies with stations publish step-by-step station paths`,
    '<!-- numbers:end -->',
  ].join('\n');
  const text = fs.readFileSync(p, 'utf8');
  const next = text.replace(/<!-- numbers:start -->[\s\S]*?<!-- numbers:end -->/, block);
  if (next !== text) fs.writeFileSync(p, next);
}

if (require.main === module) {
  main().catch(e => { console.error(e); process.exit(1); });
}

module.exports = { openFeed, mergeCounties, toCsv, CSV_HEADER };
