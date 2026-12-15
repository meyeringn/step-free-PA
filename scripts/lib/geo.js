// Point-in-polygon for GeoJSON Polygon and MultiPolygon features, with a
// bounding-box check first so 67 counties times thousands of stops stays fast.
// Coordinates are [longitude, latitude], as in GeoJSON.

'use strict';

function ringContains(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// A polygon is an outer ring plus holes.
function polygonContains(rings, x, y) {
  if (!ringContains(rings[0], x, y)) return false;
  for (let h = 1; h < rings.length; h++) if (ringContains(rings[h], x, y)) return false;
  return true;
}

function bbox(geometry) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of polys) for (const [x, y] of p[0]) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

function contains(geometry, lon, lat) {
  if (geometry.type === 'Polygon') return polygonContains(geometry.coordinates, lon, lat);
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.some(p => polygonContains(p, lon, lat));
  return false;
}

// Returns a function (lon, lat) => feature properties, or null when the point
// is in no feature (outside Pennsylvania, or a bad coordinate).
function locator(featureCollection) {
  const items = featureCollection.features.map(f => ({ f, box: bbox(f.geometry) }));
  return (lon, lat) => {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return null;
    for (const { f, box } of items) {
      if (lon < box[0] || lon > box[2] || lat < box[1] || lat > box[3]) continue;
      if (contains(f.geometry, lon, lat)) return f.properties;
    }
    return null;
  };
}

module.exports = { ringContains, polygonContains, contains, bbox, locator };
