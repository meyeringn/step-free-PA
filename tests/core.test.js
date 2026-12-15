// Tests for js/core.js: the shared wording, counting and sorting rules.

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');

const part = (yes, no, unknown) => ({ total: yes + no + unknown, yes, no, unknown });

test('pct never rounds a gap away', () => {
  assert.equal(C.pct(0, 10), '0%');
  assert.equal(C.pct(10, 10), '100%');
  assert.equal(C.pct(999, 1000), '>99%');
  assert.equal(C.pct(1, 1000), '<1%');
  assert.equal(C.pct(1, 3), '33%');
  assert.equal(C.pct(5, 0), null);
});

test('level: complete, partial, none and nothing to count', () => {
  assert.equal(C.level(part(3, 2, 0)), 'complete');
  assert.equal(C.level(part(0, 0, 4)), 'none');
  assert.equal(C.level(part(1, 0, 4)), 'partial');
  assert.equal(C.level(part(0, 0, 0)), 'na');
  assert.equal(C.level(null), 'na');
  assert.equal(C.infoShare(part(1, 1, 2)), 0.5);
  assert.equal(C.infoShare(part(0, 0, 0)), null);
});

test('station level depends on stations, pathways and the levels file', () => {
  const st = (total, file, paths, elev, levels) => ({ total, entrances: 0, pathways: { file, total: paths, elevators: elev, levels } });
  assert.equal(C.stationLevel(st(0, false, 0, 0, false)), 'na');
  assert.equal(C.stationLevel(st(5, false, 0, 0, false)), 'none');
  assert.equal(C.stationLevel(st(5, true, 0, 0, false)), 'none');
  assert.equal(C.stationLevel(st(5, true, 10, 0, false)), 'complete');
  assert.equal(C.stationLevel(st(5, true, 10, 2, false)), 'partial');
  assert.equal(C.stationLevel(st(5, true, 10, 2, true)), 'complete');
});

test('schedule is current through its last day', () => {
  assert.equal(C.isCurrent('2026-12-15', '2026-12-15'), true);
  assert.equal(C.isCurrent('2026-12-14', '2026-12-15'), false);
  assert.equal(C.isCurrent(null, '2026-12-15'), null);
});

test('main counties: at least 3 stops, biggest first', () => {
  const list = C.mainCounties({ 42101: { name: 'Philadelphia', stops: 900 }, 42045: { name: 'Delaware', stops: 2 }, 42091: { name: 'Montgomery', stops: 120 } });
  assert.deepEqual(list.map(c => c.name), ['Philadelphia', 'Montgomery']);
  assert.deepEqual(C.mainCounties(undefined), []);
});

const agency = (id, name, stops, trips, extra) => Object.assign({ id, name, status: 'ok', lastGood: '2026-12-14', counties: {}, score: stops ? {
  stops, trips, stations: { total: 0, entrances: 0, pathways: { file: false, total: 0, elevators: 0, levels: false } }, service: { last: '2027-01-01' },
} : null }, extra || {});

const CARD = {
  checked: '2026-12-14',
  agencies: [
    agency('b', 'Beta Transit', part(10, 0, 0), part(0, 0, 50)),
    agency('a', 'Alpha Transit', part(1, 1, 8), part(40, 0, 10), { counties: { 42003: { name: 'Allegheny', stops: 10 } } }),
    agency('c', 'Gamma Transit', null, null, { status: 'error', lastGood: null }),
    agency('d', 'Delta Transit', part(0, 0, 5), part(5, 0, 0), { status: 'stale' }),
  ],
};
CARD.agencies[3].score.service.last = '2026-12-01';

test('summary adds up stops, trips and agencies', () => {
  const s = C.summarize(CARD);
  assert.equal(s.agencies, 4);
  assert.equal(s.scored, 3);
  assert.equal(s.notReached, 1);
  assert.equal(s.stale, 1);
  assert.equal(s.stopsTotal, 25);
  assert.equal(s.stopsWithInfo, 12);
  assert.equal(s.stopsAllInfo, 1);
  assert.equal(s.stopsNoInfo, 1);
  assert.equal(s.tripsTotal, 105);
  assert.equal(s.tripsWithInfo, 45);
  assert.equal(s.tripsAllInfo, 1);
  assert.equal(s.tripsNoInfo, 1);
  assert.equal(s.expired, 1);
});

test('sorting: by name, by most answers (unreadable feeds last), by size', () => {
  const ids = key => C.sortAgencies(CARD.agencies, key).map(a => a.id);
  assert.deepEqual(ids('name'), ['a', 'b', 'd', 'c']);
  assert.deepEqual(ids('stops'), ['b', 'a', 'd', 'c']);
  assert.deepEqual(ids('trips'), ['d', 'a', 'b', 'c']);
  assert.deepEqual(ids('size'), ['a', 'b', 'd', 'c']);
  assert.deepEqual(ids('nonsense'), ids('name'));
});

test('search matches names, ids and counties, ignoring case and accents', () => {
  const a = CARD.agencies[1];
  assert.equal(C.matches(a, ''), true);
  assert.equal(C.matches(a, 'alpha'), true);
  assert.equal(C.matches(a, 'ALLEGHENY county'), true);
  assert.equal(C.matches(a, 'Allégheny'), true);
  assert.equal(C.matches(a, 'erie'), false);
});

test('dates and numbers in English and Spanish', () => {
  assert.equal(C.formatDate('2026-12-15', 'en'), 'December 15, 2026');
  assert.equal(C.formatDate('2026-12-15', 'es'), '15 de diciembre de 2026');
  assert.equal(C.formatDate('2026-13-01', 'en'), '');
  assert.equal(C.formatDate(null, 'en'), '');
  assert.equal(C.formatNumber(12345, 'en'), '12,345');
});

test('link state holds only agency, sort and language, and ignores junk', () => {
  assert.equal(C.encodeState({ agency: 'septa', sort: 'stops', lang: 'es' }), '#agency=septa&sort=stops&lang=es');
  assert.equal(C.encodeState({ sort: 'name', lang: 'en' }), '');
  assert.deepEqual(C.decodeState('#agency=septa&sort=stops&lang=es', ['septa']), { agency: 'septa', sort: 'stops', lang: 'es' });
  assert.deepEqual(C.decodeState('#agency=nope&sort=evil&lang=fr&q=x', ['septa']), { agency: null, sort: 'name', lang: null });
  assert.deepEqual(C.decodeState('#agency=%E0%A4%A', ['septa']), { agency: null, sort: 'name', lang: null });
});
