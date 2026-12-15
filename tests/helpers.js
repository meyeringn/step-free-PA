// Test helpers: build small ZIP files in memory, so the tests need no binary fixtures.

'use strict';

const zlib = require('node:zlib');

// files: [{ name, data: string|Buffer, store?: boolean }]
function makeZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(f.data, 'utf8');
    const method = f.store ? 0 : 8;
    const body = method === 8 ? zlib.deflateRawSync(data) : data;
    const crc = zlib.crc32(data);
    const loc = Buffer.alloc(30);
    loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(0x800, 6);
    loc.writeUInt16LE(method, 8); loc.writeUInt32LE(crc, 14);
    loc.writeUInt32LE(body.length, 18); loc.writeUInt32LE(data.length, 22); loc.writeUInt16LE(name.length, 26);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x800, 8);
    cen.writeUInt16LE(method, 10); cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(data.length, 24); cen.writeUInt16LE(name.length, 28);
    cen.writeUInt32LE(offset, 42);
    locals.push(loc, name, body);
    centrals.push(cen, name);
    offset += loc.length + name.length + body.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// A small rail-and-bus feed that uses every case the scorer handles.
const FEED = {
  'stops.txt': [
    'stop_id,stop_name,stop_lat,stop_lon,location_type,parent_station,wheelchair_boarding',
    'S1,Main Station,40.0,-75.0,1,,1',
    'S1-P1,Main Station Platform 1,40.0,-75.0,0,S1,',          // inherits yes from S1
    'S1-P2,Main Station Platform 2,40.0,-75.0,0,S1,2',         // says no itself
    'S1-E1,Main Station Entrance,40.0,-75.0,2,S1,1',           // entrance: not a boarding location
    'S2,Old Station,40.5,-75.5,1,,',
    'S2-P1,Old Station Platform,40.5,-75.5,0,S2,0',            // parent has no info either: unknown
    'B1,"Broad & Main, northbound",40.1,-75.1,,,1',             // quoted name with a comma
    'B2,Elm St,40.2,-75.2,0,,9',                               // a value the spec doesn't define: unknown
    'B3,Far Away,10.0,10.0,0,,',                               // outside every county
  ].join('\r\n') + '\r\n',
  'trips.txt': [
    'route_id,service_id,trip_id,wheelchair_accessible',
    'R1,WK,T1,1', 'R1,WK,T2,1', 'R1,WK,T3,2', 'R1,WE,T4,', 'R1,WE,T5,0',
  ].join('\n') + '\n',
  'pathways.txt': [
    'pathway_id,from_stop_id,to_stop_id,pathway_mode,is_bidirectional',
    'P1,S1-E1,S1-P1,1,1', 'P2,S1-E1,S1-P2,5,1',
  ].join('\n') + '\n',
  'levels.txt': 'level_id,level_index\nL0,0\n',
  'calendar.txt': [
    'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date',
    'WK,1,1,1,1,1,0,0,20261201,20270301',
    'WE,0,0,0,0,0,1,1,20261201,20270201',
    'OFF,0,0,0,0,0,0,0,20260101,20291231',                      // runs on no day: ignored
  ].join('\n') + '\n',
  'calendar_dates.txt': 'service_id,date,exception_type\nWE,20270315,1\nWK,20280101,2\n',
};

// Two square "counties": one around 40.0-40.3N, 75.3-74.9W and one around 40.4-40.6N.
const COUNTIES = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { fips: '42001', name: 'Alpha' }, geometry: { type: 'Polygon', coordinates: [[[-75.3, 39.9], [-74.9, 39.9], [-74.9, 40.3], [-75.3, 40.3], [-75.3, 39.9]]] } },
    { type: 'Feature', properties: { fips: '42003', name: 'Beta' }, geometry: { type: 'MultiPolygon', coordinates: [[[[-75.7, 40.4], [-75.4, 40.4], [-75.4, 40.6], [-75.7, 40.6], [-75.7, 40.4]]]] } },
  ],
};

module.exports = { makeZip, FEED, COUNTIES };
