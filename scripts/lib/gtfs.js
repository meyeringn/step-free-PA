// Measures how much accessibility information one GTFS Schedule feed publishes.
// It counts what the feed says. It never guesses what the feed leaves out.
//
// Field meanings follow the GTFS Schedule reference:
// https://gtfs.org/documentation/schedule/reference/
//   stops.txt  wheelchair_boarding   0 or empty = no information, 1 = possible, 2 = not possible.
//              A child stop (a platform inside a station) with 0 or empty takes its
//              parent station's value, if the parent has one.
//   trips.txt  wheelchair_accessible 0 or empty = no information, 1 = at least one
//              wheelchair space, 2 = no wheelchair space.
//   pathways.txt pathway_mode 5 = elevator. levels.txt is required when elevators are described.

'use strict';

const csv = require('./csv.js');

const FILES = ['stops.txt', 'trips.txt', 'pathways.txt', 'levels.txt', 'calendar.txt', 'calendar_dates.txt', 'feed_info.txt', 'agency.txt'];

function text(files, name) {
  const b = files[name];
  if (b === undefined) return null;
  return Buffer.isBuffer(b) ? b.toString('utf8') : String(b);
}

// '1' and '2' are the only values that carry information. Anything else,
// including blanks, '0' and values the spec doesn't define, counts as unknown.
function flag(v) {
  return v === '1' ? 'yes' : v === '2' ? 'no' : 'unknown';
}

function isBoardingLocation(s) {
  return s.location_type === '' || s.location_type === '0' || s.location_type === undefined;
}

function scoreStops(stopsText) {
  const { header, rows } = csv.parse(stopsText);
  const byId = new Map(rows.map(r => [r.stop_id, r]));
  const out = { total: 0, yes: 0, no: 0, unknown: 0, inheritedFromStation: 0, fieldPresent: header.includes('wheelchair_boarding') };
  const stations = { total: 0, entrances: 0 };
  for (const s of rows) {
    if (s.location_type === '1') stations.total++;
    if (s.location_type === '2') stations.entrances++;
    if (!isBoardingLocation(s)) continue;
    out.total++;
    let v = flag(s.wheelchair_boarding);
    if (v === 'unknown' && s.parent_station) {
      const parent = byId.get(s.parent_station);
      const pv = parent ? flag(parent.wheelchair_boarding) : 'unknown';
      if (pv !== 'unknown') { v = pv; out.inheritedFromStation++; }
    }
    out[v]++;
  }
  return { stops: out, stations };
}

function scoreTrips(tripsText) {
  const { header, rows } = csv.parseColumns(tripsText, ['wheelchair_accessible']);
  const out = { total: rows.length, yes: 0, no: 0, unknown: 0, fieldPresent: header.includes('wheelchair_accessible') };
  for (const t of rows) out[flag(t.wheelchair_accessible)]++;
  return out;
}

function scorePathways(pathwaysText, levelsText) {
  if (pathwaysText === null) return { file: false, total: 0, elevators: 0, levels: levelsText !== null };
  const { rows } = csv.parseColumns(pathwaysText, ['pathway_mode']);
  return {
    file: true,
    total: rows.length,
    elevators: rows.filter(r => r.pathway_mode === '5').length,
    levels: levelsText !== null,
  };
}

const DATE = /^\d{8}$/;
function isoDate(yyyymmdd) {
  return DATE.test(yyyymmdd) ? `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}` : null;
}

// The last service day the feed describes: the latest calendar.txt end_date or
// added calendar_dates.txt date. feed_info.txt's feed_end_date is reported too,
// but service days are what a rider plans with.
function serviceRange(calendarText, calendarDatesText, feedInfoText) {
  let first = null;
  let last = null;
  const see = d => {
    const iso = isoDate(d);
    if (!iso) return;
    if (!first || iso < first) first = iso;
    if (!last || iso > last) last = iso;
  };
  if (calendarText !== null) {
    for (const r of csv.parse(calendarText).rows) {
      const anyDay = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].some(d => r[d] === '1');
      if (!anyDay) continue;
      const s = isoDate(r.start_date);
      if (s && (!first || s < first)) first = s;
      const e = isoDate(r.end_date);
      if (e && (!last || e > last)) last = e;
    }
  }
  if (calendarDatesText !== null) {
    for (const r of csv.parse(calendarDatesText).rows) if (r.exception_type === '1') see(r.date);
  }
  let feedEnd = null;
  if (feedInfoText !== null) {
    const row = csv.parse(feedInfoText).rows[0];
    if (row) feedEnd = isoDate(row.feed_end_date || '');
  }
  return { first, last, feedEnd };
}

// Counts boarding locations per county. locate(lon, lat) returns
// { fips, name } or null (see geo.js). Returns { fips: { name, stops } }.
function stopCounties(stopsText, locate) {
  const counts = {};
  for (const s of csv.parse(stopsText).rows) {
    if (!isBoardingLocation(s)) continue;
    const c = locate(Number(s.stop_lon), Number(s.stop_lat));
    if (!c) continue;
    counts[c.fips] = counts[c.fips] || { name: c.name, stops: 0 };
    counts[c.fips].stops++;
  }
  return counts;
}

// files: { 'stops.txt': Buffer|string, ... } as returned by zip.extract().
function scoreFeed(files) {
  const stopsText = text(files, 'stops.txt');
  if (stopsText === null) throw new Error('The feed has no stops.txt');
  const tripsText = text(files, 'trips.txt');
  if (tripsText === null) throw new Error('The feed has no trips.txt');
  const { stops, stations } = scoreStops(stopsText);
  return {
    stops,
    trips: scoreTrips(tripsText),
    stations: { ...stations, pathways: scorePathways(text(files, 'pathways.txt'), text(files, 'levels.txt')) },
    service: serviceRange(text(files, 'calendar.txt'), text(files, 'calendar_dates.txt'), text(files, 'feed_info.txt')),
  };
}

// Adds two or more feed scores into one agency total (SEPTA publishes bus and
// rail as separate feeds, for example).
function combine(scores) {
  const sum = (pick, keys) => Object.fromEntries(keys.map(k => [k, scores.reduce((n, s) => n + pick(s)[k], 0)]));
  const lastOf = key => scores.map(s => s.service[key]).filter(Boolean).sort().pop() || null;
  const firstOf = key => scores.map(s => s.service[key]).filter(Boolean).sort()[0] || null;
  return {
    stops: { ...sum(s => s.stops, ['total', 'yes', 'no', 'unknown', 'inheritedFromStation']), fieldPresent: scores.some(s => s.stops.fieldPresent) },
    trips: { ...sum(s => s.trips, ['total', 'yes', 'no', 'unknown']), fieldPresent: scores.some(s => s.trips.fieldPresent) },
    stations: {
      total: scores.reduce((n, s) => n + s.stations.total, 0),
      entrances: scores.reduce((n, s) => n + s.stations.entrances, 0),
      pathways: {
        file: scores.some(s => s.stations.pathways.file),
        total: scores.reduce((n, s) => n + s.stations.pathways.total, 0),
        elevators: scores.reduce((n, s) => n + s.stations.pathways.elevators, 0),
        levels: scores.some(s => s.stations.pathways.levels),
      },
    },
    // An agency's schedule is current only if every one of its feeds is, so the
    // earliest last day is the one that matters.
    service: { first: firstOf('first'), last: scores.map(s => s.service.last).filter(Boolean).sort()[0] || null, feedEnd: lastOf('feedEnd') },
  };
}

module.exports = { FILES, flag, scoreStops, scoreTrips, scorePathways, serviceRange, scoreFeed, combine, isoDate, stopCounties };
