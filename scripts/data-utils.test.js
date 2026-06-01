const assert = require('assert');

const {
  buildAuditedHotspots,
  buildFocusRanking
} = require('./data-utils');

const boundaries = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        OBJECTID: 1,
        WADMKD: 'Pemogan',
        WADMKC: 'Denpasar Selatan',
        WADMKK: 'Kota Denpasar'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [115.19, -8.72],
          [115.21, -8.72],
          [115.21, -8.70],
          [115.19, -8.70],
          [115.19, -8.72]
        ]]
      }
    },
    {
      type: 'Feature',
      properties: {
        OBJECTID: 2,
        WADMKD: 'Ubud',
        WADMKC: 'Ubud',
        WADMKK: 'Gianyar'
      },
      geometry: {
        type: 'Polygon',
        coordinates: [[
          [115.25, -8.52],
          [115.29, -8.52],
          [115.29, -8.48],
          [115.25, -8.48],
          [115.25, -8.52]
        ]]
      }
    }
  ]
};

const rawRows = [
  {
    latitude: '-8.7100',
    longitude: '115.2000',
    acq_date: '2026-03-23',
    acq_time: '1740',
    frp: '1.5',
    confidence: 'n',
    firms_source: 'VIIRS_SNPP_SP'
  },
  {
    latitude: '-8.5000',
    longitude: '115.2700',
    acq_date: '2026-03-24',
    acq_time: '0530',
    frp: '4.1',
    confidence: 'n',
    firms_source: 'VIIRS_NOAA20_SP'
  },
  {
    latitude: '-8.9000',
    longitude: '115.6000',
    acq_date: '2026-03-25',
    acq_time: '0600',
    frp: '12.2',
    confidence: 'h',
    firms_source: 'VIIRS_NOAA20_NRT'
  }
];

const focusCities = ['Badung', 'Kota Denpasar'];
const audited = buildAuditedHotspots(rawRows, boundaries, focusCities);

assert.strictEqual(audited.length, 3);

assert.strictEqual(audited[0].auditStatus, 'matched_focus');
assert.strictEqual(audited[0].village, 'Pemogan');
assert.strictEqual(audited[0].city, 'Kota Denpasar');
assert.strictEqual(audited[0].risk, 'medium');
assert.strictEqual(typeof audited[0].distanceToCenterKm, 'number');

assert.strictEqual(audited[1].auditStatus, 'matched_other_bali');
assert.strictEqual(audited[1].village, 'Ubud');
assert.strictEqual(audited[1].city, 'Gianyar');

assert.strictEqual(audited[2].auditStatus, 'outside_boundary');
assert.strictEqual(audited[2].village, 'Di luar batas kelurahan');
assert.strictEqual(audited[2].risk, 'high');
assert.strictEqual(audited[2].objectId, null);
assert.strictEqual(audited[2].distanceToCenterKm, null);

const ranking = buildFocusRanking(audited, boundaries, focusCities);
assert.strictEqual(ranking.length, 1);
assert.strictEqual(ranking[0].village, 'Pemogan');
assert.strictEqual(ranking[0].count, 1);
assert.strictEqual(ranking[0].frp, 1.5);
assert.deepStrictEqual(ranking[0].latest, { date: '2026-03-23', time: '1740' });

console.log('data-utils tests passed');
