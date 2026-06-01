const EARTH_RADIUS_KM = 6371;

function pointInRing(point, ring) {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersects = ((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi);
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInPolygon(point, geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some(polygon => polygon.length && pointInRing(point, polygon[0]) && !polygon.slice(1).some(ring => pointInRing(point, ring)));
}

function centroid(geometry) {
  const coords = [];
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  polygons.forEach(polygon => polygon[0].forEach(coord => coords.push(coord)));
  const total = coords.reduce((acc, coord) => [acc[0] + coord[0], acc[1] + coord[1]], [0, 0]);
  return coords.length ? [total[0] / coords.length, total[1] / coords.length] : null;
}

function distanceKm(from, to) {
  if (!from || !to) return null;
  const toRad = value => (value * Math.PI) / 180;
  const dLat = toRad(to[1] - from[1]);
  const dLon = toRad(to[0] - from[0]);
  const lat1 = toRad(from[1]);
  const lat2 = toRad(to[1]);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return Math.round((EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))) * 100) / 100;
}

function risk(row) {
  const confidence = String(row.confidence || '').toLowerCase();
  const frp = Number(row.frp || 0);
  if (confidence === 'h' || confidence === 'high' || frp >= 10) return 'high';
  if (confidence === 'n' || confidence === 'nominal' || confidence === 'medium' || frp >= 5) return 'medium';
  return 'low';
}

function normalizeCity(value) {
  return String(value || '').trim().toLowerCase();
}

function isFocusCity(city, focusCities) {
  const normalized = normalizeCity(city);
  return focusCities.some(item => normalizeCity(item) === normalized);
}

function buildAuditedHotspots(rows, boundaries, focusCities) {
  return rows.map(row => {
    const point = [Number(row.longitude), Number(row.latitude)];
    const match = boundaries.features.find(feature => pointInPolygon(point, feature.geometry));
    const props = match?.properties || {};
    const center = match ? centroid(match.geometry) : null;
    const matchedFocus = match && isFocusCity(props.WADMKK, focusCities);
    const auditStatus = match ? (matchedFocus ? 'matched_focus' : 'matched_other_bali') : 'outside_boundary';

    return {
      date: row.acq_date,
      time: String(row.acq_time || '').padStart(4, '0'),
      lat: Number(row.latitude),
      lon: Number(row.longitude),
      frp: Number(row.frp || 0),
      confidence: row.confidence || '',
      risk: risk(row),
      source: row.firms_source || row.source || row.satellite || '',
      auditStatus,
      village: props.WADMKD || 'Di luar batas kelurahan',
      district: props.WADMKC || '-',
      city: props.WADMKK || '-',
      objectId: props.OBJECTID || null,
      center,
      distanceToCenterKm: center ? distanceKm(point, center) : null
    };
  });
}

function buildFocusRanking(auditedHotspots, boundaries, focusCities) {
  const groups = new Map();
  for (const feature of boundaries.features) {
    const props = feature.properties;
    if (!isFocusCity(props.WADMKK, focusCities)) continue;
    groups.set(String(props.OBJECTID), {
      objectId: props.OBJECTID,
      village: props.WADMKD,
      district: props.WADMKC,
      city: props.WADMKK,
      count: 0,
      high: 0,
      frp: 0,
      latest: null,
      center: centroid(feature.geometry)
    });
  }

  for (const row of auditedHotspots) {
    if (row.auditStatus !== 'matched_focus') continue;
    const item = groups.get(String(row.objectId));
    if (!item) continue;
    item.count += 1;
    item.frp = Math.round((item.frp + row.frp) * 100) / 100;
    if (row.risk === 'high') item.high += 1;
    if (!item.latest || `${row.date}${row.time}` > `${item.latest.date}${item.latest.time}`) {
      item.latest = { date: row.date, time: row.time };
    }
  }

  return Array.from(groups.values())
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count || b.high - a.high || b.frp - a.frp);
}

module.exports = {
  buildAuditedHotspots,
  buildFocusRanking,
  centroid,
  distanceKm,
  pointInPolygon,
  risk
};
