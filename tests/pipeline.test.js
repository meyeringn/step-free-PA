// Tests for the weekly check's building blocks: ZIP, CSV, GTFS scoring and counties.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const zip = require('../scripts/lib/zip.js');
const csv = require('../scripts/lib/csv.js');
const gtfs = require('../scripts/lib/gtfs.js');
const geo = require('../scripts/lib/geo.js');
const check = require('../scripts/check-feeds.js');
const { makeZip, FEED, COUNTIES } = require('./helpers.js');

test('ZIP: reads deflated and stored entries, in folders, case-insensitively', () => {
  const buf = makeZip([
    { name: 'gtfs/STOPS.txt', data: 'stop_id\nA\n' },
    { name: 'trips.txt', data: 'trip_id\nT\n', store: true },
    { name: '__MACOSX/gtfs/._stops.txt', data: 'junk' },
    { name: 'gtfs/', data: '' },
  ]);
  const got = zip.extract(buf, ['stops.txt', 'trips.txt', 'pathways.txt']);
  assert.equal(got['stops.txt'].toString(), 'stop_id\nA\n');
  assert.equal(got['trips.txt'].toString(), 'trip_id\nT\n');
  assert.equal('pathways.txt' in got, false);
});

test('ZIP: prefers the shallowest copy of a file', () => {
  const buf = makeZip([{ name: 'old/stops.txt', data: 'deep' }, { name: 'stops.txt', data: 'top' }]);
  assert.equal(zip.extract(buf, ['stops.txt'])['stops.txt'].toString(), 'top');
});

test('ZIP: rejects files that are not ZIPs', () => {
  assert.throws(() => zip.listEntries(Buffer.from('<html>Not found</html>')), /Not a ZIP/);
});

test('ZIP inside a ZIP: opens the named inner feed, and says when it is missing', () => {
  const inner = makeZip([{ name: 'stops.txt', data: 'stop_id\nX\n' }]);
  const outer = makeZip([{ name: 'google_bus.zip', data: inner, store: true }]);
  const opened = check.openFeed(outer, 'google_bus.zip');
  assert.equal(zip.extract(opened, ['stops.txt'])['stops.txt'].toString(), 'stop_id\nX\n');
  assert.throws(() => check.openFeed(outer, 'google_rail.zip'), /google_rail\.zip is missing/);
  assert.equal(check.openFeed(outer, null), outer);
});

test('CSV: quotes, doubled quotes, line breaks in quotes, CRLF and a byte order mark', () => {
  const rows = csv.parseRows('﻿a,b\r\n"x, y","say ""hi"""\n"two\nlines",z');
  assert.deepEqual(rows, [['a', 'b'], ['x, y', 'say "hi"'], ['two\nlines', 'z']]);
  const t = csv.parse(' Stop_ID , Wheelchair_Boarding \nA, 1 \nB\n');
  assert.deepEqual(t.header, ['stop_id', 'wheelchair_boarding']);
  assert.deepEqual(t.rows, [{ stop_id: 'A', wheelchair_boarding: '1' }, { stop_id: 'B', wheelchair_boarding: '' }]);
  assert.equal(csv.toCsv(['a', 'b'], [{ a: 'x,y', b: 'say "hi"' }]), 'a,b\n"x,y","say ""hi"""\n');
});

test('GTFS: only 1 and 2 count as information', () => {
  assert.equal(gtfs.flag('1'), 'yes');
  assert.equal(gtfs.flag('2'), 'no');
  for (const v of ['', '0', '3', 'yes', undefined]) assert.equal(gtfs.flag(v), 'unknown');
});

test('GTFS stops: platforms inherit from their station, entrances and stations are not boarding locations', () => {
  const { stops, stations } = gtfs.scoreStops(FEED['stops.txt']);
  assert.deepEqual(stops, { total: 6, yes: 2, no: 1, unknown: 3, inheritedFromStation: 1, fieldPresent: true });
  assert.deepEqual(stations, { total: 2, entrances: 1 });
});

test('GTFS stops: a feed without the column is all unknown, and says the column is missing', () => {
  const { stops } = gtfs.scoreStops('stop_id,stop_name,stop_lat,stop_lon\nA,A,40,-75\nB,B,40,-75\n');
  assert.deepEqual(stops, { total: 2, yes: 0, no: 0, unknown: 2, inheritedFromStation: 0, fieldPresent: false });
});

test('GTFS trips: counts yes, no and unknown', () => {
  assert.deepEqual(gtfs.scoreTrips(FEED['trips.txt']), { total: 5, yes: 2, no: 1, unknown: 2, fieldPresent: true });
});

