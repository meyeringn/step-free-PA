/* Step-Free PA: page behavior. All text goes in with textContent; nothing from the data is parsed as HTML. */
(function () {
  'use strict';

  var FEEDS = window.STEPFREE_FEEDS;
  var CARD = window.STEPFREE_SCORECARD || { checked: null, agencies: [] };
  // Before the first weekly check, list the agencies with no numbers.
  if (!CARD.agencies.length) {
    CARD = { checked: null, agencies: FEEDS.agencies.map(function (a) { return { id: a.id, name: a.name, ntd: a.ntd, website: a.website, status: 'pending', score: null, counties: {} }; }) };
  }
  var C = window.STEPFREE_CORE;
  var I = window.STEPFREE_I18N;
  var REPO = FEEDS.repoUrl;

  var ids = CARD.agencies.map(function (a) { return a.id; });
  var state = C.decodeState(location.hash, ids);
  var lang = state.lang || storedLang() || 'en';
  var query = '';

  function storedLang() {
    try { var v = localStorage.getItem('stepfree-lang'); return v === 'es' || v === 'en' ? v : null; } catch (e) { return null; }
  }
  function storeLang(v) { try { localStorage.setItem('stepfree-lang', v); } catch (e) { /* private mode: fine */ } }

  function t(key, vars) { return I.fill(I.get(lang, key), vars); }
  function n(x) { return C.formatNumber(x, lang); }
  function d(iso) { return C.formatDate(iso, lang); }
  function $(id) { return document.getElementById(id); }

  // Small DOM builder: h('p', { class: 'x' }, 'text', child, ...)
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v; else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }

  function setHash() {
    var next = C.encodeState({ agency: state.agency, sort: state.sort, lang: lang });
    var url = location.pathname + location.search + next;
    if (location.hash !== next && !(next === '' && location.hash === '')) history.replaceState(null, '', url);
  }

  /* ---------- Static text ---------- */
  function applyText() {
    document.documentElement.lang = lang;
    document.title = t('docTitle');
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var v = I.get(lang, el.getAttribute('data-i18n'));
      if (typeof v === 'string') el.textContent = v;
    });
    var btn = $('langBtn');
    btn.textContent = t('langBtn');
    btn.setAttribute('lang', t('langBtnLang'));
    $('checked').textContent = CARD.checked ? t('lastCheck', { date: d(CARD.checked) }) : '';
    $('version').textContent = 'v' + FEEDS.version;

    var sel = $('sort');
    sel.textContent = '';
    C.SORTS.forEach(function (k) {
      var o = h('option', { value: k }, t('sorts.' + k));
      if (k === state.sort) o.selected = true;
      sel.appendChild(o);
    });

    var m = $('method');
    m.textContent = '';
    I.get(lang, 'method').forEach(function (line) { m.appendChild(h('li', null, line)); });

    var s = $('sources');
    s.textContent = '';
    var src = FEEDS.sources;
    [src.atlas, src.gtfs, src.gtfsAccess, src.ntdGtfs, src.counties].forEach(function (x) {
      s.appendChild(h('li', null, h('a', { href: x.url }, x.name), x.license ? ' (' + x.license + ')' : ''));
    });
  }

  /* ---------- Summary ---------- */
  function tile(big, text, sub) {
    return h('div', { class: 'tile' }, h('span', { class: 'tile__big' }, big), h('span', { class: 'tile__text' }, text), sub ? h('span', { class: 'tile__sub' }, sub) : null);
  }

  function renderSummary() {
    var box = $('summary');
    box.textContent = '';
    var hasData = CARD.checked && CARD.agencies.some(function (a) { return a.score; });
    $('pending').hidden = Boolean(hasData);
    if (!hasData) return;
    var s = C.summarize(CARD);
    box.appendChild(tile(C.pct(s.stopsWithInfo, s.stopsTotal), t('tileStops'), t('tileStopsOf', { n: n(s.stopsWithInfo), total: n(s.stopsTotal) })));
    box.appendChild(tile(t('ofN', { n: n(s.stopsAllInfo), total: n(s.scored) }), t('tileAll'), t('tileAllOf', { n: n(s.stopsNoInfo) })));
    box.appendChild(tile(C.pct(s.tripsWithInfo, s.tripsTotal), t('tileTrips'), t('tileTripsOf', { n: n(s.tripsWithInfo), total: n(s.tripsTotal) })));
    box.appendChild(tile(t('ofN', { n: n(s.withPathways), total: n(s.withStations) }), t('tilePaths'), t('tileRead', { n: n(s.scored), total: n(s.agencies) })));
  }

  /* ---------- Cards ---------- */
  function meter(part, question, ofKey) {
    var lvl = C.level(part);
    var wrap = h('div', { class: 'meter' });
    wrap.appendChild(h('div', { class: 'meter__head' }, h('h4', null, question), h('span', { class: 'badge badge--' + lvl }, t('level.' + lvl))));
    if (!part || !part.total) return wrap;
    var bar = h('div', { class: 'bar', 'aria-hidden': 'true' });
    ['yes', 'no', 'unknown'].forEach(function (k) {
      if (part[k] > 0) {
        var seg = h('span', { class: 'seg--' + k });
        seg.style.width = (part[k] / part.total * 100) + '%';
        bar.appendChild(seg);
      }
    });
    wrap.appendChild(bar);
    var legend = h('ul', { class: 'legend' });
    ['yes', 'no', 'unknown'].forEach(function (k) {
      legend.appendChild(h('li', null, h('span', { class: 'sw sw--' + k, 'aria-hidden': 'true' }), h('span', null, t(k) + ': ', h('b', null, n(part[k])), ' (' + C.pct(part[k], part.total) + ')')));
    });
    wrap.appendChild(legend);
    wrap.appendChild(h('p', { class: 'note' }, t(ofKey, { total: n(part.total) })));
    if (part.fieldPresent === false) wrap.appendChild(h('p', { class: 'note' }, t('fieldMissing')));
    if (part.inheritedFromStation) wrap.appendChild(h('p', { class: 'note' }, part.inheritedFromStation === 1 ? t('inheritedOne') : t('inherited', { n: n(part.inheritedFromStation) })));
    return wrap;
  }

  function stationText(st) {
    var lvl = C.stationLevel(st);
    if (lvl === 'complete') return t('station.complete', { paths: n(st.pathways.total), elev: n(st.pathways.elevators) });
    if (lvl === 'none') return t('station.none', { n: n(st.total) });
    return t('station.' + lvl);
  }

  function countiesLine(a) {
    var list = C.mainCounties(a.counties);
    if (!list.length) return a.score ? t('countiesNone') : null;
    var names = list.slice(0, 6).map(function (c) { return t('county', { name: c.name }); });
    var more = list.length - names.length;
    return t('counties') + ' ' + names.join(', ') + (more > 0 ? (lang === 'es' ? ' y ' + more + ' más' : ' and ' + more + ' more') : '');
  }

  function card(a) {
    var src = FEEDS.agencies.filter(function (x) { return x.id === a.id; })[0] || { feeds: [], website: a.website };
    var li = h('li', { class: 'card', id: 'agency-' + a.id });
    var head = h('div', null, h('h3', { class: 'card__name' }, a.name));
    var where = countiesLine(a);
    if (where) head.appendChild(h('p', { class: 'card__where' }, where));
    li.appendChild(head);

    var statusText = a.status === 'pending' ? t('status.pending')
      : a.status === 'ok' ? t('status.ok', { date: d(a.lastGood) })
      : t('status.' + a.status, { checked: d(CARD.checked), date: d(a.lastGood) });
    li.appendChild(h('p', { class: 'status status--' + a.status }, statusText));

    if (a.score) {
      li.appendChild(meter(a.score.stops, t('stopsQ'), 'ofStops'));
      li.appendChild(meter(a.score.trips, t('tripsQ'), 'ofTrips'));
      var cur = C.isCurrent(a.score.service.last, CARD.checked);
      var sched = !a.score.service.last ? h('p', null, t('schedNone'))
        : cur === false ? h('p', { class: 'warn' }, t('schedOld', { date: d(a.score.service.last) }))
        : h('p', null, t('schedOk', { date: d(a.score.service.last) }));
      li.appendChild(h('div', { class: 'facts' },
        h('div', null, h('h4', null, t('stationsH')), h('p', null, stationText(a.score.stations))),
        h('div', null, h('h4', null, t('schedH')), sched)));
    }

    var links = h('div', { class: 'card__links' });
    if (src.website) links.appendChild(h('a', { href: src.website }, t('website')));
    var seen = {};
    src.feeds.forEach(function (f) {
      if (seen[f.url]) return;
      seen[f.url] = true;
      var label = src.feeds.filter(function (g) { return g.url === f.url; }).map(function (g) { return I.get(lang, 'feeds.' + g.id) || g.id; }).join(', ');
      links.appendChild(h('a', { href: f.url }, t('feedLink', { name: label })));
    });
    var title = encodeURIComponent('Step-Free PA: ' + a.name);
    links.appendChild(h('a', { href: REPO + '/issues/new?template=data-error.yml&title=' + title }, t('wrong')));
    var msg = h('span', { class: 'copied', role: 'status' });
    var copy = h('button', { type: 'button', class: 'linkbtn' }, t('link'));
    copy.addEventListener('click', function () {
      state.agency = a.id;
      setHash();
      var url = location.href;
      var done = function (ok) { msg.textContent = ok ? t('linkCopied') : t('linkFailed'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
      else done(false);
    });
    links.appendChild(copy);
    links.appendChild(msg);
    li.appendChild(links);
    return li;
  }

  var statusTimer = null;
  function renderCards(announceNow) {
    var list = C.sortAgencies(CARD.agencies, state.sort).filter(function (a) { return C.matches(a, query); });
    var ul = $('cards');
    ul.textContent = '';
    list.forEach(function (a) {
      var el = card(a);
      if (a.id === state.agency) el.classList.add('is-linked');
      ul.appendChild(el);
    });
    var msg = !CARD.agencies.length ? '' : list.length === 0 ? t('shown.none') : list.length === 1 ? t('shown.one') : t('shown.many', { n: n(list.length) });
    // Wait for a pause in typing before announcing, so screen readers aren't flooded.
    clearTimeout(statusTimer);
    if (announceNow) $('shown').textContent = msg;
    else statusTimer = setTimeout(function () { $('shown').textContent = msg; }, 500);
  }

  function renderAll() {
    applyText();
    renderSummary();
    renderCards(true);
  }

  /* ---------- Events ---------- */
  $('langBtn').addEventListener('click', function () {
    lang = lang === 'es' ? 'en' : 'es';
    storeLang(lang);
    setHash();
    renderAll();
  });
  $('sort').addEventListener('change', function (e) {
    state.sort = e.target.value;
    setHash();
    renderCards(true);
  });
  $('q').addEventListener('input', function (e) {
    query = e.target.value;
    $('qClear').hidden = !query;
    renderCards(false);
  });
  $('qClear').addEventListener('click', function () {
    query = '';
    $('q').value = '';
    $('qClear').hidden = true;
    renderCards(true);
    $('q').focus();
  });
  window.addEventListener('hashchange', function () {
    var next = C.decodeState(location.hash, ids);
    state.agency = next.agency;
    state.sort = next.sort;
    if (next.lang && next.lang !== lang) lang = next.lang;
    renderAll();
    focusAgency();
  });

  function focusAgency() {
    if (!state.agency) return;
    var el = $('agency-' + state.agency);
    if (!el) return;
    var name = el.querySelector('h3');
    name.setAttribute('tabindex', '-1');
    el.scrollIntoView({ block: 'start' });
    name.focus({ preventScroll: true });
  }

  renderAll();
  focusAgency();
})();
