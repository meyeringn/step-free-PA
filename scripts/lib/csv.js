// CSV parsing for GTFS text files (RFC 4180): quoted fields, doubled quotes,
// commas and line breaks inside quotes, CRLF or LF, and a leading byte order mark.

'use strict';

function parseRows(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"' && field === '') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => !(r.length === 1 && r[0].trim() === ''));
}

// Returns { header: [...], rows: [ {col: value} ] }. Header names are trimmed
// and lowercased; values are trimmed, because real feeds pad them.
function parse(text) {
  const all = parseRows(String(text));
  if (!all.length) return { header: [], rows: [] };
  const header = all[0].map(h => h.trim().toLowerCase());
  const rows = [];
  for (let r = 1; r < all.length; r++) {
    const obj = {};
    for (let c = 0; c < header.length; c++) obj[header[c]] = (all[r][c] ?? '').trim();
    rows.push(obj);
  }
  return { header, rows };
}

// For big files we only need a few columns. Same rules as parse(), but keeps
// only the named columns to save memory.
function parseColumns(text, columns) {
  const { header, rows } = parse(text);
  const keep = columns.filter(c => header.includes(c));
  return { header, rows: rows.map(r => Object.fromEntries(keep.map(k => [k, r[k]]))) };
}

function toCsv(header, rows) {
  const cell = v => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [header.map(cell).join(','), ...rows.map(r => header.map(h => cell(r[h])).join(','))].join('\n') + '\n';
}

module.exports = { parseRows, parse, parseColumns, toCsv };