test('GTFS pathways: counts elevators and notes the levels file', () => {
  assert.deepEqual(gtfs.scorePathways(FEED['pathways.txt'], FEED['levels.txt']), { file: true, total: 2, elevators: 1, levels: true });
  assert.deepEqual(gtfs.scorePathways(null, null), { file: false, total: 0, elevators: 0, levels: false });
});

test('GTFS service range: ignores calendars with no service days, includes added dates, skips removed ones', () => {
  const r = gtfs.serviceRange(FEED['calendar.txt'], FEED['calendar_dates.txt'], 'feed_publisher_name,feed_end_date\nX,20270401\n');
  assert.deepEqual(r, { first: '2026-12-01', last: '2027-03-15', feedEnd: '2027-04-01' });
  assert.deepEqual(gtfs.serviceRange(null, null, null), { first: null, last: null, feedEnd: null });
  assert.equal(gtfs.isoDate('2027031'), null);
});

test('GTFS feed score from a real ZIP, and a clear error when stops.txt is missing', () => {
  const buf = makeZip(Object.entries(FEED).map(([name, data]) => ({ name, data })));
  const score = gtfs.scoreFeed(zip.extract(buf, gtfs.FILES));
  assert.equal(score.stops.total, 6);
  assert.equal(score.trips.total, 5);
  assert.equal(score.stations.pathways.elevators, 1);
  assert.equal(score.service.last, '2027-03-15');
  const broken = makeZip([{ name: 'trips.txt', data: 'trip_id\nT\n' }]);
  assert.throws(() => gtfs.scoreFeed(zip.extract(broken, gtfs.FILES)), /no stops\.txt/);
});

test('GTFS combine: adds feeds together, and the earliest schedule end wins', () => {
  const a = gtfs.scoreFeed({ ...FEED });
  const bus = gtfs.scoreFeed({ 'stops.txt': 'stop_id,stop_lat,stop_lon,wheelchair_boarding\nZ,40,-75,1\n', 'trips.txt': 'trip_id\nT9\n', 'calendar.txt': 'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nX,1,0,0,0,0,0,0,20261101,20270101\n' });
  const c = gtfs.combine([a, bus]);
  assert.deepEqual(c.stops, { total: 7, yes: 3, no: 1, unknown: 3, inheritedFromStation: 1, fieldPresent: true });
  assert.deepEqual(c.trips, { total: 6, yes: 2, no: 1, unknown: 3, fieldPresent: true });
  assert.equal(c.stations.total, 2);
  assert.equal(c.service.last, '2027-01-01');
  assert.equal(c.service.first, '2026-11-01');
});

test('Counties: point in polygon, multipolygons, holes, and points outside', () => {
  const locate = geo.locator(COUNTIES);
  assert.equal(locate(-75.0, 40.0).name, 'Alpha');
  assert.equal(locate(-75.5, 40.5).name, 'Beta');
  assert.equal(locate(10, 10), null);
  assert.equal(locate(NaN, 40), null);
  const donut = [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]];
  assert.equal(geo.polygonContains(donut, 1, 1), true);
  assert.equal(geo.polygonContains(donut, 5, 5), false);
});

test('Counties: boarding locations are counted per county', () => {
  const counts = gtfs.stopCounties(FEED['stops.txt'], geo.locator(COUNTIES));
  assert.deepEqual(counts, { 42001: { name: 'Alpha', stops: 4 }, 42003: { name: 'Beta', stops: 1 } });
  assert.deepEqual(check.mergeCounties([counts, { 42003: { name: 'Beta', stops: 2 } }]), { 42001: { name: 'Alpha', stops: 4 }, 42003: { name: 'Beta', stops: 3 } });
});

test('The real Pennsylvania county file has all 67 counties and finds known places', () => {
  const pa = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '../data/pa-counties.geojson'), 'utf8'));
  assert.equal(pa.features.length, 67);
  const locate = geo.locator(pa);
  assert.equal(locate(-75.1652, 39.9526).name, 'Philadelphia');   // City Hall
  assert.equal(locate(-79.9959, 40.4406).name, 'Allegheny');      // downtown Pittsburgh
  assert.equal(locate(-80.0851, 42.1292).name, 'Erie');           // downtown Erie
  assert.equal(locate(-76.8867, 40.2732).name, 'Dauphin');        // Harrisburg
  assert.equal(locate(-74.006, 40.7128), null);                   // New York City
});

test('CSV output has one row per agency and empty cells when a feed was never read', () => {
  const card = { agencies: [{ id: 'x', name: 'X Transit', ntd: '30000', status: 'error', lastGood: null, score: null, counties: {} }] };
  const out = check.toCsv(card).trim().split('\n');
  assert.equal(out[0], check.CSV_HEADER.join(','));
  assert.equal(out[1], 'x,X Transit,30000,error,' + ','.repeat(check.CSV_HEADER.length - 5));
});
