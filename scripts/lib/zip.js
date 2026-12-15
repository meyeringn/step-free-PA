// A small ZIP reader with no dependencies. GTFS feeds are ZIP files, and the
// scorecard needs only a few small text files from each one, so this reads the
// central directory and inflates just the entries asked for.
//
// Supports stored (method 0) and deflated (method 8) entries, which is what
// every GTFS producer uses. It does not support ZIP64 or encryption, and says so.

'use strict';

const zlib = require('node:zlib');

const EOCD_SIG = 0x06054b50;
const CEN_SIG = 0x02014b50;
const LOC_SIG = 0x04034b50;

function findEndOfCentralDirectory(buf) {
  // The end record is 22 bytes plus an optional comment of up to 65,535 bytes.
  const stop = Math.max(0, buf.length - 22 - 0xffff);
  for (let i = buf.length - 22; i >= stop; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i;
  }
  throw new Error('Not a ZIP file (no end of central directory record)');
}

// Returns [{ name, method, compressedSize, size, offset }] for every entry.
function listEntries(buf) {
  if (!Buffer.isBuffer(buf)) throw new TypeError('listEntries needs a Buffer');
  const eocd = findEndOfCentralDirectory(buf);
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || p === 0xffffffff) throw new Error('ZIP64 archives are not supported');
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== CEN_SIG) throw new Error('Damaged ZIP central directory');
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const compressedSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const offset = buf.readUInt32LE(p + 42);
    const name = buf.toString(flags & 0x800 ? 'utf8' : 'latin1', p + 46, p + 46 + nameLen);
    entries.push({ name, method, compressedSize, size, offset, encrypted: Boolean(flags & 1) });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function readEntry(buf, entry) {
  if (entry.encrypted) throw new Error(`${entry.name} is encrypted`);
  const p = entry.offset;
  if (buf.readUInt32LE(p) !== LOC_SIG) throw new Error(`Damaged ZIP entry: ${entry.name}`);
  const start = p + 30 + buf.readUInt16LE(p + 26) + buf.readUInt16LE(p + 28);
  const raw = buf.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) return Buffer.from(raw);
  if (entry.method === 8) return zlib.inflateRawSync(raw);
  throw new Error(`${entry.name} uses ZIP method ${entry.method}, which is not supported`);
}

// GTFS files sometimes sit inside a folder in the ZIP. Match on the file's
// base name, case-insensitively, and prefer the shallowest match.
function baseName(path) {
  return path.split('/').pop().toLowerCase();
}

// Returns { 'stops.txt': Buffer, ... } for the wanted names that exist.
function extract(buf, wanted) {
  const want = new Set(wanted.map(w => w.toLowerCase()));
  const found = {};
  const entries = listEntries(buf)
    .filter(e => !e.name.endsWith('/') && !e.name.startsWith('__MACOSX/'))
    .sort((a, b) => a.name.split('/').length - b.name.split('/').length);
  for (const e of entries) {
    const b = baseName(e.name);
    if (want.has(b) && !(b in found)) found[b] = readEntry(buf, e);
  }
  return found;
}

module.exports = { listEntries, readEntry, extract };
