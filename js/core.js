// Step-Free PA: pure logic shared by the page, the weekly check and the tests.
// No DOM, no network. Anything new here gets a test in tests/core.test.js.

(function (root) {
  'use strict';

  // How much of a group carries information: yes + no, out of the total.
  function infoShare(part) {
    if (!part || !part.total) return null;
    return (part.yes + part.no) / part.total;
  }

  // Percent for people to read. Never shows 0% when some exist, and never
  // shows 100% when some are missing, so rounding can't hide a gap.
  function pct(n, total) {
    if (!total) return null;
    if (n === 0) return '0%';
    if (n === total) return '100%';
    const p = (n / total) * 100;
    if (p < 1) return '<1%';
    if (p > 99) return '>99%';
    return Math.round(p) + '%';
  }

  // complete: every item says yes or no. partial: some do. none: no item does.
  // na: nothing to count (for example, a bus-only feed has no stations).
  function level(part) {
    if (!part || !part.total) return 'na';
    const known = part.yes + part.no;
    if (known === part.total) return 'complete';
    if (known === 0) return 'none';
    return 'partial';
  }

  // Stations: only meaningful when the feed lists stations.
  // complete: pathways and levels both published. partial: pathways only.
  function stationLevel(st) {
    if (!st || !st.total) return 'na';
    if (st.pathways.file && st.pathways.total > 0 && (st.pathways.elevators === 0 || st.pathways.levels)) return 'complete';
    if (st.pathways.file && st.pathways.total > 0) return 'partial';
    return 'none';
  }

  function isCurrent(lastServiceDay, checked) {
    if (!lastServiceDay || !checked) return null;
    return lastServiceDay >= checked;
  }

  // Counties that hold at least `min` stops, biggest first. The county map is
  // simplified, so a stop right on a county line can land on the wrong side;
  // the minimum keeps one stray stop from listing a county the agency doesn't serve.
  function mainCounties(counties, min) {
    min = min === undefined ? 3 : min;
    return Object.keys(counties || {})
      .map(function (fips) { return { fips: fips, name: counties[fips].name, stops: counties[fips].stops }; })
      .filter(function (c) { return c.stops >= min; })
      .sort(function (a, b) { return b.stops - a.stops || a.name.localeCompare(b.name); });
  }

  function hasScore(a) { return Boolean(a && a.score); }

  function summarize(card) {
    const scored = card.agencies.filter(hasScore);
    const sum = function (pick) { return scored.reduce(function (n, a) { return n + pick(a); }, 0); };
    const stops = { total: sum(a => a.score.stops.total), yes: sum(a => a.score.stops.yes), no: sum(a => a.score.stops.no) };
    const trips = { total: sum(a => a.score.trips.total), yes: sum(a => a.score.trips.yes), no: sum(a => a.score.trips.no) };
    const withStations = scored.filter(a => a.score.stations.total > 0);
    return {
      agencies: card.agencies.length,
      scored: scored.length,
      notReached: card.agencies.length - scored.length,
      stale: scored.filter(a => a.status === 'stale').length,
      stopsTotal: stops.total,
      stopsWithInfo: stops.yes + stops.no,
      stopsAllInfo: scored.filter(a => level(a.score.stops) === 'complete').length,
      stopsNoInfo: scored.filter(a => level(a.score.stops) === 'none').length,
      tripsTotal: trips.total,
      tripsWithInfo: trips.yes + trips.no,
      tripsAllInfo: scored.filter(a => level(a.score.trips) === 'complete').length,
      tripsNoInfo: scored.filter(a => level(a.score.trips) === 'none').length,
      withStations: withStations.length,
      withPathways: withStations.filter(a => a.score.stations.pathways.file && a.score.stations.pathways.total > 0).length,
      expired: scored.filter(a => isCurrent(a.score.service.last, card.checked) === false).length,
    };
  }

  const SORTS = ['name', 'stops', 'trips', 'size'];

  function sortAgencies(list, key) {
    const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
    const share = (a, k) => (hasScore(a) ? infoShare(a.score[k]) : null);
    const out = list.slice();
    if (key === 'stops' || key === 'trips') {
      // Most information first; agencies we couldn't read go last.
      out.sort((a, b) => {
        const x = share(a, key), y = share(b, key);
        if (x === null && y === null) return byName(a, b);
        if (x === null) return 1;
        if (y === null) return -1;
        return y - x || byName(a, b);
      });
    } else if (key === 'size') {
      out.sort((a, b) => (hasScore(b) ? b.score.stops.total : -1) - (hasScore(a) ? a.score.stops.total : -1) || byName(a, b));
    } else out.sort(byName);
    return out;
  }

  function normalize(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  // Matches the agency name, its id, or a county it serves.
  function matches(agency, query) {
    const q = normalize(query);
    if (!q) return true;
    const counties = mainCounties(agency.counties).map(c => c.name + ' county').join(' ');
    const hay = normalize([agency.name, agency.id, counties].join(' '));
    return q.split(' ').every(w => hay.includes(w));
  }

  const MONTHS = {
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
  };

  function formatDate(iso, lang) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return '';
    const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
    if (mo < 0 || mo > 11 || d < 1 || d > 31) return '';
    return lang === 'es' ? d + ' de ' + MONTHS.es[mo] + ' de ' + y : MONTHS.en[mo] + ' ' + d + ', ' + y;
  }

  function formatNumber(n, lang) {
    return Number(n).toLocaleString(lang === 'es' ? 'es-US' : 'en-US');
  }

  // Links hold only the language, the sort and an agency id. Never anything typed.
  function encodeState(s) {
    const parts = [];
    if (s.agency) parts.push('agency=' + encodeURIComponent(s.agency));
    if (s.sort && s.sort !== 'name') parts.push('sort=' + s.sort);
    if (s.lang === 'es') parts.push('lang=es');
    return parts.length ? '#' + parts.join('&') : '';
  }

  function decodeState(hash, ids) {
    const out = { agency: null, sort: 'name', lang: null };
    String(hash || '').replace(/^#/, '').split('&').forEach(function (kv) {
      const i = kv.indexOf('=');
      if (i < 1) return;
      const k = kv.slice(0, i);
      let v;
      try { v = decodeURIComponent(kv.slice(i + 1)); } catch (e) { return; }
      if (k === 'agency' && (!ids || ids.indexOf(v) !== -1)) out.agency = v;
      if (k === 'sort' && SORTS.indexOf(v) !== -1) out.sort = v;
      if (k === 'lang' && (v === 'es' || v === 'en')) out.lang = v;
    });
    return out;
  }

  const API = { infoShare, pct, level, stationLevel, isCurrent, mainCounties, summarize, sortAgencies, SORTS, matches, normalize, formatDate, formatNumber, encodeState, decodeState };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.STEPFREE_CORE = API;
})(typeof window !== 'undefined' ? window : globalThis);
